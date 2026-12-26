import { buildLeksaksaffaren } from './leksaksaffarenArt.js';

// ---------------------------------------------------------------------------
// Nivå: Leksaksaffären. En gammal leksakshandel efter stängning: stora gången
// mellan hyllor med plåtrobotar, nallehörnan, klossborgen med hopp från
// vindbryggan, tåghallen, dockgatan med tända fönster och packrummet.
//
// Genvägen viker av i tåghallen och går i slalom mellan benen under tågbordet.
// ---------------------------------------------------------------------------

const Z = 12.6, EX = 18.4, NZ = -13, WX = -19.2;
const lamp = (x, y, z, col, r = 3, kind = 'none') => ({ x, y, z, col, r, kind });
const warm = [2.0, 1.35, 0.72], soft = [1.9, 1.3, 1.0], day = [1.9, 1.6, 1.0], blue = [0.75, 0.9, 1.5], rose = [1.8, 1.15, 1.1], work = [1.7, 1.5, 1.15];
export const ROOMS = [
  { id: 'gang', x0: -23.5, x1: 5.6, z0: 6, z1: 17, H: 4.6, wall: ['wall', 0x35584a], dado: ['wood', 0x6a4228, 1.1], trim: ['wood', 0x5a3620], floor: ['parquet', 0xc49a70], ceil: ['wall', 0x8a7c64], amb: [0.36, 0.31, 0.27], lamps: [-20.5, -14.5, -8.5, -2.5, 3.4].flatMap((x, k) => [lamp(x, 3.1, 12.4 + (k % 2 ? 0.6 : -0.6), warm, 3.4, 'opal')]).concat([lamp(-17.5, 2.6, 8, warm, 2.4), lamp(-6, 2.6, 16, warm, 2.4), lamp(-11, 2.6, 8.4, warm, 2.4)]) },
  { id: 'nalle', x0: 5.6, x1: 23.5, z0: 6, z1: 17, H: 4.2, wall: ['wall', 0xd89a8c], dado: ['lacquer', 0xe8dcc8, 0.9], trim: ['lacquer', 0xe8dcc8], floor: ['parquet', 0xd8b48c], ceil: ['wall', 0xd8c4b4], amb: [0.42, 0.35, 0.32], lamps: [lamp(8.4, 2.9, 13.2, soft, 3.2, 'opal'), lamp(13.6, 2.9, 8.2, soft, 3.2, 'opal'), lamp(14.4, 2.9, 14.8, soft, 3.2, 'opal'), lamp(20.8, 2.9, 11.2, soft, 3.2, 'opal')] },
  { id: 'borg', x0: 12, x1: 23.5, z0: -8, z1: 6, H: 5.2, wall: ['wall', 0xd8b04c], dado: ['lacquer', 0x9a3428, 0.8], trim: ['lacquer', 0xf0e4c8], floor: ['plank', 0xc8a878], ceil: ['wall', 0xe0d4b8], amb: [0.44, 0.38, 0.28], lamps: [lamp(14.2, 3.6, 3, day, 3.2, 'opal'), lamp(22, 3.6, -0.6, day, 3.2, 'opal'), lamp(14.4, 3.6, -4.4, day, 3.2, 'opal'), lamp(EX, 1.4, 1.2, [1.2, 0.8, 0.4], 2.2)] },
  { id: 'tag', x0: -7.4, x1: 23.5, z0: -17, z1: -8, H: 4.8, wall: ['wall', 0x34507c], dado: ['wood', 0x6a4a30, 1.0], trim: ['wood', 0x4a3220], floor: ['parquet', 0xa88868], ceil: ['wall', 0x2c4068], amb: [0.44, 0.46, 0.56], lamps: [lamp(21, 2.8, -15, warm, 3, 'opal'), lamp(13.4, 3, -10.2, blue, 3), lamp(8, 2.8, -16, warm, 3, 'opal'), lamp(1, 3, -14.4, warm, 3, 'opal'), lamp(-3.6, 3, -10, blue, 3)] },
  { id: 'dock', x0: -23.5, x1: -7.4, z0: -17, z1: -6.6, H: 4.2, wall: ['wall', 0x9a7ca8], dado: ['lacquer', 0xe4d8e0, 0.9], trim: ['lacquer', 0xe4d8e0], floor: ['slab', 0xa89ca4], ceil: ['wall', 0x5a4a74], amb: [0.36, 0.32, 0.42], lamps: [lamp(-9.4, 1.9, -11, rose, 2.8, 'gas'), lamp(-13.6, 1.9, -15.4, rose, 2.8, 'gas'), lamp(-16.4, 1.9, -10.6, rose, 2.8, 'gas'), lamp(-21.6, 1.9, -14.8, rose, 2.8, 'gas'), lamp(-21.8, 1.9, -8.2, rose, 2.8, 'gas')] },
  { id: 'pack', x0: -23.5, x1: -7.4, z0: -6.6, z1: 6, H: 3.6, wall: ['render', 0xb8ae98], dado: ['plankwall', 0x5e7078, 1.1], trim: ['wood', 0x4a4038], floor: ['concrete', 0x9a9488], ceil: ['render', 0xb0a898], amb: [0.42, 0.4, 0.36], lamps: [[-21.8, -3.6], [-15.6, -3.8], [-20.6, 0.6], [-10, 1.6], [-15.4, 4.2]].map(([x, z]) => lamp(x, 2.4, z, work, 2.8, 'bell')) },
  { id: 'bord', x0: -7.4, x1: 4.8, z0: -8, z1: 4, H: 3.6, wall: ['wall', 0x3a6a5c], dado: ['wood', 0x6a4a30, 1.0], trim: ['wood', 0x4a3220], floor: ['parquet', 0x9a7a5c], ceil: ['wall', 0x8a8a7c], amb: [0.38, 0.38, 0.34], lamps: [lamp(-3.6, 2.7, -5.2, warm, 2.6, 'opal'), lamp(1.2, 2.7, -0.4, warm, 2.6, 'opal'), lamp(1.4, 0.9, -4.6, [1.3, 0.95, 0.55], 2.2), lamp(-3.8, 0.9, -1.4, [1.3, 0.95, 0.55], 2.2)] },
];
// castle: borgen står över vägen. up, lip, land: vindbryggan och hoppet över vallgraven
export const KEYS = { Z, EX, NZ, WX, castle: { x: EX, front: 4.3, back: -5.4, up: 3.6, lip: 0.9, land: -0.9, h: 0.36 }, bridge: [11.4, -13.9], table: { x0: -6.4, x1: 3.4, z0: -7, z1: 1.8, H: 1.3 }, legs: [[-6.1, -6.7], [3.1, -6.7], [3.1, 1.5], [-6.1, 1.5], [-2.4, -4.6], [-1.4, 1.5], [-1.6, -6.7], [1.9, -1.6], [-6.1, -3.4]] };
const { castle: B } = KEYS;

export const leksaksaffaren = {
  id: 'leksaksaffaren', name: 'Leksaksaffären', layout: 3, laps: 3,
  indoor: { x0: -23.5, x1: 23.5, z0: -17, z1: 17, H: 4.2 }, framed: 0.9,
  sky: 0x10142c, fog: { near: 60, far: 240, color: 0x181a30 }, skyDome: { top: 0x0a1030, horizon: 0x2a3560, cloud: 0x2a3050, cloudShade: 0x141830, coverage: 0.3 },
  lighting: { sun: { color: 0xa8b4ff, intensity: 0.6, offset: [-8, 14, 9] }, hemi: { sky: 0xffeedd, ground: 0x7a6250, intensity: 1.0 }, exposure: 1.05, envIntensity: 0.3, envFromSky: false, shadow: { at: [0, 0], range: 30, size: 3072 } },
  look: { ao: 0, contrast: 1.12, saturation: 1.05, bloom: 0.4, vignette: 0.24, sharpen: 0.1 },
  floor: { size: 60 }, trackTheme: { covered: true, ownEdges: true, road: '#7a4a2a', lineLift: 0.014 },
  track: {
    scale: 1, roadHalf: 1.65, spacing: 0.6, checkpoints: 14, lineMargin: 0.55, freeRoam: true, checkpointHalf: 2.4, barrierHeight: 0.13, barrierThick: 0.08,
    start: { x: -10.5, z: Z },
    corners: [
      { x: 4.4, z: Z, r: 5 }, { x: 10.4, z: 9.6, r: 4.6 }, { x: EX, z: 13.4, r: 3.6 }, { x: EX, z: NZ, r: 3.6 },
      { x: 10, z: -14.4, r: 5 }, { x: 3.2, z: -11, r: 4.6 }, { x: -4.4, z: -14, r: 5 }, { x: WX, z: NZ, r: 3.8 },
      { x: WX, z: -5, r: 3.8 }, { x: -12, z: -0.9, r: 3.8 }, { x: WX, z: 3.6, r: 3.8 }, { x: WX, z: Z, r: 3.6 },
    ],
    elevation: [{ at: [EX, B.up], y: 0 }, { at: [EX, B.lip], y: B.h, linear: true }, { at: [EX, B.land], y: 0 }],
    gaps: [{ from: [EX, B.lip], to: [EX, B.land] }],
    airZones: [{ from: [EX, B.up], to: [EX, -7] }],
    aiLimit: [{ from: [EX, 4], to: [EX, -9], max: 7 }], // annars hinner de snabbaste inte bromsa före kurvan in i tåghallen
    shortcuts: [{ from: [6.4, -12.7], to: [-15, 0.9], via: [[1.4, -8.6], [-0.4, -4.2], [-4, -1.4], [-9.6, -0.2]], r: 2.4, roadHalf: 1.15, ai: 0.25, freeRoam: true, aiSpeed: 6 }],
  },
  statics: [],
  props: [{ kind: 'ball', at: 0.12, lateral: 1.2, color: 0xd83a2a }, { kind: 'ball', at: 0.56, lateral: -1.25, color: 0x2a7ac8 }, { kind: 'carton', at: 0.86, lateral: 1.25 }],
  environment({ scene, world, RAPIER, track }) { return buildLeksaksaffaren({ scene, world, RAPIER, track, night: true }); },
};
