import * as THREE from 'three';
import { rng, artCache } from './artKit.js';
import { MATERIALS as HOME, parquetMaterial } from './kitchenSurface.js';
import { std, surface, plasterMaps, weaveMaps, brushedMaps } from './surfaceKit.js';
import { SITE, checkMaterial } from './siteSurface.js';
import { roomCtx, box, cyl, rod, lathe, rgb, frame } from './roomKit.js';
import { openPlan, buildRooms, hangWalls, casing } from './roomPlan.js';
import { layRoad, layBorder, dressRaised, fillWalls, fillEdges, guardEdges, claim } from './roadside.js';
import { PI, shade } from './propKit.js';
import { ROOMS, KEYS as K } from './leksaksaffaren.js';
import { castle, bridge, trainTable, paperPlane, balloon, lightString, rails, BRIGHT } from './leksaksaffarenShow.js';
import * as I from './leksaksaffarenItems.js';

// ---------------------------------------------------------------------------
// Bygger Leksaksaffären: rummen ur ritningen i leksaksaffaren.js, portarna
// mellan dem, lamporna och det som hänger i taket. Borgen, bron och tågbordet
// finns i leksaksaffarenShow.js och varorna i leksaksaffarenItems.js.
// ---------------------------------------------------------------------------

const cached = artCache(), two = { side: THREE.DoubleSide }, W1 = [1, 1, 1];
const carpet = 'c *= 2.0; c *= 0.8 + mid.g * 0.34; c *= 0.9 + big.g * 0.2;';
const MATERIALS = {
  ...HOME, ...SITE, skylt: I.SKYLT.material, parquet: () => parquetMaterial(true), floor: () => std({ roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }),
  plat: () => cached('l_plat', () => surface('leksaksplat', brushedMaps(), { metres: 0.6, relief: 0.08, roughness: 0.3, metalness: 0.35, envMapIntensity: 1.5, color: 'c *= 2.0; c *= 0.9 + mid.g * 0.2;', ...two })),
  luden: () => cached('l_luden', () => surface('luden', weaveMaps(), { metres: 0.09, relief: 2.2, roughness: 1, envMapIntensity: 0.45, color: 'c *= 2.0; c *= 0.72 + mid.g * 0.56; c *= 0.86 + t.a * 0.28;' })),
  papper: () => cached('l_papper', () => std({ roughness: 0.9, ...two })), planet: () => std({ roughness: 0.6 }),
  steel: () => cached('l_steel', () => std({ roughness: 0.34, metalness: 0.8, ...two })), rubber: () => std({ roughness: 0.82 }), black: () => std({ roughness: 0.3 }),
  roadfelt: () => cached('l_filt', () => surface('leksaksfilt', weaveMaps(), { metres: 0.16, relief: 1, roughness: 1, offset: -4, envMapIntensity: 0.4, color: carpet })),
  roadcarpet: () => cached('l_matta', () => surface('leksaksmatta', weaveMaps(), { metres: 0.24, relief: 1.3, roughness: 0.97, offset: -4, envMapIntensity: 0.45, color: carpet })),
  roadgang: checkMaterial('leksaksgang', [0.2, 0.035, 0.032], [0.52, 0.44, 0.31], 621), roadborg: checkMaterial('leksaksborg', [0.2, 0.37, 0.52], [0.8, 0.68, 0.42], 622), roadplank: SITE.plank, roadsten: SITE.cobble,
};
const ROAD = { gang: ['roadgang', 0xffffff], nalle: ['roadcarpet', 0x7c4a4a], borg: ['roadborg', 0xffffff], tag: ['roadplank', 0xa87850], dock: ['roadsten', 0xb0a0b0], pack: ['roadplank', 0xc09a6c], bord: ['roadcarpet', 0x2f5f48] };
const LINE = { gang: [[0.1, 0.07, 0xc89a40], [0.2, 0.02, 0xc89a40]], nalle: [[0.09, 0.1, 0xf0dcc4], [0.24, 0.03, 0xf0dcc4]], borg: [[0.09, 0.1, 0xc8382c]], pack: [[0.12, 0.07, 0xd8a820]], bord: [[0.1, 0.06, 0xd8c070]] };

export function buildLeksaksaffaren({ scene, world, RAPIER, track, night }) {
  const C = roomCtx(scene, world, RAPIER, MATERIALS, night), R = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
  openPlan(C, ROOMS);
  const { walls } = buildRooms(C, track, { rooms: ROOMS, doorH: 2.6, pad: 0.3, t: 0.3, outside: null, portal });
  layRoad(C, track, (room, i, T) => Math.abs(T.pts[i].y) < 0.012 && { key: ROAD[room.id][0], col: ROAD[room.id][1] });
  layBorder(C, track, (room) => LINE[room.id]);
  castle(C, track, K.castle, R.borg.x0, R.borg.x1); bridge(C, track, K.bridge); trainTable(C, track, K.table, K.legs);
  dressRaised(C, track, { top: ['ramp', 0xc89a60], side: ['wood', 0x8a5a34], thick: 0.09 });
  if (C.B) { for (const room of ROOMS) for (const l of room.lamps) lampFor(C, l, room); ceilings(C, R); nightWindows(C); }
  fillWalls(C, track, I.WALLS, { seed: 27, t: 0.3 });
  fillEdges(C, track, I.EDGES, { seed: 44, gap: 0.08 });
  guardEdges(C, track);
  hangWalls(C, walls, I.HANGINGS, rng(33), { t: 0.3, every: 0.9 });
  C.B?.flush(C.scene);
  return [];
}

// --- Portarna: varje avdelning har sin egen ram, med skylten till nästa rum ovanför -----------
const FRAME = { gang: ['wood', 0x6a4228, 0.22], nalle: ['lacquer', 0xf0dcc4, 0.2], borg: ['wood', 0xd8ae74, 0.3], tag: ['wood', 0x4a3220, 0.22], dock: ['lacquer', 0xf0e6ee, 0.18], pack: ['wood', 0x7a5a38, 0.14], bord: ['wood', 0x4a3220, 0.16] };
function portal(F, d, w) {
  casing(F, d.w, d.h, 0.3, ['wood', 0x5a3a24], 0.05);
  for (const q of [0, 1]) {
    const turn = (w.along === 'z') !== !!q, here = turn ? w.neg : w.pos, there = turn ? w.pos : w.neg; if (!here) continue;
    const Q = (k, g, c) => F.add(k, g.translate(0, 0, 0.15).rotateY(q * PI), c), [key, col, wide] = FRAME[here.id], c = rgb(col), W = d.w / 2, top = d.h + wide;
    if (here.id === 'borg') { // klossar på varandra i stället för en slät ram
      for (const s of [-1, 1]) for (let k = 0; k < 6; k++) Q('wood', box(wide, d.h / 6 - 0.006, 0.18, s * (W + wide / 2), (k + 0.5) * d.h / 6, 0.09, 1, 0.014), rgb(k % 2 ? 0xd8ae74 : BRIGHT[(k + (s > 0 ? 2 : 0)) % 5]));
      const n = Math.round((d.w + wide * 2) / 0.6), L = (d.w + wide * 2) / n; for (let k = 0; k < n; k++) Q('wood', box(L - 0.006, wide, 0.2, -d.w / 2 - wide + (k + 0.5) * L, d.h + wide / 2, 0.1, 1, 0.014), rgb(k % 2 ? BRIGHT[k % 5] : 0xe0ba84));
    } else {
      for (const s of [-1, 1]) { Q(key, box(wide, d.h, 0.12, s * (W + wide / 2), d.h / 2, 0.06, 1, 0.012), c); Q(key, box(wide + 0.05, 0.2, 0.16, s * (W + wide / 2), 0.1, 0.08, 1, 0.012), shade(col, 0.9)); }
      Q(key, box(d.w + wide * 2, wide, 0.12, 0, d.h + wide / 2, 0.06, 1, 0.012), c); Q(key, box(d.w + wide * 2 + 0.2, 0.07, 0.2, 0, top + 0.035, 0.1, 1, 0.014), shade(col, 1.1));
      if (here.id === 'dock') for (const s of [-1, 1]) Q('lacquer', box((d.w / 2 + 0.5) * 1.06, 0.09, 0.24, 0, 0, 0, 1, 0.01).rotateZ(-s * 0.33).translate(s * (d.w / 4 + 0.12), top + 0.5, 0.12), rgb(0x6a4a7a)); // husgavel
    }
    if (!there) continue; const y = top + 0.36; if (y + 0.3 > here.H) continue;
    Q('lacquer', box(1.66, 0.48, 0.04, 0, y, 0.04, 1, 0.01), rgb(0x2a2018)); Q('skylt', I.SKYLT.plane(there.id, 1.58, 0.42).translate(0, y, 0.063), W1);
    for (let k = 0; k < 9; k++) for (const s of [-1, 1]) Q('lit', new THREE.SphereGeometry(0.022, 8, 6).translate(-0.8 + k * 0.2, y + s * 0.27, 0.07), k % 2 ? [5, 3.4, 1.4] : [4, 2.6, 1]);
  }
  return true;
}

// --- Lamporna ----------------------------------------------------------------------------
function lampFor(C, l, room) {
  const B = C.B, { x, y, z } = l, brass = rgb(0xb08a40), dark = rgb(0x1e1e24);
  if (l.kind === 'opal') { B.add('brass', rod(x, y + 0.2, z, x, room.H, z, 0.012), brass); B.add('brass', lathe([[0, 0], [0.09, 0.01], [0.075, 0.07], [0.02, 0.1], [0, 0.1]], x, y + 0.15, z, 18), brass); B.add('brass', cyl(0.07, 0.07, 0.03, x, room.H - 0.03, z, 18), brass); B.add('lit', new THREE.SphereGeometry(0.17, 24, 16).scale(1, 0.9, 1).translate(x, y + 0.02, z), l.col[2] > 0.9 ? [2.6, 2.0, 1.6] : [2.9, 2.1, 1.25]); }
  if (l.kind === 'bell') { B.add('black', rod(x, y + 0.2, z, x, room.H, z, 0.006), dark); B.add('lacquer', new THREE.ConeGeometry(0.24, 0.18, 28, 1, true).translate(x, y + 0.13, z), rgb(0x2a5a48)); B.add('lit', new THREE.SphereGeometry(0.06, 12, 9).translate(x, y + 0.06, z), [6, 4.4, 2.2]); }
  if (l.kind === 'gas') { // gatlykta på dockgatan
    claim(C, x, z, 0.2, 0.2); B.add('lacquer', lathe([[0, 0], [0.18, 0], [0.18, 0.06], [0.08, 0.16], [0.05, 0.3], [0.04, y - 0.2], [0.08, y - 0.14], [0, y - 0.1]], x, 0, z, 18), dark); B.add('lit', cyl(0.1, 0.075, 0.2, x, y - 0.1, z, 6), [5, 3.4, 2.2]);
    for (let q = 0; q < 6; q++) { const a = q * PI / 3; B.add('lacquer', rod(x + Math.sin(a) * 0.08, y - 0.12, z + Math.cos(a) * 0.08, x + Math.sin(a) * 0.115, y + 0.11, z + Math.cos(a) * 0.115, 0.009), dark); } B.add('lacquer', new THREE.ConeGeometry(0.16, 0.15, 6).translate(x, y + 0.18, z), dark);
  }
}

// --- Taken: bjälkar, ljusslingor, ballonger och pappersflygplan -----------------------------------
function ceilings(C, R) {
  const B = C.B, add = (k, g, c) => B.add(k, g, c), r = rng(17), wire = (x, y, z, H) => add('black', rod(x, y, z, x, H, z, 0.004, 4), rgb(0x20202a));
  for (let k = 0; k < 10; k++) add('wood', box(0.24, 0.26, R.gang.z1 - R.gang.z0, -22 + k * 2.95, R.gang.H - 0.13, 11.5, 1, 0.02), rgb(0x4a3020));
  for (let k = 0; k < 11; k++) add('wood', box(0.2, 0.22, 9, -6 + k * 2.8, R.tag.H - 0.11, -12.5, 1, 0.02), rgb(0x3a2818));
  for (let k = 0; k < 7; k++) add('wood', box(0.18, 0.22, 12.6, -22.4 + k * 2.4, R.pack.H - 0.11, -0.3, 1, 0.015), rgb(0x6a4e30));
  for (let k = 0; k < 9; k++) lightString(add, [-22 + k * 2.95, 4.2, 9.2], [-22 + (k + 1) * 2.95, 4.2, 15.6], 0.5, 13);
  for (const [x0, x1] of [[-22, -18], [-17, -13], [-12.4, -8.4]]) lightString(add, [x0, 3.6, -16.6], [x1, 3.6, -7.4], 0.6, 15);
  for (const [x, z] of [[8, 9], [12, 15.4], [17, 8.4], [21.4, 14.6]]) { const y = 3.0 + r() * 0.2; balloon(add, x, y, z, 0.42, x > 15 ? [0xd89a8c, 0xf0e4d0] : [0x8ab0c0, 0xf0e4d0, 0xe0b850]); wire(x, y + 0.5, z, R.nalle.H); }
  for (const [x, y, z, a] of [[15.2, 3.7, 1.4, 0], [21.6, 3.9, -2.4, 1], [14.6, 4.0, -6, 2]]) { balloon(add, x, y, z, 0.55, [[0xc8382c, 0xf0e4c8], [0x2f6fb0, 0xe0a828], [0x3f8a4a, 0xf0e4c8]][a]); wire(x, y + 0.64, z, R.borg.H); }
  for (let k = 0; k < 22; k++) { const x = -5.6 + k * 1.22 + r() * 0.6, z = -9.2 - r() * 6.8; if (Math.abs(x - K.bridge[0]) < 1.1) continue; const y = 3.2 + r() * 0.9, s = 0.24 + r() * 0.16; paperPlane(add, x, y, z, r() * 6.28, s, [0xf4f0e4, 0xe8dcc0, 0xc8dcec, 0xf0c8b8][k % 4]); wire(x, y, z, R.tag.H); }
  for (const [x, z, c] of [[17.4, -10.2, [0xc8382c, 0xf0e4c8]], [4.8, -9.6, [0xe0a828, 0x34507c]], [-2.6, -15.4, [0x3f8a4a, 0xf0e4c8]]]) { balloon(add, x, 3.7, z, 0.5, c); wire(x, 4.3, z, R.tag.H); }
  // Spår infällda i tåghallens golv, tvärs över vägen in mot tågbordet
  for (const x of [-3.2, 7.2]) { const G = (k, g, c) => add(k, g.rotateY(PI / 2).translate(x, 0.008, -12.5), c); rails((k, g, c) => G(k, k === 'steel' ? g.scale(1, 0.4, 1) : g.scale(1, 0.4, 1), c), -4.3, 4.3, 0, 0, { col: 0x4a3220 }); }
}

// Runda fönster med månljus i tåghallens och nallehörnans ytterväggar
function nightWindows(C) {
  for (const [x, z, ry, y] of [[16.6, -16.85, 0, 3.55], [2.6, -16.85, 0, 3.55], [23.35, 11, -PI / 2, 3.2]]) { const F = frame(C, x, z, ry), t = rgb(0xe8dcc8); F.add('lit', new THREE.CircleGeometry(0.62, 32).translate(0, y, 0.012), [0.12, 0.2, 0.5]); F.add('lit', new THREE.CircleGeometry(0.12, 22).translate(0.2, y + 0.2, 0.016), [2.4, 2.3, 1.9]); F.add('lacquer', new THREE.TorusGeometry(0.66, 0.06, 9, 36).translate(0, y, 0.04), t); F.box('lacquer', 0.04, 1.26, 0.03, 0, y, 0.035, t); F.box('lacquer', 1.26, 0.04, 0.03, 0, y, 0.035, t); }
}
