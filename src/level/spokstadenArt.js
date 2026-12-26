import * as THREE from 'three';
import { rng, artCache, valueNoise } from './artKit.js';
import { MATERIALS as HOME, parquetMaterial } from './kitchenSurface.js';
import { std, surface, weaveMaps, build, streaks } from './surfaceKit.js';
import { SITE } from './siteSurface.js';
import { roomCtx, box, cyl, rod, lathe, rgb, frame, solid } from './roomKit.js';
import { openPlan, buildRooms, hangWalls, casing } from './roomPlan.js';
import { layRoad, layBorder, fillWalls, fillEdges, guardEdges } from './roadside.js';
import { PI, shade } from './propKit.js';
import { W1 } from './harbourKit.js';
import { ROOMS, KEYS as K } from './spokstaden.js';
import { house, cliff, timberSets, rails, trestle, forge, vaultDoor, desert, tuft, rockGeo } from './spokstadenShow.js';
import * as I from './spokstadenItems.js';

// ---------------------------------------------------------------------------
// Bygger Spökstaden: rummen ur ritningen i spokstaden.js, portarna mellan dem,
// lamporna och taken. Husen, berget och rampen finns i spokstadenShow.js och
// sakerna i spokstadenItems.js.
// ---------------------------------------------------------------------------

const cached = artCache(), two = { side: THREE.DoubleSide };
// Spräckt sandsten, 1,8 m per upprepning
const rockMaps = () => cached('klippa', () => {
  const S = 1024, r = rng(801), a = valueNoise(S, S, 5, 5, r), b = valueNoise(S, S, 9, 3, r), f = valueNoise(S, S, 130, 2, r);
  return build(S, 4.5, (x, y, i) => { const crack = Math.max(0, 1 - Math.abs(b[i] - 0.5) * 26) * 0.8, bed = 0.5 + 0.5 * Math.sin((y / S * 14 + a[i] * 3.2) * 6.283), h = 0.35 + a[i] * 0.5 + bed * 0.12 + (f[i] - 0.5) * 0.16 - crack * 0.4, k = 0.5 + (a[i] - 0.5) * 0.3 + (f[i] - 0.5) * 0.12 - crack * 0.24 + (bed - 0.5) * 0.07; return [h, k, k * 0.98, k * 0.95, 0.7 + f[i] * 0.2]; });
});
// Packad sand med småsten. spår: hjulspår längs x
const sandMaps = (ruts) => cached('sand' + ruts, () => {
  const S = 1024, r = rng(811 + ruts), n = valueNoise(S, S, 7, 5, r), f = valueNoise(S, S, 170, 2, r), st = streaks(S, 812, 26, 4), G = new Float32Array(S * S); for (let q = 0; q < 700; q++) { const px = r() * S, py = r() * S, R = 1.5 + r() * r() * 7; for (let y = -R - 1; y <= R + 1; y++) for (let x = -R - 1; x <= R + 1; x++) { const d = Math.hypot(x, y) / R; if (d < 1) G[((Math.round(py + y) + S) % S) * S + ((Math.round(px + x) + S) % S)] = Math.sqrt(1 - d * d); } }
  return build(S, 2.6, (x, y, i) => { const s = ruts ? (st[i] - 0.5) * 0.5 : 0, k = 0.5 + (n[i] - 0.5) * 0.22 + (f[i] - 0.5) * 0.12 + s * 0.24 + G[i] * 0.07; return [0.5 + (n[i] - 0.5) * 0.4 + s + G[i] * 0.4 + (f[i] - 0.5) * 0.1, k * 1.01, k, k * 0.97, 0.85]; });
});
const strata = 'c *= 2.0; { float b = vW.y * 1.0 + big.g * 0.8 + mid.r * 0.14; c *= mix(vec3(0.74, 0.62, 0.58), vec3(1.2, 1.08, 0.94), smoothstep(-0.9, 1.1, sin(b * 4.3) + 0.6 * sin(b * 11.7 + 1.0))); }';
const MATERIALS = {
  ...HOME, ...SITE, skylt: I.SKYLT.material, parquet: () => parquetMaterial(true), floor: () => std({ roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), rubber: () => std({ roughness: 0.82 }), bark: () => std({ roughness: 0.95 }), ben: () => std({ roughness: 0.8 }), pane: () => std({ roughness: 0.1, metalness: 0.4, envMapIntensity: 1.6 }),
  klippa: () => cached('m_klippa', () => surface('klippa', rockMaps(), { metres: 1.8, relief: 1.5, roughness: 0.95, envMapIntensity: 0.7, color: strata, ...two })), berg: () => cached('m_berg', () => surface('berg', rockMaps(), { metres: 1.4, relief: 1.9, roughness: 0.9, envMapIntensity: 0.6, color: 'c *= 2.0; c *= 0.8 + big.g * 0.4;' })),
  sand: () => cached('m_sand', () => surface('oken', sandMaps(0), { metres: 2.1, relief: 1.0, roughness: 0.97, envMapIntensity: 0.7, color: 'c *= 2.0; c *= 0.82 + big.g * 0.36;' })), grus: () => cached('m_grus', () => surface('gruvgrus', sandMaps(0), { metres: 1.1, relief: 1.6, roughness: 0.95, color: 'c *= 2.0; c *= 0.78 + big.g * 0.44;' })),
  gras: () => cached('m_gras', () => std({ roughness: 0.95, ...two })), halm: () => cached('m_halm', () => surface('halm', weaveMaps(), { metres: 0.11, relief: 1.8, roughness: 0.98, envMapIntensity: 0.5, color: 'c *= 2.0; c *= 0.62 + mid.g * 0.7;' })), lader: () => cached('m_lader', () => std({ roughness: 0.55, ...two })), rost: () => cached('m_vrost', () => surface('vagnsrost', rockMaps(), { metres: 0.7, relief: 0.5, roughness: 0.75, metalness: 0.35, color: 'c *= 2.0; c = mix(c, vec3(0.34, 0.15, 0.07) * (0.6 + t.a), smoothstep(0.35, 0.8, t.a) * 0.6);', ...two })),
  steel: () => cached('m_jarn', () => std({ roughness: 0.42, metalness: 0.75, ...two })), spegel: () => std({ roughness: 0.06, metalness: 0.9, envMapIntensity: 1.2 }), roadfilt: () => std({ roughness: 1 }), spoke: () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }),
  litcloth: () => cached('m_vskarm', () => { const m = surface('vskarm', weaveMaps(), { metres: 0.1, relief: 0.6, roughness: 0.95, ...two }); m.emissive = new THREE.Color(0xffc27a); m.emissiveIntensity = 0.5; return m; }),
  roadsand: () => cached('m_vagsand', () => surface('vagsand', sandMaps(1), { metres: 1.5, tri: false, swap: true, relief: 1.1, roughness: 0.95, offset: -3, envMapIntensity: 0.7, color: 'c *= 2.0; c *= 0.86 + big.g * 0.28;' })), roadlong: SITE.planklong,
  roadmat: () => cached('m_bankmatta', () => surface('bankmatta', weaveMaps(), { metres: 0.2, relief: 1.2, roughness: 0.97, offset: -4, envMapIntensity: 0.45, color: 'c *= 2.0; c *= 0.8 + mid.g * 0.34;' })),
};
const ROAD = { gata: ['roadsand', 0xcca074], saloon: ['roadlong', 0xb08050], gruva: ['roadsand', 0x9a7a60], ravin: ['roadsand', 0xd08a58], stall: ['roadsand', 0xc8a468], smedja: ['roadsand', 0x8a7464], bank: ['roadmat', 0x6a2420] };
const LINE = { saloon: [[0.08, 0.08, 0x4a2a18]], bank: [[0.1, 0.07, 0xc8a050]] };

export function buildSpokstaden({ scene, world, RAPIER, track, night }) {
  const C = roomCtx(scene, world, RAPIER, MATERIALS, night), R = Object.fromEntries(ROOMS.map((r) => [r.id, r])), within = (r, e = 0) => (x, z) => x > r.x0 - e && x < r.x1 + e && z > r.z0 - e && z < r.z1 + e, mine = within(R.gruva);
  openPlan(C, ROOMS);
  const { walls } = buildRooms(C, track, { rooms: ROOMS, doorH: 2.55, pad: 0.3, t: 0.24, trim: null, outside: null, cornice: false, portal: (F, d, w) => portal(F, d, w) });
  layRoad(C, track, (room, i, T) => Math.abs(T.pts[i].y) < 0.012 && { key: ROAD[room.id][0], col: ROAD[room.id][1] });
  layBorder(C, track, (room) => LINE[room.id]);
  street(C, night); gorge(C, R.ravin); trestle(C, track, K.ramp, K.NZ); forge(C, K.forge);
  const near = (p, x, z, d) => Math.hypot(p[0] - x, p[1] - z) < d, S = track.shortcuts[0].path;
  timberSets(C, track, mine, (x, z) => near(K.door.mine, x, z, 0.9) || x < 9.4 || S.pts.some((q) => mine(q.x, q.z) && Math.hypot(q.x - x, q.z - z) < 2.2 && z > -2.6)); rails(C, track, (x, z) => mine(x, z) || (z < -11 && x > K.ramp.lip && x < 9));
  if (C.B) { for (const room of ROOMS) for (const l of room.lamps) lampFor(C, l, room); ceilings(C, R); desert(C, night); grass(C, track, R); }
  fillWalls(C, track, I.WALLS, { seed: 71, t: 0.24 });
  fillEdges(C, track, I.EDGES, { seed: 58, gap: 0.08 });
  guardEdges(C, track);
  hangWalls(C, walls, I.hangings(night), rng(19), { t: 0.24, every: 0.9 });
  C.B?.flush(C.scene);
  return [];
}

// --- Portarna --------------------------------------------------------------------------------
function portal(F, d, w) {
  const mineWall = [w.neg?.id, w.pos?.id].includes('gruva'), bank = [w.neg?.id, w.pos?.id].includes('bank'), D = 0x6a4e34, W = d.w / 2;
  if (mineWall && bank) { // sprängt hål i valvet: kantiga stenar runt om och valvdörren uppslagen
    const r = rng(5), q = w.neg?.id === 'bank' ? PI : 0, turn = (w.along === 'z'), a = (turn ? !q : !!q) ? PI : 0; for (let k = 0; k < 26; k++) { const t = k / 25, u = t < 0.36 ? [-W - 0.1, t / 0.36 * d.h] : t < 0.64 ? [-W + (t - 0.36) / 0.28 * d.w, d.h + 0.06] : [W + 0.1, (1 - t) / 0.36 * d.h]; for (const s of [-1, 1]) F.add('klippa', rockGeo(r, 0.17 + r() * 0.1, 0.36, 0.17, 1).translate(u[0], u[1] - 0.16, s * 0.12), shade(0x8a6a54, 0.7 + r() * 0.5)); }
    vaultDoor({ add: (k, g, c) => F.add(k, g.rotateY(a), c) }, d); return true;
  }
  casing(F, d.w, d.h, 0.24, ['wood', 0x4e3826], 0.05);
  for (const q of [0, 1]) {
    const turn = (w.along === 'z') !== !!q, here = turn ? w.neg : w.pos, there = turn ? w.pos : w.neg; if (!here || !there) continue; const Q = (k, g, c) => F.add(k, g.translate(0, 0, 0.12).rotateY(q * PI), c), big = here.id === 'ravin' && there.id === 'gruva' ? 0.34 : 0.2;
    for (const s of [-1, 1]) Q('wood', box(big, d.h, 0.16, s * (W + big / 2), d.h / 2, 0.08, 1, 0.014), shade(D, 0.9)); Q('wood', box(d.w + big * 2 + 0.3, big, 0.2, 0, d.h + big / 2, 0.1, 1, 0.014), shade(D, 1.05)); for (const s of [-1, 1]) Q('wood', box(0.72, 0.11, 0.09, 0, 0, 0).rotateZ(s * 0.78).translate(s * (W - 0.24), d.h - 0.22, 0.09), shade(D, 0.85));
    if (there.id === 'saloon') for (const s of [-1, 1]) wing(Q, s, W); // svängdörrarna
    if ((there.id === 'smedja' || there.id === 'stall') && here.id !== 'smedja') for (const s of [-1, 1]) { const x = s * (W + 0.16 + W * 0.42), L = W * 0.82; for (let k = 0; k < 6; k++) Q('wood', box(L / 6 - 0.008, d.h - 0.06, 0.045, x - L / 2 + (k + 0.5) * L / 6, d.h / 2, 0.06), shade(0x7a5438, 0.8 + (k % 3) * 0.12)); for (const y of [0.4, d.h - 0.4]) Q('wood', box(L, 0.14, 0.04, x, y, 0.1), shade(D, 0.8)); }
    const y = d.h + big + 0.34; if (y + 0.26 > here.H + (here.out ? 1.4 : 0)) continue; Q('wood', box(1.62, 0.5, 0.05, 0, y, 0.06, 1, 0.012), rgb(0x3e2a1c)); Q('skylt', I.SKYLT.plane(there.id, 1.5, 0.42).translate(0, y, 0.088), W1);
  }
  return true;
}
const wing = (Q, s, W) => { const T = (k, g, c) => Q(k, g.translate(-s * 0.46, 0, 0).rotateY(s * 1.12).translate(s * W, 0, 0.16), c), c = 0x7a4a2a; for (const e of [-1, 1]) T('wood', box(0.09, 1.1, 0.05, e * 0.42, 1.15, 0, 1, 0.01), rgb(c)); for (const y of [0.62, 1.15, 1.68]) T('wood', box(0.84, 0.09, 0.05, 0, y, 0, 1, 0.01), rgb(c)); for (const y0 of [0.7, 1.23]) for (let k = 0; k < 7; k++) T('wood', box(0.76, 0.055, 0.012, 0, 0, 0).rotateX(0.6).translate(0, y0 + k * 0.058, 0), shade(c, 1.15)); };

// --- Gatan och ravinen --------------------------------------------------------------------------
function street(C, night) {
  const N = (x, o) => house(C, frame(C, x, 8.12, 0), o.seed, { night, ...o }), S = (x, o) => house(C, frame(C, x, 16.88, PI), o.seed, { night, deep: 0.72, ...o });
  solid(C, 15.75, 2.5, 0.1, -7.75, 2.5, 17, 0, 0.2); solid(C, 0.1, 2.5, 4.5, -23.5, 2.5, 12.5, 0, 0.2);
  N(K.WX, { seed: 3, w: 6.4, H: 4.9, col: 0x6e5844, key: 'smedja', open: 5.0, top: 1 }); N(-14.1, { seed: 6, w: 4.4, H: 5.2, col: 0x9a7a54, key: 'telegraf', top: 0 }); N(-9.4, { seed: 11, w: 4.8, H: 5.5, col: 0x7e5a40, key: 'handel', top: 1 }); N(-4.6, { seed: 14, w: 4.6, H: 5.0, col: 0x7a8272, key: 'bank', top: 2 }); N(0.3, { seed: 17, w: 5.0, H: 6.4, col: 0x9c8462, key: 'hotell', top: 1, shut: 0x4a6a62 }); N(5.3, { seed: 20, w: 4.8, H: 4.7, col: 0x8a6a4c, key: 'sheriff' });
  S(-21.3, { seed: 25, w: 4.2, H: 4.8, col: 0x8a745a, key: 'barber', top: 2 }); S(-16.7, { seed: 28, w: 4.8, H: 5.6, col: 0x7a5c44, key: 'tidning', top: 0 }); S(-11.8, { seed: 31, w: 4.8, H: 4.9, col: 0x5e5048, key: 'begrav', top: 2 }); S(-7.0, { seed: 34, w: 4.6, H: 5.9, col: 0xa08660, key: 'tand', top: 1, shut: 0x7a3a2a }); S(-2.2, { seed: 37, w: 4.8, H: 4.8, col: 0x7e5c42, key: 'diligens' }); S(2.7, { seed: 40, w: 4.8, H: 5.7, col: 0x8a7a60, key: 'foto', top: 2 }); S(6.5, { seed: 43, w: 2.7, H: 4.7, col: 0x74583e });
  // Saloonens gavel mot gatan, och staketet mot kyrkogården i väster
  const F = frame(C, 7.88, 12.5, -PI / 2), r = rng(9); if (!C.B) return; const H = 6.6, hole = [-(K.Z - 12.5) - 1.95, -(K.Z - 12.5) + 1.95]; // framsidan vetter mot väster
  for (let j = 0; j < 34; j++) { const y = (j + 0.5) * H / 34; for (const [a, b] of y < 2.75 ? [[-4.5, hole[0]], [hole[1], 4.5]] : [[-4.5, 0.4], [0.4, 4.5]]) F.add('wood', box(Math.abs(b - a) - 0.006, H / 34 - 0.004, 0.04, 0, 0, 0).rotateX(-0.07).translate((a + b) / 2, y, 0.03), shade(0x93573c, 0.76 + r() * 0.36)); } F.box('wood', 9.2, 0.16, 0.4, 0, H, 0.12, rgb(0x5a3a26)); F.box('wood', 4.6, 0.8, 0.1, 0, H + 0.46, 0.05, rgb(0x93573c)); F.box('wood', 4.9, 0.12, 0.3, 0, H + 0.9, 0.1, rgb(0x5a3a26)); F.box('wood', 4.3, 1.12, 0.08, 0, 5.55, 0.1, rgb(0x3e2a1c)); F.add('skylt', I.SKYLT.plane('saloon', 4.1, 0.98).translate(0, 5.55, 0.146), W1);
  for (const y of [3.35]) { F.box('wood', 8.8, 0.1, 1.0, 0, y, 0.55, rgb(0x7a5a3e)); for (let k = 0; k < 40; k++) F.box('wood', 0.05, 0.62, 0.05, -4.3 + k * 0.22, y + 0.38, 1.0, rgb(0xb09a74)); F.box('wood', 8.8, 0.07, 0.09, 0, y + 0.72, 1.0, rgb(0x5a3a26)); for (const x of [-4.2, -2.6, 2.4, 4.2]) F.add('wood', rod(x, 2.75, 0.06, x, y - 0.04, 0.9, 0.05, 7), rgb(0x5a3a26)); } for (const x of [-3.4, -1.6, 1.6, 3.4]) { F.add(night ? 'lit' : 'pane', box(0.8, 1.05, 0.02, x, 4.35, 0.08), night ? [2.4, 1.5, 0.6] : rgb(0x1a2634)); for (const s of [-1, 1]) F.box('wood', 0.08, 1.2, 0.06, x + s * 0.44, 4.35, 0.1, rgb(0xb09a74)); for (const s of [-1, 0, 1]) F.box('wood', 0.9, s ? 0.08 : 0.04, 0.06, x, 4.35 + s * 0.56, 0.1, rgb(0xb09a74)); }
  for (let z = 8.2; z < 17; z += 1.45) { C.B.add('wood', cyl(0.07, 0.085, 1.25, -23.3, 0, z, 9), shade(0x8a7058, 0.8 + r() * 0.3)); for (const y of [0.4, 0.75, 1.08]) C.B.add('wood', cyl(0.045, 0.05, 1.5, 0, -0.75, 0, 8).rotateX(PI / 2 + (r() - 0.5) * 0.06).translate(-23.3, y, z + 0.72), shade(0x8a7058, 0.75 + r() * 0.4)); }
}
function gorge(C, r) {
  solid(C, 6.5, 2.5, 0.1, 1.5, 2.5, -17, 0, 0.2); const H = 8.6, w = { depth: 0.8 }, d = K.NZ, a = [d - 2.1, d + 2.1]; if (!C.B) return;
  cliff(C, r.x1, r.z0 + 0.05, r.x0, r.z0 + 0.05, H, { ...w, seed: 3 }); cliff(C, r.x0, r.z1 - 0.1, r.x1, r.z1 - 0.1, H, { ...w, seed: 5 }); cliff(C, r.x1 - 0.12, r.z1, r.x1 - 0.12, a[1], H, { ...w, seed: 7, depth: 0.5 }); cliff(C, r.x1 - 0.12, a[0], r.x1 - 0.12, r.z0, H, { ...w, seed: 8, depth: 0.5 }); cliff(C, r.x1 - 0.12, a[1], r.x1 - 0.12, a[0], H - 3.5, { ...w, seed: 9, depth: 0.5, y0: 3.5, lean: 0.08 });
  // Mot stallet: klippan slutar i gavelns brädor
  const door = C.doors.find((o) => o.wall.along === 'z' && Math.abs(o.wall.c - r.x0) < 0.1), q = rng(6); for (let k = 0; k < 60; k++) { const z = r.z0 + (k + 0.5) * 0.2, y0 = door && Math.abs(z - door.at) < door.w / 2 + 0.05 ? door.h : 0, top = 4.4 + 3.4 * (1 - Math.abs(z + 11) / 6); C.B.add('wood', box(0.05, top - y0, 0.193, r.x0 + 0.15, (top + y0) / 2, z), shade(0x8a4a34, 0.72 + q() * 0.42)); } for (const s of [-1, 1]) C.B.add('wood', box(0.5, 0.16, 7.1, 0, 0, 0).rotateX(s * Math.atan2(3.4, 6)).translate(r.x0 + 0.3, 6.1 + 0.1, -11 + s * 3), rgb(0x4e3826)); C.B.add('wood', box(0.08, 1.2, 1.1, r.x0 + 0.17, 5.3, -11), rgb(0x2e2018));
}
function grass(C, track, R) {
  const r = rng(14), add = (k, g, c) => C.B.add(k, g, c), P = track.pts; for (const [room, n] of [[R.gata, 70], [R.ravin, 40]]) for (let k = 0; k < n; k++) { const x = room.x0 + 0.6 + r() * (room.x1 - room.x0 - 1.2), z = room.z0 + 1 + r() * (room.z1 - room.z0 - 2); let d = 9; for (let i = 0; i < track.N; i += 2) d = Math.min(d, Math.hypot(P[i].x - x, P[i].z - z)); if (d < track.roadHalf + 0.12) continue; tuft(add, r, 0.34, 0.3, 0.2 + r() * 0.16, 26, z, x); if (r() < 0.6) add('klippa', rockGeo(r, 0.07 + r() * 0.09, 0.1 + r() * 0.08, 0.08, 1).translate(x + r() * 0.4 - 0.2, 0, z + 0.25), shade(0xa87850, 0.7 + r() * 0.5)); }
}

// --- Lamporna ----------------------------------------------------------------------------------------
function lampFor(C, l, room) {
  const { x, y, z } = l, H = room.H, add = (k, g, c) => C.B.add(k, g, c), iron = rgb(0x2a2826);
  if (l.kind === 'lykta') { add('steel', rod(x, y + 0.34, z, x, H, z, 0.006, 5), iron); I.oilLamp(add, x, y, z, 1.35); }
  if (l.kind === 'opal') { add('brass', rod(x, y + 0.3, z, x, H, z, 0.012), rgb(0xb08a40)); add('ceramic', lathe([[0.05, 0.28], [0.1, 0.24], [0.24, 0.08], [0.25, 0.05], [0.23, 0.06], [0.04, 0.26]], x, y, z, 26), rgb(0x2f7a50)); add('lit', new THREE.SphereGeometry(0.09, 14, 10).translate(x, y + 0.09, z), [4.4, 3.8, 2.2]); }
  if (l.kind === 'hjul') { // vagnshjul i kedjor med fotogenlampor
    I.wheel(add, x, y + 0.3, z, 0.62, -PI / 2); for (let k = 0; k < 3; k++) { const a = k * 2.094; add('steel', rod(x + Math.cos(a) * 0.55, y + 0.32, z + Math.sin(a) * 0.55, x, H - 0.1, z, 0.009, 5), iron); } for (let k = 0; k < 6; k++) { const a = k * PI / 3 + 0.3; I.oilLamp(add, x + Math.cos(a) * 0.62, y + 0.32, z + Math.sin(a) * 0.62, 0.95); }
  }
}
// --- Taken: bjälkar inne och bergknallar i gruvan --------------------------------------------------------
function ceilings(C, R) {
  const add = (k, g, c) => C.B.add(k, g, c), r = rng(27), beams = (room, n, along, y, col) => { for (let k = 0; k <= n; k++) { const u = k / n; if (along) add('wood', box(room.x1 - room.x0, 0.2, 0.18, (room.x0 + room.x1) / 2, y, room.z0 + 0.1 + u * (room.z1 - room.z0 - 0.2), 1, 0.014), shade(col, 0.85 + r() * 0.3)); else add('wood', box(0.18, 0.2, room.z1 - room.z0, room.x0 + 0.1 + u * (room.x1 - room.x0 - 0.2), y, (room.z0 + room.z1) / 2, 1, 0.014), shade(col, 0.85 + r() * 0.3)); } };
  beams(R.saloon, 6, 0, R.saloon.H - 0.1, 0x4a3020); beams(R.stall, 8, 0, R.stall.H - 0.1, 0x5a4028); beams(R.smedja, 6, 1, R.smedja.H - 0.1, 0x3a2c22);
  for (let k = 0; k < 11; k++) { const x = -22 + k * 1.7, z = -16.4 + (k * 7 % 10); add('halm', box(1.5, 0.2, 1.3, x, R.stall.H - 0.28, z, 1, 0.08), rgb(0xc8a048)); } // hö på loftet
  for (const [a, b, c, d, s] of [[8.12, 1.9, 8.12, -16.9, 21], [8.2, -16.88, 23.4, -16.88, 22], [23.38, -16.9, 23.38, 1.9, 23]]) if (s !== 21) cliff(C, a, b, c, d, R.gruva.H, { seed: s, depth: 0.42, col: 0x80604c, lean: -0.04, key: 'berg' }); cliff(C, 14.7, 1.86, 23.4, 1.86, R.gruva.H, { seed: 24, depth: 0.35, col: 0x80604c, lean: -0.04, key: 'berg' });
  for (let k = 0; k < 60; k++) { const x = 8.6 + r() * 14.4, z = -16.4 + r() * 18; add('berg', new THREE.IcosahedronGeometry(0.35 + r() * 0.4, 1).scale(1.3, 0.5, 1.2).translate(x, R.gruva.H + 0.05, z), shade(0x6a5040, 0.7 + r() * 0.4)); }

}
