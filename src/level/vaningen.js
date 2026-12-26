import { buildVaningen } from './vaningenArt.js';

// ---------------------------------------------------------------------------
// Nivå: Våningen. En sekelskiftesvåning i riktig skala, där man kör genom rum
// efter rum: den långa hallmattan, barnkammarens vägmatta, sovrummet med kojan
// av lakan, biblioteket, det smala köket och matsalen där vägen går in under
// kalasborden. Rummet är vägen: möbler och saker står kant i kant längs båda
// sidor, och varje rum har sitt eget golv och sitt eget ljus.
//
// Genvägen går rakt fram ur biblioteket: genom badrummet, där golvet är halt.
// ---------------------------------------------------------------------------

const HZ = 14, EX = 18.8, BX = 12.4, NZ = -13.4, LX = 0.6, KZ = -6.6, KX = -12.2, WX = -19.4;
const warm = [1.5, 1.05, 0.62], soft = [1.0, 0.86, 0.66], cool = [0.72, 0.86, 1.05];
const row = (x0, x1, n, z, y, col, r) => Array.from({ length: n }, (_, i) => ({ x: x0 + (x1 - x0) * (i + 0.5) / n, y, z, col, r }));

export const ROOMS = [
  { id: 'hall', x0: -23, x1: 23, z0: 11, z1: 17, H: 3.1, wall: ['stripes', 0xd9c7a0], dado: ['dado', 0x4d5f50, 1.05], trim: ['lacquer', 0x46584a], floor: ['parquet', 0xffffff], ceil: ['wall', 0xe9e2d2], amb: [0.5, 0.46, 0.42], lamps: row(-23, 23, 6, HZ, 2.5, warm, 2.6) },
  { id: 'barn', x0: 9, x1: 23, z0: -3, z1: 11, H: 3.1, wall: ['stars', 0x9cc0d8], dado: ['dado', 0xe6e2d6, 0.95], floor: ['parquet', 0xffffff], ceil: ['wall', 0xf0ede4], amb: [0.72, 0.8, 0.88], lamps: [{ x: 16, y: 2.4, z: 4, col: soft, r: 3.6 }, { x: 22, y: 1.8, z: 4, col: cool, r: 4 }] },
  { id: 'sovrum', x0: 9, x1: 23, z0: -17, z1: -3, H: 3.1, wall: ['damask', 0x6d5672], dado: ['dado', 0x574a5e, 0.95], trim: ['lacquer', 0xcfc3c6], floor: ['parquet', 0xffffff], ceil: ['wall', 0xd9cfd4], amb: [0.4, 0.35, 0.46], lamps: [{ x: 12.4, y: 1.0, z: -7.6, col: [1.7, 0.95, 0.5], r: 2 }, { x: 16.5, y: 1.4, z: -15.5, col: warm, r: 2.4 }, { x: 11, y: 1.6, z: -13.5, col: warm, r: 2.2 }] },
  { id: 'bibliotek', x0: -8, x1: 9, z0: -17, z1: -3, H: 3.1, wall: ['damask', 0x35523f], dado: ['dado', 0x4a2c1c, 1.05], trim: ['lacquer', 0x4a2c1c], floor: ['parquet', 0xffffff], ceil: ['wall', 0xcfc2a6], amb: [0.42, 0.38, 0.32], lamps: [{ x: 5, y: 2.3, z: -13.4, col: warm, r: 2.7 }, { x: -1, y: 2.3, z: -12.6, col: warm, r: 2.5 }, { x: 0.6, y: 2.3, z: -7.5, col: warm, r: 2.5 }, { x: -5.5, y: 2.3, z: KZ, col: warm, r: 2.3 }] },
  { id: 'kok', x0: -23, x1: -8, z0: -17, z1: -3, H: 3.1, wall: ['wall', 0xe7dcc0], dado: ['tile', 0xffffff, 1.35], floor: ['chess', 0xffffff], ceil: ['wall', 0xf0eadb], amb: [0.78, 0.74, 0.64], lamps: [{ x: -15.6, y: 2.2, z: -10, col: soft, r: 3.6 }, { x: -20, y: 2.2, z: -14, col: soft, r: 2.8 }, { x: -11, y: 2.2, z: -5.5, col: soft, r: 2.6 }] },
  { id: 'matsal', x0: -23, x1: -8, z0: -3, z1: 11, H: 3.1, wall: ['damask', 0xa8543a], dado: ['dado', 0xd8cdb6, 0.95], trim: ['lacquer', 0xded3bc], floor: ['parquet', 0xffffff], ceil: ['wall', 0xe9dcc4], amb: [0.5, 0.42, 0.36], lamps: [{ x: WX, y: 1.7, z: 1.2, col: [1.9, 1.3, 0.75], r: 2.3 }, { x: -15, y: 2.2, z: 6.5, col: warm, r: 2.8 }, { x: WX, y: 2.3, z: 8, col: warm, r: 2.4 }] },
  { id: 'bad', x0: -8, x1: 9, z0: -3, z1: 11, H: 3.1, wall: ['wall', 0xb9d3cf], dado: ['tile', 0xffffff, 1.65], floor: ['hex', 0xffffff], ceil: ['wall', 0xf2f2ec], amb: [0.78, 0.86, 0.9], lamps: [{ x: 0.6, y: 2.4, z: 2, col: cool, r: 3.4 }, { x: -5, y: 2.4, z: 5.4, col: cool, r: 2.8 }] },
];
// Fönstren ut mot gatan och gården
export const WINDOWS = [
  ...[-15, -5, 5].map((at) => ({ along: 'x', c: 17, at, w: 1.4, h: 1.7, y: 0.95 })),
  ...[1, 7].map((at) => ({ along: 'z', c: 23, at, w: 1.6, h: 1.8, y: 0.8 })), { along: 'z', c: 23, at: -9, w: 1.4, h: 1.7, y: 0.9 },
  ...[-20.5, -11].map((at) => ({ along: 'x', c: -17, at, w: 1.3, h: 1.3, y: 1.5 })), { along: 'x', c: -17, at: 5, w: 1.3, h: 1.7, y: 1.0 }, { along: 'z', c: -23, at: 5.6, w: 1.5, h: 1.8, y: 0.9 },
];
export const KEYS = { HZ, EX, BX, NZ, LX, KZ, KX, WX, tables: [-0.6, 1.2, 3.0], fort: [-9.6, -5.4], jump: { up: 0.2, lip: 5.2, land: 6.1, down: 11.2 } };
const BOUNDS = { x0: -23, x1: 23, z0: -17, z1: 17, H: 3.1 };

export const vaningen = {
  id: 'vaningen',
  name: 'Våningen',
  layout: 1,
  laps: 3,
  indoor: BOUNDS,
  framed: 0.93, // minsta andel av vägkanten som har något fast bredvid sig (testas)
  sky: 0xdfe7e2,
  fog: { near: 60, far: 240, color: 0xd9e2dc },
  skyDome: { top: 0x4f8fd6, horizon: 0xdbe7e4, cloud: 0xfffaf0, cloudShade: 0xb4c0c8, coverage: 0.42 },
  lighting: {
    sun: { color: 0xffdcae, intensity: 6.5, offset: [9, 13, 16] },
    hemi: { sky: 0xf6efe4, ground: 0xb89a78, intensity: 1.45 },
    shadow: { at: [0, 0], range: 30, size: 3072 }, exposure: 1.0, envIntensity: 0.42,
  },
  look: { ao: 0, contrast: 1.12, saturation: 1.0, bloom: 0.3, vignette: 0.22, sharpen: 0.1 },
  floor: { size: 60 },
  trackTheme: { covered: true, ownEdges: true, road: '#7a2a24', lineLift: 0.014 },
  evening: {
    look: { ao: 0, contrast: 1.12, bloom: 0.42, warmth: 0.02 },
    lighting: { sun: { color: 0x9fb4ff, intensity: 0.7, offset: [9, 13, 16] }, hemi: { sky: 0xffdfb8, ground: 0x7a5a3c, intensity: 0.95 }, exposure: 1.0, envIntensity: 0.24, envFromSky: false, shadow: { at: [0, 0], range: 30, size: 3072 } },
  },
  track: {
    scale: 1, roadHalf: 1.6, spacing: 0.6, checkpoints: 14, lineMargin: 0.55, freeRoam: true, checkpointHalf: 2.4,
    barrierHeight: 0.13, barrierThick: 0.08,
    start: { x: -9.5, z: HZ },
    corners: [
      { x: EX, z: HZ, r: 3.7 }, { x: EX, z: 5.6, r: 3.4 }, { x: BX, z: 1.4, r: 3.4 }, { x: BX, z: NZ, r: 3.6 },
      { x: LX, z: NZ, r: 3.5 }, { x: LX, z: KZ, r: 3.3 }, { x: KX, z: KZ, r: 3.3 }, { x: KX, z: NZ, r: 3.4 },
      { x: WX, z: NZ, r: 3.5 }, { x: WX, z: HZ, r: 3.7 },
    ],
    // Hoppet i hallen: en bräda på bokstaplar, glapp, och en till att landa på
    elevation: [{ at: [KEYS.jump.up, HZ], y: 0 }, { at: [KEYS.jump.lip, HZ], y: 0.44, linear: true }, { at: [KEYS.jump.land, HZ], y: 0.36, linear: true }, { at: [KEYS.jump.down, HZ], y: 0, linear: true }],
    gaps: [{ from: [KEYS.jump.lip, HZ], to: [KEYS.jump.land, HZ] }],
    airZones: [{ from: [KEYS.jump.up, HZ], to: [KEYS.jump.down, HZ] }],
    shortcuts: [{ from: [LX, -9.4], to: [WX, 8.2], via: [[LX, 5.2], [WX + 0.4, 5.2]], r: 3.4, roadHalf: 1.35, ai: 0.25, freeRoam: true }],
  },
  statics: [],
  props: [
    { kind: 'block', at: 0.27, lateral: 1.3, color: 0xd8432f }, { kind: 'block', at: 0.272, lateral: 1.05, along: 0.4, color: 0x2f6fc0 }, { kind: 'block', at: 0.29, lateral: -1.3, color: 0xf0b92e },
    { kind: 'ball', at: 0.31, lateral: -1.3, color: 0xe0503a }, { kind: 'can', at: 0.66, lateral: 1.35, color: 0xb9402e },
  ],
  environment({ scene, world, RAPIER, track }) { return buildVaningen({ scene, world, RAPIER, track, night: this.night }); },
};
