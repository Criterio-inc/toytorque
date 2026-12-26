import * as THREE from 'three';
import { rgb, box, pad, rod, lathe, cyl } from './roomKit.js';

// ---------------------------------------------------------------------------
// Rekvisita som flera rumsbanor delar. Varje funktion ger en sak för
// roadside.js: { w, d, h, draw(F, r) }, med framsidan mot +z och måtten i
// meter. Allt är verkliga mått: bilen är en halv meter lång bredvid dem.
// ---------------------------------------------------------------------------

export const PI = Math.PI;
export const pick = (r, l) => l[Math.floor(r() * l.length) % l.length];
export const shade = (hex, k) => rgb(hex).map((c) => c * k);
export const WOODS = { ek: 0xc09a64, teak: 0x8a5a34, mahogny: 0x5e2c1c, valnot: 0x4a3022, furu: 0xd2ac74, gra: 0x8d8272 };

// En rak låda utan fasade kanter, för sådant som finns i hundratal (böcker, burkar)
const flat = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

// --- Böcker ----------------------------------------------------------------------
export const BOOKS = [0x7a2a20, 0x27425f, 0x9a7428, 0x2f5237, 0x51304a, 0x9d927a, 0x2a2c30, 0x8c4a2a, 0x3f5a5c, 0x6b1f2a];
// En rad böcker från x0 till x1 på hyllan y, framkanten på z
export function bookRow(F, r, x0, x1, y, hMax, z, depth = 0.2) {
  let x = x0;
  while (x < x1 - 0.02) {
    if (r() < 0.06 && x1 - x > 0.3) { // några ligger ner
      let q = 0; const n = 2 + Math.floor(r() * 3); for (let k = 0; k < n; k++) { const t = 0.025 + r() * 0.02; F.add('lacquer', flat(0.22, t, depth, x + 0.115, y + q + t / 2, z - depth / 2), rgb(pick(r, BOOKS))); q += t; } x += 0.24; continue;
    }
    const w = Math.min(x1 - x, 0.022 + r() * 0.034), h = hMax * (0.68 + r() * 0.27), d = depth * (0.82 + r() * 0.16), c = pick(r, BOOKS), z1 = z - r() * 0.018;
    F.add('lacquer', flat(w - 0.0015, h, d, x + w / 2, y + h / 2, z1 - d / 2), rgb(c));
    if (r() < 0.55) for (const q of [0.16, 0.8]) F.add('brass', flat(w - 0.001, 0.006, 0.002, x + w / 2, y + h * q, z1), rgb(0xb08a40));
    x += w;
  }
}
// Staplar på golvet, slarvigt lagda
export const bookPile = (w = 0.62, d = 0.34, h = 0.5) => ({ w, d, h, draw(F, r) {
  const n = Math.round(w / 0.31);
  for (let k = 0; k < n; k++) {
    let y = 0; const H = h * (0.55 + r() * 0.45), cx = -w / 2 + (k + 0.5) * w / n;
    while (y < H) {
      const t = 0.022 + r() * 0.034, a = 0.24 + r() * 0.05, b = 0.18 + r() * 0.05, tx = cx + (r() - 0.5) * 0.02, tz = (r() - 0.5) * 0.05, rot = (r() - 0.5) * 0.3, c = pick(r, BOOKS);
      F.add('lacquer', box(a, t - 0.002, b, 0, 0, 0, 1, 0.003).rotateY(rot).translate(tx, y + t / 2, tz), rgb(c));
      F.add('paper', flat(a - 0.016, t - 0.012, b + 0.001, 0, 0, 0.004).rotateY(rot).translate(tx, y + t / 2, tz), rgb(0xd8ceb4)); y += t;
    }
  }
} });

// --- Möbler ----------------------------------------------------------------------
// Skåp, byråar och skänkar: stomme, luckor eller lådor med ramstycken, sockel eller ben
export const cabinet = ({ w = 1.1, d = 0.46, h = 0.85, col = WOODS.mahogny, key = 'wood', rows = 3, cols = 2, doors = 0, legs = 0.1, top = null, metal = 0xb08a4a, over = null }) => ({ w, d, h, draw(F, r) {
  const c = rgb(col), dark = shade(col, 0.72), y0 = legs, H = h - legs - 0.03, zf = d / 2;
  F.box(key, w - 0.04, H, d - 0.04, 0, y0 + H / 2, -0.01, dark);
  F.box(key, w, 0.03, d, 0, h - 0.015, 0, top ? rgb(top) : c);
  if (legs) for (const sx of [-1, 1]) for (const sz of [-1, 1]) F.add(key, lathe([[0, 0], [0.018, 0], [0.028, legs * 0.6], [0.034, legs + 0.01]], sx * (w / 2 - 0.06), 0, sz * (d / 2 - 0.06), 10), c);
  F.box(key, w - 0.02, 0.05, d - 0.02, 0, y0 + 0.02, 0, c);
  const n = Math.max(rows, 1), split = doors ? 0.7 : 0, dh = doors ? H * split : 0, rh = (H - dh - 0.06) / n, cw = (w - 0.06) / cols, dw = (w - 0.06) / Math.max(1, doors);
  const panel = (x, y, a, b) => { F.box(key, a - 0.012, b - 0.012, 0.018, x, y, zf - 0.02, c); F.box(key, a - 0.1, b - Math.min(0.1, b * 0.4), 0.01, x, y, zf - 0.008, shade(col, 1.12)); };
  for (let k = 0; k < doors; k++) { const x = -w / 2 + 0.03 + (k + 0.5) * dw; panel(x, y0 + 0.05 + dh / 2, dw, dh); F.add('brass', new THREE.SphereGeometry(0.013, 10, 8).translate(x + (k % 2 ? -1 : 1) * (dw / 2 - 0.035), y0 + dh * 0.6, zf + 0.008), rgb(metal)); }
  if (rows) for (let j = 0; j < n; j++) for (let i = 0; i < cols; i++) {
    const x = -w / 2 + 0.03 + (i + 0.5) * cw, y = y0 + 0.05 + dh + (j + 0.5) * rh; panel(x, y, cw, rh);
    for (const s of cw > 0.5 ? [-0.24, 0.24] : [0]) F.add('brass', new THREE.SphereGeometry(0.014, 10, 8).translate(x + s * cw, y, zf + 0.01), rgb(metal));
  }
  over?.(F, r, h);
} });

// Hylla med böcker, burkar eller porslin
export const shelf = ({ w = 1.4, d = 0.34, h = 2.2, rows = 6, col = WOODS.valnot, key = 'wood', fill = 'books', back = true, base = 0.1 }) => ({ w, d, h, draw(F, r) {
  const c = rgb(col), t = 0.028, H = (h - base - 0.06) / rows, z1 = d / 2;
  for (const s of [-1, 1]) F.box(key, t, h, d, s * (w / 2 - t / 2), h / 2, 0, c);
  if (w > 1.2) F.box(key, t, h - 0.04, d - 0.02, 0, h / 2, -0.005, c);
  if (back) F.box(key, w - 0.02, h, 0.012, 0, h / 2, -d / 2 + 0.006, shade(col, 0.55));
  F.box(key, w, base, d - 0.02, 0, base / 2, 0, shade(col, 0.85)); F.box(key, w + 0.05, 0.05, d + 0.03, 0, h - 0.025, 0, c);
  const bays = w > 1.2 ? [[-w / 2 + t, -t / 2], [t / 2, w / 2 - t]] : [[-w / 2 + t, w / 2 - t]];
  for (let k = 0; k < rows; k++) {
    const y = base + k * H; F.box(key, w - 0.03, 0.022, d - 0.015, 0, y + 0.011, 0, c);
    for (const [a, b] of bays) {
      const f = typeof fill === 'function' ? fill(r, k) : fill, y0 = y + 0.022, room = H - 0.03;
      if (f === 'books') bookRow(F, r, a + 0.004, a + (b - a) * (0.72 + r() * 0.28), y0, room, z1 - 0.03, Math.min(0.21, d - 0.05));
      else if (f === 'jars') for (let x = a + 0.06; x < b - 0.04; x += 0.1 + r() * 0.03) jar(F, r, x, y0, z1 - 0.09, room);
      else if (f === 'china') china(F, r, a, b, y0, z1 - 0.12, room);
      else if (f === 'boxes') for (let x = a + 0.02; x < b - 0.12;) { const W = Math.min(b - x, 0.18 + r() * 0.22), G = room * (0.5 + r() * 0.42); F.box('paint', W - 0.015, G, d * 0.8, x + W / 2, y0 + G / 2, 0, rgb(pick(r, [0xa8845a, 0x9c7a52, 0x5d6b6e, 0x8a3b2a, 0xb09468]))); F.box('paper', Math.min(0.09, W * 0.5), 0.05, 0.002, x + W / 2, y0 + G * 0.5, d * 0.4 + 0.001, rgb(0xe8e2d2)); x += W; }
    }
  }
} });
const jar = (F, r, x, y, z, room) => {
  const h = Math.min(room * 0.8, 0.13 + r() * 0.06), q = 0.034 + r() * 0.01;
  F.add('ceramic', cyl(q, q, h, x, y, z, 12), rgb(pick(r, [0x8a2f1f, 0xb77a22, 0x4f6b2c, 0x5b2a45, 0xc9b98f, 0x7a4a24]))); F.add('brass', cyl(q * 0.92, q * 0.92, 0.018, x, y + h, z, 12), rgb(0xb79a52)); F.box('paper', q * 1.3, h * 0.36, 0.002, x, y + h * 0.5, z + q, rgb(0xe9e1cb));
};
const china = (F, r, a, b, y, z, room) => {
  for (let x = a + 0.09; x < b - 0.06; x += 0.19) {
    const k = r(), c = rgb(pick(r, [0xe9e6dc, 0xdfe5ea, 0xe9e6dc, 0x41608a]));
    if (k < 0.45) { const R = Math.min(0.09, room * 0.42); F.add('ceramic', lathe([[0, 0], [R * 0.6, 0.004], [R, 0.016], [R * 0.98, 0.02], [R * 0.6, 0.009], [0, 0.007]], 0, 0, 0, 22).rotateX(PI / 2 - 0.2).translate(x, y + R, z - 0.05), c); }
    else if (k < 0.75) for (let q = 0; q < 3; q++) F.add('ceramic', lathe([[0, 0], [0.03, 0], [0.055, 0.03], [0.06, 0.04], [0.053, 0.035], [0, 0.008]], x, y + q * 0.026, z, 16), c);
    else F.add('ceramic', lathe([[0, 0], [0.04, 0], [0.065, 0.05], [0.05, 0.1], [0.02, 0.12], [0.026, 0.15]], x, y, z, 18), c);
  }
};

export const chair = (col = WOODS.valnot, seat = 0x7a2f28) => ({ w: 0.48, d: 0.5, h: 0.95, draw(F) {
  const c = rgb(col);
  for (const s of [-1, 1]) { F.add('wood', rod(s * 0.19, 0, 0.2, s * 0.18, 0.44, 0.18, 0.017, 8), c); F.add('wood', rod(s * 0.18, 0, -0.23, s * 0.18, 0.44, -0.18, 0.018, 8), c); F.add('wood', rod(s * 0.18, 0.44, -0.18, s * 0.17, 0.95, -0.23, 0.017, 8), c); F.add('wood', rod(s * 0.185, 0.2, 0.19, s * 0.18, 0.2, -0.2, 0.01, 6), c); }
  F.box('wood', 0.44, 0.04, 0.42, 0, 0.44, 0, c); F.add('fabric', pad(0.4, 0.06, 0.38, 0, 0.48, 0.01, 0.025), rgb(seat));
  for (const y of [0.62, 0.74, 0.9]) F.box('wood', 0.36, 0.05, 0.018, 0, y, -0.2 - (y - 0.5) * 0.055, c);
} });

// --- Kartonger, backar, tunnor och säckar ----------------------------------------
export function carton(F, w, h, d, x, y, z, rot = 0, col = 0xa67f50, open = false) {
  const at = (g) => g.rotateY(rot).translate(x, y, z), c = rgb(col);
  F.add('paint', at(box(w, h, d, 0, h / 2, 0, 1, 0.004)), c);
  F.add('paint', at(flat(0.055, 0.0016, d + 0.001, 0, h + 0.0005, 0)), rgb(0xc9ab74)); F.add('paint', at(flat(0.055, h * 0.24, 0.0016, 0, h * 0.88, d / 2 + 0.0008)), rgb(0xc9ab74));
  F.add('paper', at(flat(w * 0.26, h * 0.2, 0.001, -w * 0.24, h * 0.32, d / 2 + 0.0008)), rgb(0xe9e4d6)); F.add('paint', at(flat(w * 0.16, 0.012, 0.0015, -w * 0.24, h * 0.35, d / 2 + 0.001)), rgb(0x3a3530));
  if (open) for (const s of [-1, 1]) F.add('paint', at(flat(w, 0.004, d * 0.46, 0, 0, 0).rotateX(s * 0.9).translate(0, h + d * 0.17, s * d * 0.62)), shade(col, 1.1));
}
export const cartons = (w = 0.62, h = 0.95, d = 0.46) => ({ w, d, h, draw(F, r) { let y = 0; while (y < h - 0.2) { const q = 0.26 + r() * 0.18, a = w * (0.82 + r() * 0.16), H = Math.min(q, h - y); carton(F, a, H - 0.003, d * (0.84 + r() * 0.12), (r() - 0.5) * 0.04, y, (r() - 0.5) * 0.03, (r() - 0.5) * 0.12, pick(r, [0xa67f50, 0x98744a, 0xb18a5a]), false); y += H; } } });

// Träback av ribbor. fill(F, r, w, d, y) lägger innehållet
export function crate(F, r, w, h, d, x, y, z, { col = 0xb08a58, slats = 3, fill = null, key = 'wood' } = {}) {
  const c = () => shade(col, 0.82 + r() * 0.34), H = h / slats;
  for (let k = 0; k < slats; k++) { const yy = y + (k + 0.5) * H; for (const s of [-1, 1]) { F.box(key, w, H - 0.018, 0.012, x, yy, z + s * (d / 2 - 0.006), c()); F.box(key, 0.012, H - 0.018, d - 0.026, x + s * (w / 2 - 0.006), yy, z, c()); } }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) F.box(key, 0.03, h - 0.004, 0.03, x + sx * (w / 2 - 0.028), y + h / 2, z + sz * (d / 2 - 0.028), c());
  F.box(key, w - 0.02, 0.012, d - 0.02, x, y + 0.012, z, shade(col, 0.6));
  if (fill) { const G = { ...F, add: (k, g, q) => F.add(k, g.translate(x, 0, z), q) }; fill(G, r, w - 0.05, d - 0.05, y + h); }
}
// Ihopkört klot i högar: frukt, bollar, nystan. top = backens kant
export const heap = (cols, R = 0.045, key = 'ceramic', up = 1) => (F, r, w, d, top) => {
  const nx = Math.max(1, Math.floor(w / (R * 1.9))), nz = Math.max(1, Math.floor(d / (R * 1.9)));
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const u = (i + 0.5) / nx * 2 - 1, v = (j + 0.5) / nz * 2 - 1, q = R * (0.9 + r() * 0.2); F.add(key, new THREE.SphereGeometry(q, 8, 6).translate(u * w / 2 * 0.94 + (r() - 0.5) * R * 0.5, top - R * 0.5 + (1 - u * u) * (1 - v * v) * R * 1.8 * up + r() * R * 0.4, v * d / 2 * 0.94), shade(pick(r, cols), 0.8 + r() * 0.35)); }
};
export const barrel = ({ R = 0.29, h = 0.86, col = 0x8a6238, hoop = 0x4a4744, over = null } = {}) => ({ w: R * 2, d: R * 2, h, draw(F, r) {
  const bulge = (t) => R * (0.84 + 0.16 * Math.sin(PI * t)), n = 18;
  for (let k = 0; k < n; k++) { const g = new THREE.LatheGeometry(Array.from({ length: 7 }, (_, i) => new THREE.Vector2(bulge(i / 6), h * i / 6)), 1, k / n * PI * 2, PI * 2 / n - 0.012); F.add('wood', g, shade(col, 0.78 + r() * 0.4)); }
  F.add('wood', cyl(R * 0.82, R * 0.82, 0.02, 0, h - 0.045, 0, 20), shade(col, 0.8));
  for (const t of [0.05, 0.24, 0.76, 0.95]) F.add('steel', new THREE.CylinderGeometry(bulge(t + 0.02) + 0.004, bulge(t - 0.02) + 0.004, 0.038, 24, 1, true).translate(0, h * t, 0), rgb(hoop));
  over?.(F, r, h);
} });
export const sack = (w = 0.5, h = 0.62, col = 0xa88f63, content = null) => ({ w, d: 0.4, h, draw(F, r) {
  const g = new THREE.SphereGeometry(0.5, 20, 14), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.035 * Math.sin(a * 7 + y * 9); const q = Math.sign(p.getX(i)) * Math.abs(p.getX(i) * 2) ** 0.75 / 2, s = Math.sign(p.getZ(i)) * Math.abs(p.getZ(i) * 2) ** 0.75 / 2; p.setXYZ(i, q * w * k, Math.max(0, (Math.sign(y) * Math.abs(y * 2) ** 0.6 / 2 + 0.5)) * h * 0.86, s * 0.38 * k); }
  g.computeVertexNormals(); F.add('fabric', g, shade(col, 0.85 + r() * 0.3));
  if (content) { F.add('fabric', new THREE.TorusGeometry(w * 0.3, 0.035, 8, 20).rotateX(PI / 2).scale(1, 1, 0.72).translate(0, h * 0.86, 0), rgb(col)); content(F, r, w * 0.56, 0.26, h * 0.88); }
  else F.add('fabric', lathe([[0.04, 0], [0.03, 0.04], [0.09, 0.13], [0.075, 0.13], [0, 0.06]], 0, h * 0.84, 0, 12), rgb(col));
} });
export const basket = (R = 0.24, h = 0.42, col = 0xa67c4a, cloth = [0xd9cdb8, 0x8fa3b9, 0xc98a7a]) => ({ w: R * 2, d: R * 2, h, draw(F, r) {
  for (let y = 0.012; y < h; y += 0.024) F.add('wood', new THREE.TorusGeometry(R * (0.8 + 0.18 * y / h) + ((y / 0.024) % 2 > 1 ? 0.003 : -0.003), 0.0135, 5, 26).rotateX(PI / 2).translate(0, y, 0), shade(col, 0.8 + r() * 0.35));
  F.add('fabric', cyl(R * 0.9, R * 0.7, h * 0.7, 0, 0.02, 0, 18), shade(col, 0.5));
  if (cloth) for (let k = 0; k < 4; k++) F.add('fabric', new THREE.SphereGeometry(R * 0.5, 12, 8).scale(1, 0.45, 0.9).rotateY(r() * 3).translate((r() - 0.5) * R, h * 0.86 + k * 0.025, (r() - 0.5) * R), rgb(pick(r, cloth)));
} });
export const bucket = (col = 0x8d9499, key = 'steel', R = 0.15, h = 0.28) => ({ w: R * 2 + 0.02, d: R * 2 + 0.02, h, draw(F) { F.add(key, lathe([[0, 0.01], [R * 0.72, 0.01], [R, h], [R + 0.008, h], [R + 0.008, h - 0.012], [R * 0.74, 0], [0, 0]].reverse(), 0, 0, 0, 24), rgb(col)); F.add('steel', new THREE.TorusGeometry(R, 0.004, 6, 20, PI).rotateX(0.9).translate(0, h, 0), rgb(0x70757a)); } });
export const ropeCoil = (R = 0.24, layers = 4, col = 0xb39a6c, t = 0.022) => ({ w: (R + t) * 2, d: (R + t) * 2, h: layers * t * 1.8, draw(F, r) { for (let k = 0; k < layers; k++) for (let q = 0; q < 3; q++) F.add('fabric', new THREE.TorusGeometry(R - q * t * 1.8 + (r() - 0.5) * 0.01, t, 7, 26).rotateX(PI / 2).translate((r() - 0.5) * 0.012, t + k * t * 1.75, (r() - 0.5) * 0.012), shade(col, 0.8 + r() * 0.3)); } });
export const suitcase = (w = 0.62, h = 0.42, d = 0.2, col = 0x6b3f26) => ({ w, d, h: h + 0.05, draw(F) {
  F.box('rubber', w, h, d, 0, h / 2, 0, rgb(col), 1); for (const s of [-1, 1]) { F.box('rubber', 0.035, h + 0.006, d + 0.008, s * w * 0.28, h / 2, 0, shade(col, 0.55)); for (const e of [0, 1]) for (const q of [-1, 1]) F.box('brass', 0.06, 0.06, 0.05, s * (w / 2 - 0.026), e ? h - 0.026 : 0.026, q * (d / 2 - 0.021), rgb(0xa98645)); }
  F.box('steel', w + 0.004, 0.012, 0.01, 0, h * 0.72, d / 2, rgb(0x9a8a60)); F.add('rubber', new THREE.TorusGeometry(0.06, 0.012, 8, 14, PI).translate(0, h, 0), shade(col, 0.6));
} });
export const stool = (col = WOODS.furu, h = 0.45) => ({ w: 0.36, d: 0.36, h, draw(F) { F.add('wood', cyl(0.17, 0.165, 0.035, 0, h - 0.035, 0, 24), rgb(col)); for (let k = 0; k < 4; k++) { const a = PI / 4 + k * PI / 2; F.add('wood', rod(Math.cos(a) * 0.11, h - 0.03, Math.sin(a) * 0.11, Math.cos(a) * 0.165, 0, Math.sin(a) * 0.165, 0.016, 8), rgb(col)); } F.add('wood', new THREE.TorusGeometry(0.135, 0.009, 6, 20).rotateX(PI / 2).translate(0, h * 0.42, 0), rgb(col)); } });
export const vase = (col = 0x41608a, h = 0.55, R = 0.15) => ({ w: R * 2, d: R * 2, h, draw(F) { F.add('ceramic', lathe([[0, 0], [R * 0.6, 0], [R * 0.72, h * 0.08], [R, h * 0.45], [R * 0.86, h * 0.68], [R * 0.42, h * 0.86], [R * 0.4, h * 0.93], [R * 0.56, h], [R * 0.5, h], [R * 0.32, h * 0.92], [0, h * 0.9]], 0, 0, 0, 28), rgb(col)); } });
// En ram med en figur ovanpå en annan sak, till exempel lampan på byrån
export const tableLamp = (F, x, y, z, glow, col = 0xe9dcc0, foot = 0x7a5a30) => { F.add('brass', lathe([[0, 0], [0.07, 0], [0.065, 0.015], [0.018, 0.03], [0.026, 0.12], [0.012, 0.2], [0.01, 0.26]], x, y, z, 16), rgb(foot)); F.add('litcloth', lathe([[0.15, 0], [0.085, 0.17], [0.083, 0.17], [0.147, 0]], x, y + 0.24, z, 24), rgb(col)); F.add('lit', new THREE.SphereGeometry(0.03, 10, 8).translate(x, y + 0.31, z), glow); };
