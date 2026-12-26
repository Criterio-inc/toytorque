import * as THREE from 'three';
import { softBox } from './artKit.js';
import { rgb } from './roomKit.js';
import { printPlane } from './lagretAtlas.js';

// ---------------------------------------------------------------------------
// Godset i Lagret: kartonger med tryck och tejp, pallar och de laster som står
// på dem. T är en möbelram eller bunt med add(material, geometri, färg).
// ---------------------------------------------------------------------------

const KRAFT = [0xb58c5c, 0xa87e50, 0xbf976a, 0xad8658], TOYS = [0x2b5c8c, 0xb63c2c, 0xd39a2e, 0x467a4e, 0x6b4a86], CRATE = [0x2e5f96, 0x3d7d55, 0x9a9c9c, 0xb5452f];
const pick = (a, r) => a[Math.floor(r() * a.length) % a.length];

const FACE = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]];
// Tryck på en lådas sida. u, v: läge på sidan från mitten
function onFace(T, key, w, [x, y, z], [bw, , bd], face, u, v, col, h) {
  const [nx, , nz] = FACE[face], off = (face % 2 ? bw : bd) / 2 + 0.0018, g = printPlane(key, w, h).translate(u, v, off).rotateY(face * Math.PI / 2).translate(x, y, z);
  T.add('print', g, col); return nx + nz;
}

// En kartong med tejp, etikett och tryck på de sidor som syns
export function carton(T, r, w, h, d, x, y, z, { white = false, faces = [0], tape = true, plain = false, rot = 0 } = {}) {
  const c = rgb(white ? 0xddd8cb : pick(KRAFT, r)).map((v) => v * (0.88 + r() * 0.22)), P = [x, y, z], B = [w, h, d], g = softBox(w - 0.004, h - 0.003, d - 0.004, 0, 0, 0, 1, 0.005);
  if (rot) g.rotateY(rot);
  T.add('carton', g.translate(x, y, z), c, 0.62);
  if (plain) return;
  if (tape) T.add('print', printPlane('tape', w - 0.01, 0.055).rotateX(-Math.PI / 2).translate(x, y + h / 2 + 0.0005, z));
  const band = rgb(pick(TOYS, r)), kind = r();
  for (const f of faces) {
    const L = f % 2 ? d : w, s = Math.min(1, L / 0.42, h / 0.24);
    if (tape && f % 2) onFace(T, 'tape', 0.055, P, B, f, 0, h / 2 - 0.045, undefined, 0.085);
    if (h < 0.16) { // platt paket: en rad med tryck längs kanten
      onFace(T, pick(['label0', 'label1', 'label2'], r), Math.min(0.11, h * 1.2), P, B, f, L * 0.34, 0);
      if (kind < 0.6) onFace(T, 'toys', Math.min(0.24, h * 2.2), P, B, f, -L * 0.3, 0); else for (let k = 0; k < 3; k++) onFace(T, ['up', 'glass', 'umbrella'][k], h * 0.55, P, B, f, -L * 0.4 + k * h * 0.7, 0);
      continue;
    }
    onFace(T, pick(['label0', 'label1', 'label2'], r), 0.15 * s, P, B, f, L / 2 - 0.1 * s - 0.02, -h / 2 + 0.075 * s + 0.02);
    if (white) {
      onFace(T, 'white', L - 0.02, P, B, f, 0, h / 2 - 0.045 * s, band, 0.06 * s);
      onFace(T, 'car', 0.24 * s, P, B, f, -L / 2 + 0.15 * s, 0.01); onFace(T, 'kit', 0.17 * s, P, B, f, L / 2 - 0.115 * s, h / 2 - 0.135 * s);
    } else {
      for (let k = 0; k < 3; k++) onFace(T, ['up', 'glass', 'umbrella', 'recycle'][(k + (kind < 0.3 ? 1 : 0)) % 4], 0.062 * s, P, B, f, -L / 2 + (0.055 + k * 0.074) * s, h / 2 - 0.055 * s);
      if (kind < 0.45) onFace(T, 'fragile', 0.2 * s, P, B, f, -L / 2 + 0.13 * s, -h / 2 + 0.1 * s); else if (kind < 0.85) onFace(T, 'toys', 0.22 * s, P, B, f, -L / 2 + 0.135 * s, -h / 2 + 0.07 * s);
    }
  }
}

// Pall: brädor, klossar och mellanlägg. Brädorna löper längs det långa hållet.
export function pallet(T, W, D, r, near = true, y0 = 0) {
  const turn = D > W, L = Math.max(W, D), S = Math.min(W, D), tone = 0.8 + r() * 0.25, b = (w, h, d, x, y, z) => {
    const g = near ? softBox(w, h, d, 0, 0, 0, 1, 0.003) : softBox(w, h, d, 0, 0, 0, 1, 0.001); g.translate(x, y + y0, z); if (turn) g.rotateY(Math.PI / 2);
    const k = tone * (0.86 + r() * 0.26); T.add('wood', g, rgb(0xb79a72).map((v) => v * k), 0.8);
  };
  for (const s of [-1, 0, 1]) b(L, 0.022, 0.1, 0, 0.011, s * (S / 2 - 0.05));
  if (near) {
    for (const s of [-1, 0, 1]) { for (const e of [-1, 0, 1]) b(0.14, 0.078, 0.1, s * (L / 2 - 0.07), 0.061, e * (S / 2 - 0.05)); b(0.14, 0.022, S, s * (L / 2 - 0.07), 0.111, 0); }
    const n = S > 0.9 ? 7 : 5; for (let k = 0; k < n; k++) b(L, 0.022, k % 2 ? 0.1 : 0.13, 0, 0.133, -S / 2 + 0.065 + (k * (S - 0.13)) / (n - 1));
  } else { for (const s of [-1, 0, 1]) b(0.14, 0.1, S, s * (L / 2 - 0.07), 0.072, 0); b(L, 0.022, S, 0, 0.133, 0); }
}

// ===========================================================================
// Lasterna i ställen. Framsidan mot +z, bredd W, djup D, högst 1,2 m.
// ===========================================================================

const PH = 0.144;
const film = (T, W, H, D) => { const g = softBox(W, H, D, 0, 0, 0, 1, 0.02); T.add('film', g.translate(0, PH + H / 2 - 0.03, 0)); };
const KINDS = {
  grid(T, r, W, D, near, white = false) {
    const nx = W > 1 ? (r() < 0.5 ? 2 : 3) : r() < 0.6 ? 2 : 1, h = [0.24, 0.3, 0.38][Math.floor(r() * 3)], ny = Math.max(1, Math.floor((0.55 + r() * 0.45) * 1.02 / h)), w = W / nx, wrap = r() < 0.4;
    for (let l = 0; l < ny; l++) for (let i = 0; i < nx; i++) {
      const gone = !wrap && l === ny - 1 && l > 0 && r() < 0.3; // någon har redan plockat
      if (!gone) carton(T, r, w, h, D * 0.5, -W / 2 + (i + 0.5) * w, PH + (l + 0.5) * h, D / 4 + (r() - 0.5) * 0.02, { white, tape: near, faces: [0], plain: !near && r() < 0.3 });
      carton(T, r, w, h, D * 0.5, -W / 2 + (i + 0.5) * w, PH + (l + 0.5) * h, -D / 4, { white, plain: true });
    }
    if (wrap) film(T, W + 0.012, ny * h + 0.03, D + 0.012);
  },
  toys(T, r, W, D, near) { KINDS.grid(T, r, W, D, near, true); },
  flat(T, r, W, D, near) {
    let y = PH; const top = 0.6 + r() * 0.6, h = 0.075 + r() * 0.05;
    while (y + h < top) { carton(T, r, W - 0.02, h, D - 0.04, (r() - 0.5) * 0.03, y + h / 2, (r() - 0.5) * 0.04, { tape: false, plain: !near && r() < 0.5 }); y += h; }
    for (const s of [-1, 1]) T.add('plastic', softBox(0.016, y - PH + 0.008, D - 0.02, s * W * 0.3, (y + PH) / 2, 0, 1, 0.001), rgb(0x1d1e20)); // packband
  },
  tall(T, r, W, D, near) { const n = W > 1 ? 2 : 1, h = 0.85 + r() * 0.2; for (let i = 0; i < n; i++) carton(T, r, W / n, h, D - 0.04, -W / 2 + ((i + 0.5) * W) / n, PH + h / 2, 0, { tape: near }); },
  crates(T, r, W, D, near) {
    const nx = Math.max(1, Math.round(W / 0.4)), w = W / nx, h = 0.23, ny = 2 + Math.floor(r() * 3);
    for (let i = 0; i < nx; i++) { const c = rgb(pick(CRATE, r)), m = Math.max(1, ny - (r() < 0.3 ? 1 : 0)); for (let l = 0; l < m; l++) for (const s of [1, -1]) {
      if (s < 0 && !near) continue;
      const y = PH + l * h, z = s * D / 4; T.add('plastic', softBox(w - 0.03, h - 0.012, D / 2 - 0.03, -W / 2 + (i + 0.5) * w, y + h / 2, z, 1, 0.012), c, 0.5);
      for (const e of near ? [0.045, h - 0.022] : [h - 0.022]) T.add('plastic', softBox(w - 0.008, 0.026, D / 2 - 0.008, -W / 2 + (i + 0.5) * w, y + e, z, 1, 0.005), c);
      if (s > 0) onFace(T, 'label1', 0.1, [-W / 2 + (i + 0.5) * w, y + h / 2, z], [w, h, D / 2 - 0.03], 0, 0.04, 0.005);
    } }
  },
  rolls(T, r, W, D, near) {
    const nx = W > 1 ? 3 : 2, R = W / nx / 2 - 0.008, h = 0.8 + r() * 0.25, c = rgb(pick([0xd9dcdc, 0x9fb7c4, 0xc7b8a0, 0x8b8f92], r));
    for (let i = 0; i < nx; i++) for (let j = 0; j < 2; j++) { const x = -W / 2 + ((i + 0.5) * W) / nx, z = D / 2 - R - 0.02 - j * R * 2.1, H = h * (0.92 + r() * 0.1); T.add('plastic', new THREE.CylinderGeometry(R, R, H, near ? 18 : 10).translate(x, PH + H / 2, z), c, 0.7); T.add('plastic', new THREE.CylinderGeometry(R * 0.25, R * 0.25, 0.004, 10).translate(x, PH + H + 0.002, z), rgb(0x3a2c1f)); }
  },
};
export const MIX = ['grid', 'toys', 'flat', 'grid', 'crates', 'tall', 'grid', 'toys', 'flat', 'rolls'];
// En pall med last. y är pallens underkant, bredd W och djup D
export function load(T, r, W, D, { y = 0, kind = pick(MIX, r), near = true } = {}) { const Q = { add: (k, g, c = [1, 1, 1]) => T.add(k, g.translate(0, y, 0), c) }; pallet(Q, W, D, r, near); KINDS[kind](Q, r, W - 0.03, D - 0.02, near); }
