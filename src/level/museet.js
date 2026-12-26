import { buildMuseet } from './museetArt.js';

// ---------------------------------------------------------------------------
// Nivå: Museet. Ett natur- och kulturhistoriskt museum efter stängning: röda
// mattan genom dinosaurieskelettet, gravkammaren, riddarsalen, rymdsalen med
// hopp från månlandarens ramp, havssalen under valen och konservatorns verkstad.
//
// Genvägen är personalens gång mellan gravkammaren och verkstaden, i slalom
// mellan städvagnar och skåp.
// ---------------------------------------------------------------------------

const Z = 14, WX = -19.4, EX = 20.2, NZ = -12.6;
const lamp = (x, y, z, col, r = 3, kind = 'globe') => ({ x, y, z, col, r, kind });
const warm = [1.9, 1.35, 0.8], fire = [2.4, 1.3, 0.45], cold = [0.6, 0.85, 1.5], sea = [0.35, 1.25, 1.35], work = [1.7, 1.5, 1.15];
export const ROOMS = [
  { id: 'dino', x0: -23, x1: 24, z0: 6, z1: 17, H: 6.6, wall: ['wall', 0xb4a68c], dado: ['marble', 0x6a5a4c, 1.3], trim: ['marble', 0x8a7a66], floor: ['parquet', 0xc8b49a], ceil: ['render', 0x8a8074], amb: [0.3, 0.3, 0.36], lamps: [...[-20, -12.5, -5, 2.5, 9.5, 17].flatMap((x) => [lamp(x, 3.4, 16.4, warm, 3, 'sconce'), lamp(x + 2, 3.4, 6.6, warm, 3, 'sconce')]), lamp(-9, 0.4, 11.6, [1.5, 1.2, 0.8], 2.4, 'spot'), lamp(2, 0.4, 16.2, [1.5, 1.2, 0.8], 2.4, 'spot')] },
  { id: 'grav', x0: 10.5, x1: 24, z0: -8, z1: 6, H: 4.8, wall: ['block', 0xc09a5c], trim: ['sten', 0x8a6434], floor: ['sten', 0xb89458], ceil: ['sten', 0x4a5a7a], amb: [0.3, 0.23, 0.16], lamps: [[12, 3.8], [16.6, 4.6], [23, 2], [18.6, -2.4], [23, -5.6], [13.2, -5.4], [17, -7]].map(([x, z]) => lamp(x, 1.7, z, fire, 2.7, 'fire')) },
  { id: 'riddar', x0: 14, x1: 24, z0: -17, z1: -8, H: 5.2, wall: ['block', 0x8d8a88], trim: ['sten', 0x6a6664], floor: ['slab', 0x8a8684], ceil: ['plankwall', 0x5a4632], amb: [0.32, 0.32, 0.37], lamps: [[16.4, -9.2], [23.2, -9], [23.2, -14], [18, -16.2]].map(([x, z]) => lamp(x, 2.4, z, [2, 1.3, 0.65], 2.8, 'torch')) },
  { id: 'rymd', x0: -9, x1: 14, z0: -17, z1: -8, H: 5.4, wall: ['stars', 0xffffff], trim: null, floor: ['svart', 0x3a3a56], ceil: ['stars', 0xffffff], amb: [0.3, 0.3, 0.52], lamps: [lamp(10, 4.6, -10, [1.0, 0.8, 1.7], 3.4, 'none'), lamp(10, 4.6, -15.4, cold, 3.4, 'none'), lamp(2.6, 1.2, -12.6, [1.7, 1.4, 1.0], 2.6, 'none'), lamp(-3, 4.6, -15.2, [1.3, 0.7, 1.7], 3.4, 'none'), lamp(-4, 4.6, -10, cold, 3.4, 'none')] },
  { id: 'hav', x0: -23, x1: -9, z0: -17, z1: -5, H: 5.0, wall: ['wall', 0x3a7a88], dado: ['marble', 0x1f4a58, 1.0], trim: ['marble', 0x2a5a66], floor: ['slab', 0x6aa0a4], ceil: ['render', 0x1f4a5c], amb: [0.3, 0.46, 0.52], lamps: [[-10.6, -9.6], [-15.4, -9.2], [-22, -9.6], [-21.6, -16], [-15, -16.2], [-10.4, -15.8]].map(([x, z]) => lamp(x, 1.5, z, sea, 3, 'none')).concat([lamp(-16, 4.2, -12.6, [0.7, 1.1, 1.2], 3, 'none')]) },
  { id: 'verk', x0: -23, x1: -10, z0: -5, z1: 6, H: 3.8, wall: ['render', 0xb8a27c], dado: ['plankwall', 0x5a6a58, 1.1], trim: ['wood', 0x5a4228], floor: ['plank', 0x9a7c54], ceil: ['plankwall', 0xa89474], amb: [0.42, 0.38, 0.32], lamps: [[-21.6, -2.4], [-16, -3.4], [-20.4, 1], [-12, 3.6], [-16, 4.6]].map(([x, z]) => lamp(x, 2.5, z, work, 2.8, 'bell')) },
  { id: 'gang', x0: -10, x1: 10.5, z0: -3.2, z1: 3.2, H: 2.9, wall: ['render', 0xbcc4b0], dado: ['render', 0x5a8070, 1.2], trim: ['lacquer', 0xd8d4c4], floor: ['concrete', 0xa09e94], ceil: ['render', 0xd0d0c4], amb: [0.42, 0.45, 0.42], lamps: [-7.5, -2.8, 2, 6.8].map((x) => lamp(x, 2.7, 0, [1.3, 1.45, 1.35], 2.6, 'tube')) },
];
// lander: månlandaren står grensle över vägen. up, lip, land: rampen och hoppet ut över kratern
export const KEYS = { Z, WX, EX, NZ, dino: [-4.6, Z], lander: { x: 4.6, z: NZ, up: 6.6, lip: 3.5, land: 1.7, h: 0.5 }, whale: [-15.6, NZ], gates: [[EX, 3.4], [16.2, -1.6], [EX, -7]] };
const { lander: L } = KEYS;

export const museet = {
  id: 'museet', name: 'Museet', layout: 3, laps: 3,
  indoor: { x0: -23, x1: 24, z0: -17, z1: 17, H: 4.8 }, framed: 0.9,
  sky: 0x10142c, fog: { near: 60, far: 240, color: 0x141830 }, skyDome: { top: 0x0a1030, horizon: 0x2a3560, cloud: 0x2a3050, cloudShade: 0x141830, coverage: 0.3 },
  lighting: { sun: { color: 0x9fb4ff, intensity: 0.6, offset: [9, 14, 8] }, hemi: { sky: 0xffeedd, ground: 0x7a6656, intensity: 1.0 }, exposure: 1.05, envIntensity: 0.3, envFromSky: false, shadow: { at: [0, 0], range: 30, size: 3072 } },
  look: { ao: 0, contrast: 1.12, saturation: 1.04, bloom: 0.4, vignette: 0.26, sharpen: 0.1 },
  floor: { size: 60 }, trackTheme: { covered: true, ownEdges: true, road: '#5a2020', lineLift: 0.014 },
  track: {
    scale: 1, roadHalf: 1.65, spacing: 0.6, checkpoints: 14, lineMargin: 0.55, freeRoam: true, checkpointHalf: 2.4, barrierHeight: 0.13, barrierThick: 0.08,
    start: { x: -11, z: Z },
    corners: [
      { x: 3.6, z: Z, r: 5 }, { x: 8.8, z: 10.5, r: 5 }, { x: 14, z: Z, r: 5 }, { x: EX, z: Z, r: 3.8 },
      { x: EX, z: 4.6, r: 4 }, { x: 14.6, z: -0.8, r: 4 }, { x: EX, z: -6.2, r: 4 }, { x: EX, z: NZ, r: 3.8 }, { x: WX, z: NZ, r: 4 },
      { x: WX, z: -5.2, r: 4 }, { x: -14.2, z: 0, r: 4 }, { x: WX, z: 5.2, r: 4 }, { x: WX, z: Z, r: 3.8 },
    ],
    elevation: [{ at: [L.up, NZ], y: 0 }, { at: [L.lip, NZ], y: L.h, linear: true }, { at: [L.land, NZ], y: 0 }],
    gaps: [{ from: [L.lip, NZ], to: [L.land, NZ] }],
    airZones: [{ from: [L.up, NZ], to: [-5, NZ] }],
    shortcuts: [{ from: [17.5, 2.0], to: [-16.5, 2.3], via: [[13, -1.3], [7.4, -1.5], [3.2, 1.5], [-1, -1.5], [-5.2, 1.5], [-9.4, -0.5], [-12.6, 0.6]], r: 2.6, roadHalf: 1.1, ai: 0.25, aiSpeed: 4.3, freeRoam: true }],
  },
  statics: [],
  props: [{ kind: 'carton', at: 0.92, lateral: 1.3 }, { kind: 'ball', at: 0.55, lateral: -1.3, color: 0xb8b8c8 }, { kind: 'can', at: 0.27, lateral: 1.35, color: 0xc89a3a }],
  environment({ scene, world, RAPIER, track }) { return buildMuseet({ scene, world, RAPIER, track, night: true }); },
};
