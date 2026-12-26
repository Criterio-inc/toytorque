import * as THREE from 'three';
import { rng } from './artKit.js';
import { MATERIALS as HOME } from './kitchenSurface.js';
import { std } from './surfaceKit.js';
import { SITE } from './siteSurface.js';
import { roomCtx, box, cyl, rod, lathe, rgb, solid, frame } from './roomKit.js';
import { openPlan, buildRooms, hangWalls } from './roomPlan.js';
import { layRoad, layBorder, dressRaised, fillWalls, fillEdges, guardEdges, claim } from './roadside.js';
import { SIGNS as HALL } from './saluhallenItems.js';
import { sash, lantern } from './houseFront.js';
import { PI, pick, shade } from './propKit.js';
import { ROOMS, KEYS as K } from './granden.js';
import * as I from './grandenItems.js';

// ---------------------------------------------------------------------------
// Bygger Gränden: gatorna ur ritningen i granden.js, porthusen med valv,
// brunnen, vinkällarens bågar, tvättlinorna, bakugnen och trappan. Husen
// finns i houseFront.js och sakerna i grandenItems.js.
// ---------------------------------------------------------------------------

const glow = (c, k) => { const m = SITE.render().clone(); m.emissive = new THREE.Color(c); m.emissiveIntensity = k; m.side = THREE.DoubleSide; return m; };
const MATERIALS = {
  ...HOME, ...SITE, sign: HALL.material, skylt: I.SKYLT.material, litcloth: () => glow(0xd8823a, 0.55), pane: () => std({ roughness: 0.08, metalness: 0.4, envMapIntensity: 1.6 }), bark: () => std({ roughness: 0.95 }), rind: () => std({ roughness: 0.62 }), copper: () => std({ roughness: 0.32, metalness: 0.85 }),
  petal: () => std({ roughness: 0.7, side: THREE.DoubleSide }), snow: () => std({ roughness: 0.8 }), floor: () => std({ roughness: 0.6 }), coping: () => std({ roughness: 0.4, metalness: 0.6 }), roadsten: SITE.cobble, cobblef: SITE.cobble, roadtegel: SITE.brick, well: () => std({ roughness: 0.05, metalness: 0.2, envMapIntensity: 1.8 }),
};
const TINT = { lykt: 0x9a98a4, torg: 0xb0a294, smal: 0x8c90a4, valv: 0xa08068, bakgard: 0x94988a, bagare: 0xb8a890, trapp: 0x9a9caa, port: 0x9a948a }, SIGN = { lykt: 'gata1', torg: 'torg', smal: 'gata2', valv: 'vin', bakgard: 'bak', bagare: 'gard', trapp: 'gata3', port: 'genom' };
const DOOR = 3.1, LIT = [3.6, 2.1, 0.8];

export function buildGranden({ scene, world, RAPIER, track, night }) {
  const C = roomCtx(scene, world, RAPIER, MATERIALS, night);
  openPlan(C, ROOMS);
  const { walls, doors } = buildRooms(C, track, { rooms: ROOMS, doorH: DOOR, pad: 0.3, t: 0.3, trim: null, cornice: false, portal: (F, d, w) => gate(C, F, d, w) });
  for (const d of doors) for (const s of [-1, 1]) { const F = frame(C, d.pos[0], d.pos[1], d.rotY), [x, z] = F.at(s * (d.w / 2 + 0.24), 0); F.solid(0.24, 1.5, 0.75, s * (d.w / 2 + 0.24), 1.5, 0); claim(C, x, z, 0.26, 0.78, d.rotY); }
  layRoad(C, track, (room, i, T) => (T.pts[i].y < 0.012 || T !== track) && { key: 'roadsten', col: TINT[room.id] });
  layBorder(C, track, () => [[0.12, 0.24, 0x8e8c8c, 'slab']]);
  if (C.B) for (const room of ROOMS) for (const l of room.lamps) if (l.wall) lantern(frame(C, l.wall[0] + Math.sin(l.wall[2]) * 0.2, l.wall[1] + Math.cos(l.wall[2]) * 0.2, l.wall[2], l.y - 0.13), LIT);
  well(C); oven(C); steps(C, track); vault(C, track); laundry(C);
  fillWalls(C, track, I.WALLS, { seed: 61, t: 0.3 });
  fillEdges(C, track, I.EDGES, { seed: 23, gap: 0.1 });
  guardEdges(C, track);
  hangWalls(C, walls, I.FRONTS, rng(8), { t: 0.3, every: 0.02 });
  C.B?.flush(C.scene);
  return [];
}

// Porthus: stenvalv med ett rum ovanpå, eller en låg valvbåge in i källaren och porten
function gate(C, F, d, w) {
  const low = [w.neg, w.pos].some((r) => r && r.H < 5), R = d.w / 2, D = low ? 0.62 : 1.5, y0 = 1.7, st = rgb(0x958f86), top = DOOR;
  const s = new THREE.Shape(); s.moveTo(-R, y0); s.lineTo(-R, top + 0.02); s.lineTo(R, top + 0.02); s.lineTo(R, y0); s.absellipse(0, y0, R, top - y0 - 0.12, 0, PI, false, 0);
  F.add('slab', new THREE.ExtrudeGeometry(s, { depth: D, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -D / 2), st);
  for (const q of [-1, 1]) F.box('slab', 0.48, top, D, q * (R + 0.24), top / 2, 0, st);
  for (const q of [-1, 1]) for (let k = 0; k <= 12; k++) { const a = PI * k / 12, x = Math.cos(a) * (R + 0.1), y = y0 + Math.sin(a) * (top - y0 - 0.02); if (y < top + 0.1) F.add('slab', box(0.3, 0.2, 0.06, 0, 0, 0, 1, 0.015).rotateZ(a).translate(x, y, q * (D / 2 + 0.02)), shade(0xa8a298, 0.9 + (k % 2) * 0.16)); }
  const r = rng(Math.round(d.pos[0] * 7 + d.pos[1])), here = w.along === 'z' ? [w.neg, w.pos] : [w.pos, w.neg]; // sidan mot ramens framsida först
  if (!low) { F.box('render', d.w + 0.96, 3.3, D, 0, top + 1.65, 0, rgb(0xc08038)); for (const q of [0, 1]) { const Q = { ...F, add: (k, g, c) => F.add(k, g.translate(0, 0, D / 2).rotateY(q * PI), c), box: (k, a, b, c, x, y, z, col) => F.add(k, box(a, b, c, x, y, z).translate(0, 0, D / 2).rotateY(q * PI), col) }; for (const x of [-1.05, 1.05]) sash(Q, r, x, top + 1.05, 0.8, 1.25, { lit: true }); Q.box('render', d.w + 1.1, 0.14, 0.2, 0, top + 0.35, 0.06, rgb(0xd89a50)); } }
  for (const q of [0, 1]) { const key = SIGN[here[1 - q]?.id], z = D / 2 + 0.05; if (!key || (low && here[q]?.H < 5)) continue; F.add('skylt', I.SKYLT.plane(key, 1.2, 0.36).translate(0, top + 0.62, z + (low ? 0.02 : 0.13)).rotateY(q * PI), [1, 1, 1]); }
  return true;
}

// Brunnen på torget, med lykta
function well(C) {
  const [x, z] = K.well, st = rgb(0x9a958c); claim(C, x, z, 1.35, 1.35); solid(C, 0.95, 0.5, 1.3, x, 0.5, z, 0, 0.2); solid(C, 1.3, 0.5, 0.95, x, 0.5, z, 0, 0.2); solid(C, 1.18, 0.5, 1.18, x, 0.5, z, PI / 4, 0.2);
  if (!C.B) return;
  C.B.add('slab', lathe([[0, 0], [1.4, 0], [1.4, 0.14], [1.25, 0.16], [1.22, 0.62], [1.32, 0.66], [1.32, 0.78], [1.08, 0.78], [1.06, 0.4], [0, 0.4]], x, 0, z, 8), st); C.B.add('well', new THREE.CircleGeometry(1.08, 24).rotateX(-PI / 2).translate(x, 0.62, z), rgb(0x24485a));
  C.B.add('slab', lathe([[0, 0.4], [0.3, 0.4], [0.3, 0.8], [0.2, 0.92], [0.17, 1.7], [0.26, 1.82], [0.26, 1.95], [0.12, 2.0], [0, 2.0]], x, 0, z, 12), st);
  for (let k = 0; k < 4; k++) { const a = k * PI / 2, c = Math.cos(a), s = Math.sin(a); C.B.add('black', rod(x + c * 0.17, 1.35, z + s * 0.17, x + c * 0.46, 1.32, z + s * 0.46, 0.022, 8), rgb(0x1c1e1f)); C.B.add('glass', rod(x + c * 0.46, 1.3, z + s * 0.46, x + c * 0.6, 0.63, z + s * 0.6, 0.016, 7), [1, 1, 1]); }
  C.B.add('lit', new THREE.CylinderGeometry(0.17, 0.11, 0.38, 6).translate(x, 2.24, z), LIT); C.B.add('black', new THREE.ConeGeometry(0.23, 0.2, 6).translate(x, 2.53, z), rgb(0x1c1e1f)); C.B.add('black', cyl(0.12, 0.12, 0.05, x, 2.0, z, 6), rgb(0x1c1e1f));
}

// Bakugnen: murad, med öppen lucka och glöd
function oven(C) {
  const [x, z] = K.oven, F = frame(C, x, z, PI), b = rgb(0xa8583c); claim(C, x, z, 1.35, 0.6); F.solid(1.3, 1.2, 0.5, 0, 1.2, 0); if (!C.B) return;
  F.box('brick', 2.6, 0.7, 1.0, 0, 0.35, 0, b); for (const s of [-1, 1]) F.box('brick', 0.75, 1.0, 1.0, s * 0.925, 1.2, 0, b); F.box('brick', 2.6, 0.7, 1.0, 0, 2.05, 0, b); F.add('brick', new THREE.CylinderGeometry(0.4, 0.75, 4.4, 4).rotateY(PI / 4).translate(0, 4.6, -0.1), b); F.box('slab', 2.7, 0.08, 1.14, 0, 0.72, 0.02, rgb(0x8a857c));
  const s = new THREE.Shape(); s.moveTo(-0.56, 1.3); s.lineTo(-0.56, 1.72); s.lineTo(0.56, 1.72); s.lineTo(0.56, 1.3); s.absellipse(0, 1.2, 0.55, 0.42, 0.24, PI - 0.24, false, 0); F.add('brick', new THREE.ExtrudeGeometry(s, { depth: 0.9, bevelEnabled: false }).translate(0, 0, -0.4), b);
  F.add('lit', box(1.1, 0.95, 0.02, 0, 1.2, -0.35), [2.2, 0.55, 0.1]); const r = rng(3); for (let k = 0; k < 40; k++) F.add('lit', new THREE.IcosahedronGeometry(0.03 + r() * 0.04, 0).translate((r() - 0.5) * 0.95, 0.79 + r() * 0.05, -0.25 + r() * 0.3), [4 + r() * 4, 1.2 + r(), 0.15]);
  for (let k = 0; k < 3; k++) F.add('soil', new THREE.SphereGeometry(0.12, 12, 8).scale(1.4, 0.7, 0.9).translate(-0.32 + k * 0.32, 0.82, 0.28), rgb(0xb06a2c)); F.add('wood', rod(1.05, 0, 0.62, 1.2, 2.5, 0.54, 0.02), rgb(0xb8905a)); F.box('wood', 0.3, 0.4, 0.02, 1.21, 2.55, 0.54, rgb(0xb8905a));
}

// Trappan i Trappgränden
function steps(C, track) {
  dressRaised(C, track, { top: ['cobblef', 0x9a9caa], side: ['slab', 0x8c8880] }); if (!C.B) return;
  const st = K.step, n = 3, L = (st.land - st.lip) / n, w = track.roadHalf * 2 + 0.2; for (let k = 0; k < n; k++) { const h = st.h * (n - k - 0.35) / n; C.B.add('slab', box(w, h, L + 0.02, K.WX, h / 2, st.lip + (k + 0.5) * L), rgb(0xa09c96)); }
  for (const s of [-1, 1]) { const x = K.WX + s * (track.roadHalf + 0.12); C.B.add('black', rod(x, 1.25, st.lip - 1.6, x, 0.85, st.land + 0.2, 0.022, 8), rgb(0x1c1e1f)); for (const [z, a, b] of [[st.lip - 1.6, 0, 1.25], [st.lip, 0, 1.03], [st.land + 0.2, 0, 0.85]]) C.B.add('black', rod(x, a, z, x, b, z, 0.018, 7), rgb(0x1c1e1f)); }
}

// Vinkällarens bågar över vägen, på tegelpelare
function vault(C, track) {
  const N = track.N, hits = []; for (let i = 0; i < N; i++) { const p = track.pts[i]; if (p.x < 5.2 || p.x > 22 || p.z > -8.4 || hits.some((h) => Math.abs(i - h) < 5)) continue; if (Math.abs(track.tangents[i].x * track.tangents[(i + 3) % N].z - track.tangents[i].z * track.tangents[(i + 3) % N].x) > 0.12) continue; hits.push(i); }
  for (const i of hits) {
    const p = track.pts[i], n = track.normals[i], rot = Math.atan2(-n.z, n.x), F = frame(C, p.x, p.z, rot), R = track.roadHalf + 0.12, b = rgb(0x9a5a40);
    for (const s of [-1, 1]) { const [x, z] = F.at(s * (R + 0.22), 0); claim(C, x, z, 0.23, 0.25, rot); F.solid(0.22, 1.5, 0.24, s * (R + 0.22), 1.5, 0, 0, 0.2); if (C.B) { F.box('brick', 0.44, 3, 0.48, s * (R + 0.22), 1.5, 0, b); F.box('slab', 0.5, 0.12, 0.54, s * (R + 0.22), 1.42, 0, rgb(0x8a857c)); F.box('slab', 0.52, 0.3, 0.56, s * (R + 0.22), 0.15, 0, rgb(0x8a857c)); F.add('black', cyl(0.035, 0.035, 0.03, s * (R - 0.02), 1.72, 0, 10), rgb(0x1c1e1f)); F.add('lit', new THREE.SphereGeometry(0.045, 10, 8).scale(1, 1.5, 1).translate(s * (R - 0.02), 1.8, 0), LIT); } }
    if (C.B) { const s = new THREE.Shape(); s.moveTo(-R, 1.48); s.lineTo(-R, 3); s.lineTo(R, 3); s.lineTo(R, 1.48); s.absellipse(0, 1.48, R, 1.36, 0, PI, false, 0); F.add('brick', new THREE.ExtrudeGeometry(s, { depth: 0.48, bevelEnabled: false, curveSegments: 18 }).translate(0, 0, -0.24), b); }
  }
}

// Tvättlinor tvärs över bakgården
function laundry(C) {
  if (!C.B) return; const r = rng(12), cols = [0xe8e4da, 0xd8e0e8, 0xb84a3a, 0x3a5a8a, 0xe0b850, 0xe8d8c8, 0x6a8a6a];
  for (const [x0, z0, x1, z1, y] of [[-7.7, -15.4, 3.7, -11.4, 2.9], [-7.7, -11.6, 3.7, -7.4, 3.2], [-7.7, -7.2, 3.7, -9.6, 4.2]]) {
    const at = (t) => [x0 + (x1 - x0) * t, y - 0.36 * 4 * t * (1 - t), z0 + (z1 - z0) * t], rot = -Math.atan2(z1 - z0, x1 - x0); for (let k = 0; k < 16; k++) C.B.add('black', rod(...at(k / 16), ...at((k + 1) / 16), 0.006, 4), rgb(0xc8c0b0));
    for (let t = 0.07; t < 0.92;) { const w = 0.35 + r() * 0.55, h = w > 0.6 ? 0.9 + r() * 0.3 : 0.5 + r() * 0.3, p = at(t + w / 26), col = shade(pick(r, cols), 0.9 + r() * 0.2), g = new THREE.PlaneGeometry(w, h, 6, 5), v = g.attributes.position; for (let i = 0; i < v.count; i++) v.setZ(i, Math.sin(v.getX(i) * 9 + t * 20) * 0.035 * (0.5 - v.getY(i) / h)); g.computeVertexNormals(); C.B.add('petal', g.translate(0, -h / 2, 0).rotateY(rot).translate(...p), col); if (h < 0.75 && w > 0.45) for (const s of [-1, 1]) C.B.add('petal', new THREE.PlaneGeometry(0.2, 0.3).rotateZ(s * 0.4).translate(s * (w / 2 + 0.05), -0.16, 0).rotateY(rot).translate(...p), col); for (const s of [-1, 1]) C.B.add('wood', box(0.012, 0.07, 0.02, s * w * 0.4, 0, 0).rotateY(rot).translate(...p), rgb(0xc8a468)); t += w / 12.4 + 0.02 + r() * 0.03; }
  }
}
