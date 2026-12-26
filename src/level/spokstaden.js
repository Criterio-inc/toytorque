import { buildSpokstaden } from './spokstadenArt.js';

// ---------------------------------------------------------------------------
// Nivå: Spökstaden. En övergiven gruvstad i öknen: huvudgatan mellan trähusen,
// saloonen, den timrade gruvan med räls, lastrampen ut i den röda ravinen,
// stallet och smedjan tillbaka till gatan.
//
// Genvägen går genom ett hål som någon sprängt in till bankvalvet, i slalom
// mellan pulpeterna och ut i smedjan.
// ---------------------------------------------------------------------------

const Z = 13, NZ = -13.4, EX = 19.4, WX = -19.6;
const lamp = (x, y, z, col, r = 3, kind = 'none') => ({ x, y, z, col, r, kind });
const oil = [1.75, 1.32, 0.88], ember = [2.6, 1.0, 0.35], day = [1.5, 1.4, 1.2], green = [1.5, 1.5, 0.9];
export const ROOMS = [
  { id: 'gata', x0: -23.5, x1: 8, z0: 8, z1: 17, H: 3.6, floor: ['sand', 0xb88a5c], ceil: null, amb: [0.86, 0.8, 0.72], lamps: [], out: true },
  { id: 'saloon', x0: 8, x1: 23.5, z0: 2, z1: 17, H: 3.9, wall: ['wall', 0x5e3a36], dado: ['wood', 0x4a3022, 1.25], trim: ['wood', 0x4a2a18], floor: ['plank', 0x6a5440], ceil: ['wood', 0x6a4a30], amb: [0.4, 0.33, 0.27], lamps: [lamp(13, 2.6, 13, oil, 3.4, 'hjul'), lamp(20.4, 2.6, 11, oil, 3.4, 'hjul'), lamp(14.6, 2.6, 6, oil, 3.2, 'hjul'), lamp(10.4, 2.4, 3.8, oil, 2.8, 'lykta'), lamp(21.6, 2.4, 4.6, oil, 2.8, 'lykta')] },
  { id: 'gruva', x0: 8, x1: 23.5, z0: -17, z1: 2, H: 3.4, wall: ['berg', 0x74685e], dado: null, trim: null, floor: ['grus', 0x5e564e], ceil: ['berg', 0x564c46], amb: [0.27, 0.24, 0.23], lamps: [[14.2, 0.2], [10.8, -4], [17.6, -3], [21.2, -7.4], [17.4, -9.6], [21, -13.6], [15, -15.4], [10.4, -11.6]].map(([x, z]) => lamp(x, 2.2, z, oil, 2.9)) },
  { id: 'ravin', x0: -5, x1: 8, z0: -17, z1: -5, H: 3.6, floor: ['sand', 0xa8683e], ceil: null, amb: [0.84, 0.74, 0.66], lamps: [], out: true },
  { id: 'stall', x0: -23.5, x1: -5, z0: -17, z1: -5, H: 3.7, wall: ['boards', 0x74624e], dado: null, trim: null, floor: ['grus', 0x8e7e62], ceil: ['wood', 0x5a422c], amb: [0.44, 0.37, 0.28], lamps: [lamp(-8.4, 2.5, -7.4, day, 3.4, 'lykta'), lamp(-13, 2.7, -12.4, day, 3.6, 'lykta'), lamp(-20.6, 2.7, -10.6, day, 3.4, 'lykta'), lamp(-16.4, 2.5, -6.6, oil, 3, 'lykta')] },
  { id: 'smedja', x0: -23.5, x1: -9, z0: -5, z1: 8, H: 3.5, wall: ['boards', 0x54443a], dado: null, trim: null, floor: ['grus', 0x5c5048], ceil: ['wood', 0x3c3028], amb: [0.35, 0.29, 0.26], lamps: [lamp(-17.6, 1.6, -0.4, ember, 3.4), lamp(-11, 2.4, -2.6, oil, 3, 'lykta'), lamp(-10.8, 2.4, 5.4, oil, 3, 'lykta'), lamp(-20.4, 2.5, 3.6, oil, 3, 'lykta')] },
  { id: 'bank', x0: -9, x1: 8, z0: -5, z1: 8, H: 3.4, wall: ['wall', 0x5c7460], dado: ['wood', 0x54301c, 1.2], trim: ['wood', 0x402414], floor: ['parquet', 0x8a5c3c], ceil: ['wall', 0xb8ac8c], amb: [0.36, 0.35, 0.28], lamps: [[5, -2.6], [1, 4.4], [-3.4, -2.4], [-6.6, 3.8]].map(([x, z]) => lamp(x, 2.4, z, green, 3, 'opal')) },
];
// ramp: den gamla lastrampen från gruvan. frames: timmerstöttornas läge väljs längs vägen i ritningen
export const KEYS = { Z, EX, NZ, WX, ramp: { up: 9.6, lip: 6.3, land: 4.5, h: 0.46 }, door: { mine: [12.4, 2], smithy: [WX, 8] }, forge: [-17.9, 0.4] };
const { ramp: P } = KEYS;

export const spokstaden = {
  id: 'spokstaden', name: 'Spökstaden', layout: 4, laps: 3,
  indoor: { x0: -23.5, x1: 23.5, z0: -17, z1: 17, H: 4 }, framed: 0.9,
  sky: 0xe8c69a, fog: { near: 70, far: 380, color: 0xe2bc8c },
  skyDome: { top: 0x4f8fd0, horizon: 0xf2cc98, cloud: 0xfff0dc, cloudShade: 0xd0a888, coverage: 0.26 },
  lighting: { sun: { color: 0xffdcb0, intensity: 3.7, offset: [-13, 11, 6] }, hemi: { sky: 0xf4dcc0, ground: 0x9a6a44, intensity: 1.2 }, exposure: 1.0, envIntensity: 0.4, shadow: { at: [0, 0], range: 30, size: 4096 } },
  look: { ao: 0, contrast: 1.13, saturation: 1.04, bloom: 0.32, vignette: 0.24, sharpen: 0.1 },
  evening: {
    sky: 0x141c38, fog: { near: 50, far: 240, color: 0x1c2744 }, skyDome: { top: 0x0c1430, horizon: 0x5a4a6e, cloud: 0x3c3c5c, cloudShade: 0x1a1e36, coverage: 0.3 },
    look: { ao: 0, contrast: 1.13, bloom: 0.44, warmth: 0.02 },
    lighting: { sun: { color: 0x9fb8ff, intensity: 1.0, offset: [-13, 13, 6] }, hemi: { sky: 0xffdcb8, ground: 0x64543f, intensity: 0.9 }, exposure: 1.0, envIntensity: 0.26, envFromSky: false, shadow: { at: [0, 0], range: 30, size: 3072 } },
  },
  floor: { size: 60 }, trackTheme: { covered: true, ownEdges: true, road: '#a87c50', lineLift: 0.014 },
  track: {
    scale: 1, roadHalf: 1.65, spacing: 0.6, checkpoints: 14, lineMargin: 0.55, freeRoam: true, checkpointHalf: 2.4, barrierHeight: 0.13, barrierThick: 0.08,
    start: { x: -8, z: Z },
    corners: [
      { x: EX, z: Z, r: 3.6 }, { x: EX, z: 6.4, r: 3.7 }, { x: 12.4, z: 4, r: 3.7 }, { x: 12.4, z: -2.4, r: 3.8 }, { x: EX, z: -6, r: 3.8 }, { x: EX, z: NZ, r: 3.7 },
      { x: -3, z: NZ, r: 4.6 }, { x: -8.4, z: -9.6, r: 4.6 }, { x: WX, z: NZ, r: 3.4 }, { x: WX, z: -6.6, r: 3.6 }, { x: -13.2, z: -2.4, r: 3.7 }, { x: -13.2, z: 3, r: 3.6 }, { x: WX, z: 6.8, r: 3.6 }, { x: WX, z: Z, r: 3.7 },
    ],
    elevation: [{ at: [P.up, NZ], y: 0 }, { at: [P.lip, NZ], y: P.h, linear: true }, { at: [P.land, NZ], y: 0 }],
    gaps: [{ from: [P.lip, NZ], to: [P.land, NZ] }],
    airZones: [{ from: [P.up, NZ], to: [-1.6, NZ] }],
    aiLimit: [{ from: [13.6, NZ], to: [-3, NZ], max: 7.6 }],
    shortcuts: [{ from: [12.4, 1.2], to: [-13.2, 1.6], via: [[10.2, -1.2], [5.6, -1.6], [3.2, 4.4], [-1.2, 4.4], [-3.4, -1.8], [-9, -1.2]], r: 2.2, roadHalf: 1.15, ai: 0.25, freeRoam: true, aiSpeed: 5 }],
  },
  statics: [],
  props: [{ kind: 'can', at: 0.17, lateral: 1.25, color: 0xb87a3a }, { kind: 'can', at: 0.173, lateral: 1.05, color: 0xb87a3a }, { kind: 'carton', at: 0.36, lateral: -1.25 }, { kind: 'carton', at: 0.74, lateral: 1.2 }, { kind: 'ball', at: 0.06, lateral: -1.3, color: 0x9a7a4a }],
  environment({ scene, world, RAPIER, track }) { return buildSpokstaden({ scene, world, RAPIER, track, night: this.night }); },
};
