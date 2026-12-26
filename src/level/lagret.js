import { buildLagret } from './lagretArt.js';

// ---------------------------------------------------------------------------
// Nivå: Lagret. Ett varuhuslager på natten före leverans: pallgången mellan
// de höga ställen, ut på lastkajen, upp för bakgavellyften och rakt igenom en
// container med hopp ut på andra sidan, packhallen under rullbanan,
// plocklagret med färgglada backar, returerna och truckrummet.
//
// Genvägen går från packhallen in under pallställen och ut bland truckarna.
// ---------------------------------------------------------------------------

const Z = 14, EX = 19.6, NZ = -13.8, WX = -19.6, TX = -12.6;
const tube = (x, z, H, turn = 0, col = [1.4, 1.36, 1.26], r = 3.1) => ({ x, y: H - 0.6, z, col, r, tube: true, turn });
export const ROOMS = [
  { id: 'pall', x0: -16.5, x1: 15.6, z0: 10.2, z1: 17, H: 5.0, wall: ['corrugated', 0xb4b8b8], dado: ['concwall', 0x5c6a76, 1.2], trim: null, floor: ['concrete', 0x74726e], ceil: ['corrugated', 0x7c8286], amb: [0.42, 0.42, 0.42], lamps: [-13.6, -8.6, -3.6, 1.4, 6.4, 11.4].flatMap((x) => [tube(x, 12.7, 5), tube(x, 15.3, 5)]) },
  { id: 'kaj', x0: 15.6, x1: 23.5, z0: -2, z1: 17, H: 4.8, wall: ['concwall', 0x8c9aa4], dado: ['concwall', 0xb8902c, 0.9], trim: null, floor: ['concrete', 0x6c7072], ceil: ['corrugated', 0x6c767c], amb: [0.38, 0.4, 0.43], lamps: [[17, 14], [22.2, 14], [17, 9.6], [22.2, 9.6], [16.8, 0], [22.4, 0], [19.6, -0.8]].map(([x, z]) => tube(x, z, 4.8, 1, [1.25, 1.36, 1.46])).concat([3, 6].map((z) => ({ x: EX, y: 2.55, z, col: [1.7, 1.3, 0.85], r: 2.2, strip: true }))) },
  { id: 'pack', x0: 8, x1: 23.5, z0: -17, z1: -2, H: 4.2, wall: ['render', 0xb4bcae], dado: ['render', 0x46705a, 1.25], trim: null, floor: ['concrete', 0x7e7f78], ceil: ['corrugated', 0x868c86], amb: [0.44, 0.44, 0.41], lamps: [[11, -5], [16, -5], [22, -5], [11, -10], [16, -9], [22, -10], [11, -15.6], [16.6, -15.6], [22, -15.6]].map(([x, z]) => tube(x, z, 4.2)) },
  { id: 'plock', x0: -8.6, x1: 8, z0: -17, z1: -5.2, H: 3.6, wall: ['render', 0xc0a868], dado: ['render', 0x8a6c2c, 1.2], trim: null, floor: ['concrete', 0x827c70], ceil: ['render', 0xb8b4a4], amb: [0.44, 0.42, 0.37], lamps: [[-6, -8], [-6, -15.6], [0, -6.6], [0, -12.4], [6, -8], [6, -15.6]].map(([x, z]) => tube(x, z, 3.6, 0, [1.5, 1.4, 1.16])) },
  { id: 'retur', x0: -23.5, x1: -8.6, z0: -17, z1: -5, H: 3.8, wall: ['brick', 0x9c8478], dado: null, trim: null, floor: ['concrete', 0x706a64], ceil: ['corrugated', 0x6e6c6a], amb: [0.38, 0.36, 0.34], lamps: [[-11, -11], [-11, -15.8], [-16, -11], [-16.4, -15.8], [-21.8, -11], [-21.8, -15.8], [-17, -6.4]].map(([x, z]) => tube(x, z, 3.8, 1, [1.5, 1.28, 1.04])) },
  { id: 'truck', x0: -23.5, x1: -8.6, z0: -5, z1: 10.2, H: 4.2, wall: ['concwall', 0xa8a294], dado: ['concwall', 0xc8961e, 1.1], trim: null, floor: ['concrete', 0x66665f], ceil: ['corrugated', 0x5c605e], amb: [0.36, 0.36, 0.34], lamps: [[-22, -2.4], [-16, -3], [-21.6, 2.8], [-16, 4.4], [-10.2, 0], [-10.2, 5], [-15.4, 8.8]].map(([x, z]) => tube(x, z, 4.2)) },
  { id: 'stall', x0: -8.6, x1: 8, z0: -5.2, z1: 5.4, H: 4.6, wall: ['corrugated', 0x5c7488], dado: null, trim: null, floor: ['concrete', 0x62666a], ceil: ['corrugated', 0x4c545a], amb: [0.29, 0.31, 0.35], lamps: [[6, -1.4], [3.6, 3.6], [-1, -2.6], [-3.4, 3.8], [-6.6, -0.4]].map(([x, z]) => tube(x, z, 4.6, 0, [1.05, 1.25, 1.5])) },
];
// box: bakgavellyften (up till in), containern (in till ut), dess uppböjda tröskel (lip) och landningen
export const KEYS = { Z, EX, NZ, WX, TX, box: { up: 9.9, in: 7.1, sill: 2.7, lip: 1.5, land: -0.1, h: 0.44, top: 0.58 }, belt: { z: -10.7, x: 11.2, y: 1.85 }, under: [[6.9, -3.2], [0.6, 3]] };
const { box: B } = KEYS;

export const lagret = {
  id: 'lagret', name: 'Lagret', layout: 4, laps: 3,
  indoor: { x0: -23.5, x1: 23.5, z0: -17, z1: 17, H: 4.6 }, framed: 0.9,
  sky: 0xb8c4cc, fog: { near: 60, far: 240, color: 0xb8c0c4 },
  lighting: { sun: { color: 0xfff0d8, intensity: 1.2, offset: [8, 20, 6] }, hemi: { sky: 0xf0f0ec, ground: 0x8a8274, intensity: 1.35 }, exposure: 1.0, envIntensity: 0.42, shadow: { at: [0, 0], range: 30, size: 2048 } },
  look: { ao: 0, contrast: 1.13, saturation: 1.05, bloom: 0.3, vignette: 0.24, sharpen: 0.1 },
  evening: {
    sky: 0x141a30, fog: { near: 60, far: 240, color: 0x1c2238 }, look: { ao: 0, contrast: 1.13, bloom: 0.42, warmth: 0.02 },
    lighting: { sun: { color: 0x9fb4ff, intensity: 0.5, offset: [8, 20, 6] }, hemi: { sky: 0xffe2c0, ground: 0x6a5c4c, intensity: 0.9 }, exposure: 1.0, envIntensity: 0.24, envFromSky: false, shadow: { at: [0, 0], range: 30, size: 2048 } },
  },
  floor: { size: 60 }, trackTheme: { covered: true, ownEdges: true, road: '#7c7a76', lineLift: 0.014 },
  track: {
    scale: 1, roadHalf: 1.65, spacing: 0.6, checkpoints: 14, lineMargin: 0.55, freeRoam: true, checkpointHalf: 2.4, barrierHeight: 0.13, barrierThick: 0.08,
    start: { x: -4.6, z: Z },
    corners: [
      { x: EX, z: Z, r: 3.8 }, { x: EX, z: NZ, r: 3.8 }, { x: 6.4, z: NZ, r: 4 }, { x: 1.8, z: -8.8, r: 4 }, { x: -1.8, z: -8.8, r: 4 }, { x: -6.4, z: NZ, r: 4 },
      { x: WX, z: NZ, r: 3.6 }, { x: WX, z: -1.6, r: 3.6 }, { x: TX, z: 3.4, r: 3.6 }, { x: TX, z: Z, r: 3.7 },
    ],
    elevation: [{ at: [EX, B.up], y: 0 }, { at: [EX, B.in], y: B.h, linear: true }, { at: [EX, B.sill], y: B.h, linear: true }, { at: [EX, B.lip], y: B.top, linear: true }, { at: [EX, B.land], y: 0 }],
    gaps: [{ from: [EX, B.lip], to: [EX, B.land] }],
    airZones: [{ from: [EX, B.up], to: [EX, -5.4] }],
    aiLimit: [{ from: [EX, 11], to: [EX, -1], max: 7 }],
    shortcuts: [{ from: [EX, -5.4], to: [TX, 7.2], via: [[17, -8], [13, -8], [9.6, -3.2], [5, -3.2], [3.4, 3], [-1.8, 3], [-3, -3], [-6.6, -2.8], [-7, 1.6], [-11.2, 3.4]], r: 2.1, roadHalf: 1.15, ai: 0.25, freeRoam: true, aiSpeed: 4.2 }],
  },
  statics: [],
  props: [{ kind: 'carton', at: 0.09, lateral: 1.3 }, { kind: 'carton', at: 0.094, lateral: 1.05 }, { kind: 'cone', at: 0.4, lateral: 1.35 }, { kind: 'carton', at: 0.62, lateral: -1.25 }, { kind: 'carton', at: 0.624, lateral: -1.0 }, { kind: 'cone', at: 0.8, lateral: 1.35 }],
  environment({ scene, world, RAPIER, track }) { return buildLagret({ scene, world, RAPIER, track, night: this.night }); },
};
