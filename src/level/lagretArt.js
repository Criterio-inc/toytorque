import * as THREE from 'three';
import { rng, artCache } from './artKit.js';
import { G, groups } from '../core/physics.js';
import { MATERIALS as HOME } from './kitchenSurface.js';
import { std, surface } from './surfaceKit.js';
import { SITE, concreteMaps } from './siteSurface.js';
import { GODS } from './lagretSurface.js';
import { roomCtx, box, cyl, rod, rgb, solid, frame } from './roomKit.js';
import { openPlan, buildRooms, hangWalls, casing } from './roomPlan.js';
import { layRoad, layBorder, dressRaised, fillWalls, fillEdges, guardEdges, claim } from './roadside.js';
import { rollerDoor } from './verkstadenItems.js';
import { PI, shade } from './propKit.js';
import { load } from './lagretLoads.js';
import { ROOMS, KEYS as K } from './lagret.js';
import * as I from './lagretItems.js';

// ---------------------------------------------------------------------------
// Bygger Lagret: rummen ur ritningen i lagret.js, containern på lastkajen,
// rullbanan över vägen i packhallen och ställen som genvägen går under.
// Sakerna finns i lagretItems.js och godset i lagretLoads.js.
// ---------------------------------------------------------------------------

const cached = artCache(), W1 = [1, 1, 1], YELLOW = 0xd8a21c, INK = 0x1c1c1a;
const MATERIALS = {
  ...HOME, ...SITE, ...GODS, skylt: I.SKYLT.material, floor: () => std({ roughness: 0.6 }), rubber: () => std({ roughness: 0.82 }), lader: () => std({ roughness: 0.5 }),
  roadcon: () => cached('m_lagervag', () => surface('lagervag', concreteMaps(), { metres: 3, relief: 0.5, roughness: 0.62, offset: -3, rough: 'mix(gN.a * 0.6 + 0.16, 0.12, smoothstep(0.6, 0.9, gM.b) * 0.6)', envMapIntensity: 0.9, color: 'c *= 2.0; c *= 0.84 + mid.g * 0.32; c *= 0.9 + big.g * 0.2; c = mix(c, c * vec3(0.5, 0.48, 0.46), smoothstep(0.62, 0.95, mid.b * 0.8 + t.a * 0.35) * 0.3);' })),
  steel: () => cached('m_lagerstal', () => std({ roughness: 0.34, metalness: 0.75, side: THREE.DoubleSide })),
  strip: () => std({ color: 0xffffff, roughness: 0.15, transparent: true, opacity: 0.36, depthWrite: false, side: THREE.DoubleSide }),
};
const ROAD = { pall: 0x787672, kaj: 0x6e7274, pack: 0x7a7c74, plock: 0x827b6c, retur: 0x746e68, truck: 0x6a6a62, stall: 0x646a70 }, LINE = { pall: YELLOW, kaj: YELLOW, pack: 0xe8e6dc, plock: 0x2a62a8, retur: 0xd0581c, truck: YELLOW, stall: 0xe8e6dc };

export function buildLagret({ scene, world, RAPIER, track, night }) {
  const C = roomCtx(scene, world, RAPIER, MATERIALS, night);
  openPlan(C, ROOMS);
  const { walls } = buildRooms(C, track, { rooms: ROOMS, doorH: 2.75, pad: 0.3, t: 0.24, trim: null, outside: null, cornice: false, portal: (F, d, w) => portal(F, d, w) });
  layRoad(C, track, (room, i, T) => Math.abs(T.pts[i].y) < 0.012 && { key: 'roadcon', col: ROAD[room.id] });
  layBorder(C, track, (room) => [[0.14, 0.09, LINE[room.id]]]);
  container(C, track); belts(C, track); under(C); bollard(C, 17.45, -9.72);
  if (C.B) for (const room of ROOMS) { trusses(C, room); for (const l of room.lamps) lampFor(C, l, room); }
  fillWalls(C, track, I.WALLS, { seed: 71, t: 0.24 });
  fillEdges(C, track, I.EDGES, { seed: 49, gap: 0.08 });
  guardEdges(C, track, { close: 1 });
  hangWalls(C, walls, I.HANGINGS, rng(19), { t: 0.24 });
  C.B?.flush(C.scene);
  return [];
}

// Portarna: gul- och svartrandig karm med stolpar, rullport och skylt, plastridå mot returerna
function portal(F, d, w) {
  const ids = [w.neg?.id, w.pos?.id], W = d.w / 2; casing(F, d.w, d.h, 0.24, ['enamel', 0x3a4248], 0.12);
  for (const q of [0, 1]) {
    const Q = { add: (k, g, c) => F.add(k, g.translate(0, 0, 0.12).rotateY(q * PI), c), box: (k, a, b, c, x, y, z, col) => Q.add(k, box(a, b, c, x, y, z), col) }, turn = (w.along === 'z') !== !!q, here = turn ? w.neg : w.pos, there = turn ? w.pos : w.neg; if (!here || !there) continue;
    for (const s of [-1, 1]) { for (let k = 0; k < 7; k++) Q.box('enamel', 0.13, 0.15, 0.02, s * (W + 0.065), 0.075 + k * 0.15, 0.03, rgb(k % 2 ? INK : YELLOW)); }
    const roll = here.H - d.h > 0.95; if (roll) rollerDoor(Q, d.w, d.h, { col: 0x9aa4a8 }); const y = d.h + (roll ? 0.98 : 0.42); if (y + 0.24 > here.H) continue; Q.box('enamel', 1.66, 0.52, 0.03, 0, y, 0.04 + (roll ? 0.4 : 0), rgb(0xe8e6de)); Q.add('skylt', I.SKYLT.plane(there.id, 1.6, 0.46).translate(0, y, 0.06 + (roll ? 0.4 : 0)), W1);
  }
  if (ids.includes('retur') && ids.includes('plock')) for (let k = 0, n = Math.round(d.w / 0.13); k < n; k++) { const L = 0.75 + 0.16 * Math.sin(k * 2.3); F.add('strip', box(d.w / n + 0.02, L, 0.005, -W + (k + 0.5) * d.w / n, d.h - L / 2 - 0.02, (k % 2) * 0.012), rgb(0xf4d8a8)); }
  return true;
}

// --- Containern: öppen i båda ändar, med bakgavellyft upp och uppböjd plåt ut ----------------------
function container(C, track) {
  const B = K.box, x = K.EX, hw = track.roadHalf, W = hw + 0.17, L = B.in - B.lip + 0.25, zm = (B.in + B.lip - 0.25) / 2 + 0.12, H = 2.75, y0 = B.h - 0.12, red = 0x74342a, r = rng(3);
  dressRaised(C, track, { top: ['plate', 0x8c9294], side: ['enamel', 0x3a4046], thick: 0.06 });
  for (const s of [-1, 1]) { solid(C, 0.05, 1.7, L / 2, x + s * W, 1.7, zm, 0, 0.1); claim(C, x + s * W, zm, 0.12, L / 2 + 0.1); }
  if (!C.B) return; const add = (k, g, c) => C.B.add(k, g, c), F = frame(C, x, zm);
  // Väggarna i vågad plåt ute, plywood inne
  for (const s of [-1, 1]) { const n = Math.round(L / 0.3); for (let k = 0; k < n; k++) { const z = -L / 2 + (k + 0.5) * L / n; F.box('enamel', k % 2 ? 0.05 : 0.02, H - 0.2, L / n + 0.004, s * (W + (k % 2 ? 0.045 : 0.03)), y0 + H / 2, z, shade(red, k % 2 ? 1 : 0.72)); } F.box('ply', 0.02, H - 0.24, L - 0.1, s * (W - 0.02), y0 + H / 2, 0, rgb(0xc09a68)); for (const y of [0.35, 0.95]) F.box('wood', 0.03, 0.12, L - 0.1, s * (W - 0.045), y0 + 0.1 + y, 0, rgb(0x9a7a50)); for (const y of [0.05, H - 0.05]) F.box('enamel', 0.14, 0.16, L, s * (W + 0.03), y0 + y, 0, rgb(red)); F.add('skylt', I.SKYLT.plane('frakt', 2.6, 0.9).rotateY(s * PI / 2).translate(s * (W + 0.078), y0 + 1.6, 0), W1); for (let k = 0; k < 4; k++) F.box('enamel', 0.24, y0 - 0.02, 0.24, s * (W - 0.1), y0 / 2, -L / 2 + 0.3 + k * (L - 0.6) / 3, rgb(0x3a4046)); }
  F.box('enamel', W * 2 + 0.1, 0.06, L, 0, y0 + H + 0.02, 0, shade(red, 0.8)); F.box('ply', W * 2 - 0.05, 0.02, L - 0.1, 0, y0 + H - 0.02, 0, rgb(0xb89262));
  for (const e of [-1, 1]) { const z = e * L / 2; for (const s of [-1, 1]) { F.box('enamel', 0.15, H + 0.1, 0.15, s * (W + 0.02), y0 + H / 2, z, rgb(red)); // dörrarna uppslagna utåt
    const D = (k, g, c) => F.add(k, g.rotateY(-s * e * 0.42).translate(s * (W + 0.1), 0, z), c), q = e > 0 ? 1 : -1; for (let k = 0; k < 5; k++) D('enamel', box(0.05, H - 0.3, 0.3, s * 0.03, y0 + H / 2, q * (0.16 + k * 0.3)), shade(red, k % 2 ? 1.05 : 0.8)); for (const u of [0.45, 1.1]) { D('steel', rod(s * -0.02, y0 + 0.15, q * u, s * -0.02, y0 + H - 0.2, q * u, 0.022, 8), rgb(0x9aa0a2)); D('steel', box(0.04, 0.05, 0.3, s * -0.04, y0 + 1.0, q * (u + 0.1)), rgb(0x9aa0a2)); } }
    F.box('enamel', W * 2 + 0.2, 0.2, 0.15, 0, y0 + H, z, rgb(red)); for (let k = 0; k < 16; k++) F.box('enamel', W * 2 / 16, 0.07, 0.01, -W + (k + 0.5) * W * 2 / 16, y0 + H, z + e * 0.08, rgb(k % 2 ? INK : YELLOW)); }
  for (const z of [3, 6]) add('lit', box(0.12, 0.03, 0.9, x, y0 + H - 0.05, z), [5, 3.8, 2.4]);
  // Gult varningsband på lyftens kant och på avsatsen
  for (let k = 0; k < 14; k++) { const w = hw * 2 / 14; add('enamel', box(w, 0.07, 0.015, x - hw + (k + 0.5) * w, B.top - 0.035, B.lip - 0.012), rgb(k % 2 ? INK : YELLOW)); } for (const s of [-1, 1]) { add('steel', rod(x + s * (hw + 0.1), 0.25, B.up - 1.6, x + s * (hw + 0.1), 1.35, B.in + 0.1, 0.035, 10), rgb(0x9aa0a4)); }
  // Kartonger surrade längs containerns väggar, ovanför bilarnas väg
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) F.add('fabric', box(0.02, 0.05, 1.5, s * (W - 0.07), y0 + 1.05 + (k % 2) * 0.3, -1.6 + k * 1.6), rgb(r() < 0.5 ? 0xd0581c : 0x2a62a8));
}

// --- Rullbanan: på pelare tvärs över vägen, med kartonger på väg ----------------------------------
function belts(C, track) {
  const run = (ax, az, bx, bz, y, legs, seed) => { const L = Math.hypot(bx - ax, bz - az), F = frame(C, (ax + bx) / 2, (az + bz) / 2, -Math.atan2(bz - az, bx - ax)); for (const u of legs) for (const s of [-1, 1]) { const [px, pz] = F.at(u, 0); if (s > 0) { F.solid(0.07, y / 2, 0.47, u, y / 2, 0, 0, 0.1); claim(C, px, pz, 0.09, 0.5, F.rot); } if (!C.B) continue; F.box('enamel', 0.11, y, 0.11, u, y / 2, s * 0.4, rgb(0x46525a)); for (let k = 0; k < 4; k++) F.box('enamel', 0.118, 0.12, 0.118, u, 0.18 + k * 0.24, s * 0.4, rgb(YELLOW)); if (s > 0) for (const h of [0.6, y - 0.25]) F.box('enamel', 0.05, 0.05, 0.75, u, h, 0, rgb(0x46525a)); }
    if (!C.B) return; I.rollers(F, rng(seed), L, y + 0.1, { goods: Math.round(L / 1.1), w: 0.74, legs: false }); for (const s of [-1, 1]) { F.box('enamel', L, 0.05, 0.02, 0, y + 0.42, s * 0.42, rgb(YELLOW)); for (let u = -L / 2 + 0.2; u < L / 2; u += 1.1) F.box('enamel', 0.03, 0.34, 0.02, u, y + 0.28, s * 0.42, rgb(YELLOW)); F.box('enamel', L, 0.16, 0.05, 0, y, s * 0.4, rgb(0x46525a)); } };
  const { z, x, y } = K.belt, q = track.roadHalf + 0.35, mid = (8.2 + 23.3) / 2; run(8.2, z, 23.3, z, y, [14.6 - mid, K.EX + q - mid, x - 1.2 - mid], 5); run(x, z - 0.42, x, -16.9, y, [-1.51, 2.2], 6);
  run(-1, 10.3, -1, 16.9, 2.5, [-(track.roadHalf + 0.3) + 0.4, track.roadHalf + 0.3 + 0.4], 7);
}

// --- Ställen genvägen går under: bottenfacket är tomt, godset står ovanför --------------------------
function under(C) {
  for (const [x, z] of K.under) { const F = frame(C, x, z, PI / 2), r = rng(Math.round(x * 10) + 40), w = 3.0; for (const s of [-1, 1]) { F.solid(0.07, 2.1, 0.5, s * w / 2, 2.1, 0, 0, 0.1); const [px, pz] = F.at(s * w / 2, 0); claim(C, px, pz, 0.52, 0.1); } if (!C.B) continue; I.rackFrame(F, r, { w, levels: [1.55, 2.95], H: 4.2 }); for (const y of [1.55, 2.95]) for (const u of [-0.98, 0, 0.98]) load({ add: (k, g, c) => F.add(k, g.rotateY(x < 0 ? PI : 0).translate(u, y, 0), c) }, r, 0.92, 0.94, { near: y < 2 }); for (const s of [-1, 1]) F.box('enamel', 0.16, 0.5, 1.06, s * (w / 2), 0.25, 0, rgb(YELLOW)); I.print(F, 'load', 0.5, 0, 1.38, 0.505); }
}

// Rund påkörningsstolpe där genvägen viker av: bilen glider runt den i stället för att fastna mot hörnet
function bollard(C, x, z, R = 0.34) {
  claim(C, x, z, R, R); C.world?.createCollider(C.RAPIER.ColliderDesc.cylinder(0.55, R).setTranslation(x, 0.55, z).setFriction(0.05).setCollisionGroups(groups(G.WORLD)));
  if (!C.B) return; C.B.add('enamel', cyl(R, R, 1.04, x, 0, z, 36), rgb(YELLOW)); C.B.add('enamel', new THREE.SphereGeometry(R, 32, 12, 0, PI * 2, 0, PI / 2).scale(1, 0.35, 1).translate(x, 1.04, z), rgb(YELLOW)); for (const y of [0.3, 0.72]) C.B.add('enamel', cyl(R + 0.004, R + 0.004, 0.14, x, y, z, 36), rgb(INK));
}

// --- Taket --------------------------------------------------------------------------------------------
function trusses(C, r) {
  if (r.id === 'plock') return; const long = r.x1 - r.x0 >= r.z1 - r.z0, n = Math.round((long ? r.x1 - r.x0 : r.z1 - r.z0) / 3.4), c = rgb(0x4a545a), y = r.H - 0.1;
  for (let k = 1; k < n; k++) { const u = k / n, a = long ? r.x0 + (r.x1 - r.x0) * u : (r.x0 + r.x1) / 2, b = long ? (r.z0 + r.z1) / 2 : r.z0 + (r.z1 - r.z0) * u, L = (long ? r.z1 - r.z0 : r.x1 - r.x0) - 0.26, q = Math.ceil(L / 0.8), P = (key, g) => C.B.add(key + '@' + r.id, (long ? g.rotateY(PI / 2) : g).translate(a, 0, b), c); for (const h of [0, -0.34]) for (let s = 0; s < q; s++) P('enamel', box(L / q, 0.05, 0.07, -L / 2 + (s + 0.5) * L / q, y + h, 0)); for (let s = 0; s < q; s++) { const x0 = -L / 2 + s * L / q; P('enamel', rod(x0, y - 0.34, 0, x0 + L / q / 2, y, 0, 0.014, 5)); P('enamel', rod(x0 + L / q / 2, y, 0, x0 + L / q, y - 0.34, 0, 0.014, 5)); } }
}
function lampFor(C, l, room) {
  if (l.strip) return; const T = (g) => g.rotateY(l.turn ? PI / 2 : 0).translate(l.x, l.y + 0.06, l.z), c = rgb(0xd0d2ce), s = l.col[2] / l.col[0]; C.B.add('lacquer', T(box(1.5, 0.05, 0.2, 0, 0.05, 0)), c); for (const q of [-0.05, 0.05]) C.B.add('lit', T(cyl(0.018, 0.018, 1.4, 0, -0.7, 0, 8).rotateZ(PI / 2).translate(0, 0, q)), [4.2, 4.0, 4.2 * Math.min(1.1, s)]); for (const x of [-0.6, 0.6]) C.B.add('black', T(rod(x, 0.07, 0, x, room.H - l.y - 0.06, 0, 0.005)), rgb(0x2a2a2a));
}
