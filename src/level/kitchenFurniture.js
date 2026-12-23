import * as THREE from 'three';
import { rng, atlasPlane } from './artKit.js';
import { cellUV } from './kitchenAtlas.js';
import { box, pad, rgb, place, rod, lathe, frame, cyl } from './kitchenParts.js';
import { glow } from './kitchenRoom.js';

// ===========================================================================
// Köksinredning
// ===========================================================================

export const SAGE = 0x86a08d, CREAM = 0xf3efe6, OAK = 0xf0d6ae, NAVY = 0x2f4660, BRASSC = 0xc49a5a, STEELC = 0xc9ccd0;

// Ramlucka: fyra ramstycken runt en insänkt spegel. Låga lådor är släta.
function front(F, w, h, x, y, z, col) {
  if (h < 0.22 || w < 0.2) { F.box('lacquer', w, h, 0.02, x, y, z, col); return; }
  const r = 0.062;
  F.box('lacquer', w - r, h - r, 0.008, x, y, z - 0.004, col.map((c) => c * 0.96));
  for (const s of [-1, 1]) {
    F.box('lacquer', r, h, 0.02, x + s * (w - r) / 2, y, z, col);
    F.box('lacquer', w - r * 2, r, 0.02, x, y + s * (h - r) / 2, z, col);
  }
}
// Rund knopp och skålhandtag i mässing
const knob = (F, x, y, z) => { F.add('brass', cyl(0.006, 0.006, 0.02, 0, 0, 0, 8).rotateX(Math.PI / 2).translate(x, y, z), rgb(BRASSC)); F.add('brass', new THREE.SphereGeometry(0.015, 12, 8).scale(1, 1, 0.7).translate(x, y, z + 0.024), rgb(BRASSC)); };
const pull = (F, x, y, z) => F.add('brass', new THREE.SphereGeometry(0.045, 14, 6, 0, Math.PI, 0, Math.PI / 2).scale(1.15, 0.62, 0.6).translate(x, y, z), rgb(BRASSC));

// Bänkskåp längs en vägg. (x, z) = mitten av bakkanten mot väggen.
// segs: [{ w, kind: 'doors'|'drawers'|'sink'|'dish'|'stove'|'corner' }]
export function addCounterRun(C, { x, z, rotY = 0, segs, uppers = true, splash = true, skipUpper = [] }) {
  const len = segs.reduce((a, s) => a + s.w, 0);
  const F = frame(C, x, z, rotY);
  const D = 0.6, H = 0.9;
  F.solid(len / 2, H / 2, D / 2 + 0.01, 0, H / 2, D / 2 + 0.01, 0, 0.5);
  if (uppers) F.solid(len / 2, 0.35, 0.175, 0, 1.8, 0.175);
  if (!C.B) return;
  const face = rgb(SAGE), oak = rgb(OAK), kick = rgb(0x5d6f62);
  F.box('paint', len, 0.1, 0.5, 0, 0.05, 0.25, kick); // sockel, indragen
  F.box('lacquer', len, 0.77, 0.56, 0, 0.1 + 0.385, 0.28, rgb(0x8f897b)); // stomme, mörk i springorna
  for (let k = 0, n = Math.ceil(len / 2.6); k < n; k++) F.box('block', len / n - 0.001, 0.038, D + 0.03, -len / 2 + (k + 0.5) * len / n, H - 0.019, (D + 0.03) / 2, oak, 1.2); // stavlimmad bänkskiva i längder
  if (splash) F.add('tile', box(len, 0.55, 0.01, 0, H + 0.275, 0.005, 0.6), [1, 1, 1]);
  let lx = -len / 2;
  for (const s of segs) {
    const cx = lx + s.w / 2;
    const fz = 0.57;
    if (s.kind === 'drawers') {
      const hs = [0.18, 0.27, 0.27];
      let y = 0.11;
      for (const h of hs) {
        front(F, s.w - 0.006, h - 0.006, cx, y + h / 2, fz, face);
        pull(F, cx, y + h * 0.56, fz + 0.01);
        y += h;
      }
    } else if (s.kind === 'dish') {
      F.box('steel', s.w - 0.006, 0.72, 0.02, cx, 0.11 + 0.36, fz, rgb(STEELC));
      F.box('steel', s.w - 0.1, 0.02, 0.03, cx, 0.76, fz + 0.02, rgb(0xa9adb2));
      F.box('lit', 0.012, 0.012, 0.004, cx + s.w * 0.36, 0.8, fz + 0.012, [0.3, 1.4, 0.4]);
    } else if (s.kind === 'stove') {
      F.add('decal', atlasPlane(s.w - 0.02, 0.56, cellUV('oven')).translate(cx, 0.12 + 0.3, fz + 0.012), [1, 1, 1]);
      F.box('black', s.w - 0.006, 0.6, 0.02, cx, 0.12 + 0.3, fz - 0.002, rgb(0x141518));
      F.box('steel', s.w - 0.006, 0.14, 0.02, cx, 0.8, fz, rgb(STEELC)); // panel
      F.box('steel', s.w * 0.7, 0.018, 0.035, cx, 0.66, fz + 0.03, rgb(0xd5d8dc));
      for (let k = 0; k < 4; k++) F.add('black', cyl(0.018, 0.018, 0.025, 0, 0, 0, 12).rotateX(Math.PI / 2).translate(cx - 0.21 + k * 0.08 + (k > 1 ? 0.18 : 0), 0.8, fz + 0.02), rgb(0x222222));
      F.add('lit', atlasPlane(0.12, 0.045, cellUV('clock')).translate(cx + 0.03, 0.8, fz + 0.012), [1.3, 1.3, 1.3]);
      F.add('decal', atlasPlane(s.w - 0.04, 0.5, cellUV('cooktop')).rotateX(-Math.PI / 2).translate(cx, H + 0.002, 0.31), [1, 1, 1]);
    } else if (s.kind !== 'corner') {
      // Luckor (en eller två)
      const n = s.w > 0.65 ? 2 : 1;
      for (let k = 0; k < n; k++) {
        const dw = s.w / n, dx = lx + dw * (k + 0.5);
        front(F, dw - 0.006, 0.72, dx, 0.11 + 0.36, fz, face);
        const hx = n === 2 ? (k === 0 ? dw / 2 - 0.05 : -dw / 2 + 0.05) : dw / 2 - 0.05;
        knob(F, dx + hx, 0.72, fz + 0.012);
      }
      if (s.kind === 'sink') {
        F.box('steel', s.w - 0.12, 0.012, 0.42, cx, H + 0.001, 0.32, rgb(0xb4b8bd));
        F.box('black', s.w - 0.18, 0.006, 0.36, cx, H + 0.006, 0.32, rgb(0x55595e));
        // Kran
        F.add('chrome', cyl(0.018, 0.022, 0.32, cx, H, 0.1, 12), rgb(0xe6e6e6));
        F.add('chrome', new THREE.TorusGeometry(0.12, 0.014, 8, 16, Math.PI).rotateY(Math.PI / 2).translate(cx, H + 0.32, 0.22), rgb(0xe6e6e6));
        F.add('chrome', rod(cx + 0.05, H + 0.2, 0.1, cx + 0.14, H + 0.22, 0.1, 0.008), rgb(0xe6e6e6));
      }
    }
    if (uppers && !skipUpper.includes(segs.indexOf(s))) {
      const n = s.w > 0.65 ? 2 : 1;
      F.box('lacquer', s.w, 0.7, 0.33, cx, 1.8, 0.165, rgb(0xa39d90));
      for (let k = 0; k < n; k++) {
        const dw = s.w / n, dx = lx + dw * (k + 0.5);
        front(F, dw - 0.006, 0.696, dx, 1.8, 0.34, rgb(CREAM));
        const hx = n === 2 ? (k === 0 ? dw / 2 - 0.05 : -dw / 2 + 0.05) : dw / 2 - 0.05;
        knob(F, dx + hx, 1.52, 0.352);
      }
      F.box('lit', s.w - 0.04, 0.008, 0.02, cx, 1.448, 0.26, glow(C)); // bänkbelysning
    }
    if (s.kind === 'stove') {
      // Köksfläkt i stål
      F.box('steel', s.w + 0.1, 0.12, 0.5, cx, 1.62, 0.25, rgb(STEELC));
      F.box('steel', 0.32, 0.9, 0.26, cx, 2.13, 0.14, rgb(STEELC));
      F.box('lit', s.w - 0.1, 0.004, 0.3, cx, 1.558, 0.28, glow(C));
    }
    lx += s.w;
  }
}

// Högskåp (ugnstorn, skafferi) och kyl. (x, z) = mitten bak mot väggen.
export function addTallUnit(C, { x, z, rotY = 0, w = 0.6, kind = 'pantry' }) {
  const F = frame(C, x, z, rotY);
  const H = kind === 'fridge' ? 1.86 : 2.15, D = kind === 'fridge' ? 0.68 : 0.6;
  F.solid(w / 2, H / 2, D / 2, 0, H / 2, D / 2, 0, 0.5);
  if (!C.B) return;
  if (kind === 'fridge') {
    const st = rgb(0xd8dbde);
    F.box('steel', w, H - 0.06, D - 0.04, 0, 0.06 + (H - 0.06) / 2, (D - 0.04) / 2, st);
    F.box('paint', w - 0.04, 0.06, D - 0.08, 0, 0.03, (D - 0.08) / 2, rgb(0x2a2a2a));
    F.box('steel', w - 0.006, 1.12, 0.04, 0, 0.72 + 0.56, D - 0.02, st); // kyldörr
    F.box('steel', w - 0.006, 0.6, 0.04, 0, 0.08 + 0.3, D - 0.02, st); // frysdörr
    F.box('chrome', 0.025, 0.7, 0.04, -w / 2 + 0.06, 1.25, D + 0.03, rgb(0xeeeeee));
    F.box('chrome', 0.025, 0.3, 0.04, -w / 2 + 0.06, 0.55, D + 0.03, rgb(0xeeeeee));
    // Teckning och almanacka med magneter
    F.add('decal', atlasPlane(0.24, 0.24, cellUV('drawing')).translate(0.08, 1.42, D + 0.002), [1, 1, 1]);
    F.add('decal', atlasPlane(0.16, 0.2, cellUV('calendar')).translate(0.12, 1.12, D + 0.002), [1, 1, 1]);
    for (const [mx, my, col] of [[-0.12, 1.62, 0xe53935], [0.2, 1.62, 0x43a047], [0.0, 0.96, 0xfdd835], [-0.1, 1.2, 0x1e88e5]]) {
      F.add('ceramic', new THREE.SphereGeometry(0.018, 10, 8).scale(1, 1, 0.5).translate(mx, my, D + 0.006), rgb(col));
    }
    return;
  }
  F.box('lacquer', w, H - 0.1, D - 0.02, 0, 0.1 + (H - 0.1) / 2, (D - 0.02) / 2, rgb(0xeae6dc));
  F.box('paint', w, 0.1, D - 0.1, 0, 0.05, (D - 0.1) / 2, rgb(0x5d6f62));
  if (kind === 'oven') {
    front(F, w - 0.006, 0.7, 0, 0.1 + 0.35, D - 0.01, rgb(SAGE));
    F.add('decal', atlasPlane(w - 0.04, 0.5, cellUV('oven')).translate(0, 1.15, D + 0.002), [1, 1, 1]);
    F.box('black', w - 0.006, 0.55, 0.02, 0, 1.15, D - 0.012, rgb(0x141518));
    F.box('steel', w * 0.7, 0.018, 0.035, 0, 1.36, D + 0.02, rgb(0xd5d8dc));
    F.add('lit', atlasPlane(0.12, 0.045, cellUV('clock')).translate(0, 1.47, D + 0.003), [1.3, 1.3, 1.3]);
    F.box('steel', w - 0.006, 0.08, 0.02, 0, 1.47, D - 0.01, rgb(STEELC));
    front(F, w - 0.006, 0.6, 0, 1.82, D - 0.01, rgb(CREAM));
    knob(F, w / 2 - 0.05, 1.58, D + 0.002);
  } else {
    front(F, w - 0.006, 1.3, 0, 0.1 + 0.65, D - 0.01, rgb(SAGE));
    front(F, w - 0.006, 0.73, 0, 0.1 + 1.3 + 0.37, D - 0.01, rgb(CREAM));
    knob(F, w / 2 - 0.05, 0.95, D + 0.002); knob(F, w / 2 - 0.05, 1.5, D + 0.002);
  }
}

// Saker på bänken (bara grafik, ovanför bilarna)
export function addCounterClutter(C, { x, z, rotY = 0, items }) {
  if (!C.B) return;
  const F = frame(C, x, z, rotY, 0.9);
  for (const it of items) {
    const [lx, lz] = [it.at, it.d ?? 0.32];
    if (it.kind === 'kettle') {
      F.add('steel', lathe([[0, 0], [0.085, 0], [0.09, 0.08], [0.07, 0.2], [0.03, 0.23], [0, 0.24]], lx, 0, lz, 18), rgb(0xd3d6da));
      F.add('black', rod(lx + 0.07, 0.05, lz, lx + 0.07, 0.19, lz, 0.012), rgb(0x222222));
    } else if (it.kind === 'toaster') {
      F.box('lacquer', 0.28, 0.19, 0.16, lx, 0.095, lz, rgb(0xd94c3d));
      F.box('black', 0.2, 0.01, 0.03, lx, 0.192, lz - 0.03, rgb(0x111111));
      F.box('black', 0.2, 0.01, 0.03, lx, 0.192, lz + 0.03, rgb(0x111111));
    } else if (it.kind === 'coffee') {
      F.box('black', 0.22, 0.34, 0.24, lx, 0.17, lz - 0.02, rgb(0x2a2b2e));
      F.add('glass', cyl(0.06, 0.06, 0.14, lx, 0.02, lz + 0.06), [1, 1, 1]);
      F.add('black', cyl(0.055, 0.055, 0.06, lx, 0.02, lz + 0.06), rgb(0x3a2214));
    } else if (it.kind === 'bowl') {
      F.add('ceramic', lathe([[0, 0], [0.07, 0], [0.15, 0.08], [0.16, 0.09], [0.14, 0.085], [0.06, 0.012], [0, 0.012]], lx, 0, lz, 20), rgb(0xf2efe8));
      const fr = rng(it.seed ?? 5);
      for (let k = 0; k < 7; k++) {
        const a = fr() * 6.28, rr = fr() * 0.08;
        F.add('ceramic', new THREE.SphereGeometry(0.038, 12, 10).translate(lx + Math.cos(a) * rr, 0.06 + fr() * 0.04, lz + Math.sin(a) * rr), rgb([0xd8362b, 0xf28c1a, 0x9ccc3c, 0xf2d33a][k % 4]));
      }
    } else if (it.kind === 'board') {
      F.add('decal', atlasPlane(0.42, 0.3, cellUV('board')).rotateX(-Math.PI / 2).translate(lx, 0.022, lz), [1, 1, 1]);
      F.box('wood', 0.42, 0.02, 0.3, lx, 0.01, lz, rgb(0xd8b07a));
    } else if (it.kind === 'knives') {
      F.box('wood', 0.12, 0.22, 0.1, lx, 0.11, lz, rgb(0x6b4a2f));
      for (let k = 0; k < 4; k++) F.box('black', 0.02, 0.08, 0.016, lx - 0.03 + k * 0.02, 0.25, lz, rgb(0x1a1a1a));
    } else if (it.kind === 'jars') {
      for (let k = 0; k < 3; k++) {
        F.add('glass', cyl(0.055, 0.055, 0.2 - k * 0.03, lx + k * 0.13, 0, lz), [1, 1, 1]);
        F.add('paint', cyl(0.05, 0.05, 0.12 - k * 0.025, lx + k * 0.13, 0.005, lz), rgb([0xe9dcc0, 0xc8853a, 0x8a5a2a][k]));
        F.add('wood', cyl(0.057, 0.057, 0.02, lx + k * 0.13, 0.2 - k * 0.03, lz), rgb(0xd9b88a));
      }
    } else if (it.kind === 'plant') {
      F.add('ceramic', lathe([[0, 0], [0.07, 0], [0.085, 0.13], [0.08, 0.14]], lx, 0, lz, 14), rgb(0xe8e2d6));
      const pr = rng(it.seed ?? 3);
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * 6.28, l = 0.1 + pr() * 0.08;
        F.add('plant', new THREE.SphereGeometry(1, 8, 6).scale(0.02, l, 0.045).rotateZ(Math.cos(a) * 0.6).rotateX(Math.sin(a) * 0.6).translate(lx + Math.cos(a) * 0.04, 0.14 + l * 0.8, lz + Math.sin(a) * 0.04), rgb(0x4f8a3c));
      }
    } else if (it.kind === 'rack') {
      F.box('chrome', 0.42, 0.01, 0.3, lx, 0.02, lz, rgb(0xcfd2d5));
      for (let k = 0; k < 6; k++) F.add('ceramic', cyl(0.11, 0.11, 0.012, 0, 0, 0, 20).rotateX(Math.PI / 2 - 0.12).translate(lx - 0.15 + k * 0.05, 0.13, lz), rgb(0xf4f2ec));
    } else if (it.kind === 'bread') {
      F.add('wood', new THREE.SphereGeometry(1, 14, 10).scale(0.16, 0.07, 0.08).translate(lx, 0.05, lz), rgb(0xb7783a));
    } else if (it.kind === 'micro') {
      F.box('steel', 0.5, 0.3, 0.38, lx, 0.15, lz - 0.04, rgb(0xcfd2d5));
      F.box('black', 0.34, 0.24, 0.01, lx - 0.06, 0.15, lz + 0.15, rgb(0x16171a));
    } else if (it.kind === 'bottles') {
      for (let k = 0; k < 3; k++) F.add('glass', lathe([[0, 0], [0.035, 0], [0.035, 0.18], [0.012, 0.24], [0.012, 0.28], [0, 0.28]], lx + k * 0.08, 0, lz, 10), [1, 1, 1]);
      F.add('lacquer', lathe([[0, 0], [0.033, 0], [0.033, 0.17], [0, 0.17]], lx + 0.08, 0, lz, 10), rgb(0x6a8a2a));
    }
  }
}

// Köksö med luckor på ena sidan och överhäng för barstolar på den andra.
export function addIsland(C, { x, z, rotY = 0, len = 3.2, depth = 0.95, over = 0.3, color = NAVY }) {
  const F = frame(C, x, z, rotY);
  const H = 0.9;
  F.solid(len / 2, (H - 0.1) / 2, depth / 2, 0, (H - 0.1) / 2 + 0.05, 0);
  F.solid(len / 2 + 0.05, 0.02, (depth + over) / 2 + 0.03, 0, H - 0.02, over / 2);
  if (!C.B) return;
  const col = rgb(color);
  F.box('paint', len - 0.1, 0.1, depth - 0.1, 0, 0.05, 0, rgb(0x2a3646));
  F.box('lacquer', len, 0.8, depth, 0, 0.5, 0, col);
  F.box('block', len + 0.1, 0.045, depth + over + 0.06, 0, H - 0.0225, over / 2, rgb(OAK), 1.2);
  for (const e of [-1, 1]) for (const k of [-1, 1]) { const g = frame(C, ...F.at(e * (len / 2 + 0.008), k * depth / 4), rotY + e * Math.PI / 2); front(g, depth / 2 - 0.004, 0.76, 0, 0.49, 0, col); }
  // Luckor och lådor mot köket (-z), panelfält mot stolarna (+z)
  const n = Math.round(len / 0.6);
  for (let k = 0; k < n; k++) {
    const dx = -len / 2 + (k + 0.5) * (len / n);
    front(F, len / n - 0.008, 0.72, dx, 0.47, -depth / 2 - 0.01, col);
    knob(F, dx + (len / n / 2 - 0.05) * (k % 2 ? -1 : 1), 0.72, -depth / 2 - 0.045);
    front(F, len / n - 0.004, 0.76, dx, 0.49, depth / 2 + 0.008, rgb(0x34506d));
  }
}

// Barstol: rund träsits på fyra smala stålben med fotring
export function addStool(C, { x, z, rotY = 0, seat = 0.65 }) {
  const F = frame(C, x, z, rotY);
  const foot = 0.22;
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2;
    F.solid(0.012, 0.16, 0.012, Math.cos(a) * foot, 0.16, Math.sin(a) * foot);
  }
  F.solid(0.13, 0.06, 0.13, 0, 0.12, 0); // fotringen hindrar bilar att fastna mellan benen
  F.solid(0.19, 0.02, 0.19, 0, seat - 0.02, 0);
  if (!C.B) return;
  const steel = rgb(0x2b2d31);
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2;
    F.add('steel', rod(Math.cos(a) * 0.12, seat - 0.04, Math.sin(a) * 0.12, Math.cos(a) * foot, 0, Math.sin(a) * foot, 0.011), steel);
  }
  F.add('steel', new THREE.TorusGeometry(0.175, 0.009, 6, 24).rotateX(Math.PI / 2).translate(0, 0.25, 0), steel);
  F.add('wood', lathe([[0, 0], [0.17, 0], [0.19, 0.012], [0.193, 0.026], [0.185, 0.038], [0.15, 0.041], [0, 0.034]], 0, seat - 0.04, 0, 32), rgb(0xc49a68));
}

// Matbord på fyra ben med sarg
export function addTable(C, { x, z, rotY = 0, len = 3.4, depth = 1.1, h = 0.75 }) {
  const F = frame(C, x, z, rotY);
  const lx = len / 2 - 0.08, lz = depth / 2 - 0.08, leg = 0.07;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) F.solid(leg / 2, (h - 0.04) / 2, leg / 2, sx * lx, (h - 0.04) / 2, sz * lz);
  F.solid(len / 2, 0.06, depth / 2, 0, h - 0.06, 0);
  if (!C.B) return;
  const oak = rgb(0xe8c99c);
  for (let k = 0; k < 6; k++) F.box('wood', len, 0.04, depth / 6 - 0.0015, 0, h - 0.02, -depth / 2 + (k + 0.5) * depth / 6, oak); // sex plankor
  F.box('wood', len - 0.2, 0.08, 0.025, 0, h - 0.08, lz, oak);
  F.box('wood', len - 0.2, 0.08, 0.025, 0, h - 0.08, -lz, oak);
  F.box('wood', 0.025, 0.08, depth - 0.2, lx, h - 0.08, 0, oak);
  F.box('wood', 0.025, 0.08, depth - 0.2, -lx, h - 0.08, 0, oak);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    F.add('wood', new THREE.CylinderGeometry(0.03, 0.022, h - 0.04, 10).translate(sx * lx, (h - 0.04) / 2, sz * lz), oak);
  }
  // Duk, ljusstakar, skål och glas på bordet
  F.box('fabric', 0.45, 0.003, depth + 0.02, 0, h + 0.0015, 0, rgb(0x9fb3a0));
  for (const k of [-0.25, 0.25]) {
    F.add('brass', cyl(0.035, 0.045, 0.06, k, h, 0, 14), rgb(BRASSC));
    F.add('paint', cyl(0.012, 0.012, 0.22, k, h + 0.06, 0, 10), rgb(0xf6f1e4));
  }
  F.add('ceramic', lathe([[0, 0], [0.06, 0], [0.14, 0.07], [0.15, 0.08], [0.06, 0.01], [0, 0.01]], 0.75, h, 0.1, 20), rgb(0xd9643e));
  for (let k = 0; k < 6; k++) F.add('ceramic', new THREE.SphereGeometry(0.036, 12, 10).translate(0.72 + (k % 3) * 0.04 - 0.02, h + 0.06, 0.06 + Math.floor(k / 3) * 0.06), rgb([0xf28c1a, 0xd8362b, 0x9ccc3c][k % 3]));
  for (const [gx, gz] of [[-1.1, 0.3], [-0.9, -0.3], [1.2, -0.3], [-1.4, -0.32]]) {
    F.add('glass', cyl(0.035, 0.03, 0.11, gx, h, gz, 12), [1, 1, 1]);
    F.add('ceramic', cyl(0.12, 0.12, 0.012, gx - 0.12 * Math.sign(gz) * 0, h, gz - Math.sign(gz) * 0.12, 24), rgb(0xf6f4ef));
  }
}

// Stol med pinnrygg. (x, z) = sitsens mitt, framsidan mot +z.
export function addChair(C, { x, z, rotY = 0, color = 0xe2c393, paint = false }) {
  const F = frame(C, x, z, rotY);
  const sh = 0.46, lx = 0.19, lz = 0.18, leg = 0.035;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) F.solid(leg / 2, sh / 2, leg / 2, sx * lx, sh / 2, sz * lz);
  F.solid(lx, 0.07, lz, 0, 0.12, 0); // sargen/slåarna: bilar kan inte gömma sig under stolen
  F.solid(0.22, 0.02, 0.21, 0, sh - 0.02, 0);
  F.solid(0.22, 0.22, 0.02, 0, sh + 0.22, -lz);
  if (!C.B) return;
  const key = paint ? 'lacquer' : 'wood';
  const col = rgb(color);
  F.box(key, 0.44, 0.03, 0.42, 0, sh - 0.015, 0.0, col);
  for (const sx of [-1, 1]) {
    F.add(key, new THREE.CylinderGeometry(0.017, 0.014, sh - 0.03, 8).translate(sx * lx, (sh - 0.03) / 2, lz), col);
    F.add(key, new THREE.CylinderGeometry(0.017, 0.014, 0.9, 8).translate(sx * lx, 0.45, -lz), col);
    F.add(key, rod(sx * lx, 0.15, -lz, sx * lx, 0.15, lz, 0.009), col);
  }
  F.add(key, rod(-lx, 0.2, lz, lx, 0.2, lz, 0.009), col);
  F.box(key, 0.42, 0.06, 0.025, 0, 0.86, -lz, col);
  for (let k = 0; k < 5; k++) F.add(key, rod(-0.12 + k * 0.06, sh, -lz, -0.12 + k * 0.06, 0.83, -lz, 0.008), col);
  F.add('fabric', pad(0.37, 0.045, 0.35, 0, sh + 0.02, 0.01, 0.02), rgb(0x9a8c70)); // dyna
}

// Pendellampa: sladd från taket, skärm och glödande lampa
export function addPendant(C, { x, z, y = 1.6, ceil = 2.7, color = 0x2f3b36, r = 0.2 }) {
  if (!C.B) return;
  C.B.add('black', rod(x, y + 0.15, z, x, ceil, z, 0.004), rgb(0x111111));
  C.B.add('paint', lathe([[0.02, 0.17], [0.05, 0.16], [r * 0.7, 0.07], [r, 0], [r - 0.006, 0], [r * 0.7 - 0.006, 0.065], [0.045, 0.155], [0.015, 0.165]], x, y, z, 24), rgb(color));
  C.B.add('brass', cyl(0.025, 0.025, 0.04, x, y + 0.15, z, 10), rgb(BRASSC));
  C.B.add('lit', new THREE.SphereGeometry(0.05, 14, 10).translate(x, y + 0.04, z), glow(C, 1.3));
}

// ===========================================================================
// Vardagsrum och övrigt
// ===========================================================================

export function addSofa(C, { x, z, rotY = 0, len = 2.3 }) {
  const F = frame(C, x, z, rotY);
  F.solid(len / 2, 0.22, 0.46, 0, 0.22, 0);
  F.solid(len / 2, 0.2, 0.1, 0, 0.6, -0.36);
  if (!C.B) return;
  const fab = rgb(0x6f8197), dark = rgb(0x5c6b80);
  F.box('fabric', len, 0.28, 0.92, 0, 0.2, 0, dark);
  F.box('fabric', len - 0.3, 0.14, 0.7, 0, 0.41, 0.08, fab);
  F.box('fabric', len, 0.45, 0.2, 0, 0.6, -0.36, dark);
  for (const s of [-1, 1]) F.box('fabric', 0.15, 0.32, 0.92, s * (len / 2 - 0.075), 0.5, 0, dark);
  for (const k of [-0.55, 0.0, 0.55]) F.add('fabric', box(0.6, 0.38, 0.14, k, 0.68, -0.22), fab);
  F.add('fabric', box(0.4, 0.36, 0.1, -0.75, 0.68, -0.12).rotateZ(0.0), rgb(0xd28a52));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) F.add('wood', cyl(0.02, 0.015, 0.06, sx * (len / 2 - 0.08), 0, sz * 0.38, 8), rgb(0x6b4a2f));
}

export function addArmchair(C, { x, z, rotY = 0 }) {
  const F = frame(C, x, z, rotY);
  F.solid(0.42, 0.25, 0.42, 0, 0.25, 0);
  F.solid(0.42, 0.25, 0.08, 0, 0.7, -0.34);
  if (!C.B) return;
  const fab = rgb(0xcf8a4a);
  F.box('fabric', 0.84, 0.18, 0.8, 0, 0.32, 0, fab);
  F.box('fabric', 0.84, 0.6, 0.16, 0, 0.66, -0.34, fab);
  for (const s of [-1, 1]) F.box('fabric', 0.12, 0.24, 0.8, s * 0.36, 0.5, 0, fab);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) F.add('wood', rod(sx * 0.33, 0.23, sz * 0.3, sx * 0.38, 0, sz * 0.36, 0.018), rgb(0x6b4a2f));
}

export function addCoffeeTable(C, { x, z, rotY = 0 }) {
  const F = frame(C, x, z, rotY);
  F.solid(0.6, 0.02, 0.32, 0, 0.42, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) F.solid(0.02, 0.2, 0.02, sx * 0.52, 0.2, sz * 0.25);
  if (!C.B) return;
  for (let k = 0; k < 4; k++) F.box('wood', 1.2, 0.04, 0.159, 0, 0.42, -0.24 + k * 0.16, rgb(0xa87a4a));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) F.add('wood', cyl(0.022, 0.018, 0.4, sx * 0.52, 0, sz * 0.25, 8), rgb(0xc59a6a));
  F.add('decal', atlasPlane(0.22, 0.28, cellUV('magazine')).rotateX(-Math.PI / 2).rotateY(0.3).translate(-0.25, 0.443, 0.05), [1, 1, 1]);
  F.add('ceramic', cyl(0.045, 0.04, 0.09, 0.3, 0.44, -0.08, 14), rgb(0xe8d9c5));
}

export function addTvBench(C, { x, z, rotY = 0 }) {
  const F = frame(C, x, z, rotY);
  F.both('wood', 1.8, 0.45, 0.42, 0, 0.225 + 0.08, 0, rgb(0xc59a6a));
  F.solid(0.6, 0.38, 0.03, 0, 0.53 + 0.38, -0.05);
  if (!C.B) return;
  for (const sx of [-1, 1]) F.box('paint', 0.04, 0.08, 0.36, sx * 0.8, 0.04, 0, rgb(0x2a2420));
  F.box('lacquer', 0.86, 0.38, 0.02, -0.44, 0.31, 0.22, rgb(0x9fb3a0));
  F.box('lacquer', 0.86, 0.38, 0.02, 0.44, 0.31, 0.22, rgb(0xe8dccb));
  F.box('black', 1.22, 0.71, 0.04, 0, 0.58 + 0.36, -0.05, rgb(0x16171a));
  F.add('decal', atlasPlane(1.18, 0.67, cellUV('tv')).translate(0, 0.94, -0.028), [1, 1, 1]);
  F.box('black', 0.3, 0.02, 0.18, 0, 0.535, -0.05, rgb(0x16171a));
  F.box('black', 0.05, 0.06, 0.03, 0, 0.56, -0.05, rgb(0x16171a));
}

export function addBookshelf(C, { x, z, rotY = 0, w = 1.6, h = 1.9, shelves = 5 }) {
  const F = frame(C, x, z, rotY);
  F.solid(w / 2, h / 2, 0.17, 0, h / 2, 0.17);
  if (!C.B) return;
  const col = rgb(0xf3efe6);
  F.box('lacquer', w, h, 0.02, 0, h / 2, 0.01, col);
  for (const s of [-1, 1]) F.box('lacquer', 0.025, h, 0.34, s * (w / 2 - 0.0125), h / 2, 0.17, col);
  for (let k = 0; k <= shelves; k++) {
    const y = 0.04 + k * ((h - 0.06) / shelves);
    F.box('lacquer', w, 0.025, 0.34, 0, y, 0.17, col);
    if (k < shelves) F.add('decal', atlasPlane(w - 0.06, (h - 0.06) / shelves - 0.04, cellUV('spines')).translate(0, y + ((h - 0.06) / shelves) / 2, 0.3), [1, 1, 1]);
  }
}

// Ett blad: V-vikt längs mittnerven, brett nedanför mitten och hängande i spetsen
function blade(L, W, droop) {
  const n = 5, P = [], I = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, w = W * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94)), 0.7) * (1.12 - t * 0.35) * 0.5, y = -droop * t * t * L, x = L * t * (1 - droop * 0.25 * t);
    P.push(x, y + w * 0.3, -w, x, y, 0, x, y + w * 0.3, w);
    if (i < n) for (const k of [0, 1]) { const a = i * 3 + k; I.push(a, a + 1, a + 4, a, a + 4, a + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  return g;
}

// Fiolfikus i kruka: två, tre stammar med stora läderartade blad i spiral
export function addPlant(C, { x, z, size = 1, seed = 1, pot = 0xcfc2ac }) {
  const F = frame(C, x, z, 0);
  const pr = 0.18 * size, ph = 0.34 * size;
  F.solid(pr, ph / 2, pr, 0, ph / 2, 0);
  if (!C.B) return;
  F.add('ceramic', lathe([[0, 0], [pr * 0.76, 0], [pr * 0.8, 0.012], [pr * 0.95, ph * 0.86], [pr * 1.03, ph * 0.87], [pr * 1.04, ph], [pr * 0.94, ph], [pr * 0.92, ph - 0.05]], 0, 0, 0, 32), rgb(pot));
  F.add('soil', new THREE.CircleGeometry(pr * 0.93, 20).rotateX(-Math.PI / 2).translate(0, ph - 0.035, 0), [0.045, 0.032, 0.022]);
  const r = rng(seed), stems = 3;
  for (let q = 0; q < stems; q++) {
    const a0 = q * 2.1 + r(), lean = (0.05 + r() * 0.13) * size, H = (0.75 + r() * 0.5 - q * 0.12) * size, bx = Math.cos(a0) * 0.03 * size, bz = Math.sin(a0) * 0.03 * size, tx = Math.cos(a0) * lean, tz = Math.sin(a0) * lean;
    F.add('wood', rod(bx, ph - 0.05, bz, bx + tx, ph + H, bz + tz, 0.011 * size, 8), rgb(0x6a5038));
    const n = Math.round(15 + r() * 5);
    for (let k = 0; k < n; k++) {
      const t = 0.2 + 0.82 * (k / (n - 1)), a = a0 + k * 2.4 + r() * 0.5, L = (0.2 + 0.08 * Math.sin(t * 3.1) + r() * 0.05) * size, up = -0.15 + t * 0.85 + (r() - 0.5) * 0.3, tone = 0.7 + r() * 0.5, young = t > 0.9 ? 1.35 : 1;
      const g = blade(L, L * (0.58 + r() * 0.12), 0.25 + r() * 0.35).rotateX((r() - 0.5) * 0.6).rotateZ(up).rotateY(-a).translate(bx + tx * t, ph + H * t, bz + tz * t);
      F.add('plant', g, [0.055 * tone * young, 0.125 * tone * young, 0.032 * tone]);
    }
  }
}

export function addDogBed(C, { x, z, rotY = 0 }) {
  const F = frame(C, x, z, rotY);
  F.solid(0.45, 0.1, 0.35, 0, 0.1, 0);
  if (!C.B) return;
  F.add('fabric', new THREE.TorusGeometry(0.36, 0.1, 10, 28).rotateX(Math.PI / 2).scale(1.2, 1, 1).translate(0, 0.1, 0), rgb(0x8a6a52));
  F.add('fabric', cyl(0.34, 0.34, 0.08, 0, 0.0, 0, 28).scale(1.2, 1, 1), rgb(0xe9dfcf));
  F.add('rubber', new THREE.TorusGeometry(0.05, 0.02, 8, 14).translate(0.2, 0.1, 0.05), rgb(0xe53935));
}

export function addBowls(C, { x, z, rotY = 0 }) {
  const F = frame(C, x, z, rotY);
  F.solid(0.25, 0.04, 0.1, 0, 0.04, 0);
  if (!C.B) return;
  for (const [k, col, fill] of [[-0.12, 0x2f7be8, 0x7a4b2a], [0.12, 0xe85a4f, 0x9fc6e8]]) {
    F.add('ceramic', lathe([[0, 0], [0.08, 0], [0.095, 0.055], [0.085, 0.06], [0.07, 0.015], [0, 0.015]], k, 0, 0, 20), rgb(col));
    F.add(fill === 0x9fc6e8 ? 'water' : 'paint', cyl(0.072, 0.072, 0.03, k, 0.012, 0, 18), rgb(fill));
  }
  F.box('rubber', 0.55, 0.004, 0.24, 0, 0.002, 0, rgb(0x6b7a6b));
}

export function addBench(C, { x, z, rotY = 0, len = 1.6 }) {
  const F = frame(C, x, z, rotY);
  F.solid(len / 2, 0.025, 0.18, 0, 0.43, 0);
  for (const s of [-1, 1]) F.solid(0.02, 0.21, 0.16, s * (len / 2 - 0.1), 0.21, 0);
  if (!C.B) return;
  F.box('wood', len, 0.04, 0.36, 0, 0.43, 0, rgb(0xd7b07c));
  for (const s of [-1, 1]) F.box('wood', 0.04, 0.41, 0.32, s * (len / 2 - 0.1), 0.205, 0, rgb(0xd7b07c));
  F.box('wood', len - 0.2, 0.05, 0.02, 0, 0.18, 0, rgb(0xd7b07c));
}

// Trappstege i trä med två steg
export function addStepStool(C, { x, z, rotY = 0 }) {
  const F = frame(C, x, z, rotY);
  F.solid(0.22, 0.23, 0.18, 0, 0.23, 0);
  if (!C.B) return;
  const col = rgb(0xf1f0ea);
  for (const s of [-1, 1]) F.box('lacquer', 0.03, 0.46, 0.36, s * 0.2, 0.23, 0, col);
  F.box('wood', 0.44, 0.025, 0.2, 0, 0.46, -0.08, rgb(0xd7b07c));
  F.box('wood', 0.44, 0.025, 0.18, 0, 0.23, 0.09, rgb(0xd7b07c));
}

export function addBroom(C, { x, z, rotY = 0, lean = 0.22 }) {
  const F = frame(C, x, z, rotY);
  F.solid(0.15, 0.06, 0.04, 0, 0.06, 0);
  if (!C.B) return;
  F.box('paint', 0.3, 0.05, 0.06, 0, 0.1, 0, rgb(0xd34b3a));
  F.box('fabric', 0.29, 0.08, 0.05, 0, 0.04, 0, rgb(0xe2c48a));
  F.add('wood', rod(0, 0.12, 0, 0, 1.35, -lean, 0.012), rgb(0xd8b384));
}

// Papperskasse med grönsaker
export function addGroceryBag(C, { x, z, rotY = 0, seed = 1 }) {
  const F = frame(C, x, z, rotY);
  F.solid(0.15, 0.17, 0.09, 0, 0.17, 0);
  if (!C.B) return;
  F.box('paint', 0.3, 0.34, 0.18, 0, 0.17, 0, rgb(0xc49a64));
  F.add('decal', atlasPlane(0.26, 0.3, cellUV('bag')).translate(0, 0.18, 0.091), [1, 1, 1]);
  const r = rng(seed);
  F.add('plant', rod(-0.06, 0.25, 0, -0.1, 0.62, -0.04, 0.025), rgb(0x9cc46a)); // purjolök
  F.add('plant', rod(-0.1, 0.62, -0.04, -0.13, 0.75, -0.05, 0.03), rgb(0x3f7a35));
  for (let k = 0; k < 3; k++) F.add('ceramic', new THREE.SphereGeometry(0.05, 10, 8).translate(0.05 + (r() - 0.5) * 0.08, 0.36, (r() - 0.5) * 0.06), rgb([0xd8362b, 0xf28c1a, 0xe9d24a][k]));
  F.add('paint', cyl(0.04, 0.04, 0.24, 0.07, 0.3, 0.02, 12), rgb(0xf4f4f4)); // mjölkpaket i grova drag
}

// Vältat flingpaket med flingor på golvet
export function addCereal(C, { x, z, rotY = 0, seed = 3 }) {
  const F = frame(C, x, z, rotY);
  F.solid(0.15, 0.035, 0.2, 0, 0.035, 0);
  if (!C.B) return;
  F.box('paint', 0.3, 0.07, 0.4, 0, 0.035, 0, rgb(0xf2b51d));
  F.add('decal', atlasPlane(0.28, 0.38, cellUV('cereal')).rotateX(-Math.PI / 2).translate(0, 0.0705, 0), [1, 1, 1]);
  const r = rng(seed);
  for (let k = 0; k < 90; k++) {
    const a = (r() - 0.5) * 1.6, d = 0.22 + r() * 0.5;
    F.add('paint', new THREE.SphereGeometry(0.012, 5, 4).scale(1, 0.45, 1).translate(Math.sin(a) * d * 0.8, 0.006, 0.2 + Math.cos(a) * d * 0.6), rgb(0xd9a14a));
  }
}

// Bokstapel (liggande kokböcker)
export function addBookStack(C, { x, z, rotY = 0, n = 5, seed = 1 }) {
  const F = frame(C, x, z, rotY);
  F.solid(0.14, n * 0.02, 0.11, 0, n * 0.02, 0);
  if (!C.B) return;
  const r = rng(seed);
  let y = 0;
  for (let k = 0; k < n; k++) {
    const t = 0.03 + r() * 0.02;
    F.box('lacquer', 0.27 + r() * 0.04, t, 0.21 + r() * 0.03, (r() - 0.5) * 0.03, y + t / 2, (r() - 0.5) * 0.03, rgb([0x8a3226, 0x28466a, 0xb98a2e, 0x35603e, 0x5d3556][k % 5]));
    y += t;
  }
}
