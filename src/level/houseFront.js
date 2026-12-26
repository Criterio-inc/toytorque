import * as THREE from 'three';
import { box, cyl, rgb, rod } from './roomKit.js';
import { PI, pick, shade } from './propKit.js';

// ---------------------------------------------------------------------------
// Husfasader i en gammal stadskärna: puts i egna färger, stensockel, gesims,
// fönster (några lyser), portar och skyltfönster. En fasad är en sak för
// hangWalls: { w, y, h, draw(F, r) } med väggytan i z = 0.
// ---------------------------------------------------------------------------

const LIT = [[1.9, 1.15, 0.45], [2.2, 1.45, 0.65], [1.5, 0.85, 0.35]];

export function sash(F, r, x, y, w, h, { lit = r() < 0.42, frame = 0xd8cfba, box: flowers = r() < 0.3, shut = null } = {}) {
  const c = rgb(frame);
  F.add(lit ? 'lit' : 'pane', box(w, h, 0.012, x, y + h / 2, 0.075), lit ? pick(r, LIT) : rgb(0x1a2634));
  for (const s of [-1, 1]) F.box('lacquer', 0.07, h + 0.12, 0.07, x + s * (w / 2 + 0.02), y + h / 2, 0.09, c); for (const q of [0, 1]) F.box('lacquer', w + 0.18, 0.08, 0.09, x, y + q * h, 0.095, c);
  F.box('lacquer', 0.04, h, 0.03, x, y + h / 2, 0.092, c); for (const q of [0.36, 0.68]) F.box('lacquer', w, 0.03, 0.03, x, y + h * q, 0.092, c); F.box('slab', w + 0.3, 0.07, 0.2, x, y - 0.06, 0.12, rgb(0x9a948a));
  if (lit) for (const s of [-1, 1]) F.box('fabric', w * 0.2, h * 0.96, 0.012, x + s * w * 0.39, y + h / 2, 0.082, rgb(0xb8703a)); // gardiner som silhuett
  if (shut) for (const s of [-1, 1]) { F.box('wood', w * 0.46, h + 0.06, 0.035, x + s * (w * 0.76 + 0.04), y + h / 2, 0.085, rgb(shut)); for (const q of [0.25, 0.75]) F.box('wood', w * 0.36, h * 0.38, 0.02, x + s * (w * 0.76 + 0.04), y + h * q, 0.105, shade(shut, 0.75)); }
  if (flowers) { F.box('wood', w, 0.16, 0.18, x, y + 0.03, 0.22, rgb(0x5a3a22)); for (let k = 0; k < 16; k++) { const a = x + (r() - 0.5) * w * 0.9, z = 0.22 + (r() - 0.5) * 0.14, q = y + 0.13 + r() * 0.12; F.add('plant', new THREE.IcosahedronGeometry(0.055, 0).translate(a, q, z), shade(0x4a7a34, 0.7 + r() * 0.6)); if (k % 2) F.add('ceramic', new THREE.IcosahedronGeometry(0.026, 0).translate(a, q + 0.05, z + 0.03), rgb(pick(r, [0xc8283a, 0xd8486a, 0xe8d8d8]))); } }
}
export function door(F, r, x, w, h, col, { glow = true } = {}) {
  const st = rgb(0x8f8a80), c = rgb(col);
  for (const s of [-1, 1]) F.box('slab', 0.22, h + 0.1, 0.16, x + s * (w / 2 + 0.11), h / 2, 0.1, st); F.box('slab', w + 0.62, 0.26, 0.22, x, h + 0.2, 0.12, st); F.box('slab', w + 0.5, 0.1, 0.26, x, 0.05, 0.13, st);
  F.box('wood', w, h, 0.05, x, h / 2 + 0.06, 0.07, c); for (const s of [-1, 1]) for (const [q, t] of [[0.2, 0.3], [0.56, 0.32]]) F.box('wood', w * 0.36, h * t, 0.03, x + s * w * 0.23, h * q + 0.06, 0.105, shade(col, 1.3)); F.box('wood', 0.04, h, 0.02, x, h / 2, 0.1, shade(col, 0.6));
  if (glow) F.add('lit', box(w * 0.86, h * 0.13, 0.012, x, h * 0.87, 0.1), LIT[0]); F.add('brass', new THREE.SphereGeometry(0.035, 10, 8).translate(x + 0.08, h * 0.45, 0.13), rgb(0xc09a4a));
}
// Skyltfönster som burspråk med varor och varmt ljus. goods(F, r, x, y, z) ställer ut en vara
export function shop(F, r, x, w, col, plane, goods) {
  const c = rgb(col), d = 0.34, y0 = 0.62, h = 1.5; F.box('wood', w, y0, d, x, y0 / 2, d / 2, c); for (let k = 0; k < Math.round(w / 0.6); k++) F.box('wood', 0.46, 0.4, 0.02, x - w / 2 + (k + 0.5) * w / Math.round(w / 0.6), 0.32, d + 0.008, shade(col, 1.35));
  F.add('litcloth', box(w - 0.08, h, 0.01, x, y0 + h / 2, 0.03), rgb(0xd89a58)); F.box('wood', w - 0.06, 0.03, d - 0.04, x, y0 + 0.015, d / 2, rgb(0x9a6a40)); F.box('wood', w - 0.06, 0.025, d * 0.5, x, y0 + 0.78, d * 0.3, rgb(0x9a6a40));
  for (let k = 0; k <= Math.round(w / 0.8); k++) F.box('wood', 0.055, h, 0.055, x - w / 2 + 0.03 + k * (w - 0.06) / Math.round(w / 0.8), y0 + h / 2, d - 0.03, c); F.box('wood', w, 0.045, 0.05, x, y0 + h * 0.74, d - 0.03, c);
  F.box('wood', w + 0.12, 0.46, d + 0.08, x, y0 + h + 0.23, d / 2, c); F.box('wood', w + 0.24, 0.07, d + 0.2, x, y0 + h + 0.49, d / 2, shade(col, 1.3));
  F.add('lit', box(w - 0.3, 0.02, 0.05, x, y0 + h - 0.02, d - 0.1), [3.4, 2.2, 1.0]);
  const n = Math.round(w / 0.27); for (const [y, z] of [[y0 + 0.03, 0.2], [y0 + 0.795, 0.12]]) for (let k = 0; k < n; k++) goods(F, r, x - w / 2 + 0.16 + k * (w - 0.32) / (n - 1), y, z);
  if (plane) F.add('skylt', plane(w * 0.8, 0.38).translate(x, y0 + h + 0.23, d + 0.045), [1, 1, 1]);
}

// En hel husfasad. low: vad som finns i bottenvåningen, (F, r, w) => void
export const front = (w, H, col, low, { sock = 0x8a857c, win = 0xd8cfba, shut = null, max } = {}) => ({ w, h: H, y: 0, max, draw(F, r) {
  F.add('render', box(w, H, 0.06, 0, H / 2, 0.02), rgb(col)); F.box('slab', w + 0.02, 0.42, 0.08, 0, 0.21, 0.04, rgb(sock));
  for (const [y, d] of [[2.92, 0.16], [H - 0.1, 0.34], [H - 0.24, 0.22]]) F.box('render', w + 0.02, 0.12, d, 0, y, d / 2, shade(col, 1.25)); // gesimser
  for (const s of [-1, 1]) for (let y = 0.6; y < H - 0.5; y += 0.42) F.box('render', (Math.round(y / 0.42) % 2 ? 0.34 : 0.22), 0.36, 0.05, s * (w / 2 - 0.14), y + 0.18, 0.045, shade(col, 1.18)); // hörnkedjor
  if (r() < 0.6) F.add('black', rod(w / 2 - 0.02, 0.1, 0.12, w / 2 - 0.02, H - 0.2, 0.12, 0.045, 8), rgb(0x3a4440)); // stuprör
  low(F, r, w); const n = Math.max(1, Math.round(w / 1.55)); for (const y of [3.35, 5.3]) if (y + 1.4 < H) for (let k = 0; k < n; k++) sash(F, r, -w / 2 + (k + 0.5) * w / n, y, 0.82, 1.3, { frame: win, shut });
} });

// Lyktan på väggen. Ljuset räknas in av rummets lampa på samma plats
export function lantern(F, light) {
  const b = rgb(0x17191a); F.add('black', rod(0, 0.4, 0, 0, 0.4, 0.62, 0.018, 8), b); F.add('black', rod(0, 0.05, 0, 0, 0.4, 0.42, 0.012, 7), b); F.add('black', new THREE.TorusGeometry(0.1, 0.01, 6, 16).rotateY(PI / 2).translate(0, 0.3, 0.16), b);
  F.add('black', new THREE.ConeGeometry(0.17, 0.13, 4).rotateY(PI / 4).translate(0, 0.33, 0.62), b); F.add('lit', new THREE.CylinderGeometry(0.105, 0.075, 0.27, 4).rotateY(PI / 4).translate(0, 0.13, 0.62), light); F.add('black', cyl(0.07, 0.09, 0.035, 0, -0.03, 0.62, 4).rotateY(0), b);
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) F.add('black', rod(sx * 0.056, 0, 0.62 + sz * 0.056, sx * 0.08, 0.27, 0.62 + sz * 0.08, 0.009, 5), b);
}
