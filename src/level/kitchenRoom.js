import * as THREE from 'three';
import { box, rgb, rod, frame } from './kitchenParts.js';

// ===========================================================================
// Fönster med karm, bänk, spröjs och gardiner, och glöden från en lampa.
// Delas av rumsbanorna.
// ===========================================================================

const WHITE = 0xe9e4d8, PANEL = 0xd9d4c4, WALL = 0xb9bfa9, CEIL = 0xf0ebdf;
const THICK = 0.3; // väggens tjocklek
// Lampornas styrka: tända men svaga på dagen
export const glow = (C, k = 1) => (C.night ? [3.4 * k, 2.5 * k, 1.35 * k] : [1.35 * k, 1.2 * k, 0.95 * k]);

// Ett gardinpar med veck som fördjupas nedåt. at = avstånd från mitten, top = stångens höjd
function curtains(F, at, top) {
  for (const s of [-1, 1]) {
    const g = new THREE.PlaneGeometry(0.46, top - 0.02, 44, 4), p = g.attributes.position, shade = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), t = 0.5 - p.getY(i) / top;
      const fold = Math.sin(x * 62 + Math.sin(x * 9 + s) * 1.6);
      p.setZ(i, fold * (0.022 + t * 0.026) + Math.sin(x * 23 + t * 2) * 0.012 * t);
      p.setX(i, x * (0.94 + t * 0.12));
      const k = 0.5 + 0.5 * Math.pow(fold * 0.5 + 0.5, 0.8); shade.push(k, k * 0.98, k * 0.95); // djupt i vecken når ljuset inte in
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3));
    g.computeVertexNormals();
    const col = rgb(0xd6c9ab);
    F.add('fabric', g.clone().translate(s * at, top / 2, 0.15), col);
    const back = g.toNonIndexed();
    for (const q of [back.attributes.position.array, back.attributes.color.array]) for (let i = 0; i < q.length; i += 9) for (let k = 0; k < 3; k++) [q[i + 3 + k], q[i + 6 + k]] = [q[i + 6 + k], q[i + 3 + k]];
    back.computeVertexNormals();
    F.add('fabric', back.translate(s * at, top / 2, 0.148), col);
  }
}

// Fönster i ett hål i väggen: bågen sitter ytterst, nischen är väggens djup.
// (x, z) på väggen, framsidan inåt rummet (+z i ramen).
export function addWindow(C, { x, z, rotY = 0, w = 1.4, h = 1.2, sill = 1.0, curtains: cloth = false, mullions = 1 }) {
  if (!C.B) return;
  const F = frame(C, x, z, rotY), white = rgb(WHITE), cy = sill + h / 2, t = 0.09, zf = -THICK + 0.07;
  // Nischen
  for (const s of [-1, 1]) F.box('paint', 0.02, h, THICK, s * (w / 2 - 0.01), cy, -THICK / 2, white);
  F.box('paint', w, 0.02, THICK, 0, sill + h - 0.01, -THICK / 2, white);
  F.box('lacquer', w + 0.2, 0.032, THICK + 0.13, 0, sill - 0.004, -THICK / 2 + 0.075, white); // fönsterbänk
  // Foder inåt rummet
  for (const s of [-1, 1]) F.box('paint', t, h + t, 0.024, s * (w / 2 + t / 2), cy + t / 2, 0.012, white);
  F.box('paint', w + t * 2 + 0.05, t + 0.02, 0.032, 0, sill + h + t / 2, 0.016, white);
  // Bågar med spröjs
  const n = mullions + 1, bw = w / n;
  for (let i = 0; i < n; i++) {
    const bx = -w / 2 + (i + 0.5) * bw;
    for (const s of [-1, 1]) {
      F.box('lacquer', 0.055, h, 0.055, bx + s * (bw / 2 - 0.0275), cy, zf, white);
      F.box('lacquer', bw - 0.1, 0.055, 0.055, bx, cy + s * (h / 2 - 0.0275), zf, white);
    }
    F.box('lacquer', bw - 0.1, 0.026, 0.035, bx, sill + h * 0.64, zf, white);
  }
  F.add('glass', new THREE.PlaneGeometry(w, h).translate(0, cy, zf), [1, 1, 1]);
  if (cloth) {
    curtains(F, w / 2 + 0.3, sill + h + 0.3);
    F.add('brass', rod(-w / 2 - 0.6, sill + h + 0.3, 0.15, w / 2 + 0.6, sill + h + 0.3, 0.15, 0.012, 10), rgb(0xb8925a));
    for (const s of [-1, 1]) F.add('brass', new THREE.SphereGeometry(0.024, 12, 8).translate(s * (w / 2 + 0.61), sill + h + 0.3, 0.15), rgb(0xb8925a));
  }
}
