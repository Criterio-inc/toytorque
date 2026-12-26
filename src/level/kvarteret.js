import { buildKvarteret } from './kvarteretArt.js';

// ---------------------------------------------------------------------------
// Nivå: Kvarteret. Baksidan av ett villakvarter i full skala, en sen eftermiddag:
// bakgatan, garaget, bygget med schaktet, tvättgården, under altanen och
// syrengången. Genvägen går rakt fram genom dagvattenröret på ödetomten.
// ---------------------------------------------------------------------------

const WARM = [1.75, 1.32, 0.88], MILD = [1.5, 1.28, 1.02], COOL = [1.15, 1.25, 1.35];
// Rummen ligger kant i kant och får inte överlappa. grass: gräsmatta
export const ROOMS = [
  { id: 'gata', x0: -23.5, x1: 12.4, z0: 9.6, z1: 17, H: 4, out: true, ceil: null, floor: ['slitjord', 0x6e6250], amb: [0.9, 0.88, 0.86], lamps: [{ x: 6, y: 2.4, z: 11, col: WARM, r: 1.6 }] },
  { id: 'garage', x0: 12.4, x1: 23.5, z0: 8, z1: 17, H: 2.95, wall: ['boards', 0x8d8678], floor: ['concrete', 0x86827a], ceil: ['plank', 0x6d6458], amb: [0.42, 0.41, 0.4], lamps: [{ x: 16.4, y: 2.6, z: 13.3, col: COOL, r: 2.8 }, { x: 15.4, y: 2.2, z: 9.6, col: WARM, r: 2.2 }, { x: 19.8, y: 2.6, z: 11.4, col: MILD, r: 2.8 }] },
  { id: 'bygge', x0: 12.4, x1: 23.5, z0: -17, z1: 8, H: 4, out: true, ceil: null, floor: ['slitjord', 0x86705a], amb: [0.9, 0.86, 0.8], lamps: [] },
  { id: 'tvatt', x0: -5, x1: 12.4, z0: -17, z1: -1.2, H: 4, out: true, grass: true, ceil: null, amb: [0.88, 0.9, 0.88], lamps: [] },
  { id: 'altan', x0: -23.5, x1: -5, z0: -17, z1: -10, H: 4, out: true, ceil: null, floor: ['slitjord', 0x74644e], amb: [0.78, 0.74, 0.68], lamps: [{ x: -9, y: 1.7, z: -12.4, col: WARM, r: 1.7 }, { x: -14.6, y: 1.7, z: -14.4, col: WARM, r: 1.7 }] },
  { id: 'syren', x0: -23.5, x1: -5, z0: -10, z1: 9.6, H: 4, out: true, grass: true, ceil: null, amb: [0.86, 0.86, 0.86], lamps: [] },
  { id: 'mitt', x0: -5, x1: 12.4, z0: -1.2, z1: 9.6, H: 4, out: true, grass: true, ceil: null, amb: [0.86, 0.88, 0.84], lamps: [] },
];

// Schaktet på bygget: rampen börjar vid up, planken slutar vid lip och marken tar vid i land (z, vägen går mot minus z)
const X = 19.5, at = (z) => [X, z];
export const KEYS = { x: X, up: 5.4, lip: 1.9, land: 0.2, h: 0.5, pipe: { x: 0.6, z: 4.8, L: 4.4 }, deck: { x0: -17.6, x1: -5.6, z0: -16.4, z1: -10.5, y: 2.05 } };
const K = KEYS;

export const kvarteret = {
  id: 'kvarteret', name: 'Kvarteret', layout: 4, laps: 3,
  indoor: { x0: -23.5, x1: 23.5, z0: -17, z1: 17, H: 4 }, framed: 0.9,
  sky: 0xf0d8b4, fog: { near: 50, far: 300, color: 0xe2d2b8 },
  skyDome: { top: 0x6a96c8, horizon: 0xf6dcae, cloud: 0xfff2dc, cloudShade: 0xc8b4a4, coverage: 0.42 },
  lighting: { sun: { color: 0xffd49a, intensity: 4.6, offset: [-14, 12, 10] }, hemi: { sky: 0xd4dbe4, ground: 0x7a6c54, intensity: 1.5 }, exposure: 1.0, envIntensity: 0.36, shadow: { at: [0, 0], range: 30, size: 4096 } },
  look: { ao: 0, contrast: 1.09, saturation: 1.04, bloom: 0.3, vignette: 0.18, sharpen: 0.1, warmth: 0.012 },
  evening: {
    sky: 0x2a3050, fog: { near: 50, far: 240, color: 0x4c4860 }, skyDome: { top: 0x24305e, horizon: 0xe0906a, cloud: 0x8a6a80, cloudShade: 0x3a3658, coverage: 0.4 },
    look: { ao: 0, contrast: 1.1, bloom: 0.42, warmth: 0.02 },
    lighting: { sun: { color: 0xff9a68, intensity: 2.0, offset: [-16, 8, 8] }, hemi: { sky: 0x9aa4dc, ground: 0x5a5448, intensity: 1.3 }, exposure: 1.12, envIntensity: 0.3, envFromSky: false, shadow: { at: [0, 0], range: 30, size: 3072 } },
  },
  floor: { size: 60 }, trackTheme: { covered: true, ownEdges: true, road: '#5c5b58', lineLift: 0.014 },
  track: {
    scale: 1, roadHalf: 1.65, spacing: 0.6, checkpoints: 14, lineMargin: 0.55, freeRoam: true, checkpointHalf: 2.4, barrierHeight: 0.13, barrierThick: 0.08,
    start: { x: -8, z: 13.3 },
    corners: [
      { x: X, z: 13.3, r: 3.6 }, { x: X, z: -13.6, r: 3.6 }, { x: 8.6, z: -13.6, r: 3.4 }, { x: 8.2, z: -4.2, r: 3.3 }, { x: 0, z: -4.6, r: 3.3 }, { x: -1.2, z: -13.4, r: 3.4 },
      { x: -19.8, z: -13.4, r: 3.6 }, { x: -19.8, z: -4.2, r: 3.3 }, { x: -10.8, z: -3.4, r: 3.3 }, { x: -10.8, z: 5, r: 3.2 }, { x: -19.8, z: 5, r: 3.3 }, { x: -19.8, z: 13.3, r: 3.6 },
    ],
    elevation: [{ at: at(K.up), y: 0 }, { at: at(K.lip), y: K.h, linear: true }, { at: at(K.land), y: 0 }],
    gaps: [{ from: at(K.lip), to: at(K.land) }],
    airZones: [{ from: at(K.up), to: at(-3.4) }],
    aiLimit: [{ from: at(9), to: at(-8), max: 7.4 }],
    shortcuts: [{ from: [8.4, -7.2], to: [-10.8, 1.4], via: [[8.2, 4.8], [-3.6, 4.8], [-5.2, 0.2]], r: 2.2, roadHalf: 1.15, ai: 0.25, freeRoam: true, aiSpeed: 6.2 }],
  },
  statics: [],
  props: [{ kind: 'ball', at: 0.05, lateral: 1.25, color: 0xd8641c }, { kind: 'carton', at: 0.13, lateral: -1.2 }, { kind: 'can', at: 0.45, lateral: 1.2, color: 0x3a6aa0 }, { kind: 'ball', at: 0.84, lateral: -1.25, color: 0xe8e2d2 }],
  environment({ scene, world, RAPIER, track }) { return buildKvarteret({ scene, world, RAPIER, track, night: this.night }); },
};
