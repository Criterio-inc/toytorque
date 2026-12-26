import * as THREE from 'three';
import { rng } from './artKit.js';
import { box, cyl, rod, rgb, frame } from './roomKit.js';
import { claim } from './roadside.js';
import { sash, door } from './houseFront.js';
import { PI, shade } from './propKit.js';
import { W1 } from './harbourKit.js';
import * as I from './spokstadenItems.js';

// ---------------------------------------------------------------------------
// Spökstadens stora delar: trähusen längs gatan med verandor, klippväggarna,
// gruvans timmerstöttor och räls, lastrampen i ravinen, ässjan, valvdörren
// och öknen utanför stan.
// ---------------------------------------------------------------------------

// Klippblock: kantigt klot med avsatser, står på marken
export function rockGeo(r, rx, h, rz, detail = 3, jag = 0.22) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, a = r() * 9, b = r() * 9, c = r() * 9, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = 1 / (x ** 4 + y ** 4 + z ** 4) ** 0.25, n = Math.sin(x * 3.1 + a) * Math.cos(y * 3.7 + b) + 0.6 * Math.sin(z * 5.3 + c + x * 2) + 0.35 * Math.sin(y * 11 + a + Math.sin(x * 4 + b)), k = q * (0.86 + n * jag * 0.5), t = Math.max(0, h * 0.4 + y * k * h * 0.62), wide = 1 - 0.32 * t / h;
    p.setXYZ(i, x * k * rx * wide, t - 0.01, z * k * rz * wide); col.fill((0.55 + 0.45 * Math.min(1, t / (h * 0.5))) * (0.92 + n * 0.09), i * 3, i * 3 + 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
// Torr grästuva: smala böjda strån
export function tuft(add, r, w, d, h, n = 20, z0 = 0, x0 = 0) {
  const P = [], C = []; for (let k = 0; k < n; k++) { const x = x0 + (r() - 0.5) * w, z = z0 + (r() - 0.5) * d, a = r() * 6.28, L = h * (0.5 + r() * 0.7), t = 0.004 + r() * 0.003, bx = Math.cos(a) * L * 0.5, bz = Math.sin(a) * L * 0.5, sx = -Math.sin(a) * t, sz = Math.cos(a) * t, m = [x + bx * 0.35, L * 0.62, z + bz * 0.35], v = 0.7 + r() * 0.5; P.push(x - sx, 0, z - sz, x + sx, 0, z + sz, m[0] + sx, m[1], m[2] + sz, x - sx, 0, z - sz, m[0] + sx, m[1], m[2] + sz, m[0] - sx, m[1], m[2] - sz, m[0] - sx, m[1], m[2] - sz, m[0] + sx, m[1], m[2] + sz, x + bx, L * 0.92, z + bz); for (let q = 0; q < 27; q++) C.push(v * (q < 9 ? 0.75 : 1)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); add('gras', g, rgb(0xb89a58));
}

// --- Klippväggen: skiktade avsatser. Normalen pekar åt höger sett från a mot b -------------------
export function cliff(C, ax, az, bx, bz, H, { seed = 1, depth = 0.7, col = 0xb0603a, y0 = 0, lean = 0.16, key = 'klippa', step = 0.42 } = {}) {
  if (!C.B) return; const L = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.ceil(L / step)), m = Math.ceil(H / (step * 0.62)), dx = (bx - ax) / L, dz = (bz - az) / L, nx = -dz, nz = dx, r = rng(seed), s = Array.from({ length: 60 }, () => r()), P = [], K = [];
  const off = (u, y) => { const v = y * 1.25 + Math.sin(u * 0.7 + seed) * 0.5, k = Math.floor(v), f = v - k, e = Math.max(0, (f - 0.72) / 0.28), a = s[((k % 60) + 60) % 60], b = s[(((k + 1) % 60) + 60) % 60], ledge = a + (b - a) * e, crack = Math.max(0, Math.sin(u * 1.9 + Math.sin(y * 0.7 + seed) * 0.9 + a * 5) - 0.86) * 3.2; return depth * (0.1 + ledge * 0.55 + 0.24 * Math.sin(u * 1.13 + seed * 2 + y * 0.4) + 0.12 * Math.sin(u * 4.1 + y * 3.3 + seed)) - crack * depth * 0.5 - y * lean; };
  const V = (i, j) => { const u = L * i / n, y = H * j / m, o = off(u + ax + az, y); return [ax + dx * u + nx * o, y0 + y, az + dz * u + nz * o, 0.62 + Math.min(0.42, Math.max(0, o + y * lean) / depth * 0.62)]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = V(i, j), b = V(i + 1, j), c = V(i + 1, j + 1), d = V(i, j + 1); for (const q of (i + j) % 2 ? [a, b, c, a, c, d] : [a, b, d, b, c, d]) { P.push(q[0], q[1], q[2]); K.push(q[3], q[3], q[3]); } }
  const flip = () => { for (let i = 0; i < P.length; i += 9) for (const A of [P, K]) for (let q = 0; q < 3; q++) { const t = A[i + 3 + q]; A[i + 3 + q] = A[i + 6 + q]; A[i + 6 + q] = t; } };
  const g = new THREE.BufferGeometry(); const make = () => { g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.computeVertexNormals(); }; make(); const N = g.attributes.normal; let dot = 0; for (let i = 0; i < N.count; i++) dot += N.getX(i) * nx + N.getZ(i) * nz; if (dot < 0) { flip(); make(); } C.B.add(key, g, rgb(col));
}

// --- Trähusen: falsk fasad, veranda och skylt ----------------------------------------------------------
// F: ram i väggens fot med gatan åt +z. deep är verandans djup
export function house(C, F, seed, { w = 4.6, H = 4.8, col = 0x8a7058, key = null, deep = 1.3, top = 0, shut = null, doorCol = 0x5a3a28, night = false, open = 0 }) {
  const r = rng(seed), D = rgb(0x5e4630), hw = w / 2, n = Math.max(2, Math.round(w / 2.3)); for (let k = 0; k <= n; k++) { const x = -hw + 0.08 + k * (w - 0.16) / n; if (open && Math.abs(x) < open / 2) continue; const [px, pz] = F.at(x, deep); F.solid(0.07, 1.3, 0.07, x, 1.3, deep, 0, 0.1); claim(C, px, pz, 0.13, 0.13, F.rot); }
  if (!C.B) return; const hole = open ? open / 2 : 0;
  // Stående eller liggande panel, bräda för bräda så att fasaden får liv
  const ver = seed % 2, rows = Math.round((H - 0.05) / 0.19); if (ver) for (let k = 0, m = Math.round(w / 0.2); k < m; k++) { const x = -hw + (k + 0.5) * w / m, y0 = Math.abs(x) < hole ? 2.75 : 0; F.box('wood', w / m - 0.007, H - y0, 0.05, x, y0 + (H - y0) / 2, 0.03 + r() * 0.008, shade(col, 0.76 + r() * 0.4)); if (k) F.box('wood', 0.035, H - y0, 0.02, x - w / m / 2, y0 + (H - y0) / 2, 0.062, shade(col, 0.7)); } else for (let k = 0; k < rows; k++) { const y = (k + 0.5) * H / rows, parts = y < 2.75 && open ? [[-hw, -hole], [hole, hw]] : [[-hw, -hw + w * (0.3 + r() * 0.4)], null]; if (!parts[1]) parts[1] = [parts[0][1], hw]; for (const [a, b] of parts) F.add('wood', box(b - a - 0.006, H / rows - 0.004, 0.035, 0, 0, 0).rotateX(-0.07).translate((a + b) / 2, y, 0.035), shade(col, 0.76 + r() * 0.4)); }
  for (const s of [-1, 1]) F.box('wood', 0.16, H, 0.1, s * (hw - 0.07), H / 2, 0.05, D);
  // Krön: rak, trappad eller med rundel
  F.box('wood', w + 0.24, 0.14, 0.34, 0, H + 0.02, 0.1, D); F.box('wood', w + 0.12, 0.1, 0.22, 0, H - 0.12, 0.08, shade(0x5e4630, 1.25)); for (let x = -hw + 0.2; x < hw; x += 0.42) F.box('wood', 0.07, 0.2, 0.2, x, H - 0.26, 0.12, D);
  if (top === 1) { F.box('wood', w * 0.52, 0.62, 0.08, 0, H + 0.4, 0.04, rgb(col)); F.box('wood', w * 0.56, 0.1, 0.24, 0, H + 0.74, 0.08, D); } if (top === 2) { F.add('wood', new THREE.CylinderGeometry(w * 0.27, w * 0.27, 0.08, 30, 1, false, -PI / 2, PI).rotateX(-PI / 2).rotateZ(0).translate(0, H + 0.08, 0.04), rgb(col)); F.add('wood', new THREE.TorusGeometry(w * 0.27, 0.05, 7, 30, PI).translate(0, H + 0.08, 0.08), D); }
  // Fönster på övervåningen, dörr och fönster under verandan
  const lit = night ? 0.7 : 0.12, up = Math.max(2, Math.round(w / 1.7)), signed = key && H < 5.2; if (H > 4.7 && !signed) for (let k = 0; k < up; k++) sash(F, r, -hw + (k + 0.5) * w / up, H - 1.62, 0.72, 1.05, { lit: r() < lit, frame: 0xb0a284, box: false, shut });
  if (key) { const y = signed ? H - 0.78 : 3.42; const sw = Math.min(w - 0.7, 2.9), sh = 0.72; F.add('wood', box(sw + 0.14, sh + 0.14, 0.06, 0, y, 0.1, 1, 0.012), D); F.add('skylt', I.SKYLT.plane(key, sw, sh).translate(0, y, 0.136), W1); }
  if (!open) { door(F, r, (seed % 3 - 1) * w * 0.12, 0.92, 2.0, doorCol, { glow: false }); for (const s of [-1, 1]) { const x = s * w * 0.32 + (seed % 3 - 1) * 0.06; if (r() < 0.25 && !night) for (let k = 0; k < 5; k++) F.add('wood', box(1.05, 0.15, 0.03, 0, 0, 0).rotateZ((r() - 0.5) * 0.22).translate(x, 0.95 + k * 0.23, 0.11), shade(col, 0.7 + r() * 0.5)); else sash(F, r, x, 0.86, 0.82, 1.15, { lit: r() < lit + 0.1, frame: 0xb0a284, box: false }); } }
  // Verandan: trägolv, stolpar med snedsträvor och ett sluttande tak av spån
  for (let k = 0, m = Math.round(w / 0.21); k < m; k++) { const x = -hw + (k + 0.5) * w / m; if (Math.abs(x) < hole) continue; F.box('wood', w / m - 0.01, 0.045, deep + 0.1, x, 0.022, (deep + 0.1) / 2, shade(0x9a8064, 0.72 + r() * 0.42)); } const y1 = 2.98, y0 = 2.62, S = Math.hypot(deep + 0.42, y1 - y0), a = Math.atan2(y1 - y0, deep + 0.42);
  for (let j = 0; j < Math.ceil(S / 0.24); j++) for (let k = 0, m = Math.round(w / 0.3); k < m; k++) { const u = (j + 0.5) / Math.ceil(S / 0.24); F.add('wood', box(w / m - 0.008, 0.022, 0.29, 0, 0, 0).rotateX(a + 0.06).translate(-hw + (k + 0.5) * w / m, y1 - u * (y1 - y0) + 0.04, u * (deep + 0.42)), shade(0x7a6450, 0.68 + r() * 0.5)); }
  F.box('wood', w, 0.12, 0.1, 0, 2.6, deep, D); for (let k = 0; k <= n; k++) { const x = -hw + 0.08 + k * (w - 0.16) / n; F.add('wood', rod(x, y1 - 0.08, 0.05, x, y0 - 0.04, deep + 0.36, 0.035, 6), D); if (open && Math.abs(x) < open / 2) continue; F.box('wood', 0.13, 2.6, 0.13, x, 1.3, deep, shade(0x8a7058, 0.8 + r() * 0.3)); F.box('wood', 0.19, 0.24, 0.19, x, 0.12, deep, D); for (const s of [-1, 1]) if (Math.abs(x + s * 0.4) < hw) F.add('wood', rod(x, 2.12, deep, x + s * 0.4, 2.55, deep, 0.035, 6), D); }
  tuft((k, g, c) => F.add(k, g, c), r, w, 0.2, 0.24, Math.round(w * 9), deep + 0.24);
}

// --- Gruvan: stöttor tvärs över vägen, räls längs den --------------------------------------------------------
export function timberSets(C, track, inside, skip) {
  const T = track, D = 0x6e5238, hw = T.roadHalf + 0.3, r = rng(12); let last = -9;
  for (let i = 0; i < T.N; i++) {
    const p = T.pts[i], t = T.tangents[i]; if (!inside(p.x, p.z) || i - last < 5 || skip(p.x, p.z)) continue; last = i; const F = frame(C, p.x, p.z, Math.atan2(t.x, t.z));
    for (const s of [-1, 1]) { const [px, pz] = F.at(s * hw, 0); F.solid(0.1, 1.2, 0.1, s * hw, 1.2, 0, 0, 0.1); claim(C, px, pz, 0.13, 0.13, F.rot); if (!C.B) continue; F.add('wood', box(0.2, 2.42, 0.2, 0, 1.21, 0, 1, 0.02).rotateZ(s * 0.03).translate(s * hw, 0, 0), shade(D, 0.75 + r() * 0.4)); F.add('wood', rod(s * hw, 1.95, 0, s * (hw - 0.5), 2.4, 0, 0.055, 7), shade(D, 0.8)); }
    if (!C.B) continue; F.box('wood', hw * 2 + 0.55, 0.22, 0.22, 0, 2.5, 0, shade(D, 0.85 + r() * 0.3)); for (let k = 0; k < 7; k++) F.box('wood', 0.26, 0.05, 2.7, -hw + 0.1 + k * (hw * 2 - 0.2) / 6, 2.64 + (k % 2) * 0.03, 1.35, shade(D, 0.55 + r() * 0.4));
    if ((i / 5 | 0) % 2 === 0) { const s = (i / 5 | 0) % 4 ? 1 : -1; I.oilLamp((k, g, c) => F.add(k, g, c), s * (hw - 0.24), 1.98, 0.02, 1.1); F.add('steel', rod(s * (hw - 0.24), 2.28, 0, s * (hw - 0.24), 2.42, 0, 0.006, 5), rgb(0x2a2a2a)); }
  }
}
export function rails(C, track, inside) {
  if (!C.B) return; const T = track, r = rng(8);
  for (let i = 0; i < T.N; i++) { const a = T.pts[i], b = T.pts[(i + 1) % T.N]; if (!inside(a.x, a.z) || !inside(b.x, b.z) || T.isGap[i] || T.isGap[(i + 1) % T.N]) continue; const L = Math.hypot(b.x - a.x, b.z - a.z), rot = Math.atan2(b.x - a.x, b.z - a.z), s = -Math.atan2(b.y - a.y, L), put = (g) => g.rotateX(s).rotateY(rot).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    for (const q of [-1, 1]) { C.B.add('steel', put(box(0.05, 0.02, L + 0.03, q * 0.42, 0.018, 0)), rgb(0x7a6656)); C.B.add('steel', put(box(0.09, 0.01, L + 0.03, q * 0.42, 0.012, 0)), rgb(0x4a3a30)); } for (const u of [-0.25, 0.25]) C.B.add('wood', put(box(1.25, 0.012, 0.15, (r() - 0.5) * 0.06, 0.009, u * L)), shade(0x6a5038, 0.7 + r() * 0.4)); }
}
export function trestle(C, track, K, z) { // lastrampen med bockar under och en torr bäckfåra i gluggen
  if (!C.B) return; const { up, lip, land, h } = K, hw = track.roadHalf, L = Math.hypot(up - lip, h), a = -Math.atan2(h, up - lip), add = (k, g, c) => C.B.add(k, g, c), T = (g) => g.rotateZ(a).translate((up + lip) / 2, h / 2, z), n = 17, r = rng(4), D = rgb(0x5a422e);
  for (let k = 0; k < n; k++) add('wood', T(box(L / n - 0.012, 0.045, hw * 2 + 0.16 + r() * 0.16, -L / 2 + (k + 0.5) * L / n, -0.002, 0)), shade(0x94775a, 0.75 + r() * 0.4)); for (const s of [-1, 0, 1]) add('wood', T(box(L, 0.16, 0.12, 0, -0.1, s * (hw - 0.08))), D);
  for (const x of [lip + 0.16, lip + 1.4]) { const y = (up - x) / (up - lip) * h; for (const s of [-1, 1]) { add('wood', rod(x, y - 0.1, z + s * (hw - 0.08), x, 0, z + s * (hw + 0.12), 0.07, 8), D); } add('wood', box(0.12, 0.12, hw * 2 + 0.1, x, Math.max(0.08, y - 0.16), z), D); }
  add('steel', T(box(0.1, 0.014, hw * 2 + 0.2, -L / 2 + 0.06, 0.03, 0)), rgb(0x6a5040));
  const m = (lip + land) / 2; for (let k = 0; k < 90; k++) { const R = 0.03 + r() * 0.05, x = m + (r() - 0.5) * (lip - land - 0.2), q = (r() - 0.5) * 6.4; add('klippa', new THREE.IcosahedronGeometry(R, 1).scale(1.3, Math.abs(q) > hw ? 0.6 : 0.14, 1).rotateY(r() * 6).translate(x, 0.008, z + q), shade(0x9a7a64, 0.6 + r() * 0.6)); } add('grus', new THREE.PlaneGeometry(lip - land - 0.1, 6.4, 3, 8).rotateX(-PI / 2).translate(m, 0.0075, z), rgb(0x7a5844));
}

// --- Ässjan i smedjan och valvdörren till banken ----------------------------------------------------------------
export function forge(C, [x, z]) {
  const F = frame(C, x, z, PI / 2); F.solid(1.0, 0.8, 0.75, 0, 0.8, -0.1, 0, 0.2); claim(C, x - 0.1, z, 0.8, 1.05); if (!C.B) return; const r = rng(31), s = 0x6a5a50;
  for (let j = 0; j < 4; j++) for (let k = 0; k < 6; k++) F.box('slab', 0.325, 0.205, 1.4, -0.85 + k * 0.338 + (j % 2) * 0.05, 0.11 + j * 0.212, -0.1, shade(s, 0.75 + r() * 0.5)); F.box('slab', 2.1, 0.09, 1.55, 0, 0.9, -0.1, rgb(0x54483f));
  for (let k = 0; k < 90; k++) { const a = r() * 6.28, q = Math.sqrt(r()) * 0.5, hot = q < 0.32; F.add(hot && k % 3 ? 'lit' : 'black', new THREE.IcosahedronGeometry(0.045 + r() * 0.03, 0).translate(Math.cos(a) * q * 1.2, 0.95 + (0.5 - q) * 0.22, -0.1 + Math.sin(a) * q * 0.8), hot && k % 3 ? [4 + r() * 3, 1 + r() * 0.9, 0.12] : rgb(0x1a1818)); }
  for (let k = 0; k < 9; k++) F.add('lit', new THREE.ConeGeometry(0.05, 0.2 + r() * 0.18, 7).translate((r() - 0.5) * 0.4, 1.14, -0.1 + (r() - 0.5) * 0.25), [5, 1.9, 0.3]);
  F.add('steel', new THREE.CylinderGeometry(0.28, 1.25, 0.85, 4, 1, true).rotateY(PI / 4).scale(1, 1, 0.72).translate(0, 2.25, -0.1), rgb(0x3a3634)); F.box('slab', 0.62, 1.2, 0.5, 0, 3.0, -0.1, rgb(s)); for (const q of [-1, 1]) for (const w of [-0.65, 0.45]) F.add('steel', cyl(0.03, 0.03, 0.95, q * 0.92, 0.92, w, 10), rgb(0x3a3634)); F.box('steel', 1.9, 0.06, 1.24, 0, 1.86, -0.1, rgb(0x2e2a28));
  for (const [q, e] of [[-0.62, 0.52], [0.66, 0.5]]) F.add('steel', rod(q, 0.98, -0.1, q * 1.2, 1.0, e, 0.014, 7), rgb(0x7a5a4a));
  // Blåsbälgen
  const G = (k, g, c) => F.add(k, g.translate(-1.35, 0.9, -0.2), c); for (let k = 0; k < 6; k++) G('lader', new THREE.CylinderGeometry(0.3, 0.3, 0.05, 24).scale(1, 1, 1.35).translate(0, k * 0.055, 0), shade(0x6a3a20, k % 2 ? 0.7 : 1.1)); for (const y of [-0.05, 0.34]) G('wood', new THREE.CylinderGeometry(0.33, 0.33, 0.04, 24).scale(1, 1, 1.35).translate(0, y, 0), rgb(0x7a5a3c)); G('steel', rod(0.25, 0.12, 0, 0.8, 0.1, 0.05, 0.04, 9), rgb(0x3a3634)); G('wood', rod(0, 0.36, 0.4, 0, 0.6, 1.0, 0.025, 8), rgb(0x8a7058)); for (const s of [-0.22, 0.22]) G('wood', rod(s, -0.9, 0, s, -0.06, 0, 0.04, 8), rgb(0x5a422e));
}
export function vaultDoor(F, d) { // rund stålport uppslagen inne i banken, med sprängt hål runt om
  const R = 1.3, x = d.w / 2 + 0.42, T = (k, g, c) => F.add(k, g.translate(0, R + 0.06, 0).translate(x + 0.95, 0, 0.32), c), s = rgb(0x8a9090); T('steel', cyl(R, R, 0.24, 0, -0.12, 0, 56).rotateX(PI / 2), s); T('steel', cyl(R * 0.86, R * 0.86, 0.32, 0, -0.16, 0, 56).rotateX(PI / 2), rgb(0x6e7474)); T('brass', new THREE.TorusGeometry(R * 0.7, 0.03, 8, 56).translate(0, 0, 0.16), rgb(0xb08a40));
  for (let k = 0; k < 12; k++) { const a = k * PI / 6; T('steel', cyl(0.055, 0.055, 0.26, 0, 0, 0, 14).rotateZ(-PI / 2 + a).translate(Math.cos(a) * R * 0.9, Math.sin(a) * R * 0.9, 0.06), rgb(0xb4babc)); T('steel', new THREE.SphereGeometry(0.03, 9, 7).translate(Math.cos(a + 0.26) * R * 0.78, Math.sin(a + 0.26) * R * 0.78, 0.17), rgb(0xb4babc)); } T('brass', new THREE.TorusGeometry(0.36, 0.028, 9, 36).translate(0, 0, 0.32), rgb(0xc09a4a)); for (let k = 0; k < 5; k++) { const a = k * 1.2566; T('brass', rod(0, 0, 0.32, Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0.32, 0.017, 8), rgb(0xc09a4a)); } T('steel', cyl(0.09, 0.11, 0.2, 0, 0, 0, 20).rotateX(PI / 2).translate(0, 0, 0.14), s);
}

// --- Öknen utanför: sand, bergsplatåer, vattentorn och kyrkogården ------------------------------------------------
export function desert(C, night) {
  const add = (k, g, c) => C.B.add(k, g, c), r = rng(77); add('sand', new THREE.CircleGeometry(420, 60).rotateX(-PI / 2).translate(0, -0.03, 0), rgb(0xb48a5c));
  const mesa = (x, z, R, H, seed) => { const q = rng(seed), n = 40, m = 14, P = [], K = [], s = Array.from({ length: m + 2 }, () => q()), V = (i, j) => { const a = i / n * PI * 2, t = j / m, e = 1 + 0.16 * Math.sin(a * 3 + seed) + 0.09 * Math.sin(a * 7 + seed * 2) + 0.05 * Math.sin(a * 17), foot = t < 0.32 ? 1.55 - t * 1.5 : 1.06 - (t - 0.32) * 0.18; return [x + Math.cos(a) * R * e * (foot + s[j] * 0.06), H * t, z + Math.sin(a) * R * e * (foot + s[j] * 0.06), 0.72 + s[j] * 0.35]; }; for (let i = 0; i < n; i++) { for (let j = 0; j < m; j++) { const a = V(i, j), b = V(i + 1, j), c = V(i + 1, j + 1), d = V(i, j + 1); for (const e of [a, c, b, a, d, c]) { P.push(e[0], e[1], e[2]); K.push(e[3], e[3], e[3]); } } const a = V(i, m), b = V(i + 1, m); P.push(x, H * 1.02, z, b[0], b[1], b[2], a[0], a[1], a[2]); K.push(...Array(9).fill(1)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.computeVertexNormals(); add('klippa', g, rgb(0xb8683e)); };
  for (const [x, z, R, H, s] of [[70, 62, 20, 26, 3], [20, 105, 26, 34, 4], [-55, 88, 18, 24, 5], [-110, 40, 30, 38, 6], [-95, -40, 22, 30, 7], [110, -10, 26, 32, 8], [-20, 160, 40, 44, 9], [60, -90, 34, 40, 10], [-46, -95, 30, 34, 11]]) mesa(x, z, R, H, s);
  // Vattentornet bakom södra husraden
  const W = (k, g, c) => add(k, g.translate(4.6, 0, 22.4), c), D = rgb(0x6a4e36); for (const x of [-1.1, 1.1]) for (const z of [-1.1, 1.1]) { W('wood', rod(x * 1.25, 0, z * 1.25, x, 5.6, z, 0.12, 8), D); } for (const y of [1.8, 3.7]) for (const s of [-1, 1]) { W('wood', rod(-1.25, y - 0.9, s * 1.2, 1.25, y + 0.9, s * 1.2, 0.05, 6), D); W('wood', rod(1.25, y - 0.9, s * 1.2, -1.25, y + 0.9, s * 1.2, 0.05, 6), D); } W('wood', cyl(1.75, 1.75, 0.14, 0, 5.6, 0, 24), D); for (let k = 0; k < 28; k++) { const a = k / 28 * PI * 2; W('wood', box(0.36, 2.3, 0.07, 0, 0, 0).rotateY(-a + PI / 2).translate(Math.cos(a) * 1.55, 6.9, Math.sin(a) * 1.55), shade(0x8a6a4a, 0.75 + r() * 0.4)); } for (const y of [6.0, 6.9, 7.8]) W('steel', new THREE.TorusGeometry(1.61, 0.03, 6, 44).rotateX(PI / 2).translate(0, y, 0), rgb(0x4a3a30)); W('wood', new THREE.ConeGeometry(1.95, 0.95, 24).translate(0, 8.5, 0), rgb(0x5a4634));
  for (const [x, z] of [[-27, 11.4], [-28.6, 13.8], [-26.6, 15.4], [-29.4, 9.6], [-30.5, 12]]) I.grave.draw({ add: (k, g, c) => add(k, g.rotateY(PI / 2 + r() * 0.3).translate(x, 0, z), c), box: (k, w, h, d, a, b, c, col) => add(k, box(w, h, d, a, b, c).rotateY(PI / 2).translate(x, 0, z), col) }, r);
  if (night) { // vålnaden på kyrkogården
    const g = new THREE.SphereGeometry(0.5, 34, 26, 0, PI * 2, 0, PI * 0.5), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), t = 1 - p.getY(i) / 0.5, k = 0.62 + t * t * 0.4 + t * 0.09 * Math.sin(a * 7); p.setXYZ(i, p.getX(i) * k, p.getY(i) * 3.4 + 0.5 - 0.1 * t * Math.sin(a * 7), p.getZ(i) * k); } g.computeVertexNormals(); add('spoke', g.translate(-25.4, 0.35, 12.6), [0.9, 1.3, 1.5]); for (const s of [-1, 1]) add('black', new THREE.SphereGeometry(0.05, 10, 8).scale(0.6, 1.3, 1).translate(-25.12, 1.82, 12.6 + s * 0.1), rgb(0x05070c));
  }
}
