import * as THREE from 'three';
import { rng, artCache } from './artKit.js';
import { box, cyl, rgb, frame, solid } from './roomKit.js';
import { roomAt, crossings } from './roomPlan.js';
import { claim } from './roadside.js';
import { growBeds, growLawn, growSprigs } from './gardenGrowth.js';
import './gardenVeg.js';
import { turfMaterial, flatLane } from './gardenGround.js';
import { addHedges, addPlants } from './gardenArt.js';
import { growTrees } from './hoodGrowth.js';
import { patches, plantMaterial, plantTick, tuftGeo } from './plants.js';

// ---------------------------------------------------------------------------
// Rum utomhus: häckar och plank som väggar, portaler mellan dem, och allt som
// växer. Sakerna längs vägen skriver upp sina växter i G, och grow() ritar
// alla på en gång som instanser. Gemensamt för Trädgården och Kvarteret.
// ---------------------------------------------------------------------------

const cached = artCache(), PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
export const G = { plants: [], hedges: [], topiary: [], trees: [], vines: [], tufts: [], sprigs: [] };
export const sow = () => { for (const l of Object.values(G)) l.length = 0; };
export const pathsOf = (track) => [track, ...(track.shortcuts || []).map((s) => s.path)];

// En växt i en saks egen ram
export function plant(F, kind, lx, y, lz, s = 1) { if (!F.C.B) return; const [x, z] = F.at(lx, lz); G.plants.push({ kind, x, y, z, s }); }
export function topiary(F, kind, lx, y, lz, s = 1) { if (!F.C.B) return; const [x, z] = F.at(lx, lz); G.topiary.push({ kind, x, y, z, s }); }
// Klätterväxt i en skiva: w bred, h hög, mitt i (lx, y)
export function vine(F, r, w, h, lx, y, lz, n, roses = 0) {
  if (!F.C.B) return; const c = Math.cos(F.rot), s = Math.sin(F.rot);
  for (let k = 0; k < n; k++) { const [x, z] = F.at(lx + (r() - 0.5) * w, lz + (r() - 0.5) * 0.12), q = (r() - 0.5) * 1.2; G.vines.push({ p: V(x, y + (r() - 0.5) * h, z), n: V(s + c * q, 0.3 + r() * 0.5, c - s * q).normalize(), s: 0.95 }); }
  for (let k = 0; k < roses; k++) plant(F, 'klasros', lx + (r() - 0.5) * w, y + (r() - 0.5) * h, lz + 0.07, 1.1 + r() * 0.5);
}

// Avståndet från en punkt till närmaste vägkant (vägen och alla genvägar)
export function edgeDist(track, x, z) {
  let best = 99;
  for (const T of pathsOf(track)) for (let i = 0; i < T.N; i++) {
    const p = T.pts[i], d2 = (p.x - x) ** 2 + (p.z - z) ** 2; if (d2 > (best + T.roadHalf + 0.7) ** 2) continue;
    const q = T.pts[(i + 1) % T.N], ex = q.x - p.x, ez = q.z - p.z, L = ex * ex + ez * ez; if (L > 4 || !L) { best = Math.min(best, Math.sqrt(d2) - T.roadHalf); continue; }
    const u = Math.max(0, Math.min(1, ((x - p.x) * ex + (z - p.z) * ez) / L)); best = Math.min(best, Math.hypot(p.x + ex * u - x, p.z + ez * u - z) - T.roadHalf);
  }
  return best;
}

// --- Väggar -------------------------------------------------------------------------
// En vägglinje delad vid vägens genomfarter: { holes: [{ at, w }], pieces: [[a, b]] }
export function runs(track, w, pad = 0.3) {
  const holes = crossings(track, w, 9, pad).sort((a, b) => a.at - b.at), pieces = []; let f = w.a;
  for (const h of holes) { if (h.at - h.w / 2 - f > 0.05) pieces.push([f, h.at - h.w / 2]); f = Math.max(f, h.at + h.w / 2); }
  if (w.b - f > 0.05) pieces.push([f, w.b]);
  return { holes, pieces };
}
// Ram mitt på biten a-b av en vägglinje, +z pekar åt sidan out (1 eller -1)
export const wallFrame = (C, w, at, out = 1) => frame(C, w.along === 'x' ? at : w.c, w.along === 'x' ? w.c : at, w.along === 'x' ? (out > 0 ? 0 : PI) : out > 0 ? PI / 2 : -PI / 2);
// Klippt häck längs en vägglinje, med hål där vägen går
export function hedgeRow(C, track, w, { h = 1.9, d = 0.6, pad = 0.3 } = {}) {
  const { holes, pieces } = runs(track, w, pad);
  for (const [a, b] of pieces) { const F = wallFrame(C, w, (a + b) / 2), L = b - a; F.solid(L / 2, h / 2, d / 2, 0, h / 2, 0, 0, 0.2); const [x, z] = F.at(0, 0); claim(C, x, z, L / 2, d / 2, F.rot); if (C.B) G.hedges.push({ x, z, w: L, d, h, rotY: F.rot }); }
  return holes;
}
// Häck som följer vägens kant. where(p, i, side) ger extra avstånd, eller null för inget
export function hedgeAlong(C, track, where, { h = 2.0, d = 0.5, off = 0.14, step = 2 } = {}) {
  for (const T of pathsOf(track)) for (const side of [1, -1]) for (let i = 0; i < (T.open ? T.N - step - 1 : T.N); i += step) {
    const j = (i + step) % T.N, out = where(T.pts[i], i, side, T); if (out === null || where(T.pts[j], j, side, T) === null) continue;
    const o = (T.roadHalf + off + d / 2 + out) * side, P = (k) => [T.pts[k].x + T.normals[k].x * o, T.pts[k].z + T.normals[k].z * o], [ax, az] = P(i), [bx, bz] = P(j), x = (ax + bx) / 2, z = (az + bz) / 2, L = Math.hypot(bx - ax, bz - az) + 0.12, rot = -Math.atan2(bz - az, bx - ax);
    if (L < 0.2 || edgeDist(track, x, z) < off + d / 2 - 0.12 || edgeDist(track, ax, az) < off * 0.6 || edgeDist(track, bx, bz) < off * 0.6) continue;
    solid(C, L / 2, h / 2, d / 2, x, h / 2, z, rot, 0.2); claim(C, x, z, L / 2 - 0.05, d / 2 - 0.02, rot); if (C.B) G.hedges.push({ x, z, w: L, d, h: h + ((i * 7) % 5) * 0.012, rotY: rot });
  }
}
// Portal klippt ur häcken: två stolpar och en balk, med skylt åt båda håll
export function hedgeArch(C, w, hole, { clear = 2.25, sign = null, deep = 0.95 } = {}) {
  const F = wallFrame(C, w, hole.at), W = hole.w / 2, put = (lx, y, ww, h, d) => { const [x, z] = F.at(lx, 0); if (C.B) G.hedges.push({ x, z, y, w: ww, d, h, rotY: F.rot }); };
  for (const s of [-1, 1]) { put(s * (W + 0.36), 0, 0.72, clear + 0.62, deep); F.solid(0.36, (clear + 0.6) / 2, deep / 2, s * (W + 0.36), (clear + 0.6) / 2, 0, 0, 0.2); const [x, z] = F.at(s * (W + 0.36), 0); claim(C, x, z, 0.36, deep / 2, F.rot); topiary(F, 'ball', s * (W + 0.36), clear + 0.6, 0, 0.72); }
  put(0, clear, hole.w + 0.1, 0.62, deep - 0.1); F.solid(W, 0.3, deep / 2, 0, clear + 0.31, 0);
  if (sign && C.B) for (const q of [1, -1]) sign(q > 0 ? 1 : -1, (g, k, c) => F.add(k, (q > 0 ? g : g.rotateY(PI)).translate(0, clear + 0.3, q * (deep / 2 + 0.03)), c));
}

// --- Allt som växer ------------------------------------------------------------------
// lawn(rum) säger var det finns gräsmatta. Marken ligger två centimeter under vägen.
export function grow(C, track, { lawn, tint = [1, 1, 1], thick, extra = [], per = 150, far = 24, light = 2.1 }) {
  if (!C.scene) return;
  const { scene } = C, turf = new THREE.Mesh(flatLane(new THREE.PlaneGeometry(190, 190, 1, 1).rotateX(-PI / 2)), turfMaterial()); turf.position.y = -0.02; turf.receiveShadow = true; scene.add(turf);
  const X = Math.max(...C.rooms.flatMap((r) => [-r.x0, r.x1])) + 1, S = 0.2, n = Math.ceil(X * 2 / S) + 2, D = new Float32Array(n * n).fill(99);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i * S - X, z = j * S - X, r = roomAt(C.rooms, x, z); if (r && lawn(r)) D[j * n + i] = edgeDist(track, x, z); }
  const roadDist = (x, z) => { const u = (x + X) / S, v = (z + X) / S, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, o = j * n + i; return (D[o] * (1 - a) + D[o + 1] * a) * (1 - b) + (D[o + n] * (1 - a) + D[o + n + 1] * a) * b; };
  const cells = new Map(), key = (x, z) => Math.floor(x) * 1000 + Math.floor(z);
  for (const o of C.taken) { const R = o.r + 0.3; for (let x = o.x - R; x < o.x + R + 1; x++) for (let z = o.z - R; z < o.z + R + 1; z++) { const k = key(x, z); (cells.get(k) || cells.set(k, []).get(k)).push(o); } }
  const clip = (x, z) => { let e = 0; for (const o of cells.get(key(x, z)) ?? []) { const dx = x - o.x, dz = z - o.z, d = Math.max(Math.abs(dx * o.c - dz * o.s) - o.hx, Math.abs(dx * o.s + dz * o.c) - o.hz); if (d < -0.05) return -1; e = Math.max(e, 1 - d / 0.24); } return e; };
  const vines = growSprigs(scene, G.vines, { leaf: 'vine', cell: 4, far: 40, seed: 35 }); for (const m of vines) { m.castShadow = true; m.userData.thin = false; }
  const live = [...extra, ...vines, ...growBeds(scene, { plants: G.plants }), ...(addHedges(scene, null, null, G.hedges, { per, far, light }) ?? []), ...(addPlants(scene, null, null, { topiary: G.topiary }) ?? []), ...growTrees(scene, G.trees), ...growSprigs(scene, G.sprigs, { cell: 5, far: 18, seed: 36 }),
    ...growLawn(scene, { size: X * 2 - 2, roadHalf: 0, ground: () => -0.014, roadDist, clip, reach: 9, tint, thick: thick ?? [[1.4, 1], [3, 0.5], [Infinity, 0.14]] }),
    ...patches(scene, cached('yardtuft', () => tuftGeo(63, 16, { spread: 0.09, width: 0.0034, lean: 0.9, bend: 0.16 })), plantMaterial('lawn', { through: 1.3, sway: 0.7, dark: 0.42 }), G.tufts, { cell: 5, far: 26 })];
  scene.userData.tick = plantTick(live);
}

// --- Småsaker som båda banorna har ------------------------------------------------------
export function pot(F, lx, y, lz, R, h, col = 0xa85a38, kind = null, s = 1) {
  const p = [[0, 0], [R * 0.68, 0], [R * 0.92, h * 0.8], [R * 0.93, h * 0.8], [R * 1.04, h * 0.81], [R * 1.05, h], [R * 0.95, h], [R * 0.92, h * 0.9], [0, h * 0.9]], g = new THREE.LatheGeometry(p.map(([a, b]) => new THREE.Vector2(a, b)), 30);
  F.add('terra', g.translate(lx, y, lz), rgb(col).map((c) => c * (0.85 + ((lx * 7 + lz * 13) % 1 + 1) % 1 * 0.3))); F.add('jord', cyl(R * 0.92, R * 0.92, 0.01, lx, y + h * 0.9, lz, 20), rgb(0x3a2a1e)); if (kind) plant(F, kind, lx, y + h * 0.88, lz, s);
}
export const boards = (F, r, w, h, z, col, { n = Math.round(w / 0.17), y = 0, x = 0, tip = 0, key = 'wood' } = {}) => { for (let k = 0; k < n; k++) F.add(key, box(w / n - 0.012, h + (tip ? r() * tip : 0), 0.026, x - w / 2 + (k + 0.5) * w / n, y + h / 2, z, 1, 0.005), rgb(col).map((c) => c * (0.78 + r() * 0.36))); };
