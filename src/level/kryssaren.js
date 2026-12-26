import { buildKryssaren } from './kryssarenArt.js';

// ---------------------------------------------------------------------------
// Nivå: Kryssaren. En gammal ångare till sjöss i låg sol: promenaddäcket under
// livbåtarna, hoppet från lastluckan ut på soldäcket, matsalen under de dukade
// borden, byssan, maskinrummet och hyttkorridoren tillbaka till däck.
//
// Genvägen går genom tvättstugan, i slalom mellan lakan på tork.
// ---------------------------------------------------------------------------

const Z = 13, SX = 19.2, NZ = -13.4, WX = -19.4;
const lamp = (x, y, z, col, r = 3, kind = 'none') => ({ x, y, z, col, r, kind });
const warm = [2.0, 1.35, 0.72], white = [1.5, 1.6, 1.6], glow = [2.2, 0.95, 0.4], brass = [2.0, 1.2, 0.6];
export const ROOMS = [
  { id: 'prom', x0: -23.5, x1: 10, z0: 8.6, z1: 17, H: 3.5, wall: ['nitat', 0xe4e0d4], dado: null, trim: ['lacquer', 0xd8d2c2], floor: ['plank', 0xa88a64], ceil: null, amb: [0.8, 0.76, 0.7], lamps: [], out: true },
  { id: 'sol', x0: 10, x1: 23.5, z0: 1, z1: 17, H: 3.5, floor: ['plank', 0xb0946c], ceil: null, amb: [0.88, 0.84, 0.78], lamps: [], out: true },
  { id: 'mat', x0: 10, x1: 23.5, z0: -17, z1: 1, H: 4.2, wall: ['wall', 0xd8c8a4], dado: ['wood', 0x7a4a28, 1.2], trim: ['wood', 0x5e3820], floor: ['parquet', 0xa87850], ceil: ['wall', 0xe0d4b8], amb: [0.42, 0.36, 0.3], lamps: [lamp(16.6, 2.7, -1.6, warm, 3.2, 'krona'), lamp(18.8, 2.7, -8.6, warm, 3.4, 'krona'), lamp(12.4, 2.5, -10.4, warm, 2.8, 'krona'), lamp(18.6, 2.7, -14.2, warm, 3.2, 'krona')] },
  { id: 'byssa', x0: -4.4, x1: 10, z0: -17, z1: -6.6, H: 3.2, wall: ['tile', 0xdfe6e2], dado: null, trim: ['steel', 0x9aa4a6], floor: ['concrete', 0x8c9490], ceil: ['wall', 0xd8dcd6], amb: [0.5, 0.52, 0.52], lamps: [[7.6, -10.6], [4, -15.6], [0.4, -13.8], [-2.2, -7.8]].map(([x, z]) => lamp(x, 2.7, z, white, 3, 'ror')) },
  { id: 'maskin', x0: -23.5, x1: -4.4, z0: -17, z1: -6.6, H: 4.0, wall: ['nitat', 0x5c6e68], dado: ['nitat', 0x8a3c28, 1.0], trim: ['steel', 0x4a4e50], floor: ['concrete', 0x5c5a56], ceil: ['nitat', 0x3e4644], amb: [0.36, 0.32, 0.3], lamps: [lamp(-7, 2.4, -8.6, glow, 3, 'bur'), lamp(-10.6, 2.4, -16, warm, 3, 'bur'), lamp(-14.4, 2.2, -10, glow, 3.4, 'bur'), lamp(-21.6, 2.4, -15.8, warm, 3, 'bur'), lamp(-22.2, 2.4, -9, glow, 3, 'bur')] },
  { id: 'hytt', x0: -23.5, x1: -10, z0: -6.6, z1: 8.6, H: 3.0, wall: ['wood', 0x7a3420], dado: null, trim: ['wood', 0x5a2416], floor: ['parquet', 0x9a6040], ceil: ['wall', 0xd8c8a8], amb: [0.38, 0.3, 0.26], lamps: [[-22.4, -4.6], [-16.6, -4.4], [-11.4, -1.6], [-16.4, 1.2], [-21.4, 1.4], [-16.6, 6.4], [-22, 6.6]].map(([x, z]) => lamp(x, 2.35, z, brass, 2.6, 'plafond')) },
  { id: 'tvatt', x0: -10, x1: 10, z0: -6.6, z1: 8.6, H: 3.2, wall: ['tile', 0xc4d6da], dado: null, trim: ['lacquer', 0xe8ecea], floor: ['concrete', 0x9aa4a4], ceil: ['wall', 0xdce0dc], amb: [0.5, 0.52, 0.54], lamps: [[7, -4], [3.4, 2.6], [-1.4, -3.4], [-5, 2.8]].map(([x, z]) => lamp(x, 2.7, z, white, 3, 'ror')) },
];
// luc: lastluckan med hoppet. tables: de dukade långborden tvärs över vägen i matsalen
export const KEYS = { Z, SX, NZ, WX, luc: { up: 3.4, lip: 6.4, land: 8.1, h: 0.46 }, boats: [-20.4, -14.2, -8, -1.8], tables: [[SX, -1.6], [14.2, -9.6]], pool: { x0: 11.6, x1: 16.2, z0: 2.6, z1: 9.4 } };
const { luc: L } = KEYS;

export const kryssaren = {
  id: 'kryssaren', name: 'Kryssaren', layout: 3, laps: 3,
  indoor: { x0: -23.5, x1: 23.5, z0: -17, z1: 17, H: 4 }, framed: 0.9,
  sky: 0xf4d8b0, fog: { near: 120, far: 460, color: 0xf0d4ac },
  skyDome: { top: 0x3a86d6, horizon: 0xffe4bc, cloud: 0xfff4e2, cloudShade: 0xe4c4aa, coverage: 0.34 },
  lighting: { sun: { color: 0xffd8a0, intensity: 3.6, offset: [7, 9, 12] }, hemi: { sky: 0xf0ecdf, ground: 0x9a8468, intensity: 1.25 }, exposure: 1.0, envIntensity: 0.45, shadow: { at: [0, 0], range: 30, size: 4096 } },
  look: { ao: 0, contrast: 1.12, saturation: 1.04, bloom: 0.32, vignette: 0.22, sharpen: 0.1 },
  evening: {
    sky: 0x182444, fog: { near: 60, far: 300, color: 0x1e2c4c }, skyDome: { top: 0x0e1838, horizon: 0x6a5a78, cloud: 0x4a4a6a, cloudShade: 0x1e2238, coverage: 0.35 },
    look: { ao: 0, contrast: 1.12, bloom: 0.42, warmth: 0.02 },
    lighting: { sun: { color: 0x9fb4ff, intensity: 0.9, offset: [7, 12, 12] }, hemi: { sky: 0xffe2c0, ground: 0x6a5c4c, intensity: 0.95 }, exposure: 1.0, envIntensity: 0.28, envFromSky: false, shadow: { at: [0, 0], range: 30, size: 3072 } },
  },
  floor: { size: 60 }, trackTheme: { covered: true, ownEdges: true, road: '#a07a50', lineLift: 0.014 },
  track: {
    scale: 1, roadHalf: 1.65, spacing: 0.6, checkpoints: 14, lineMargin: 0.55, freeRoam: true, checkpointHalf: 2.4, barrierHeight: 0.13, barrierThick: 0.08,
    start: { x: -11, z: Z },
    corners: [
      { x: SX, z: Z, r: 3.7 }, { x: SX, z: -3.4, r: 4 }, { x: 14.2, z: -6.8, r: 3.6 }, { x: 14.2, z: NZ, r: 3.7 }, { x: 6.4, z: NZ, r: 4.6 }, { x: 1.6, z: -10, r: 4.6 },
      { x: -4.6, z: -10, r: 4.6 }, { x: -9.2, z: NZ, r: 4.6 }, { x: WX, z: NZ, r: 3.7 }, { x: WX, z: -2.6, r: 3.8 }, { x: -13.6, z: 1, r: 3.8 }, { x: WX, z: 4.6, r: 3.8 }, { x: WX, z: Z, r: 3.7 },
    ],
    elevation: [{ at: [L.up, Z], y: 0 }, { at: [L.lip, Z], y: L.h, linear: true }, { at: [L.land, Z], y: 0 }],
    gaps: [{ from: [L.lip, Z], to: [L.land, Z] }],
    airZones: [{ from: [L.up, Z], to: [14.6, Z] }],
    aiLimit: [{ from: [0, Z], to: [14, Z], max: 7.6 }], // annars hinner de snabbaste inte bromsa före kurvan vid poolen
    shortcuts: [{ from: [16.9, -5], to: [-16.2, 2.6], via: [[11.6, -4.2], [6.6, -2], [3, 2.2], [-1.6, 1.6], [-4.4, -2.2], [-9.6, 0.4]], r: 2.6, roadHalf: 1.15, ai: 0.25, freeRoam: true, aiSpeed: 5 }],
  },
  statics: [],
  props: [{ kind: 'bigball', at: 0.25, lateral: 1.0, color: 0xd83a2a }, { kind: 'ball', at: 0.13, lateral: -1.2, color: 0x2a7ac8 }, { kind: 'can', at: 0.5, lateral: 1.25, color: 0xb8bcc0 }, { kind: 'can', at: 0.503, lateral: 1.1, color: 0xb8bcc0 }],
  environment({ scene, world, RAPIER, track }) { return buildKryssaren({ scene, world, RAPIER, track, night: this.night }); },
};
