import { buildTradgarden } from './tradgardenArt.js';

// ---------------------------------------------------------------------------
// Nivå: Trädgården. En villaträdgård i full skala, delad i rum av höga häckar:
// rosengången, växthuset, häckgången, dammen med den trasiga bron,
// redskapsboden och köksträdgården. Genvägen går genom ett hål i häcken och
// ett cementrör i äppelgården.
// ---------------------------------------------------------------------------

const SUN = [1.0, 0.92, 0.78], WARM = [1.75, 1.32, 0.88], MILD = [1.5, 1.28, 1.02];
// Rummen ligger kant i kant och får inte överlappa. grass: gräsmatta
export const ROOMS = [
  { id: 'rosen', x0: -23.5, x1: 12.5, z0: 9.6, z1: 17, H: 4, out: true, grass: true, ceil: null, amb: [0.88, 0.88, 0.88], lamps: [{ x: -14, y: 2.2, z: 13.3, col: WARM, r: 1.8 }, { x: 5.5, y: 2.2, z: 13.3, col: WARM, r: 1.8 }] },
  { id: 'vaxthus', x0: 12.5, x1: 23.5, z0: 5.4, z1: 17, H: 4, out: true, floor: ['slab', 0x7a6a5c], ceil: null, amb: [0.84, 0.9, 0.84], lamps: [{ x: 17, y: 2.4, z: 13.3, col: WARM, r: 2.4 }, { x: 19.6, y: 2.4, z: 8.4, col: WARM, r: 2.2 }] },
  { id: 'hack', x0: 7, x1: 23.5, z0: -17, z1: 5.4, H: 4, out: true, grass: true, ceil: null, amb: [0.8, 0.84, 0.8], lamps: [{ x: 14.5, y: 2.2, z: -9.4, col: SUN, r: 1.6 }] },
  { id: 'damm', x0: -9.2, x1: 7, z0: -17, z1: -5, H: 4, out: true, grass: true, ceil: null, amb: [0.86, 0.9, 0.92], lamps: [] },
  { id: 'bod', x0: -23.5, x1: -9.2, z0: -17, z1: -7, H: 2.9, wall: ['boards', 0x84786a], floor: ['plank', 0x74695c], ceil: ['plank', 0x6a6055], amb: [0.5, 0.48, 0.45], lamps: [{ x: -13.4, y: 2.3, z: -13.4, col: MILD, r: 2.6 }, { x: -19.8, y: 2.3, z: -12.6, col: MILD, r: 2.6 }, { x: -19.8, y: 2.3, z: -9, col: MILD, r: 2.2 }] },
  { id: 'kok', x0: -23.5, x1: -9.2, z0: -7, z1: 9.6, H: 4, out: true, floor: ['mull', 0x6a5440], ceil: null, amb: [0.9, 0.88, 0.84], lamps: [] },
  { id: 'mitt', x0: -9.2, x1: 7, z0: -5, z1: 9.6, H: 4, out: true, grass: true, ceil: null, amb: [0.86, 0.88, 0.84], lamps: [] },
];

// Bron ligger på den sneda rakan över dammen: punkten s meter från hörnet A mot B
const A = [9, -13.6], B = [-4.4, -8.8], L = Math.hypot(B[0] - A[0], B[1] - A[1]), at = (s) => [A[0] + (B[0] - A[0]) / L * s, A[1] + (B[1] - A[1]) / L * s];
export const KEYS = { up: 0.8, lip: 4.2, land: 5.9, h: 0.52, at, rot: -Math.atan2(B[1] - A[1], B[0] - A[0]), pipe: { x: 0, z: 4.8, L: 3.4 } };
const K = KEYS;

export const tradgarden = {
  id: 'tradgarden', name: 'Trädgården', layout: 4, laps: 3,
  indoor: { x0: -23.5, x1: 23.5, z0: -17, z1: 17, H: 4 }, framed: 0.9,
  sky: 0xbfe3ff, fog: { near: 60, far: 340, color: 0xcfe0dc },
  skyDome: { top: 0x4f8fd6, horizon: 0xdbe7e4, cloud: 0xfffaf0, cloudShade: 0xb4c0c8, coverage: 0.4 },
  lighting: { sun: { color: 0xffe2b4, intensity: 4.2, offset: [-11, 14, 9] }, hemi: { sky: 0xd8e2e0, ground: 0x6c7048, intensity: 1.65 }, exposure: 1.0, envIntensity: 0.36, shadow: { at: [0, 0], range: 30, size: 4096 } },
  look: { ao: 0, contrast: 1.09, saturation: 1.05, bloom: 0.28, vignette: 0.18, sharpen: 0.1 },
  evening: {
    sky: 0x2a3050, fog: { near: 50, far: 240, color: 0x4a4a68 }, skyDome: { top: 0x24305e, horizon: 0xd8907a, cloud: 0x8a6a80, cloudShade: 0x3a3658, coverage: 0.4 },
    look: { ao: 0, contrast: 1.1, bloom: 0.42, warmth: 0.02 },
    lighting: { sun: { color: 0xffa076, intensity: 2.0, offset: [-15, 8, 8] }, hemi: { sky: 0x9aa4dc, ground: 0x5a5448, intensity: 1.3 }, exposure: 1.12, envIntensity: 0.3, envFromSky: false, shadow: { at: [0, 0], range: 30, size: 3072 } },
  },
  floor: { size: 60 }, trackTheme: { covered: true, ownEdges: true, road: '#8d7c60', lineLift: 0.014 },
  track: {
    scale: 1, roadHalf: 1.65, spacing: 0.6, checkpoints: 14, lineMargin: 0.55, freeRoam: true, checkpointHalf: 2.4, barrierHeight: 0.13, barrierThick: 0.08,
    start: { x: -6, z: 13.3 },
    corners: [
      { x: 19.6, z: 13.3, r: 3.6 }, { x: 19.6, z: 1.6, r: 3.4 }, { x: 10.6, z: 1.6, r: 3.2 }, { x: 10.6, z: -5.2, r: 3.2 }, { x: 19.8, z: -5.2, r: 3.2 }, { x: 19.8, z: -13.6, r: 3.6 },
      { x: A[0], z: A[1], r: 4 }, { x: B[0], z: B[1], r: 3.4 }, { x: -8, z: -13.4, r: 4 }, { x: -19.8, z: -13.4, r: 3.6 }, { x: -19.8, z: -3.4, r: 3.4 }, { x: -12.4, z: -3.4, r: 3.4 }, { x: -12.4, z: 4.6, r: 3.4 }, { x: -19.8, z: 4.6, r: 3.4 }, { x: -19.8, z: 13.3, r: 3.6 },
    ],
    elevation: [{ at: at(K.up), y: 0 }, { at: at(K.lip), y: K.h, linear: true }, { at: at(K.land), y: 0 }],
    gaps: [{ from: at(K.lip), to: at(K.land) }],
    airZones: [{ from: at(K.up), to: at(8.6) }],
    aiLimit: [{ from: [15, -13.6], to: at(11), max: 7 }],
    shortcuts: [{ from: [10.6, -1.4], to: [-12.4, 1], via: [[6, -2.4], [4.4, 4.8], [-4.6, 4.8], [-6.2, -1.6]], r: 2.2, roadHalf: 1.15, ai: 0.25, freeRoam: true, aiSpeed: 4.6 }],
  },
  statics: [],
  props: [{ kind: 'ball', at: 0.05, lateral: 1.25, color: 0xc8452e }, { kind: 'can', at: 0.3, lateral: -1.2, color: 0x4a7a56 }, { kind: 'carton', at: 0.62, lateral: 1.25 }, { kind: 'ball', at: 0.8, lateral: -1.25, color: 0xd87a1c }],
  environment({ scene, world, RAPIER, track }) { return buildTradgarden({ scene, world, RAPIER, track, night: this.night }); },
};
