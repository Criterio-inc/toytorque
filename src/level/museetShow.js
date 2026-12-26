import * as THREE from 'three';
import { box, cyl, rod, lathe, rgb, frame } from './roomKit.js';
import { rng } from './artKit.js';
import { claim } from './roadside.js';
import { PI, shade } from './propKit.js';

// ---------------------------------------------------------------------------
// Museets stora nummer, de som vägen går under: långhalsens skelett i entrén,
// månlandaren i rymdsalen och valen i havssalen. Här ligger också det som
// museets föremål delar: ben, skallar och planeter.
// ---------------------------------------------------------------------------

export const BONE = 0xd8c6a0;
const V = (a) => new THREE.Vector3(...a);

// Ett ben med knölar i båda ändar
export function bone(add, a, b, r = 0.06, r2 = r, col = BONE) {
  const A = V(a), B = V(b), L = A.distanceTo(B), e = Math.min(L * 0.16, r * 2.2), g = new THREE.LatheGeometry([[0, 0], [r * 1.25, e * 0.15], [r * 1.5, e * 0.55], [r * 1.05, e * 1.25], [(r + r2) * 0.42, L / 2], [r2 * 1.05, L - e * 1.25], [r2 * 1.5, L - e * 0.55], [r2 * 1.25, L - e * 0.15], [0, L]].map(([x, y]) => new THREE.Vector2(x, y)), 10);
  g.applyMatrix4(new THREE.Matrix4().compose(A, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()), new THREE.Vector3(1, 1, 1)));
  add('ben', g, rgb(col));
}
export const curve = (add, pts, r, n = 10, col = BONE, key = 'ben', seg = 6) => add(key, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V)), n, r, seg), rgb(col));

// En klump som formas av fn(x, y, z) => [x, y, z] ur en enhetssfär
export function blob(add, key, col, fn, w = 18, h = 12, tint = null) {
  const g = new THREE.SphereGeometry(1, w, h), p = g.attributes.position, K = tint && new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const q = [p.getX(i), p.getY(i), p.getZ(i)]; if (K) K.set(tint(...q), i * 3); p.setXYZ(i, ...fn(...q)); }
  if (K) g.setAttribute('color', new THREE.BufferAttribute(K, 3));
  g.computeVertexNormals(); add(key, g, typeof col === 'number' ? rgb(col) : col);
}

// Skalle med käke, ögonhålor och tänder. Nosen åt +x, bakkanten i origo. L = längden
export function skull(add, L = 0.6, { fang = 0.05, tall = 0.42, open = 0.28, teeth = 9 } = {}) {
  const H = L * tall, W = L * 0.36, c = rgb(BONE), hole = rgb(0x1c1610);
  blob(add, 'ben', BONE, (x, y, z) => { const t = (x + 1) / 2, k = 1 - t * 0.55; return [t * L, y * H * 0.5 * k + H * 0.35 - t * H * 0.08, z * W * 0.5 * (1 - t * 0.5)]; }, 20, 12);
  for (const s of [-1, 1]) {
    for (const [t, y, r] of [[0.3, 0.45, 0.16], [0.55, 0.4, 0.11], [0.88, 0.42, 0.05]]) add('black', new THREE.SphereGeometry(H * r, 10, 8).scale(1.2, 1, 0.5).translate(t * L, H * y, s * W * 0.47 * (1 - t * 0.48)), hole);
    for (let k = 0; k < teeth; k++) { const t = 0.42 + k / teeth * 0.52; add('ben', new THREE.ConeGeometry(fang * 0.3, fang * (0.7 + 0.5 * Math.sin(k * 2.1) ** 2), 5).rotateX(PI).translate(t * L, H * 0.1 - fang * 0.3, s * W * 0.4 * (1 - t * 0.5)), rgb(0xf0e6cc)); }
  }
  const J = (g) => g.rotateZ(-open).translate(L * 0.1, -H * 0.08, 0);
  for (const s of [-1, 1]) { add('ben', J(rod(0, 0, s * W * 0.42, L * 0.78, 0, s * W * 0.16, H * 0.08, 8)), c); for (let k = 0; k < teeth - 2; k++) { const t = 0.3 + k / teeth * 0.6; add('ben', J(new THREE.ConeGeometry(fang * 0.26, fang * 0.8, 5).translate(t * L * 0.86, H * 0.1, s * W * (0.42 - t * 0.29))), rgb(0xf0e6cc)); } }
  add('ben', J(new THREE.SphereGeometry(H * 0.12, 10, 8).scale(1.4, 0.8, 1).translate(L * 0.78, 0, 0)), c);
}

// --- Långhalsen: vägen går mellan benen, genom bröstkorgen ---------------------------
export function longneck(C, track, [x, z]) {
  const F = frame(C, x, z), off = track.roadHalf + 0.72;
  const legs = [[-2.6, 0.4], [2.2, -0.3]];
  for (const [u] of legs) for (const s of [-1, 1]) { F.solid(0.42, 0.9, 0.42, u, 0.9, s * off, 0, 0.1); const [a, b] = F.at(u, s * off); claim(C, a, b, 0.45, 0.45); }
  if (!C.B) return;
  const add = (k, g, c) => F.add(k, g, c), spine = new THREE.CatmullRomCurve3([[-14.6, 2.5, 0.9], [-12, 2.7, 0.5], [-9, 3.1, 0.1], [-6, 3.7, 0], [-3.4, 4.35, 0], [-1, 4.65, 0], [1.2, 4.6, 0], [2.8, 4.5, 0], [4.4, 4.9, 0], [6.2, 5.5, -0.2], [7.8, 5.75, -0.8], [9.2, 5.6, -1.6]].map(V));
  const n = 78;
  for (let k = 0; k <= n; k++) {
    const t = k / n, p = spine.getPointAt(t), d = spine.getTangentAt(t), body = Math.exp(-(((p.x - 0) / 4.6) ** 2)), r = 0.05 + 0.1 * body + 0.035 * Math.min(1, t * 2), up = 0.1 + 0.42 * body;
    add('ben', rod(p.x - d.x * 0.1, p.y - d.y * 0.1, p.z - d.z * 0.1, p.x + d.x * 0.1, p.y + d.y * 0.1, p.z + d.z * 0.1, r, 9), shade(BONE, 0.9 + (k % 3) * 0.06));
    add('ben', box(0.09, up, 0.035, p.x - 0.05, p.y + r + up / 2 - 0.02, p.z, 1, 0.012), rgb(BONE));
    for (const s of [-1, 1]) add('ben', rod(p.x, p.y, p.z, p.x - 0.03, p.y + 0.04, p.z + s * (r + 0.05 + 0.1 * body), 0.026, 5), rgb(BONE));
    if (p.x < -3.6 && k % 2) add('ben', rod(p.x, p.y, p.z, p.x - 0.1, p.y - 0.12 - r * 1.6, p.z, 0.02, 5), rgb(BONE));
  }
  for (let k = 0; k < 13; k++) { // revbenen är tunneln
    const u = -2.0 + k * 0.33, q = 1 - Math.abs(k - 6) / 13, y = 4.56, w = 1.0 + q * 0.62;
    for (const s of [-1, 1]) curve(add, [[u, y, s * 0.12], [u + 0.04, y - 0.12, s * w * 0.62], [u + 0.1, y - 0.75, s * w], [u + 0.18, y - 1.55, s * w * 0.98], [u + 0.26, y - 1.95 - q * 0.3, s * w * 0.62]], 0.045, 12);
  }
  for (const s of [-1, 1]) {
    // Bäcken och skulderblad
    blob(add, 'ben', BONE, (a, b, c) => [-2.7 + a * 0.75, 4.05 + b * 0.42 - a * 0.1, s * (0.42 + b * -0.14) + c * 0.07], 14, 10);
    blob(add, 'ben', BONE, (a, b, c) => [2.35 + a * 0.22 + b * -0.25, 3.75 + b * 0.75, s * (1.06 - b * 0.3) + c * 0.06], 14, 10);
    bone(add, [-2.6, 3.8, s * 0.72], [-2.0, 2.2, s * 1.75], 0.19, 0.16); bone(add, [-2.0, 2.15, s * 1.78], [-2.75, 0.62, s * 2.2], 0.13, 0.11); bone(add, [-1.95, 2.1, s * 1.92], [-2.7, 0.62, s * 2.36], 0.06, 0.06);
    bone(add, [2.2, 3.2, s * 1.22], [1.8, 2.05, s * 1.85], 0.16, 0.14); bone(add, [1.8, 2.0, s * 1.9], [2.2, 0.62, s * 2.22], 0.11, 0.09); bone(add, [1.86, 2.0, s * 2.02], [2.26, 0.62, s * 2.36], 0.06, 0.05);
    for (const [u, q] of [[-2.6, 0], [2.2, 0]]) { // fötter på var sin sockel
      add('marble', cyl(0.46, 0.5, 0.16, u, 0, s * off, 28), rgb(0x4a4038)); add('brass', cyl(0.505, 0.505, 0.025, u, 0.03, s * off, 28), rgb(0xb08a40));
      for (let k = -2; k <= 2; k++) { const a = k * 0.42 + q; bone(add, [u + 0.02, 0.6, s * (off - 0.08)], [u + 0.1 + Math.cos(a) * 0.22, 0.26, s * (off - 0.08) + Math.sin(a) * 0.24], 0.045, 0.04); add('ben', new THREE.ConeGeometry(0.045, 0.16, 7).rotateZ(-PI / 2).rotateY(-a).translate(u + 0.1 + Math.cos(a) * 0.32, 0.21, s * (off - 0.08) + Math.sin(a) * 0.32), rgb(0x9a866a)); }
    }
  }
  for (const u of [-12, -7, -3, 0.5, 3, 6.4]) { const q = spine.points.reduce((a, b) => (Math.abs(b.x - u) < Math.abs(a.x - u) ? b : a)); add('black', rod(q.x, q.y + 0.1, q.z, q.x, 6.6, q.z, 0.012, 5), rgb(0x1a1a1c)); }
  skull((k, g, c) => add(k, g.rotateZ(-0.35).rotateY(0.55).translate(9.2, 5.45, -1.62), c), 0.95, { fang: 0.06, tall: 0.5, open: 0.34, teeth: 8 });
}

// --- Månlandaren: guldfolie, fyra ben och vägen rakt under ----------------------------
export function lander(C, track, { x, z }, plane) {
  const F = frame(C, x, z), off = track.roadHalf + 0.62, y0 = 2.15;
  for (const u of [-1.75, 1.75]) for (const s of [-1, 1]) { F.solid(0.36, 0.7, 0.36, u, 0.7, s * off, 0, 0.1); const [a, b] = F.at(u, s * off); claim(C, a, b, 0.42, 0.42); }
  if (!C.B) return;
  const add = (k, g, c) => F.add(k, g, c), gold = [1.0, 0.68, 0.22], alu = rgb(0xc0c4ca), dark = rgb(0x2a2c32), r = rng(8);
  add('folie', new THREE.CylinderGeometry(1.75, 1.75, 0.95, 8, 3).rotateY(PI / 8).translate(0, y0 + 0.48, 0), gold);
  for (let k = 0; k < 8; k++) { const a = k * PI / 4; add('steel', box(0.05, 0.98, 0.05, 0, 0, 0).translate(Math.cos(a + PI / 8) * 1.75, y0 + 0.48, Math.sin(a + PI / 8) * 1.75), alu); add('folie', box(0.8 + r() * 0.3, 0.4 + r() * 0.3, 0.06, 0, 0, 1.63).rotateY(a).translate(0, y0 + 0.5, 0), k % 2 ? [0.9, 0.55, 0.2] : [0.75, 0.75, 0.78]); }
  add('steel', new THREE.CylinderGeometry(1.35, 1.7, 0.18, 8).rotateY(PI / 8).translate(0, y0 + 1.03, 0), alu);
  add('lacquer', new THREE.CylinderGeometry(1.0, 1.25, 1.15, 8).rotateY(PI / 8).translate(0, y0 + 1.68, 0), rgb(0xd4d6d8)); add('lacquer', new THREE.SphereGeometry(0.62, 20, 10, 0, PI * 2, 0, PI / 2).translate(0, y0 + 2.24, 0), rgb(0xb8bcc2));
  for (const s of [-1, 1]) { add('black', new THREE.CircleGeometry(0.24, 3).rotateZ(PI / 2 + s * 0.3).rotateY(PI / 2).translate(1.12, y0 + 1.85, s * 0.42), rgb(0x0c1420)); for (const q of [-1, 1]) { add('steel', box(0.22, 0.22, 0.22, s * 0.9, y0 + 1.7, q * 0.98), alu); for (const [a, b] of [[0.17, 0], [-0.17, 0], [0, 0.17]]) add('steel', new THREE.ConeGeometry(0.06, 0.14, 12, 1, true).rotateZ(a ? -Math.sign(a) * PI / 2 : PI).translate(s * 0.9 + a, y0 + 1.7 + b, q * 0.98), dark); } }
  add('steel', rod(0.3, y0 + 2.7, 0.2, 0.55, y0 + 3.05, 0.4, 0.02), alu); add('steel', new THREE.SphereGeometry(0.26, 18, 8, 0, PI * 2, 0, PI / 2.6).rotateZ(1.1).rotateY(-0.6).translate(0.42, y0 + 3.05, 0.34), rgb(0xe0e2e4)); add('steel', new THREE.ConeGeometry(0.5, 0.5, 26, 1, true).translate(0, y0 - 0.18, 0), dark);
  for (const u of [-1, 1]) for (const s of [-1, 1]) {
    const f = [u * 1.75, 0.16, s * off]; add('folie', rod(u * 1.35, y0 + 0.75, s * 1.1, ...f, 0.07, 9), gold); add('steel', rod(u * 0.8, y0 + 0.1, s * 1.55, u * 1.68, 0.9, s * (off - 0.1), 0.04, 8), alu); add('steel', rod(u * 1.62, y0 + 0.1, s * 0.7, u * 1.68, 0.9, s * (off - 0.1), 0.04, 8), alu);
    add('folie', lathe([[0, 0], [0.3, 0], [0.38, 0.09], [0.36, 0.1], [0.27, 0.03], [0, 0.03]], f[0], 0.02, f[2], 26), gold); add('steel', new THREE.SphereGeometry(0.09, 12, 8).translate(...f), alu);
  }
  add('skylt', plane('astro', 0.9, 0.45).rotateY(PI / 2).translate(1.7, y0 + 0.5, 0), [1, 1, 1]);
}

// --- Valen: en knölval i full storlek under taket ----------------------------------------
export function whale(C, [x, z], y = 3.75) {
  if (!C.B) return;
  const F = frame(C, x, z, 0, y), add = (k, g, c) => F.add(k, g, c), L = 10.4, back = rgb(0x2c4258), belly = rgb(0xc4ccca);
  const R = (t) => (t < 0.32 ? 0.42 + 0.72 * Math.sin((t / 0.32) * PI / 2) : 1.14 * Math.cos(((t - 0.32) / 0.68) * PI / 2) ** 0.85 + 0.1), g = new THREE.CylinderGeometry(1, 1, 1, 40, 56, true), p = g.attributes.position, K = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + 0.5, a = Math.atan2(p.getZ(i), p.getX(i)), up = Math.sin(a), nose = Math.min(1, t / 0.05) ** 0.5, r = R(t) * nose, low = up < -0.05 && t < 0.55, w = low ? 1 + 0.022 * Math.sin(a * 46) : 1;
    p.setXYZ(i, L / 2 - t * L, up * r * (t > 0.6 ? 1 : 0.94) * w + 0.5 * Math.max(0, t - 0.55) ** 2 * 4 - 0.1, Math.cos(a) * r * 1.02 * w);
    const m = Math.max(0, Math.min(1, (-up - 0.18 + 0.12 * Math.sin(t * 24)) * 3)) * (t < 0.62 ? 1 : 0.35), d = low ? 0.86 + 0.14 * Math.sin(a * 46) : 1; for (let q = 0; q < 3; q++) K[i * 3 + q] = (back[q] + (belly[q] - back[q]) * m) * d;
  }
  g.setAttribute('color', new THREE.BufferAttribute(K, 3)); const I = g.index.array; for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g.computeVertexNormals(); add('val', g, [1, 1, 1]);
  const fin = (P, T, th = 0.07) => { const s = new THREE.Shape(P.map(([a, b]) => new THREE.Vector2(a, b))); add('val', T(new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.04, bevelSegments: 2 })), back); };
  for (const s of [-1, 1]) {
    fin([[0, 0], [0.55, 0.05], [0.5, 0.9], [0.2, 2.0], [-0.15, 2.7], [-0.3, 2.6], [-0.2, 1.7], [-0.1, 0.8]], (q) => q.rotateX(s * PI / 2 + s * 0.5).translate(1.9, -0.45, s * 1.0)); // bröstfenorna
    fin([[0.5, 0], [-0.1, 0.1], [-0.5, 0.8], [-0.75, 1.55], [-0.2, 1.1], [0.35, 0.5]], (q) => q.rotateX(s * PI / 2).translate(-L / 2 - 0.05, 0.36, 0)); // stjärten
    add('ceramic', new THREE.SphereGeometry(0.075, 12, 8).translate(L / 2 - 1.75, -0.12, s * 1.02), rgb(0x0a0c10));
    curve(add, [[L / 2 - 0.15, 0.02, s * 0.25], [L / 2 - 0.8, -0.1, s * 0.78], [L / 2 - 1.6, -0.32, s * 1.04], [L / 2 - 2.1, -0.42, s * 1.1]], 0.03, 14, 0x16222e, 'val');
    for (let k = 0; k < 9; k++) add('val', new THREE.SphereGeometry(0.045, 8, 6).translate(L / 2 - 0.25 - k * 0.17, 0.42 + 0.3 * Math.sin(k * 0.3), s * (0.12 + (k % 3) * 0.16)), shade(0x2c4258, 1.25));
  }
  fin([[0.4, 0], [-0.45, 0], [-0.55, 0.32], [-0.1, 0.24]], (q) => q.translate(-1.9, 0.9, -0.035));
  for (const u of [-3.4, 0, 3]) add('black', rod(u, 0.6, 0, u, 5.0 - y, 0, 0.014, 5), rgb(0x10181c));
}

// --- Planeter --------------------------------------------------------------------------
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export function planet(add, kind, x, y, z, R) {
  const wave = (a, b, c) => Math.sin(a * 5.1 + Math.sin(b * 4.3) * 1.6) * Math.sin(b * 6.2 + c * 3.7) * 0.5 + Math.sin(c * 9.1 + a * 7.7) * 0.25;
  const T = {
    jord: (a, b, c) => (Math.abs(b) > 0.86 ? [0.85, 0.9, 0.95] : wave(a, b, c) > 0.12 ? rgb(0x5a7a3a) : rgb(0x1f4f8a)),
    mars: (a, b, c) => mix(rgb(0xa8481f), rgb(0x6a2a18), wave(a, b, c) + 0.4),
    band: (a, b) => mix(rgb(0xd8a878), rgb(0x9a5a38), Math.sin(b * 17 + Math.sin(a * 5) * 0.4) * 0.5 + 0.5),
    ring: (a, b) => mix(rgb(0xe0c890), rgb(0xb8945a), Math.sin(b * 11) * 0.5 + 0.5),
    is: (a, b) => mix(rgb(0x5ab0c8), rgb(0x2a5a9a), Math.sin(b * 6) * 0.5 + 0.5),
    mane: (a, b, c) => mix(rgb(0x9a9a98), rgb(0x5a5a5c), wave(a * 1.7, b * 1.7, c) + 0.4),
  }[kind];
  blob((k, g, c) => add(k, g.translate(x, y, z), c), 'planet', [1, 1, 1], (a, b, c) => [a * R, b * R, c * R], 36, 24, T);
  if (kind === 'ring') for (const [a, b, c] of [[1.35, 1.72, 0xd8c08a], [1.78, 2.05, 0xa88a5a]]) add('ringar', new THREE.RingGeometry(R * a, R * b, 56).rotateX(-PI / 2 + 0.42).rotateY(0.5).translate(x, y, z), rgb(c));
}
