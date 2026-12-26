import * as THREE from 'three';
import { rng } from './artKit.js';
import { box, cyl, rod, lathe, rgb, solid, frame } from './roomKit.js';
import { claim } from './roadside.js';
import { hull, rope, lifeRing, W1 } from './harbourKit.js';
import { PI, shade } from './propKit.js';
import { SKYLT, setting, candelabra, porthole } from './kryssarenItems.js';

// ---------------------------------------------------------------------------
// Fartyget runt vägen: relingen, livbåtarna i sina dävertar, lastluckan med
// hoppet, poolen, långborden i matsalen och allt som syns ovanför däck
// (kommandobrygga, skorstenar, mast), samt havet med köl vatten och öar.
// ---------------------------------------------------------------------------

const TEAK = 0x9a5e30, BRASS = 0xc09040, WHITE = 0xece8dc, SEA = -7;

// --- Relingen: vita stolpar, tre rör och en handledare i teak ------------------------------
const RAIL = [[-23.4, 16.9, 23.4, 16.9], [23.4, 16.9, 23.4, 1.1], [-23.4, 8.7, -23.4, 16.9]];
export function railing(C) {
  const add = (k, g, c) => C.B.add(k, g, c), w = rgb(WHITE), t = rgb(TEAK);
  for (const [ax, az, bx, bz] of RAIL) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 1.45), rot = -Math.atan2(bz - az, bx - ax), P = (u) => [ax + (bx - ax) * u, az + (bz - az) * u];
    solid(C, L / 2, 0.55, 0.05, (ax + bx) / 2, 0.55, (az + bz) / 2, rot, 0.1); if (!C.B) continue;
    for (let k = 0; k <= n; k++) { const [x, z] = P(k / n); add('lacquer', lathe([[0, 0], [0.075, 0], [0.07, 0.03], [0.032, 0.06], [0.028, 1.02], [0, 1.02]], x, 0, z, 12), w); for (const y of [0.3, 0.55, 0.8]) add('lacquer', new THREE.SphereGeometry(0.042, 10, 8).translate(x, y, z), w); }
    for (let k = 0; k < n; k++) { const [x0, z0] = P(k / n), [x1, z1] = P((k + 1) / n), l = L / n; for (const y of [0.3, 0.55, 0.8]) add('lacquer', rod(x0, y, z0, x1, y, z1, 0.014, 8), w); add('wood', box(l + 0.004, 0.05, 0.12, 0, 0, 0, 1, 0.018).rotateY(rot).translate((x0 + x1) / 2, 1.05, (z0 + z1) / 2), t); }
    // Vattenränna och skrovkant under relingen
    for (let k = 0, m = Math.ceil(L / 2); k < m; k++) { const [x, z] = P((k + 0.5) / m); add('lacquer', box(L / m + 0.004, 0.09, 0.16, 0, 0, 0).rotateY(rot).translate(x, 0.04, z), w); }
  }
  if (!C.B) return;
  for (const [x, z] of [[-17.4, 16.9], [-4.9, 16.9], [20.4, 16.9]]) lifeRing(add, x, 0.62, z - 0.09, 0.28);
}

// --- Livbåtarna hänger över vägen ------------------------------------------------------------
export function lifeboats(C, xs, z) {
  const add = (k, g, c) => C.B.add(k, g, c), w = rgb(WHITE);
  for (const x of xs) {
    for (const s of [-1, 1]) {
      const px = x + s * 1.75; solid(C, 0.16, 0.6, 0.2, px, 0.6, 15.75, 0, 0.1); claim(C, px, 15.75, 0.2, 0.26); if (!C.B) continue;
      const c = new THREE.CatmullRomCurve3([[px, 0, 15.8], [px, 1.6, 16.05], [px, 3.3, 15.9], [px, 4.35, 15.0], [px, 4.3, z + 0.1]].map((p) => new THREE.Vector3(...p)));
      add('lacquer', new THREE.TubeGeometry(c, 34, 0.085, 14), w); add('lacquer', lathe([[0, 0], [0.21, 0], [0.2, 0.05], [0.13, 0.1], [0.12, 0.5], [0, 0.5]], px, 0, 15.78, 20), w); add('steel', new THREE.TorusGeometry(0.1, 0.03, 8, 20).rotateY(PI / 2).translate(px, 4.2, z + 0.1), rgb(0x4a4e50));
      for (const q of [-0.03, 0.03]) add('fabric', rod(px + q, 4.15, z + 0.1, px + q * 0.6, 3.42, z, 0.012, 5), rgb(0xc8b080));
      add('lacquer', cyl(0.09, 0.09, 0.2, 0, 0, 0, 16).rotateZ(PI / 2).translate(px, 1.0, 15.72), rgb(0x2f5a6a)); add('fabric', cyl(0.12, 0.12, 0.13, 0, 0, 0, 16).rotateZ(PI / 2).translate(px, 1.0, 15.72), rgb(0xc8b080));
    }
    if (!C.B) continue; const T = (k, g, c) => add(k, g.rotateY(PI / 2).translate(x, 2.5, z), c);
    const at = hull(T, { L: 5.0, B: 1.65, H: 0.78, n: 8, key: 'lacquer', keel: 0.12, paint: (v) => (v > 0.86 ? TEAK : WHITE), inside: 0xb08a5a });
    // Presenningen: spänd över en ås, fastsurrad i kanten
    const P = [], N = 22; for (let i = 0; i < N; i++) for (const s of [-1, 1]) for (let q = 0; q < 4; q++) { const V = (u, v) => { const e = at(u, 1), y = 0.24 * Math.sin(Math.min(1, Math.min(u, 1 - u) * 5) * PI / 2); return [s * e[0] * 1.02 * v, e[1] + 0.03 + y * (1 - v * v), e[2]]; }, a = V(i / N, q / 4), b = V((i + 1) / N, q / 4), c = V((i + 1) / N, (q + 1) / 4), d = V(i / N, (q + 1) / 4); P.push(...(s > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]).flat()); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); T('duk', g, rgb(0xb8ae94));
    for (const s of [-1, 1]) { const pts = Array.from({ length: 15 }, (_, k) => { const e = at(0.05 + k * 0.064, 0.93); return [s * (e[0] + 0.04), e[1] - (k % 2 ? 0.1 : 0), e[2]]; }); rope(T, pts, 0.013, 0xd8c89c); T('skylt', SKYLT.plane('namn', 0.6, 0.17).rotateY(s * PI / 2).translate(s * (at(0.8, 0.8)[0] + 0.045), at(0.8, 0.8)[1] - 0.02, at(0.8, 0.8)[2]), W1); }
  }
}

// --- Lastluckan: luckan är uppfälld till ramp och nedanför ligger gallret över lastrummet ------
export function hatch(C, track, K, z) {
  if (!C.B) return; const { up, lip, land, h } = K, hw = track.roadHalf, L = Math.hypot(lip - up, h), a = Math.atan2(h, lip - up), add = (k, g, c) => C.B.add(k, g, c), T = (g) => g.rotateZ(a).translate((up + lip) / 2, h / 2, z), n = 20;
  for (let k = 0; k < n; k++) add('wood', T(box(L / n - 0.008, 0.04, hw * 2 - 0.1, -L / 2 + (k + 0.5) * L / n, 0.002, 0)), shade(0xb08450, 0.84 + ((k * 7) % 5) * 0.07));
  for (const s of [-1, 1]) add('lacquer', T(box(L, 0.13, 0.08, 0, -0.045, s * (hw + 0.02))), rgb(0xc8a02c)); add('lacquer', T(box(0.08, 0.13, hw * 2 + 0.1, L / 2 - 0.03, -0.045, 0)), rgb(0xc8a02c));
  for (let k = 0; k < 12; k++) add('lacquer', T(box(0.16, 0.006, hw * 2 / 12 - 0.02, L / 2 - 0.13, 0.026, -hw + (k + 0.5) * hw / 6)), rgb(k % 2 ? 0x1c1c1c : 0xe0ab22));
  for (const s of [-1, 1]) for (const x of [lip - 0.2, lip - 1.2]) { const y = (x - up) / (lip - up) * h; add('steel', cyl(0.04, 0.05, y - 0.05, x, 0, z + s * (hw - 0.12), 12), rgb(0x5a5e60)); }
  add('black', new THREE.PlaneGeometry(land - lip - 0.1, hw * 2).rotateX(-PI / 2).translate((lip + land) / 2 + 0.05, 0.0125, z), rgb(0x0c0e10));
  for (let k = 0; k < 9; k++) add('steel', box(0.03, 0.012, hw * 2, lip + 0.15 + k * 0.19, 0.016, z), rgb(0x6a6e70)); for (let k = 0; k <= 12; k++) add('steel', box(land - lip, 0.012, 0.024, (lip + land) / 2 + 0.05, 0.0165, z - hw + k * hw / 6), rgb(0x5a5e60));
  for (const s of [-1, 1]) add('lacquer', box(land - lip + 0.2, 0.014, 0.12, (lip + land) / 2 + 0.05, 0.016, z + s * (hw - 0.04)), rgb(0xc8a02c)); add('lacquer', box(0.12, 0.014, hw * 2, land + 0.1, 0.016, z), rgb(0xc8a02c));
  // Lastbommen med talja över luckan
  const px = (up + lip) / 2 - 1.6; add('lacquer', rod(px, 4.6, 9.0, 7.2, 3.9, z - 0.4, 0.06, 12), rgb(0xd8b060)); add('fabric', rod(7.2, 3.9, z - 0.4, 7.2, 2.7, z - 0.4, 0.012, 5), rgb(0xc8b080)); add('lacquer', box(0.12, 0.2, 0.08, 7.2, 2.62, z - 0.4, 1, 0.02), rgb(0xc8382c)); add('steel', new THREE.TorusGeometry(0.07, 0.018, 8, 18, PI * 1.5).translate(7.2, 2.42, z - 0.4), rgb(0x7a7e80));
}

// --- Poolen: förhöjd kant i teak, turkost kakel och stege ----------------------------------------
export function pool(C, P) {
  const mx = (P.x0 + P.x1) / 2, mz = (P.z0 + P.z1) / 2, W = P.x1 - P.x0, D = P.z1 - P.z0, H = 0.44, e = 0.32, F = frame(C, mx, mz);
  for (const s of [-1, 1]) { F.solid(W / 2, H / 2, e / 2, 0, H / 2, s * (D / 2 - e / 2), 0, 0.1); F.solid(e / 2, H / 2, D / 2, s * (W / 2 - e / 2), H / 2, 0, 0, 0.1); } F.solid(W / 2, 0.1, D / 2, 0, 0.1, 0); claim(C, mx, mz, W / 2, D / 2);
  if (!C.B) return;
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { F.box('tile', W / 6, H - 0.04, 0.05, -W / 2 + (k + 0.5) * W / 6, (H - 0.04) / 2, s * (D / 2 - 0.04), rgb(0x2f7f94)); F.box('tile', 0.05, H - 0.04, D / 6, s * (W / 2 - 0.04), (H - 0.04) / 2, -D / 2 + (k + 0.5) * D / 6, rgb(0x2f7f94)); }
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const q = -k * 0.108; for (let i = 0; i < 4; i++) { F.box('wood', W / 4 - 0.004, 0.05, 0.1, -W / 2 + (i + 0.5) * W / 4, H, s * (D / 2 - 0.05 + q), shade(TEAK, 0.9 + ((i + k) % 3) * 0.1)); F.box('wood', 0.1, 0.05, (D - 0.66) / 4 - 0.004, s * (W / 2 - 0.05 + q), H, -(D - 0.66) / 2 + (i + 0.5) * (D - 0.66) / 4, shade(TEAK, 0.9 + ((i + k) % 3) * 0.1)); } }
  F.add('pooltile', new THREE.PlaneGeometry(W - 2 * e, D - 2 * e, 6, 10).rotateX(-PI / 2).translate(0, 0.21, 0), rgb(0x9adce0)); F.add('poolvatten', new THREE.PlaneGeometry(W - 2 * e, D - 2 * e).rotateX(-PI / 2).translate(0, 0.36, 0), rgb(0x6fd0dc));
  for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3([[W / 2 - 0.55, 0.2, s * 0.24 + 1.4], [W / 2 - 0.5, 0.75, s * 0.24 + 1.4], [W / 2 - 0.3, 1.0, s * 0.24 + 1.4], [W / 2 - 0.08, 0.8, s * 0.24 + 1.4], [W / 2 - 0.06, 0.45, s * 0.24 + 1.4]].map((p) => new THREE.Vector3(...p))); F.add('steel', new THREE.TubeGeometry(c, 24, 0.022, 10), rgb(0xd0d4d6)); }
  const ring = (x, z, R, col) => { for (let k = 0; k < 10; k++) F.add('lacquer', new THREE.TorusGeometry(R, R * 0.34, 12, 5, PI / 5 + 0.01).rotateZ(k * PI / 5).rotateX(PI / 2).translate(x, 0.4, z), rgb(k % 2 ? 0xf4f0e4 : col)); }; ring(-0.9, -1.2, 0.32, 0xd84a3a); ring(0.8, 0.4, 0.27, 0xf0b830);
  F.add('lacquer', box(0.7, 0.09, 1.7, -0.5, 0.41, 1.6, 1, 0.04).rotateY(0.14), rgb(0xe8703a)); for (let k = 0; k < 5; k++) F.add('lacquer', box(0.11, 0.03, 1.66, -0.78 + k * 0.14, 0.455, 1.6, 1, 0.012).rotateY(0.14), rgb(k % 2 ? 0xe8703a : 0xf4f0e4));
}

// --- Matsalens långbord: duken hänger till strax över bilens tak ---------------------------------------
export function longTable(C, x, z) {
  const W = 4.4, D = 1.3, H = 0.8, F = frame(C, x, z), r = rng(Math.floor(z * 10) + 400);
  F.solid(W / 2, 0.03, D / 2, 0, H, 0); for (const s of [-1, 1]) { F.solid(0.1, H / 2, D / 2 - 0.06, s * (W / 2 - 0.2), H / 2, 0, 0, 0.1); claim(C, x + s * (W / 2 - 0.2), z, 0.26, D / 2 + 0.05); }
  if (!C.B) return; const c = rgb(0x5a2e18), L = rgb(0xe4dccb);
  F.box('wood', W, 0.045, D, 0, H, 0, c); for (const s of [-1, 1]) for (const q of [-1, 1]) F.add('wood', lathe([[0, 0], [0.05, 0], [0.045, 0.05], [0.075, 0.14], [0.05, 0.22], [0.07, 0.5], [0.055, 0.62], [0.075, H - 0.02]], s * (W / 2 - 0.2), 0, q * (D / 2 - 0.16), 16), c);
  F.box('duk', W - 0.04, 0.008, D + 0.03, 0, H + 0.027, 0, L);
  for (const q of [-1, 1]) { const g = new THREE.PlaneGeometry(W - 0.04, 0.17, 130, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = (0.085 - p.getY(i)) / 0.17; p.setZ(i, Math.sin(p.getX(i) * 15) * 0.026 * v); p.setY(i, p.getY(i) + (1 - Math.abs(Math.sin(p.getX(i) * 1.86))) * 0.045 * v); } g.computeVertexNormals(); F.add('duk', g.translate(0, H + 0.03 - 0.085, q * (D / 2 + 0.018)), rgb(0xe8e0cf)); }
  F.box('duk', W - 0.03, 0.006, 0.34, 0, H + 0.034, 0, rgb(0x7a1f2a)); const A = (k, g, col) => F.add(k, g, col);
  for (let k = 0; k < 5; k++) for (const q of [-1, 1]) setting(A, r, -1.72 + k * 0.86, H + 0.032, q * 0.42, q > 0 ? 0 : PI);
  for (const s of [-1.1, 1.1]) candelabra(A, s, H + 0.037, 0, 1.15);
  F.add('steel', lathe([[0, 0], [0.13, 0], [0.12, 0.02], [0.03, 0.05], [0.03, 0.12], [0.22, 0.17], [0.23, 0.18], [0, 0.14]], 0, H + 0.037, 0, 28), rgb(0xc8ccd0)); for (let k = 0; k < 16; k++) { const a = k * 2.4, R = Math.sqrt(k / 16) * 0.16; F.add('ceramic', new THREE.SphereGeometry(0.047, 12, 9).translate(Math.cos(a) * R, H + 0.24 + (1 - R * 5) * 0.07, Math.sin(a) * R), rgb([0xc82838, 0xe0a030, 0x7aa83a, 0x6a2a4a][k % 4])); }
}

// --- Ovanför däck: överbyggnad, kommandobrygga, skorstenar och mast --------------------------------------
export function upperworks(C, night) {
  const add = (k, g, c) => C.B.add(k, g, c), w = rgb(WHITE), T = 4.55;
  const wall = (ax, az, bx, bz, y0, y1, k = 'nitat', c = w) => { const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 2.4), rot = -Math.atan2(bz - az, bx - ax); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; add(k, new THREE.PlaneGeometry(L / n, y1 - y0).rotateY(rot + PI).translate(ax + (bx - ax) * u, (y0 + y1) / 2, az + (bz - az) * u), c); } };
  // Förhöjningen över ytterväggarna och ett smalt tak över promenaddäckets insida
  wall(10.11, 8.71, -23.6, 8.71, 2.98, T); wall(10.11, 1.0, 10.11, 8.71, 3.18, T); wall(23.6, 1.11, 10.0, 1.11, 4.18, T);
  for (const [x0, x1, z0, z1] of [[-23.6, 10.7, 8.6, 9.5], [10.0, 10.8, 1.1, 9.5], [10.8, 23.6, 1.0, 1.7]]) { const n = Math.ceil((x1 - x0) / 2.5); for (let k = 0; k < n; k++) { const L = (x1 - x0) / n, x = x0 + (k + 0.5) * L; add('lacquer', box(L + 0.003, 0.09, z1 - z0, x, T + 0.02, (z0 + z1) / 2), w); } }
  for (let x = -22.6; x < 10; x += 2.3) { add('lacquer', rod(x, T - 0.85, 8.72, x, T - 0.05, 9.4, 0.03, 8), w); if (night) add('lit', new THREE.SphereGeometry(0.05, 10, 8).translate(x + 1.1, T - 0.1, 9.2), [5, 3.4, 1.6]); }
  for (const [x0, x1, z0, z1] of [[-23.6, 10, -17, 8.7], [10, 23.6, -17, 1]]) add('lacquer', new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-PI / 2).translate((x0 + x1) / 2, T, (z0 + z1) / 2), rgb(0x9a7a50));
  // Andra våningen med fönsterrad, sedan kommandobryggan
  const block = (x0, x1, z0, z1, y0, y1, win) => { wall(x1, z1, x0, z1, y0, y1); wall(x0, z0, x1, z0, y0, y1); wall(x1, z0, x1, z1, y0, y1); wall(x0, z1, x0, z0, y0, y1); add('lacquer', box(x1 - x0 + 0.8, 0.12, z1 - z0 + 0.8, (x0 + x1) / 2, y1 + 0.05, (z0 + z1) / 2), w); const g = night ? [3, 2, 0.9] : [0.12, 0.2, 0.26]; for (let x = x0 + 0.9; x < x1 - 0.5; x += win) for (const z of [z1 + 0.012]) { add('wood', box(win * 0.62, 0.92, 0.03, x, (y0 + y1) / 2 + 0.2, z), rgb(TEAK)); add('lit', new THREE.PlaneGeometry(win * 0.52, 0.8).translate(x, (y0 + y1) / 2 + 0.2, z + 0.02), g); } for (let z = z0 + 0.9; z < z1 - 0.5; z += win) { add('wood', box(0.03, 0.92, win * 0.62, x1 + 0.012, (y0 + y1) / 2 + 0.2, z), rgb(TEAK)); add('lit', new THREE.PlaneGeometry(win * 0.52, 0.8).rotateY(PI / 2).translate(x1 + 0.032, (y0 + y1) / 2 + 0.2, z), g); } };
  block(-21, 7, -14, 6.4, T, 7.2, 1.5); block(-2, 5.4, -10, 4.6, 7.2, 9.6, 1.1); block(12.5, 22, -14, -1.4, T, 6.8, 1.6);
  for (const x of [-7.2, -15.2]) { // skorstenar, lutade bakåt
    const S = (k, g, c) => add(k, g.scale(1.25, 1, 0.85).rotateZ(0.1).translate(x, 7.2, -3), c); S('nitat', new THREE.CylinderGeometry(1.75, 1.8, 6.4, 44, 6, true).translate(0, 3.2, 0), rgb(0xb0382a)); S('nitat', new THREE.CylinderGeometry(1.77, 1.76, 0.7, 44, 1, true).translate(0, 4.9, 0), rgb(0xf0e8d8)); S('lacquer', new THREE.CylinderGeometry(1.78, 1.77, 1.3, 44, 1, true).translate(0, 5.95, 0), rgb(0x1c1c1e)); S('lacquer', new THREE.TorusGeometry(1.78, 0.07, 8, 44).rotateX(PI / 2).translate(0, 6.6, 0), rgb(0x1c1c1e)); S('black', new THREE.CircleGeometry(1.75, 40).rotateX(-PI / 2).translate(0, 6.3, 0), rgb(0x08080a));
  }
  add('wood', cyl(0.13, 0.2, 14, 1.8, 9.6, -2, 14), rgb(0xb88a50)); add('wood', cyl(0.13, 0.18, 12.5, 16.6, 6.8, -7, 14), rgb(0xb88a50)); add('wood', rod(1.8, 18, -4.6, 1.8, 18, 0.6, 0.07, 9), rgb(0xb88a50)); add('lacquer', cyl(0.5, 0.42, 0.8, 1.8, 16, -2, 20), w);
  // Vimplar från masterna ner till relingen, med lampor på kvällen
  const cols = [0xc8382c, 0xe8b030, 0x2f6ab0, 0xf0ece0, 0x2f8a5a], line = (a, b, n, sag) => { const p = (u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - Math.sin(u * PI) * sag, a[2] + (b[2] - a[2]) * u], rot = -Math.atan2(b[2] - a[2], b[0] - a[0]); for (let k = 0; k < n; k++) { const q = p(k / n), s = p((k + 1) / n), m = p((k + 0.5) / n); add('fabric', rod(...q, ...s, 0.012, 4), rgb(0xd8ccb0)); if (night) { add('lit', new THREE.SphereGeometry(0.05, 8, 6).translate(m[0], m[1] - 0.06, m[2]), [5, 3.4, 1.6]); continue; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.17, 0, 0, 0.17, 0, 0, 0, -0.42, 0.05], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2)); g.computeVertexNormals(); add('duk', g.rotateY(rot).translate(m[0], m[1], m[2]), rgb(cols[k % 5])); } };
  line([1.8, 20, -2], [23.3, 3.4, 16.8], 46, 2.4); line([1.8, 20, -2], [-23.3, 4.2, 16.8], 50, 2.2); line([10.6, 4.4, 9.2], [23.3, 3.4, 10.2], 26, 0.7); line([10.6, 4.4, 5], [23.3, 3.4, 5.4], 26, 0.7);
  for (const z of [16.8, 10.2, 5.4]) add('lacquer', cyl(0.04, 0.05, 3.4, 23.3, 0, z, 12), w); add('lacquer', cyl(0.04, 0.05, 4.2, -23.3, 0, 16.8, 12), w);
  // Ventiler och lampor i den vita väggen mot promenaddäcket
  const pt = porthole(night, 0.27); for (const x of [-15.8, -13.3, -10.8, -7.4, -4.9, -2.4, 0.8, 3.3, 5.8, 8.3]) pt.draw(frame(C, x, 8.71, 0, 1.95)); for (const z of [3.0, 5.2, 7.2]) pt.draw(frame(C, 10.11, z, PI / 2, 1.95)); for (const x of [12.2, 14.2, 16.2]) pt.draw(frame(C, x, 1.11, 0, 1.95));
  for (const x of [-17, -12, -6.1, -0.8, 4.6]) { add('brass', cyl(0.07, 0.1, 0.05, 0, 0, 0, 16).rotateX(PI / 2).translate(x, 2.75, 8.74), rgb(BRASS)); add('lit', new THREE.SphereGeometry(0.08, 14, 10).translate(x, 2.75, 8.84), night ? [6, 4.2, 2] : [1.4, 1.2, 0.8]); }
}

// --- Skrovet ner mot vattnet, skummet och horisonten ---------------------------------------------------------
export function seaView(C, night) {
  const add = (k, g, c) => C.B.add(k, g, c), r = rng(61), side = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 4), rot = -Math.atan2(bz - az, bx - ax); for (let i = 0; i < n; i++) { const x = ax + (bx - ax) * (i + 0.5) / n, z = az + (bz - az) * (i + 0.5) / n; add('nitat', new THREE.PlaneGeometry(L / n, 3).rotateY(rot + PI).translate(x, -1.5, z), rgb(WHITE)); add('nitat', new THREE.PlaneGeometry(L / n, 4.6).rotateY(rot + PI).translate(x, -5.3, z), rgb(0x23282e)); } };
  side(23.5, 17, -23.5, 17); side(23.5, -17, 23.5, 17); side(-23.5, 17, -23.5, -17); side(-23.5, -17, 23.5, -17);
  // Skum: oregelbundna band längs skrovet och bakåt i kölvattnet
  const foam = (x0, z0, dx, dz, n, w0, w1) => { for (let k = 0; k < n; k++) { const u = k / n, x = x0 + dx * u + (r() - 0.5) * 2, z = z0 + dz * u + (r() - 0.5) * (1 + u * 5), R = (w0 + (w1 - w0) * u) * (0.5 + r()); const g = new THREE.CircleGeometry(R, 9), p = g.attributes.position; for (let i = 1; i < p.count; i++) p.setXY(i, p.getX(i) * (1.2 + r() * 2.4), p.getY(i) * (0.25 + r() * 0.5)); add('skum', g.rotateX(-PI / 2).translate(x, SEA + 0.03 + k * 0.0004, z), shade(night ? 0x5a6a80 : 0xd8e6e8, 0.8 + r() * 0.4)); } };
  foam(24, 18.5, -48, 1.5, 60, 0.9, 1.6); foam(-24, 20, -110, 22, 90, 1.6, 4.5); foam(-24, 8, -130, 2, 80, 2.4, 3.4); foam(26, 16, 6, -34, 40, 0.8, 1.2);
  for (let k = 0; k < 9; k++) { // öar långt bort
    const a = -0.5 + k * 0.52 + r() * 0.2, D = 240 + r() * 120, R = 24 + r() * 40, g = new THREE.SphereGeometry(1, 22, 9, 0, PI * 2, 0, PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const n = 1 + Math.sin(p.getX(i) * 4 + k) * Math.cos(p.getZ(i) * 5 + k * 2) * 0.25; p.setXYZ(i, p.getX(i) * R * n, p.getY(i) * (5 + (k % 4) * 4) * n, p.getZ(i) * R * 0.5 * n); } g.computeVertexNormals(); add('grass', g.rotateY(-a).translate(Math.cos(a) * D, SEA - 0.2, Math.sin(a) * D), rgb([0x6a7a5c, 0x8a8272, 0x5a7050][k % 3]));
  }
  const ship = (x, z, s) => { const S = (k, g, c) => add(k, g.scale(s, s, s).translate(x, SEA, z), c); S('lacquer', box(30, 3.4, 5, 0, 1.6, 0, 1, 0.6), rgb(0x2a3a4a)); S('lacquer', box(17, 2.6, 4.2, -1, 4.4, 0, 1, 0.2), rgb(WHITE)); S('lacquer', box(9, 1.8, 3.4, 1, 6.4, 0, 1, 0.2), rgb(WHITE)); for (const q of [-3, 1.5]) S('lacquer', cyl(0.9, 1, 4, q, 6.6, 0, 18), rgb(0xd8a030)); }; ship(70, 190, 1.2); ship(-160, 130, 0.8);
  for (const [x, z] of [[44, 72], [-32, 92], [92, 34]]) { const S = (k, g, c) => add(k, g.translate(x, SEA, z), c); S('lacquer', new THREE.SphereGeometry(1, 18, 9, 0, PI * 2, 0, PI / 2).scale(4.4, -1.1, 1.3).translate(0, 1, 0), rgb(0xf0ece0)); S('wood', rod(0.4, 0.8, 0, 0.4, 10, 0, 0.08, 8), rgb(0xb88a50)); for (const [a, b] of [[[0.3, 1.8], [-3.6, 1.6]], [[0.6, 1.4], [4, 1.2]]]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([a[0], a[1], 0, a[0], 9.6, 0, b[0], b[1], 0.7], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 0], 2)); g.computeVertexNormals(); S('duk', g, rgb(0xf4eede)); } }
}
