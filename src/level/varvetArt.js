import * as THREE from 'three';
import { rng, artCache } from './artKit.js';
import { MATERIALS as HOME } from './kitchenSurface.js';
import { std, surface, woodMaps } from './surfaceKit.js';
import { SITE, concreteMaps } from './siteSurface.js';
import { roomCtx, box, cyl, rod, rgb, solid, frame } from './roomKit.js';
import { openPlan, buildRooms, hangWalls, casing } from './roomPlan.js';
import { layRoad, dressRaised, fillWalls, fillEdges, guardEdges, claim, placeItem } from './roadside.js';
import { SKYLT as SHOP } from './verkstadenItems.js';
import { addWindow } from './kitchenRoom.js';
import { hull, water, netMaterial, rope, ROPE, W1 } from './harbourKit.js';
import { PI, shade } from './propKit.js';
import { ROOMS, KEYS as K, WINDOWS } from './varvet.js';
import * as I from './varvetItems.js';

// ---------------------------------------------------------------------------
// Bygger Varvet: husen ur ritningen i varvet.js med öppna takstolar, bryggan
// på pålar, landgången, slipens räls, skutan på stöttor över vägen,
// flytbryggan, vattnet och skären längst bort. Sakerna finns i varvetItems.js.
// ---------------------------------------------------------------------------

const cached = artCache(), two = { side: THREE.DoubleSide };
const MATERIALS = {
  ...HOME, ...SITE, skylt: I.SKYLT.material, sign: SHOP.material, net: netMaterial, bark: () => std({ roughness: 0.95 }), rubber: () => std({ roughness: 0.82 }), pane: () => std({ roughness: 0.08, metalness: 0.4, envMapIntensity: 1.6 }), floor: () => std({ roughness: 0.6 }),
  bord: () => cached('m_bord', () => surface('bord', woodMaps(), { metres: 1.2, tri: false, relief: 0.4, roughness: 0.34, envMapIntensity: 1.1, color: 'c *= 2.0; c *= 0.86 + mid.g * 0.24;', ...two })),
  duk: () => cached('m_duk', () => surface('segelduk', concreteMaps(), { metres: 0.8, relief: 0.25, roughness: 0.9, color: 'c *= 2.0; c *= 0.93 + big.g * 0.12;', ...two })),
  steel: () => cached('m_steel2', () => std({ roughness: 0.34, metalness: 0.8, ...two })), roof: () => cached('m_tak', () => std({ roughness: 0.9, ...two })), grass: () => std({ roughness: 1 }),
  rost: () => cached('m_rost', () => surface('ankarrost', concreteMaps(), { metres: 0.5, relief: 1, roughness: 0.8, metalness: 0.2, color: 'c *= 2.0; c = mix(c, vec3(0.3, 0.145, 0.07) * (0.55 + t.a), smoothstep(0.3, 0.8, t.a) * 0.7);' })),
  roadplank: SITE.plank, roadlong: SITE.planklong, roadcon: SITE.concrete,
};
const ROAD = { bathus: ['roadlong', 0xa8957e], brygga: ['roadplank', 0xb8aa94], slip: ['roadcon', 0xa49e92], hall: ['roadlong', 0xb0946c], loft: ['roadlong', 0xc8a878], natbod: ['roadplank', 0x948676] };
const SEA = -0.42, DECKS = [[-23, 2, 9, 17], [2, 23, 9, 17], [14, 23, -7, 9], [-7, 23, -17, -7], [-23, -7, -17, -7], [-23, -13, -7, 9]];

export function buildVarvet({ scene, world, RAPIER, track, night }) {
  const C = roomCtx(scene, world, RAPIER, MATERIALS, night);
  openPlan(C, ROOMS);
  const { walls } = buildRooms(C, track, { rooms: ROOMS.map((r) => (r.id === 'brygga' ? { ...r, floor: null } : r)), windows: WINDOWS, doorH: 2.7, pad: 0.3, t: 0.2, trim: null, outside: ['boards', 0x8a4032], cornice: false, floors: false, portal: (F, d, w) => portal(F, d, w) });
  decks(C); railings(C, track);
  layRoad(C, track, (room, i, T) => ROAD[room.id] && Math.abs(T.pts[i].y) < 0.012 && { key: ROAD[room.id][0], col: ROAD[room.id][1] });
  if (C.B) { for (const w of WINDOWS) { const s = w.c > 0 ? 1 : -1, x = w.along === 'x', z = w.c - s * 0.1; addWindow(C, { x: x ? w.at : z, z: x ? z : w.at, rotY: x ? (s > 0 ? PI : 0) : -s * PI / 2, w: w.w, h: w.h, sill: w.y, mullions: 2 }); } for (const r of ROOMS) { if (r.roof) roof(C, r); for (const l of r.lamps) if (l.bulb) bulb(C, l, r); } ropes(C, track); }
  gangway(C, track); slipway(C, track); ship(C); pontoon(C, track);
  placeItem(C, track, I.BOATS.varnish, K.boat[0], K.boat[1], 0, 3, { air: 0.02 });
  fillWalls(C, track, I.WALLS, { seed: 91, t: 0.2 });
  fillEdges(C, track, I.EDGES, { seed: 53, gap: 0.12, skip: (i, s, T) => T !== track && T.pts[i].z < 8.9 && T.pts[i].z > -7 });
  guardEdges(C, track);
  hangWalls(C, walls, I.HANGINGS, rng(29), { t: 0.2, windows: WINDOWS, every: 0.5 });
  if (C.B) { skerries(C); C.B.flush(C.scene); scene.userData.tick = water(scene, { y: SEA, color: night ? 0x16324a : 0x2a6a80 }); }
  return [];
}

// Portarna: grov karm, tvärslå och öppna portblad på utsidan
function portal(F, d, w) {
  casing(F, d.w, d.h, 0.2, ['wood', 0x6a4e34], 0.16); const turn = w.along === 'z';
  for (const q of [0, 1]) {
    const Q = (k, g, c) => F.add(k, g.translate(0, 0, 0.1).rotateY(q * PI), c), here = turn !== !!q ? w.neg : w.pos, there = turn !== !!q ? w.pos : w.neg; if (!there || !here) continue;
    if (I.SKYLT && ['bathus', 'brygga', 'slip', 'hall', 'loft', 'natbod'].includes(there.id) && d.w > 3) { Q('lacquer', box(1.5, 0.5, 0.03, 0, d.h + 0.42, 0.03), rgb(0x3a2a1e)); Q('skylt', I.SKYLT.plane(there.id, 1.44, 0.44).translate(0, d.h + 0.42, 0.048), W1); }
    if (!here.out || d.w < 3) continue; const L = d.w / 2; for (const s of [-1, 1]) { const x = s * (d.w / 2 + L / 2 + 0.14), n = 8; for (let k = 0; k < n; k++) Q('wood', box(L / n - 0.008, d.h - 0.06, 0.035, x - L / 2 + (k + 0.5) * L / n, d.h / 2 + 0.03, 0.05), shade(0x94483a, 0.82 + ((k * 5) % 4) * 0.08)); for (const y of [0.35, d.h - 0.35]) Q('wood', box(L - 0.04, 0.14, 0.03, x, y, 0.082), rgb(0x7a3a2e)); Q('wood', box(Math.hypot(L, d.h - 0.9), 0.12, 0.028, 0, 0, 0).rotateZ(s * Math.atan2(d.h - 0.9, L)).translate(x, d.h / 2, 0.081), rgb(0x7a3a2e)); }
  }
  return true;
}

// --- Husen --------------------------------------------------------------------------
function roof(C, r) { // sadeltak med öppna takstolar
  const long = r.x1 - r.x0 > r.z1 - r.z0, L = long ? r.x1 - r.x0 : r.z1 - r.z0, W = long ? r.z1 - r.z0 : r.x1 - r.x0, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2, T = (g) => g.rotateY(long ? 0 : PI / 2).translate(cx, 0, cz), H = r.H, up = r.roof, a = Math.atan2(up, W / 2), S = Math.hypot(W / 2, up), wd = rgb(0x7a5c40), key = (k) => `${k}@${r.id}`;
  for (const s of [-1, 1]) { for (let k = 0, n = Math.ceil(L / 1.6); k < n; k++) for (let q = 0; q < 4; q++) C.B.add(key('plankwall'), T(box(L / n, 0.03, S / 4 + 0.01, 0, 0, -S / 2 + (q + 0.5) * S / 4).rotateX(s * a).translate(-L / 2 + (k + 0.5) * L / n, H + up / 2, s * W / 4)), rgb(0x8a7256)); C.B.add('roof', T(box(L + 0.7, 0.06, S + 0.5, 0, 0.07, 0.12 * s).rotateX(s * a).translate(0, H + up / 2, s * W / 4)), rgb(0x4a3a34)); }
  for (const e of [-1, 1]) for (let q = 0; q < 12; q++) { const u0 = -W / 2 + q * W / 12, u1 = u0 + W / 12, y = (u) => H + up * (1 - Math.abs(u) / (W / 2)), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([e * L / 2, H, u0, e * L / 2, H, u1, e * L / 2, y(u1), u1, e * L / 2, H, u0, e * L / 2, y(u1), u1, e * L / 2, y(u0), u0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([u0, H, u1, H, u1, y(u1), u0, H, u1, y(u1), u0, y(u0)], 2)); g.computeVertexNormals(); C.B.add(key('boards'), T(g), rgb(r.wall[1])); }
  for (let k = 0, n = Math.round(L / 2.8); k <= n; k++) { const x = -L / 2 + 0.12 + k * (L - 0.24) / n, B = (z0, y0, z1, y1, t) => { const l = Math.hypot(z1 - z0, y1 - y0), m = Math.ceil(l / 1.2); for (let q = 0; q < m; q++) C.B.add(key('wood'), T(box(t, t, l / m, 0, 0, -l / 2 + (q + 0.5) * l / m).rotateX(-Math.atan2(y1 - y0, z1 - z0)).translate(x, (y0 + y1) / 2, (z0 + z1) / 2)), wd); }; B(-W / 2, H, W / 2, H, 0.17); B(0, H, 0, H + up - 0.1, 0.14); for (const s of [-1, 1]) { B(s * W / 2, H - 0.02, 0, H + up - 0.12, 0.13); B(0, H + 0.1, s * W / 4, H + up / 2 - 0.12, 0.1); } }
}
function bulb(C, l, r) { const top = r.H - 0.05; C.B.add('black', rod(l.x, l.y + 0.16, l.z, l.x, top, l.z, 0.007), rgb(0x1a1a1a)); C.B.add('lacquer', new THREE.ConeGeometry(0.19, 0.13, 26, 1, true).translate(l.x, l.y + 0.12, l.z), rgb(0x2a4a4a)); C.B.add('lit', new THREE.SphereGeometry(0.055, 12, 9).translate(l.x, l.y + 0.05, l.z), [6, 4, 1.8]); }

// --- Däck, pålar och räcken -------------------------------------------------------------
const P = () => K.plank;
function decks(C) {
  const D = (x0, x1, z0, z1) => solid(C, (x1 - x0) / 2, 0.15, (z1 - z0) / 2, (x0 + x1) / 2, -0.15, (z0 + z1) / 2, 0, 1), hole = [P().lip + 0.15, P().land - 0.4, K.Z - 1.9, K.Z + 1.9];
  for (const [x0, x1, z0, z1] of DECKS) { if (x0 !== 2 || z0 !== 9) { D(x0, x1, z0, z1); continue; } D(x0, hole[0], z0, z1); D(hole[1], x1, z0, z1); D(hole[0], hole[1], z0, hole[2]); D(hole[0], hole[1], hole[3], z1); }
  if (!C.B) return; const c = rgb(0x94887a), S = (x0, x1, z0, z1) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, Math.ceil((x1 - x0) / 1.2), Math.ceil((z1 - z0) / 1.2)).rotateX(-PI / 2).translate((x0 + x1) / 2, 0.0052, (z0 + z1) / 2), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getZ(i), p.getX(i)); C.B.add('plank@brygga', g, c); };
  S(2, hole[0], 9, 17); S(hole[1], 23, 9, 17); S(hole[0], hole[1], 9, hole[2]); S(hole[0], hole[1], hole[3], 17);
  for (const x of [hole[0], hole[1]]) C.B.add('wood', box(0.08, 0.26, hole[3] - hole[2], x, -0.12, K.Z), rgb(0x5a4a3a)); for (const z of [hole[2], hole[3]]) C.B.add('wood', box(hole[1] - hole[0], 0.26, 0.08, (hole[0] + hole[1]) / 2, -0.12, z), rgb(0x5a4a3a));
  // Kantbalk och pålar runt allt som vetter mot vattnet
  for (const [ax, az, bx, bz] of SHORE) { const L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 2.1), rot = -Math.atan2(bz - az, bx - ax); C.B.add('wood', box(L, 0.24, 0.16, 0, 0, 0).rotateY(rot).translate((ax + bx) / 2, -0.12, (az + bz) / 2), rgb(0x6a5a48)); for (let k = 0; k <= n; k++) C.B.add('bark', cyl(0.12, 0.13, 1.6, ax + (bx - ax) * k / n, -1.6, az + (bz - az) * k / n, 11), rgb(0x5a4c3e)); }
}
const SHORE = [[2, 17, 23, 17], [23, 17, 23, -7], [14, 9, 14, -7], [2, 9, 14, 9], [-13, -7, -13, 9], [-13, 9, 2, 9], [-13, -7, 14, -7], [-23, 17, 2, 17], [-23, -17, -23, 17], [-23, -17, 23, -17], [23, -17, 23, -7]], RAIL = [[2, 17, 23, 17], [23, 17, 23, -7], [14, 9, 14, -7], [2, 9, 14, 9]];
function railings(C, track) {
  const pier = track.shortcuts?.[0]?.path.pts || []; for (const [ax, az, bx, bz] of RAIL) { const L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 1.75), dx = (bx - ax) / n, dz = (bz - az) / n; for (let k = 0; k < n; k++) { const x0 = ax + dx * k, z0 = az + dz * k, mx = x0 + dx / 2, mz = z0 + dz / 2, open = pier.some((p) => (p.x - mx) ** 2 + (p.z - mz) ** 2 < 1.7); const post = (x, z) => { solid(C, 0.07, 0.45, 0.07, x, 0.45, z, 0, 0.1); C.B?.add('bark', cyl(0.07, 0.08, 1.02, x, 0, z, 10), rgb(0x8a7a66)); C.B?.add('lacquer', cyl(0.074, 0.074, 0.1, x, 0.92, z, 10), rgb(0xe8e4d8)); }; post(x0, z0); if (k === n - 1) post(bx, bz); if (open) continue; solid(C, Math.hypot(dx, dz) / 2, 0.4, 0.04, mx, 0.4, mz, -Math.atan2(dz, dx), 0.1); if (C.B) for (const y of [0.45, 0.82]) rope((k2, g, c) => C.B.add(k2, g, c), [[x0, y, z0], [x0 + dx * 0.25, y - 0.07, z0 + dz * 0.25], [mx, y - 0.1, mz], [x0 + dx * 0.75, y - 0.07, z0 + dz * 0.75], [x0 + dx, y, z0 + dz]], 0.024); } }
}
// Tamp längs vägens kanter i husen
function ropes(C, track) { for (const s of [-1, 1]) { let run = []; const flushRun = () => { if (run.length > 3) rope((k, g, c) => C.B.add(k, g, c), run, 0.036, ROPE); run = []; }; for (let i = 0; i <= track.N; i++) { const j = i % track.N, p = track.pts[j], n = track.normals[j], o = (track.roadHalf + 0.03) * s, x = p.x + n.x * o, z = p.z + n.z * o, r = ROOMS.find((q) => p.x > q.x0 + 0.3 && p.x < q.x1 - 0.3 && p.z > q.z0 + 0.3 && p.z < q.z1 - 0.3), T = track.shortcuts[0].path; if (!r || r.out || r.id === 'loft' || T.pts.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < 1.6 * 1.6) || run.length > 9) { const last = run[run.length - 1]; flushRun(); if (r && !r.out && r.id !== 'loft' && last) run.push(last); if (!r || r.out || r.id === 'loft' || T.pts.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < 2.56)) { run = []; continue; } } run.push([x + Math.sin(i * 1.7) * 0.02, 0.036, z + Math.cos(i * 1.3) * 0.02]); } flushRun(); } }

// --- Hoppet, slipen, skutan och flytbryggan -------------------------------------------------
function gangway(C, track) { dressRaised(C, track, { top: null, side: null }); if (!C.B) return; const q = P(), L = Math.hypot(q.lip - q.up, q.h), a = Math.atan2(q.h, q.lip - q.up), hw = track.roadHalf, T = (g) => g.rotateZ(a).translate((q.up + q.lip) / 2, q.h / 2, K.Z), n = 17; for (let k = 0; k < n; k++) C.B.add('wood', T(box(L / n - 0.012, 0.04, hw * 2 + 0.1, -L / 2 + (k + 0.5) * L / n, 0.004, 0)), shade(0xa8957c, 0.82 + ((k * 7) % 5) * 0.08)); for (const s of [-1, 0, 1]) C.B.add('wood', T(box(L, 0.12, 0.09, 0, -0.075, s * (hw - 0.05))), rgb(0x6a5640)); for (const x of [q.lip - 0.15, q.lip - 1.1]) for (const s of [-1, 0, 1]) C.B.add('bark', cyl(0.07, 0.07, (x - q.up) / (q.lip - q.up) * q.h - 0.08, x, 0, K.Z + s * (hw - 0.05), 10), rgb(0x6a5a48)); C.B.add('lacquer', T(box(0.1, 0.012, hw * 2 + 0.1, L / 2 - 0.06, 0.03, 0)), rgb(0xe8e4d8)); }
function slipway(C, track) { dressRaised(C, track, { top: ['concrete', 0x9c968a], side: ['concwall', 0x8a8478] }); if (!C.B) return; const T = track; for (let i = 0; i < T.N; i++) { const a = T.pts[i], b = T.pts[(i + 1) % T.N]; if (Math.abs(a.x - K.SX) > 0.05 || Math.abs(b.x - K.SX) > 0.05 || a.z > 8.6 || b.z < -6.6) continue; const L = Math.hypot(b.z - a.z, b.y - a.y), s = Math.atan2(b.y - a.y, b.z - a.z); for (const q of [-0.8, 0.8]) C.B.add('steel', box(0.07, 0.012, L + 0.01, 0, 0, 0).rotateX(-s).translate(K.SX + q, (a.y + b.y) / 2 + 0.018, (a.z + b.z) / 2), rgb(0x8a6a54)); if (i % 2) C.B.add('wood', box(2.4, 0.01, 0.2, 0, 0, 0).rotateX(-s).translate(K.SX, a.y + 0.0165, a.z), rgb(0x6a5a48)); } }
// Skutan under renovering: vägen går mellan stöttorna, under kölen
function ship(C) {
  const { x, z, L } = K.ship, y = 1.42, R = 2.0, F = frame(C, x, z, PI / 2); solid(C, L / 2 - 0.4, 0.8, 1.1, x, y + 0.86, z, 0, 0.2);
  for (const u of [-2.6, 0, 2.6]) { for (const s of [-1, 1]) { F.solid(0.12, 0.7, 0.12, s * R, 0.7, u, 0, 0.1); const [px, pz] = F.at(s * R, u); claim(C, px, pz, 0.2, 0.2, PI / 2); if (!C.B) continue; F.box('wood', 0.2, y, 0.2, s * R, y / 2, u, rgb(0x9a8468)); F.add('wood', box(0.12, 1.5, 0.12, 0, 0, 0).rotateZ(-s * 0.55).translate(s * (R - 0.3), y + 0.55, u), rgb(0xa88e6c)); F.add('wood', box(0.13, 0.05, 0.4, s * R, 0.03, u), rgb(0x6a5640)); } if (C.B) { F.box('wood', R * 2 + 0.4, 0.18, 0.2, 0, y - 0.09, u, rgb(0x9a8468)); F.box('wood', 0.5, 0.12, 0.24, 0, y + 0.05, u, rgb(0x6a5640)); } }
  if (!C.B) return; const at = hull((k, g, c) => F.add(k, g.translate(0, y + 0.16, 0), c), { L, B: 3.1, H: 1.55, n: 15, paint: I.VARNISH, deck: 0xc8a878, keel: 0.2 }), p = at(0.12, 0.8);
  for (const s of [-1, 1]) F.add('skylt', I.SKYLT.plane('gullan', 1.1, 0.22).rotateX(-0.1).rotateY(s * PI / 2).translate(s * (p[0] + 0.05), y + 0.16 + p[1], p[2] + 0.3), W1); F.add('steel', rod(0, y + 0.42, -L / 2 + 0.1, 0, y + 0.36, -L / 2 - 0.28, 0.035, 10), rgb(0xc09a4a)); for (let k = 0; k < 3; k++) F.add('steel', new THREE.SphereGeometry(0.17, 12, 8).scale(0.5, 1, 0.14).rotateY(0.5).translate(0, 0.17, 0).rotateZ(k * 2.094).translate(0, y + 0.36, -L / 2 - 0.26), rgb(0xc09a4a)); F.box('wood', 0.06, 1.1, 0.42, 0, y + 0.75, -L / 2 - 0.42, rgb(0x7a4a28));
}
function pontoon(C, track) {
  const T = track.shortcuts?.[0]?.path, hw = T?.roadHalf; if (!T || (!C.B && !C.world)) return; let k = 0; const w = rgb(0x8a7a66);
  for (let i = 0; i + 1 < T.N; i++) { const a = T.pts[i], b = T.pts[i + 1]; if (a.z > 9.15 || b.z < -7.15 || Math.abs(a.x - b.x) > 0.02) continue; const L = Math.abs(b.z - a.z), s = Math.atan2(b.y - a.y, -(b.z - a.z)), y = (a.y + b.y) / 2, z = (a.z + b.z) / 2; for (const q of [-1, 1]) solid(C, 0.05, 0.13, L / 2 + 0.02, a.x + q * (hw + 0.07), y + 0.12, z, 0, 0.1); if (!C.B) continue; for (let n = 0; n < 4; n++) { const u = (n + 0.5) / 4; C.B.add('wood', box(hw * 2 + 0.2, 0.035, L / 4 - 0.012, 0, 0, 0).rotateX(s).translate(a.x, a.y + (b.y - a.y) * u - 0.006, a.z + (b.z - a.z) * u), shade(0xa89a84, 0.8 + ((k++ * 7) % 5) * 0.09)); } for (const q of [-1, 1]) { C.B.add('wood', box(0.1, 0.16, L + 0.01, 0, 0, 0).rotateX(s).translate(a.x + q * (hw + 0.07), y + 0.09, z), w); if (i % 6 === 0) C.B.add('lacquer', cyl(0.24, 0.24, 1.7, 0, -0.85, 0, 18).rotateX(PI / 2).translate(a.x + q * (hw - 0.25), -0.36, z), rgb(0x2a5a7a)); if (i % 7 === 3) C.B.add('bark', cyl(0.1, 0.11, 2.2, a.x + q * (hw + 0.28), -1.5, z, 10), rgb(0x6a5a48)); } }
  if (C.B) { for (const [z, r] of [[8.6, 0], [-6.75, PI]]) { const x = K.PX - hw - 0.6; C.B.add('wood', rod(x, z > 0 ? 0 : -0.8, z + 0.5, x, 1.5, z + 0.5, 0.035, 8), w); if (z > 0) C.B.add('skylt', I.SKYLT.plane('flyt', 0.9, 0.42).rotateY(r).translate(x, 1.35, z + 0.54), W1); } }
}

// --- Utsikten: skär, segelbåtar vid boj och fyren ------------------------------------------
function skerries(C) {
  const r = rng(77); for (let k = 0; k < 13; k++) { const a = k / 13 * PI * 2 + r() * 0.3, D = 85 + r() * 70, R = 10 + r() * 20, x = Math.cos(a) * D, z = Math.sin(a) * D, g = new THREE.SphereGeometry(1, 18, 8, 0, PI * 2, 0, PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const n = 1 + Math.sin(p.getX(i) * 5 + k) * Math.cos(p.getZ(i) * 6 + k * 2) * 0.2; p.setXYZ(i, p.getX(i) * R * n, p.getY(i) * (1.4 + (k % 3)) * n, p.getZ(i) * R * 0.5 * n); } g.computeVertexNormals(); C.B.add('grass', g.rotateY(-a).translate(x, SEA - 0.1, z), rgb(0x9a8a7e)); for (let q = 0; q < 26; q++) { const b = r() * 6.28, e = Math.sqrt(r()) * R * 0.7, h = 2.5 + r() * 4; C.B.add('grass', new THREE.ConeGeometry(h * 0.26, h, 7).translate(x + Math.cos(b) * e, 1 + h / 2, z + Math.sin(b) * e * 0.5), shade(0x3a5a3a, 0.7 + r() * 0.5)); } }
  const add = (x, z, rot) => (k, g, c) => C.B.add(k, g.rotateY(rot).translate(x, SEA - 0.35, z), c); for (const [x, z, rot, paint] of [[34, 22, 0.6, I.WHITE], [40, 4, 2.2, I.BLUE], [31, -8, 1.1, I.VARNISH], [9, 32, 2.0, I.WHITE], [-14, 34, 0.9, I.BLUE], [-1.6, 2.2, 1.9, I.VARNISH]]) { const f = add(x, z, rot), big = z !== 2.2; hull(f, big ? { L: 7.5, B: 2.3, H: 1.4, n: 9, paint, deck: 0xc8a878 } : { L: 3.6, B: 1.4, H: 0.75, n: 8, paint, thwarts: 3 }); if (!big) continue; f('wood', rod(0, 1.4, 0.6, 0, 11, 0.6, 0.06, 9), rgb(0xc08a4a)); f('wood', rod(0, 2.4, 0.55, 0, 2.4, -2.9, 0.05, 8), rgb(0xc08a4a)); f('duk', new THREE.CapsuleGeometry(0.13, 3.0, 4, 10).rotateX(PI / 2).translate(0, 2.58, -1.15), rgb(0xf0ead8)); f('lacquer', box(1.3, 0.45, 2.2, 0, 1.6, -0.2, 1, 0.1), rgb(0xe8e4d8)); for (const q of [-1, 1]) f('black', rod(q * 1.0, 1.4, 0.4, 0, 10.6, 0.6, 0.012, 4), rgb(0x3a3a3a)); f('black', rod(0, 1.9, 3.9, 0, 10.8, 0.6, 0.012, 4), rgb(0x3a3a3a)); }
  C.B.add('lacquer', cyl(1.5, 2.2, 11, 78, 1.5, 26, 20), rgb(0xe8e4d8)); C.B.add('lacquer', cyl(1.75, 1.95, 2.6, 78, 5, 26, 20), rgb(0xb0321e)); C.B.add('lit', cyl(1, 1, 1.4, 78, 12.5, 26, 14), [4, 3, 1.6]); C.B.add('lacquer', new THREE.ConeGeometry(1.6, 1.4, 18).translate(78, 14.6, 26), rgb(0xb0321e));
}
