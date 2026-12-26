import * as THREE from 'three';
import { rng, artCache } from './artKit.js';
import { plantMaterial, tuftGeo, geo, patches } from './plants.js';
import { patchMap } from './mudArt.js';

const cached = artCache();

// ---------------------------------------------------------------------------
// Trädgårdens växter blad för blad, i verkliga mått: klippt gräsmatta med
// tusenskönor och klöver, rabatter i bestånd, ormbunkar, storbladiga växter,
// buskar och klippta häckar. Varje form är en liten geometri som upprepas.
// ---------------------------------------------------------------------------

export const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
export const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

// Samlar trianglar till en växt. Höjden 1 motsvarar tip = 1 (vind och ljus).
export class Plant {
  constructor(height = 1) { this.h = height; this.pos = []; this.nor = []; this.col = []; this.tip = []; this.idx = []; }
  v(p, n, c, t = p.y / this.h) { this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.col.push(...c); this.tip.push(Math.max(0, Math.min(1, t))); return this.pos.length / 3 - 1; }
  // Blad från a i riktning d: längd L, bredd W, vikt längs mitten, hängande spets. segs ger böjen.
  leaf(a, d, L, W, c, { fold = 0.25, droop = 0.2, segs = 2, shape = (t) => Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.06)), vein = 1.25 } = {}) {
    const side = V(0, 0, 0).crossVectors(d, UP); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize();
    const n = V(0, 0, 0).crossVectors(side, d).normalize(); let prev = null;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, p = a.clone().addScaledVector(d, L * t); p.y -= droop * L * t * t;
      const w = W * 0.5 * (i === segs ? 0 : shape(t)), e = p.clone().addScaledVector(n, w * fold * 2);
      const m = this.v(p, n, mul(c, vein)), l = w ? this.v(e.clone().addScaledVector(side, -w), n.clone().addScaledVector(side, 0.35), c) : m, r = w ? this.v(e.clone().addScaledVector(side, w), n.clone().addScaledVector(side, -0.35), c) : m;
      if (prev) { if (prev[1] !== prev[0]) this.idx.push(prev[1], prev[0], l, prev[0], prev[2], r); if (m !== l) this.idx.push(prev[0], m, l, prev[0], r, m); }
      prev = [m, l, r];
    }
  }
  stem(a, b, w, c) {
    for (const [x, z] of [[w, 0], [0, w]]) { const o = V(x, 0, z), n = V(z, 0.4, x), q = [a.clone().sub(o), a.clone().add(o), b.clone().sub(o), b.clone().add(o)].map((p) => this.v(p, n, c)); this.idx.push(q[0], q[1], q[2], q[1], q[3], q[2]); }
  }
  // Blomkorg: n kronblad runt en mitt, vända mot d
  daisy(at, d, R, n, petal, eye, { w = 0.36, cup = 0.15, eyeR = 0.28 } = {}) {
    const u = V(0, 0, 0).crossVectors(d, V(0.3, 0.1, 0.9)).normalize(), s = V(0, 0, 0).crossVectors(d, u), k = R * w;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283, o = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(s, Math.sin(a)), q = u.clone().multiplyScalar(-Math.sin(a)).addScaledVector(s, Math.cos(a));
      const p = (r, t, y) => at.clone().addScaledVector(o, R * r).addScaledVector(q, k * t).addScaledVector(d, R * y);
      const A = this.v(p(0.15, 0, 0), d, mul(petal, 0.7), 1), B = this.v(p(0.7, -1, cup), d, petal, 1), C = this.v(p(0.7, 1, cup), d, petal, 1), D = this.v(p(1, 0, cup * 1.2), d, petal, 1);
      this.idx.push(A, B, C, B, D, C);
    }
    if (!eye) return;
    const c = this.v(at.clone().addScaledVector(d, R * 0.16), d, eye, 1), ring = [];
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; ring.push(this.v(at.clone().addScaledVector(u, Math.cos(a) * R * eyeR).addScaledVector(s, Math.sin(a) * R * eyeR).addScaledVector(d, R * 0.04), d, mul(eye, 0.75), 1)); }
    for (let i = 0; i < 6; i++) this.idx.push(c, ring[i], ring[(i + 1) % 6]);
  }
  // Frukt: en låg boll, squash plattar till den
  ball(at, R, c, squash = 1) {
    const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const n = V(p.getX(i), p.getY(i), p.getZ(i)); this.idx.push(this.v(V(at.x + n.x * R, at.y + n.y * R * squash, at.z + n.z * R), n, mul(c, 0.8 + n.y * 0.3), 1)); }
  }
  done() { return geo(this.pos, this.nor, this.col, this.tip, this.idx); }
}

export const dirOut = (r, up = 0.3, spread = 1) => { const a = r() * 6.283; return V(Math.cos(a) * spread, up + (r() - 0.5) * 0.4, Math.sin(a) * spread).normalize(); };
export const GREEN = { dark: [0.045, 0.115, 0.028], mid: [0.08, 0.17, 0.035], light: [0.15, 0.25, 0.05], grey: [0.13, 0.18, 0.11] };

// Bladkudde: blad fördelade i en halvkula, ytterst ljusast
export function mound(P, r, n, { R, H, L, W, c, up = 0.5, opt }) {
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, e = Math.pow(r(), 0.7) * 1.45, k = 0.45 + 0.55 * Math.sqrt(r()), y = Math.cos(e) * H * k, q = Math.sin(e) * R * k;
    const d = V(Math.cos(a) * Math.sin(e), Math.cos(e) * 0.8 + up * (r() - 0.2), Math.sin(a) * Math.sin(e)).normalize();
    P.leaf(V(Math.cos(a) * q, Math.max(0.01, y), Math.sin(a) * q), d, L * (0.7 + r() * 0.6), W * (0.8 + r() * 0.4), mul(c, (0.55 + k * 0.6) * (0.8 + r() * 0.4)), opt);
  }
}

// --- Rabattväxter, höjd och bredd i meter -----------------------------------------
const FLOWERS = {
  pelargonRod: (P, r) => pelargon(P, r, [0.72, 0.03, 0.03]),
  pelargonRosa: (P, r) => pelargon(P, r, [0.78, 0.2, 0.34]),
  ringblomma: (P, r) => {
    mound(P, r, 60, { R: 0.17, H: 0.24, L: 0.09, W: 0.024, c: GREEN.light });
    for (let i = 0; i < 9; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * 0.16, y = 0.27 + r() * 0.08, d = dirOut(r, 1.2, 0.6), t = V(Math.cos(a) * q * 1.2, y, Math.sin(a) * q * 1.2); P.stem(V(Math.cos(a) * q * 0.5, 0.05, Math.sin(a) * q * 0.5), t, 0.0025, GREEN.light); const c = r() < 0.6 ? [0.95, 0.3, 0.015] : [0.95, 0.55, 0.03]; P.daisy(t, d, 0.03, 13, c, [0.3, 0.1, 0.02], { cup: 0.1 }); P.daisy(t.clone().addScaledVector(d, 0.005), d, 0.02, 9, c, null, { cup: 0.35 }); }
  },
  prastkrage: (P, r) => {
    mound(P, r, 44, { R: 0.13, H: 0.16, L: 0.09, W: 0.02, c: GREEN.mid });
    for (let i = 0; i < 11; i++) { const a = r() * 6.283, q = 0.04 + r() * 0.16, y = 0.32 + r() * 0.12, d = dirOut(r, 1.3, 0.7), t = V(Math.cos(a) * q, y, Math.sin(a) * q); P.stem(V(Math.cos(a) * q * 0.4, 0.02, Math.sin(a) * q * 0.4), t, 0.002, GREEN.mid); P.daisy(t, d, 0.026, 14, [0.86, 0.85, 0.8], [0.9, 0.52, 0.02], { w: 0.2, cup: 0.04 }); }
  },
  lavendel: (P, r) => {
    mound(P, r, 70, { R: 0.17, H: 0.2, L: 0.08, W: 0.007, c: GREEN.grey, up: 1 });
    for (let i = 0; i < 26; i++) {
      const a = r() * 6.283, l = r() * 0.42, d = V(Math.cos(a) * l, 1, Math.sin(a) * l).normalize(), b = V(Math.cos(a) * l * 0.2, 0.1, Math.sin(a) * l * 0.2), h = 0.26 + r() * 0.1; P.stem(b, b.clone().addScaledVector(d, h), 0.0016, GREEN.grey);
      for (let k = 0; k < 7; k++) P.leaf(b.clone().addScaledVector(d, h - 0.005 + k * 0.009), dirOut(r, 0.7), 0.013, 0.012, k % 3 ? [0.26, 0.13, 0.56] : [0.42, 0.26, 0.74], { segs: 1, shape: () => 1, vein: 1 });
    }
  },
  tulpan: (P, r) => {
    for (let i = 0; i < 9; i++) {
      const a = r() * 6.283, q = Math.sqrt(r()) * 0.17, b = V(Math.cos(a) * q, 0, Math.sin(a) * q), t = b.clone().add(V((r() - 0.5) * 0.06, 0.32 + r() * 0.08, (r() - 0.5) * 0.06)); P.stem(b, t, 0.003, GREEN.light);
      for (let k = 0; k < 3; k++) P.leaf(b, dirOut(r, 2.1), 0.22 + r() * 0.07, 0.042, mul(GREEN.grey, 1.1), { segs: 4, droop: 0.32, fold: 0.5 });
      const c = [[0.8, 0.05, 0.05], [0.9, 0.5, 0.04], [0.8, 0.24, 0.42]][Math.floor(r() * 3)];
      for (let k = 0; k < 6; k++) { const g = (k / 6) * 6.283, o = V(Math.cos(g), 0, Math.sin(g)); P.leaf(t.clone().addScaledVector(o, 0.006), V(o.x * 0.3, 1, o.z * 0.3).normalize(), 0.055, 0.042, mul(c, k % 2 ? 1 : 0.78), { segs: 3, droop: 0, fold: -0.5, vein: 0.85 }); }
    }
  },
};
function pelargon(P, r, c) {
  mound(P, r, 74, { R: 0.2, H: 0.24, L: 0.075, W: 0.08, c: GREEN.mid, opt: { segs: 2, shape: (t) => (t < 0.2 ? 0.45 : 1), fold: 0.12 } });
  for (let i = 0; i < 8; i++) {
    const a = r() * 6.283, q = Math.sqrt(r()) * 0.19, t = V(Math.cos(a) * q, 0.3 + r() * 0.08, Math.sin(a) * q); P.stem(V(t.x * 0.4, 0.05, t.z * 0.4), t, 0.0025, GREEN.light);
    for (let k = 0; k < 11; k++) { const d = dirOut(r, 0.6, 1); P.daisy(t.clone().addScaledVector(d, 0.026), d, 0.014, 5, mul(c, 0.75 + r() * 0.45), null, { w: 0.62, cup: 0.1 }); }
  }
}

// --- Gröna växter ------------------------------------------------------------------
const GREENS = {
  // Ormbunke: bågböjda blad med parvisa småblad, 60 cm
  ormbunke: (P, r) => {
    for (let f = 0; f < 11; f++) {
      const a = (f / 11) * 6.283 + r() * 0.4, L = 0.62 + r() * 0.28, lift = 1.5 + r() * 1.3, o = V(Math.cos(a), 0, Math.sin(a)), s = V(-o.z, 0, o.x), c = mul(r() < 0.5 ? GREEN.light : GREEN.mid, 0.85 + r() * 0.4);
      const at = (t) => o.clone().multiplyScalar(L * t * 0.82).add(V(0, L * (lift * 0.42 * t - 0.62 * t * t), 0)); let prev = V(0, 0, 0);
      for (let k = 1; k <= 13; k++) {
        const t = k / 13, p = at(t); P.stem(prev, p, 0.0022, mul(c, 0.7)); prev = p;
        const W = 0.17 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.1)); if (t < 0.16) continue;
        for (const q of [-1, 1]) P.leaf(p, s.clone().multiplyScalar(q).addScaledVector(o, 0.45).add(V(0, -0.12, 0)).normalize(), W, 0.036, c, { segs: 1, shape: () => 1, droop: 0.1, vein: 1.1 });
      }
    }
  },
  // Storbladig växt (en meter hög): långa skaft och breda blad med ljus mittnerv
  storblad: (P, r) => {
    for (let f = 0; f < 11; f++) {
      const a = f * 2.4 + r(), l = 0.12 + (f / 11) * 0.5, h = 0.75 - (f / 11) * 0.42 + r() * 0.12, top = V(Math.cos(a) * l * 0.55, h, Math.sin(a) * l * 0.55); P.stem(V(0, 0, 0), top, 0.007, GREEN.mid);
      P.leaf(top, V(Math.cos(a), 0.75 - f * 0.05, Math.sin(a)).normalize(), 0.46 + r() * 0.16, 0.2 + r() * 0.05, mul(f % 3 ? GREEN.mid : GREEN.light, 0.75 + r() * 0.35), { segs: 7, droop: 0.75, fold: 0.22, vein: 1.9 });
    }
  },
  // Funkia: låg rosett av ribbade blad
  funkia: (P, r) => { for (let f = 0; f < 22; f++) { const a = f * 2.4, e = f / 22; P.leaf(V(Math.cos(a) * 0.03, 0.03, Math.sin(a) * 0.03), V(Math.cos(a), 1.5 - e * 1.1, Math.sin(a)).normalize(), 0.24 + e * 0.12, 0.13, mul(e > 0.5 ? GREEN.grey : GREEN.light, 0.7 + r() * 0.3), { segs: 5, droop: 0.65, fold: 0.3, vein: 1.5 }); } },
  buske: (P, r) => { for (let i = 0; i < 9; i++) P.stem(V(0, 0, 0), dirOut(r, 1.4).multiplyScalar(0.42), 0.005, [0.07, 0.045, 0.025]); mound(P, r, 420, { R: 0.34, H: 0.58, L: 0.075, W: 0.04, c: GREEN.mid }); },
  // Azalea: samma buske med rosa blommor ytterst
  azalea: (P, r) => { mound(P, r, 330, { R: 0.35, H: 0.52, L: 0.06, W: 0.03, c: GREEN.dark }); for (let i = 0; i < 46; i++) { const a = r() * 6.283, e = Math.pow(r(), 0.6) * 1.35, d = V(Math.cos(a) * Math.sin(e), Math.cos(e) + 0.1, Math.sin(a) * Math.sin(e)).normalize(); P.daisy(V(d.x * 0.36, Math.max(0.05, d.y * 0.53), d.z * 0.36), d, 0.034, 5, mul([0.8, 0.16, 0.32], 0.8 + r() * 0.5), null, { w: 0.66, cup: 0.35 }); } },
};
const HEIGHT = { pelargonRod: 0.36, pelargonRosa: 0.36, ringblomma: 0.34, prastkrage: 0.42, lavendel: 0.42, tulpan: 0.42, ormbunke: 0.5, storblad: 0.95, funkia: 0.3, buske: 0.62, azalea: 0.55 };
// Fler sorter läggs till av gardenVeg.js: { namn: [höjd, (P, r) => ...] }
export function addKinds(more) { for (const [k, [h, draw]] of Object.entries(more)) { GREENS[k] = draw; HEIGHT[k] = h; } }
const plantGeo = (kind, v) => cached(`p_${kind}_${v}`, () => { const P = new Plant(HEIGHT[kind]); (FLOWERS[kind] ?? GREENS[kind])(P, rng(kind.length * 131 + kind.charCodeAt(1) * 7 + v)); return P.done(); });

// Bestånd: samma sort står ihop i fält på ett par meter, som en trädgårdsmästare planterar
const patchAt = (x, z, scale, ch) => { const d = patchMap().image.data; return d[((((Math.floor(z / scale * 256)) & 255) << 8) | (Math.floor(x / scale * 256) & 255)) * 4 + ch] / 255; };
const field = (x, z, n, salt) => { const wx = x + (patchAt(x, z, 9, 0) - 0.5) * 3, wz = z + (patchAt(x, z, 9, 1) - 0.5) * 3; return Math.floor(rng(Math.floor(wx / 2.3) * 73 + Math.floor(wz / 2.3) * 151 + salt * 997 + 5e5)() * n); };

// bushes, ferns, flowers: [{x, z, y, s}] med y som växtens fot
export function growBeds(scene, { bushes = [], ferns = [], flowers = [], plants = [] }) {
  if (!scene) return [];
  const r = rng(611), bins = {}, F = Object.keys(FLOWERS);
  const put = (kind, it, k) => { const v = r() < 0.5 ? 0 : 1, s = k * (it.s ?? 1) * (0.85 + r() * 0.3), b = 0.85 + r() * 0.3; (bins[`${kind}|${v}`] ??= []).push({ x: it.x, y: it.y, z: it.z, ry: r() * 6.283, rx: (r() - 0.5) * 0.12, s, h: s * (0.9 + r() * 0.25), c: [b, b * (0.96 + r() * 0.08), b] }); };
  // Tre plantor där det förut stod en papperskula: rabatten ska täcka jorden
  for (const it of flowers) for (let k = 0; k < (it.single ? 1 : 3); k++) { const a = r() * 6.283, d = k ? 0.2 + r() * 0.12 : 0; put(F[field(it.x, it.z, F.length, 1)], { ...it, x: it.x + Math.cos(a) * d, z: it.z + Math.sin(a) * d }, 1.12); }
  for (const it of ferns) { const k = field(it.x, it.z, 3, 2); put(k === 0 ? 'storblad' : k === 1 ? 'ormbunke' : 'funkia', it, 1.05); }
  for (const it of bushes) put(field(it.x, it.z, 3, 3) === 0 ? 'azalea' : 'buske', it, 0.95);
  for (const it of plants) put(it.kind, it, 1); // bestämda sorter
  const soft = plantMaterial('bed', { through: 1.8, sway: 0.35, soft: 0.7, dark: 0.34 });
  return Object.entries(bins).flatMap(([k, list]) => { const [kind, v] = k.split('|'); return patches(scene, plantGeo(kind, +v), soft, list, { cell: 7, far: 48, thin: false, cast: true }); });
}

// --- Gräsmattan ----------------------------------------------------------------------
// clip(x, z): 0 = klippt matta, 1 = invid något som klipparen inte når, < 0 = inget gräs
// thick: hur tätt gräset står, [avstånd från vägen, andel]. tint: strånas färg.
// reach: längre bort från vägen än så växer inget, dit når blicken aldrig
export function growLawn(scene, { size, roadHalf, ground, roadDist, clip, seed = 21, reach = Infinity, thick = [[1.6, 1], [3.2, 0.55], [13, 0.17], [Infinity, 0.06]], tint = [1, 1, 1] }) {
  if (!scene) return [];
  const r = rng(seed), half = size / 2 - 0.6, near = [], rough = [], far = [], small = { daisy: [], clover: [], dandelion: [] };
  const tone = (x, z) => { const a = patchAt(x, z, 23, 2) * 0.6 + patchAt(z, x, 5.1, 0) * 0.4, k = 0.75 + r() * 0.5; return [(0.2 - a * 0.06) * k * tint[0], (0.28 + a * 0.02) * k * tint[1], 0.055 * k * tint[2]]; };
  const step = 0.1;
  for (let x = -half; x < half; x += step) for (let z = -half; z < half; z += step) {
    const px = x + (r() - 0.5) * step * 1.8, pz = z + (r() - 0.5) * step * 1.8, roll = r(), d = roadDist(px, pz) - roadHalf - 0.11;
    if (d < 0 || d > reach || roll > thick.find((t) => d <= t[0])[1]) continue;
    const e = clip(px, pz); if (e < 0) continue;
    const y = ground(px, pz) - 0.004, lush = patchAt(px, pz, 7, 1), o = { x: px, y, z: pz, ry: r() * 6.283, rx: (r() - 0.5) * 0.25, c: tone(px, pz) };
    if (e > 0 && roll < 0.42) rough.push({ ...o, s: 0.9 + r() * 0.5, h: (0.12 + r() * 0.13) * (0.6 + e * 0.4) });
    else if (d > 3.2) far.push({ ...o, s: 1.9, h: 0.05 + lush * 0.03 });
    else near.push({ ...o, s: 0.9 + r() * 0.3, h: 0.042 + lush * 0.036 + (d < 0.13 ? r() * 0.05 : 0) }); // över kanten hänger det längre
    const f = r();
    if (d > 0.15 && d < 11) {
      if (patchAt(px, pz, 8.3, 3) > 0.58 && f < 0.05) small.daisy.push({ ...o, c: [1, 1, 1], s: 0.85 + r() * 0.4, h: 0.8 + r() * 0.5 });
      else if (patchAt(pz, px, 6.7, 2) > 0.6 && f < 0.11) small.clover.push({ ...o, c: [1, 1, 1], s: 0.8 + r() * 0.5, h: 0.8 + r() * 0.4 });
      else if (f > 0.9975) small.dandelion.push({ ...o, c: [1, 1, 1], s: 0.9 + r() * 0.3, h: 0.8 + r() * 0.6 });
    }
  }
  const grass = plantMaterial('lawn', { through: 1.3, sway: 0.7, dark: 0.42 }), bloom = plantMaterial('bed', { through: 1.8, sway: 0.35, soft: 0.7, dark: 0.34 });
  const L3 = [[0, 1], [0.55, 0.85], [1, 0]], T = (k, n, seed_, o) => cached(k, () => tuftGeo(seed_, n, o));
  return [
    ...patches(scene, T('lawnNear', 15, 51, { spread: 0.085, width: 0.0027, lean: 0.8, bend: 0.055, levels: L3 }), grass, near, { cell: 4, far: 15 }),
    ...patches(scene, T('lawnRough', 17, 52, { spread: 0.06, width: 0.0032, lean: 0.9, bend: 0.17 }), grass, rough, { cell: 7, far: 26 }),
    ...patches(scene, T('lawnFar', 16, 53, { spread: 0.16, width: 0.0035, lean: 0.8, bend: 0.05, levels: L3 }), grass, far, { cell: 9, far: 32 }),
    ...Object.entries(small).flatMap(([k, l]) => patches(scene, lawnFlower(k), bloom, l, { cell: 7, far: 24 })),
  ];
}

const lawnFlower = (kind) => cached('lf_' + kind, () => {
  const P = new Plant(0.085), r = rng(kind.length * 17);
  if (kind === 'clover') {
    for (let i = 0; i < 9; i++) { const a = r() * 6.283, q = r() * 0.05, t = V(Math.cos(a) * q, 0.035 + r() * 0.025, Math.sin(a) * q); P.stem(V(t.x * 0.6, 0, t.z * 0.6), t, 0.0009, GREEN.light); for (let k = 0; k < 3; k++) { const g = a + k * 2.094; P.leaf(t, V(Math.cos(g), 0.25, Math.sin(g)).normalize(), 0.015, 0.015, GREEN.light, { segs: 2, shape: (u) => (u ? 1 : 0.2), droop: 0 }); } }
    const t = V(0.01, 0.075, 0); P.stem(V(0, 0, 0), t, 0.001, GREEN.light); for (let k = 0; k < 26; k++) P.leaf(t, dirOut(r, 0.5), 0.011, 0.0045, [0.8, 0.72, 0.68], { segs: 1, shape: () => 1, droop: 0 });
  } else {
    const sun = kind === 'dandelion', t = V(0.006, sun ? 0.085 : 0.07, 0.004), d = V(0.15, 1, 0.1).normalize(); P.stem(V(0, 0, 0), t, sun ? 0.0018 : 0.0011, GREEN.light);
    for (let i = 0; i < 7; i++) P.leaf(V(0, 0.003, 0), dirOut(r, 0.45), sun ? 0.08 : 0.035, sun ? 0.018 : 0.013, GREEN.mid, { segs: 2, droop: 0.3 });
    if (sun) for (const [R, c] of [[0.021, 0.12], [0.015, 0.5], [0.009, 0.9]]) P.daisy(t, d, R, 14, [0.95, 0.62, 0.015], null, { w: 0.22, cup: c });
    else P.daisy(t, d, 0.0125, 16, [0.88, 0.86, 0.85], [0.92, 0.6, 0.03], { w: 0.19, cup: 0.12, eyeR: 0.36 });
  }
  return P.done();
});

// --- Klippta häckar och klot ------------------------------------------------------------
// Skott som sticker ut ur en klippt yta och bryter den raka konturen. pts: [{p, n, s}]
export function growSprigs(scene, pts, { leaf = 'box', cell = 6, far = 24, seed = 31 } = {}) {
  if (!scene || !pts.length) return [];
  const r = rng(seed), t = new THREE.Quaternion();
  const g = cached('sprig_' + leaf, () => {
    const P = new Plant(0.05), q = rng(77), [L, W, n] = leaf === 'box' ? [0.021, 0.013, 13] : [0.075, 0.045, 10];
    for (let i = 0; i < n; i++) { const e = i / n; P.leaf(V((q() - 0.5) * L * 1.6, e * L * 1.5, (q() - 0.5) * L * 1.6), dirOut(q, 0.35 + e), L * (0.8 + q() * 0.4), W, mul(e > 0.6 ? GREEN.light : GREEN.mid, 0.8 + q() * 0.4), { segs: 2, droop: 0.1 }); }
    const G = P.done(); G.attributes.tip.array.fill(0.62); return G; // jämnt ljus: skottet sitter på en yta, inte i marken
  });
  const list = pts.map(({ p, n, s }) => { const k = 0.75 + r() * 0.5; return { x: p.x, y: p.y, z: p.z, q: new THREE.Quaternion().setFromUnitVectors(UP, n).multiply(t.setFromAxisAngle(UP, r() * 6.283)), s: s * (0.8 + r() * 0.5), c: [k, k, k * 0.9] }; });
  return patches(scene, g, plantMaterial('sprig', { through: 1.6, sway: 0.12, soft: 0, dark: 0.3 }), list, { cell, far, cast: false });
}
// Slumpade ytpunkter på en låda (utom undersidan), i världskoordinater
export function boxPoints(H, perM2, r) {
  const out = [], hw = H.w / 2, hd = H.d / 2, m = new THREE.Matrix4().makeRotationY(H.rotY ?? 0).setPosition(H.x, H.y ?? 0, H.z);
  for (const [A, f] of [[H.w * H.d, (u, v) => [V(u * hw, H.h, v * hd), V(0, 1, 0)]], [H.w * H.h, (u, v) => [V(u * hw, H.h * (v + 1) / 2, hd), V(0, 0.3 + r() * 0.9, 1)]], [H.w * H.h, (u, v) => [V(u * hw, H.h * (v + 1) / 2, -hd), V(0, 0.3 + r() * 0.9, -1)]], [H.d * H.h, (u, v) => [V(hw, H.h * (v + 1) / 2, u * hd), V(1, 0.3 + r() * 0.9, 0)]], [H.d * H.h, (u, v) => [V(-hw, H.h * (v + 1) / 2, u * hd), V(-1, 0.3 + r() * 0.9, 0)]]])
    for (let k = 0; k < A * perM2; k++) { const [p, n] = f(r() * 2 - 1, r() * 2 - 1); out.push({ p: p.applyMatrix4(m), n: n.normalize().transformDirection(m), s: 1.25 }); }
  return out;
}
