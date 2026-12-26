import * as THREE from 'three';
import { rng, artCache, canvas, toTex } from './artKit.js';
import { MATERIALS as HOME, parquetMaterial } from './kitchenSurface.js';
import { std, surface, plasterMaps, weaveMaps, brushedMaps } from './surfaceKit.js';
import { SITE, concreteMaps, checkMaterial } from './siteSurface.js';
import { roomCtx, box, cyl, rod, lathe, rgb, frame } from './roomKit.js';
import { openPlan, buildRooms, hangWalls, casing } from './roomPlan.js';
import { layRoad, layBorder, dressRaised, fillWalls, fillEdges, guardEdges, claim } from './roadside.js';
import { PI, shade } from './propKit.js';
import { ROOMS, KEYS as K } from './museet.js';
import { BONE, bone, curve, skull, planet, longneck, lander, whale } from './museetShow.js';
import * as I from './museetItems.js';

// ---------------------------------------------------------------------------
// Bygger Museet: salarna ur ritningen i museet.js, portarna mellan dem, ljuset
// och det som hänger i taken. De stora numren finns i museetShow.js och
// föremålen i museetItems.js.
// ---------------------------------------------------------------------------

const cached = artCache(), two = { side: THREE.DoubleSide }, W1 = [1, 1, 1];
// Stjärnhimlen på rymdsalens väggar och tak, 4 m per upprepning
function starMaterial() {
  const S = 1024, [c, x] = canvas(S), r = rng(61); x.fillStyle = '#04050f'; x.fillRect(0, 0, S, S);
  for (let k = 0; k < 26; k++) { const a = r() * S, b = r() * S, R = 90 + r() * 190, col = ['60,40,130', '30,60,140', '110,40,110', '20,80,120'][k % 4]; for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { const g = x.createRadialGradient(a + dx, b + dy, 0, a + dx, b + dy, R); g.addColorStop(0, `rgba(${col},0.24)`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(a + dx - R, b + dy - R, R * 2, R * 2); } }
  for (let k = 0; k < 900; k++) { const q = r(), R = q > 0.985 ? 3.4 : q > 0.9 ? 2 : 1.1; x.fillStyle = `rgba(${r() < 0.3 ? '190,210,255' : r() < 0.2 ? '255,220,180' : '255,255,255'},${0.45 + r() * 0.55})`; x.beginPath(); x.arc(4 + r() * (S - 8), 4 + r() * (S - 8), R, 0, 7); x.fill(); }
  const t = toTex(c); t.repeat.set(0.25, 0.25); t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ color: 0x20222c, roughness: 0.9, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.9 });
}
const carpet = 'c *= 2.0; c *= 0.8 + mid.g * 0.34; c *= 0.9 + big.g * 0.2;';
const MATERIALS = {
  ...HOME, ...SITE, skylt: I.SKYLT.material, parquet: () => parquetMaterial(true), floor: () => std({ roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), stars: () => cached('m_stjarnor', starMaterial),
  marble: () => cached('m_marmor', () => surface('marmor', plasterMaps(), { metres: 1.4, relief: 0.08, roughness: 0.3, rough: '0.2 + gN.a * 0.25', color: 'c *= 2.0; { float v = abs(big.r + (mid.g - 0.5) * 0.5 - 0.5); c *= 0.86 + mid.b * 0.22; c = mix(c * 1.5, c, smoothstep(0.0, 0.035, v)); }' })),
  sten: () => cached('m_sten', () => surface('huggensten', concreteMaps(), { metres: 0.9, relief: 0.8, roughness: 0.9, color: 'c *= 2.0; c *= 0.8 + mid.g * 0.4; c *= 0.88 + big.g * 0.24;' })),
  block: () => cached('m_stenblock', () => surface('stenblock', concreteMaps(), { metres: 1.3, relief: 0.8, roughness: 0.92, color: 'c *= 2.0; c *= 0.8 + mid.g * 0.36; { float row = floor(at.y / 0.52), u = at.x / 1.04 + mod(row, 2.0) * 0.5; vec2 e = vec2((0.5 - abs(fract(u) - 0.5)) * 1.04, (0.5 - abs(fract(at.y / 0.52) - 0.5)) * 0.52); float k = fract(sin(dot(vec2(floor(u), row), vec2(12.9, 78.2))) * 43758.5); c *= 0.84 + k * 0.3; c *= 0.42 + 0.58 * smoothstep(0.004, 0.022, min(e.x, e.y)); }' })),
  ben: () => cached('m_ben', () => surface('ben', plasterMaps(), { metres: 0.4, relief: 0.4, roughness: 0.62, color: 'c *= 2.0; c = mix(c, c * vec3(0.62, 0.5, 0.36), smoothstep(0.45, 0.85, mid.b * 0.7 + t.a * 0.3) * 0.65);', ...two })),
  kristall: () => cached('m_kristall', () => std({ roughness: 0.08, metalness: 0.1, envMapIntensity: 2 })), planet: () => std({ roughness: 0.75 }), ringar: () => std({ roughness: 0.7, transparent: true, opacity: 0.8, ...two }),
  folie: () => cached('m_folie', () => surface('folie', plasterMaps(), { metres: 0.32, relief: 2.6, roughness: 0.24, metalness: 0.85, envMapIntensity: 1.8, color: 'c *= 2.0; c *= 0.7 + mid.g * 0.7;' })),
  val: () => cached('m_val', () => surface('valskinn', plasterMaps(), { metres: 1.1, relief: 0.3, roughness: 0.42, color: 'c *= 2.0; c *= 0.78 + mid.g * 0.42;', ...two })), forgyllt: () => cached('m_forgyllt', () => surface('forgyllt', brushedMaps(), { metres: 0.3, relief: 0.2, roughness: 0.42, metalness: 0.45, envMapIntensity: 1.4, color: 'c *= 2.0; c *= 0.84 + mid.g * 0.3;' })),
  korall: () => std({ roughness: 0.8 }), steel: () => cached('m_steel2', () => std({ roughness: 0.34, metalness: 0.8, ...two })), rost: () => std({ roughness: 0.85, metalness: 0.2 }), rubber: () => std({ roughness: 0.82 }), black: () => std({ roughness: 0.3 }),
  svart: () => cached('m_svart', () => surface('svartgolv', plasterMaps(), { metres: 1.6, relief: 0.05, roughness: 0.2, rough: '0.12 + gN.a * 0.2', envMapIntensity: 1.6, color: 'c *= 2.0;' })),
  roadcarpet: () => cached('m_vagmatta', () => surface('vagmatta', weaveMaps(), { metres: 0.2, relief: 1.2, roughness: 0.97, offset: -4, envMapIntensity: 0.45, color: carpet })),
  roadsten: () => cached('m_vagsten', () => surface('vagsten', concreteMaps(), { metres: 1.2, relief: 0.8, roughness: 0.88, offset: -3, color: 'c *= 2.0; c *= 0.78 + mid.g * 0.42; { vec2 q = at / 0.825, e = 0.5 - abs(fract(q) - 0.5); float k = fract(sin(dot(floor(q), vec2(12.9, 78.2))) * 43758.5); c *= 0.8 + k * 0.36; c *= 0.4 + 0.6 * smoothstep(0.006, 0.028, min(e.x, e.y)); }' })),
  roadmane: () => cached('m_vagmane', () => surface('vagmane', concreteMaps(), { metres: 1.5, relief: 1.7, roughness: 0.95, offset: -3, color: 'c *= 1.0 + t.a * 1.5; c *= 0.7 + mid.g * 0.55;' })),
  roadhav: checkMaterial('museihav', [0.1, 0.34, 0.4], [0.62, 0.76, 0.74], 611, { wet: 0.7 }), roadgang: checkMaterial('museigang', [0.2, 0.34, 0.29], [0.66, 0.64, 0.54], 612), roadplank: SITE.plank,
};
const ROAD = { dino: ['roadcarpet', 0x7a1719], grav: ['roadsten', 0xa88c60], riddar: ['roadcarpet', 0x223a6a], rymd: ['roadmane', 0x86868a], hav: ['roadhav', 0xffffff], verk: ['roadplank', 0xb8946a], gang: ['roadgang', 0xffffff] };
const GOLD = 0xc89a40, LINE = { dino: [[0.1, 0.07, GOLD], [0.2, 0.02, GOLD]], riddar: [[0.1, 0.07, GOLD], [0.2, 0.02, GOLD]], grav: [[0.09, 0.1, 0x8a2c1a], [0.19, 0.05, 0x1f5a78]], rymd: [[0.08, 0.05, 0x50d0ff, 'lit']], verk: [[0.12, 0.07, 0xd8a820]] };

export function buildMuseet({ scene, world, RAPIER, track, night }) {
  const C = roomCtx(scene, world, RAPIER, MATERIALS, night);
  openPlan(C, ROOMS);
  const { walls } = buildRooms(C, track, { rooms: ROOMS, doorH: 2.7, pad: 0.3, t: 0.3, outside: null, portal });
  layRoad(C, track, (room, i, T) => Math.abs(T.pts[i].y) < 0.012 && { key: ROAD[room.id][0], col: ROAD[room.id][1] });
  layBorder(C, track, (room) => LINE[room.id]);
  longneck(C, track, K.dino); lander(C, track, K.lander, I.SKYLT.plane); whale(C, K.whale);
  for (const [x, z] of K.gates) gate(C, track, x, z);
  dressRaised(C, track, { top: ['plate', 0xa0a4ac], side: ['steel', 0x5a5e68], thick: 0.09 });
  if (C.B) { for (const room of ROOMS) for (const l of room.lamps) lampFor(C, l, room); crater(C, track); ceilings(C, track); moonlight(C); }
  fillWalls(C, track, I.WALLS, { seed: 23, t: 0.3 });
  fillEdges(C, track, I.EDGES, { seed: 41, gap: 0.1 });
  guardEdges(C, track);
  hangWalls(C, walls, I.HANGINGS, rng(31), { t: 0.3, every: 0.8 });
  C.B?.flush(C.scene);
  return [];
}

// --- Portarna: varje sal har sin egen ram på sin sida av väggen ------------------------
const FRAME = { dino: ['marble', 0x8a7a66, 0.24], grav: ['sten', 0xd0a050, 0.34], riddar: ['sten', 0x7a7672, 0.3], rymd: ['lacquer', 0x20243c, 0.18], hav: ['marble', 0x2a6a78, 0.2], verk: ['wood', 0x5a4228, 0.14], gang: ['lacquer', 0xd8d4c4, 0.12] };
function portal(F, d, w) {
  casing(F, d.w, d.h, 0.3, ['marble', 0x6a5c4c], 0.05);
  for (const q of [0, 1]) {
    const turn = (w.along === 'z') !== !!q, here = turn ? w.neg : w.pos, there = turn ? w.pos : w.neg; if (!here) continue;
    const Q = (k, g, c) => F.add(k, g.translate(0, 0, 0.15).rotateY(q * PI), c), [key, col, wide] = FRAME[here.id], c = rgb(col), W = d.w / 2;
    for (const s of [-1, 1]) Q(key, box(wide, d.h, 0.12, s * (W + wide / 2), d.h / 2, 0.06, 1, 0.012), c);
    if (here.id === 'riddar') { // spetsbåge med slutsten
      for (let k = 0; k < 11; k++) { const u = (k - 5) / 5.5; Q(key, box(d.w / 10, 0.34, 0.14, u * (W + 0.1), d.h + 0.2 + (1 - Math.abs(u)) * 0.12, 0.07, 1, 0.012), shade(col, 0.88 + (k % 3) * 0.1)); }
    } else Q(key, box(d.w + wide * 2, wide, 0.12, 0, d.h + wide / 2, 0.06, 1, 0.012), c);
    if (here.id === 'dino' || here.id === 'grav') Q(key, box(d.w + wide * 2 + 0.24, 0.12, 0.22, 0, d.h + wide + 0.06, 0.11, 1, 0.02), shade(col, 1.12));
    if (here.id === 'rymd') for (const s of [-1, 1]) Q('lit', box(0.025, d.h, 0.02, s * (W + 0.03), d.h / 2, 0.13), [0.4, 1.9, 2.8]);
    if (here.id === 'grav') for (const s of [-1, 0, 1]) Q('skylt', I.SKYLT.plane('band', 1.0, 0.26).translate(s * 1.02, d.h + 0.17, 0.123), W1);
    if (!there) continue; const y = d.h + wide + (here.id === 'grav' || here.id === 'dino' ? 0.5 : here.id === 'riddar' ? 0.42 : 0.3); if (y + 0.28 > here.H) { continue; }
    Q('lacquer', box(1.72, 0.5, 0.04, 0, y, 0.02, 1, 0.01), rgb(0x2a2018)); Q('skylt', I.SKYLT.plane(there.id, 1.64, 0.44).translate(0, y, 0.043), W1); Q('lit', box(1.3, 0.014, 0.03, 0, y + 0.28, 0.09), [3, 2.4, 1.5]);
  }
  return true;
}

// Närmaste punkt på vägen med riktning
const spot = (track, x, z) => { let b = 0, m = 1e9; track.pts.forEach((p, i) => { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) { m = d; b = i; } }); const p = track.pts[b], t = track.tangents[b]; return { x: p.x, z: p.z, rot: Math.atan2(t.x, t.z), i: b }; };
// Gravkammarens stenportar: två pelare och en målad överliggare tvärs över vägen
function gate(C, track, x, z) {
  const p = spot(track, x, z), F = frame(C, p.x, p.z, p.rot), R = track.roadHalf + 0.36, H = 2.5;
  for (const s of [-1, 1]) { F.solid(0.27, H / 2, 0.32, s * R, H / 2, 0, 0, 0.1); const [a, b] = F.at(s * R, 0); claim(C, a, b, 0.3, 0.34, p.rot); if (!C.B) continue; F.add('sten', box(0.52, H, 0.62, s * R, H / 2, 0, 1, 0.03), rgb(0xc89a54)); F.add('sten', box(0.6, 0.2, 0.7, s * R, 0.1, 0, 1, 0.02), rgb(0x9a7438)); for (const q of [0, PI]) F.add('skylt', I.SKYLT.plane(s > 0 ? 'hiero1' : 'hiero3', 1.5, 0.44).rotateZ(PI / 2).translate(0, 1.35, 0.314).rotateY(q).translate(s * R, 0, 0), W1); }
  if (!C.B) return; const L = R * 2 + 0.9; F.add('sten', box(L, 0.55, 0.72, 0, H + 0.27, 0, 1, 0.03), rgb(0xd2a660)); F.add('sten', box(L + 0.16, 0.14, 0.9, 0, H + 0.62, 0, 1, 0.03), rgb(0x9a7438));
  for (const q of [0, PI]) { for (let k = -2; k <= 2; k++) F.add('skylt', I.SKYLT.plane(k ? 'band' : 'hiero2', 0.88, 0.4).translate(k * 0.89, H + 0.28, 0.364).rotateY(q), W1); F.add('brass', new THREE.SphereGeometry(0.17, 20, 12).scale(1, 1, 0.4).translate(0, H + 0.28, 0.39).rotateY(q), rgb(0xe0a840)); for (const s of [-1, 1]) for (let k = 0; k < 6; k++) F.add('forgyllt', box(0.62 - k * 0.07, 0.035, 0.03, s * (0.48 - k * 0.03), H + 0.42 - k * 0.045, 0.385, 1, 0.008).rotateY(q), rgb(k % 2 ? 0x1f5a88 : GOLD)); }
}

// Kratern i glappet efter månlandarens ramp
function crater(C, track) {
  const { lip, land, z } = K.lander, x = (lip + land) / 2, R = track.roadHalf, dust = rgb(0x5a5a64);
  C.B.add('roadmane', new THREE.PlaneGeometry(lip - land + 1.4, R * 2).rotateX(-PI / 2).translate(x, 0.007, z), dust);
  for (const [a, b, q] of [[0, 0.1, 0.72], [-0.3, 1.15, 0.34], [0.3, -1.1, 0.4]]) { C.B.add('black', new THREE.CircleGeometry(q * 0.82, 26).rotateX(-PI / 2).translate(x + a, 0.013, z + b), rgb(0x1c1c22)); C.B.add('sten', new THREE.TorusGeometry(q, q * 0.13, 7, 28).rotateX(-PI / 2).scale(1, 0.45, 1).translate(x + a, 0.012, z + b), rgb(0x9a9aa4)); }
  for (let k = 0; k < 9; k++) for (const s of [-1, 1]) { const u = 0.3 + k * 0.33; C.B.add('lit', box(0.09, 0.012, 0.09, K.lander.up - u, 0.034 + u / (K.lander.up - lip) * K.lander.h, z + s * (R - 0.1)), [3.2, 1.6, 0.3]); } // lampor längs rampens kanter
}

// --- Lamporna ----------------------------------------------------------------------------
function lampFor(C, l, room) {
  const B = C.B, { x, y, z } = l, brass = rgb(0xb08a40), dark = rgb(0x1e1e20), toWall = z > (room.z0 + room.z1) / 2 ? room.z1 - 0.15 : room.z0 + 0.15;
  if (l.kind === 'sconce') { const d = Math.sign(toWall - z); B.add('brass', new THREE.CylinderGeometry(0.11, 0.11, 0.03, 22).rotateX(PI / 2).translate(x, y - 0.12, toWall - d * 0.015), brass); B.add('brass', rod(x, y - 0.12, toWall, x, y - 0.14, z, 0.014), brass); B.add('brass', cyl(0.05, 0.03, 0.05, x, y - 0.16, z, 14), brass); B.add('lit', new THREE.SphereGeometry(0.1, 18, 12).translate(x, y, z), [3.4, 2.5, 1.5]); }
  if (l.kind === 'spot') { B.add('black', cyl(0.07, 0.09, 0.05, x, 0, z, 16), dark); B.add('black', new THREE.CylinderGeometry(0.06, 0.05, 0.14, 16).rotateX(z > K.Z ? -0.6 : 0.6).translate(x, 0.13, z), dark); B.add('lit', new THREE.SphereGeometry(0.045, 12, 8).translate(x, 0.2, z + (z > K.Z ? -0.04 : 0.04)), [6, 5, 3.4]); }
  if (l.kind === 'fire') { const f = 1.02; B.add('steel', rod(x, 0, z, x, f, z, 0.03, 8), dark); for (let k = 0; k < 3; k++) B.add('steel', rod(x, 0.35, z, x + Math.cos(k * 2.09) * 0.24, 0, z + Math.sin(k * 2.09) * 0.24, 0.018), dark); B.add('brass', lathe([[0, 0], [0.09, 0.01], [0.21, 0.13], [0.24, 0.2], [0.22, 0.2], [0, 0.1]], x, f, z, 24), rgb(0x9a6a2c)); flame(B, x, f + 0.12, z, 0.42); claim(C, x, z, 0.24, 0.24); }
  if (l.kind === 'torch') { const near = [[room.x0 - x, 1, 0], [room.x1 - x, 1, 0], [room.z0 - z, 0, 1], [room.z1 - z, 0, 1]].sort((a, b) => Math.abs(a[0]) - Math.abs(b[0]))[0], d = near[0] - Math.sign(near[0]) * 0.15; B.add('steel', rod(x + near[1] * d, y - 0.45, z + near[2] * d, x, y - 0.2, z, 0.022), dark); B.add('steel', new THREE.TorusGeometry(0.065, 0.013, 6, 18).rotateX(PI / 2).translate(x, y - 0.18, z), dark); B.add('wood', rod(x, y - 0.55, z, x, y - 0.08, z, 0.032, 9), rgb(0x5a3a20)); flame(B, x, y - 0.1, z, 0.34); }
  if (l.kind === 'bell') { B.add('black', rod(x, y + 0.2, z, x, room.H, z, 0.006), dark); B.add('lacquer', new THREE.ConeGeometry(0.22, 0.18, 28, 1, true).translate(x, y + 0.13, z), rgb(0x2a4a3a)); B.add('lit', new THREE.SphereGeometry(0.06, 12, 9).translate(x, y + 0.06, z), [6, 4.4, 2.2]); }
  if (l.kind === 'tube') { B.add('lacquer', box(1.5, 0.05, 0.2, x, y + 0.1, z), rgb(0xd0d2ce)); for (const q of [-0.05, 0.05]) B.add('lit', cyl(0.018, 0.018, 1.4, 0, -0.7, 0, 8).rotateZ(PI / 2).translate(x, y + 0.05, z + q), [3.6, 4.2, 3.9]); }
}
function flame(B, x, y, z, h) { for (const [a, b, s, c] of [[0, 0, 1, [5, 2.0, 0.35]], [0.05, 0.03, 0.7, [6, 3.2, 0.7]], [-0.05, 0.02, 0.62, [5.4, 2.4, 0.45]], [0.01, -0.05, 0.5, [7, 4.6, 1.5]]]) B.add('lit', lathe([[0, 0], [0.05, 0.03], [0.062, 0.1], [0.036, 0.22], [0.012, 0.34], [0, 0.4]].map(([p, q]) => [p * s * h * 3.2, q * s * h * 2.4]), x + a * h, y, z + b * h, 12), c); }

// --- Det som hänger i taken --------------------------------------------------------------
function ceilings(C, track) {
  const B = C.B, add = (k, g, c) => B.add(k, g, c), wire = (x, y, z, H) => add('black', rod(x, y, z, x, H, z, 0.006, 4), rgb(0x18181c));
  // Bjälkar i riddarsalen och verkstaden, kassetter i entrén, blått valv med stjärnor i gravkammaren
  const R = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
  for (let k = 0; k < 5; k++) add('wood', box(R.riddar.x1 - R.riddar.x0, 0.3, 0.26, 19, R.riddar.H - 0.15, -16 + k * 1.75, 1, 0.02), rgb(0x4a3422));
  for (let k = 0; k < 6; k++) add('wood', box(0.2, 0.24, R.verk.z1 - R.verk.z0, -21.9 + k * 2.2, R.verk.H - 0.12, 0.5, 1, 0.015), rgb(0x6a4e30));
  for (let k = 0; k < 12; k++) add('marble', box(0.4, 0.34, 11, -21 + k * 4, 6.43, 11.5, 1, 0.02), rgb(0x9a8e7c));
  for (let k = 0; k < 2; k++) add('marble', box(47, 0.26, 0.34, 0.5, 6.47, 9.7 + k * 3.7, 1, 0.02), rgb(0x9a8e7c));
  const r = rng(12); for (let k = 0; k < 130; k++) add('lit', new THREE.CircleGeometry(0.03 + r() * 0.025, 5).rotateX(PI / 2).translate(10.8 + r() * 12.9, 4.79, -7.7 + r() * 13.4), [1.5, 1.1, 0.4]);
  // Planeterna i rymdsalen
  for (const [kind, x, y, z, q] of [['ring', 10.4, 3.9, -14.4, 0.62], ['mars', 7.9, 4.2, -9.9, 0.4], ['jord', -1.4, 3.7, -10.6, 0.55], ['band', -4.8, 4.0, -15, 0.7], ['is', 0.6, 4.3, -15.2, 0.36], ['mane', 12.4, 4.4, -10.8, 0.28], ['mars', -7.4, 4.3, -11, 0.3]]) { planet(add, kind, x, y, z, q); wire(x, y + q, z, 5.4); }
  // Flygödlan i entrén
  const F = (g) => g.rotateZ(0.12).rotateY(2.5).translate(13, 4.7, 11.6), P = (k, g, c) => add(k, F(g), c); curve(P, [[-0.7, 0, 0], [0, 0.08, 0], [0.5, 0.2, 0]], 0.045, 14); skull((k, g, c) => P(k, g.translate(0.5, 0.18, 0), c), 0.7, { fang: 0.03, tall: 0.24, open: 0.16, teeth: 6 }); bone(P, [0.6, 0.35, 0], [0.05, 0.6, 0], 0.03, 0.012);
  for (const s of [-1, 1]) { bone(P, [0.15, 0.06, s * 0.1], [0.35, 0.32, s * 0.75], 0.03); bone(P, [0.35, 0.32, s * 0.75], [0.6, 0.2, s * 1.35], 0.025); bone(P, [0.6, 0.2, s * 1.35], [-0.1, 0.0, s * 2.5], 0.02, 0.01); for (let k = 0; k < 6; k++) curve(P, [[0.1 - k * 0.08, 0.05, 0], [0.1 - k * 0.08, -0.06, s * 0.12], [0.1 - k * 0.08, -0.18, s * 0.06]], 0.01, 5); bone(P, [-0.55, 0, s * 0.05], [-1.05, -0.12, s * 0.2], 0.018); for (const [a, b, d] of [[0.35, 0.32, 0.75], [0.6, 0.2, 1.35]]) for (let q = 0; q < 3; q++) P('ben', new THREE.ConeGeometry(0.012, 0.09, 5).translate(a + 0.06, b - 0.05, s * (d + q * 0.03)), rgb(BONE)); }
  for (const x of [12.7, 13.3]) wire(x, 4.8, 11.6, 6.6);
  // Fiskstim och en rocka över vägen i havssalen
  for (let k = 0; k < 34; k++) { const a = r() * 6.28, d = 0.4 + r() * 1.5, x = -21 + Math.cos(a) * d * 0.5, z = -9.2 + Math.sin(a) * d, y = 3.0 + r() * 1.2; I.fish(add, x, y, z, 0.28, [0xc8d4dc, 0x9ab4c4, 0xe0e6ea][k % 3], 1, 0x4a6a80); }
  const sh = new THREE.Shape(); sh.moveTo(0.75, 0); sh.quadraticCurveTo(0.4, 0.5, -0.05, 1.15); sh.quadraticCurveTo(-0.15, 0.45, -0.55, 0.12); sh.lineTo(-0.55, -0.12); sh.quadraticCurveTo(-0.15, -0.45, -0.05, -1.15); sh.quadraticCurveTo(0.4, -0.5, 0.75, 0);
  const ray = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 3, curveSegments: 14 }).rotateX(-PI / 2), p = ray.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + 0.28 * Math.abs(p.getZ(i)) ** 1.4); ray.computeVertexNormals(); add('val', ray.rotateY(0.6).translate(-19.4, 3.3, -7.4), rgb(0x3a5a6a)); curve((k, g, c) => add(k, g.rotateY(0.6).translate(-19.4, 3.35, -7.4), c), [[-0.55, 0, 0], [-1.1, 0.05, 0.08], [-1.7, -0.02, -0.05]], 0.018, 10, 0x2a4452, 'val');
  // Travers med en packlår i verkstaden
  add('steel', box(0.16, 0.22, 10.6, -18, 3.42, 0.5, 1, 0.01), rgb(0xc89a28)); for (const s of [-1, 1]) add('black', rod(-18 + s * 0.4, 2.62, 2.5, -18, 3.3, 2.5, 0.012), rgb(0x2a2420)); add('wood', box(1.0, 0.5, 0.7, -18, 2.37, 2.5, 1, 0.01), rgb(0xb8935c)); for (const a of [-0.45, 0, 0.45]) add('wood', box(0.08, 0.54, 0.74, -18 + a, 2.37, 2.5, 1, 0.008), rgb(0x9a7440));
}

// Höga fönster med månljus längs entréns yttervägg
function moonlight(C) {
  for (const x of [-15.4, -8.6, 5.6, 13.2, 20.4]) { const F = frame(C, x, 16.85, PI), sh = new THREE.Shape(); sh.moveTo(-0.7, 0); sh.lineTo(0.7, 0); sh.lineTo(0.7, 1.4); sh.absarc(0, 1.4, 0.7, 0, PI); F.add('lit', new THREE.ShapeGeometry(sh, 16).translate(0, 3.9, 0.01), [0.1, 0.17, 0.42]); F.add('marble', new THREE.TorusGeometry(0.75, 0.07, 8, 26, PI).translate(0, 5.3, 0.05), rgb(0xa8987e)); for (const s of [-1, 1]) F.add('marble', box(0.14, 1.45, 0.13, s * 0.75, 4.6, 0.05, 1, 0.012), rgb(0xa8987e)); F.add('marble', box(1.9, 0.12, 0.26, 0, 3.86, 0.1, 1, 0.02), rgb(0xa8987e)); for (const q of [-0.23, 0.23]) F.box('lacquer', 0.035, 1.95, 0.03, q, 4.9, 0.03, rgb(0x2a2a30)); for (const y of [4.5, 5.3]) F.box('lacquer', 1.4, 0.035, 0.03, 0, y, 0.03, rgb(0x2a2a30)); }
}
