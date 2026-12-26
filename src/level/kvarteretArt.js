import { rng, artCache } from './artKit.js';
import { MATERIALS as HOME } from './kitchenSurface.js';
import { surface, plasterMaps, woodMaps, paintMaps, std } from './surfaceKit.js';
import { SITE } from './siteSurface.js';
import { roomCtx, solid, frame } from './roomKit.js';
import { openPlan, buildRooms, hangWalls, roomAt } from './roomPlan.js';
import { layRoad, fillWalls, fillEdges, guardEdges, claim } from './roadside.js';
import { gravelMaps, brickEdging } from './gardenGround.js';
import { asphaltMaps, wearMap } from './hoodGround.js';
import { addPark } from './gardenPark.js';
import { PI } from './propKit.js';
import * as Y from './yardKit.js';
import * as I from './kvarteretItems.js';
import * as S from './kvarteretShow.js';
import { digger } from './kvarteretFordon.js';
import { culvert, shedRoof } from './tradgardenShow.js';
import { ROOMS, KEYS as K } from './kvarteret.js';

// ---------------------------------------------------------------------------
// Bygger Kvarteret: plank, murar och häckar mellan rummen, asfalt, betong,
// jord och marksten på vägen, och husen runt om. Rummen står i kvarteret.js,
// sakerna i kvarteretItems.js och de stora byggena i kvarteretShow.js.
// ---------------------------------------------------------------------------

const cached = artCache(), GAR = 0x8c9080;
const soil = (key, k = 1, m = 0.5) => () => cached('m_' + key, () => surface('kv' + key, plasterMaps(), { metres: m, relief: 1.3, roughness: 1, color: `c *= ${(1.1 * k).toFixed(2)} + (t.a - 0.5) * 2.2; c *= 0.72 + mid.g * 0.55; c *= 0.86 + big.g * 0.28;` }));
const gravel = (key, color) => () => cached('m_' + key, () => surface('kv' + key, gravelMaps(), { metres: 0.68, relief: 0.95, roughness: 0.92, offset: -3, rough: 'mix(gN.a, 0.45, smoothstep(0.5, 0.75, gM.g) * 0.4)', color }));
const MATERIALS = {
  ...HOME, ...SITE, skylt: I.SKYLT.material, jord: soil('jord'), slitjord: soil('slitjord', 1.7, 0.8), mull: soil('mull', 1.6), sand: soil('sand', 1.8, 0.25),
  terra: () => cached('m_terra', () => surface('kvterra', plasterMaps(), { metres: 0.35, relief: 0.35, roughness: 0.9, color: 'c *= 2.0; c *= 0.8 + mid.g * 0.4; c = mix(c, vec3(0.62, 0.56, 0.48), smoothstep(0.6, 0.86, mid.b) * 0.4);' })),
  sten: () => cached('m_sten', () => surface('kvsten', plasterMaps(), { metres: 0.4, relief: 0.8, roughness: 0.92, color: 'c *= 2.0; c *= 0.74 + mid.g * 0.5; c = mix(c, vec3(0.16, 0.19, 0.07), smoothstep(0.66, 0.9, mid.b * 0.6 + big.g * 0.4) * 0.4);' })),
  plankvirke: () => cached('m_virke', () => surface('kvvirke', woodMaps(), { metres: 1.2, tri: false, relief: 0.8, roughness: 0.85, color: 'c *= 2.0; c *= 0.74 + mid.g * 0.5; c = mix(c, c * vec3(0.55, 0.6, 0.42), smoothstep(0.3, 0.0, vW.y) * 0.5);' })),
  // Målat staket: färgen har flagnat fläckvis och nertill är det mörkt av regnstänk
  staket: () => cached('m_staket', () => surface('kvstaket', woodMaps(), { metres: 1.2, tri: false, relief: 1.1, roughness: 0.84, color: 'c *= 2.0; c *= 0.76 + mid.g * 0.46; float old = smoothstep(0.6, 0.84, mid.b * 0.55 + t.g * 0.5); c = mix(c, c * vec3(0.8, 1.5, 1.7), old * 0.35); c *= mix(0.55, 1.0, smoothstep(0.0, 0.5, vW.y));' })),
  enamel: () => cached('m_enamel', () => surface('kvlack', paintMaps(), { metres: 0.3, relief: 0.2, roughness: 0.5, color: 'c *= 2.0; c *= 0.82 + mid.g * 0.32; c = mix(c, vec3(0.2, 0.1, 0.05), smoothstep(0.78, 0.9, mid.b * 0.7 + t.a * 0.3) * 0.6);' })),
  plastic: () => cached('m_plast', () => surface('kvplast', plasterMaps(), { metres: 0.2, relief: 0.12, roughness: 0.44 })),
  billack: () => cached('m_billack', () => surface('kvbillack', paintMaps(), { metres: 0.5, relief: 0.05, roughness: 0.3, metalness: 0.15, envMapIntensity: 1.5, rough: '0.24 + gM.g * 0.16 + smoothstep(0.7, 0.2, vW.y) * 0.2', color: 'c = vec3(0.92 + mid.g * 0.1); c = mix(c, vec3(0.42, 0.36, 0.28), smoothstep(0.62, 0.25, vW.y) * (0.25 + mid.b * 0.45));' })), // vägdamm nertill
  pane: () => cached('m_ruta', () => std({ roughness: 0.08, metalness: 0.25, envMapIntensity: 1.6 })),
  lakan: () => cached('m_lakan', () => { const m = surface('kvlakan', plasterMaps(), { metres: 0.4, relief: 0.35, roughness: 0.95, side: 2, color: 'c *= 1.0; c = vec3(dot(c, vec3(0.333))) * 0.5 + 0.72;' }); return m; }),
  bark: () => cached('m_bark', () => surface('kvbark', plasterMaps(), { metres: 0.3, relief: 1.6, roughness: 1, color: 'c *= 1.6 + (t.a - 0.5) * 2.0;' })),
  damm: () => cached('m_damm', () => surface('kvvatten', plasterMaps(), { metres: 1.7, relief: 0.1, roughness: 0.05, metalness: 0.1, envMapIntensity: 1.5, rough: '0.06 + gM.g * 0.05', color: 'c = vec3(0.9);' })),
  // Tegelpannor: vågen och skiften räknas i skuggaren, uv i meter
  taktegel: () => cached('m_taktegel', () => surface('kvtak', plasterMaps(), { metres: 1.1, tri: false, relief: 0.5, roughness: 0.9, color: 'c *= 2.0; c *= 0.74 + mid.g * 0.5; { float a = at.x * 27.3, q = fract(at.y / 0.34); gN.x += cos(a) * 0.9; gN.y += smoothstep(0.88, 1.0, q) * 1.2; c *= (0.78 + 0.24 * sin(a)) * (0.55 + 0.45 * smoothstep(0.0, 0.16, q)); }' })),
  asfalt: () => cached('m_asfalt', () => {
    const m = surface('kvasfalt', asphaltMaps(), { metres: 0.7, relief: 0.75, roughness: 0.92, offset: -3, head: 'uniform sampler2D tWear;', rough: 'gN.a + 0.05', color: `
      vec4 wear = texture2D(tWear, vW.xz / 6.5 + (mid.rg - 0.5) * 0.012); float patched = smoothstep(0.4, 0.6, wear.a), rim = patched * (1.0 - patched) * 4.0;
      c *= mix(vec3(0.95, 0.96, 1.0), vec3(1.5, 1.42, 1.28), smoothstep(0.3, 0.72, big.r * 0.6 + mid.g * 0.4)) * (0.9 + big.b * 0.28); c = mix(c, c * 0.66, patched);
      c = mix(c, vec3(0.24, 0.2, 0.15), smoothstep(0.55, 0.85, mid.b * 0.5 + big.g * 0.5) * smoothstep(0.5, 0.15, t.a) * 0.6); c = mix(c, vec3(0.26, 0.22, 0.17) * (0.7 + t.a), smoothstep(1.1, 1.65, abs(vS.x) + (mid.g - 0.5) * 0.5) * 0.5);
      c *= 1.0 - wear.b * 0.5; c = mix(c, vec3(0.016), max(wear.r, rim * 0.6) * 0.85); c = mix(c, vec3(0.03), wear.g * 0.8);` }), f = m.onBeforeCompile;
    m.onBeforeCompile = (s) => { f(s); s.uniforms.tWear = { value: wearMap() }; }; return m;
  }),
  hjulspar: gravel('hjulspar', 'float rut = exp(-pow((abs(vS.x) - 0.75) / 0.34, 2.0)), w = smoothstep(0.5, 0.76, big.r * 0.55 + mid.g * 0.45 + rut * 0.1); c *= 1.1 * (0.78 + big.g * 0.45); c = mix(c, vec3(0.27, 0.2, 0.135) * (0.6 + t.a * 0.7), 0.35 + rut * 0.45); c *= mix(1.0, 0.6, w);'),
  grus: gravel('grus', 'float rut = exp(-pow((abs(vS.x) - 0.72) / 0.3, 2.0)), w = smoothstep(0.52, 0.76, big.r * 0.55 + mid.g * 0.45 + rut * 0.07); c *= 1.15 * (0.8 + big.g * 0.4); c = mix(c, vec3(0.25, 0.205, 0.148) * (0.7 + t.a * 0.6), rut * 0.42); c *= mix(1.0, 0.62, w); c = mix(c, vec3(0.085, 0.11, 0.026) * (0.6 + t.a), smoothstep(0.5, 0.8, mid.b * 0.6 + big.b * 0.4) * smoothstep(1.25, 1.6, abs(vS.x)) * 0.8);'),
};
const ROAD = { gata: ['asfalt', 0xffffff], garage: ['concrete', 0x98948a], bygge: ['hjulspar', 0xe0d0b8], tvatt: ['slab', 0x8c857a], altan: ['hjulspar', 0xc8b8a0], syren: ['grus', 0xdcd0c0], mitt: ['mull', 0x74604a] };

export function buildKvarteret({ scene, world, RAPIER, track, night }) {
  const C = roomCtx(scene, world, RAPIER, MATERIALS, night), by = (id) => ROOMS.find((r) => r.id === id);
  openPlan(C, ROOMS); Y.sow();
  const { walls } = buildRooms(C, track, { rooms: ROOMS, doorH: 2.35, pad: 0.3, t: 0.2, trim: ['wood', 0x9a8c74], outside: ['boards', GAR], cornice: false, portal: (F, d, w) => { const x = w.along === 'x'; S.garageDoor(F, d, x ? -1 : (w.pos?.id === 'garage' ? 1 : -1), x ? 'bygge' : 'gata'); return true; } });
  layRoad(C, track, (room, i, T) => Math.abs(T.pts[i].y) < 0.012 && { key: ROAD[room.id][0], col: ROAD[room.id][1] });
  shedRoof(C, by('garage'), GAR);
  S.trench(C, track, K); digger(frame(C, 15.1, 5.2, PI / 2 - 0.05)); claim(C, 15.1, 4.6, 1.15, 3.4); S.siteHut(C, 13.9, -5.2, PI / 2);
  S.deck(C, track, K.deck); S.cellar(C, K.deck);
  if (track.shortcuts?.length) culvert(C, track, K.pipe);
  borders(C, track); houses(C); trees(C, track);
  for (const [x, z0, z1, s] of [[-13.6, 9.9, 16.7, 3], [-2.2, 9.9, 16.7, 9], [6.4, 9.9, 16.7, 14]]) S.overLine(C, x, z0, x + 0.5, z1, s, { y: 3.05, low: 1.7 });
  S.overLine(C, 5.9, -8.9, 11.4, -8.2, 5, { low: 1.6 }); S.overLine(C, -3.6, -9.6, 2.0, -8.8, 7, { low: 1.6 });
  fillWalls(C, track, I.WALLS, { seed: 31, t: 0.2 });
  fillEdges(C, track, I.EDGES, { seed: 29, gap: 0.1 });
  guardEdges(C, track, { close: 1 });
  hangWalls(C, walls, I.HANGINGS, rng(12), { t: 0.2 });
  const extra = scene ? brickEdging(scene, track, { onBridge: (x, z) => !['gata', 'syren'].includes(roomAt(ROOMS, x, z)?.id) }) : [];
  Y.grow(C, track, { lawn: (r) => r.grass, extra });
  if (scene) addPark(scene, { radius: 66, h: 24, night });
  C.B?.flush(C.scene);
  return [];
}

// Gränserna mellan rummen: varje sida har sitt eget staket, mur eller häck
function borders(C, track) {
  const w = (along, c, a, b) => ({ along, c, a, b }), row = (l, o) => S.fence(C, track, l, o).map((h) => [l, h]);
  row(w('x', 17, -23.5, 12.4), { h: 1.85, seed: 2, face: 1 }); row(w('z', -23.5, 9.6, 17), { h: 1.85, seed: 3, face: -1 });
  for (const [l, h] of row(w('x', 9.6, -23.5, 12.4), { kind: 'mur', h: 1.95, col: 0xa89c88, ivy: 0.3, seed: 4, pad: 0.4 })) S.gate(C, l, h, ['syren', 'gata'], { stone: true });
  row(w('z', 23.5, -17, 8), { kind: 'ply', h: 2.05, seed: 5, face: 1 }); row(w('x', -17, 12.4, 23.5), { kind: 'ply', h: 2.05, seed: 6, face: -1 });
  for (const [l, h] of row(w('z', 12.4, -17, 8), { kind: 'plank', h: 1.9, col: 0x8f8a7c, seed: 7, face: 1 })) S.gate(C, l, h, ['bygge', 'tvatt']);
  row(w('x', -17, -4.4, 12.4), { h: 1.75, col: 0xd4d0c2, seed: 8, face: -1 });
  for (const [l, h] of row(w('z', -5, -17, -1.2), { kind: 'plank', h: 1.85, col: 0x7d8f86, seed: 9 })) S.gate(C, l, h, ['tvatt', 'altan'], { clear: 2.0 });
  for (const [l, h] of row(w('x', -1.2, -5, 12.4), { h: 1.7, col: 0x5f7f78, seed: 10 })) S.gate(C, l, h, ['tvatt', 'ror'], { clear: 1.75 });
  for (const h of Y.hedgeRow(C, track, w('z', -5, -1.2, 9.6), { h: 2.0, d: 0.6, pad: 0.4 })) S.gate(C, w('z', -5, -1.2, 9.6), h, ['ror', 'syren'], { clear: 1.75 });
  Y.hedgeRow(C, track, w('z', -23.5, -17, 9.6), { h: 2.2, d: 0.7 }); Y.hedgeRow(C, track, w('x', -17, -23.5, -18.9), { h: 2.2, d: 0.7 });
  const l = w('x', -10, -23.5, -5); for (const h of Y.hedgeRow(C, track, l, { h: 2.0, d: 0.6, pad: 0.72 })) S.gate(C, l, { ...h, w: h.w - 0.6 }, ['syren', 'altan']);
}
function houses(C) {
  S.villa(C, -11.6, -21, 0, { w: 14.4, d: 9, base: 2.1, h: 3, col: 0xb8924a, roof: 0x7a4030, seed: 1, wing: true });
  S.villa(C, 5.4, -25.5, 0, { w: 11, d: 8, col: 0x9a3a2a, roof: 0x4a4642, seed: 2 }); S.villa(C, -14, 27, PI, { w: 12, d: 8, col: 0xa8b0a4, roof: 0x7a4030, seed: 3 }); S.villa(C, 5, 28, PI, { w: 10, d: 8, col: 0xc4b070, roof: 0x55504c, seed: 4, h: 3.4 });
  S.villa(C, -34, -2, PI / 2, { w: 11, d: 8, col: 0x8a3a2c, roof: 0x55504c, seed: 5 }); S.framework(C, 30.5, -5, PI / 2); S.villa(C, 33, 14, -PI / 2, { w: 10, d: 8, col: 0xb8b4a4, roof: 0x7a4030, seed: 6 });
}

// Träd bakom staketen och syrener som hänger in över bakgatan
function trees(C, track) {
  if (!C.B) return; const r = rng(23);
  for (const [x, z, h, s] of [[-24.8, 19.5, 9, 3.2], [-6, 20.5, 8, 3], [13.5, 20, 9.5, 3.4], [21, 21, 8, 3], [27, 18, 10, 3.6], [27, -15, 9, 3.2], [18, -21, 9, 3.2], [-2.6, -20.5, 8, 2.8], [13, -20.5, 10, 3.6], [-21.5, -21.5, 9, 3.2], [-27.5, -12, 10, 3.6], [-27, 8, 8.5, 3], [-28, 16, 10, 3.5]]) Y.G.trees.push({ x, y: 0, z, h: h + r(), s, seed: Math.round(x * 7 + z * 3 + 400), tint: r() * 0.5 });
  for (let k = 0; k < 22; k++) { const a = k / 22 * 6.283; Y.G.trees.push({ x: Math.cos(a) * (42 + r() * 8), y: 0, z: Math.sin(a) * (38 + r() * 8), h: 10 + r() * 6, s: 3.4 + r() * 1.6, seed: k * 7 + 5, tint: r() * 0.4, far: true }); }
  for (const [x, z] of [[-2.6, 7.6], [9.4, 7.4], [-3.4, 2.2], [3.4, 1.0]]) if (Y.edgeDist(track, x, z) > 0.35) { Y.G.trees.push({ x, y: 0, z, h: 4.4 + r(), s: 1.6 + r() * 0.4, seed: Math.round(x * 9 + z * 5 + 90), tint: 0.2 }); solid(C, 0.13, 1, 0.13, x, 1, z); claim(C, x, z, 0.3, 0.3); }
  for (let x = -22.6; x < 11.6; x += 1.15) if (r() < 0.8) Y.G.plants.push({ kind: 'syren', x: x + r() * 0.5, y: 0, z: 17.75 + r() * 0.35, s: 1.18 + r() * 0.3 });
  for (let z = -15; z < 8; z += 1.3) if (r() < 0.45) Y.G.plants.push({ kind: 'syren', x: -24.3, y: 0, z, s: 1.3 });
}
