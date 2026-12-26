import * as THREE from 'three';
import { box, cyl, rgb, rod, lathe } from './roomKit.js';
import { PI, pick, shade } from './propKit.js';

// ---------------------------------------------------------------------------
// Verkstadens byggdelar: däck och hjul, veteranbilen (ritad för att ses även
// underifrån, den hänger på en lyft), oljefat, dunkar, verktyg och motor.
// Bilen är en egen form utan förlaga. add är alltid (material, geometri, färg).
// ---------------------------------------------------------------------------

export const CHROME = [0.9, 0.92, 0.94], RUBBER = 0x1f1f21, STEEL = 0x8c9296, IRON = 0x3a3e42, W1 = [1, 1, 1];

// Däck med mönster. axis: 'x' (rullar längs z), 'y' (ligger ner), 'z' (står mot en vägg)
export function tyre(add, x, y, z, { R = 0.32, w = 0.2, axis = 'y', rim = null, lugs = 26, hole = 0.62 } = {}) {
  const i = R * hole, h = w / 2, turn = (g) => { if (axis === 'x') g.rotateZ(PI / 2); else if (axis === 'z') g.rotateX(PI / 2); return g.translate(x, y, z); }, c = rgb(RUBBER);
  add('rubber', turn(lathe([[i, -h * 0.72], [i * 1.06, -h * 0.9], [R * 0.86, -h], [R * 0.955, -h * 0.86], [R * 0.965, -h * 0.2], [R * 0.93, -h * 0.17], [R * 0.93, -h * 0.07], [R * 0.965, -h * 0.04], [R * 0.965, h * 0.04], [R * 0.93, h * 0.07], [R * 0.93, h * 0.17], [R * 0.965, h * 0.2], [R * 0.955, h * 0.86], [R * 0.86, h], [i * 1.06, h * 0.9], [i, h * 0.72]], 0, 0, 0, 30)), c);
  add('rubber', turn(new THREE.CylinderGeometry(i * 1.01, i * 1.01, w * 0.72, 24, 1, true).scale(-1, 1, 1)), rgb(0x0c0c0d));
  for (let k = 0; k < lugs; k++) for (const s of [-1, 1]) { const a = (k + (s > 0 ? 0.5 : 0)) / lugs * PI * 2; add('rubber', turn(new THREE.BoxGeometry(R * 0.05, h * 0.62, R * 0.13).rotateX(s * 0.35).translate(R * 0.975, s * h * 0.56, 0).rotateY(a)), c); }
  if (rim == null) return;
  const m = rgb(rim); add('steel', turn(lathe([[0, 0.02], [i * 0.3, 0.02], [i * 0.36, -0.01], [i * 0.78, -0.02], [i * 0.9, h * 0.5], [i * 1.04, h * 0.8], [i * 1.04, h * 0.66], [i * 0.92, -h * 0.6], [0, -h * 0.4]], 0, 0, 0, 26)), m);
  add('steel', turn(lathe([[0, 0.055], [i * 0.2, 0.045], [i * 0.27, 0.02]], 0, 0, 0, 18)), CHROME); for (let k = 0; k < 8; k++) { const a = k * PI / 4; add('black', turn(new THREE.CylinderGeometry(i * 0.075, i * 0.075, 0.012, 10).translate(Math.cos(a) * i * 0.58, 0.004, Math.sin(a) * i * 0.58)), rgb(0x111111)); }
}

// Sidoprofil som skjuts ut tvärs över bilen. Punkterna är [längs, höjd]
export const across = (shape, w, bevel) => new THREE.ExtrudeGeometry(shape, { depth: w - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 12 }).translate(0, 0, -(w - bevel * 2) / 2).rotateY(-PI / 2);

// Veteranbil, fronten mot +z. y = marknivån under däcken. wreck: rostig, utan hjul och glas
export function veteran(F, r, y, col, { wreck = false, z = 0, x = 0, rot = 0 } = {}) {
  const add = (k, g, c) => F.add(k, g.rotateY(rot).translate(x, y, z), c), paint = wreck ? 'rost' : 'lacquer', c = rgb(col), W = 1.62, ax = 1.32, Y = wreck ? -0.16 : 0;
  const s = new THREE.Shape(); s.moveTo(-2.02, 0.36); s.quadraticCurveTo(-2.16, 0.6, -2.0, 0.8); s.quadraticCurveTo(-1.6, 0.94, -0.95, 0.96); s.lineTo(0.75, 0.96); s.quadraticCurveTo(1.7, 0.95, 1.98, 0.82); s.quadraticCurveTo(2.14, 0.62, 2.02, 0.36);
  s.lineTo(ax + 0.37, 0.34); s.absarc(ax, 0.34, 0.37, 0, PI, false); s.lineTo(-ax + 0.37, 0.34); s.absarc(-ax, 0.34, 0.37, 0, PI, false); s.lineTo(-2.02, 0.36);
  add(paint, across(s, W, 0.07).translate(0, Y, 0), c);
  for (const q of [-1, 1]) for (const e of [-1, 1]) add(paint, new THREE.TorusGeometry(0.41, 0.075, 10, 26, PI).rotateY(PI / 2).scale(1.5, 1, 1).translate(q * (W / 2 - 0.03), 0.34 + Y, e * ax), shade(col, 1.06)); // skärmar
  const k = new THREE.Shape(); k.moveTo(-1.3, 0.95); k.quadraticCurveTo(-1.1, 1.4, -0.7, 1.46); k.lineTo(0.15, 1.46); k.quadraticCurveTo(0.42, 1.42, 0.8, 0.95); k.lineTo(-1.3, 0.95);
  add(paint, across(k, 1.34, 0.08).translate(0, Y, 0), c);
  const pane = wreck ? rgb(0x0b0c0c) : rgb(0x1c262b), P = (pts, w) => { const g = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))); add('pane', across(g, w, 0).translate(0, Y, 0), pane); };
  P([[-1.1, 1.04], [-0.86, 1.36], [-0.38, 1.38], [-0.38, 1.04]], 1.352); P([[-0.3, 1.04], [-0.3, 1.38], [0.12, 1.38], [0.36, 1.31], [0.56, 1.04]], 1.352);
  add('pane', box(1.12, 0.44, 0.02, 0, 0, 0).rotateX(-0.72).translate(0, 1.2 + Y, 0.63), pane); add('pane', box(1.08, 0.4, 0.02, 0, 0, 0).rotateX(0.52).translate(0, 1.2 + Y, -1.19), pane);
  const ch = wreck ? rgb(0x7a5a44) : CHROME, hard = wreck ? 'rost' : 'steel';
  for (const e of [-1, 1]) { // stötfångare med horn
    const q = e * 2.17; add(hard, rod(-0.72, 0.42, q, 0.72, 0.42, q, 0.055, 12), ch); for (const h of [-1, 1]) { add(hard, new THREE.TorusGeometry(0.16, 0.055, 9, 12, PI / 2).rotateX(-PI / 2).rotateY(e > 0 ? (h > 0 ? 0 : PI / 2 * 3) : (h > 0 ? PI / 2 : PI)).translate(h * 0.72, 0.42, q - e * 0.16), ch); add(hard, new THREE.CapsuleGeometry(0.045, 0.14, 4, 10).translate(h * 0.36, 0.46, q + e * 0.03), ch); }
    add('steel', box(0.4, 0.1, 0.012, 0, 0.6, e * 2.1), rgb(0xe6dfc8));
  }
  if (!wreck) { for (const h of [-1, 1]) { add('steel', new THREE.TorusGeometry(0.105, 0.018, 8, 22).translate(h * 0.58, 0.68, 2.06), CHROME); add('lit', new THREE.SphereGeometry(0.1, 16, 10).scale(1, 1, 0.45).translate(h * 0.58, 0.68, 2.05), [1.2, 1.15, 1.0]); add('ceramic', new THREE.SphereGeometry(0.055, 12, 8).scale(1, 1.5, 0.6).translate(h * 0.68, 0.7, -2.05), rgb(0xb01818)); add('steel', rod(h * (W / 2 + 0.005), 0.74, -1.9, h * (W / 2 + 0.005), 0.76, 1.85, 0.014, 6), CHROME); add('steel', box(0.02, 0.025, 0.14, h * (W / 2 + 0.02), 0.84, -0.22), CHROME); } for (let q = 0; q < 6; q++) add('steel', box(0.72 - q * 0.03, 0.02, 0.03, 0, 0.52 + q * 0.045, 2.095), CHROME); }
  if (wreck) return;
  for (const h of [-1, 1]) for (const e of [-1, 1]) { tyre(add, h * 0.68, 0.31, e * ax, { R: 0.31, w: 0.17, axis: 'x', lugs: 0, rim: h > 0 ? 0xd8d4c8 : 0xd8d4c8 }); }
  // Underredet: ram, motor, kardan, bakaxel, fjädrar, dubbla avgasrör
  const D = rgb(0x26282a), g = rgb(0x5a5c5e), rust = rgb(0x7a5c48); add('steel', box(1.3, 0.05, 3.9, 0, 0.35, 0), D); for (const h of [-1, 1]) { add('steel', box(0.09, 0.1, 3.7, h * 0.42, 0.3, 0), g); add('steel', box(0.06, 0.03, 0.95, h * 0.5, 0.26, -ax), D); }
  for (const q of [-0.7, 0.1, 0.75]) add('steel', box(0.84, 0.08, 0.1, 0, 0.29, q), g); add('steel', box(0.44, 0.22, 0.62, 0, 0.24, 1.12, 1, 0.04), rgb(0x3e4448)); add('steel', cyl(0.11, 0.16, 0.6, 0, -0.3, 0, 14).rotateX(PI / 2).translate(0, 0.28, 0.5), g);
  add('steel', rod(0, 0.27, 0.22, 0, 0.29, -ax, 0.035, 10), g); add('steel', rod(-0.62, 0.31, -ax, 0.62, 0.31, -ax, 0.045, 12), D); add('steel', new THREE.SphereGeometry(0.15, 16, 12).translate(0, 0.3, -ax), D); add('steel', rod(-0.62, 0.31, ax, 0.62, 0.31, ax, 0.035, 10), D); add('steel', rod(-0.55, 0.24, ax - 0.2, 0.55, 0.24, ax - 0.2, 0.016, 8), g);
  for (const h of [-1, 1]) { add('steel', rod(h * 0.18, 0.24, 0.95, h * 0.27, 0.22, 0.4, 0.028, 9), rust); add('steel', rod(h * 0.27, 0.22, 0.4, h * 0.27, 0.22, -0.35, 0.028, 9), rust); add('steel', new THREE.CapsuleGeometry(0.085, 0.5, 5, 14).rotateX(PI / 2).scale(1.3, 0.85, 1).translate(h * 0.27, 0.22, -0.62), rgb(0x86837e)); add('steel', rod(h * 0.27, 0.22, -0.95, h * 0.34, 0.27, -1.75, 0.028, 9), rust); add('steel', rod(h * 0.34, 0.27, -1.75, h * 0.34, 0.27, -2.22, 0.032, 10), CHROME); }
  add('steel', box(0.8, 0.14, 0.42, 0, 0.29, -1.82, 1, 0.03), rgb(0x4a4c4e));
}

// Fat med räfflor. dress: färgat bälte
export const drum = (col, { band = null, pump = false, rusty = false } = {}) => ({ w: 0.62, d: 0.62, h: pump ? 1.25 : 0.88, draw(F) {
  const m = rusty ? 'rost' : 'lacquer', c = rgb(col); F.add(m, lathe([[0, 0], [0.285, 0], [0.295, 0.015], [0.285, 0.03], [0.285, 0.28], [0.3, 0.295], [0.285, 0.31], [0.285, 0.57], [0.3, 0.585], [0.285, 0.6], [0.285, 0.85], [0.297, 0.865], [0.287, 0.88], [0.27, 0.865], [0, 0.865]], 0, 0, 0, 32), c);
  if (band) F.add(m, new THREE.CylinderGeometry(0.287, 0.287, 0.16, 32, 1, true).translate(0, 0.44, 0), rgb(band)); F.add('steel', cyl(0.035, 0.035, 0.02, 0.17, 0.865, 0.06, 12), rgb(STEEL));
  if (pump) { F.add('steel', rod(-0.08, 0.86, 0, -0.08, 1.12, 0, 0.022, 10), rgb(STEEL)); F.add('lacquer', cyl(0.05, 0.05, 0.14, -0.08, 1.08, 0, 14), rgb(0xc03a24)); F.add('steel', rod(-0.08, 1.17, 0, 0.2, 1.24, 0.05, 0.012), rgb(STEEL)); F.add('steel', rod(-0.08, 1.13, 0, -0.08, 1.1, 0.24, 0.016), rgb(STEEL)); F.add('steel', rod(-0.08, 1.1, 0.24, -0.08, 0.98, 0.27, 0.016), rgb(STEEL)); }
} });
export const jerrycan = (col = 0x5a6040) => ({ w: 0.4, d: 0.2, h: 0.5, draw(F) {
  const c = rgb(col); F.add('lacquer', box(0.36, 0.42, 0.16, 0, 0.21, 0, 1, 0.035), c); for (const s of [-1, 1]) for (const z of [-1, 1]) F.add('lacquer', box(0.42, 0.022, 0.012, 0, 0, 0).rotateZ(s * 0.72).translate(0, 0.21, z * 0.082), shade(col, 1.25)); for (const z of [-0.045, 0, 0.045]) F.add('lacquer', rod(-0.1, 0.46, z, 0.06, 0.46, z, 0.011), c); for (const x of [-0.1, 0.06]) F.add('lacquer', box(0.02, 0.05, 0.11, x, 0.44, 0), c); F.add('lacquer', cyl(0.035, 0.035, 0.05, 0.13, 0.41, 0, 12), shade(col, 0.7)); } });

// Verktyg, liggande i xy-planet runt origo
export function spanner(add, x, y, z, L, a = 0, c = [0.75, 0.77, 0.8]) { const T = (g) => g.rotateZ(a).translate(x, y, z), k = L * 0.1; add('steel', T(box(k * 0.8, L * 0.8, 0.008, 0, 0, 0)), c); add('steel', T(new THREE.TorusGeometry(k * 0.85, k * 0.36, 5, 14).translate(0, -L * 0.45, 0)), c); add('steel', T(new THREE.TorusGeometry(k * 0.85, k * 0.4, 5, 12, PI * 1.45).rotateZ(PI * 0.78 + PI).translate(0, L * 0.46, 0)), c); }
export function hammer(add, x, y, z, L = 0.34) { add('wood', box(0.028, L, 0.02, x, y, z), rgb(0xb8854a)); add('steel', box(0.12, 0.035, 0.032, x + 0.01, y + L / 2, z), rgb(IRON)); }
export function driver(add, x, y, z, L, col) { add('lacquer', new THREE.CapsuleGeometry(0.015, L * 0.32, 3, 8).translate(x, y + L * 0.25, z), rgb(col)); add('steel', rod(x, y + L * 0.05, z, x, y - L * 0.5, z, 0.005), rgb(STEEL)); }
export function pegboard(F, r, w, h) { // verktygstavla, underkant i y = 0
  F.box('lacquer', w, h, 0.03, 0, h / 2, 0.015, rgb(0xb8b2a2)); F.box('wood', w + 0.08, 0.05, 0.05, 0, h, 0.025, rgb(0x6a4a2c)); F.box('wood', w + 0.08, 0.05, 0.05, 0, 0, 0.025, rgb(0x6a4a2c)); const A = (k, g, c) => F.add(k, g, c), z = 0.05;
  for (let y = 0.12; y < h - 0.05; y += 0.1) for (let x = -w / 2 + 0.08; x < w / 2; x += 0.1) F.box('black', 0.012, 0.012, 0.002, x, y, 0.031, rgb(0x2a2a28));
  for (let k = 0, n = Math.floor(w * 0.55 / 0.085); k < n; k++) spanner(A, -w / 2 + 0.1 + k * 0.085, h * 0.72, z, 0.36 - k * 0.02);
  for (let k = 0; k < 4; k++) hammer(A, w * 0.12 + k * 0.15 + 0.04, h * 0.72, z, 0.34 - k * 0.03); for (let k = 0, n = Math.floor(w * 0.45 / 0.07); k < n; k++) driver(A, -w / 2 + 0.12 + k * 0.07, h * 0.28, z, 0.26 - (k % 3) * 0.03, pick(r, [0xc8381e, 0xe0a820, 0x2a5a9a]));
  for (const x of [w * 0.08, w * 0.3]) { F.add('lacquer', new THREE.TorusGeometry(0.1, 0.012, 6, 16, PI).rotateZ(PI / 2).translate(x, h * 0.3, z), rgb(0xc8381e)); F.box('steel', 0.006, 0.2, 0.01, x + 0.01, h * 0.3, z, rgb(STEEL)); }
  for (let k = 0; k < 3; k++) F.add('black', new THREE.TorusGeometry(0.075 + k * 0.02, 0.01, 6, 22).scale(0.7, 1.4, 1).translate(w / 2 - 0.13, h * 0.3 - k * 0.02, z), rgb(RUBBER));
}
// V-motor med remskivor, luftfilter och grenrör, mitten i origo
export function engine(add, col = 0x4a5458) {
  const c = rgb(col), s = rgb(0x8a8e90); add('steel', box(0.34, 0.3, 0.52, 0, 0, 0, 1, 0.03), c); add('steel', box(0.26, 0.14, 0.46, 0, -0.2, 0, 1, 0.03), rgb(0x2c3032));
  for (const q of [-1, 1]) { add('steel', box(0.2, 0.24, 0.5, 0, 0.13, 0, 1, 0.02).rotateZ(-q * 0.75).translate(q * 0.1, 0.08, 0), c); add('lacquer', box(0.15, 0.07, 0.5, 0, 0.28, 0, 1, 0.025).rotateZ(-q * 0.75).translate(q * 0.1, 0.08, 0), rgb(0xb83a26)); for (let k = 0; k < 4; k++) { add('steel', rod(q * 0.27, 0.12, -0.19 + k * 0.125, q * 0.36, -0.05, -0.15 + k * 0.1, 0.022, 8), rgb(0x7a6050)); add('black', rod(q * 0.26, 0.24, -0.19 + k * 0.125, 0, 0.33, -0.2, 0.006, 5), rgb(0x8a2018)); } add('steel', rod(q * 0.36, -0.05, -0.2, q * 0.34, -0.12, 0.3, 0.032, 10), rgb(0x7a6050)); }
  add('steel', cyl(0.17, 0.17, 0.075, 0, 0.36, 0.02, 28), CHROME); add('steel', cyl(0.05, 0.07, 0.1, 0, 0.26, 0.02, 14), s); for (const [x, y, R] of [[0, -0.12, 0.11], [0, 0.1, 0.085], [0.17, 0.12, 0.05]]) add('steel', cyl(R, R, 0.045, 0, 0, 0, 22).rotateX(PI / 2).translate(x, y, 0.3), rgb(IRON)); add('black', new THREE.TorusGeometry(0.13, 0.009, 5, 26).scale(0.9, 1.7, 1).translate(0.03, 0, 0.325), rgb(RUBBER));
}
