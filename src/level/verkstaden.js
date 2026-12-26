import { buildVerkstaden } from './verkstadenArt.js';

// ---------------------------------------------------------------------------
// Nivå: Verkstaden. En gammal bilverkstad: raka vägen under två upphissade
// veteranbilar, däcklagret, ut på skrotgården med hopp från en körplåt, genom
// lackboxen, under ritbordet på kontoret och slalom bland reservdelarna.
//
// Genvägen går ner i smörjgropen och upp på andra sidan. Botten är oljig.
// ---------------------------------------------------------------------------

const Z = 14, WX = -19.6, NZ = -13.6, JX = 20.6;
const tube = (x, z, H, turn = 0, col = [1.35, 1.3, 1.16], r = 3) => ({ x, y: H - 0.55, z, col, r, tube: true, turn });
export const ROOMS = [
  { id: 'lyft', x0: -23, x1: 8, z0: 9, z1: 17, H: 4.7, wall: ['brick', 0xcfc8b8], dado: ['brick', 0x46647a, 1.25], trim: null, floor: ['concrete', 0x77746e], ceil: ['corrugated', 0x8a8c88], amb: [0.42, 0.42, 0.43], lamps: [-20, -13.6, -7, -0.4, 5.6].flatMap((x) => [tube(x, 11.2, 4.7), tube(x, 16, 4.7)]) },
  { id: 'dack', x0: 8, x1: 24, z0: 5, z1: 17, H: 4.2, wall: ['brick', 0xb8b4aa], dado: ['brick', 0xb08a28, 0.9], trim: null, floor: ['concrete', 0x807d78], ceil: ['corrugated', 0x787c7c], amb: [0.36, 0.36, 0.38], lamps: [[11, 15.6], [11, 9], [16.4, 13], [16.4, 7.4], [22, 14.6], [22, 8.4]].map(([x, z]) => tube(x, z, 4.2, 1)) },
  { id: 'skrot', x0: 8, x1: 24, z0: -17, z1: 5, H: 3.0, wall: ['corrugated', 0x9a8a72], trim: null, floor: ['grus', 0xa08a68], ceil: null, amb: [0.72, 0.68, 0.62], lamps: [] },
  { id: 'lack', x0: -8, x1: 8, z0: -17, z1: -7, H: 3.4, wall: ['render', 0xc2867c], dado: ['render', 0x9c4a48, 1.1], trim: null, floor: ['concrete', 0x948684], ceil: ['render', 0xd8c8c4], amb: [0.5, 0.46, 0.47], lamps: [[-5.5, -9], [0, -15.4], [5.5, -9], [0, -8.2], [-5.5, -15.8], [5.5, -15.8]].map(([x, z]) => tube(x, z, 3.4, 0, [1.4, 1.28, 1.26])) },
  { id: 'kontor', x0: -23, x1: -8, z0: -17, z1: -7, H: 3.2, wall: ['panel', 0x8a6238], dado: ['wood', 0x6a4426, 1.0], trim: ['wood', 0x4a2e1a], floor: ['parkett', 0x9a6a40], ceil: ['ceiling', 0xe0d6c0], amb: [0.42, 0.38, 0.34], lamps: [[-20.6, -10], [-14.6, -16], [-14.8, -10], [-9.6, -10]].map(([x, z]) => ({ x, y: 2.2, z, col: [1.9, 1.35, 0.8], r: 2.6, bell: true })) },
  { id: 'hylla', x0: -23, x1: -13, z0: -7, z1: 9, H: 4.2, wall: ['brick', 0xb4b8a8], dado: ['brick', 0x4a6a50, 1.25], trim: null, floor: ['concrete', 0x868a80], ceil: ['corrugated', 0x747a74], amb: [0.38, 0.4, 0.37], lamps: [[-21.6, -3], [-14.6, -3], [-21.6, 3], [-14.6, 3], [-18, 7.6]].map(([x, z]) => tube(x, z, 4.2, 1)) },
  { id: 'grop', x0: -13, x1: 8, z0: -7, z1: 9, H: 4.2, wall: ['brick', 0xa8a49c], dado: ['brick', 0x7a3a30, 1.25], trim: null, floor: null, ceil: ['corrugated', 0x6c7070], amb: [0.32, 0.32, 0.34], lamps: [[-5, 4], [-1, -2], [3, 4], [7, -2]].map(([x, z]) => tube(x, z, 4.2)).concat([{ x: 1.6, y: -0.1, z: 1, col: [1.7, 1.1, 0.5], r: 1.4 }]) },
];
// pit: smörjgropens ramper och djup, hw = halva bredden. jump: körplåten
export const KEYS = { WX, NZ, Z, JX, pit: { x0: -2.9, x1: 0.2, x2: 2.2, x3: 7.4, z: 1, deep: 0.5, hw: 1.4 }, jump: { up: 4.6, lip: 1.8, land: 0.5, h: 0.44 }, lifts: [-1.0, 4.3], desk: [WX, -10.4] };
const { pit: G, jump: J } = KEYS;

export const verkstaden = {
  id: 'verkstaden', name: 'Verkstaden', layout: 1, laps: 3,
  indoor: { x0: -23, x1: 24, z0: -17, z1: 17, H: 4.2 }, framed: 0.9,
  sky: 0xf0c890, fog: { near: 60, far: 240, color: 0xe8cfa8 },
  skyDome: { top: 0x5a90c8, horizon: 0xf4d2a0, cloud: 0xfff0dc, cloudShade: 0xc8a890, coverage: 0.35 },
  lighting: { sun: { color: 0xffd9a0, intensity: 3.0, offset: [12, 14, -9] }, hemi: { sky: 0xf0ece4, ground: 0x9a8670, intensity: 1.35 }, exposure: 1.0, envIntensity: 0.42, shadow: { at: [0, 0], range: 30, size: 4096 } },
  look: { ao: 0, contrast: 1.12, saturation: 1.02, bloom: 0.32, vignette: 0.24, sharpen: 0.1 },
  evening: {
    sky: 0x141a30, fog: { near: 60, far: 240, color: 0x1c2238 }, skyDome: { top: 0x0c1330, horizon: 0x4a4a6a, cloud: 0x3a3e5a, cloudShade: 0x1a1e34, coverage: 0.35 },
    look: { ao: 0, contrast: 1.12, bloom: 0.42, warmth: 0.02 },
    lighting: { sun: { color: 0x9fb4ff, intensity: 0.9, offset: [12, 14, -9] }, hemi: { sky: 0xffe6c8, ground: 0x7a6650, intensity: 0.95 }, exposure: 1.0, envIntensity: 0.24, envFromSky: false, shadow: { at: [0, 0], range: 30, size: 3072 } },
  },
  floor: { size: 60 }, trackTheme: { covered: true, ownEdges: true, road: '#6a6863', lineLift: 0.014 },
  track: {
    scale: 1, roadHalf: 1.65, spacing: 0.6, checkpoints: 14, lineMargin: 0.55, freeRoam: true, checkpointHalf: 2.4, barrierHeight: 0.13, barrierThick: 0.08,
    aiLimit: [{ from: [JX, 9], to: [JX, 0], max: 8.5 }], // med mer fart studsar de snabbaste bilarna in i kurvan efter hoppet
    start: { x: -11, z: Z },
    corners: [
      { x: 11.6, z: Z, r: 4.5 }, { x: 14.4, z: 10.4, r: 4.5 }, { x: JX, z: 10.4, r: 3.6 }, { x: JX, z: -9.4, r: 4.4 }, { x: 12.4, z: NZ, r: 6 },
      { x: 5.5, z: NZ, r: 5 }, { x: 0, z: -10.5, r: 5 }, { x: -5.5, z: NZ, r: 5 }, { x: WX, z: NZ, r: 3.8 },
      { x: WX, z: -4.4, r: 4 }, { x: -16.4, z: 0, r: 4 }, { x: WX, z: 4.4, r: 4 }, { x: WX, z: Z, r: 3.8 },
    ],
    elevation: [{ at: [JX, J.up], y: 0 }, { at: [JX, J.lip], y: J.h, linear: true }, { at: [JX, J.land], y: 0 }],
    gaps: [{ from: [JX, J.lip], to: [JX, J.land] }],
    airZones: [{ from: [JX, J.up], to: [JX, -3] }],
    shortcuts: [{ from: [-9.4, Z], to: [0.4, -10.6], via: [[-5.2, Z], [-5.2, G.z], [11.4, G.z], [11.8, -10.2]], r: 4, roadHalf: 1.25, ai: 0.25, freeRoam: true, elevation: [{ at: [G.x0, G.z], y: 0 }, { at: [G.x1, G.z], y: -G.deep, linear: true }, { at: [G.x2, G.z], y: -G.deep, linear: true }, { at: [G.x3, G.z], y: 0, linear: true }] }],
  },
  statics: [],
  props: [{ kind: 'cone', at: 0.2, lateral: 1.35 }, { kind: 'cone', at: 0.205, lateral: 1.35 }, { kind: 'can', at: 0.55, lateral: 1.3, color: 0xc0392b }, { kind: 'can', at: 0.553, lateral: 1.1, color: 0x2a6aa8 }, { kind: 'carton', at: 0.8, lateral: -1.3 }],
  environment({ scene, world, RAPIER, track }) { return buildVerkstaden({ scene, world, RAPIER, track, night: this.night }); },
};
