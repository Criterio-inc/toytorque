import { buildOrmen } from './ormenArt.js';

// ---------------------------------------------------------------------------
// Nivå: Ormen. En skejtränna av betong, nedsänkt i en park: platt botten och
// välvda väggar på båda sidor hela varvet. Startkanalen med hopp över en
// trappa, under gångbron, uppför slingan, ner i skålen, genom betongröret och
// hem längs den målade raksträckan.
//
// Ingen genväg: den som bär fart upp på väggen kortar kurvorna själv.
// ---------------------------------------------------------------------------

export const START = 14, HOME = 21, EAST = 29;
export const STAIR = { up: -2.2, lip: 3.8, land: 5.0, h: 0.5 };
export const BRIDGE = { x0: 16.6, x1: 33.6, z: 8.6, w: 2.8, y: 2.55 };
export const PIPE = { from: [-12, -17.5], to: [-2.5, -17.5] };
// Rännans delar: [namn, från punkt], i körriktningen. Varje del har sin egen färg.
export const PARTS = [['start', [-20.9, 17.4]], ['bro', [16, START]], ['slinga', [18, 3]], ['skal', [-18, 3.5]], ['ror', [-16.6, -13.5]], ['vag', [1.5, -15]], ['hem', [20, -18]]];

export const ormen = {
  id: 'ormen',
  name: 'Ormen',
  layout: 1,
  laps: 3,
  framed: 0.97,
  sky: 0x9fcdf2,
  fog: { near: 60, far: 210, color: 0xcfd8cf },
  skyDome: { top: 0x3f7cc4, horizon: 0xf0dcc0, cloud: 0xfff2e0, cloudShade: 0xb8a8a4, coverage: 0.4 },
  lighting: {
    sun: { color: 0xffd296, intensity: 4.6, offset: [-15, 13, 10] },
    hemi: { sky: 0xbcd4ff, ground: 0x7a705c, intensity: 0.85 },
    exposure: 1.0, envIntensity: 0.5, shadow: { range: 24, size: 3072 },
  },
  look: { ao: 0.6, contrast: 1.12, saturation: 1.08, warmth: 0.02, bloom: 0.26, vignette: 0.2 },
  floor: { size: 110 },
  trackTheme: { covered: true, ownEdges: true, road: '#9a968e', lineLift: 0.012 },
  evening: {
    look: { ao: 0.5, bloom: 0.45 },
    lighting: { sun: { color: 0xff9a6a, intensity: 2.0, offset: [-22, 8, 12] }, hemi: { sky: 0x8d9fe0, ground: 0x5a5058, intensity: 1.35 }, exposure: 1.15 },
  },
  track: {
    scale: 1, roadHalf: 1.75, spacing: 0.6, checkpoints: 24, lineMargin: 0.35, freeRoam: true, checkpointHalf: 3.6,
    barrierHeight: 0.13, barrierThick: 0.08,
    start: { x: -11, z: START },
    corners: [
      { x: 21.5, z: START, r: 5.5 }, { x: 21.5, z: 3, r: 4.6 }, { x: 13.5, z: 3, r: 4.5 }, { x: 8, z: -3, r: 4.4 }, { x: 0.5, z: 3.5, r: 4.4 }, { x: -7, z: -3, r: 4.4 }, { x: -14, z: 3.5, r: 4.6 },
      { x: -24.5, z: 3.5, r: 5.8 }, { x: -24.5, z: -8.5, r: 4.6 }, { x: -17, z: -9.5, r: 3.9 }, { x: -16, z: -17.5, r: 3.8 }, { x: 0, z: -17.5, r: 4.8 }, { x: 3.5, z: -11, r: 4.8 }, { x: 11, z: -11, r: 4 },
      { x: 13.5, z: -18, r: 4 }, { x: EAST, z: -18, r: 5 }, { x: EAST, z: HOME, r: 5 }, { x: -21, z: HOME, r: 3.45 }, { x: -21, z: START, r: 3.45 },
    ],
    elevation: [
      { at: [STAIR.up, START], y: 0 }, { at: [STAIR.lip, START], y: STAIR.h, linear: true }, { at: [STAIR.land, START], y: 0, linear: true },
      { at: [21.5, 5], y: 0 }, { at: [8, -2], y: 0.8 }, { at: [-7, -2], y: 1.3 }, { at: [-15, 3.5], y: 1.3 }, { at: [-24.5, -3], y: 0 }, { at: [-2, -17.5], y: 0 }, { at: [5, -11], y: 0.9 }, { at: [12, -13], y: 0.9 }, { at: [24, -18], y: 0 },
    ],
    gaps: [{ from: [STAIR.lip, START], to: [STAIR.land, START] }],
    airZones: [{ from: [STAIR.up, START], to: [STAIR.land, START] }],
  },
  statics: [],
  props: [
    { kind: 'can', at: 0.3, lateral: 1.5, color: 0xd9513a }, { kind: 'can', at: 0.302, lateral: 1.3, color: 0x3a8ad9 }, { kind: 'ball', at: 0.44, lateral: -1.4, color: 0xf0c43a }, { kind: 'cone', at: 0.72, lateral: 1.6, color: 0xe8672a }, { kind: 'cone', at: 0.735, lateral: -1.6, color: 0xe8672a },
  ],
  environment({ scene, world, RAPIER, track }) { return buildOrmen({ scene, world, RAPIER, track, night: this.night }); },
};
