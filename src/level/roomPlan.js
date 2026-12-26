import * as THREE from 'three';
import { box, rgb, solid, place, fade, frame } from './roomKit.js';

// ---------------------------------------------------------------------------
// Rumsbanor: banan är en rad rum och vägen går genom dem. Rummen anges som
// rektanglar som ligger kant i kant. Här blir de väggar, golv, tak och
// dörröppningar. Öppningarna behöver ingen rita: där vägen (eller en genväg)
// korsar en vägg blir det ett hål i rätt bredd.
//
// Lamporna i varje rum räknas in i färgen på allt som byggs (bake), med
// avstånd och vinkel. Det ger varje rum sitt eget ljus utan att kosta något
// per bildruta.
//
// rooms: [{ id, x0, x1, z0, z1, H, wall: [material, färg], dado: [material, färg, höjd],
//           floor: [material, färg], ceil: [material, färg] | null, amb: [r, g, b],
//           lamps: [{ x, y, z, col: [r, g, b], r }], out: true (utomhus: inga egna väggar) }]
// ---------------------------------------------------------------------------

const near = (a, b) => Math.abs(a - b) < 0.01;
const uniq = (l) => [...new Set(l.map((v) => +v.toFixed(3)))].sort((a, b) => a - b);

export function roomAt(rooms, x, z) {
  for (const r of rooms) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return r;
  return null;
}

// Alla väggbitar. along 'x' = väggen löper längs x på z = c. neg är rummet på den
// negativa sidan, pos på den positiva; null = utsidan.
export function wallPieces(rooms) {
  const out = [];
  for (const along of ['x', 'z']) {
    const [a0, a1, c0, c1] = along === 'x' ? ['x0', 'x1', 'z0', 'z1'] : ['z0', 'z1', 'x0', 'x1'];
    for (const c of uniq(rooms.flatMap((r) => [r[c0], r[c1]]))) {
      const N = rooms.filter((r) => near(r[c1], c)), P = rooms.filter((r) => near(r[c0], c)), cuts = uniq([...N, ...P].flatMap((r) => [r[a0], r[a1]]));
      let last = null;
      for (let i = 0; i + 1 < cuts.length; i++) {
        const a = cuts[i], b = cuts[i + 1], m = (a + b) / 2, hit = (l) => l.find((r) => r[a0] < m && r[a1] > m) ?? null, neg = hit(N), pos = hit(P);
        const outs = [neg, pos].filter((r) => r?.out).length;
        if ((!neg && !pos) || outs === 2 || (outs === 1 && (!neg || !pos))) { last = null; continue; } // ute mot ute: ingen vägg
        if (last && last.neg === neg && last.pos === pos) last.b = b; else out.push(last = { along, c, a, b, neg, pos });
      }
    }
  }
  return out;
}

// Där vägen går genom väggen: [{ at, w, h, y }] längs väggen
export function crossings(track, w, doorH, pad) {
  const L = [];
  const run = (T, n, closed) => {
    for (let i = 0; i < n; i++) {
      const p = T.pts[i], q = T.pts[closed ? (i + 1) % T.N : i + 1]; if (!q) break;
      const [pc, qc, pa, qa] = w.along === 'x' ? [p.z, q.z, p.x, q.x] : [p.x, q.x, p.z, q.z];
      if ((pc - w.c) * (qc - w.c) > 0 || pc === qc) continue;
      const u = (w.c - pc) / (qc - pc), at = pa + (qa - pa) * u;
      if (at < w.a - 0.5 || at > w.b + 0.5) continue;
      const s = Math.abs(qc - pc) / Math.hypot(qc - pc, qa - pa), W = 2 * (T.roadHalf + pad) / Math.max(0.5, s);
      if (!L.some((o) => Math.abs(o.at - at) < 0.8)) L.push({ at, w: W, h: doorH, y: 0, base: p.y });
    }
  };
  run(track, track.N, true);
  for (const s of track.shortcuts || []) run(s.path, s.path.N - 2, false);
  return L;
}

// Väggens yta i rutor på cirka en meter (så att lampljuset tonar) med hål för dörrar och fönster
function face(len, H, holes, y0 = 0, y1 = H, step = 0.9) {
  const xs = [-len / 2, len / 2, ...holes.flatMap((h) => [h.x - h.w / 2, h.x + h.w / 2])].filter((x) => x >= -len / 2 - 1e-6 && x <= len / 2 + 1e-6);
  const ys = [y0, y1, ...holes.flatMap((h) => [h.y, h.y + h.h])].filter((y) => y >= y0 - 1e-6 && y <= y1 + 1e-6);
  const split = (l) => { const u = uniq(l), o = [u[0]]; for (let i = 1; i < u.length; i++) { const n = Math.max(1, Math.ceil((u[i] - u[i - 1]) / step)); for (let k = 1; k <= n; k++) o.push(u[i - 1] + (u[i] - u[i - 1]) * k / n); } return o; };
  const X = split(xs), Y = split(ys), P = [], U = [], N = [];
  for (let i = 0; i + 1 < X.length; i++) for (let j = 0; j + 1 < Y.length; j++) {
    const a = X[i], b = X[i + 1], c = Y[j], d = Y[j + 1], mx = (a + b) / 2, my = (c + d) / 2;
    if (holes.some((h) => Math.abs(mx - h.x) < h.w / 2 && my > h.y && my < h.y + h.h)) continue;
    for (const [x, y] of [[a, c], [b, c], [b, d], [a, c], [b, d], [a, d]]) { P.push(x, y, 0); U.push(x, y); N.push(0, 0, 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  return P.length ? g : null;
}

// Plan yta i rutor, uv i meter
export function slab(x0, x1, z0, z1, y, up = true, step = 0.9) {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, Math.ceil((x1 - x0) / step), Math.ceil((z1 - z0) / step)).rotateX(up ? -Math.PI / 2 : Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getZ(i));
  return g;
}

// Lampljus i hörnens färg. Den som hamnar mitt i en vägg räknas till rummet den vetter mot.
function baker(rooms) {
  return (pos, nor, col) => {
    let room = null;
    for (let i = 0; i < pos.length; i += 3) {
      const nx = nor[i], ny = nor[i + 1], nz = nor[i + 2], x = pos[i] + nx * 0.14, y = pos[i + 1], z = pos[i + 2] + nz * 0.14;
      if (!room || x < room.x0 || x > room.x1 || z < room.z0 || z > room.z1) room = roomAt(rooms, x, z) ?? roomAt(rooms, pos[i], pos[i + 2]) ?? room ?? rooms[0];
      const low = Math.abs(ny) < 0.5 ? 0.72 + 0.28 * Math.min(1, Math.max(0, y) / 0.5) : 1, a = room.amb ?? [1, 1, 1], k = (0.82 + 0.18 * ny) * low;
      let r = a[0] * k, g = a[1] * k, b = a[2] * k;
      for (const l of room.lamps ?? []) {
        const dx = l.x - x, dy = l.y - y, dz = l.z - z, d = Math.hypot(dx, dy, dz) + 1e-3, R = l.r ?? 3, f = (0.22 + 0.78 * Math.max(0, (dx * nx + dy * ny + dz * nz) / d)) / (1 + (d / R) ** 2) * low;
        r += l.col[0] * f; g += l.col[1] * f; b += l.col[2] * f;
      }
      col[i] *= r; col[i + 1] *= g; col[i + 2] *= b;
    }
  };
}

// Kopplar rummen till kontexten: ljuset räknas in och varje rum ritas som en egen del
export function openPlan(C, rooms) {
  C.rooms = rooms; C.taken ||= [];
  if (!C.B) return;
  C.B.bake = baker(rooms);
  C.B.zone = (key, geo) => { const p = geo.attributes.position, m = Math.floor(p.count / 2); const r = roomAt(rooms, (p.getX(0) + p.getX(m)) / 2, (p.getZ(0) + p.getZ(m)) / 2); return r ? `${key}@${r.id}` : key; };
}

// Bygger golv, väggar, tak och öppningar.
//   doorH      dörröppningens höjd           pad     luft mellan vägkant och karm
//   t          väggens tjocklek              trim    [material, färg] på karmar och lister
//   outside    [material, färg] på utsidan, om den syns
//   openings   egna hål: [{ along, c, at, w, h, y }]    windows  [{ along, c, at, w, h, y }] (bara hålet)
//   portal     (F, hål, vägg) ritar en egen öppning i stället för karmen (valv, rullport)
export function buildRooms(C, track, { rooms, doorH = 2.35, pad = 0.22, t = 0.2, trim = ['lacquer', 0xe9e4d8], outside = null, openings = [], windows = [], portal = null, cornice = true, floors = true }) {
  const walls = wallPieces(rooms), doors = [];
  for (const w of walls) {
    const H = Math.max(w.neg && !w.neg.out ? w.neg.H : 0, w.pos && !w.pos.out ? w.pos.H : 0), len = w.b - w.a, mid = (w.a + w.b) / 2;
    const own = (l) => l.filter((o) => o.along === w.along && near(o.c, w.c) && o.at > w.a && o.at < w.b);
    const holes = [...crossings(track, w, Math.min(doorH, H), pad), ...own(openings).map((o) => ({ y: 0, ...o }))].sort((a, b) => a.at - b.at), wins = own(windows);
    const pos = (at) => (w.along === 'x' ? [at, w.c] : [w.c, at]), rotY = w.along === 'x' ? 0 : -Math.PI / 2; // lokalt +x längs väggen
    Object.assign(w, { H, holes });
    // Fysik: vägg mellan hålen och en bit ovanför varje hål
    let from = w.a - t / 2;
    const block = (a, b, y0, y1) => { if (b - a > 0.02 && y1 - y0 > 0.02) { const [x, z] = pos((a + b) / 2); solid(C, (b - a) / 2, (y1 - y0) / 2, t / 2, x, (y0 + y1) / 2, z, rotY, 0.3); } };
    for (const h of holes) { block(from, h.at - h.w / 2, 0, H); block(h.at - h.w / 2, h.at + h.w / 2, (h.base ?? 0) + h.h, H); from = h.at + h.w / 2; }
    block(from, w.b + t / 2, 0, H);
    for (const h of holes) doors.push({ ...h, wall: w, pos: pos(h.at), rotY });
    if (!C.B) continue;
    for (const [room, sgn] of [[w.pos, 1], [w.neg, -1]]) {
      const dir = w.along === 'x' ? sgn : -sgn; // 1: sidans +x löper åt väggens håll
      const skin = room && !room.out ? room : null; if (!skin && !outside) continue;
      const top = skin ? skin.H : H, [x, z] = pos(mid), ry = rotY + (dir > 0 ? 0 : Math.PI), off = t / 2, nx = Math.sin(ry) * off, nz = Math.cos(ry) * off;
      // Hålen i sidans egna koordinater
      const at = (h, extra) => ({ x: (h.at - mid) * dir, w: h.w, h: h.h + (h.base ?? 0), y: h.y ?? 0, ...extra }), hs = [...holes.map((h) => at(h)), ...wins.map((h) => at(h))];
      const put = (key, g, col) => g && C.B.add(key, place(g, x + nx, 0, z + nz, ry), typeof col === 'number' ? rgb(col) : col), [wk, wc] = skin ? skin.wall : outside, D = skin?.dado;
      if (D) put(D[0], face(len, top, hs, 0, D[2]), D[1]);
      put(wk, face(len, top, hs, D ? D[2] : 0, top), wc);
      if (!skin) continue;
      // Golvlist, bröstlist och taklist
      const S = skin.trim ?? trim, cuts = hs.filter((h) => !h.y).sort((p, q) => p.x - q.x); let a = -len / 2;
      for (const h of [...cuts, { x: len / 2, w: 0 }]) {
        const b = h.x - h.w / 2, L = b - a, n = Math.max(1, Math.ceil(L / 2.4));
        if (L > 0.05 && S) for (let k = 0; k < n; k++) {
          const q = a + (k + 0.5) * L / n;
          put(S[0], box(L / n, skin.skirt ?? 0.14, 0.03, q, (skin.skirt ?? 0.14) / 2, 0.015), S[1]);
          if (D) put(S[0], box(L / n, 0.05, 0.045, q, D[2], 0.0225), S[1]);
        }
        a = h.x + h.w / 2;
      }
      if (cornice && skin.ceil && S) for (let k = 0, n = Math.ceil(len / 2.4); k < n; k++) { const q = -len / 2 + (k + 0.5) * len / n; put(S[0], box(len / n, 0.12, 0.1, q, top - 0.06, 0.05), S[1]); put(S[0], box(len / n, 0.05, 0.16, q, top - 0.025, 0.08), S[1]); }
      // Mörkare in mot golv och tak
      const e = (u, y, o) => [x + Math.cos(ry) * u + Math.sin(ry) * (off + o), y, z - Math.sin(ry) * u + Math.cos(ry) * (off + o)];
      let f = -len / 2;
      for (const h of [...cuts, { x: len / 2, w: 0 }]) { const b = h.x - h.w / 2; if (b - f > 0.1) fade(C, e(f, 0.0112, 0), e(b, 0.0112, 0), e(b, 0.0112, 0.7), e(f, 0.0112, 0.7), 0.62); f = h.x + h.w / 2; }
      if (skin.ceil) fade(C, e(-len / 2, top - 0.13, 0.012), e(len / 2, top - 0.13, 0.012), e(len / 2, top - 0.8, 0.012), e(-len / 2, top - 0.8, 0.012), 0.74);
    }
  }
  if (C.B) for (const d of doors) { const F = frame(C, d.pos[0], d.pos[1], d.rotY, d.base ?? 0); if (portal?.(F, d, d.wall) !== undefined) continue; casing(F, d.w, d.h, t, trim); }
  // Golv och tak
  if (floors) {
    const x0 = Math.min(...rooms.map((r) => r.x0)), x1 = Math.max(...rooms.map((r) => r.x1)), z0 = Math.min(...rooms.map((r) => r.z0)), z1 = Math.max(...rooms.map((r) => r.z1));
    C.floor = solid(C, (x1 - x0) / 2 + 2, 0.5, (z1 - z0) / 2 + 2, (x0 + x1) / 2, -0.5, (z0 + z1) / 2, 0, 1);
  }
  if (C.B) for (const r of rooms) {
    if (r.floor) C.B.add(`${r.floor[0]}@${r.id}`, slab(r.x0, r.x1, r.z0, r.z1, 0.0052), rgb(r.floor[1]));
    if (r.ceil) C.B.add(`${r.ceil[0]}@${r.id}`, slab(r.x0, r.x1, r.z0, r.z1, r.H, false), rgb(r.ceil[1]));
  }
  C.doors = doors;
  return { walls, doors };
}

// Karm och foder runt en öppning, lika djup som väggen
export function casing(F, w, h, t, [key, hex], wide = 0.11) {
  const c = rgb(hex), d = t + 0.05;
  for (const s of [-1, 1]) { F.box(key, 0.04, h, d, s * (w / 2 - 0.02), h / 2, 0, c); for (const q of [-1, 1]) F.box(key, wide, h + wide, 0.035, s * (w / 2 + wide / 2 - 0.02), (h + wide) / 2, q * (t / 2 + 0.0175), c); }
  F.box(key, w, 0.04, d, 0, h - 0.02, 0, c);
  for (const q of [-1, 1]) { F.box(key, w - 0.04, wide, 0.035, 0, h + wide / 2 - 0.01, q * (t / 2 + 0.0175), c); F.box(key, w + wide * 2 + 0.06, 0.05, 0.07, 0, h + wide + 0.02, q * (t / 2 + 0.03), c); }
}

// Tavlor, speglar och lampetter på väggarna, mellan dörrar och fönster.
//   list: { rum: [{ w, y, h, draw(F, r) }] }   y är mitten, h höjden   every: luft mellan dem
export function hangWalls(C, walls, list, r, { every = 1.1, t = 0.2, windows = [] } = {}) {
  if (!C.B) return;
  const used = new Map();
  for (const w of walls) for (const [room, sgn] of [[w.pos, 1], [w.neg, -1]]) {
    const L = room && !room.out && list[room.id]; if (!L?.length) continue;
    const rotY = (w.along === 'x' ? 0 : -Math.PI / 2) + ((w.along === 'x' ? sgn : -sgn) > 0 ? 0 : Math.PI), blocked = [...w.holes, ...windows.filter((o) => o.along === w.along && near(o.c, w.c))];
    let s = w.a + 0.5 + r() * 0.5;
    for (let k = Math.floor(r() * L.length); s < w.b - 0.4;) {
      let it = null; for (let q = 0; q < L.length && !it; q++, k++) { const c = L[k % L.length]; if ((used.get(room.id + L.indexOf(c)) ?? 0) < (c.max ?? 99)) it = c; }
      if (!it) break;
      const at = s + it.w / 2;
      const bad = blocked.find((h) => Math.abs(h.at - at) < h.w / 2 + it.w / 2 + 0.28);
      if (bad) { s = Math.max(s + 0.2, bad.at + bad.w / 2 + 0.3); k--; continue; }
      if (at + it.w / 2 > w.b - 0.3) break;
      const o = t / 2 + 0.004, x = (w.along === 'x' ? at : w.c) + Math.sin(rotY) * o, z = (w.along === 'x' ? w.c : at) + Math.cos(rotY) * o;
      it.draw(frame(C, x, z, rotY, it.y), r); s = at + it.w / 2 + every * (0.6 + r() * 0.8); const id = room.id + L.indexOf(it); used.set(id, (used.get(id) ?? 0) + 1);
    }
  }
}
