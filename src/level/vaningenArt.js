import * as THREE from 'three';
import { rng } from './artKit.js';
import { addWindow, glow } from './kitchenRoom.js';
import { roomCtx, box, rgb, rod, frame, solid } from './roomKit.js';
import { openPlan, buildRooms, hangWalls } from './roomPlan.js';
import { layRoad, dressRaised, fillWalls, fillEdges, guardEdges, placeItem, claim } from './roadside.js';
import { MATERIALS } from './vaningenSurface.js';
import { ROOMS, WINDOWS, KEYS as K } from './vaningen.js';
import * as I from './vaningenItems.js';

// ---------------------------------------------------------------------------
// Bygger Våningen: rummen ur ritningen i vaningen.js, vägens mattor, de stora
// numren (kojan, kalasborden) och sakerna längs vägen. Sakerna själva finns i
// vaningenItems.js och propKit.js.
// ---------------------------------------------------------------------------

const PI = Math.PI;
const ROAD = { hall: 'roadred', barn: 'roadplay', sovrum: 'roadblue', bibliotek: 'roadred', matsal: 'roadgreen' };

export function buildVaningen({ scene, world, RAPIER, track, night }) {
  const C = roomCtx(scene, world, RAPIER, MATERIALS, night);
  openPlan(C, ROOMS);
  const { walls, doors } = buildRooms(C, track, { rooms: ROOMS, windows: WINDOWS, doorH: 2.4 });
  if (C.B) {
    for (const w of WINDOWS) { const s = w.c > 0 ? 1 : -1, x = w.along === 'x', z = w.c - s * 0.1; addWindow(C, { x: x ? w.at : z, z: x ? z : w.at, rotY: x ? (s > 0 ? PI : 0) : -s * PI / 2, w: w.w, h: w.h, sill: w.y, curtains: true }); }
    layRoad(C, track, (room, i, T) => ROAD[room.id] && !(T === track && T.pts[i].y > 0.012) && { key: ROAD[room.id], fit: true });
    bookRamp(C, track);
    for (const room of ROOMS) for (const l of room.lamps) if (l.y > 2) I.ceilingLamp(C, l, room, glow(C, 1.1));
  }
  wetFloor(C, world);
  fort(C, track);
  for (const z of K.tables) I.feastTable(C, K.WX, z);
  openLeaves(C, track, doors);
  fillWalls(C, track, I.WALLS, { seed: 11 });
  fillEdges(C, track, I.EDGES, { seed: 23, gap: 0.09 });
  guardEdges(C, track);
  hangWalls(C, walls, I.HANGINGS, rng(9), { windows: WINDOWS });
  C.B?.flush(C.scene);
  return [];
}

// Hoppet: två brädor på bokstaplar
function bookRamp(C, track) {
  dressRaised(C, track, { top: ['board', 0xb98a55] });
  const F = frame(C, 0, 0), r = rng(61), hw = track.roadHalf + 0.012;
  for (let i = 0; i < track.N; i++) {
    const p = track.pts[i]; if (p.y < 0.02 || track.isGap[i]) continue;
    const j = track.isGap[(i + 1) % track.N] ? i : (i + 1) % track.N, q = track.pts[j], w = Math.max(0.3, q.x - p.x);
    for (const s of [-1, 1]) { // brädans kant och böckerna under
      const e = box(Math.hypot(w, q.y - p.y) + 0.004, 0.036, 0.03, 0, 0, 0).rotateZ(Math.atan2(q.y - p.y, q.x - p.x || 1)).translate((p.x + q.x) / 2, (p.y + q.y) / 2 - 0.006, p.z + s * hw); if (i !== j) F.add('board', e, rgb(0xa67a48));
      for (let y = 0; y < Math.min(p.y, q.y) - 0.045;) { const t = Math.min(Math.min(p.y, q.y) - 0.03 - y, 0.026 + r() * 0.03), a = 0.26 + r() * 0.05, c = I.BOOK(r); F.add('lacquer', box(a, t - 0.002, 0.2, 0, 0, 0, 1, 0.003).rotateY((r() - 0.5) * 0.22).translate(p.x + 0.15, y + t / 2, p.z + s * (hw - 0.12)), rgb(c)); F.add('paper', box(a - 0.014, t - 0.012, 0.202, 0, 0, 0).translate(p.x + 0.15, y + t / 2, p.z + s * (hw - 0.12)), rgb(0xd8ceb4)); y += t; }
    }
    if (track.isGap[(i + 1) % track.N] || track.isGap[(i - 1 + track.N) % track.N]) { // gaveln mot glappet
      F.box('board', 0.03, 0.036, hw * 2, p.x, p.y - 0.006, p.z, rgb(0xa67a48));
      const d = track.isGap[(i + 1) % track.N] ? -0.1 : 0.1; for (let k = 0; k < 10; k++) for (let y = 0; y < p.y - 0.045;) { const t = Math.min(p.y - 0.03 - y, 0.026 + r() * 0.03); F.add('lacquer', box(0.2, t - 0.002, 0.29, 0, 0, 0, 1, 0.003).rotateY((r() - 0.5) * 0.12).translate(p.x + d, y + t / 2, p.z - hw + 0.17 + k * 0.32), rgb(I.BOOK(r))); y += t; }
    }
  }
}

// Pardörrar som står uppslagna mot rummet och leder in blicken mot nästa rum
function openLeaves(C, track, doors) {
  for (const d of doors) {
    const room = d.wall.neg?.id === 'hall' || d.wall.pos?.id === 'hall' ? 'hall' : null; if (!room || d.w > 4.2) continue;
    const inHall = d.wall.neg?.id === 'hall' ? -1 : 1, F = frame(C, d.pos[0], d.pos[1], d.rotY);
    for (const s of [-1, 1]) {
      const W = 0.95, x = s * (d.w / 2 + 0.05), z = -inHall * (0.14 + W / 2) * 1, [wx, wz] = F.at(x, z);
      F.solid(0.025, 1.1, W / 2, x, 1.1, z); claim(C, wx, wz, 0.05, W / 2, d.rotY);
      if (!C.B) continue;
      const c = rgb(0xe9e4d8); F.box('lacquer', 0.045, 2.32, W, x, 1.18, z, c);
      for (const q of [-1, 1]) for (const [y, h] of [[0.5, 0.7], [1.5, 0.95]]) { F.box('lacquer', 0.012, h, W - 0.26, x + q * 0.026, y, z, rgb(0xd6cfbf)); F.box('lacquer', 0.012, h - 0.12, W - 0.38, x + q * 0.031, y, z, c); }
      F.add('brass', new THREE.SphereGeometry(0.026, 12, 10).translate(x - s * 0.06, 1.05, z - inHall * (W / 2 - 0.08)), rgb(0xb08a4a));
    }
  }
}

// Badrummets golv är blött
function wetFloor(C, world) {
  const b = ROOMS.find((r) => r.id === 'bad');
  if (world) { const c = solid(C, (b.x1 - b.x0) / 2 - 0.2, 0.003, (b.z1 - b.z0) / 2 - 0.2, (b.x0 + b.x1) / 2, 0.003, (b.z0 + b.z1) / 2, 0, 0.5); (world.__surfaces ||= new Map()).set(c.handle, { grip: 0.72 }); }
  if (C.B) for (const [x, z, a, d] of [[0.9, 1.4, 1.1, 1.7], [0.2, 4.6, 1.3, 0.9], [-4.6, 5.4, 1.5, 0.7]]) C.B.add('water', new THREE.CircleGeometry(1, 40).rotateX(-PI / 2).scale(a, 1, d).translate(x, 0.0125, z), [0.05, 0.06, 0.07]);
}

// Kojan i sovrummet: lakan och filtar spända över vägen mellan sängen och linneskåpet
function fort(C, track) {
  const [z0, z1] = K.fort, zc = (z0 + z1) / 2, L = z1 - z0, W = track.roadHalf + 0.16, H = 1.28;
  placeItem(C, track, I.bed, K.BX + track.roadHalf + 0.16 + I.bed.d / 2 + 0.02, zc, -PI / 2, 3, { air: 0.02 });
  for (const s of [-1, 1]) { solid(C, 0.05, H / 2, L / 2, K.BX + s * (W + 0.02), H / 2, zc, 0, 0.1); claim(C, K.BX + s * (W + 0.03), zc, 0.05, L / 2); }
  solid(C, W, 0.03, L / 2, K.BX, H + 0.03, zc);
  if (!C.B) return;
  const F = frame(C, K.BX, zc), cloth = [0xe6e0d2, 0xb9584a, 0x5f7ba0, 0xe2c274, 0xe6e0d2, 0x7d9a7a], n = 5;
  for (let k = 0; k < n; k++) {
    const d = L / n + 0.16, z = -L / 2 + (k + 0.5) * L / n, c = rgb(cloth[k]), dy = (k % 2) * 0.03, g = new THREE.PlaneGeometry(1, d, 30, 8), p = g.attributes.position, sh = [];
    const arc = 2 * W + 2 * (H - 0.06), wob = (a, b) => Math.sin(a * 9 + k * 2) * 0.012 + Math.sin(b * 7 + a * 5 + k) * 0.012;
    for (let i = 0; i < p.count; i++) { // duken: upp längs sidan, över och ner
      const s = (p.getX(i) + 0.5) * arc, v = p.getY(i), side = H - 0.06; let x, y;
      if (s < side) { x = -W; y = 0.05 + s; } else if (s < side + 2 * W) { const u = (s - side) / (2 * W); x = -W + u * 2 * W; y = H - 0.01 + dy - Math.sin(u * PI) * 0.1 * (0.7 + 0.3 * Math.cos(v * 4)); } else { x = W; y = H - 0.01 - (s - side - 2 * W); }
      const f = wob(s, v), wall = Math.abs(x) > W - 0.01, fold = wall ? Math.sin(v * 26 + k) * 0.02 : 0; p.setXYZ(i, x + fold + (wall ? f + Math.sign(x) * (k % 2) * 0.03 : 0), y + (wall ? 0 : f), z + v); const q = wall ? 0.82 + fold * 7 : 1; sh.push(q, q, q);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(sh, 3)); g.computeVertexNormals(); F.add('sheet', g, c);
  }
  // Klädnypor, ljusslinga och kuddar i öppningarna
  for (let k = 0; k <= 16; k++) { const u = k / 16, x = -W + 0.1 + u * (2 * W - 0.2); for (const e of [-1, 1]) F.add('lit', new THREE.SphereGeometry(0.018, 8, 6).translate(x, H - 0.13 - Math.abs(Math.sin(u * PI * 3)) * 0.05, e * (L / 2 - 0.12)), [3.2, 2.1, 0.9]); }
  for (const e of [-1, 1]) for (const s of [-1, 1]) F.add('wood', rod(s * W, 0, e * L / 2, s * W, H + 0.05, e * L / 2, 0.02, 8), rgb(I.PALE));
}
