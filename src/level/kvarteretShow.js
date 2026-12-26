import * as THREE from 'three';
import { rng } from './artKit.js';
import { box, cyl, rod, rgb, frame, solid } from './roomKit.js';
import { claim } from './roadside.js';
import { PI, shade, pick } from './propKit.js';
import { runs, wallFrame, vine, edgeDist } from './yardKit.js';
import { sign, cloth, shirt, bricks } from './kvarteretItems.js';

// ---------------------------------------------------------------------------
// Kvarterets stora byggen: planken och murarna mellan rummen, garagets portar,
// schaktet med planken, altanen med ljuset mellan bräderna, tvättlinorna över
// vägen och husen runt om.
// ---------------------------------------------------------------------------

const OLD = 0x8d8272, WHITE = 0xe4e0d4;
// Bräda med spetsig topp. uv på längden, så att ådringen löper uppåt
function picket(w, h, d, tip) { const s = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h - tip], [0, h], [-w / 2, h - tip]].map(([a, b]) => new THREE.Vector2(a, b))), g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getY(i), p.getX(i)); return g; }

// --- Plank och murar längs en vägglinje, med hål där vägen går. face: sidan med regeln (1 eller -1) -------
export function fence(C, track, w, { h = 1.75, col = 0x8a3226, kind = 'spets', pad = 0.35, seed = 1, ivy = 0, face = -1 } = {}) {
  const { holes, pieces } = runs(track, w, pad), r = rng(seed), t = kind === 'mur' ? 0.13 : 0.06;
  for (const [a, b] of pieces) {
    const L = b - a, F = wallFrame(C, w, (a + b) / 2), [x, z] = F.at(0, 0); F.solid(L / 2, h / 2, t, 0, h / 2, 0, 0, 0.2); claim(C, x, z, L / 2, t + 0.02, F.rot); if (!C.B) continue;
    if (kind === 'mur') { const n = Math.ceil(L / 2.6); for (let k = 0; k < n; k++) { const q = (k + 0.5) * L / n - L / 2; F.add('render', box(L / n + 0.002, h, 0.24, q, h / 2, 0), rgb(col)); F.add('sten', box(L / n - 0.012, 0.07, 0.36, q, h + 0.035, 0, 1, 0.015), shade(0x8f897c, 0.85 + r() * 0.25)); F.add('cobble', box(L / n + 0.002, 0.3, 0.27, q, 0.15, 0), rgb(0x8a8272)); } for (let k = 0; k < Math.round(L * ivy); k++) { const q = (r() - 0.5) * (L - 1), W = 0.8 + r() * 1.4; for (const s of [-1, 1]) vine(F, r, W, 1.1, q, h - 0.45, s * 0.17, Math.round(W * 95)); } continue; }
    if (kind === 'ply') { const n = Math.ceil(L / 1.22), W = L / n; for (let k = 0; k < n; k++) { const q = (k + 0.5) * W - L / 2; F.add('wood', box(W - 0.01, h, 0.018, q, h / 2, 0, 1, 0.002), shade(pick(r, [0xb0905e, 0xa88a5c, 0x3f6a58, 0xa88a5c]), 0.8 + r() * 0.25)); F.box('wood', 0.045, h, 0.09, q - W / 2, h / 2, face * 0.055, shade(OLD, 0.8)); if (k % 3 === 1) { F.box('wood', 0.98, 0.46, 0.012, q, 1.25, -face * 0.014, rgb(WHITE)); sign(F, k % 2 ? 'firma' : 'bygge', 0.94, 0.42, q, 1.25, -face * 0.022, face > 0 ? PI : 0); } } F.box('wood', L, 0.09, 0.045, 0, 0.4, face * 0.03, shade(OLD, 0.8)); F.box('wood', L, 0.09, 0.045, 0, h - 0.3, face * 0.03, shade(OLD, 0.8)); continue; }
    const n = Math.max(1, Math.round(L / 0.128)); for (let k = 0; k < n; k++) { const q = (k + 0.5) * L / n - L / 2, H = h + (r() - 0.5) * 0.03 - (r() < 0.02 ? 0.35 : 0), g = kind === 'spets' ? picket(L / n - 0.014, H, 0.02, 0.055) : box(L / n - 0.012, H, 0.02, 0, H / 2, 0); F.add('staket', g.rotateZ((r() - 0.5) * 0.012).translate(q, 0.03, 0), shade(col, 0.78 + r() * 0.34)); }
    for (const y of [0.38, h - 0.32]) F.box('staket', L, 0.095, 0.04, 0, y, face * 0.032, shade(col, 0.8)); for (let k = 0, m = Math.ceil(L / 2.2); k <= m; k++) F.box('staket', 0.095, h + 0.08, 0.095, -L / 2 + k * L / m, h / 2 + 0.04, face * 0.09, shade(col, 0.72));
  }
  return holes;
}
// Portal: två stolpar och en balk med skylt åt båda håll. keys: [mot framsidan, mot baksidan]
export function gate(C, w, h, keys, { clear = 2.3, col = OLD, stone = false } = {}) {
  const F = wallFrame(C, w, h.at), W = h.w / 2, t = stone ? 0.24 : 0.09;
  for (const s of [-1, 1]) { const X = s * (W + t - 0.05), H = clear + (stone ? 0.1 : 0.42); F.solid(t, H / 2, t, X, H / 2, 0, 0, 0.05); claim(C, ...F.at(X, 0), t + 0.02, t + 0.02, F.rot); if (!C.B) continue; if (stone) { F.add('render', box(t * 2, H, t * 2, X, H / 2, 0), rgb(0x9c9282)); F.add('sten', box(t * 2 + 0.12, 0.09, t * 2 + 0.12, X, H + 0.045, 0, 1, 0.02), rgb(0x8f897c)); F.add('cobble', box(t * 2 + 0.03, 0.42, t * 2 + 0.03, X, 0.21, 0), rgb(0x8a8272)); for (const q of [-1, 1]) vine(F, rng(9 + s), 0.44, 1.3, X, H - 0.6, q * (t + 0.04), 50); } else { F.box('wood', t * 2, H, t * 2, X, H / 2, 0, rgb(col)); F.add('wood', rod(X - s * 0.03, clear - 0.45, 0, X - s * 0.5, clear + 0.02, 0, 0.04, 7), shade(col, 0.85)); } }
  F.solid(W, 0.16, 0.08, 0, clear + 0.2, 0); if (!C.B) return;
  if (stone) for (let k = 0; k < 3; k++) F.add('enamel', new THREE.TorusGeometry(W + 0.1 - k * 0.12, 0.014, 7, 40, PI).scale(1, 0.32, 1).translate(0, clear + 0.02, 0), rgb(0x2c322e)); else F.box('wood', h.w + 0.7, 0.16, 0.13, 0, clear + 0.08, 0, shade(col, 0.95));
  F.box('paint', 1.7, 0.4, 0.04, 0, clear + 0.34, 0, rgb(0xf1ece0)); for (const [q, k] of [[1, keys[0]], [-1, keys[1]]]) sign(F, k, 1.62, 0.34, 0, clear + 0.34, q * 0.023, q > 0 ? 0 : PI);
}

// Garagets portar: grå trädörrar uppslagna utåt, skylt över öppningen
export function garageDoor(F, d, out, key) {
  const c = 0xa8a79c, W = d.w / 2, H = d.h, r = rng(4); for (const s of [-1, 1]) F.box('wood', 0.16, H + 0.08, 0.28, s * (W + 0.04), H / 2 + 0.04, 0, shade(c, 0.85)); F.box('wood', d.w + 0.36, 0.2, 0.3, 0, H + 0.1, 0, shade(c, 0.85));
  for (const s of [-1, 1]) { const D = (k, g, q) => F.add(k, g.rotateY(out * s * -0.42).translate(s * (W + 0.1), 0, out * 0.16), q), dw = 1.25; for (let k = 0; k < 9; k++) D('staket', box(dw / 9 - 0.008, H - 0.12, 0.028, s * (0.07 + k * dw / 9), H / 2, 0), shade(c, 0.78 + r() * 0.32)); for (const y of [0.32, H / 2, H - 0.32]) D('staket', box(dw, 0.13, 0.03, s * dw / 2, y, out * 0.03), shade(c, 0.95)); for (const [y0, y1] of [[0.34, H / 2 - 0.04], [H / 2 + 0.04, H - 0.34]]) D('staket', rod(s * 0.06, y0, out * 0.032, s * (dw - 0.06), y1, out * 0.032, 0.035, 4), shade(c, 0.9)); for (const y of [0.32, H - 0.32]) D('steel', box(0.5, 0.055, 0.01, s * 0.26, y, out * 0.052), rgb(0x2a2c2e)); D('steel', rod(s * (dw - 0.14), 1.0, out * 0.05, s * (dw - 0.14), 1.2, out * 0.05, 0.012, 7), rgb(0x2a2c2e)); }
  for (const [q, k] of [[out, 'garage'], [-out, key]]) { F.box('paint', 1.5, 0.36, 0.03, 0, H + 0.4, q * 0.12, rgb(0xf1ece0)); sign(F, k, 1.42, 0.3, 0, H + 0.4, q * 0.139, q > 0 ? 0 : PI); }
}

// --- Schaktet på bygget ------------------------------------------------------------------------------------
export function trench(C, track, K) {
  const hw = track.roadHalf, len = K.up - K.lip, L = Math.hypot(len, K.h), a = Math.atan2(K.h, len), F = frame(C, K.x, K.up, PI / 2), r = rng(14), gap = K.lip - K.land;
  for (const s of [-1, 1]) { F.solid(len / 2, 0.24, 0.14, len / 2, 0.24, s * (hw + 0.17), 0, 0.05); claim(C, ...F.at(len / 2, s * (hw + 0.17)), len / 2 + 0.05, 0.15, F.rot); F.solid(gap / 2 + 0.35, 0.2, 0.3, len + gap / 2, 0.2, s * (hw + 0.36), 0, 0.05); claim(C, ...F.at(len + gap / 2, s * (hw + 0.55)), gap / 2 + 0.4, 0.6, F.rot); }
  if (!C.B) return; const TT = (g) => g.rotateZ(a);
  // Ställningsplank på längden, och tegelpallar som håller upp dem
  for (let k = 0; k < 15; k++) { const w = (hw * 2 + 0.16) / 15, z = (k - 7) * w, c = k === 0 || k === 14 ? 0xa04a28 : 0xb8925c; F.add('wood', TT(box(L + (r() - 0.5) * 0.12, 0.045, w - 0.012, L / 2, -0.012, z)), shade(c, 0.74 + r() * 0.36)); } for (const u of [0.35, 0.68, 0.95]) F.add('wood', TT(box(0.13, 0.05, hw * 2 + 0.2, L * u, -0.06, 0)), shade(0x9a7c50, 0.8));
  for (const [u, n] of [[0.42, 2], [0.7, 4], [0.94, 6]]) for (const z of [-1.45, -0.72, 0, 0.72, 1.45]) bricks(F, r, len * u, z, 1, n, 2.6, 0, 0x94503a); for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const u = 0.35 + k * 0.62, n = Math.max(1, Math.round((u / len) * K.h / 0.066) + 1); bricks(F, r, Math.min(len - 0.12, u), s * (hw + 0.17), 2, n + 1, 1.7, 0, k % 2 ? 0x94503a : 0xa25c42); }
  // Själva schaktet: mörk botten, rör och jordvallar på sidorna
  const g = new THREE.PlaneGeometry(gap - 0.1, 9.4, 6, 24).rotateX(-PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + Math.sin(p.getZ(i) * 2.3) * 0.06); F.add('jord', g.translate(len + gap / 2, 0.012, 0), rgb(0x3a2a1c));
  for (const [x, R, c] of [[len + 0.62, 0.05, 0xb8582c], [len + 1.0, 0.035, 0x2a4a6a]]) { F.add('plastic', cyl(R, R, 9.2, 0, -4.6, 0, 18).rotateX(PI / 2).translate(x, R * 0.3, 0), rgb(c)); for (const z of [-2.9, -0.6, 2.2]) F.add('plastic', cyl(R * 1.18, R * 1.18, 0.12, 0, -0.06, 0, 18).rotateX(PI / 2).translate(x, R * 0.3, z), shade(c, 1.15)); }
  for (const s of [-1, 1]) for (const [x, w, h] of [[len - 0.05, 0.42, 0.42], [len + gap + 0.1, 0.42, 0.34]]) { const m = new THREE.SphereGeometry(1, 26, 12, 0, 6.29, 0, PI / 2), q = m.attributes.position; for (let i = 0; i < q.count; i++) { const n = 1 + Math.sin(q.getX(i) * 9 + q.getZ(i) * 7) * 0.09; q.setXYZ(i, q.getX(i) * w * n, q.getY(i) * h * n, q.getZ(i) * 1.15 * n); } m.computeVertexNormals(); F.add('slitjord', m.translate(x, 0, s * (hw + 1.35)), rgb(0x6e543c)); }
  for (let k = 0; k < 40; k++) { const z = (r() - 0.5) * 6; F.add('sten', new THREE.SphereGeometry(0.02 + r() * 0.04, 8, 6).scale(1.3, 0.6, 1).translate(len + r() * gap, 0.01, z), shade(0x7a6a56, 0.6 + r() * 0.6)); }
  for (const s of [-1, 1]) { const S = frame(C, ...F.at(-0.3, s * (hw + 0.5)), F.rot - PI / 2); S.box('wood', 0.07, 1.35, 0.07, 0, 0.67, 0, rgb(OLD)); S.box('wood', 0.84, 0.44, 0.025, 0, 1.14, 0.045, rgb(0xe0b02c)); sign(S, 'schakt', 0.8, 0.4, 0, 1.14, 0.06); }
}

// --- Altanen --------------------------------------------------------------------------------------------------
export function deck(C, track, D) {
  const r = rng(21), L = D.x1 - D.x0, d = D.z1 - D.z0, xm = (D.x0 + D.x1) / 2, zm = (D.z0 + D.z1) / 2, hw = track.roadHalf, zr = -13.4, c = 0x9a8464, n = Math.round(L / 0.2);
  for (let k = 0, m = 5; k <= m; k++) for (const z of [zr + hw + 0.2, zr - hw - 0.2, D.z1 - 0.06]) { const x = D.x0 + 0.1 + k * (L - 0.2) / m; if (edgeDist(track, x, z) < 0.09) continue; solid(C, 0.07, 1, 0.07, x, 1, z, 0, 0.1); claim(C, x, z, 0.09, 0.09); if (C.B) { C.B.add('wood', box(0.13, D.y - 0.2, 0.13, x, (D.y - 0.2) / 2 + 0.05, z), shade(c, 0.62 + r() * 0.2)); C.B.add('concrete', box(0.26, 0.1, 0.26, x, 0.05, z), rgb(0x8a877e)); } }
  solid(C, L / 2, 0.08, d / 2, xm, D.y, zm); solid(C, L / 2, D.y / 2, 0.04, xm, D.y / 2, D.z1, 0, 0.2); claim(C, xm, D.z1, L / 2, 0.06); if (!C.B) return;
  const add = (k, g, q) => C.B.add(k + '@altan', g, q);
  for (let k = 0; k < n; k++) add('wood', box(0.128, 0.018, d + 0.1, D.x0 + (k + 0.5) * L / n, D.y + 0.03, zm), shade(c, 0.66 + r() * 0.4)); // 7 cm glapp mellan tunna bräder: solen faller ner som ränder över vägen
  for (const z of [zr + hw + 0.2, zr - hw - 0.2, D.z1 - 0.06]) add('wood', box(L, 0.17, 0.09, xm, D.y - 0.08, z), shade(c, 0.6)); for (let k = 0; k <= 9; k++) add('wood', box(0.045, 0.12, d, D.x0 + 0.05 + k * (L - 0.1) / 9, D.y - 0.06, zm), shade(c, 0.55));
  // Spaljé ner till marken mot trädgården, räcke och parasoll ovanpå
  for (const q of [1, -1]) for (let x = D.x0 - D.y; x < D.x1; x += 0.24) { const a = Math.max(x, D.x0), b = Math.min(x + D.y, D.x1); if (b - a < 0.1) continue; const Y = (u) => (q > 0 ? u - x : D.y - (u - x)); add('paint', rod(a, Y(a) * 0.95 + 0.05, D.z1 + q * 0.008, b, Y(b) * 0.95 + 0.05, D.z1 + q * 0.008, 0.013, 4), rgb(WHITE)); }
  for (const [x0, z0, x1, z1] of [[D.x0, D.z1, D.x1, D.z1], [D.x0, D.z0, D.x0, D.z1], [D.x1, D.z0, D.x1, D.z1]]) { const l = Math.hypot(x1 - x0, z1 - z0), m = Math.round(l / 0.13), ry = x0 === x1 ? PI / 2 : 0; for (const y of [0.14, 0.92]) add('paint', box(l, 0.05, 0.07, 0, 0, 0).rotateY(ry).translate((x0 + x1) / 2, D.y + y, (z0 + z1) / 2), rgb(WHITE)); for (let k = 0; k <= m; k++) add('paint', box(0.035, 0.8, 0.022, 0, 0, 0).rotateY(ry).translate(x0 + (x1 - x0) * k / m, D.y + 0.52, z0 + (z1 - z0) * k / m), rgb(WHITE)); }
  for (const [x, z, q] of [[-14.4, -12.6, 0x3f6a8a], [-8.4, -12.4, 0xb04a3c]]) { add('wood', cyl(0.025, 0.025, 2.2, x, D.y, z, 10), rgb(0xb89262)); for (let k = 0; k < 8; k++) add('fabric', new THREE.ConeGeometry(1.35, 0.42, 3, 1, true, k * PI / 4, PI / 4).translate(x, D.y + 2.2, z), rgb(k % 2 ? 0xe8e0cc : q)); add('wood', cyl(0.5, 0.5, 0.03, x, D.y + 0.72, z, 26), rgb(0xb89262)); }
  // Lampor under bjälkarna
  for (const [x, z] of [[-9, -12.4], [-14.6, -14.4]]) { add('steel', rod(x, D.y - 0.1, z, x, D.y - 0.24, z, 0.006, 5), rgb(0x222222)); add('lit', new THREE.SphereGeometry(0.045, 12, 9).translate(x, D.y - 0.28, z), [4, 2.7, 1.3]); }
}

// --- Husen runt om. Fronten (långsidan med fönster) mot +z i husets ram ------------------------------------------
export function villa(C, x, z, rot, { w = 11, d = 8, base = 0.5, h = 3, col = 0xc8a050, roof = 0x8a4a38, seed = 1, wing = false } = {}) {
  if (!C.B) return; const F = frame(C, x, z, rot), r = rng(seed), add = (k, g, c) => F.add(k + '@hus' + seed, g, c), H = base + h, top = d * 0.42, W = rgb(WHITE), uvm = (g, a, b) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * a, uv.getY(i) * b); return g; };
  add('render', box(w, base, d, 0, base / 2, 0), rgb(0x8f897e));
  for (const [L, q, ry] of [[w, d / 2, 0], [w, d / 2, PI], [d, w / 2, PI / 2], [d, w / 2, -PI / 2]]) add('boards', uvm(new THREE.PlaneGeometry(L, h, Math.ceil(L), 2), L, h).translate(0, base + h / 2, q).rotateY(ry), rgb(col));
  for (const s of [-1, 1]) { const T = new THREE.Shape([[-d / 2, 0], [d / 2, 0], [0, top]].map(([a, b]) => new THREE.Vector2(a, b))), g = new THREE.ShapeGeometry(T).rotateY(s * PI / 2).translate(s * w / 2, H, 0); add('boards', g, rgb(col)); add('pane', box(0.03, 0.8, 0.9, s * (w / 2 + 0.01), H + top * 0.34, 0), rgb(0x1e2a32)); for (const e of [-1, 1]) add('paint', box(0.06, 0.95, 0.1, s * (w / 2 + 0.02), H + top * 0.34, e * 0.48), W); }
  const a = Math.atan2(top, d / 2), sl = Math.hypot(top, d / 2) + 0.55; for (const s of [-1, 1]) { add('taktegel', uvm(new THREE.PlaneGeometry(w + 0.9, sl, Math.ceil(w), 4), w + 0.9, sl).rotateX(-PI / 2 + a).translate(0, H + top + 0.06 - Math.sin(a) * sl / 2, Math.cos(a) * sl / 2).rotateY(s > 0 ? 0 : PI), rgb(roof)); for (const e of [-1, 1]) add('paint', box(0.05, 0.2, sl, 0, 0, 0).rotateX(a).translate(0, H + top - Math.sin(a) * sl / 2, Math.cos(a) * sl / 2).rotateY(s > 0 ? 0 : PI).translate(e * (w / 2 + 0.44), 0, 0), W); add('steel', cyl(0.055, 0.055, w + 0.8, 0, -(w + 0.8) / 2, 0, 10).rotateZ(PI / 2).translate(0, H - 0.18, s * (d / 2 + 0.5)), rgb(0xd8d4c8)); }
  add('taktegel', new THREE.CylinderGeometry(0.1, 0.1, w + 0.9, 10).rotateZ(PI / 2).translate(0, H + top + 0.05, 0), shade(roof, 0.9)); add('brick', box(0.75, 1.5, 0.62, w * 0.22, H + top + 0.3, -0.5), rgb(0x9a5a44)); add('sten', box(0.88, 0.1, 0.75, w * 0.22, H + top + 1.08, -0.5), rgb(0x8f897c));
  for (const s of [-1, 1]) for (const e of [-1, 1]) add('paint', box(0.16, h, 0.16, s * (w / 2 - 0.05), base + h / 2, e * (d / 2 - 0.05)), W);
  for (const s of [1, -1]) for (let k = 0, n = Math.floor(w / 2.3); k < n; k++) { const lx = (k - (n - 1) / 2) * 2.25, q = s * (d / 2 + 0.02), y = base + 1.55, lit = r() < 0.3; if (wing && s > 0 && k === 1) { add('paint', box(1.0, 2.1, 0.08, lx, base + 1.05, q), rgb(0x3f6a5a)); add('pane', box(0.6, 0.7, 0.1, lx, base + 1.55, q), rgb(0x1e2a32)); continue; } add(lit ? 'lit' : 'pane', box(1.1, 1.25, 0.05, lx, y, q), lit ? [1.7, 1.15, 0.6] : rgb(0x1e2a32)); for (const e of [-1, 1]) { add('paint', box(0.12, 1.5, 0.08, lx + e * 0.61, y, q), W); add('paint', box(1.34, 0.12, 0.08, lx, y + e * 0.69, q), W); add('fabric', box(0.22, 1.15, 0.02, lx + e * 0.42, y, q + s * 0.03), rgb(0xe0d8c4)); } add('paint', box(0.045, 1.25, 0.08, lx, y, q), W); }
}
// Husets grundmur bakom altanen: källarfönster med ljus i och en dörr
export function cellar(C, D) {
  const F = frame(C, -11.6, D.z0 - 0.08), L = 14.6; F.solid(L / 2, 1.2, 0.1, 0, 1.2, 0, 0, 0.2); claim(C, -11.6, D.z0 - 0.3, L / 2, 0.3); if (!C.B) return; const W = rgb(WHITE);
  F.box('render', L, 2.35, 0.2, 0, 1.17, 0, rgb(0x9a9284)); for (const x of [-4.4, -1.4, 4.6]) { F.add('lit', box(0.9, 0.42, 0.02, x, 1.45, 0.105), [1.5, 1.0, 0.5]); for (const e of [-1, 1]) { F.box('paint', 0.07, 0.56, 0.05, x + e * 0.48, 1.45, 0.12, W); F.box('paint', 1.03, 0.07, 0.05, x, 1.45 + e * 0.245, 0.12, W); } F.box('paint', 0.03, 0.42, 0.03, x, 1.45, 0.12, W); }
  F.box('paint', 0.95, 1.9, 0.05, 1.7, 0.96, 0.11, rgb(0x3f5a4c)); for (const y of [0.55, 1.4]) F.box('paint', 0.7, 0.62, 0.02, 1.7, y, 0.14, rgb(0x4a6a58)); F.add('brass', new THREE.SphereGeometry(0.03, 12, 9).translate(2.06, 0.96, 0.17), rgb(0xc09a50));
}
// Byggboden: korrugerad plåtlåda på plintar med dörr, fönster och trappsteg. Långsidan mot +z
export function siteHut(C, x, z, rot) {
  const F = frame(C, x, z, rot), w = 5.2, h = 2.5, d = 2.3, c = 0x4f6a62, W = rgb(WHITE); F.solid(w / 2, h / 2 + 0.2, d / 2, 0, h / 2 + 0.2, 0, 0, 0.1); claim(C, x, z, w / 2 + 0.05, d / 2 + 0.1, rot); if (!C.B) return;
  for (const q of [-1, 1]) for (const e of [-1, 1]) F.box('concrete', 0.4, 0.22, 0.4, q * (w / 2 - 0.4), 0.11, e * (d / 2 - 0.3), rgb(0x9a968c)); F.box('corrugated', w, h, d, 0, h / 2 + 0.22, 0, rgb(c)); for (const y of [0.27, h + 0.2]) F.box('enamel', w + 0.06, 0.13, d + 0.06, 0, y, 0, shade(c, 0.7)); for (const q of [-1, 1]) for (const e of [-1, 1]) F.box('enamel', 0.13, h, 0.13, q * (w / 2 - 0.03), h / 2 + 0.22, e * (d / 2 - 0.03), shade(c, 0.7));
  F.box('paint', 0.92, 2.0, 0.06, -1.5, 1.24, d / 2 + 0.03, rgb(0xb8b4a4)); F.box('pane', 0.4, 0.5, 0.07, -1.5, 1.72, d / 2 + 0.032, rgb(0x1e2a32)); F.add('steel', rod(-1.18, 1.2, d / 2 + 0.09, -1.18, 1.32, d / 2 + 0.09, 0.012, 7), rgb(0x55595c)); for (let k = 0; k < 2; k++) F.box('steel', 0.95, 0.04, 0.3, -1.5, 0.1 + k * 0.12, d / 2 + 0.42 - k * 0.22, rgb(0x7a8084));
  F.add('lit', box(1.3, 0.8, 0.03, 0.55, 1.6, d / 2 + 0.02), [1.5, 1.05, 0.55]); for (const e of [-1, 1]) { F.box('paint', 0.08, 0.96, 0.07, 0.55 + e * 0.69, 1.6, d / 2 + 0.03, W); F.box('paint', 1.46, 0.08, 0.07, 0.55, 1.6 + e * 0.44, d / 2 + 0.03, W); } F.box('paint', 0.05, 0.8, 0.07, 0.55, 1.6, d / 2 + 0.03, W); sign(F, 'firma', 1.3, 0.55, 1.85, 1.9, d / 2 + 0.012); F.add('lit', new THREE.SphereGeometry(0.07, 12, 9).translate(-0.85, 2.3, d / 2 + 0.1), [3.4, 2.4, 1.2]);
}
// Huset som byggs: stomme av reglar bakom byggplanket
export function framework(C, x, z, rot) {
  if (!C.B) return; const F = frame(C, x, z, rot), w = 9, d = 6.5, h = 2.7, c = 0xc8a470, r = rng(5), add = (g) => F.add('wood@stomme', g, shade(c, 0.8 + r() * 0.3)); F.box('concrete', w + 0.4, 0.4, d + 0.4, 0, 0.2, 0, rgb(0x9a968c));
  for (const y0 of [0.4, 0.4 + h + 0.24]) { for (const [L, q, ry] of [[w, d / 2, 0], [w, -d / 2, 0], [d, w / 2, PI / 2], [d, -w / 2, PI / 2]]) { const T = (g) => add(ry ? g.rotateY(ry).translate(q, 0, 0) : g.translate(0, 0, q)); for (let u = -L / 2; u <= L / 2 + 0.01; u += 0.6) T(box(0.05, h, 0.15, u, y0 + h / 2, 0)); for (const y of [0, h]) T(box(L, 0.05, 0.16, 0, y0 + y, 0)); } for (let u = -w / 2; u <= w / 2; u += 0.6) add(box(0.05, 0.2, d, u, y0 + h + 0.12, 0)); }
  const H = 0.4 + h * 2 + 0.5; for (let u = -w / 2; u <= w / 2 + 0.01; u += 0.9) for (const s of [-1, 1]) add(rod(u, H, s * (d / 2 + 0.4), u, H + 2.3, 0, 0.06, 4));
}

// --- Tvättlinor över vägen ----------------------------------------------------------------------------------------
export function overLine(C, x0, z0, x1, z1, seed, { y = 2.95, low = 1.55 } = {}) {
  if (!C.B) return; const r = rng(seed), L = Math.hypot(x1 - x0, z1 - z0), F = frame(C, (x0 + x1) / 2, (z0 + z1) / 2, -Math.atan2(z1 - z0, x1 - x0));
  for (const s of [-1, 1]) F.box('wood', 0.09, y + 0.12, 0.09, s * L / 2, (y + 0.12) / 2, 0, rgb(OLD)); const sag = (u) => y - 0.12 * (1 - (2 * u / L) ** 2); for (let k = 0; k < 10; k++) F.add('fabric', rod(-L / 2 + k * L / 10, sag(-L / 2 + k * L / 10), 0, -L / 2 + (k + 1) * L / 10, sag(-L / 2 + (k + 1) * L / 10), 0, 0.005, 4), rgb(0xe8e4d8));
  for (let u = -L / 2 + 0.3; u < L / 2 - 0.5;) { const w = 0.35 + r() * 0.75; if (r() < 0.3) { shirt(F, r, u + 0.4, sag(u + 0.4) - 0.01, 0, 0.95); u += 0.95; continue; } if (r() < 0.82) cloth(F, r, u + w / 2, w, Math.min(y - 0.14 - low, 0.45 + r() * 0.8), sag(u + w / 2) - 0.01, 0, undefined, 0.1); u += w + 0.08 + r() * 0.3; }
}

