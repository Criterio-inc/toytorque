import * as THREE from 'three';
import { rng, artCache, valueNoise } from './artKit.js';
import { MATERIALS as HOME, parquetMaterial } from './kitchenSurface.js';
import { std, surface, woodMaps, weaveMaps, brushedMaps, build } from './surfaceKit.js';
import { SITE, checkMaterial, concreteMaps } from './siteSurface.js';
import { roomCtx, box, cyl, rod, lathe, rgb, solid } from './roomKit.js';
import { openPlan, buildRooms, hangWalls, casing } from './roomPlan.js';
import { layRoad, layBorder, fillWalls, fillEdges, guardEdges, claim } from './roadside.js';
import { water } from './harbourKit.js';
import { PI, shade } from './propKit.js';
import { ROOMS, KEYS as K } from './kryssaren.js';
import { railing, lifeboats, hatch, pool, longTable, upperworks, seaView } from './kryssarenShow.js';
import * as I from './kryssarenItems.js';

// ---------------------------------------------------------------------------
// Bygger Kryssaren: rummen ur ritningen i kryssaren.js, skotten mellan dem,
// lamporna, taken och golven. Fartyget utanför vägen finns i kryssarenShow.js
// och sakerna i kryssarenItems.js.
// ---------------------------------------------------------------------------

const cached = artCache(), two = { side: THREE.DoubleSide }, W1 = [1, 1, 1], BRASS = 0xc09040;
// Nitad plåt i målade skift: 1,6 x 1,0 m med dubbla nitrader i skarvarna, 3,2 x 2 m per upprepning
const rivetMaps = () => cached('nitat', () => {
  const S = 1024, n = valueNoise(S, S, 6, 4, rng(711)), f = valueNoise(S, S, 90, 2, rng(712)), W = S / 2, H = S / 2, st = S / 42;
  return build(S, 2.4, (x, y, i) => {
    const row = Math.floor(y / H), u = (x + (row % 2) * W / 2) % W, v = y % H, e = Math.min(u, W - u), d = Math.min(v, H - v), rivet = (a, b) => { const p = ((b % st) + st) % st - st / 2, q = Math.hypot(a - 13, p); return q < 5.5 ? Math.sqrt(1 - (q / 5.5) ** 2) : 0; };
    const r = Math.max(rivet(e, v), rivet(d, u)), seam = Math.min(e, d) < 1.6 ? 1 : 0, bulge = (n[i] - 0.5) * 0.5, k = 0.5 + (n[i] - 0.5) * 0.1 + (f[i] - 0.5) * 0.03 - seam * 0.2 - (Math.min(e, d) < 22 ? 0.015 : 0);
    return [0.5 + bulge + r * 0.32 - seam * 0.4, k, k * 0.995, k * 0.98, 0.4 + n[i] * 0.3];
  });
});
const carpet = 'c *= 2.0; c *= 0.8 + mid.g * 0.34; c *= 0.9 + big.g * 0.2;';
const MATERIALS = {
  ...HOME, ...SITE, skylt: I.SKYLT.material, parquet: () => parquetMaterial(true), floor: () => std({ roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), rubber: () => std({ roughness: 0.82 }), grass: () => std({ roughness: 1 }),
  nitat: () => cached('m_nitat', () => surface('nitat', rivetMaps(), { metres: 2.4, relief: 1.3, roughness: 0.5, metalness: 0.08, color: 'c *= 2.0; c *= 0.9 + big.g * 0.18; c = mix(c, c * vec3(0.62, 0.4, 0.26), smoothstep(0.7, 0.9, mid.b) * smoothstep(0.5, 0.3, t.a) * 0.4);', ...two })),
  plat: () => cached('m_plat', () => surface('fartygsplat', brushedMaps(), { metres: 0.5, relief: 0.08, roughness: 0.32, metalness: 0.75, envMapIntensity: 1.4, color: 'c *= 2.0; c *= 0.9 + mid.g * 0.2;', ...two })),
  bord: () => cached('m_bordl', () => surface('batbord', woodMaps(), { metres: 1.2, tri: false, relief: 0.3, roughness: 0.4, color: 'c *= 2.0; c *= 0.9 + mid.g * 0.16;', ...two })),
  duk: () => cached('m_dukar', () => surface('dukar', concreteMaps(), { metres: 0.8, relief: 0.2, roughness: 0.9, color: 'c *= 2.0; c *= 0.95 + big.g * 0.08;', ...two })),
  steel: () => cached('m_stal', () => std({ roughness: 0.32, metalness: 0.8, ...two })),
  lacquer: () => cached('m_lack', () => std({ roughness: 0.42, ...two })),
  pooltile: checkMaterial('poolbotten', [0.1, 0.42, 0.5], [0.16, 0.56, 0.62], 731, { tile: 0.12 }),
  poolvatten: () => cached('m_poolv', () => std({ roughness: 0.04, transparent: true, opacity: 0.42, envMapIntensity: 1.6, depthWrite: false })),
  skum: () => cached('m_skum', () => std({ roughness: 1, transparent: true, opacity: 0.55, depthWrite: false })),
  litcloth: () => cached('m_skarm', () => { const m = surface('lampskarm', weaveMaps(), { metres: 0.1, relief: 0.6, roughness: 0.95, ...two }); m.emissive = new THREE.Color(0xffc27a); m.emissiveIntensity = 0.5; return m; }),
  roadteak: SITE.planklong, roadplate: SITE.plate,
  roadmat: () => cached('m_lopare', () => surface('fartygslopare', weaveMaps(), { metres: 0.2, relief: 1.2, roughness: 0.97, offset: -4, envMapIntensity: 0.45, color: carpet })),
  roadkok: checkMaterial('byssagolv', [0.1, 0.24, 0.27], [0.66, 0.67, 0.61], 732, { tile: 0.3, wet: 0.5 }), roadtvatt: checkMaterial('tvattgolv', [0.26, 0.44, 0.52], [0.7, 0.73, 0.71], 733, { tile: 0.2, wet: 0.3 }),
};
const ROAD = { prom: ['roadteak', 0xc89c68], sol: ['roadteak', 0xd0a870], mat: ['roadmat', 0x2f5a50], byssa: ['roadkok', 0xffffff], maskin: ['roadplate', 0x9a9ea0], hytt: ['roadmat', 0x621a18], tvatt: ['roadtvatt', 0xffffff] };
const LINE = { prom: [[0.08, 0.07, 0x5a3a20]], sol: [[0.08, 0.07, 0x5a3a20]], mat: [[0.1, 0.09, 0xd0a850], [0.24, 0.025, 0xd0a850]], maskin: [[0.1, 0.1, 0xd0a020]], hytt: [[0.1, 0.08, 0xd8b058], [0.22, 0.022, 0xd8b058]] };

export function buildKryssaren({ scene, world, RAPIER, track, night }) {
  const C = roomCtx(scene, world, RAPIER, MATERIALS, night), R = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
  openPlan(C, ROOMS);
  const { walls } = buildRooms(C, track, { rooms: ROOMS, doorH: 2.35, pad: 0.3, t: 0.2, outside: ['nitat', 0xe4e0d4], portal });
  layRoad(C, track, (room, i, T) => Math.abs(T.pts[i].y) < 0.012 && { key: ROAD[room.id][0], col: ROAD[room.id][1] });
  layBorder(C, track, (room) => LINE[room.id]);
  railing(C); lifeboats(C, K.boats, K.Z + 0.5); hatch(C, track, K.luc, K.Z); pool(C, K.pool); arch(C, 1.6);
  for (const [x, z] of K.tables) longTable(C, x, z);
  if (C.B) { for (const room of ROOMS) for (const l of room.lamps) lampFor(C, l, room); ceilings(C, R); upperworks(C, night); seaView(C, night); }
  fillWalls(C, track, I.WALLS, { seed: 38, t: 0.2 });
  fillEdges(C, track, I.EDGES, { seed: 66, gap: 0.08 });
  guardEdges(C, track);
  hangWalls(C, walls, I.hangings(night), rng(41), { t: 0.2, every: 0.8 });
  if (C.B) { C.B.flush(C.scene); scene.userData.tick = water(scene, { y: -7, size: 1100, color: night ? 0x142c48 : 0x1f5a74 }); }
  return [];
}

// --- Skotten: mahogny inne, vit plåt mot däck, bredvid öppningen står dörrbladen uppslagna --------
const FRAME = { prom: ['wood', 0x7a3a1c], sol: ['wood', 0x7a3a1c], mat: ['wood', 0x5e3018], byssa: ['steel', 0xa8b0b2], maskin: ['lacquer', 0xc89a24], hytt: ['wood', 0x4a1e10], tvatt: ['lacquer', 0x2f6a78] };
function portal(F, d, w) {
  casing(F, d.w, d.h, 0.2, ['wood', 0x5a2c16], 0.05);
  for (const q of [0, 1]) {
    const turn = (w.along === 'z') !== !!q, here = turn ? w.neg : w.pos, there = turn ? w.pos : w.neg; if (!here || !there) continue;
    const Q = (k, g, c) => F.add(k, g.translate(0, 0, 0.1).rotateY(q * PI), c), [key, col] = FRAME[here.id], c = rgb(col), W = d.w / 2;
    for (const s of [-1, 1]) Q(key, box(0.16, d.h, 0.1, s * (W + 0.08), d.h / 2, 0.05, 1, 0.012), c); Q(key, box(d.w + 0.4, 0.17, 0.12, 0, d.h + 0.085, 0.06, 1, 0.012), c);
    if (here.id === 'maskin') for (let k = 0; k < 14; k++) for (const s of [-1, 1]) Q('steel', new THREE.SphereGeometry(0.018, 8, 6).translate(s * (W + 0.08), 0.12 + k * (d.h - 0.2) / 13, 0.102), rgb(0x4a4236)); // nitar i karmen
    if (here.out) for (const s of [-1, 1]) { const x = s * (W + 0.16 + 0.5); Q('wood', box(0.96, d.h - 0.04, 0.06, x, d.h / 2 + 0.02, 0.05, 1, 0.014), rgb(0x7a3a1c)); for (const [y, h] of [[0.5, 0.62], [1.12, 0.36]]) Q('wood', box(0.66, h, 0.02, x, y, 0.09, 1, 0.01), rgb(0x8f4a26)); Q('brass', new THREE.TorusGeometry(0.2, 0.034, 10, 30).translate(x, 1.74, 0.09), rgb(BRASS)); Q('lit', new THREE.CircleGeometry(0.19, 26).translate(x, 1.74, 0.086), [0.5, 0.42, 0.3]); Q('brass', box(0.7, 0.14, 0.012, x, 0.13, 0.086), rgb(BRASS)); }
    const y = d.h + 0.4; if (y + 0.2 > here.H) continue;
    Q('wood', box(1.36, 0.4, 0.04, 0, y, 0.03, 1, 0.01), rgb(0x3a1a0e)); Q('skylt', I.SKYLT.plane(there.id, 1.28, 0.34).translate(0, y, 0.053), W1);
    for (const s of [-1, 1]) I.lampRound({ add: (k, g, col2) => Q(k, g, col2) }, s * (W * 0.5 + 0.55), y, 0.02, 0.07);
  }
  return true;
}
// Vit båge över promenaddäcket med skylten till soldäcket, före lastluckan
function arch(C, x) {
  const hw = 2.12, z = K.Z; for (const s of [-1, 1]) { solid(C, 0.08, 1.4, 0.08, x, 1.4, z + s * hw, 0, 0.1); claim(C, x, z + s * hw, 0.14, 0.14); if (C.B) C.B.add('lacquer', lathe([[0, 0], [0.15, 0], [0.14, 0.05], [0.075, 0.1], [0.07, 2.6], [0, 2.6]], x, 0, z + s * hw, 18), rgb(0xece8dc)); }
  if (!C.B) return; C.B.add('lacquer', new THREE.TorusGeometry(hw, 0.07, 12, 40, PI).scale(1, 0.32, 1).rotateY(PI / 2).translate(x, 2.6, z), rgb(0xece8dc));
  for (const [r, id] of [[-1, 'sol'], [1, 'prom']]) { C.B.add('wood', box(0.03, 0.56, 1.9, x + r * 0.03, 2.62, z, 1, 0.01), rgb(0x7a3a1c)); C.B.add('skylt', I.SKYLT.plane(id, 1.8, 0.48).rotateY(r * PI / 2).translate(x + r * 0.05, 2.62, z), W1); }
}

// --- Lamporna -------------------------------------------------------------------------------
function lampFor(C, l, room) {
  const { x, y, z } = l, H = room.H, add = (k, g, c) => C.B.add(k, g, c), b = rgb(BRASS);
  if (l.kind === 'ror') { add('lacquer', box(1.3, 0.05, 0.2, x, H - 0.06, z, 1, 0.015), rgb(0xd8dcda)); for (const s of [-0.05, 0.05]) add('lit', cyl(0.018, 0.018, 1.2, 0, -0.6, 0, 10).rotateZ(PI / 2).translate(x, H - 0.11, z + s), [3.4, 3.6, 3.5]); }
  if (l.kind === 'plafond') { add('brass', cyl(0.17, 0.19, 0.04, x, H - 0.04, z, 26), b); add('lit', new THREE.SphereGeometry(0.15, 22, 12).scale(1, 0.6, 1).translate(x, H - 0.05, z), [3.4, 2.3, 1.2]); }
  if (l.kind === 'bur') { add('black', rod(x, y + 0.2, z, x, H, z, 0.008), rgb(0x141414)); add('lit', new THREE.SphereGeometry(0.085, 14, 10).scale(1, 1.25, 1).translate(x, y, z), l.col[1] < 1.1 ? [6, 1.8, 0.5] : [6, 4, 1.8]); add('steel', cyl(0.09, 0.09, 0.08, x, y + 0.11, z, 16), rgb(0x3a3e40)); for (let k = 0; k < 6; k++) { const a = k * PI / 3; add('steel', new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(x + Math.cos(a) * 0.09, y + 0.12, z + Math.sin(a) * 0.09), new THREE.Vector3(x + Math.cos(a) * 0.2, y - 0.05, z + Math.sin(a) * 0.2), new THREE.Vector3(x, y - 0.16, z)), 8, 0.006, 5), rgb(0x3a3e40)); } }
  if (l.kind === 'krona') { // kristallkrona med två ringar av ljus
    add('brass', rod(x, y + 0.5, z, x, H, z, 0.014), b); add('brass', lathe([[0, 0], [0.05, 0.02], [0.03, 0.1], [0.08, 0.2], [0.03, 0.34], [0.02, 0.56], [0, 0.56]], x, y, z, 18), b);
    for (const [R, h, n] of [[0.52, 0.1, 12], [0.3, 0.38, 8]]) { add('brass', new THREE.TorusGeometry(R, 0.012, 7, 48).rotateX(PI / 2).translate(x, y + h, z), b); for (let k = 0; k < n; k++) { const a = k / n * PI * 2, c = x + Math.cos(a) * R, d = z + Math.sin(a) * R; if (k % 2) add('brass', rod(x, y + h + 0.08, z, c, y + h, d, 0.006, 5), b); add('ceramic', cyl(0.012, 0.012, 0.08, c, y + h, d, 9), rgb(0xf4ecd8)); add('lit', new THREE.SphereGeometry(0.02, 8, 7).scale(1, 1.6, 1).translate(c, y + h + 0.105, d), [6, 4.2, 2]); for (const q of [0.05, 0.1]) add('glas', new THREE.OctahedronGeometry(0.022).scale(0.7, 1.4, 0.7).translate(c, y + h - q, d), [1.4, 1.2, 0.9]); } }
  }
}
MATERIALS.glas = () => cached('m_kristall', () => std({ roughness: 0.06, metalness: 0.1, envMapIntensity: 2, emissive: 0x4a3a20 }));

// --- Taken --------------------------------------------------------------------------------------
function ceilings(C, R) {
  const add = (k, g, c) => C.B.add(k, g, c), r = rng(23);
  // Matsalen: vita kassetter med mässingslist
  for (let x = 11; x < 23.5; x += 2.1) add('lacquer', box(0.16, 0.14, 18, x, R.mat.H - 0.07, -8), rgb(0xe8dcc0)); for (let z = -16; z < 1; z += 2.1) add('lacquer', box(13.5, 0.12, 0.14, 16.75, R.mat.H - 0.06, z), rgb(0xe8dcc0));
  // Maskinrummet: balkar och rör under taket
  for (let x = -22.6; x < -4.6; x += 1.9) { add('nitat', box(0.05, 0.34, 10.4, x, R.maskin.H - 0.17, -11.8), rgb(0x4a5450)); add('nitat', box(0.24, 0.04, 10.4, x, R.maskin.H - 0.34, -11.8), rgb(0x4a5450)); }
  for (const [z, R2, c, y] of [[-15.2, 0.16, 0xb0683a, 3.3], [-14.75, 0.09, 0xb8bcbc, 3.36], [-11.2, 0.2, 0x8a3020, 3.24], [-8.4, 0.12, 0xb0683a, 3.32], [-8.05, 0.07, 0xc09040, 3.36]]) for (let k = 0; k < 8; k++) { const L = 18.8 / 8, x = -23.4 + (k + 0.5) * L; add('plat', cyl(R2, R2, L, 0, -L / 2, 0, 20).rotateZ(PI / 2).translate(x, y, z), rgb(c)); add('steel', cyl(R2 * 1.35, R2 * 1.35, 0.06, 0, 0, 0, 20).rotateZ(PI / 2).translate(x - L / 2 + 0.2, y, z), rgb(0x4a4e50)); }
  // Byssan: en stång med kopparkastruller tvärs över vägen
  for (const x of [5.4, 2.0, -1.8]) { const z0 = -15.8, z1 = -7.6; add('steel', rod(x, 2.5, z0, x, 2.5, z1, 0.018, 9), rgb(0xb4babc)); for (const z of [z0 + 0.4, z1 - 0.4]) add('steel', rod(x, 2.5, z, x, R.byssa.H, z, 0.012), rgb(0xb4babc)); for (let z = z0 + 0.5, k = 0; z < z1 - 0.3; z += 0.46, k++) { const q = 0.12 + (k % 3) * 0.03, y = 2.14 - q; add('steel', rod(x, 2.52, z, x, 2.4, z, 0.006, 5), rgb(0x8a8e90)); add('steel', box(0.02, 0.26, 0.008, x, 2.3, z), rgb(0x6a6e70)); add('plat', cyl(q, q, 0.09 + (k % 2) * 0.06, 0, -0.06, 0, 24).rotateX(PI / 2).translate(x, y + 0.04, z), rgb([0xb8683a, 0xc87848, 0xb0b6b8][k % 3])); } }
  // Hyttkorridoren: vita spant
  for (let z = -6; z < 8.6; z += 1.7) add('lacquer', box(13.4, 0.12, 0.12, -16.75, R.hytt.H - 0.06, z), rgb(0xe0d4b8));
  // Tvättstugan: linor med lakan högt över golvet
  for (const [ax, az, bx, bz] of [[8.8, -6.2, 4.6, 8.2], [4.2, -6.2, 0.4, 8.2], [-0.6, -6.2, -4.2, 8.2], [-5.4, -6.2, -8.6, 8.2]]) {
    const L = Math.hypot(bx - ax, bz - az), rot = -Math.atan2(bz - az, bx - ax), P = (u) => [ax + (bx - ax) * u, az + (bz - az) * u]; add('fabric', rod(ax, 2.95, az, bx, 2.95, bz, 0.01, 5), rgb(0xd8ccb0));
    for (let u = 0.7; u < L - 1.4;) { const w = 0.5 + r() * 0.9, h = 0.55 + r() * 0.65, [x, z] = P((u + w / 2) / L), g = new THREE.PlaneGeometry(w, h, 12, 5), p = g.attributes.position, a = r() * 6; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 9 + a) * 0.045 * (h / 2 - p.getY(i)) / h); g.computeVertexNormals(); add('duk', g.rotateY(rot).translate(x, 2.95 - h / 2, z), shade([0xf2eee2, 0xf2eee2, 0x8ab8c8, 0xe0a090, 0xe8d090][Math.floor(r() * 5)], 0.95 + r() * 0.08)); for (const s of [-0.4, 0.4]) { const [cx, cz] = P((u + w / 2 + s * w) / L); add('wood', box(0.02, 0.07, 0.025, cx, 2.96, cz), rgb(0xc8a060)); } u += w + 0.12 + r() * 0.3; }
  }
}
