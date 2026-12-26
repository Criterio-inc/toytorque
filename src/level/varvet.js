import { buildVarvet } from './varvetArt.js';

// ---------------------------------------------------------------------------
// Nivå: Varvet. Ett träbåtsvarv vid vattnet i låg sol: båthuset, ut på bryggan
// med hopp från landgången, uppför slipen, in i varvshallen under ett skrov på
// stöttor, segelloftet bland vita segel och nätboden.
//
// Genvägen går över flytbryggan, som är smal och ligger i vågor.
// ---------------------------------------------------------------------------

const Z = 14, WX = -19.6, SX = 19.6, HZ = -13.2, PX = 6.6, sun = [1.9, 1.35, 0.75], glow = [1.8, 1.25, 0.7];
export const ROOMS = [
  { id: 'bathus', x0: -23, x1: 2, z0: 9, z1: 17, H: 3.5, roof: 2.3, wall: ['boards', 0x8c4436], trim: null, floor: ['plank', 0x7a6a58], ceil: null, amb: [0.5, 0.45, 0.4], lamps: [{ x: 1.2, y: 1.8, z: Z, col: sun, r: 4.5 }, ...[-20, -14, -8, -3].map((x) => ({ x, y: 3.2, z: 13, col: glow, r: 2.8, bulb: true }))] },
  { id: 'brygga', x0: 2, x1: 23, z0: 9, z1: 17, H: 3, floor: ['plank', 0x94887a], ceil: null, amb: [0.86, 0.82, 0.76], lamps: [], out: true },
  { id: 'slip', x0: 14, x1: 23, z0: -7, z1: 9, H: 3, floor: ['concrete', 0x9c968a], ceil: null, amb: [0.86, 0.82, 0.76], lamps: [], out: true },
  { id: 'bassang', x0: -13, x1: 14, z0: -7, z1: 9, H: 3, floor: null, ceil: null, amb: [0.86, 0.82, 0.76], lamps: [], out: true },
  { id: 'hall', x0: -7, x1: 23, z0: -17, z1: -7, H: 4.4, roof: 2.4, wall: ['boards', 0x9a7a4c], trim: null, floor: ['plank', 0x8a7250], ceil: null, amb: [0.48, 0.42, 0.36], lamps: [-4, 1.5, 7, 12.5, 18.5].flatMap((x) => [{ x, y: 3.6, z: -9.6, col: glow, r: 3, bulb: true }, { x: x + 1.4, y: 3.6, z: -15.6, col: glow, r: 3, bulb: true }]) },
  { id: 'loft', x0: -23, x1: -7, z0: -17, z1: -7, H: 3.4, wall: ['boards', 0xd8d4c4], trim: null, floor: ['plank', 0xb09468], ceil: ['plankwall', 0xc8bca0], amb: [0.6, 0.6, 0.58], lamps: [[-20.6, -8.6], [-14.4, -13.6], [-10, -8.8], [-20.6, -15.2]].map(([x, z]) => ({ x, y: 2.8, z, col: [1.5, 1.35, 1.1], r: 3, bulb: true })) },
  { id: 'natbod', x0: -23, x1: -13, z0: -7, z1: 9, H: 3.2, wall: ['boards', 0x4a7078], trim: null, floor: ['plank', 0x74695c], ceil: ['plankwall', 0x7a6a54], amb: [0.44, 0.44, 0.42], lamps: [[-21.6, -4], [-14.6, -3], [-21.6, 1.6], [-14.6, 3.6], [-18.4, 7.8]].map(([x, z]) => ({ x, y: 2.6, z, col: glow, r: 2.7, bulb: true })) },
];
export const KEYS = { WX, HZ, Z, SX, PX, plank: { up: 7.4, lip: 10.6, land: 11.9, h: 0.42 }, slip: { up: 7.6, top: 2.2, back: -0.4, down: -6.2, h: 0.5 }, ship: { x: 11.8, z: HZ, L: 7.8 }, boat: [-6.6, 10.75] };
const { plank: P, slip: S } = KEYS;
export const WINDOWS = [...[-20, -15, -9.6, -4].map((at) => ({ along: 'x', c: 17, at, w: 1.0, h: 0.9, y: 1.7 })), ...[-19, -12].map((at) => ({ along: 'x', c: -17, at, w: 1.4, h: 1.3, y: 1.3 })), ...[-3, 3, 9, 15].map((at) => ({ along: 'x', c: -17, at, w: 1.5, h: 1.2, y: 2.3 })), ...[-3.6, 4.6].map((at) => ({ along: 'z', c: -23, at, w: 0.9, h: 0.8, y: 1.7 }))];

export const varvet = {
  id: 'varvet', name: 'Varvet', layout: 1, laps: 3,
  indoor: { x0: -23, x1: 23, z0: -17, z1: 17, H: 4 }, framed: 0.88,
  sky: 0xf2d2a0, fog: { near: 80, far: 420, color: 0xf2d2a4 },
  skyDome: { top: 0x4a90cc, horizon: 0xffd49a, cloud: 0xfff4e2, cloudShade: 0xe0c0a8, coverage: 0.3 },
  lighting: { sun: { color: 0xffd090, intensity: 3.8, offset: [13, 10, 7] }, hemi: { sky: 0xf0ecdf, ground: 0x8a7a68, intensity: 1.3 }, exposure: 1.0, envIntensity: 0.45, shadow: { at: [0, 0], range: 30, size: 4096 } },
  look: { ao: 0, contrast: 1.12, saturation: 1.04, bloom: 0.32, vignette: 0.22, sharpen: 0.1 },
  evening: {
    sky: 0x1a2440, fog: { near: 60, far: 260, color: 0x22304c }, skyDome: { top: 0x101a3c, horizon: 0x6a5a78, cloud: 0x4a4a6a, cloudShade: 0x20243c, coverage: 0.35 },
    look: { ao: 0, contrast: 1.12, bloom: 0.42, warmth: 0.02 },
    lighting: { sun: { color: 0x9fb4ff, intensity: 0.9, offset: [13, 14, 7] }, hemi: { sky: 0xffe2c0, ground: 0x6a5c4c, intensity: 0.95 }, exposure: 1.0, envIntensity: 0.28, envFromSky: false, shadow: { at: [0, 0], range: 30, size: 3072 } },
  },
  floor: { size: 60 }, trackTheme: { covered: true, ownEdges: true, road: '#8a7a66', lineLift: 0.014 },
  track: {
    scale: 1, roadHalf: 1.65, spacing: 0.6, checkpoints: 14, lineMargin: 0.55, freeRoam: true, checkpointHalf: 2.4, barrierHeight: 0.13, barrierThick: 0.08,
    aiLimit: [{ from: [4, Z], to: [14, Z], max: 8.5 }], // de snabbaste bilarna flög annars ut i kurvan efter landgången
    start: { x: -11, z: Z },
    corners: [
      { x: SX, z: Z, r: 3.8 }, { x: SX, z: HZ, r: 3.8 }, { x: -5.4, z: HZ, r: 5 }, { x: -10.6, z: -10.2, r: 5 }, { x: WX, z: -10.2, r: 3.6 },
      { x: WX, z: -4.4, r: 4 }, { x: -16.4, z: 0, r: 4 }, { x: WX, z: 4.4, r: 4 }, { x: WX, z: Z, r: 3.8 },
    ],
    elevation: [{ at: [P.up, Z], y: 0 }, { at: [P.lip, Z], y: P.h, linear: true }, { at: [P.land, Z], y: 0 }, { at: [SX, S.up], y: 0 }, { at: [SX, S.top], y: S.h, linear: true }, { at: [SX, S.back], y: S.h }, { at: [SX, S.down], y: 0, linear: true }],
    gaps: [{ from: [P.lip, Z], to: [P.land, Z] }],
    airZones: [{ from: [P.up, Z], to: [15.4, Z] }, { from: [SX, S.top], to: [SX, -7] }],
    shortcuts: [{ from: [2.6, Z], to: [1.8, HZ], via: [[PX, Z], [PX, -11.6]], r: 3.2, roadHalf: 1.25, ai: 0.25, freeRoam: true, aiSpeed: 12, aiSlow: [{ at: [PX, -8], r: 3, speed: 7 }],
      elevation: [[8.7, 0], [7.4, -0.12], [5.2, -0.05], [3.2, -0.12], [1.0, -0.05], [-1.2, -0.12], [-3.4, -0.05], [-5.4, -0.12], [-6.6, 0]].map(([z, y]) => ({ at: [PX, z], y })) }],
  },
  statics: [],
  props: [{ kind: 'ball', at: 0.12, lateral: 1.3, color: 0xd8602c }, { kind: 'ball', at: 0.123, lateral: 1.0, color: 0xd8602c }, { kind: 'can', at: 0.55, lateral: 1.3, color: 0xc0392b }, { kind: 'carton', at: 0.8, lateral: -1.3 }],
  environment({ scene, world, RAPIER, track }) { return buildVarvet({ scene, world, RAPIER, track, night: this.night }); },
};
