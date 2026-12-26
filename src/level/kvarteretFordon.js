import * as THREE from 'three';
import { box, cyl, rgb, rod, lathe } from './roomKit.js';
import { PI, shade } from './propKit.js';
import { tyre, across, CHROME, STEEL, IRON } from './garageKit.js';

// ---------------------------------------------------------------------------
// Kvarterets fordon i full skala: kombin på bakgatan, mopeden, cyklarna,
// cementblandaren och grävmaskinen på bygget. Egna former utan förlagor.
// ---------------------------------------------------------------------------

const V2 = (p) => p.map(([a, b]) => new THREE.Vector2(a, b));
// Drar ihop karossen uppåt, så att sidorutorna lutar inåt
const lean = (g, y0, k) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > y0) p.setX(i, p.getX(i) * (1 - (y - y0) * k)); } g.computeVertexNormals(); return g; };

// Kombi, 4,55 m lång. Fronten pekar åt +x i sakens ram, långsidan mot vägen
export function kombi(F, r, col) {
  const add = (k, g, c) => F.add(k, g.rotateY(PI / 2), c), c = rgb(col), W = 1.66, ax = 1.34, dark = rgb(0x17191b), T = rgb(0x222426);
  const s = new THREE.Shape(); s.moveTo(-2.2, 0.32); s.lineTo(-2.24, 0.82); s.quadraticCurveTo(-2.22, 0.9, -2.1, 0.91); s.lineTo(0.95, 0.9); s.lineTo(2.08, 0.83); s.quadraticCurveTo(2.2, 0.8, 2.2, 0.7); s.lineTo(2.18, 0.32);
  s.lineTo(ax + 0.39, 0.3); s.absarc(ax, 0.32, 0.385, 0, PI, false); s.lineTo(-ax + 0.39, 0.3); s.absarc(-ax, 0.32, 0.385, 0, PI, false); s.lineTo(-2.2, 0.32);
  add('billack', across(s, W, 0.05), c);
  const roof = new THREE.Shape(V2([[-2.1, 0.88], [-1.94, 1.36], [-1.84, 1.42], [0.2, 1.43], [0.34, 1.39], [1.0, 0.88]])); add('billack', lean(across(roof, 1.56, 0.05), 0.9, 0.3), c);
  for (const q of [[[-1.96, 0.96], [-1.83, 1.33], [-1.12, 1.34], [-1.12, 0.96]], [[-1.04, 0.96], [-1.04, 1.34], [-0.3, 1.35], [-0.3, 0.96]], [[-0.22, 0.96], [-0.22, 1.35], [0.2, 1.35], [0.7, 0.96]]]) add('pane', lean(across(new THREE.Shape(V2(q)), 1.575, 0), 0.9, 0.3), dark);
  add('pane', box(1.32, 0.56, 0.012, 0, 0, 0).rotateX(-0.915).translate(0, 1.15, 0.69), dark); add('pane', box(1.28, 0.36, 0.012, 0, 0, 0).rotateX(0.33).translate(0, 1.15, -2.05), dark);
  for (const h of [-1, 1]) { const x = h * (W / 2 + 0.003);
    for (const z of [-1.08, -0.26, 0.78]) add('black', box(0.006, 0.5, 0.008, x, 0.64, z), dark); add('black', box(0.006, 0.008, 1.86, x, 0.4, -0.15), dark); add('rubber', box(0.022, 0.045, 3.9, x, 0.56, -0.05, 1, 0.008), T); for (const z of [-0.92, -0.1]) add('steel', box(0.02, 0.028, 0.13, x + h * 0.008, 0.78, z), CHROME);
    for (const e of [-1, 1]) { tyre(add, h * 0.7, 0.315, e * ax, { R: 0.315, w: 0.18, axis: 'x', lugs: 0, rim: 0xa4a6a2 }); add('black', new THREE.CylinderGeometry(0.4, 0.4, 0.3, 24, 1, true, 0, PI).scale(-1, 1, 1).rotateZ(PI / 2).rotateX(-PI / 2).translate(h * 0.66, 0.31, e * ax), dark); }
    add('enamel', box(0.17, 0.11, 0.07, h * 0.86, 0.98, 0.72, 2, 0.02), T); add('steel', rod(h * 0.63, 1.47, -1.75, h * 0.63, 1.47, 0.12, 0.014, 8), CHROME);
    add('ceramic', box(0.34, 0.15, 0.03, h * 0.6, 0.66, 2.195, 1, 0.012), rgb(0xe8e6da)); add('ceramic', box(0.1, 0.15, 0.03, h * 0.785, 0.66, 2.185, 1, 0.012), rgb(0xd8781c)); add('ceramic', box(0.15, 0.34, 0.03, h * 0.72, 0.66, -2.225, 1, 0.012), rgb(0xa01a16)); add('ceramic', box(0.15, 0.08, 0.034, h * 0.72, 0.8, -2.226, 1, 0.01), rgb(0xd8781c)); }
  for (const e of [-1, 1]) add('rubber', box(1.68, 0.14, 0.14, 0, 0.42, e * 2.25, 2, 0.035), T);
  add('black', box(0.8, 0.15, 0.02, 0, 0.66, 2.2), dark); for (let k = 0; k < 9; k++) add('steel', box(0.8, 0.005, 0.01, 0, 0.6 + k * 0.016, 2.212), rgb(STEEL)); for (const z of [-1.4, -0.5, -0.05]) add('steel', rod(-0.63, 1.48, z, 0.63, 1.48, z, 0.011, 7), CHROME);
  for (const e of [-1, 1]) add('print', box(0.5, 0.11, 0.008, 0, e > 0 ? 0.42 : 0.6, e * (e > 0 ? 2.326 : 2.235)), rgb(0xe8e6dc)); add('black', box(1.3, 0.12, 4.0, 0, 0.27, 0), dark);
  if (r() < 0.6) { F.add('wood', box(1.7, 0.03, 0.14, -0.9, 1.51, 0.12), rgb(0xb8935c)); F.add('wood', box(1.7, 0.03, 0.14, -0.86, 1.51, -0.08), rgb(0xa8834c)); } // brädor på takräcket
}

// Barncykel eller vuxencykel, stående på sitt stöd. k: skala mot en vuxencykel
export function bike(F, r, col, k = 1) {
  const D = (m, g, c) => F.add(m, g.scale(k, k, k).rotateX(-0.09), c), c = rgb(col), R = 0.33, bx = 0.52, P = (a, b, t = 0.015, q = c) => D('lacquer', rod(a[0], a[1], a[2] ?? 0, b[0], b[1], b[2] ?? 0, t, 9), q);
  for (const x of [-bx, bx]) { D('rubber', new THREE.TorusGeometry(R, 0.021, 9, 40).translate(x, R + 0.02, 0), rgb(0x1c1c1e)); D('steel', new THREE.TorusGeometry(R - 0.024, 0.01, 7, 36).translate(x, R + 0.02, 0), CHROME); D('steel', cyl(0.022, 0.022, 0.08, 0, -0.04, 0, 10).rotateX(PI / 2).translate(x, R + 0.02, 0), CHROME); for (let j = 0; j < 14; j++) { const a = j / 14 * 6.283; D('steel', rod(x, R + 0.02, (j % 2 ? 1 : -1) * 0.025, x + Math.cos(a) * (R - 0.02), R + 0.02 + Math.sin(a) * (R - 0.02), 0, 0.0018, 3), CHROME); } D('enamel', new THREE.TorusGeometry(R + 0.035, 0.016, 5, 20, 2.2).scale(1, 1, 1.9).rotateZ(x > 0 ? 0.35 : 0.9).translate(x, R + 0.02, 0), c); }
  const bb = [-0.08, 0.28], st = [-0.2, 0.76], hd = [0.34, 0.8], hb = [0.36, 0.62]; P(bb, st); P(bb, hb, 0.018); P(st, hd, 0.016); P(hd, hb, 0.02); for (const z of [-0.04, 0.04]) { P([bb[0], bb[1], z * 0.6], [-bx, R + 0.02, z], 0.009); P([st[0], st[1] - 0.04, z * 0.5], [-bx, R + 0.02, z], 0.008); P([hb[0], hb[1], z * 0.6], [bx, R + 0.02, z], 0.012); }
  D('steel', rod(...st, 0, -0.225, 0.88, 0, 0.012, 8), CHROME); D('rubber', new THREE.SphereGeometry(0.12, 16, 10).scale(1.15, 0.34, 0.75).translate(-0.24, 0.9, 0), rgb(0x2a2420)); D('steel', rod(...hd, 0, 0.32, 0.96, 0, 0.012, 8), CHROME); for (const s of [-1, 1]) { D('steel', rod(0.32, 0.96, 0, 0.27, 1.02, s * 0.24, 0.01, 8), CHROME); D('rubber', rod(0.27, 1.02, s * 0.22, 0.19, 1.02, s * 0.29, 0.016, 8), rgb(0xe0b030)); }
  D('steel', cyl(0.085, 0.085, 0.006, 0, 0, 0, 24).rotateX(PI / 2).translate(bb[0], bb[1], 0.045), rgb(STEEL)); D('steel', rod(bb[0], bb[1], 0.06, bb[0] + 0.1, bb[1] - 0.13, 0.06, 0.009, 7), CHROME); D('rubber', box(0.08, 0.02, 0.09, bb[0] + 0.1, bb[1] - 0.13, 0.11), rgb(0x1c1c1e)); D('steel', rod(-0.14, 0.27, 0.03, -0.22, 0.0, 0.2, 0.008, 6), rgb(STEEL));
  D('steel', box(0.3, 0.012, 0.12, -0.5, 0.74, 0), rgb(STEEL)); if (r() < 0.5) D('fabric', lathe([[0, 0], [0.1, 0], [0.13, 0.17], [0.12, 0.17]], 0, 0, 0, 18).translate(0.5, 0.76, 0), rgb(0xb08a54)); D('ceramic', new THREE.SphereGeometry(0.04, 12, 9).translate(0.42, 0.78, 0), rgb(0xe8e4d8));
}

export function moped(F, r, col) {
  const a = (k, g, c) => F.add(k, g, c), c = rgb(col), k = rgb(IRON);
  for (const x of [-0.6, 0.62]) { tyre(a, x, 0.27, 0, { R: 0.27, w: 0.075, axis: 'z', lugs: 0, hole: 0.78, rim: 0xb8bcbe }); const g = new THREE.TorusGeometry(0.315, 0.05, 7, 22, 2.5).scale(1, 1, 1.0).rotateZ(x > 0 ? 0.2 : 0.55).translate(x, 0.27, 0); a('billack', g, c); }
  a('billack', box(0.34, 0.16, 0.2, 0.08, 0.66, 0, 3, 0.07), c); a('lacquer', rod(-0.3, 0.6, 0, 0.42, 0.68, 0, 0.035, 10), c); a('lacquer', rod(0.42, 0.7, 0, 0.0, 0.32, 0, 0.03, 10), c); a('rubber', box(0.56, 0.09, 0.22, -0.34, 0.74, 0, 3, 0.04), rgb(0x1e1c1c));
  a('steel', cyl(0.09, 0.09, 0.16, 0, -0.08, 0, 18).rotateX(PI / 2).translate(0.02, 0.34, 0), rgb(STEEL)); for (let q = 0; q < 5; q++) a('steel', box(0.13, 0.012, 0.13, 0.1, 0.43 + q * 0.024, 0), rgb(STEEL)); a('chrome', rod(0.06, 0.26, 0.1, -0.72, 0.28, 0.12, 0.032, 12), CHROME); for (const s of [-1, 1]) { a('steel', rod(0.62, 0.27, s * 0.06, 0.42, 0.86, s * 0.05, 0.016, 8), CHROME); a('steel', rod(-0.6, 0.27, s * 0.08, -0.42, 0.66, s * 0.09, 0.02, 8), CHROME); a('steel', rod(0.41, 0.9, 0, 0.32, 0.98, s * 0.3, 0.011, 8), CHROME); a('rubber', rod(0.33, 0.975, s * 0.22, 0.29, 0.98, s * 0.34, 0.018, 8), rgb(0x1c1c1e)); a('steel', rod(0.34, 0.97, s * 0.2, 0.3, 1.14, s * 0.24, 0.005, 5), k); a('steel', new THREE.CylinderGeometry(0.05, 0.05, 0.012, 18).rotateZ(PI / 2).translate(0.3, 1.16, s * 0.25), CHROME); }
  a('billack', new THREE.SphereGeometry(0.085, 18, 12).translate(0.5, 0.86, 0), c); a('ceramic', new THREE.CircleGeometry(0.07, 20).rotateY(PI / 2).translate(0.582, 0.86, 0), rgb(0xe8e6da)); a('steel', rod(-0.02, 0.28, 0.06, -0.12, 0, 0.2, 0.012, 7), k); a('steel', box(0.26, 0.015, 0.2, -0.72, 0.72, 0), rgb(STEEL)); if (r() < 0.8) { a('billack', new THREE.SphereGeometry(0.14, 22, 14, 0, 6.29, 0, 1.9).translate(-0.4, 0.86, 0), rgb(0xe0b030)); }
}

export function mixer(F, r) {
  const o = rgb(0xc8641c), k = rgb(0x3a3e42); for (const s of [-1, 1]) { F.add('enamel', rod(-0.42, 0.02, s * 0.32, 0, 0.8, s * 0.3, 0.022, 9), o); F.add('enamel', rod(0.42, 0.14, s * 0.3, 0, 0.8, s * 0.3, 0.022, 9), o); } F.add('enamel', rod(-0.42, 0.02, -0.34, -0.42, 0.02, 0.34, 0.022, 9), o); for (const s of [-1, 1]) tyre((m, g, c) => F.add(m, g, c), 0.42, 0.14, s * 0.32, { R: 0.14, w: 0.06, axis: 'z', lugs: 0, rim: 0xb8bcbe });
  const D = (m, g, c) => F.add(m, g.rotateZ(-0.62).translate(0.06, 0.92, 0), c); D('enamel', lathe([[0, -0.32], [0.18, -0.32], [0.34, -0.12], [0.35, 0.06], [0.22, 0.36], [0.2, 0.36], [0.33, 0.05], [0.3, -0.1], [0, -0.26]], 0, 0, 0, 32), o); D('steel', new THREE.TorusGeometry(0.355, 0.016, 7, 40).rotateX(PI / 2).translate(0, 0.0, 0), k); D('concrete', cyl(0.24, 0.24, 0.02, 0, 0.22, 0, 24), rgb(0x8a877e)); for (let q = 0; q < 9; q++) { const a = r() * 6.28; D('concrete', new THREE.SphereGeometry(0.03 + r() * 0.03, 8, 6).scale(1, 1.6, 0.3).rotateY(PI / 2 - a).translate(Math.cos(a) * 0.3, 0.15, Math.sin(a) * 0.3), rgb(0x9a968c)); }
  F.add('plastic', box(0.26, 0.24, 0.24, -0.38, 0.86, 0, 2, 0.03), rgb(0x2a2c2e)); F.add('steel', new THREE.TorusGeometry(0.2, 0.014, 7, 30).translate(0, 0.86, 0.37), k); for (let q = 0; q < 3; q++) { const a = q * 2.09; F.add('steel', rod(0, 0.86, 0.37, Math.cos(a) * 0.2, 0.86 + Math.sin(a) * 0.2, 0.37, 0.009, 6), k); }
  F.add('steel', lathe([[0, 0.01], [0.13, 0.01], [0.17, 0.26], [0.165, 0.26]], 0.5, 0, 0, 22), rgb(0x55595c));
}

// Grävmaskin på band, skopan vilar på marken framför. Fronten pekar åt +x
export function digger(F, col = 0xd89a1c) {
  const a = (k, g, c) => F.add(k, g, c), c = rgb(col), k = rgb(0x26282a), s = rgb(STEEL), d = shade(col, 0.72);
  F.solid(1.45, 1.2, 0.95, 0, 1.2, 0, 0, 0.15); F.solid(0.5, 0.45, 0.4, 3.35, 0.45, 0, 0, 0.15); if (!F.C.B) return;
  for (const e of [-1, 1]) { const z = e * 0.72, sh = new THREE.Shape(); sh.absarc(1.12, 0.33, 0.33, -PI / 2, PI / 2, false); sh.absarc(-1.12, 0.33, 0.33, PI / 2, PI * 1.5, false); sh.lineTo(1.12, 0); a('rubber', new THREE.ExtrudeGeometry(sh, { depth: 0.4, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, z - 0.2), rgb(0x202022)); for (let q = 0; q < 24; q++) { const x = -1.12 + (q % 12) * 0.204; a('rubber', box(0.09, 0.035, 0.42, x, q < 12 ? 0.665 : 0.015, z), rgb(0x2a2a2c)); } for (const x of [-1.12, 1.12]) a('steel', cyl(0.22, 0.22, 0.42, 0, -0.21, 0, 20).rotateX(PI / 2).translate(x, 0.33, z), s); for (let q = 0; q < 4; q++) a('steel', cyl(0.11, 0.11, 0.41, 0, -0.205, 0, 14).rotateX(PI / 2).translate(-0.62 + q * 0.42, 0.2, z), k); a('enamel', box(1.9, 0.16, 0.3, 0, 0.42, z, 1, 0.03), d); }
  a('enamel', box(1.3, 0.24, 0.9, 0, 0.62, 0), k); a('enamel', cyl(0.52, 0.52, 0.14, 0, 0.74, 0, 28), k); a('billack', box(2.3, 0.62, 1.7, -0.28, 1.2, 0, 3, 0.09), c); a('billack', box(0.5, 0.86, 1.66, -1.28, 1.28, 0, 3, 0.12), d);
  const cab = new THREE.Shape(V2([[-0.42, 0], [0.62, 0], [0.62, 0.42], [0.42, 1.2], [-0.42, 1.24]])); a('billack', new THREE.ExtrudeGeometry(cab, { depth: 0.74, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 }).translate(0.12, 1.48, 0.04), c); for (const [x, w, h, y] of [[-0.02, 0.36, 0.72, 2.12], [0.39, 0.3, 0.66, 2.1]]) for (const z of [0.004, 0.816]) a('pane', box(w, h, 0.012, x, y, z), rgb(0x1a2226)); a('pane', box(0.012, 0.74, 0.62, 0, 0, 0).rotateZ(0.25).translate(0.68, 2.24, 0.41), rgb(0x1a2226)); a('pane', box(0.012, 0.34, 0.62, 0.775, 1.72, 0.41), rgb(0x1a2226)); a('billack', box(1.0, 0.07, 0.86, 0.1, 2.76, 0.41, 2, 0.025), shade(col, 1.1)); a('lit', cyl(0.05, 0.05, 0.09, -0.1, 2.79, 0.2, 12), [2.4, 1.2, 0.2]);
  for (let q = 0; q < 6; q++) a('black', box(0.5, 0.02, 0.006, -0.95, 1.15 + q * 0.05, 0.853), k); a('steel', rod(-0.9, 1.5, -0.5, -0.9, 2.0, -0.5, 0.04, 12), k);
  const P = [[0.5, 1.45], [1.55, 2.95], [2.75, 2.75], [3.3, 1.05]], z = -0.38, arm = (p, q, w, t) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); a('billack', box(L + t * 0.6, t, w, 0, 0, 0, 2, 0.03).rotateZ(Math.atan2(q[1] - p[1], q[0] - p[0])).translate((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, z), c); }; arm(P[0], P[1], 0.26, 0.34); arm(P[1], P[2], 0.24, 0.32); arm([2.55, 3.1], P[3], 0.2, 0.26);
  for (const [p, q] of [[[0.95, 1.2], [1.6, 2.5]], [[1.75, 3.2], [2.5, 3.2]], [[2.95, 2.7], [3.42, 1.55]]]) { a('enamel', rod(p[0], p[1], z, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, z, 0.065, 12), k); a('chrome', rod((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, z, q[0], q[1], z, 0.035, 12), CHROME); }
  const b = new THREE.Shape(); b.moveTo(3.1, 1.1); b.lineTo(3.55, 1.15); b.quadraticCurveTo(3.95, 0.75, 3.7, 0.25); b.quadraticCurveTo(3.4, 0.0, 2.95, 0.12); b.lineTo(3.1, 1.1); a('enamel', new THREE.ExtrudeGeometry(b, { depth: 0.66, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 }).translate(0, 0, z - 0.33), rgb(0x55524c)); for (let q = 0; q < 5; q++) a('steel', new THREE.ConeGeometry(0.04, 0.2, 4).rotateZ(PI / 2 + 0.3).translate(2.9, 0.1, z - 0.27 + q * 0.135), s);
}
