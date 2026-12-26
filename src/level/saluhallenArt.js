import * as THREE from 'three';
import { rng } from './artKit.js';
import { addWindow, glow } from './kitchenRoom.js';
import { MATERIALS as HOME } from './kitchenSurface.js';
import { SITE, checkMaterial } from './siteSurface.js';
import { std } from './surfaceKit.js';
import { roomCtx, box, rod, lathe, rgb, solid } from './roomKit.js';
import { openPlan, buildRooms, hangWalls, casing } from './roomPlan.js';
import { layRoad, dressRaised, fillWalls, fillEdges, guardEdges } from './roadside.js';
import { ROOMS, WINDOWS, KEYS as K } from './saluhallen.js';
import * as I from './saluhallenItems.js';

// ---------------------------------------------------------------------------
// Bygger Saluhallen: rummen ur ritningen i saluhallen.js, glastaket på järn-
// bågar, klinkergångarna och lastkajen. Stånden och varorna finns i
// saluhallenItems.js.
// ---------------------------------------------------------------------------

const PI = Math.PI, IRON = 0x24422f;
const MATERIALS = {
  ...HOME, ...SITE, sign: I.SIGNS.material, litcloth: () => { const m = SITE.render().clone(); m.emissive = new THREE.Color(0xffc27a); m.emissiveIntensity = 0.5; m.side = THREE.DoubleSide; return m; },
  copper: () => std({ roughness: 0.32, metalness: 0.85 }), rind: () => std({ roughness: 0.62 }), scales: () => std({ roughness: 0.24, metalness: 0.25, envMapIntensity: 1.3 }), snow: () => std({ roughness: 0.3, envMapIntensity: 1.2 }),
  petal: () => std({ roughness: 0.7, side: THREE.DoubleSide }), pondwater: () => std({ roughness: 0.08, transparent: true, opacity: 0.55 }),
  floor: () => std({ roughness: 0.5 }),
  // Plastridåer och gavelglas: genomskinliga
  strip: () => std({ color: 0xffffff, roughness: 0.15, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide }),
  gable: () => std({ color: 0xffffff, roughness: 0.1, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }),
  roadred: checkMaterial('rod', [0.5, 0.16, 0.085], [0.72, 0.56, 0.38], 411),
  roadgreen: checkMaterial('gron', [0.13, 0.25, 0.17], [0.74, 0.7, 0.6], 412),
  roadgold: checkMaterial('guld', [0.27, 0.13, 0.06], [0.6, 0.37, 0.13], 413),
  roadblue: checkMaterial('bla', [0.09, 0.24, 0.33], [0.72, 0.76, 0.74], 414, { wet: 1 }),
};
const ROAD = { frukt: 'roadred', blom: 'roadgreen', ost: 'roadgold', fisk: 'roadblue' }, EDGE = { frukt: 0x5a2416, blom: 0x1f3426, ost: 0x2e1a0e, fisk: 0x16323f };

export function buildSaluhallen({ scene, world, RAPIER, track, night }) {
  const C = roomCtx(scene, world, RAPIER, MATERIALS, night);
  openPlan(C, ROOMS);
  const { walls } = buildRooms(C, track, { rooms: ROOMS, windows: WINDOWS, doorH: 2.75, pad: 0.3, t: 0.3, trim: ['lacquer', IRON], outside: ['brick', 0xa0523a], cornice: false, portal: (F, d, w) => portal(C, F, d, w) });
  if (C.B) {
    for (const w of WINDOWS) { const s = w.c > 0 ? 1 : -1, x = w.along === 'x', z = w.c - s * 0.15; addWindow(C, { x: x ? w.at : z, z: x ? z : w.at, rotY: x ? (s > 0 ? PI : 0) : -s * PI / 2, w: w.w, h: w.h, sill: w.y, mullions: 3 }); }
    layRoad(C, track, (room, i, T) => T === track && T.pts[i].y < 0.012 && ROAD[room.id] && { key: ROAD[room.id], col: 0xffffff });
    borders(C, track);
    for (const room of ROOMS) { if (!room.ceil) glassRoof(C, room); for (const l of room.lamps) I.hallLamp(C, l, room, glow(C, 1.1)); }
  }
  dock(C, track);
  wet(C, world);
  fillWalls(C, track, I.WALLS, { seed: 31, t: 0.3 });
  fillEdges(C, track, I.EDGES, { seed: 47, gap: 0.1 });
  guardEdges(C, track);
  hangWalls(C, walls, I.HANGINGS, rng(15), { windows: WINDOWS, t: 0.3 });
  C.B?.flush(C.scene);
  return [];
}

// Mörk bård på gångens båda sidor, som i hallens gamla klinkergolv
function borders(C, track) {
  for (let i = 0; i < track.N; i++) {
    const j = (i + 1) % track.N, a = track.pts[i], b = track.pts[j]; if (a.y > 0.012 || b.y > 0.012) continue;
    const room = ROOMS.find((r) => a.x >= r.x0 && a.x <= r.x1 && a.z >= r.z0 && a.z <= r.z1); if (!room || !ROAD[room.id]) continue;
    for (const s of [-1, 1]) for (const [o, w, c] of [[track.roadHalf - 0.1, 0.2, EDGE[room.id]], [track.roadHalf - 0.27, 0.05, 0xd8c8a4]]) {
      const n0 = track.normals[i], n1 = track.normals[j], P = [], at = (p, n, q) => [p.x + n.x * q * s, 0.0105, p.z + n.z * q * s], g = new THREE.BufferGeometry(), A = at(a, n0, o - w / 2), B = at(a, n0, o + w / 2), D = at(b, n1, o + w / 2), E = at(b, n1, o - w / 2);
      P.push(...(s > 0 ? [...B, ...A, ...E, ...B, ...E, ...D] : [...A, ...B, ...E, ...B, ...D, ...E])); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(18).fill(0).map((_, k) => (k % 3 === 1 ? 1 : 0)), 3)); C.B.add('floor', g, rgb(c));
    }
  }
}

// Öppningarna: järnbågar med skylt i hallen, plastridåer mot kylrummet och kajen
function portal(C, F, d, w) {
  const ids = [w.neg?.id, w.pos?.id], cold = ids.includes('kyl'), back = ids.includes('bakom');
  if (back) { casing(F, d.w, d.h, 0.3, ['steel', 0x6a6a64]); return; }
  if (cold || ids.includes('last')) {
    casing(F, d.w, d.h, 0.3, ['steel', 0x8a949c], 0.16);
    for (let k = 0; k < 30; k++) { const x = -d.w / 2 + 0.06 + (k + 0.5) * (d.w - 0.12) / 30, L = 0.55 + 0.12 * Math.sin(k * 2.3); F.add('strip', box((d.w - 0.1) / 30 + 0.02, L, 0.005, x, d.h - L / 2 - 0.02, (k % 2) * 0.012), rgb(0xd8ecf4)); }
    return;
  }
  const c = rgb(IRON), R = d.w / 2;
  for (const s of [-1, 1]) for (const q of [-1, 1]) { const z = q * 0.19, x = s * (R + 0.02); F.add('lacquer', lathe([[0, 0], [0.13, 0], [0.13, 0.12], [0.09, 0.18], [0.07, 0.3], [0.06, d.h - 0.5], [0.09, d.h - 0.42], [0.14, d.h - 0.3], [0.14, d.h - 0.2], [0, d.h - 0.2]], x, 0, z, 14), c); }
  for (const q of [-1, 1]) { // spröjsad båge i svicklorna
    const z = q * 0.17; F.box('lacquer', d.w + 0.4, 0.14, 0.05, 0, d.h - 0.02, z, c);
    for (const s of [-1, 1]) { F.add('lacquer', new THREE.TorusGeometry(0.55, 0.025, 6, 14, PI / 2).rotateZ(s > 0 ? 0 : PI / 2).translate(s * (R - 0.55), d.h - 0.62, z), c); F.add('lacquer', new THREE.TorusGeometry(0.2, 0.018, 6, 18).translate(s * (R - 0.24), d.h - 0.3, z), c); }
    const key = I.PORTAL[q > 0 ? w.neg?.id : w.pos?.id]; // skylten visar rummet man kör in i
    if (key) { F.box('wood', 1.9, 0.56, 0.04, 0, d.h + 0.36, z + q * 0.02, rgb(0x2a2018)); F.add('sign', I.SIGNS.plane(key, 1.8, 0.48).rotateY(q > 0 ? 0 : PI).translate(0, d.h + 0.36, z + q * 0.045), [1, 1, 1]); }
  }
}

// Glastaket: bågar tvärs över hallen och glas i järnspröjs
function glassRoof(C, room) {
  const long = room.x1 - room.x0 >= room.z1 - room.z0, L = long ? room.x1 - room.x0 : room.z1 - room.z0, W = long ? room.z1 - room.z0 : room.x1 - room.x0, cx = (room.x0 + room.x1) / 2, cz = (room.z0 + room.z1) / 2, rot = long ? 0 : PI / 2, c = rgb(IRON), H = room.H, up = 1.5, n = Math.round(L / 2.6);
  const at = (g) => g.rotateY(rot).translate(cx, 0, cz), y = (u) => H + up * Math.sin((u + 0.5) * PI);
  for (let k = 0; k <= n; k++) { const x = -L / 2 + L * k / n; for (let q = 0; q < 10; q++) { const u0 = q / 10 - 0.5, u1 = (q + 1) / 10 - 0.5; C.B.add('lacquer@' + room.id, at(rod(x, y(u0), u0 * W, x, y(u1), u1 * W, 0.045, 6)), c); if (q % 2) C.B.add('lacquer@' + room.id, at(rod(x, y(u0), u0 * W, x, H, u0 * W, 0.018, 5)), c); } C.B.add('lacquer@' + room.id, at(rod(x, H, -W / 2, x, H, W / 2, 0.03, 6)), c); }
  for (let q = 1; q < 10; q++) { const u = q / 10 - 0.5; C.B.add('lacquer@' + room.id, at(rod(-L / 2, y(u) + 0.03, u * W, L / 2, y(u) + 0.03, u * W, 0.025, 5)), c); }
  // Gavlarna ovanför väggarna
  for (const s of [-1, 1]) for (let q = 0; q < 10; q++) { const u0 = q / 10 - 0.5, u1 = (q + 1) / 10 - 0.5, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([s * L / 2, H, u0 * W, s * L / 2, H, u1 * W, s * L / 2, y(u1), u1 * W, s * L / 2, H, u0 * W, s * L / 2, y(u1), u1 * W, s * L / 2, y(u0), u0 * W], 3)); g.computeVertexNormals(); C.B.add('gable@' + room.id, at(g), [0.75, 0.85, 0.9]); }
}

// Lastkajen: betong med gulsvart kant, stålramp upp i kylrummet
function dock(C, track) {
  dressRaised(C, track, { top: ['concrete', 0xa8a49a], side: ['concwall', 0x9a968c] });
  if (!C.B) return;
  const hw = track.roadHalf, y = 0.45, z = K.dock.lip;
  for (let k = 0; k < 12; k++) { const w = hw * 2 / 12; C.B.add('lacquer', box(w, 0.1, 0.03, K.WX - hw + (k + 0.5) * w, y - 0.04, z + 0.02), rgb(k % 2 ? 0x1c1c1a : 0xe0ab22)); }
  for (const s of [-1, 1]) C.B.add('rubber', box(0.3, 0.34, 0.12, K.WX + s * (hw - 0.3), 0.2, z + 0.07), rgb(0x1a1a1a));
}

// Fiskhallens golv är blött och halt
function wet(C, world) {
  const b = ROOMS.find((r) => r.id === 'fisk'); if (!world) return;
  const c = solid(C, (b.x1 - b.x0) / 2 - 0.3, 0.003, (b.z1 - b.z0) / 2 - 0.3, (b.x0 + b.x1) / 2, 0.003, (b.z0 + b.z1) / 2, 0, 0.5); (world.__surfaces ||= new Map()).set(c.handle, { grip: 0.8 });
}
