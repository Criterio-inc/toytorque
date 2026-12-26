import * as THREE from 'three';
import { G, groups } from '../core/physics.js';
import { barrierSegments, edge3, bankY } from '../track/track.js';
import { rng } from './artKit.js';
import { box, rgb, frame, orient, contact } from './roomKit.js';
import { roomAt } from './roomPlan.js';

// ---------------------------------------------------------------------------
// Vägen och allt som står längs den på rumsbanorna.
//
//   layRoad      vägens eget golv (matta, klinker, plank) genom varje rum
//   dressRaised  ramper och plankor där vägen lyfter från golvet
//   fillWalls    stora möbler längs väggarna
//   fillEdges    rekvisita kant i kant längs vägens båda sidor
//   guardEdges   en jämn sida framför sakerna, så att bilen glider längs dem
//
// Regeln på rumsbanorna: från bilen ska vägen aldrig gå att ta fel på. Därför
// ställs sakerna med framsidan i linje, några centimeter utanför vägkanten, och
// varje sak provas mot vägen, väggarna och allt som redan står där.
//
// En sak är { w, d, h, draw(F, r, w), solid?(F), weight? }. Framsidan är +z och
// vetter mot vägen. Utan solid blir den en låda i sakens mått. max är hur många som får
// stå i samma rum: ett hem har ett badkar, men gärna många böcker.
// ---------------------------------------------------------------------------

const paths = (track) => [track, ...(track.shortcuts || []).map((s) => s.path)];

// --- Plats: vad som är upptaget ------------------------------------------------
export function claim(C, x, z, hx, hz, rot = 0) { (C.taken ||= []).push({ x, z, hx, hz, c: Math.cos(rot), s: Math.sin(rot), r: Math.hypot(hx, hz) }); }

function overlaps(A, B) {
  const dx = B.x - A.x, dz = B.z - A.z;
  if (dx * dx + dz * dz > (A.r + B.r) ** 2) return false;
  for (const [ax, az] of [[A.c, -A.s], [A.s, A.c], [B.c, -B.s], [B.s, B.c]]) {
    const R = (o) => o.hx * Math.abs(o.c * ax - o.s * az) + o.hz * Math.abs(o.s * ax + o.c * az);
    if (Math.abs(dx * ax + dz * az) > R(A) + R(B) - 0.005) return false;
  }
  return true;
}

// Ryms en låda här? Den får inte nå in över någon väg, genom en vägg eller in i något annat.
export function fits(C, track, x, z, hx, hz, rot, { air = 0.05, wall = 0.11 } = {}) {
  const o = { x, z, hx, hz, c: Math.cos(rot), s: Math.sin(rot), r: Math.hypot(hx, hz) }, room = roomAt(C.rooms, x, z);
  if (!room) return null;
  const P = [], nx = Math.max(1, Math.ceil(hx * 2 / 0.45)), nz = Math.max(1, Math.ceil(hz * 2 / 0.45));
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { if (i % nx && j % nz) continue; const lx = -hx + hx * 2 * i / nx, lz = -hz + hz * 2 * j / nz; P.push([x + lx * o.c + lz * o.s, z - lx * o.s + lz * o.c]); }
  const m = room.out ? 0 : wall;
  for (const [px, pz] of P) if (px < room.x0 + m || px > room.x1 - m || pz < room.z0 + m || pz > room.z1 - m) return null;
  for (const T of paths(track)) {
    const lim = (T.roadHalf + air) ** 2, far = (T.roadHalf + o.r + 1) ** 2;
    for (let i = 0; i < T.N; i++) {
      const p = T.pts[i]; if ((p.x - x) ** 2 + (p.z - z) ** 2 > far) continue;
      const q = T.pts[(i + 1) % T.N], ex = q.x - p.x, ez = q.z - p.z, L = ex * ex + ez * ez || 1;
      if (L > 4) continue; // genvägens spärrpunkt
      for (const [px, pz] of P) { const u = Math.max(0, Math.min(1, ((px - p.x) * ex + (pz - p.z) * ez) / L)); if ((p.x + ex * u - px) ** 2 + (p.z + ez * u - pz) ** 2 < lim) return null; }
    }
  }
  for (const t of C.taken) if (overlaps(o, t)) return null;
  return o;
}

function put(C, it, x, z, rot, r, o, y = 0) {
  C.taken.push(o);
  const F = frame(C, x, z, rot, y);
  if (it.solid) it.solid(F, r); else F.solid(it.w / 2, it.h / 2, it.d / 2, 0, it.h / 2, 0);
  if (C.B) it.draw(F, rng(1 + Math.floor(r() * 1e6)), it); else r();
}
// En bestämd sak på en bestämd plats (rummets huvudnummer). Ger false om den inte ryms.
export function placeItem(C, track, it, x, z, rot = 0, seed = 1, opt = {}) {
  const o = fits(C, track, x, z, it.w / 2, it.d / 2, rot, opt);
  if (!o) return false;
  put(C, it, x, z, rot, rng(seed), o); return true;
}

// Blandar listan med hänsyn till vikt, utan att samma sak står två gånger i rad
const tally = (C, room, it) => { const k = ((C.count ||= {})[room.id] ||= new Map()); return { n: k.get(it.name ?? it) ?? 0, up: () => k.set(it.name ?? it, (k.get(it.name ?? it) ?? 0) + 1) }; };
function order(r, C, room, all, last) {
  const list = all.filter((it) => !it.max || tally(C, room, it).n < it.max);
  return list.map((it) => [it === last ? 9 : r() ** (1 / (it.weight ?? 1)) * -1, it]).sort((a, b) => a[0] - b[0]).map((e) => e[1]);
}

// Möbler längs väggarna. items: { rum: [saker] }
export function fillWalls(C, track, items, { seed = 5, gap = 0.02, t = 0.2, step = 0.35 } = {}) {
  const r = rng(seed);
  for (const room of C.rooms) {
    const list = items[room.id]; if (!list || room.out) continue;
    const { x0, x1, z0, z1 } = room;
    for (const [ax, az, dx, dz, L, rot] of [[x0, z0, 1, 0, x1 - x0, 0], [x1, z0, 0, 1, z1 - z0, -Math.PI / 2], [x1, z1, -1, 0, x1 - x0, Math.PI], [x0, z1, 0, -1, z1 - z0, Math.PI / 2]]) {
      let s = t / 2 + 0.05, last = null;
      while (s < L - 0.4) {
        let done = false;
        for (const it of order(r, C, room, list, last)) {
          const c = s + it.w / 2, off = t / 2 + it.d / 2 + 0.02; if (c + it.w / 2 > L - t / 2) continue;
          const x = ax + dx * c + Math.sin(rot) * off, z = az + dz * c + Math.cos(rot) * off, o = fits(C, track, x, z, it.w / 2, it.d / 2, rot, { air: 0.12, wall: 0.1 });
          if (!o) continue;
          put(C, it, x, z, rot, r, o); tally(C, room, it).up(); s += it.w + gap + r() * (it.air ?? 0.1); last = it; done = true; break;
        }
        if (!done) s += step;
      }
    }
  }
}

// Saker längs vägens båda sidor, i alla rum (och längs genvägarna)
export function fillEdges(C, track, items, { seed = 7, gap = 0.1, slack = 0.03, step = 0.2, skip = null } = {}) {
  const r = rng(seed);
  for (const T of paths(track)) for (const side of [1, -1]) {
    const len = T.length, spot = (s, off) => {
      let i = 0; const v = T.open ? Math.max(0, Math.min(len - 0.01, s)) : ((s % len) + len) % len, n = T.open ? T.N - 1 : T.N; i = Math.min(n - 1, Math.floor(v / len * n)); while (i > 0 && T.dist[i] > v) i--; while (i < n - 1 && T.dist[i + 1] <= v) i++;
      const u = (v - T.dist[i]) / ((T.dist[i + 1] || len) - T.dist[i] || 1), a = T.pts[i], b = T.pts[(i + 1) % T.N], na = T.normals[i], nb = T.normals[(i + 1) % T.N];
      const nx = na.x + (nb.x - na.x) * u, nz = na.z + (nb.z - na.z) * u, l = Math.hypot(nx, nz) || 1;
      return { x: a.x + (b.x - a.x) * u + nx / l * off * side, z: a.z + (b.z - a.z) * u + nz / l * off * side, y: a.y, rot: Math.atan2(-nx * side, -nz * side), i };
    };
    let s = 0, last = null;
    while (s < len) {
      const here = spot(s, T.roadHalf + 0.5), room = roomAt(C.rooms, here.x, here.z), list = room && items[room.id];
      let done = false;
      if (list && !skip?.(here.i, side, T)) for (const it of order(r, C, room, list, last)) {
        const off = T.roadHalf + gap + it.d / 2, p = spot(s + it.w / 2, off); if (roomAt(C.rooms, p.x, p.z) !== room) continue;
        const o = fits(C, track, p.x, p.z, it.w / 2, it.d / 2, p.rot, { air: gap * 0.6 });
        if (!o) continue;
        put(C, it, p.x, p.z, p.rot, r, o); tally(C, room, it).up(); last = it; done = true;
        // Hur långt längs mitten saken räcker: längre på insidan av en kurva, kortare på utsidan
        const q = spot(s + it.w + 0.6, T.roadHalf + gap), q0 = spot(s + it.w, T.roadHalf + gap), k = Math.hypot(q.x - q0.x, q.z - q0.z) / 0.6 || 1;
        s += (it.w + slack) / Math.max(0.35, k); break;
      }
      if (!done) s += step;
    }
  }
}

// Bård längs vägens båda kanter: pick(rum) ger [[in från kanten, bredd, färg, material?]] eller null
export function layBorder(C, track, pick) {
  if (!C.B) return;
  for (let i = 0; i < track.N; i++) {
    const j = (i + 1) % track.N, a = track.pts[i], b = track.pts[j]; if (a.y > 0.012 || b.y > 0.012) continue;
    const room = roomAt(C.rooms, a.x, a.z), list = room && pick(room); if (!list) continue;
    for (const s of [-1, 1]) for (const [inset, w, c, key = 'floor'] of list) {
      const o = track.roadHalf - inset, n0 = track.normals[i], n1 = track.normals[j], at = (p, n, q) => [p.x + n.x * q * s, 0.0105, p.z + n.z * q * s], g = new THREE.BufferGeometry(), A = at(a, n0, o - w / 2), B = at(a, n0, o + w / 2), D = at(b, n1, o + w / 2), E = at(b, n1, o - w / 2);
      g.setAttribute('position', new THREE.Float32BufferAttribute(s > 0 ? [...B, ...A, ...E, ...B, ...E, ...D] : [...A, ...B, ...E, ...B, ...D, ...E], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 18 }, (_, k) => (k % 3 === 1 ? 1 : 0)), 3)); C.B.add(key, g, rgb(c));
    }
  }
}

// En jämn sida framför sakerna: utan den hugger däcken i varje skarv
export function guardEdges(C, track, { h = 0.3, reach = 0.35, close = 0 } = {}) {
  if (!C.world) return;
  for (const T of paths(track)) for (const side of [1, -1]) {
    const n = T.open ? T.N - 1 : T.N, off = T.roadHalf + 0.09, hit = [];
    for (let i = 0; i < n; i++) {
      const p = T.pts[i], m = T.normals[i], x = p.x + m.x * (off + reach / 2) * side, z = p.z + m.z * (off + reach / 2) * side, probe = { x, z, hx: 0.05, hz: reach / 2, c: Math.cos(Math.atan2(m.x, m.z)), s: Math.sin(Math.atan2(m.x, m.z)), r: reach };
      const clear = paths(track).every((Q) => Q === T || Q.pts.every((q) => (q.x - x) ** 2 + (q.z - z) ** 2 > (Q.roadHalf + 0.15) ** 2));
      hit.push(clear && C.taken.some((t) => !t.low && overlaps(probe, t)));
    }
    // En springa som är för smal för en bil täpps till, annars kilar nosen fast där
    if (close) { const was = hit.slice(), near = (i, d) => { for (let k = 1; k <= close; k++) if (was[(i + d * k + n) % n]) return true; return false; }; for (let i = 0; i < n; i++) if (!was[i] && near(i, 1) && near(i, -1)) hit[i] = true; }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n; if ((T.open && j === 0) || !(hit[i] && hit[j]) || T.isGap[i] || T.isGap[j] || !T.isOpen[i]) continue;
      const at = (k) => [T.pts[k].x + T.normals[k].x * (off + 0.05) * side, T.pts[k].z + T.normals[k].z * (off + 0.05) * side], [ax, az] = at(i), [bx, bz] = at(j), L = Math.hypot(bx - ax, bz - az), a = Math.atan2(bx - ax, bz - az);
      C.world.createCollider(C.RAPIER.ColliderDesc.cuboid(0.05, h / 2, L / 2 + 0.02).setTranslation((ax + bx) / 2, (T.pts[i].y + T.pts[j].y) / 2 + h / 2, (az + bz) / 2).setRotation({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) }).setFriction(0.1).setRestitution(0.15).setCollisionGroups(groups(G.WORLD)), C.body);
    }
  }
}

// --- Vägens yta ------------------------------------------------------------------
// pick(rum, i, bana) ger { key, col, half?, fit? } eller null. fit: mönstret spänner över
// hela bredden (en matta), annars är uv i meter.
export function layRoad(C, track, pick, { lift = 0.008, strips = 4 } = {}) {
  if (!C.B) return;
  for (const T of paths(track)) {
    const n = T.open ? T.N - 2 : T.N;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % T.N; if (T.isGap[i] && !T.open || T.isGap[j] && !T.open) continue;
      const a = T.pts[i], b = T.pts[j], room = roomAt(C.rooms, (a.x + b.x) / 2, (a.z + b.z) / 2), k = room && pick(room, i, T); if (!k) continue;
      const hw = k.half ?? T.roadHalf, na = T.normals[i], nb = T.normals[j], P = [], U = [], v0 = T.dist[i], v1 = T.dist[i + 1] || T.length, up = lift + (T.open ? -0.0012 : 0), W = k.fit ? hw * 2 : 1;
      const at = (p, m, s, idx) => [p.x + m.x * hw * s, p.y + up + bankY(T, idx, hw) * s, p.z + m.z * hw * s];
      for (let q = 0; q < strips; q++) {
        const s0 = 1 - 2 * q / strips, s1 = 1 - 2 * (q + 1) / strips, u = (s) => (k.fit ? (s + 1) / 2 : s * hw);
        P.push(...at(a, na, s0, i), ...at(a, na, s1, i), ...at(b, nb, s1, j), ...at(a, na, s0, i), ...at(b, nb, s1, j), ...at(b, nb, s0, j));
        U.push(u(s0), v0 / W, u(s1), v0 / W, u(s1), v1 / W, u(s0), v0 / W, u(s1), v1 / W, u(s0), v1 / W);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
      C.B.add(`${k.key}@${room.id}`, orient(g, [0, 1, 0]), Array.isArray(k.col) ? k.col : rgb(k.col ?? 0xffffff));
    }
  }
}

// Där vägen lyfter från golvet: skiva, sidor ner till golvet, ändar mot glappet och
// lister på de stängda sträckorna. style: { top, side, rail, edge } som [material, färg]
export function dressRaised(C, track, { top, side, rail, thick = null, min = 0.012 }) {
  if (!C.B) return;
  for (const T of paths(track)) {
    const n = T.open ? T.N - 2 : T.N, hw = T.roadHalf + 0.012, high = (i) => T.pts[i].y > min;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % T.N; if ((T.isGap[i] || T.isGap[j]) && !T.open) { endCap(T, i, j); continue; }
      if (!high(i) && !high(j)) continue;
      const a = T.pts[i], b = T.pts[j], na = T.normals[i], nb = T.normals[j], v0 = T.dist[i], v1 = T.dist[i + 1] || T.length, P = [], U = [], q = 4, da = bankY(T, i, hw), db = bankY(T, j, hw);
      if (top) {
        for (let k = 0; k < q; k++) {
          const s0 = 1 - 2 * k / q, s1 = 1 - 2 * (k + 1) / q, A = (s) => [a.x + na.x * hw * s, a.y + 0.012 + da * s, a.z + na.z * hw * s], B = (s) => [b.x + nb.x * hw * s, b.y + 0.012 + db * s, b.z + nb.z * hw * s];
          P.push(...A(s0), ...A(s1), ...B(s1), ...A(s0), ...B(s1), ...B(s0)); U.push(v0, s0 * hw, v0, s1 * hw, v1, s1 * hw, v0, s0 * hw, v1, s1 * hw, v1, s0 * hw);
        }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
        C.B.add(top[0], orient(g, [0, 1, 0]), rgb(top[1]));
      }
      if (side) for (const s of [-1, 1]) {
        const o = hw * s, A = [a.x + na.x * o, a.y + 0.012 + da * s, a.z + na.z * o], Q = [b.x + nb.x * o, b.y + 0.012 + db * s, b.z + nb.z * o], y0 = thick ? Math.max(0, A[1] - thick) : 0, y1 = thick ? Math.max(0, Q[1] - thick) : 0, e = new THREE.BufferGeometry();
        e.setAttribute('position', new THREE.Float32BufferAttribute([A[0], y0, A[2], Q[0], y1, Q[2], ...Q, A[0], y0, A[2], ...Q, ...A], 3));
        e.setAttribute('uv', new THREE.Float32BufferAttribute([v0, y0, v1, y1, v1, Q[1], v0, y0, v1, Q[1], v0, A[1]], 2));
        C.B.add(side[0], orient(e, [na.x * s, 0, na.z * s]), rgb(side[1]));
      }
      if (i % 2 === 0 && a.y > 0.05) contact(C, T.spacing * 1.1, hw, a.x, a.z, Math.atan2(-T.tangents[i].z, T.tangents[i].x), { dark: 0.62, soft: 0.28 });
    }
    function endCap(Q, i, j) {
      const e = !Q.isGap[i] && Q.isGap[j] ? i : Q.isGap[i] && !Q.isGap[j] ? j : -1; if (e < 0 || !side) return;
      const p = Q.pts[e], t = Q.tangents[e], m = Q.normals[e], d = e === i ? 1 : -1, y = p.y + 0.012, L = [p.x + m.x * hw, p.z + m.z * hw], R = [p.x - m.x * hw, p.z - m.z * hw], g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([L[0], 0, L[1], R[0], 0, R[1], R[0], y, R[1], L[0], 0, L[1], R[0], y, R[1], L[0], y, L[1]], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, hw * 2, 0, hw * 2, y, 0, 0, hw * 2, y, 0, y], 2));
      C.B.add(side[0], orient(g, [t.x * d, 0, t.z * d]), rgb(side[1]));
    }
  }
  if (!rail) return;
  const { height, thick: th } = track.barrier;
  for (const seg of barrierSegments(track)) for (const s of [1, -1]) {
    const o = s * (track.roadHalf + th / 2), A = edge3(track, seg.i, o), Q = edge3(track, seg.j, o), L = Math.hypot(Q.x - A.x, Q.y - A.y, Q.z - A.z), X = new THREE.Vector3(Q.x - A.x, Q.y - A.y, Q.z - A.z).normalize(), Z = new THREE.Vector3(-X.z, 0, X.x).normalize(), Y = new THREE.Vector3().crossVectors(Z, X);
    C.B.add(rail[0], box(L + 0.004, height, th, 0, height / 2, 0, 1, 0.012).applyMatrix4(new THREE.Matrix4().makeBasis(X, Y, Z).setPosition((A.x + Q.x) / 2, (A.y + Q.y) / 2, (A.z + Q.z) / 2)), rgb(rail[1]));
  }
}

// Hur väl vägen är inramad: andelen av kanten som har något fast inom reach meter.
// Körs i testerna, så att en rumsbana aldrig blir ett öppet golv igen.
export function framed(world, RAPIER, track, { reach = 1.5, y = 0.16 } = {}) {
  let hit = 0, all = 0; const holes = [];
  for (let i = 0; i < track.N; i++) for (const side of [1, -1]) {
    const p = track.pts[i], n = track.normals[i], ray = new RAPIER.Ray({ x: p.x + n.x * track.roadHalf * side, y: p.y + y, z: p.z + n.z * track.roadHalf * side }, { x: n.x * side, y: 0, z: n.z * side });
    all++; if (world.castRay(ray, reach, true, undefined, groups(G.WORLD))) hit++; else holes.push([i, side]);
  }
  return { share: hit / all, holes };
}
