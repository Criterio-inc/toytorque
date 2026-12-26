import * as THREE from 'three';
import { rng, artCache } from './artKit.js';
import { MATERIALS as HOME } from './kitchenSurface.js';
import { std, surface } from './surfaceKit.js';
import { SITE, concreteMaps } from './siteSurface.js';
import { roomCtx, box, cyl, rod, rgb, solid, frame } from './roomKit.js';
import { openPlan, buildRooms, hangWalls, casing, slab } from './roomPlan.js';
import { layRoad, layBorder, dressRaised, fillWalls, fillEdges, guardEdges, claim } from './roadside.js';
import { SIGNS as HALL } from './saluhallenItems.js';
import { veteran, IRON, W1 } from './garageKit.js';
import { PI } from './propKit.js';
import { ROOMS, KEYS as K } from './verkstaden.js';
import * as I from './verkstadenItems.js';

// ---------------------------------------------------------------------------
// Bygger Verkstaden: rummen ur ritningen i verkstaden.js, billyftarna med
// bilarna ovanför vägen, smörjgropen, körplåten på skrotgården, plastridåerna
// i lackboxen och ritbordet på kontoret. Sakerna finns i verkstadenItems.js.
// ---------------------------------------------------------------------------

const cached = artCache();
const oil = 'c *= 2.0; c *= 0.8 + mid.g * 0.42; c *= 0.88 + big.g * 0.24; c = mix(c, c * vec3(0.36, 0.33, 0.3), smoothstep(0.6, 0.95, mid.b * 0.8 + t.a * 0.35) * 0.42);';
const MATERIALS = {
  ...HOME, ...SITE, sign: HALL.material, skylt: I.SKYLT.material, floor: () => std({ roughness: 0.6 }), pane: () => std({ roughness: 0.08, metalness: 0.4, envMapIntensity: 1.6 }), rubber: () => std({ roughness: 0.82 }),
  roadcon: () => cached('m_roadcon', () => surface('vagbetong', concreteMaps(), { metres: 2.4, relief: 0.7, roughness: 0.8, offset: -3, rough: 'mix(gN.a + 0.1, 0.1, smoothstep(0.62, 0.9, gM.b))', color: oil })),
  roadgrus: () => cached('m_roadgrus', () => surface('vaggrus', concreteMaps(), { metres: 1.1, relief: 1.6, roughness: 1, offset: -3, color: 'c *= 1.0 + t.a * 1.6; c *= 0.74 + mid.g * 0.5;' })), grus: () => cached('m_grus', () => surface('grusplan', concreteMaps(), { metres: 0.7, relief: 1.8, roughness: 1, color: 'c *= 1.0 + t.a * 1.6; c *= 0.66 + mid.g * 0.62;' })),
  rost: () => cached('m_rost', () => surface('rost', concreteMaps(), { metres: 0.9, relief: 0.8, roughness: 0.75, metalness: 0.15, color: 'c *= 2.0; c *= 0.78 + big.g * 0.4; { float rust = clamp(smoothstep(0.35, 0.75, t.a * 0.75 + (mid.g - 0.5) * 0.7) * 0.75 + smoothstep(0.7, 0.0, vW.y) * 0.35 * mid.g, 0.0, 0.9); c = mix(c, vec3(0.3, 0.145, 0.07) * (0.55 + t.a), rust); }' })),
  steel: () => cached('m_steel2', () => std({ roughness: 0.34, metalness: 0.8, side: THREE.DoubleSide })), // fälgar och navkapslar syns från båda håll
  strip: () => std({ color: 0xffffff, roughness: 0.15, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide }),
};
MATERIALS.parkett = HOME.wood; MATERIALS.roadwood = SITE.plank;
const ROAD = { lyft: ['roadcon', 0x837e76], dack: ['roadcon', 0x76736e], skrot: ['roadcon', 0x7c7770], lack: ['roadcon', 0xa89492], kontor: ['roadwood', 0xa87a4c], hylla: ['roadcon', 0x8c9488], grop: ['roadcon', 0x86847e] };
const YELLOW = 0xd8a21c, LINE = { lyft: YELLOW, dack: YELLOW, lack: 0xe8e0dc, hylla: YELLOW }, SIGN = { lyft: 'lyft', dack: 'dack', skrot: 'skrot', lack: 'lack', kontor: 'kontor', hylla: 'delar', grop: 'grop' };

export function buildVerkstaden({ scene, world, RAPIER, track, night }) {
  const C = roomCtx(scene, world, RAPIER, MATERIALS, night);
  openPlan(C, ROOMS);
  const { walls } = buildRooms(C, track, { rooms: ROOMS, doorH: 2.6, pad: 0.3, t: 0.3, trim: null, outside: ['brick', 0xa89a88], cornice: false, floors: false, portal: (F, d, w) => portal(F, d, w) });
  layRoad(C, track, (room, i, T) => Math.abs(T.pts[i].y) < 0.012 && { key: ROAD[room.id][0], col: ROAD[room.id][1] });
  layBorder(C, track, (room) => LINE[room.id] && [[0.16, 0.09, LINE[room.id]]]);
  if (C.B) for (const room of ROOMS) { if (room.ceil) beams(C, room); for (const l of room.lamps) lampFor(C, l, room); }
  pit(C); for (const x of K.lifts) lift(C, track, x, x < 0 ? 0x7ab09a : 0xc89a3a); plates(C, track); desk(C, track);
  fillWalls(C, track, I.WALLS, { seed: 71, t: 0.3 });
  fillEdges(C, track, I.EDGES, { seed: 37, gap: 0.1, skip: (i, s, T) => T !== track && inPit(T.pts[i]) });
  guardEdges(C, track);
  hangWalls(C, walls, I.HANGINGS, rng(19), { t: 0.3 });
  C.B?.flush(C.scene);
  return [];
}

// Öppningarna: rullport mot gården och däcklagret, plastridåer i lackboxen, dörrkarm till kontoret
function portal(F, d, w) {
  const ids = [w.neg?.id, w.pos?.id], has = (k) => ids.includes(k);
  casing(F, d.w, d.h, 0.3, has('kontor') && !has('lack') ? ['wood', 0x4a2e1a] : ['steel', 0x4a5054], 0.13);
  if (has('lack')) for (let k = 0; k < 30; k++) { const x = -d.w / 2 + 0.06 + (k + 0.5) * (d.w - 0.12) / 30, L = 0.6 + 0.14 * Math.sin(k * 2.3); F.add('strip', box((d.w - 0.1) / 30 + 0.02, L, 0.005, x, d.h - L / 2 - 0.02, (k % 2) * 0.012), rgb(has('kontor') ? 0xf0d8d0 : 0xf4c8c0)); }
  for (const q of [0, 1]) { // skylten visar rummet på andra sidan. På väggar längs z ligger neg på ramens framsida
    const Q = { add: (k, g, c) => F.add(k, g.translate(0, 0, 0.15).rotateY(q * PI), c), box: (k, a, b, c, x, y, z, col) => F.add(k, box(a, b, c, x, y, z).translate(0, 0, 0.15).rotateY(q * PI), col) }, turn = (w.along === 'z') !== !!q, here = turn ? w.neg : w.pos, there = turn ? w.pos : w.neg; if (!here || !there) continue;
    const roller = (has('dack') && has('skrot') || has('lyft') && has('dack')) && here.id === 'dack' && here.H - d.h > 0.7; if (roller) I.rollerDoor(Q, d.w, d.h);
    const y = d.h + (roller ? 0.95 : 0.5); if (y + 0.25 > here.H + (here.ceil ? 0 : 1)) continue; Q.box('lacquer', 1.5, 0.52, 0.03, 0, y, 0.02 + (roller ? 0.4 : 0), rgb(0x2a2a2a)); Q.add('skylt', I.SKYLT.plane(SIGN[there.id], 1.44, 0.46).translate(0, y, 0.04 + (roller ? 0.4 : 0)), W1);
  }
  return true;
}

// Takbalkar i rött stål
function beams(C, r) {
  if (['kontor', 'lack'].includes(r.id)) return; const long = r.x1 - r.x0 >= r.z1 - r.z0, n = Math.round((long ? r.x1 - r.x0 : r.z1 - r.z0) / 3.2), c = rgb(0x7a2c20), y = r.H - 0.14;
  for (let k = 1; k < n; k++) { const u = k / n, a = long ? r.x0 + (r.x1 - r.x0) * u : (r.x0 + r.x1) / 2, b = long ? (r.z0 + r.z1) / 2 : r.z0 + (r.z1 - r.z0) * u, L = (long ? r.z1 - r.z0 : r.x1 - r.x0) - 0.3; const q = Math.ceil(L / 1.4); for (let s = 0; s < q; s++) { const o = -L / 2 + (s + 0.5) * L / q, P = (w, h, dy) => C.B.add('lacquer@' + r.id, long ? box(w, h, L / q, a, y + dy, b + o) : box(L / q, h, w, a + o, y + dy, b), c); P(0.16, 0.02, 0.12); P(0.16, 0.02, -0.12); P(0.02, 0.24, 0); } }
}
function lampFor(C, l, room) {
  if (l.bell) { C.B.add('black', rod(l.x, l.y + 0.2, l.z, l.x, room.H, l.z, 0.006), rgb(0x1a1a1a)); C.B.add('lacquer', new THREE.ConeGeometry(0.2, 0.17, 28, 1, true).translate(l.x, l.y + 0.12, l.z), rgb(0x2a4a3a)); C.B.add('lit', new THREE.SphereGeometry(0.06, 12, 9).translate(l.x, l.y + 0.06, l.z), [6, 4, 1.8]); return; }
  if (!l.tube) { C.B.add('lit', new THREE.SphereGeometry(0.05, 10, 8).translate(l.x, l.y, K.pit.z - K.pit.hw + 0.05), [6, 3.6, 1.4]); return; }
  const T = (g) => g.rotateY(l.turn ? PI / 2 : 0).translate(l.x, l.y + 0.06, l.z), c = rgb(0xd0d2ce); C.B.add('lacquer', T(box(1.5, 0.05, 0.2, 0, 0.05, 0)), c); for (const q of [-0.05, 0.05]) C.B.add('lit', T(cyl(0.018, 0.018, 1.4, 0, -0.7, 0, 8).rotateZ(PI / 2).translate(0, 0, q)), [4.2, 4.1, 3.8]); for (const x of [-0.6, 0.6]) C.B.add('black', T(rod(x, 0.07, 0, x, room.H - l.y - 0.06, 0, 0.005)), rgb(0x2a2a2a));
}

// --- Smörjgropen: golvet har ett hål, och genvägen går ner i det -------------------------
const inPit = (p) => p.x > K.pit.x0 - 0.5 && p.x < K.pit.x3 + 0.5 && Math.abs(p.z - K.pit.z) < 1;
function pit(C) {
  const G = K.pit, X0 = -25, X1 = 26, Z0 = -19, Z1 = 19, hw = G.hw, b = (x0, x1, z0, z1, top) => solid(C, (x1 - x0) / 2, 0.5, (z1 - z0) / 2, (x0 + x1) / 2, top - 0.5, (z0 + z1) / 2, 0, 1);
  C.floor = b(X0, G.x0, Z0, Z1, 0); b(G.x3, X1, Z0, Z1, 0); b(G.x0, G.x3, Z0, G.z - hw, 0); b(G.x0, G.x3, G.z + hw, Z1, 0); b(G.x1, G.x2, G.z - hw, G.z + hw, -G.deep - 0.01);
  const slick = C.world && solid(C, (G.x2 - G.x1) / 2, 0.004, hw - 0.1, (G.x1 + G.x2) / 2, -G.deep + 0.004, G.z, 0, 0.5); if (slick) (C.world.__surfaces ||= new Map()).set(slick.handle, { grip: 0.72 });
  if (!C.B) return;
  const r = ROOMS.find((q) => q.id === 'grop'), F = (x0, x1, z0, z1) => C.B.add('concrete@grop', slab(x0, x1, z0, z1, 0.0052), rgb(0x868078)); F(r.x0, G.x0, r.z0, r.z1); F(G.x3, r.x1, r.z0, r.z1); F(G.x0, G.x3, r.z0, G.z - hw); F(G.x0, G.x3, G.z + hw, r.z1);
  // Ramperna i durkplåt, botten med oljepöl, sidor i tegel och gul kant
  const deck = (x0, y0, x1, y1, key, col) => { const L = Math.hypot(x1 - x0, y1 - y0), g = box(L, 0.03, hw * 2, 0, 0, 0).rotateZ(Math.atan2(y1 - y0, x1 - x0)).translate((x0 + x1) / 2, (y0 + y1) / 2 - 0.008, G.z); C.B.add(key, g, rgb(col)); };
  deck(G.x0, 0, G.x1, -G.deep, 'plate', 0x8a8e90); deck(G.x2, -G.deep, G.x3, 0, 'plate', 0x8a8e90); deck(G.x1, -G.deep, G.x2, -G.deep, 'concrete', 0x5a5650); C.B.add('black', new THREE.CircleGeometry(0.7, 28).scale(1.5, 0.9, 1).rotateX(-PI / 2).translate((G.x1 + G.x2) / 2, -G.deep + 0.012, G.z), rgb(0x16140f));
  for (const s of [-1, 1]) { const z = G.z + s * hw, sh = new THREE.Shape([[G.x0, 0], [G.x1, -G.deep], [G.x2, -G.deep], [G.x3, 0]].map(([a, c]) => new THREE.Vector2(a, c))); C.B.add('brick', new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: false }).translate(0, 0, s > 0 ? z : z - 0.1), rgb(0xa8a090)); for (let k = 0; k < 14; k++) { const w = (G.x3 - G.x0) / 14; C.B.add('lacquer', box(w, 0.02, 0.12, G.x0 + (k + 0.5) * w, 0.012, z + s * 0.06), rgb(k % 2 ? 0x1c1c1a : YELLOW)); } }
}

// --- Billyften: två pelare, fyra armar och en veteranbil ovanför vägen ------------------
function lift(C, track, x, col) {
  const F = frame(C, x, K.Z, PI / 2), R = track.roadHalf + 0.3, m = rgb(0x46525a), y = 1.72, yel = rgb(0xd8a21c);
  for (const s of [-1, 1]) { F.solid(0.17, 1.9, 0.2, s * (R + 0.05), 1.9, 0, 0, 0.1); const [px, pz] = F.at(s * (R + 0.05), 0); claim(C, px, pz, 0.32, 0.32, PI / 2); if (!C.B) continue;
    F.box('steel', 0.3, 0.03, 0.5, s * (R + 0.05), 0.02, 0, m); F.box('lacquer', 0.05, 3.7, 0.36, s * (R + 0.19), 1.85, 0, m); for (const q of [-1, 1]) F.box('lacquer', 0.24, 3.7, 0.05, s * (R + 0.08), 1.85, q * 0.16, m); F.box('lacquer', 0.2, 0.5, 0.26, s * (R - 0.0), y + 0.1, 0, yel);
    for (const q of [-1, 1]) { F.add('lacquer', rod(s * (R - 0.05), y - 0.04, q * 0.08, s * 0.62, y - 0.04, q * 0.98, 0.05, 8), yel); F.add('rubber', cyl(0.08, 0.08, 0.1, s * 0.62, y - 0.02, q * 0.98, 16), rgb(0x1c1c1e)); }
    F.add('skylt', I.SKYLT.plane('ton', 0.3, 0.15).translate(s * (R + 0.08), 1.5, 0.19), W1); F.add('skylt', I.SKYLT.plane('ton', 0.3, 0.15).rotateY(PI).translate(s * (R + 0.08), 1.5, -0.19), W1); if (s > 0) F.box('lacquer', 0.16, 0.34, 0.2, s * (R + 0.3), 1.35, 0, rgb(0x2a5a8a)); }
  if (!C.B) return; F.box('lacquer', R * 2 + 0.5, 0.2, 0.3, 0, 3.75, 0, m); veteran(F, rng(5), y - 0.24, col);
}

// Körplåten på skrotgården: en durkplåt på gamla fälgar
function plates(C, track) {
  dressRaised(C, track, { top: ['plate', 0x9a8a78], side: ['rost', 0x7a5a44], thick: 0.06 }); if (!C.B) return; const J = K.jump, hw = track.roadHalf;
  for (const [z, h] of [[J.lip + 0.35, J.h - 0.1], [J.lip + 1.1, J.h - 0.2]]) for (let k = 0; k < 5; k++) { const x = K.JX - hw + 0.25 + k * (hw * 2 - 0.5) / 4; C.B.add('rubber', cyl(0.24, 0.24, h * 0.8, x, 0, z, 22), rgb(0x1e1e20)); C.B.add('rost', cyl(0.15, 0.15, h * 0.82, x, 0, z, 18), rgb(0x8a6a50)); }
  for (let k = 0; k < 12; k++) { const w = hw * 2 / 12; C.B.add('lacquer', box(w, 0.06, 0.02, K.JX - hw + (k + 0.5) * w, J.h - 0.03, J.lip - 0.012), rgb(k % 2 ? 0x1c1c1a : YELLOW)); }
}

// Ritbordet på kontoret: höjt i läge, vägen går under
function desk(C, track) {
  const [x, z] = K.desk, F = frame(C, x, z), R = track.roadHalf + 0.18, H = 1.3; for (const s of [-1, 1]) { F.solid(0.06, H / 2, 0.42, s * (R + 0.06), H / 2, 0, 0, 0.1); const [px, pz] = F.at(s * (R + 0.06), 0); claim(C, px, pz, 0.08, 0.44); } F.solid(R + 0.2, 0.03, 0.5, 0, H + 0.03, 0); if (!C.B) return;
  const c = rgb(0x8a5a30), s0 = rgb(IRON); F.add('wood', box(R * 2 + 0.45, 0.06, 1.05, 0, H + 0.03, 0, 1, 0.01), c); for (const s of [-1, 1]) { F.box('steel', 0.09, H, 0.09, s * (R + 0.06), H / 2, 0, s0); F.box('steel', 0.09, 0.05, 0.85, s * (R + 0.06), 0.03, 0, s0); F.box('steel', 0.09, 0.05, 0.85, s * (R + 0.06), H - 0.03, 0, s0); } F.box('steel', R * 2, 0.08, 0.05, 0, H - 0.05, 0, s0);
  const r = rng(4), t = H + 0.062; for (let k = 0; k < 5; k++) F.add('paper', box(0.7, 0.003, 0.5, 0, 0, 0).rotateY((r() - 0.5) * 0.5).translate(-1 + k * 0.45, t + k * 0.003, 0.08), rgb(k % 2 ? 0x3a6a9a : 0xf0ece0)); F.add('lacquer', new THREE.ConeGeometry(0.12, 0.14, 22, 1, true).rotateX(0.5).translate(1.25, t + 0.42, 0.1), rgb(0xb3241a)); F.add('steel', rod(1.3, t, -0.25, 1.3, t + 0.3, -0.2, 0.012), rgb(0x9a9ea0)); F.add('steel', rod(1.3, t + 0.3, -0.2, 1.25, t + 0.46, 0.06, 0.012), rgb(0x9a9ea0)); F.add('ceramic', cyl(0.045, 0.04, 0.1, 0.95, t, 0.3, 18), rgb(0x2a5a8a)); for (let k = 0; k < 6; k++) F.add('fabric', box(0.075, 0.32, 0.28, -1.75 + k * 0.08, t + 0.16, -0.2), rgb([0x1f3a6a, 0x8a1f1a, 0x2a4a34][k % 3])); F.add('skylt', I.SKYLT.plane('kontor', 0.6, 0.2).rotateY(PI).translate(0, H - 0.05, -0.54), W1);
}
