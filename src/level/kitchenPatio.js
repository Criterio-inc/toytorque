import * as THREE from 'three';
import { rng } from './artKit.js';
import { turfMaterial, flatLane } from './gardenGround.js';
import { growLawn } from './gardenGrowth.js';
import { growTrees } from './hoodGrowth.js';
import { addHedges } from './gardenArt.js';
import { addPark } from './gardenPark.js';
import { box, rgb, solid, place } from './kitchenParts.js';
import { wallSurface } from './kitchenRoom.js';
import { addBench, addPlant } from './kitchenFurniture.js';

// ---------------------------------------------------------------------------
// Utanför köket: trädäcket med räcke, husets fasad, gräsmattan, häcken mot
// grannen och träden som syns genom fönstren. Bilen är låg och ser snett uppåt
// genom rutorna, därför är det trädkronorna som betyder mest.
// ---------------------------------------------------------------------------

const LOW = -0.11; // gräsmattan ligger en decimeter under däcket

export function addPatio(C, R, A, gaps, windows) {
  const z0 = R.z1 + 0.3, z1 = z0 + A.depth, cx = (A.x0 + A.x1) / 2, len = A.x1 - A.x0;
  // Räcket håller bilarna kvar på däcket
  const rails = [[A.x0, z0, A.x0, z1], [A.x0, z1, A.x1, z1], [A.x1, z1, A.x1, z0]];
  for (const [ax, az, bx, bz] of rails) {
    const L = Math.hypot(bx - ax, bz - az), rot = Math.atan2(-(bz - az), bx - ax);
    solid(C, L / 2, 0.45, 0.025, (ax + bx) / 2, 0.45, (az + bz) / 2, rot, 0.5);
    if (!C.B) continue;
    const white = rgb(0xdedacd), at = (g) => place(g, (ax + bx) / 2, 0, (az + bz) / 2, rot);
    C.B.add('wood', at(box(L + 0.1, 0.035, 0.12, 0, 0.95, 0)), rgb(0x9a7c58)); // överliggare i lärk
    for (const y of [0.88, 0.1]) C.B.add('paint', at(box(L, 0.07, 0.035, 0, y, 0)), white);
    const posts = Math.max(1, Math.round(L / 1.6)), n = Math.round(L / 0.12);
    for (let k = 0; k <= posts; k++) C.B.add('paint', at(box(0.09, 1.0, 0.09, -L / 2 + (k / posts) * L, 0.43, 0)), white);
    for (let k = 1; k < n; k++) C.B.add('paint', at(box(0.028, 0.74, 0.028, -L / 2 + (k / n) * L, 0.49, 0)), white);
  }
  addBench(C, { x: A.x1 - 0.4, z: z0 + 2.4, rotY: Math.PI / 2, len: 1.4 });
  addPlant(C, { x: A.x1 - 0.5, z: z1 - 0.5, size: 1.3, seed: 3, pot: 0xa85c3a });
  addPlant(C, { x: A.x0 + 0.5, z: z1 - 0.5, size: 1.2, seed: 9, pot: 0xa85c3a });
  addPlant(C, { x: A.x0 + 0.5, z: z0 + 0.5, size: 0.9, seed: 4, pot: 0xa85c3a });
  if (!C.B) return [];

  // Trädäcket: brädor längs huset, 14,5 cm breda med springa, skarvade i sick-sack
  const r = rng(61), n = Math.round(A.depth / 0.145), bw = A.depth / n;
  for (let k = 0; k < n; k++) {
    let x = A.x0;
    while (x < A.x1 - 0.01) {
      let L = Math.min(A.x1 - x, x === A.x0 ? 1.4 + ((k * 1.7) % 2.6) : 4.2); if (A.x1 - x - L < 0.6) L = A.x1 - x;
      const t = 0.8 + r() * 0.35;
      C.B.add('wood', box(L - 0.004, 0.028, bw - 0.007, x + L / 2, -0.009, z0 + (k + 0.5) * bw), [0.32 * t, 0.25 * t, 0.18 * t]);
      x += L;
    }
  }
  C.B.add('rubber', box(len, 0.01, A.depth, cx, -0.035, (z0 + z1) / 2), [0.02, 0.018, 0.015]); // mörkret i springorna
  C.B.add('wood', box(len + 0.04, 0.13, 0.03, cx, -0.06, z1 + 0.02), rgb(0x8a6f50));
  C.B.add('fabric', box(1.5, 0.014, 0.6, A.doors.x, 0.012, z0 + 0.45), rgb(0x6e5a3c)); // dörrmatta

  // Husets utsida: faluröd panel, vita foder runt fönstren, takfot
  const fl = R.x1 - R.x0 + 0.6, south = windows.filter((w) => Math.abs((w.rotY ?? 0) - Math.PI) < 0.01), white = rgb(0xe6e1d5);
  const wall = wallSurface(fl, R.H, [...gaps.map((g) => ({ x: g.x, w: g.w, h: g.h })), ...south.map((w) => ({ x: w.x, w: w.w, h: w.h, y: w.sill }))]);
  { const uv = wall.attributes.uv, P = wall.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, P.getX(i) / 2, P.getY(i) / 2); }
  C.B.add('facade', wall.translate(0, 0, z0), [0.2, 0.03, 0.022]);
  C.B.add('paint', box(fl + 0.8, 0.16, 0.8, 0, R.H + 0.08, z0 + 0.3), rgb(0x3b3835));
  for (const w of south) {
    const cy = w.sill + w.h / 2, t = 0.11;
    for (const s of [-1, 1]) {
      C.B.add('paint', box(t, w.h + t * 2, 0.03, w.x + s * (w.w / 2 + t / 2), cy, z0 + 0.015), white);
      C.B.add('paint', box(w.w, t, 0.03, w.x, cy + s * (w.h / 2 + t / 2), z0 + 0.015), white);
    }
  }
  for (const g of gaps) for (const s of [-1, 1]) C.B.add('paint', box(0.11, g.h + 0.1, 0.03, g.x + s * (g.w / 2 + 0.055), (g.h + 0.1) / 2, z0 + 0.015), white);

  // Trädgården runt huset
  const turf = new THREE.Mesh(flatLane(new THREE.PlaneGeometry(260, 260).rotateX(-Math.PI / 2)), turfMaterial());
  turf.position.y = LOW; turf.receiveShadow = true;
  C.scene.add(turf);
  addPark(C.scene, { radius: 52, h: 23, night: C.night });
  const deck = (x, z) => Math.hypot(Math.max(A.x0 - x, 0, x - A.x1), Math.max(z - z1, 0));
  return [
    ...growLawn(C.scene, { size: 56, roadHalf: 0, ground: () => LOW, roadDist: deck, clip: (x, z) => (z < z0 + 0.1 || deck(x, z) < 0.05 ? -1 : deck(x, z) < 0.3 || z < z0 + 0.4 ? 0.6 : 0), reach: 6.5, thick: [[2.2, 1], [4.2, 0.5], [6.5, 0.2]] }),
    ...addHedges(C.scene, null, null, [{ x: -4, z: 26, y: LOW, w: 38, h: 1.75, d: 0.9 }]),
    // Träden står så att solen från sydväst går fri mot huset
    ...growTrees(C.scene, [[-15, -24, 9, 3.4, 1], [3, -23, 8, 3.2, 2], [12, -26, 11, 4, 3], [-29, -10, 9, 3.3, 4], [29, 9, 9, 3.4, 5], [13, 33, 10, 3.8, 7], [2, 36, 12, 4.3, 8], [-6, 38, 9, 3.6, 9]].map(([x, z, h, s, seed]) => ({ x, y: LOW, z, h, s, seed }))),
  ];
}
