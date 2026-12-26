import { rng, artCache } from './artKit.js';
import { MATERIALS as HOME } from './kitchenSurface.js';
import { surface, plasterMaps, woodMaps, paintMaps } from './surfaceKit.js';
import { SITE } from './siteSurface.js';
import { roomCtx, box, rgb, solid } from './roomKit.js';
import { openPlan, buildRooms, hangWalls, casing, roomAt } from './roomPlan.js';
import { layRoad, fillWalls, fillEdges, guardEdges, claim, dressRaised, placeItem } from './roadside.js';
import { gravelMaps, brickEdging } from './gardenGround.js';
import { addPark } from './gardenPark.js';
import { PI } from './propKit.js';
import * as Y from './yardKit.js';
import * as I from './tradgardenItems.js';
import { pergola, glasshouse, pond, bridge, culvert, shedRoof } from './tradgardenShow.js';
import { ROOMS, KEYS as K } from './tradgarden.js';

// ---------------------------------------------------------------------------
// Bygger Trädgården: häckarna mellan rummen, vägen i grus, tegel och plank,
// och allt som växer. Rummen står i tradgarden.js, sakerna i tradgardenItems.js
// och de stora byggena i tradgardenShow.js.
// ---------------------------------------------------------------------------

const cached = artCache(), RED = 0x7c3428;
const soil = (key, k = 1) => () => cached('m_' + key, () => surface('tradg' + key, plasterMaps(), { metres: 0.5, relief: 1.3, roughness: 1, color: `c *= ${(1.1 * k).toFixed(2)} + (t.a - 0.5) * 2.2; c *= 0.72 + mid.g * 0.55; c *= 0.86 + big.g * 0.28;` }));
const MATERIALS = {
  ...HOME, ...SITE, skylt: I.SKYLT.material, jord: soil('jord'), mull: soil('mull', 1.6),
  terra: () => cached('m_terra', () => surface('terra', plasterMaps(), { metres: 0.35, relief: 0.35, roughness: 0.9, color: 'c *= 2.0; c *= 0.8 + mid.g * 0.4; c = mix(c, vec3(0.62, 0.56, 0.48), smoothstep(0.6, 0.86, mid.b) * 0.4);' })), // kalkutslag
  sten: () => cached('m_sten', () => surface('kantsten', plasterMaps(), { metres: 0.4, relief: 0.8, roughness: 0.92, color: 'c *= 2.0; c *= 0.74 + mid.g * 0.5; c = mix(c, vec3(0.16, 0.19, 0.07), smoothstep(0.62, 0.86, mid.b * 0.6 + big.g * 0.4) * 0.55);' })),
  plankvirke: () => cached('m_virke', () => surface('virke', woodMaps(), { metres: 1.2, tri: false, relief: 0.8, roughness: 0.85, color: 'c *= 2.0; c *= 0.74 + mid.g * 0.5; c = mix(c, c * vec3(0.55, 0.6, 0.42), smoothstep(0.3, 0.0, vW.y) * 0.5);' })),
  enamel: () => cached('m_enamel', () => surface('tradglack', paintMaps(), { metres: 0.3, relief: 0.2, roughness: 0.5, color: 'c *= 2.0; c *= 0.8 + mid.g * 0.36; c = mix(c, vec3(0.2, 0.1, 0.05), smoothstep(0.72, 0.84, mid.b * 0.7 + t.a * 0.3) * 0.7);' })), // rost i lacken
  plastic: () => cached('m_plast', () => surface('tradgplast', plasterMaps(), { metres: 0.2, relief: 0.12, roughness: 0.44 })),
  bark: () => cached('m_bark', () => surface('barken', plasterMaps(), { metres: 0.3, relief: 1.6, roughness: 1, color: 'c *= 1.6 + (t.a - 0.5) * 2.0;' })),
  damm: () => cached('m_damm', () => surface('dammen', plasterMaps(), { metres: 1.7, relief: 0.1, roughness: 0.05, metalness: 0.1, envMapIntensity: 1.5, offset: -2, rough: '0.06 + gM.g * 0.05', color: 'c = vec3(0.035, 0.06, 0.042) * (0.7 + big.g * 0.7);' })),
  grus: () => cached('m_grus', () => surface('trgrus', gravelMaps(), { metres: 0.68, relief: 0.95, roughness: 0.9, offset: -3, rough: 'mix(gN.a, 0.45, smoothstep(0.5, 0.75, gM.g) * 0.5)', color: `
    float rut = exp(-pow((abs(vS.x) - 0.72) / 0.3, 2.0)), w = smoothstep(0.52, 0.76, big.r * 0.55 + mid.g * 0.45 + rut * 0.07);
    c *= 1.15 * (0.8 + big.g * 0.4); c = mix(c, vec3(0.25, 0.205, 0.148) * (0.7 + t.a * 0.6), rut * 0.42); c *= mix(1.0, 0.62, w);
    c = mix(c, vec3(0.085, 0.11, 0.026) * (0.6 + t.a), smoothstep(0.5, 0.8, mid.b * 0.6 + big.b * 0.4) * smoothstep(1.25, 1.6, abs(vS.x)) * 0.8);` })),
};
const ROAD = { rosen: ['grus', 0xe6d8c6], vaxthus: ['slab', 0x766458], hack: ['grus', 0xc8c0a8], damm: ['grus', 0xdcd2c2], bod: ['planklong', 0x7e7468], kok: ['grus', 0xdac8b0], mitt: ['mull', 0x74604a] };
// Nischer i häckgången, där en urna eller en lykta får plats: [x, z]
const NICHE = [[22.4, 1.2], [15.2, 4.2], [8.2, -1.8], [15.2, -8], [22.6, -9.6], [14.6, -16]];

export function buildTradgarden({ scene, world, RAPIER, track, night }) {
  const C = roomCtx(scene, world, RAPIER, MATERIALS, night), by = (id) => ROOMS.find((r) => r.id === id);
  openPlan(C, ROOMS); Y.sow();
  const { walls } = buildRooms(C, track, { rooms: ROOMS, doorH: 2.35, pad: 0.3, t: 0.2, trim: ['wood', 0x9a8464], outside: ['boards', RED], cornice: false, windows: [{ along: 'x', c: -7, at: -14.6, w: 1.5, h: 1.0, y: 1.1 }, { along: 'z', c: -9.2, at: -9.4, w: 1.5, h: 1.0, y: 1.1 }], portal: (F, d, w) => shedDoor(F, d, w) });
  layRoad(C, track, (room, i, T) => Math.abs(T.pts[i].y) < 0.012 && { key: ROAD[room.id][0], col: ROAD[room.id][1] });
  glasshouse(C, track, by('vaxthus')); pond(C, track, K); bridge(C, track, K); shedRoof(C, by('bod')); shedWindow(C);
  dressRaised(C, track, { side: ['wood', 0x6a5a44], thick: 0.05 });
  if (track.shortcuts?.length) culvert(C, track, K.pipe);
  hedges(C, track);
  pergola(C, 3.4, 9.6, 13.3, { bays: 3, seed: 3 }); pergola(C, -16.4, -14.6, 13.3, { bays: 1, seed: 8, half: 1.95 });
  NICHE.forEach(([x, z], k) => { const n = track.nearest(x, z), T = track.pts[n.index]; placeItem(C, track, I.EDGES.hack[k % 4], x, z, Math.atan2(T.x - x, T.z - z), 40 + k); });
  trees(C, track);
  fillWalls(C, track, I.WALLS, { seed: 31, t: 0.2 });
  fillEdges(C, track, I.EDGES, { seed: 39, gap: 0.1 });
  guardEdges(C, track, { close: 1 });
  hangWalls(C, walls, I.HANGINGS, rng(12), { t: 0.2, windows: [{ along: 'x', c: -7, at: -14.6, w: 1.5 }, { along: 'z', c: -9.2, at: -9.4, w: 1.5 }] });
  const paved = (x, z) => { const r = roomAt(ROOMS, x, z); return !r || r.id === 'vaxthus' || r.id === 'bod' || (r.id === 'damm' && x > 2.4); };
  const extra = scene ? brickEdging(scene, track, { onBridge: paved }) : [];
  Y.grow(C, track, { lawn: (r) => r.grass, extra });
  if (scene) addPark(scene, { radius: 62, h: 24, night });
  C.B?.flush(C.scene);
  return [];
}

// Häckarna: höga väggar mellan rummen med klippta portaler, och täta kanter i häckgången
function hedges(C, track) {
  const line = (along, c, a, b, o) => ({ holes: Y.hedgeRow(C, track, { along, c, a, b }, o), w: { along, c } });
  const plate = (key) => (dir, put) => { put(box(1.7, 0.4, 0.03, 0, 0, 0), 'paint', rgb(0xf1ece0)); put(I.SKYLT.plane(dir > 0 ? key[0] : key[1], 1.62, 0.34).translate(0, 0, 0.02), 'skylt', [1, 1, 1]); };
  line('x', 17, -23.5, 12.5, { h: 2.4, d: 0.7 }); line('z', -23.5, 9.6, 17, { h: 2.4, d: 0.7 }); line('z', -23.5, -7, 9.6, { h: 2.1, d: 0.7 });
  line('z', 23.5, -17, 5.4, { h: 2.4, d: 0.7 }); line('x', -17, -9.2, 23.5, { h: 2.3, d: 0.7 }); line('x', 9.6, -9.2, 12.5, { h: 2.2, d: 0.6 }); line('x', 5.4, 7, 12.5, { h: 2.1, d: 0.5 }); line('x', -5, -9.2, 7, { h: 2.1, d: 0.6 });
  const s = line('x', 9.6, -23.5, -9.2, { h: 2.1, d: 0.6, pad: 0.75 }); for (const h of s.holes) Y.hedgeArch(C, s.w, h, { sign: plate(['kok', 'rosen']) });
  const d = line('z', 7, -17, 9.6, { h: 2.1, d: 0.6, pad: 0.72 }); for (const h of d.holes) Y.hedgeArch(C, d.w, h, { clear: h.w > 4 ? 2.3 : 1.75, sign: plate(h.w > 4 ? ['damm', 'hack'] : ['frukt', 'hack']) });
  const m = line('z', -9.2, -7, 9.6, { h: 2.0, d: 0.6, pad: 0.7 }); for (const h of m.holes) Y.hedgeArch(C, m.w, h, { clear: 1.75, sign: plate(['kok', 'frukt']) });
  // Häckgången: häcken följer vägens kant, med nischer
  Y.hedgeAlong(C, track, (p, i, side, T) => { const r = roomAt(C.rooms, p.x, p.z); if (r?.id !== 'hack' || p.x < 7.6 || p.z > 4.6) return null; const o = side * (T.roadHalf + 0.4), x = p.x + T.normals[i].x * o, z = p.z + T.normals[i].z * o; if (NICHE.some(([a, b]) => Math.hypot(a - x, b - z) < 1.35)) return null; const q = roomAt(C.rooms, x, z); return q?.id === 'hack' ? 0 : null; }, { h: 1.75, d: 0.5, off: 0.12 });
}

// Höga träd bakom häckarna, äppelträd i mitten
function trees(C, track) {
  if (!C.B) return; const r = rng(17);
  for (let k = 0; k < 30; k++) { const a = k / 30 * 6.283, x = Math.cos(a) * (29 + r() * 9), z = Math.sin(a) * (23 + r() * 9); Y.G.trees.push({ x, y: 0, z, h: 9 + r() * 6, s: 3 + r() * 1.8, seed: k * 7 + 3, tint: r() * 0.4, far: Math.hypot(x, z) > 32 }); }
  for (const [x, z] of [[1.4, -1.2], [-2.6, -1.8], [-7.4, 4.4], [-5.8, 8.2], [5.6, 8.2], [0, 8.4]]) if (Y.edgeDist(track, x, z) > 0.35) { Y.G.trees.push({ x, y: 0, z, h: 4.2 + r(), s: 1.7 + r() * 0.4, seed: Math.round(x * 9 + z * 5 + 90), tint: 0.2 }); solid(C, 0.13, 1, 0.13, x, 1, z); claim(C, x, z, 0.3, 0.3); }
}

// Bodens öppningar: rödmålade portar uppslagna utåt, skylt ovanför
function shedDoor(F, d, w) {
  casing(F, d.w, d.h, 0.2, ['paint', 0xe6e2d6], 0.13);
  const out = (w.pos?.id === 'bod' ? -1 : 1) * (w.along === 'z' ? -1 : 1), key = w.along === 'x' ? 'kok' : 'damm';
  for (const s of [-1, 1]) { const D = (k, g, c) => F.add(k, g.rotateY(out * s * -0.18).translate(s * (d.w / 2 + 0.14), 0, out * 0.14), c), q = s; for (let k = 0; k < 7; k++) D('wood', box(0.148, d.h - 0.1, 0.03, q * (0.09 + k * 0.152), d.h / 2 + 0.03, 0), rgb(RED).map((c) => c * (0.85 + (k * 37 % 10) * 0.03))); for (const y of [0.35, d.h - 0.35]) D('paint', box(1.05, 0.11, 0.03, q * 0.54, y, out * 0.03), rgb(0xe6e2d6)); D('steel', box(0.4, 0.05, 0.012, q * 0.2, d.h - 0.35, out * 0.05), rgb(0x2a2c2e)); }
  for (const [q, k] of [[out, 'bod'], [-out, key]]) { F.box('paint', 1.7, 0.38, 0.03, 0, d.h + 0.32, q * 0.12, rgb(0xf1ece0)); I.sign(F, k, 1.62, 0.32, 0, d.h + 0.32, q * 0.139, q > 0 ? 0 : PI); }
  return true;
}
function shedWindow(C) {
  if (!C.B) return; const W = rgb(0xe6e2d6);
  for (const [x, z, ry] of [[-14.6, -7, 0], [-9.2, -9.4, PI / 2]]) { const T = (k, g, c) => C.B.add(k, g.rotateY(ry).translate(x, 0, z), c); for (const s of [-1, 1]) { T('paint', box(0.09, 1.12, 0.26, s * 0.75, 1.6, 0), W); T('paint', box(1.6, 0.09, 0.26, 0, 1.6 + s * 0.5, 0), W); } T('paint', box(0.035, 1, 0.04, 0, 1.6, 0), W); T('paint', box(1.5, 0.035, 0.04, 0, 1.6, 0), W); T('glass', box(1.45, 0.96, 0.004, 0, 1.6, 0), rgb(0xdceee6)); }
}
