import { buildSaluhallen } from './saluhallenArt.js';

// ---------------------------------------------------------------------------
// Nivå: Saluhallen. En gammal saluhall av tegel, gjutjärn och glas. Vägen är
// klinkergången mellan stånden: frukt, blommor, ost och kryddor, fisk på is,
// kylrummet och till sist hoppet från lastkajen. Varje avdelning har sitt eget
// golv, sin egen färg och sitt eget ljus.
//
// Genvägen går bakom diskarna: genom lagret, smalt och bland skurhinkar.
// ---------------------------------------------------------------------------

const HZ = 12.6, EX = 18.8, FZ = -13.2, CZ = -10.8, WX = -18.8;
const warm = [1.5, 1.05, 0.6], soft = [0.9, 0.78, 0.6], cold = [0.6, 0.85, 1.2], amber = [1.7, 1.0, 0.42];
const row = (x0, x1, n, z, y, col, r) => Array.from({ length: n }, (_, i) => ({ x: x0 + (x1 - x0) * (i + 0.5) / n, y, z, col, r }));
const green = ['lacquer', 0x2f4a3c];

export const ROOMS = [
  { id: 'frukt', x0: -23, x1: 9, z0: 7, z1: 17, H: 4.6, wall: ['brick', 0xb0583c], dado: ['tile', 0xffffff, 1.2], trim: green, floor: ['slab', 0xb8a890], ceil: null, amb: [0.62, 0.58, 0.54], lamps: row(-23, 9, 4, HZ, 3.0, warm, 2.8) },
  { id: 'blom', x0: 9, x1: 23, z0: 7, z1: 17, H: 4.6, wall: ['brick', 0xd9b8a8], dado: ['tile', 0xffffff, 1.2], trim: green, floor: ['slab', 0xb0b4a4], ceil: null, amb: [0.8, 0.76, 0.76], lamps: row(9, 23, 2, 11.4, 3.0, soft, 3) },
  { id: 'ost', x0: 9, x1: 23, z0: -7, z1: 7, H: 3.6, wall: ['render', 0xd9a24e], dado: ['wood', 0x5a3620, 1.1], trim: ['wood', 0x4a2c1a], floor: ['slab', 0x9a8468], ceil: ['wall', 0xd8bc88], amb: [0.42, 0.35, 0.27], lamps: [{ x: 17.6, y: 2.4, z: 4, col: amber, r: 2.6 }, { x: 15.2, y: 2.4, z: -1, col: amber, r: 2.6 }, { x: 18, y: 2.4, z: -5.4, col: amber, r: 2.4 }, { x: 11, y: 2.2, z: 2, col: amber, r: 2.2 }] },
  { id: 'fisk', x0: -6, x1: 23, z0: -17, z1: -7, H: 4.2, wall: ['tile', 0xffffff], dado: ['tile', 0x9fd0d4, 1.3], trim: ['lacquer', 0x2f5f74], floor: ['slab', 0x9aa8aa], ceil: null, amb: [0.66, 0.78, 0.84], lamps: row(-6, 23, 4, -12.6, 2.8, [0.75, 0.95, 1.05], 2.8) },
  { id: 'kyl', x0: -23, x1: -6, z0: -17, z1: -7, H: 3.2, wall: ['steel', 0xb9c6d0], dado: ['steel', 0x9fb0be, 0.5], trim: ['steel', 0x8a98a4], floor: ['plate', 0x8f9ca8], ceil: ['wall', 0xb9d0e2], amb: [0.36, 0.5, 0.72], lamps: row(-23, -6, 3, -10.8, 2.7, cold, 2.6) },
  { id: 'last', x0: -23, x1: -9, z0: -7, z1: 7, H: 4.2, wall: ['concwall', 0xb9b2a4], dado: ['concwall', 0xd0a83a, 0.9], trim: ['steel', 0x7a7a74], floor: ['concrete', 0xa09c92], ceil: null, amb: [0.74, 0.72, 0.68], lamps: [{ x: WX, y: 3, z: 0, col: soft, r: 3.4 }] },
  { id: 'bakom', x0: -9, x1: 9, z0: -7, z1: 7, H: 3.0, wall: ['concwall', 0x8e8a80], trim: ['lacquer', 0x5a5850], floor: ['concrete', 0x7c786e], ceil: ['wall', 0x8a867c], amb: [0.36, 0.35, 0.34], lamps: [{ x: -2.4, y: 2.4, z: -3, col: soft, r: 2.6 }, { x: -5, y: 2.4, z: 3, col: soft, r: 2.6 }] },
];
export const WINDOWS = [
  ...[-19, -13, -7, -1, 5].map((at) => ({ along: 'x', c: 17, at, w: 2.2, h: 2.0, y: 2.0 })), ...[13, 19].map((at) => ({ along: 'x', c: 17, at, w: 2.2, h: 2.0, y: 2.0 })), { along: 'z', c: 23, at: 12, w: 2.4, h: 2.0, y: 2.0 },
  ...[1, 8, 15].map((at) => ({ along: 'x', c: -17, at, w: 2.0, h: 1.6, y: 2.0 })),
];
export const KEYS = { HZ, EX, FZ, CZ, WX, dock: { up: -8.4, top: -13.2, lip: -4.2, land: -3.0 } };

export const saluhallen = {
  id: 'saluhallen',
  name: 'Saluhallen',
  layout: 1,
  laps: 3,
  indoor: { x0: -23, x1: 23, z0: -17, z1: 17, H: 4.2 },
  framed: 0.9,
  sky: 0xcfe0ea,
  fog: { near: 60, far: 240, color: 0xd6dfe0 },
  skyDome: { top: 0x4f8fd6, horizon: 0xdbe7e4, cloud: 0xfffaf0, cloudShade: 0xb4c0c8, coverage: 0.42 },
  lighting: {
    sun: { color: 0xffe0b4, intensity: 5.2, offset: [7, 15, 9] },
    hemi: { sky: 0xeaf0f2, ground: 0xa88a6c, intensity: 1.35 },
    shadow: { at: [0, 0], range: 30, size: 3072 }, exposure: 1.0, envIntensity: 0.45,
  },
  look: { ao: 0, contrast: 1.12, saturation: 1.04, bloom: 0.3, vignette: 0.22, sharpen: 0.1 },
  floor: { size: 60 },
  trackTheme: { covered: true, ownEdges: true, road: '#b5563a', lineLift: 0.014 },
  evening: {
    look: { ao: 0, contrast: 1.12, bloom: 0.42, warmth: 0.02 },
    lighting: { sun: { color: 0x9fb4ff, intensity: 0.7, offset: [7, 15, 9] }, hemi: { sky: 0xffe0bc, ground: 0x7a5a3c, intensity: 0.95 }, exposure: 1.0, envIntensity: 0.24, envFromSky: false, shadow: { at: [0, 0], range: 30, size: 3072 } },
  },
  track: {
    scale: 1, roadHalf: 1.65, spacing: 0.6, checkpoints: 14, lineMargin: 0.55, freeRoam: true, checkpointHalf: 2.4,
    barrierHeight: 0.13, barrierThick: 0.08,
    start: { x: -11, z: HZ },
    corners: [
      { x: 6, z: HZ, r: 7 }, { x: 12, z: 10.4, r: 6 }, { x: EX, z: 10.4, r: 3.6 }, { x: EX, z: 3.6, r: 4 }, { x: 14.6, z: -1.1, r: 3.8 }, { x: 18.7, z: -5.5, r: 4 },
      { x: 18.7, z: FZ, r: 3.6 }, { x: 8.5, z: FZ, r: 7 }, { x: 1.5, z: CZ, r: 7 }, { x: WX, z: CZ, r: 3.7 }, { x: WX, z: HZ, r: 3.7 },
    ],
    // Kylrummets lastramp upp till kajen, sedan rakt ut över kanten
    elevation: [{ at: [KEYS.dock.up, CZ], y: 0 }, { at: [KEYS.dock.top, CZ], y: 0.45, linear: true }, { at: [WX, KEYS.dock.lip], y: 0.45 }, { at: [WX, KEYS.dock.land], y: 0 }],
    gaps: [{ from: [WX, KEYS.dock.lip], to: [WX, KEYS.dock.land] }],
    airZones: [{ from: [WX, -7], to: [WX, 2] }],
    shortcuts: [{ from: [4.2, -12.2], to: [WX, 7.4], via: [[-1.6, -8.6], [-4.6, 2.0], [-14, 3.2]], r: 5, roadHalf: 1.3, ai: 0.25, freeRoam: true }],
  },
  statics: [],
  props: [
    { kind: 'ball', at: 0.14, lateral: 1.3, color: 0xe88a2a }, { kind: 'ball', at: 0.142, lateral: 1.0, along: 0.5, color: 0xe88a2a }, { kind: 'carton', at: 0.83, lateral: 1.3 }, { kind: 'carton', at: 0.83, lateral: 1.3, up: 1 }, { kind: 'can', at: 0.36, lateral: -1.4, color: 0xc99a3a },
  ],
  environment({ scene, world, RAPIER, track }) { return buildSaluhallen({ scene, world, RAPIER, track, night: this.night }); },
};
