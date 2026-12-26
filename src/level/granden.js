import { buildGranden } from './grandenArt.js';

// ---------------------------------------------------------------------------
// Nivå: Gränden. En gammal stadskärna strax efter solnedgången: blöt gatsten,
// lyktor och skyltfönster. Vägen är gatan mellan husen: Lyktgränden, genom
// porthuset till torget med brunnen, Smala gränden, vinkällarens valv,
// bakgården, bagarens gård och Trappgränden med hoppet över trappan.
//
// Genvägen är en trång port från Smala gränden rakt in på bakgården.
// ---------------------------------------------------------------------------

const Z = 14, WX = -19.6, NZ = -13.6, warm = [2.5, 1.35, 0.5], oven = [3.2, 1.4, 0.4];
// Väggnära lyktor: n är väggens riktning ut i gatan
const wl = (x, z, nx, nz, y = 2.9, r = 3.0, col = warm) => ({ x: x + nx * 0.62, z: z + nz * 0.62, y, col, r, wall: [x, z, Math.atan2(nx, nz)] });
const blue = [0.36, 0.42, 0.66];
export const ROOMS = [
  { id: 'lykt', x0: -23, x1: 7, z0: 11, z1: 17, H: 7.4, wall: ['render', 0xb8763a], floor: ['slab', 0x8a8c94], ceil: null, amb: blue, lamps: [wl(-16, 17, 0, -1), wl(-9.5, 11, 0, 1), wl(-3, 17, 0, -1), wl(3, 11, 0, 1)] },
  { id: 'torg', x0: 7, x1: 23, z0: 3, z1: 17, H: 7.4, wall: ['render', 0xa8523c], floor: ['slab', 0x9a948c], ceil: null, amb: [0.42, 0.46, 0.68], lamps: [wl(11, 17, 0, -1), wl(18, 17, 0, -1), wl(23, 10, -1, 0), wl(7, 7.6, 1, 0), { x: 13.2, y: 3, z: 8.2, col: warm, r: 3.4 }, wl(12, 3, 0, 1)] },
  { id: 'smal', x0: 13, x1: 23, z0: -7, z1: 3, H: 7.4, wall: ['render', 0x8a5a6a], floor: ['slab', 0x7c808a], ceil: null, amb: [0.32, 0.38, 0.62], lamps: [wl(23, -1, -1, 0), wl(13, -4.2, 1, 0)] },
  { id: 'valv', x0: 4, x1: 23, z0: -17, z1: -7, H: 3.0, wall: ['brick', 0x9a5a40], floor: ['slab', 0x70645a], ceil: ['brick', 0x8a5038], trim: null, amb: [0.24, 0.2, 0.2], lamps: [17, 13, 9, 5.6].map((x) => ({ x, y: 2.3, z: NZ, col: [2.4, 1.45, 0.7], r: 2.2 })).concat([{ x: WX * -1, y: 2.3, z: -9, col: [2.4, 1.45, 0.7], r: 2.2 }]) },
  { id: 'bakgard', x0: -8, x1: 4, z0: -17, z1: -5, H: 7.4, wall: ['plankwall', 0x7a5a48], dado: ['brick', 0x8a4a38, 1.6], trim: null, floor: ['slab', 0x7a7c70], ceil: null, amb: [0.38, 0.46, 0.62], lamps: [wl(-2, -17, 0, 1), wl(-5, -5, 0, -1), wl(4, -8, -1, 0)] },
  { id: 'bagare', x0: -23, x1: -8, z0: -17, z1: -5, H: 7.4, wall: ['render', 0xd0a050], floor: ['slab', 0xa89880], ceil: null, amb: [0.42, 0.42, 0.56], lamps: [{ x: -12.6, y: 1.0, z: -5.7, col: oven, r: 3.4 }, wl(-16, -17, 0, 1), wl(-23, -11, 1, 0), wl(-9.6, -17, 0, 1)] },
  { id: 'trapp', x0: -23, x1: -13, z0: -5, z1: 11, H: 7.4, wall: ['render', 0x5a7a80], floor: ['slab', 0x868a90], ceil: null, amb: blue, lamps: [wl(-23, -1.5, 1, 0), wl(-13, 2.5, -1, 0), wl(-23, 6.5, 1, 0)] },
  { id: 'port', x0: -1.6, x1: 13, z0: -5, z1: 3, H: 3.2, wall: ['brick', 0x7a4a3a], floor: ['cobblef', 0x77746e], ceil: ['wood', 0x4a3424], trim: null, amb: [0.24, 0.24, 0.3], lamps: [{ x: 9, y: 2.4, z: -1, col: warm, r: 2 }, { x: 1, y: 2.4, z: -1.6, col: warm, r: 2.2 }] },
];
export const KEYS = { WX, NZ, Z, step: { up: -10.6, top: -6.6, lip: -3.4, land: -2.1, h: 0.45 }, well: [13.2, 8.2], oven: [-12.6, -5.6] };
const st = KEYS.step;

export const granden = {
  id: 'granden', name: 'Gränden', layout: 1, laps: 3,
  indoor: { x0: -23, x1: 23, z0: -17, z1: 17, H: 6 }, framed: 0.9,
  sky: 0x2a3a6a, fog: { near: 40, far: 180, color: 0x4a5078 },
  skyDome: { top: 0x1c2c60, horizon: 0xc88a7a, cloud: 0x8a6a80, cloudShade: 0x3a3a64, coverage: 0.4 },
  lighting: { sun: { color: 0x9ab0ff, intensity: 0.9, offset: [-7, 15, 6] }, hemi: { sky: 0xe4e8ff, ground: 0x9a8a80, intensity: 1.15 }, exposure: 1.05, envIntensity: 0.3, shadow: { at: [0, 0], range: 30, size: 3072 } },
  look: { ao: 0, contrast: 1.12, saturation: 0.94, bloom: 0.5, vignette: 0.24, sharpen: 0.1 },
  floor: { size: 60 }, trackTheme: { covered: true, ownEdges: true, road: '#5a5a60', lineLift: 0.014 },
  track: {
    scale: 1, roadHalf: 1.65, spacing: 0.6, checkpoints: 14, lineMargin: 0.55, freeRoam: true, checkpointHalf: 2.4, barrierHeight: 0.13, barrierThick: 0.08,
    start: { x: -9, z: Z },
    corners: [
      { x: 19.3, z: Z, r: 4 }, { x: 19.3, z: 5.2, r: 5 }, { x: 16.6, z: 0.2, r: 4.6 }, { x: 19.6, z: -5, r: 5 }, { x: 19.6, z: NZ, r: 3.8 }, { x: 0.5, z: NZ, r: 4.4 }, { x: -3, z: -8.6, r: 4.2 },
      { x: -10, z: -8.6, r: 4.2 }, { x: -13.5, z: NZ, r: 3.9 }, { x: WX, z: NZ, r: 3.7 }, { x: WX, z: 3.5, r: 8 }, { x: -16.8, z: 9, r: 6 }, { x: -16.8, z: Z, r: 3.6 },
    ],
    elevation: [{ at: [WX, st.up], y: 0 }, { at: [WX, st.top], y: st.h, linear: true }, { at: [WX, st.lip], y: st.h }, { at: [WX, st.land], y: 0 }],
    gaps: [{ from: [WX, st.lip], to: [WX, st.land] }],
    airZones: [{ from: [WX, st.top], to: [WX, 1.5] }],
    shortcuts: [{ from: [17.9, 2.6], to: [-6.5, -8.6], via: [[15.9, -1.2], [2.2, -1.2], [0.2, -8.5]], r: 4.2, roadHalf: 1.25, ai: 0.25, freeRoam: true }],
  },
  statics: [],
  props: [{ kind: 'ball', at: 0.24, lateral: 1.3, color: 0xc0392b }, { kind: 'can', at: 0.52, lateral: 1.3, color: 0x8a9296 }, { kind: 'can', at: 0.522, lateral: 1.1, color: 0x8a9296 }, { kind: 'carton', at: 0.7, lateral: -1.3 }],
  environment({ scene, world, RAPIER, track }) { return buildGranden({ scene, world, RAPIER, track, night: true }); },
};
