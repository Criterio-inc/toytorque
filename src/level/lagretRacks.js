import * as THREE from 'three';
import { G, groups } from '../core/physics.js';
import { rng, yQuat, box as plainBox } from './artKit.js';
import { box, rgb, place, contact, rod } from './roomKit.js';
import { printPlane } from './lagretAtlas.js';
import { Template } from './lagretLoads.js';

// ---------------------------------------------------------------------------
// Pallställen: hålade blå stolpar, orange bärbalkar med platsmärken, stag,
// påkörningsskydd och gods på varje plan. Kolliderarna är en låda per rad,
// delad där ett fack står öppet i golvplanet (genomfarten).
// ---------------------------------------------------------------------------

const BLUE = 0x24508c, ORANGE = 0xd9641a, YELLOW = 0xe3a912, GREY = 0x8d9195;

/**
 * (cx, cz) är mitten, L längden längs lokal z, rot vridningen. double: två ställ
 * rygg mot rygg, annars ett med fronten mot lokal +x. open: index på fack där
 * golvplanet är tomt och går att köra igenom. sign: gångnummer på gavlarna [vänster, höger].
 */
export function addRackRow(C, S, lib, { id, cx, cz, L, rot = 0, double = true, depth = 1.1, levels = [1.55, 3.05, 4.55], top = 6.2, open = [], seed = 1, signs = null }) {
  const bays = Math.max(1, Math.round(L / 2.7)), bw = L / bays, sides = double ? [-1, 1] : [1];
  const x0 = double ? -(depth + 0.1) : 0, x1 = double ? depth + 0.1 : depth, mx = (x0 + x1) / 2, frames = Array.from({ length: bays + 1 }, (_, k) => -L / 2 + k * bw);
  if (C.world) {
    const body = C.world.createRigidBody(C.RAPIER.RigidBodyDesc.fixed().setTranslation(cx, 0, cz).setRotation(yQuat(rot)));
    const col = (hx, hy, hz, x, y, z) => C.world.createCollider(C.RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setFriction(0.5).setRestitution(0.1).setCollisionGroups(groups(G.WORLD)), body);
    const hx = (x1 - x0) / 2; let run = 0;
    for (let b = 0; b <= bays; b++) {
      if (b < bays && !open.includes(b)) continue;
      if (b > run) col(hx, top / 2, (frames[b] - frames[run]) / 2 + (run === 0 ? 0.075 : 0) + (b === bays ? 0.075 : 0), mx, top / 2, (frames[b] + frames[run]) / 2 + (b === bays ? 0.075 : 0) - (run === 0 ? 0.075 : 0));
      if (b < bays) col(hx, (top - levels[0] + 0.15) / 2, bw / 2, mx, (top + levels[0] - 0.15) / 2, (frames[b] + frames[b + 1]) / 2);
      run = b + 1;
    }
  }
  if (!C.B) return;
  const at = (x, z) => [cx + x * Math.cos(rot) + z * Math.sin(rot), cz - x * Math.sin(rot) + z * Math.cos(rot)];
  const half = (z) => id + (z < 0 ? 'a' : 'b'), add = (key, g, col, z = 0) => C.B.add(`${key}@${half(z)}`, place(g, cx, 0, cz, rot), typeof col === 'number' ? rgb(col) : col);
  const faces = double ? [[-(depth + 0.1), -0.1, -1], [0.1, depth + 0.1, 1]] : [[0, depth, 1]];
  for (const [a, b, s] of faces) {
    const front = s < 0 ? a : b;
    for (const v of frames) {
      for (const u of [a, b]) {
        const o = u === front ? 1 : 0.8; // bakre stolpen står i skugga
        add('upright', box(0.085, top, 0.07, u, top / 2, v), rgb(BLUE).map((k) => k * o), v);
        add('galv', plainBox(0.17, 0.01, 0.14, u, 0.005, v), GREY, v);
        for (const e of [-1, 1]) add('galv', new THREE.CylinderGeometry(0.011, 0.011, 0.028, 6).translate(u + e * 0.062, 0.02, v + 0.045), GREY, v);
      }
      for (let k = 0; k < 6; k++) { const y0 = 0.18 + (k * (top - 0.3)) / 6, y1 = y0 + (top - 0.3) / 6; add('enamel', rod(a, k % 2 ? y1 : y0, v, b, k % 2 ? y0 : y1, v, 0.014, 5), rgb(BLUE).map((c) => c * 0.8), v); }
      for (const y of levels) add('enamel', plainBox(0.058, 0.2, 0.1, front, y - 0.075, v), ORANGE, v); // balkens infästning
    }
    // Bärbalkarna, delade på mitten så att varje halva kan ritas för sig
    for (const y of levels) for (const u of [a, b]) for (const e of [-1, 1]) {
      add('enamel', box(0.045, 0.13, L / 2, u, y - 0.065, (e * L) / 4, 1, 0.006), rgb(ORANGE).map((k) => k * (u === front ? 1 : 0.6)), e);
      if (u === front) add('enamel', plainBox(0.004, 0.022, L / 2, u + s * 0.022, y - 0.065, (e * L) / 4), rgb(0x9c4310), e); // valsad ränna
    }
  }
  // Gavlarna: rejäl balk på två fötter, varningsrand, lastskylt och gångnummer
  for (const e of [-1, 1]) {
    const z = e * (L / 2 + 0.1), w = x1 - x0 + 0.2;
    for (const y of [0.14, 0.32]) add('enamel', box(w, 0.11, 0.09, mx, y, z, 1, 0.02), YELLOW, e);
    for (const x of [x0 - 0.02, x1 + 0.02]) { add('enamel', box(0.11, 0.42, 0.13, x, 0.21, z, 1, 0.012), YELLOW, e); add('galv', plainBox(0.2, 0.01, 0.2, x, 0.005, z), GREY, e); }
    add('print', printPlane('hazard', w * 0.8, 0.085).translate(0, 0.32, 0.047).rotateY(e < 0 ? Math.PI : 0).translate(mx, 0, z), [1, 1, 1], e);
    const plateZ = e * (L / 2 + 0.05), F = (key, W, x, y) => add('print', printPlane(key, W).translate(0, 0, 0.004).rotateY(e < 0 ? Math.PI : 0).translate(x, y, plateZ), [1, 1, 1], e);
    F('load', 0.42, mx, 1.75);
    if (signs) signs.forEach((n, i) => { if (n) F('g' + n, 0.8, mx + (i ? 0.62 : -0.62), 2.6); });
    add('enamel', plainBox(x1 - x0, 0.9, 0.012, mx, 2.6, plateZ - e * 0.012), rgb(0xc9ccca), e);
    add('enamel', plainBox(0.5, 0.36, 0.012, mx, 1.75, plateZ - e * 0.012), rgb(0x2a2d30), e);
  }
  for (const s of sides) { const u = s < 0 ? x0 : x1; for (const v of frames) { add('enamel', box(0.13, 0.4, 0.15, u + s * 0.03, 0.2, v, 1, 0.03), YELLOW, v); } }

  // Godset. Tre små pallar eller två stora i varje fack.
  const r = rng(seed * 977 + 13), tags = Array.from({ length: 12 }, (_, k) => new Template().add('print', printPlane('loc' + k, 0.17)));
  for (const s of sides) {
    const u = s * (double ? depth / 2 + 0.1 : depth / 2), face = rot + (s * Math.PI) / 2;
    for (let b = 0; b < bays; b++) {
      const v = (frames[b] + frames[b + 1]) / 2;
      for (const y of [0, ...levels]) {
        const small = r() < 0.6, n = small ? 3 : 2, near = y < 2, list = lib[(small ? 's' : 'b') + (near ? 1 : 0)];
        for (let k = 0; k < n; k++) {
          const z = v + ((k + 0.5) / n - 0.5) * (bw - 0.12);
          if (y) { const [tx, tz] = at((s < 0 ? x0 : x1) + s * 0.0245, z); S.put(half(v), tags[Math.floor(r() * 12)], tx, y - 0.09, tz, face); }
          if ((!y && open.includes(b)) || r() < (y ? 0.13 : 0.07)) continue; // tom plats
          const [px, pz] = at(u + s * (r() - 0.6) * 0.05, z + (r() - 0.5) * 0.03);
          S.put(half(v), list[Math.floor(r() * list.length)], px, y, pz, face + (r() - 0.5) * 0.03, 0.86 + r() * 0.2);
        }
      }
    }
  }
  // Skugga under stället, delad där genomfarten går
  let run = 0;
  for (let b = 0; b <= bays; b++) { if (b < bays && !open.includes(b)) continue; if (b > run) { const [x, z] = at(mx, (frames[b] + frames[run]) / 2); contact(C, (x1 - x0) / 2, (frames[b] - frames[run]) / 2, x, z, rot, { dark: 0.32, soft: 0.45 }); } if (b < bays) { const [x, z] = at(mx, (frames[b] + frames[b + 1]) / 2); contact(C, (x1 - x0) / 2 - 0.2, bw / 2 - 0.2, x, z, rot, { dark: 0.62, soft: 0.6 }); } run = b + 1; }
}
