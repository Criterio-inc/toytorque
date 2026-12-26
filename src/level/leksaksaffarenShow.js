import * as THREE from 'three';
import { box, cyl, rod, lathe, rgb, frame } from './roomKit.js';
import { rng } from './artKit.js';
import { claim } from './roadside.js';
import { PI, pick, shade } from './propKit.js';
import { curve } from './museetShow.js';

// ---------------------------------------------------------------------------
// Leksaksaffärens stora nummer: borgen av träklossar med vindbrygga och
// vallgrav, järnvägsbron tvärs över tåghallen, tågbordet som genvägen går
// under, och flygplanen och ballongerna i taket.
// ---------------------------------------------------------------------------

export const BRIGHT = [0xc8382c, 0xe0a828, 0x2f6fb0, 0x3f8a4a, 0xd8702c], WOODY = [0xd8ae74, 0xcf9f62, 0xe0ba84, 0xc89858];
const blockCol = (r) => (r() < 0.72 ? pick(r, WOODY) : pick(r, BRIGHT));
export const blk = (add, r, w, h, d, x, y, z, col = blockCol(r)) => add('wood', box(w - 0.006, h - 0.006, d - 0.006, x, y + h / 2, z, 1, 0.014), shade(col, 0.92 + r() * 0.16));
const tooth = (add, r, x, y, z, s = 0.3) => blk(add, r, s, s, s, x, y, z);
// Klossmur med förband, L lång längs x
export function blockWall(add, r, L, H, d, x, z, { y = 0, h = 0.3, w = 0.6, teeth = true } = {}) {
  const rows = Math.round(H / h);
  for (let j = 0; j < rows; j++) { let a = -L / 2; const off = j % 2 ? w / 2 : w; for (let k = 0; a < L / 2 - 0.02; k++) { const q = Math.min(L / 2 - a, k === 0 ? off : w); blk(add, r, q, h, d, x + a + q / 2, y + j * h, z); a += q; } }
  if (teeth) { const n = Math.max(2, Math.round(L / 0.6)); for (let k = 0; k < n; k++) blk(add, r, L / n * 0.55, 0.26, d, x - L / 2 + (k + 0.5) * L / n, y + rows * h, z); }
}
// Torn av runda och fyrkantiga klossar med rött koniskt tak
export function tower(add, r, x, z, H, R = 0.42, roof = 0xc8382c) {
  blk(add, r, R * 2.3, 0.3, R * 2.3, x, 0, z); let y = 0.3, k = 0;
  while (y < H - 0.01) { const h = Math.min(H - y, 0.45); if (k % 3 === 2) blk(add, r, R * 2.1, h, R * 2.1, x, y, z); else add('wood', cyl(R, R, h - 0.006, x, y, z, 30), shade(blockCol(r), 0.95 + r() * 0.1)); y += h; k++; }
  blk(add, r, R * 2.5, 0.16, R * 2.5, x, y, z, WOODY[1]); for (const a of [-1, 1]) for (const b of [-1, 1]) blk(add, r, 0.26, 0.22, 0.26, x + a * R * 0.95, y + 0.16, z + b * R * 0.95);
  add('lacquer', new THREE.ConeGeometry(R * 0.98, R * 2.1, 30).translate(x, y + 0.16 + R * 1.05, z), rgb(roof)); add('wood', rod(x, y + 0.1 + R * 2, z, x, y + R * 2 + 0.75, z, 0.014), rgb(0x8a6238)); add('fabric', new THREE.ShapeGeometry(new THREE.Shape([[0, 0], [0.42, 0.13], [0, 0.26]].map((p) => new THREE.Vector2(...p)))).translate(x, y + R * 2 + 0.46, z), rgb(BRIGHT[1]));
  return y + 0.38;
}
// En port tvärs över vägen: två torn, valv av klossar och mur ut till väggarna
function gate(C, track, x, z, x0, x1, seed, roof, wide = 0.62) {
  const F = frame(C, x, z), r = rng(seed), R = track.roadHalf + wide, H = 2.7, add = (k, g, c) => F.add(k, g, c);
  for (const s of [-1, 1]) { F.solid(0.5, 1.6, 0.5, s * R, 1.6, 0, 0, 0.1); claim(C, x + s * R, z, 0.5, 0.5); const a = s < 0 ? x0 - x + 0.2 : R + 0.5, b = s < 0 ? -R - 0.5 : x1 - x - 0.2; if (b - a > 0.3) { F.solid((b - a) / 2, 0.9, 0.2, (a + b) / 2, 0.9, 0); claim(C, x + (a + b) / 2, z, (b - a) / 2, 0.22); if (C.B) blockWall(add, r, b - a, 1.8, 0.36, (a + b) / 2, 0); } }
  if (!C.B) return;
  for (const s of [-1, 1]) tower(add, r, s * R, 0, 3.2, 0.44, roof);
  const W = R - 0.42, n = 13; for (let k = 0; k < n; k++) { const a = PI * (k + 0.5) / n; add('wood', box(0.42, PI * W / n * 0.99 * 0.62, 0.44, 0, 0, 0, 1, 0.014).rotateZ(a).translate(Math.cos(a) * (W + 0.05), 1.75 + Math.sin(a) * 0.86, 0), rgb(k % 2 ? 0xe0ba84 : BRIGHT[(k >> 1) % 5])); }
  blockWall(add, r, W * 2 + 0.2, 0.3, 0.38, 0, 0, { y: H, h: 0.3, w: 0.5 }); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) blk(add, r, 0.3, 0.3, 0.38, s * (W - 0.05 + k * 0.02), 1.8 + k * 0.3, 0);
}
export function castle(C, track, B, x0, x1) {
  gate(C, track, B.x, B.front, x0, x1, 11, 0xc8382c); gate(C, track, B.x, B.back, x0, x1, 12, 0x2f6fb0, 0.95);
  if (!C.B) return; const add = (k, g, c) => C.B.add(k, g, c), R = track.roadHalf, m = (B.lip + B.land) / 2, w = B.lip - B.land;
  // Vallgraven i blå filt med pappersbåtar, kedjor från tornen till bryggan
  add('roadfelt', new THREE.PlaneGeometry(x1 - x0 - 0.4, w + 0.7).rotateX(-PI / 2).translate((x0 + x1) / 2, 0.006, m), rgb(0x2f78b8)); for (let k = 0; k < 9; k++) curve(add, [[x0 + 0.6 + k * 1.25, 0.012, m - 0.5 + (k % 3) * 0.4], [x0 + 0.9 + k * 1.25, 0.012, m - 0.42 + (k % 3) * 0.4], [x0 + 1.2 + k * 1.25, 0.012, m - 0.5 + (k % 3) * 0.4]], 0.018, 8, 0xbfe0f0, 'fabric', 5);
  for (const [bx, bz, a] of [[B.x - 0.8, m, 0.4], [B.x + 0.7, m - 0.25, -0.7], [x0 + 1.8, m + 0.1, 0.2], [x1 - 1.2, m, 1.1]]) paperBoat(add, bx, 0.02, bz, a);
  for (const s of [-1, 1]) for (let k = 0; k < 26; k++) { const t = k / 25, y0 = 2.5 + (B.h + 0.06 - 2.5) * t - Math.sin(t * PI) * 0.25, z0 = B.front - 0.5 + (B.lip + 0.2 - B.front + 0.5) * t; add('steel', new THREE.TorusGeometry(0.045, 0.012, 6, 12).rotateY(k % 2 ? PI / 2 : 0.2).rotateX(0.7).translate(B.x + s * (R + 0.05), y0, z0), rgb(0x6a6c70)); }
}
function paperBoat(add, x, y, z, a) { const T = (g) => g.rotateY(a).translate(x, y, z), tri = (p) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3)); g.computeVertexNormals(); return T(g); }; for (const s of [-1, 1]) add('papper', tri([[-0.24, 0.13, 0], [0.24, 0.13, 0], [0, 0, s * 0.09], [-0.24, 0.13, 0], [0, 0, s * 0.09], [-0.12, 0, 0], [0.24, 0.13, 0], [0.12, 0, 0], [0, 0, s * 0.09]]), rgb(0xf4f0e4)); add('papper', tri([[-0.1, 0.06, 0], [0.1, 0.06, 0], [0, 0.26, 0]]), rgb(0xe8e0cc)); }

// --- Loket och vagnarna, längs +x med fören åt +x ---------------------------------------
export function loco(add, col = 0x2a5a42, cars = 3) {
  const c = rgb(col), k0 = rgb(0x1c1c20), b = rgb(0xc89a40), wheel = (x, R = 0.09) => { for (const s of [-1, 1]) { add('lacquer', new THREE.CylinderGeometry(R, R, 0.03, 22).rotateX(PI / 2).translate(x, R, s * 0.14), rgb(0xa02c20)); add('brass', new THREE.CylinderGeometry(R * 0.3, R * 0.3, 0.035, 12).rotateX(PI / 2).translate(x, R, s * 0.142), b); } };
  add('lacquer', new THREE.CylinderGeometry(0.125, 0.125, 0.5, 26).rotateZ(PI / 2).translate(0.12, 0.3, 0), c); for (const x of [-0.05, 0.12, 0.3]) add('brass', new THREE.CylinderGeometry(0.128, 0.128, 0.015, 26).rotateZ(PI / 2).translate(x, 0.3, 0), b); add('lacquer', new THREE.CylinderGeometry(0.1, 0.1, 0.03, 24).rotateZ(PI / 2).translate(0.385, 0.3, 0), k0);
  add('lacquer', lathe([[0.04, 0], [0.04, 0.12], [0.075, 0.2], [0.06, 0.21], [0, 0.18]], 0.28, 0.4, 0, 18), k0); add('brass', lathe([[0, 0], [0.05, 0], [0.05, 0.05], [0, 0.09]], 0.08, 0.41, 0, 16), b); add('lacquer', box(0.28, 0.3, 0.3, -0.26, 0.36, 0, 1, 0.012), c); add('lacquer', box(0.36, 0.03, 0.36, -0.26, 0.525, 0, 1, 0.012), rgb(0xa02c20)); for (const s of [-1, 1]) add('lit', box(0.13, 0.11, 0.004, -0.25, 0.41, s * 0.152), [2.2, 1.5, 0.7]); add('lit', new THREE.SphereGeometry(0.035, 12, 8).translate(0.4, 0.42, 0), [5, 4, 2.4]);
  add('lacquer', box(0.82, 0.06, 0.24, -0.02, 0.15, 0, 1, 0.01), k0); wheel(-0.28); wheel(-0.06); wheel(0.16); wheel(0.33, 0.06); for (const s of [-1, 1]) add('steel', rod(-0.28, 0.07, s * 0.165, 0.16, 0.07, s * 0.165, 0.011), rgb(0xc0c4c8));
  for (let i = 0; i < cars; i++) { const x = -0.85 - i * 0.74, q = [0xb03428, 0xd8a030, 0x2f5f98][i % 3]; add('lacquer', box(0.64, 0.26, 0.28, x, 0.29, 0, 1, 0.012), rgb(q)); add('lacquer', box(0.68, 0.035, 0.33, x, 0.435, 0, 1, 0.014), rgb(0x3a3230)); for (let k = 0; k < 4; k++) for (const s of [-1, 1]) add('lit', box(0.09, 0.1, 0.004, x - 0.22 + k * 0.147, 0.33, s * 0.142), [2.0, 1.4, 0.65]); wheel(x - 0.2, 0.06); wheel(x + 0.2, 0.06); add('steel', rod(x + 0.3, 0.15, 0, x + 0.46, 0.15, 0, 0.014), k0); }
}
export function rails(add, a, b, y, z, { sleepers = true, col = 0x7a5434 } = {}) { for (const s of [-1, 1]) add('steel', box(b - a, 0.022, 0.016, (a + b) / 2, y + 0.03, z + s * 0.14), rgb(0x9a9ea2)); if (sleepers) for (let x = a + 0.06; x < b; x += 0.16) add('wood', box(0.07, 0.02, 0.4, x, y + 0.01, z), rgb(col)); }

// --- Järnvägsbron: fackverk i trä tvärs över tåghallen, tåget på toppen --------------------
export function bridge(C, track, [x, z0]) {
  const F = frame(C, x, z0, PI / 2), R = track.roadHalf + 0.5, H = 2.05, add = (k, g, c) => F.add(k, g, c); // lokalt +x är världens -z
  for (const s of [-1, 1]) { F.solid(0.22, H / 2, 0.36, s * R, H / 2, 0, 0, 0.1); const [px, pz] = F.at(s * R, 0); claim(C, px, pz, 0.38, 0.26); } if (!C.B) return;
  const w = rgb(0x7a4e2c), w2 = rgb(0x8c5c36), X0 = z0 + 16.9, X1 = z0 + 8.1; // från vägg till vägg
  for (const q of [-0.27, 0.27]) { add('wood', box(X0 - X1, 0.1, 0.07, (X0 + X1) / 2, H + 0.05, q, 1, 0.008), w); add('wood', box(X0 - X1, 0.1, 0.07, (X0 + X1) / 2, H + 0.6, q, 1, 0.008), w); const n = 17, L = (X0 - X1) / n; for (let k = 0; k < n; k++) { const u = X1 + k * L; for (const d of [0, 1]) add('wood', rod(u, H + 0.09 + d * 0.47, q, u + L, H + 0.56 - d * 0.47, q, 0.017, 6), w2); add('wood', box(0.05, 0.5, 0.05, u, H + 0.32, q), w); } }
  add('wood', box(X0 - X1, 0.04, 0.66, (X0 + X1) / 2, H + 0.67, 0, 1, 0.006), w2); rails(add, X1, X0, H + 0.69, 0); const T = (k, g, c) => add(k, g.translate(-0.1, H + 0.72, 0), c); loco(T, 0x2a5a42, 3);
  for (const s of [-1, 1]) { for (const [u, v] of [[-0.15, -0.27], [0.15, -0.27], [-0.15, 0.27], [0.15, 0.27]]) add('wood', box(0.09, H, 0.09, s * R + u, H / 2, v, 1, 0.01), w); for (let k = 0; k < 4; k++) for (const v of [-0.27, 0.27]) { add('wood', rod(s * R - 0.15, 0.12 + k * 0.48, v, s * R + 0.15, 0.56 + k * 0.48, v, 0.016), w2); add('wood', rod(s * R + 0.15, 0.12 + k * 0.48, v, s * R - 0.15, 0.56 + k * 0.48, v, 0.016), w2); } add('wood', box(0.5, 0.1, 0.76, s * R, 0.05, 0, 1, 0.012), rgb(0x4a3220)); for (const v of [-0.27, 0.27]) add('wood', rod(s * (R - 0.12), H - 0.55, v, s * (R - 0.75), H, v, 0.03, 8), w); }
}

// --- Tågbordet: benen är slalomportar, landskapet ligger på skivan -------------------------
export function trainTable(C, track, T, legsAt) {
  const mx = (T.x0 + T.x1) / 2, mz = (T.z0 + T.z1) / 2, W = T.x1 - T.x0, D = T.z1 - T.z0, H = T.H, B = C.B, r = rng(9), add = (k, g, c) => B.add(k, g, c), w = rgb(0x6a4228);
  if (C.world) frame(C, mx, mz).solid(W / 2, 0.05, D / 2, 0, H, 0);
  for (const [x, z] of legsAt) { frame(C, x, z).solid(0.1, H / 2, 0.1, 0, H / 2, 0, 0, 0.1); claim(C, x, z, 0.12, 0.12); if (B) add('wood', lathe([[0, 0], [0.07, 0], [0.09, 0.08], [0.06, 0.14], [0.085, 0.4], [0.1, 0.62], [0.06, 0.8], [0.09, 0.9], [0.09, H], [0, H]], x, 0, z, 20), w); }
  if (!B) return;
  const nx = 6, nz = 6; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) add('wood', box(W / nx, 0.05, D / nz, T.x0 + (i + 0.5) * W / nx, H + 0.02, T.z0 + (j + 0.5) * D / nz, 1, 0.004), rgb(0x8a5c38));
  for (const s of [-1, 1]) { for (let i = 0; i < nx; i++) add('wood', box(W / nx, 0.26, 0.05, T.x0 + (i + 0.5) * W / nx, H - 0.02, mz + s * D / 2, 1, 0.008), w); for (let j = 0; j < nz; j++) add('wood', box(0.05, 0.26, D / nz, mx + s * W / 2, H - 0.02, T.z0 + (j + 0.5) * D / nz, 1, 0.008), w); }
  add('roadfelt', new THREE.PlaneGeometry(W - 0.1, D - 0.1, 9, 9).rotateX(-PI / 2).translate(mx, H + 0.05, mz), rgb(0x4f8a48));
  const L = (k, g, c) => add(k, g.translate(mx, H + 0.05, mz), c); rails(L, -3.2, 3.2, 0, 3.3); rails(L, -3.2, 3.2, 0, -3.3); loco((k, g, c) => L(k, g.translate(0.6, 0.03, 3.3), c), 0xa02c20, 3); loco((k, g, c) => L(k, g.rotateY(PI).translate(-1, 0.03, -3.3), c), 0x2f5f98, 2);
  for (const [x, z, R, h] of [[-2, -0.6, 1.3, 0.95], [-0.6, 0.6, 0.9, 0.55], [2.4, -0.4, 0.8, 0.4]]) L('roadfelt', new THREE.ConeGeometry(R, h, 18, 5).translate(x, h / 2, z), rgb(h > 0.9 ? 0x8a8a80 : 0x5c8a48));
  for (let k = 0; k < 34; k++) { const x = (r() - 0.5) * (W - 0.7), z = (r() - 0.5) * 5.4, h = 0.18 + r() * 0.2; L('wood', cyl(0.015, 0.015, 0.06, x, 0, z, 6), rgb(0x5a3a20)); for (let q = 0; q < 3; q++) L('fabric', new THREE.ConeGeometry(h * (0.42 - q * 0.1), h * 0.5, 9).translate(x, 0.06 + h * (0.25 + q * 0.3), z), shade(0x2f6a3a, 0.8 + r() * 0.5)); }
  for (let k = 0; k < 7; k++) { const x = 0.4 + (k % 4) * 0.7, z = k > 3 ? 1.9 : 1.1; L('lacquer', box(0.36, 0.26, 0.28, x, 0.13, z, 1, 0.008), rgb(pick(r, [0xe8dcc0, 0xc8846a, 0xe0c070, 0x9ab0c0]))); L('lacquer', new THREE.CylinderGeometry(0.02, 0.27, 0.2, 4).rotateY(PI / 4).scale(1, 1, 0.8).translate(x, 0.36, z), rgb(0x9a3a28)); for (const q of [-0.09, 0.09]) L('lit', box(0.06, 0.07, 0.004, x + q, 0.14, z + 0.142), [2.6, 1.8, 0.8]); }
}

// --- I taket: pappersflygplan, ballonger och ljusslingor --------------------------------------
export function paperPlane(add, x, y, z, a, s = 0.5, col = 0xf4f0e4) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([1, 0, 0, -0.7, 0.05, 0.5, -0.7, 0, 0.06, 1, 0, 0, -0.7, 0, -0.06, -0.7, 0.05, -0.5, 1, 0, 0, -0.7, 0, 0.06, -0.7, -0.24, 0, 1, 0, 0, -0.7, -0.24, 0, -0.7, 0, -0.06], 3)); g.computeVertexNormals(); add('papper', g.scale(s, s, s).rotateZ(0.18).rotateX(0.15).rotateY(a).translate(x, y, z), rgb(col)); }
export function balloon(add, x, y, z, R, cols) { const n = 12; for (let k = 0; k < n; k++) add('fabric', new THREE.SphereGeometry(R, 3, 16, k / n * PI * 2, PI * 2 / n, 0, PI * 0.8).scale(1, 1.18, 1).translate(x, y, z), rgb(cols[k % cols.length])); add('wood', cyl(R * 0.24, R * 0.2, R * 0.28, x, y - R * 1.75, z, 14), rgb(0xb08a50)); for (let k = 0; k < 6; k++) { const a = k * PI / 3; add('black', rod(x + Math.cos(a) * R * 0.56, y - R * 0.96, z + Math.sin(a) * R * 0.56, x + Math.cos(a) * R * 0.22, y - R * 1.48, z + Math.sin(a) * R * 0.22, 0.005, 4), rgb(0x4a3a28)); } }
export function lightString(add, a, b, sag = 0.35, n = 11) { const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * PI) * sag, a[2] + (b[2] - a[2]) * t]; curve(add, [0, 0.25, 0.5, 0.75, 1].map(at), 0.007, 22, 0x1e2a1e, 'black', 4); for (let k = 0; k < n; k++) { const [x, y, z] = at((k + 0.5) / n); add('black', cyl(0.012, 0.012, 0.03, x, y - 0.035, z, 7), rgb(0x1e2a1e)); add('lit', new THREE.SphereGeometry(0.026, 8, 6).scale(1, 1.3, 1).translate(x, y - 0.06, z), [[5, 3.4, 1.4], [5, 1.4, 0.8], [1.4, 3.6, 1.6], [1.4, 2.4, 5]][k % 4]); } }
