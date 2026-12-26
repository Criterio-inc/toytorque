import * as THREE from 'three';
import { rng, artCache, canvas, toTex } from './artKit.js';
import { surface, std } from './surfaceKit.js';
import { MATERIALS as HOME_M } from './kitchenSurface.js';
import { SITE, concreteMaps } from './siteSurface.js';
import { roomCtx, box, rod, rgb, frame } from './roomKit.js';
import { flatLane, turfMaterial } from './gardenGround.js';
import { growLawn } from './gardenGrowth.js';
import { growTrees } from './hoodGrowth.js';
import { addPark } from './gardenPark.js';
import { plantTick } from './plants.js';
import { channel } from './channel.js';
import { STAIR, BRIDGE, PIPE, PARTS } from './ormen.js';
import { ITEMS, SIGN_MATERIAL, lamp } from './ormenItems.js';

// ---------------------------------------------------------------------------
// Bygger Ormen: betongrännan (channel.js), målningarna, trappan, gångbron,
// betongröret och parken runt omkring.
// ---------------------------------------------------------------------------

const cached = artCache(), PI = Math.PI;
// Betong i rännan: gjutfogar var tredje meter, däckspår i mitten och rinnmärken på väggarna
const chanMaterial = (key, paint) => cached('m_' + key, () => surface(key, concreteMaps(), { metres: 2.4, tri: false, relief: paint ? 0.35 : 0.6, roughness: paint ? 0.6 : 0.85, offset: paint ? -2 : 0, color: `c *= ${paint ? '1.75' : '2.0'}; c *= 0.8 + mid.g * 0.38;
  { float s = abs(fract(vS.y / 3.0 + 0.5) - 0.5) * 3.0; c *= 1.0 - 0.45 * smoothstep(0.016, 0.004, s) - 0.12 * smoothstep(0.16, 0.0, s);
    float a = abs(vS.x); c *= 1.0 - smoothstep(1.2, 0.2, a) * (0.06 + mid.b * 0.16); c *= 1.0 - smoothstep(1.9, 3.2, a) * smoothstep(0.35, 0.75, texture2D(tPatch, vec2(vS.y / 1.9, vS.x / 9.0)).b) * 0.42; }` }));

const TAGS = [['ORMEN', '#ff7a45', '#ffd24a'], ['HOPPLA', '#2fb8b0', '#d8fff0'], ['FULL FART', '#e8456a', '#ffc2b0'], ['KURVA', '#7a5ad0', '#c8d0ff'], ['RULLA', '#f0b429', '#fff0b0'], ['BETONG', '#4a8ae0', '#c0f0ff'], ['HÅLL I', '#58b04a', '#f0ff9a'], ['SWOSCH', '#e05aa8', '#ffe0f0']];
// Målningarna på väggarna: ord i feta bokstäver med skugga, bubblor och stänk
const tagMaterial = () => cached('m_tags', () => {
  const [c, x] = canvas(2048), r = rng(77);
  TAGS.forEach(([word, a, b], k) => {
    const X = (k % 2) * 1024, Y = Math.floor(k / 2) * 512; x.save(); x.translate(X, Y); x.beginPath(); x.rect(4, 4, 1016, 504); x.clip();
    const cloud = [['#1c1a22', 18], [['#f0e6d0', '#20242c', '#f6c9a8', '#142c3a'][k % 4], 0]]; // moln bakom orden
    const blobs = Array.from({ length: 13 }, (_, n) => [110 + n * 67, 256 + Math.sin(n * 1.7 + k) * 60, 88 + r() * 50]);
    for (const [col, g] of cloud) { x.fillStyle = col; for (const [bx, by, R] of blobs) { x.beginPath(); x.arc(bx, by, R + g * 0.6, 0, 7); x.fill(); } }
    for (let n = 0; n < 26; n++) { x.fillStyle = [a, b, '#ffffff'][n % 3]; x.globalAlpha = 0.8; x.beginPath(); x.arc(60 + r() * 904, 90 + r() * 340, 3 + r() * r() * 26, 0, 7); x.fill(); } x.globalAlpha = 1;
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; let s = 300; x.font = `${s}px 'Lilita One', 'Arial Rounded MT Bold', sans-serif`; const L = [...word], full = x.measureText(word).width; s *= Math.min(1.1, 820 / full); x.font = `${s}px 'Lilita One', 'Arial Rounded MT Bold', sans-serif`;
    let px = 512 - x.measureText(word).width / 2; const place = L.map((ch) => { const w = x.measureText(ch).width, o = [px + w / 2, 262 + (r() - 0.5) * 40, (r() - 0.5) * 0.24, 1 + (r() - 0.5) * 0.16]; px += w; return o; });
    const each = (fn) => L.forEach((ch, n) => { const [tx, ty, rot, z] = place[n]; x.save(); x.translate(tx, ty); x.rotate(rot); x.scale(z, z); fn(ch); x.restore(); });
    for (let d = 16; d > 0; d -= 2) each((ch) => { x.strokeStyle = x.fillStyle = '#15131a'; x.lineWidth = 26; x.strokeText(ch, d, d); });
    each((ch) => { x.strokeStyle = '#15131a'; x.lineWidth = 30; x.strokeText(ch, 0, 0); });
    each((ch) => { const g = x.createLinearGradient(0, -s / 2, 0, s / 2); g.addColorStop(0.15, b); g.addColorStop(0.85, a); x.fillStyle = g; x.fillText(ch, 0, 0); x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 5; x.strokeText(ch, -3, -4); });
    for (let n = 0; n < 9; n++) { x.fillStyle = a; const dx = 120 + r() * 780; x.fillRect(dx, 330, 5 + r() * 5, 40 + r() * 110); } // rinn
    x.globalCompositeOperation = 'destination-out'; for (let n = 0; n < 700; n++) { x.globalAlpha = 0.25 + r() * 0.6; x.beginPath(); x.arc(r() * 1024, r() * 512, 1 + r() * r() * 7, 0, 7); x.fill(); } x.restore(); // flagnad färg
  });
  const t = toTex(c, { repeat: false }); t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: t, vertexColors: true, transparent: true, depthWrite: false, roughness: 0.62, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
});
const MATERIALS = { ...HOME_M, ...SITE, chan: () => chanMaterial('ranna', false), chanpaint: () => chanMaterial('rannfarg', true), tags: tagMaterial, sign: SIGN_MATERIAL, coping: () => std({ roughness: 0.4, metalness: 0.6 }) };

const RAW = 0x9c958a, TEAL = 0x3f9f9c, CORAL = 0xd9694a, SUN = 0xe0ab3c, CREAM = 0xe6dcc4, NIGHT = 0x2d4a6e;
const STYLE = { start: { line: TEAL }, bro: { line: TEAL }, slinga: { line: CORAL, band: CORAL }, skal: { all: 0x4aa0bc, line: CREAM, band: NIGHT }, ror: { line: SUN }, vag: { line: SUN, band: SUN }, hem: { line: CREAM, bars: [CORAL, SUN, TEAL, NIGHT] } };

export function buildOrmen({ scene, world, RAPIER, track, night }) {
  const C = roomCtx(scene, world, RAPIER, MATERIALS, night), N = track.N, near = ([x, z]) => track.nearest(x, z).index;
  const from = PARTS.map(([id, at]) => [id, near(at)]).sort((a, b) => a[1] - b[1]), part = (i) => { const k = ((i % N) + N) % N; return (from.filter((p) => p[1] <= k).pop() ?? from[from.length - 1])[0]; };
  const turn = Array.from({ length: N }, (_, i) => { const a = track.tangents[(i + N - 4) % N], b = track.tangents[(i + 4) % N]; return a.x * b.z - a.z * b.x; }); // hur skarp kurvan är och åt vilket håll
  // Högre vägg på kurvornas utsida, högst i skålen
  const ch = channel(track, { high: (i, s) => { const p = part(i), out = Math.max(0, Math.sign(s) * turn[i]); return (p === 'skal' ? 1.45 : 1.15) + Math.min(1, out * 1.2) * (p === 'skal' ? 0.75 : 0.4); } });
  if (world) { ch.solid(C); stairSlope(C); }
  const i0 = near([STAIR.lip, 14]), cuts = [[i0, i0 + 2]];
  paint(C, track, ch, part, near, cuts); stairs(C, track); bridge(C, night); pipe(C, track, ch, near);
  const trees = park(C, track, ch, night, part);
  if (scene) {
    land(scene, track, ch);
    addPark(scene, { radius: 70, h: 26, night });
    const live = [...growTrees(scene, trees), ...growLawn(scene, { size: 78, roadHalf: 0, reach: 8, thick: [[1.6, 1], [3.5, 0.6], [6, 0.35], [Infinity, 0.12]], tint: [1.4, 1.3, 1.2], ground: (x, z) => ch.ground(x, z).y, roadDist: (x, z) => Math.sqrt(track.nearest(x, z).d2) - ch.deck, clip: (x, z) => (C.hard.some((h) => Math.hypot(x - h[0], z - h[1]) < h[2]) ? -1 : 0) })];
    scene.userData.tick = plantTick(live);
    C.B.flush(scene);
  }
  return [];
}

// Rännans yta, målade linjer, färgband och väggmålningar
function paint(C, track, ch, part, near, cuts) {
  if (!C.B) return; const N = track.N, B = C.B, full = [-2.4, -2.16, -2, -1.86, -1.7, -1.54, -1.38, -1.22, -1.1, -1, -0.5, 0, 0.5, 1, 1.1, 1.22, 1.38, 1.54, 1.7, 1.86, 2, 2.16, 2.4], tone = rng(5);
  const spans = []; for (let a = 0; a < N;) { let b = a + 1; while (b < N && part(b) === part(a) && b - a < 24) b++; spans.push([a, b, part(a)]); a = b; }
  const holes = (a, b) => { let out = [[a, b]]; for (const [u, v] of cuts) out = out.flatMap(([p, q]) => (v <= p || u >= q ? [[p, q]] : [[p, u], [v, q]].filter(([x, y]) => y > x))); return out; };
  let k = 0;
  for (const [a, b, id] of spans) {
    const S = STYLE[id], z = '@' + k++, put = (key, u, v, qs, col, lift) => B.add(key + z, ch.sheet(u, v, qs, { lift }), rgb(col));
    for (const [u, v] of holes(a, b)) put('chan', u, v, full, S.all ?? RAW);
    if (!holes(a, b).every(([u, v]) => u === a && v === b)) for (const [u, v] of cuts) for (const s of [1, -1]) put('chan', Math.max(a, u), Math.min(b, v), full.filter((q) => q * s >= 1).sort((p, q) => p - q), S.all ?? RAW); // vid trappan finns bara väggarna
    for (const s of [1, -1]) {
      const L = [0.82, 0.96].map((q) => q * s).sort((p, q) => p - q); for (const [u, v] of holes(a, b)) put('chanpaint', u, v, L, S.line, 0.003);
      if (S.band) put('chanpaint', a, b, [1.62, 1.72, 1.82].map((q) => q * s).sort((p, q) => p - q), S.band, 0.003);
    }
    if (S.bars) for (let i = a; i + 4 <= b; i += 8) put('chanpaint', i, i + 4, [-0.76, -0.3, 0.3, 0.76], S.bars[Math.floor(i / 8) % 4], 0.0035);
    // Kanten uppe: stålrör
    for (const s of [1, -1]) for (let i = a; i < b; i++) { const p = ch.pos(i, s, 2.01), q = ch.pos(i + 1, s, 2.01); B.add('coping' + z, rod(p[0], p[1] + 0.012, p[2], q[0], q[1] + 0.012, q[2], 0.028, 7), rgb(0x9a9ea0)); }
  }
  // Väggmålningar, omväxlande sidor, där väggen är någorlunda rak eller svagt böjd
  let t = 0; const pipe = [near(PIPE.from) - 2, near(PIPE.to) + 2];
  for (let i = 6; i < N - 8; i += 8 + Math.floor(tone() * 3)) for (const s of tone() < 0.7 ? [1, -1] : [t % 2 ? 1 : -1]) {
    if (i + 6 > pipe[0] && i < pipe[1]) continue; const k = t++ % 8, len = 5.2, g = ch.sheet(i, i + len, [1.16, 1.3, 1.44, 1.58, 1.72, 1.84, 1.93].map((q) => q * s), { lift: 0.005, fit: true, step: 0.65 }), uv = g.attributes.uv;
    for (let n = 0; n < uv.count; n++) { const u = s > 0 ? uv.getX(n) : 1 - uv.getX(n), v = uv.getY(n); uv.setXY(n, ((k % 2) + 0.004 + u * 0.992) / 2, 1 - (Math.floor(k / 2) + 1 - (0.01 + v * 0.98)) / 4); }
    B.add('tags@' + Math.floor(i / 60), g, [1, 1, 1]);
  }
}

// Trappan under hoppet: tre steg tvärs över rännan
function stairs(C, track) {
  if (!C.B) return; const n = 3, L = (STAIR.land - STAIR.lip) / n, w = track.roadHalf * 2 + 1.0;
  for (let k = 0; k < n; k++) { const h = STAIR.h * (n - k - 0.35) / n, x = STAIR.lip + (k + 0.5) * L; C.B.add('concrete', box(L + 0.02, h, w, x, h / 2, 14), rgb(0xa8a297)); C.B.add('lacquer', box(0.05, 0.012, w - 0.1, x + L / 2 - 0.04, h + 0.004, 14), rgb(0xe0ab22)); }
  C.B.add('concrete', box(0.05, STAIR.h, w, STAIR.lip, STAIR.h / 2 - 0.004, 14), rgb(0xa8a297));
}
// En bil som inte når över rullar nedför trappan i stället för att fastna
function stairSlope(C) {
  const L = STAIR.land - STAIR.lip, a = Math.atan2(STAIR.h, L);
  C.world.createCollider(C.RAPIER.ColliderDesc.cuboid(Math.hypot(L, STAIR.h) / 2, 0.02, 1.8).setTranslation((STAIR.lip + STAIR.land) / 2 - 0.02, STAIR.h / 2 - 0.045, 14).setRotation({ x: 0, y: 0, z: Math.sin(-a / 2), w: Math.cos(a / 2) }).setFriction(0.8), C.body);
}

// Gångbron: betongbalkar på pelare, räcke av stål och ljusslingor i taket
function bridge(C, night) {
  if (!C.B) return; const { x0, x1, z, w, y } = BRIDGE, L = x1 - x0, cx = (x0 + x1) / 2, B = C.B, c = rgb(0xa39d92);
  B.add('concwall', box(L + 3, 0.3, w, cx, y + 0.45, z), c); for (const s of [-1, 1]) { B.add('concwall', box(L + 3, 0.62, 0.3, cx, y + 0.31, z + s * (w / 2 - 0.15)), c); B.add('concwall', box(L + 3, 0.14, 0.4, cx, y + 0.67, z + s * (w / 2 - 0.12)), rgb(0xb4aea2)); }
  B.add('slab', box(L + 3, 0.03, w - 0.8, cx, y + 0.615, z), rgb(0x9a958a));
  for (const x of [x0 + 0.1, 25.25, x1 - 0.1]) B.add('concwall', box(0.5, y - 0.9, w - 0.4, x, (y + 0.9) / 2, z), c);
  for (const s of [-1, 1]) { const zz = z + s * (w / 2 - 0.12); for (let x = x0 - 1; x <= x1 + 1; x += 0.14) B.add('coping', rod(x, y + 0.74, zz, x, y + 1.62, zz, 0.007, 5), rgb(0x3a4a48)); for (const h of [0.86, 1.64]) B.add('coping', rod(x0 - 1.2, y + h, zz, x1 + 1.2, y + h, zz, 0.024, 8), rgb(0x3a4a48)); }
  for (let k = 0; k < 4; k++) bulbs(C, [x0 + 0.5, y - 0.04, z - 0.95 + k * 0.63], [x1 - 0.5, y - 0.04, z - 0.95 + k * 0.63], 34, 0.1, 5, night);
}
// Ljusslinga som hänger i bågar
function bulbs(C, a, b, n, sag, arcs, night) {
  const at = (t) => { const f = (t * arcs) % 1; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * f * (1 - f), a[2] + (b[2] - a[2]) * t]; };
  for (let k = 0; k < n; k++) { const p = at(k / n), q = at((k + 0.999) / n), m = at((k + 0.5) / n); C.B.add('black', rod(...p, ...q, 0.004, 4), rgb(0x141414)); C.B.add('lit', new THREE.SphereGeometry(0.028, 8, 6).translate(m[0], m[1] - 0.035, m[2]), night ? [5, 3.2, 1.4] : [3, 2.2, 1.3]); }
}

// Betongröret: valv över rännan med fogar mellan bitarna och jord ovanpå
function pipe(C, track, ch, near) {
  const a = near(PIPE.from), b = near(PIPE.to), n = 18, ring = (i, R, up) => Array.from({ length: n + 1 }, (_, k) => { const L = ch.pos(i, 1, 2.02), Q = ch.pos(i, -1, 2.02), t = PI * k / n, u = 0.5 + Math.cos(t) * 0.5 * R, h = (L[1] + Q[1]) / 2; return [Q[0] + (L[0] - Q[0]) * u, h + Math.sin(t) * up - 0.05, Q[2] + (L[2] - Q[2]) * u]; });
  const quad = (key, p, q, r, s, c) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...p, ...q, ...r, ...p, ...r, ...s], 3)); C.B.add(key, g, rgb(c)); };
  if (!C.B) return;
  for (let i = a; i < b; i++) { const A = ring(i, 1, 1.75), D = ring(i + 1, 1, 1.75), E = ring(i, 1.1, 2.0), F = ring(i + 1, 1.1, 2.0), joint = (i - a) % 4 === 0; for (let k = 0; k < n; k++) { quad('concwall', A[k], A[k + 1], D[k + 1], D[k], joint ? 0x8a857a : 0xa8a297); quad('concwall', E[k], F[k], F[k + 1], E[k + 1], joint ? 0x8f8a7e : 0xb0aa9e); if (i === a) quad('concwall', A[k], E[k], E[k + 1], A[k + 1], 0xb8b2a6); if (i === b - 1) quad('concwall', D[k], D[k + 1], F[k + 1], F[k], 0xb8b2a6); } }
  const top = (i) => { const r = ring(i, 1, 1.7); return r[n / 2]; }; const p = top(a), q = top(b); bulbs(C, p, q, 22, 0.08, 4, C.night);
}

// Marken: gräs i nivå med rännans kant
function land(scene, track, ch) {
  const size = 84, cell = 0.42, n = Math.round(size / cell), P = [], U = [], I = [], cut = [];
  for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) { const x = -size / 2 + a * cell, z = -size / 2 + b * cell, g = ch.ground(x, z), low = g.d < ch.deck - 0.32; cut.push(low); const out = Math.max(Math.abs(x), Math.abs(z)); P.push(x, low ? g.y - 1.6 : g.y - 0.012 - Math.max(0, out - 38) * 0.02, z); U.push(x / 2, z / 2); }
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const A = b * (n + 1) + a, B = A + 1, D = A + n + 1, E = D + 1; if (cut[A] && cut[B] && cut[D] && cut[E]) continue; I.push(A, D, B, B, D, E); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  const m = new THREE.Mesh(flatLane(g), turfMaterial()); m.receiveShadow = true; scene.add(m);
  const o = new THREE.Mesh(flatLane(new THREE.RingGeometry(40, 260, 64, 1).rotateX(-PI / 2)), turfMaterial()); o.position.y = 1.0; o.receiveShadow = true; scene.add(o);
}

// Bänkar, containrar, lyktor, planteringar och björkar i parken
function park(C, track, ch, night) {
  const r = rng(404), taken = [], trees = []; C.hard = [];
  const free = (x, z, R) => Math.sqrt(track.nearest(x, z).d2) > ch.deck + R && taken.every((t) => Math.hypot(t[0] - x, t[1] - z) > t[2] + R) && !(x > BRIDGE.x0 - 3 && x < BRIDGE.x1 + 3 && Math.abs(z - BRIDGE.z) < BRIDGE.w / 2 + R);
  const beside = (i, s, off) => { const p = track.pts[i], m = track.normals[i]; return [p.x + m.x * (ch.deck + off) * s, p.z + m.z * (ch.deck + off) * s, Math.atan2(-m.x * s, -m.z * s)]; };
  const put = (it, x, z, rot, R) => { taken.push([x, z, R]); if (it.hard !== false) C.hard.push([x, z, R * 0.8]); it.draw(frame(C, x, z, rot, ch.ground(x, z).y), r); };
  // Lyktor med jämna mellanrum och ljusslingor mellan dem
  for (let i = 4; i < track.N; i += 26) for (const s of i % 52 === 4 ? [1, -1] : [-1, 1]) { const [x, z, rot] = beside(i, s, 0.45); if (!free(x, z, 0.3)) continue; put(lamp(night), x, z, rot, 0.3); break; }
  if (C.B) for (const it of ITEMS) for (let k = 0, got = 0; k < 400 && got < it.count; k++) { const s = r() < 0.5 ? 1 : -1, R = Math.hypot(it.w, it.d) / 2, [x, z, rot] = beside(Math.floor(r() * track.N), s, it.d / 2 + 0.25 + r() * (it.back ?? 0.5)); if (free(x, z, Math.max(it.d / 2, R * 0.8) + 0.05)) { put(it, x, z, rot + (it.turn ? (r() - 0.5) * it.turn : 0), R); got++; } }
  for (let k = 0, seed = 1; k < 900 && trees.length < 90; k++) { const x = (r() - 0.5) * 100, z = (r() - 0.5) * 88, close = trees.length < 34; if (close && Math.max(Math.abs(x) - 34, Math.abs(z) - 26) > 0) continue; if (!free(x, z, 0.7) || trees.some((t) => Math.hypot(t.x - x, t.z - z) < 2.6)) continue; taken.push([x, z, 0.4]); trees.push({ x, z, y: Math.max(Math.abs(x), Math.abs(z)) > 41 ? 1 : ch.ground(x, z).y - 0.05, h: 11 + r() * 7, s: 2.6 + r() * 1.3, seed: seed++, tint: 0.4 + r() * 0.6, far: Math.max(Math.abs(x) - 36, Math.abs(z) - 28) > 0 }); }
  return trees;
}
