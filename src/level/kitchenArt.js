import * as THREE from 'three';
import { G, groups } from '../core/physics.js';
import { rng, canvas, toTex, box, atlasPlane, artCache } from './artKit.js';
import { cellUV } from './kitchenAtlas.js';
import { rugTexture } from './kitchenSurface.js';
import { cyl, rgb, kctx, solid, place, rod, lathe, orient, frame } from './kitchenParts.js';
import { addFloors, notchedWall, addRoom, addWindow, doorFrame, addLeaf, addFlapDoor, addOpenDoors, addPatio, addInnerList, addSunPatch, addRadiator, addFrame } from './kitchenRoom.js';
import { addCounterRun, addTallUnit, addCounterClutter, addIsland, addStool, addTable, addChair, addPendant, addSofa, addArmchair, addCoffeeTable, addTvBench, addBookshelf, addPlant, addDogBed, addBowls, addBench, addStepStool, addBroom, addGroceryBag, addCereal, addBookStack, SAGE, OAK, BRASSC } from './kitchenFurniture.js';

const cached = artCache();

// ---------------------------------------------------------------------------
// Procedurell grafik för köket: kakel- och parkettgolv, bänkskåp med lådor,
// diskho, spis med fläkt, kyl, köksö och frukostbar med barstolar, matbord
// med stolar på en vävd matta, soffhörna, fönster mot trädgården och en
// massa saker på golvet. Allt i riktig skala (meter) och ritat i canvas.
//
// Allt går genom en kontext (kctx). Utan scene byggs bara fysiken, utan
// world bara grafiken. Statisk grafik samlas per material och slås ihop.
// ---------------------------------------------------------------------------

// ===========================================================================
// Banans egna ytor: skärbrädan och bakplåten på hoppet, bokstaplarna under
// ===========================================================================

function addJumpDress(C, track) {
  if (!C.B) return;
  const { pts, normals, N, roadHalf, isGap, dist } = track;
  const hw = roadHalf + 0.01;
  // Hitta glappet och de två ramperna
  let g0 = -1;
  for (let i = 0; i < N; i++) if (!isGap[i] && isGap[(i + 1) % N]) g0 = i;
  if (g0 < 0) return;
  const surf = (key, from, to, col, uvFn) => {
    for (let i = from; i !== to; i = (i + 1) % N) {
      const j = (i + 1) % N;
      if (isGap[i] || isGap[j]) continue;
      const a = pts[i], b = pts[j], na = normals[i], nb = normals[j];
      const ya = a.y + 0.008, yb = b.y + 0.008;
      const P = [
        [a.x + na.x * hw, ya, a.z + na.z * hw], [a.x - na.x * hw, ya, a.z - na.z * hw],
        [b.x - nb.x * hw, yb, b.z - nb.z * hw], [b.x + nb.x * hw, yb, b.z + nb.z * hw],
      ];
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([...P[0], ...P[1], ...P[2], ...P[0], ...P[2], ...P[3]], 3));
      const [u0, v0, u1, v1] = uvFn(i, j);
      g.setAttribute('uv', new THREE.Float32BufferAttribute([u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1], 2));
      C.B.add(key, orient(g, [0, 1, 0]), col);
    }
  };
  // Upp: från där rampen börjar till kanten
  let r0 = g0;
  while (pts[(r0 - 1 + N) % N].y > 0.015) r0 = (r0 - 1 + N) % N;
  const [bu0, bv0, bu1, bv1] = cellUV('board');
  const L0 = dist[g0] - dist[r0];
  surf('overlay', r0, g0, [1, 1, 1], (i, j) => [bu0, bv0 + ((dist[i] - dist[r0]) / L0) * (bv1 - bv0), bu1, bv0 + ((dist[j] - dist[r0]) / L0) * (bv1 - bv0)]);
  // Ner: bakplåt i stål
  let g1 = (g0 + 1) % N;
  while (isGap[g1]) g1 = (g1 + 1) % N;
  let e1 = g1;
  while (pts[(e1 + 1) % N].y > 0.015) e1 = (e1 + 1) % N;
  surf('tray', g1, e1, rgb(0x6d7177), () => [0, 0, 1, 1]);
  // Bakplåtens kant och skärbrädans saftränna som tunna lister
  for (const s of [-1, 1]) {
    for (let i = g1; i !== e1; i = (i + 1) % N) {
      const a = pts[i], b = pts[(i + 1) % N], n = normals[i];
      C.B.add('steel', rod(a.x + n.x * hw * s, a.y + 0.02, a.z + n.z * hw * s, b.x + n.x * hw * s, b.y + 0.02, b.z + n.z * hw * s, 0.012, 6), rgb(0x8a8e94));
    }
  }
  // Sidorna: bokstaplar (horisontella ränder i fast höjd)
  const [su0, sv0, su1, sv1] = cellUV('bookstack');
  const sideRun = (from, to) => {
    for (let i = from; i !== to; i = (i + 1) % N) {
      const j = (i + 1) % N;
      if (isGap[i] || isGap[j]) continue;
      const a = pts[i], b = pts[j];
      if (a.y < 0.012 && b.y < 0.012) continue;
      for (const s of [-1, 1]) {
        const na = normals[i], nb = normals[j], o = hw + 0.004;
        const A = [a.x + na.x * o * s, a.z + na.z * o * s], Bp = [b.x + nb.x * o * s, b.z + nb.z * o * s];
        const vA = sv0 + (a.y / 0.5) * (sv1 - sv0), vB = sv0 + (b.y / 0.5) * (sv1 - sv0);
        const uA = su0 + ((dist[i] % 3) / 3) * (su1 - su0), uB = uA + ((dist[j] - dist[i]) / 3) * (su1 - su0);
        const g = new THREE.BufferGeometry();
        const pos = [A[0], 0, A[1], Bp[0], 0, Bp[1], Bp[0], b.y, Bp[1], A[0], 0, A[1], Bp[0], b.y, Bp[1], A[0], a.y, A[1]];
        const uv = [uA, sv0, uB, sv0, uB, vB, uA, sv0, uB, vB, uA, vA];
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        C.B.add('decal', orient(g, [na.x * s, 0, na.z * s]), [1, 1, 1]);
      }
    }
  };
  sideRun(r0, g0);
  sideRun(g1, e1);
  // Fronterna mot glappet
  for (const [i, dir] of [[g0, 1], [g1, -1]]) {
    const p = pts[i], t = track.tangents[i];
    const g = atlasPlane(hw * 2, p.y, [su0, sv0, su1, sv0 + (p.y / 0.5) * (sv1 - sv0)]);
    g.translate(0, p.y / 2, 0).rotateY(Math.atan2(t.x, t.z) + (dir > 0 ? 0 : Math.PI)).translate(p.x + t.x * 0.004 * dir, 0, p.z + t.z * 0.004 * dir);
    C.B.add('decal', g, [1, 1, 1]);
  }
}

// ===========================================================================
// Lösa saker: frukt, boll, mugg och servettrulle
// ===========================================================================

function looseBody(C, desc, col, mass, spawn, fr = 0.5, rest = 0.3, damp = 0.4) {
  if (!C.world) return null;
  const body = C.world.createRigidBody(C.RAPIER.RigidBodyDesc.dynamic().setTranslation(spawn.x, spawn.y, spawn.z)
    .setRotation(spawn.q || { x: 0, y: 0, z: 0, w: 1 }).setLinearDamping(0.3).setAngularDamping(damp).setCanSleep(true));
  C.world.createCollider(desc.setDensity(0).setMass(mass).setFriction(fr).setRestitution(rest).setCollisionGroups(groups(G.PROP)), body);
  return body;
}

function addFruit(C, { x, z, y0 = 0, kind = 'apple' }) {
  const r = kind === 'orange' ? 0.042 : 0.04;
  const spawn = { x, y: y0 + r + 0.006, z };
  const body = looseBody(C, C.world ? C.RAPIER.ColliderDesc.ball(r) : null, 0, 0.1, spawn, 0.6, 0.35, 0.8);
  let mesh = null;
  if (C.scene) {
    const geo = new THREE.SphereGeometry(r, 16, 12);
    if (kind === 'apple') geo.scale(1, 0.92, 1);
    mesh = new THREE.Mesh(geo, cached('fruit_' + kind, () => new THREE.MeshStandardMaterial({ color: kind === 'orange' ? 0xf28c1a : kind === 'green' ? 0x9ccc3c : 0xd8362b, roughness: kind === 'orange' ? 0.6 : 0.28 })));
    const stem = new THREE.Mesh(cached('stemGeo', () => new THREE.CylinderGeometry(0.003, 0.003, 0.02, 5).translate(0, 0.04, 0)), cached('stemMat', () => new THREE.MeshStandardMaterial({ color: 0x5a3d24 })));
    if (kind !== 'orange') mesh.add(stem);
    mesh.position.set(spawn.x, spawn.y, spawn.z);
    mesh.castShadow = mesh.receiveShadow = true;
    C.scene.add(mesh);
  }
  return { body, mesh, kind: 'ball', spawn };
}

function addToyBall(C, { x, z, y0 = 0, r = 0.11 }) {
  const spawn = { x, y: y0 + r + 0.006, z };
  const body = looseBody(C, C.world ? C.RAPIER.ColliderDesc.ball(r) : null, 0, 0.08, spawn, 0.6, 0.75, 0.4);
  let mesh = null;
  if (C.scene) {
    const tex = cached('ballTex', () => {
      const [c, ctx] = canvas(256, 128);
      const cols = ['#e53935', '#fdd835', '#1e88e5', '#43a047'];
      for (let i = 0; i < 8; i++) { ctx.fillStyle = cols[i % 4]; ctx.fillRect(i * 32, 0, 32, 128); }
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 256, 14); ctx.fillRect(0, 114, 256, 14);
      return toTex(c, { repeat: false });
    });
    mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), cached('ballMat', () => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 })));
    mesh.position.set(spawn.x, spawn.y, spawn.z);
    mesh.castShadow = mesh.receiveShadow = true;
    C.scene.add(mesh);
  }
  return { body, mesh, kind: 'ball', spawn };
}

// Liggande cylinder (pappersmugg, servettrulle)
function addRoll(C, { x, z, y0 = 0, rotY = 0, r = 0.04, len = 0.1, color = 0xffffff, mass = 0.03, cup = false }) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, Math.PI / 2, 'YXZ'));
  const spawn = { x, y: y0 + r + 0.006, z, q: { x: q.x, y: q.y, z: q.z, w: q.w } };
  const body = looseBody(C, C.world ? C.RAPIER.ColliderDesc.cylinder(len / 2, r) : null, 0, mass, spawn, 0.5, 0.2, 1.0);
  let mesh = null;
  if (C.scene) {
    const geo = cup ? new THREE.CylinderGeometry(r, r * 0.72, len, 18, 1, true) : new THREE.CylinderGeometry(r, r, len, 18);
    mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.75, side: cup ? THREE.DoubleSide : THREE.FrontSide }));
    if (cup) {
      const bottom = new THREE.Mesh(new THREE.CircleGeometry(r * 0.72, 16).rotateX(Math.PI / 2).translate(0, -len / 2, 0), mesh.material);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.94, r * 0.86, len * 0.3, 18, 1, true).translate(0, len * 0.05, 0), new THREE.MeshStandardMaterial({ color: 0xe53935, roughness: 0.7, side: THREE.DoubleSide }));
      mesh.add(bottom, band);
    }
    mesh.position.set(spawn.x, spawn.y, spawn.z);
    mesh.quaternion.copy(q);
    mesh.castShadow = mesh.receiveShadow = true;
    C.scene.add(mesh);
  }
  return { body, mesh, kind: 'can', spawn };
}

// ===========================================================================
// Hela köket
// ===========================================================================

export function buildKitchen({ scene, world, RAPIER, track, K }) {
  const C = kctx(scene, world, RAPIER);
  const R = K.ROOM;
  const { NZ, SZ, EX, WX, BAR, DX, SN, SX, ISL } = K;
  const PI = Math.PI;

  // Dörrhålen ut mot altanen (karmen inräknad)
  const A = K.ALTAN;
  const gaps = [{ x: A.doors.x, w: A.doors.w + 0.14, h: 2.17 }, { x: A.flap.x, w: A.flap.door + 0.14, h: 2.12 }];
  addFloors(C, R, [R.x0, 1.0, R.z0, 6.6]);
  addRoom(C, R, gaps);

  // --- norra väggen: bänkskåp, diskho under fönstret, spis med fläkt -------
  const D = 'doors', DR = 'drawers';
  addCounterRun(C, {
    x: -14.1, z: R.z0,
    segs: [
      { w: 0.6, kind: 'corner' }, { w: 0.8, kind: D }, { w: 0.6, kind: DR }, { w: 0.8, kind: D }, { w: 0.6, kind: DR },
      { w: 1.0, kind: 'sink' }, { w: 0.6, kind: 'dish' }, { w: 0.8, kind: D }, { w: 0.6, kind: DR },
      { w: 0.6, kind: DR }, { w: 0.6, kind: 'stove' }, { w: 0.6, kind: DR }, { w: 0.8, kind: D }, { w: 0.6, kind: DR },
      { w: 0.8, kind: D }, { w: 0.6, kind: DR }, { w: 0.8, kind: D },
    ],
    skipUpper: [5, 6],
  });
  // Västra väggen: bänk med mikro och kaffe (fortsättning på L:et)
  addCounterRun(C, {
    x: R.x0, z: -9.9, rotY: PI / 2,
    segs: [{ w: 0.8, kind: D }, { w: 0.6, kind: DR }, { w: 0.8, kind: D }, { w: 0.6, kind: DR }, { w: 0.8, kind: D }, { w: 0.6, kind: DR }, { w: 0.8, kind: D }, { w: 0.6, kind: DR }, { w: 0.8, kind: D }, { w: 0.6, kind: DR }],
    skipUpper: [3, 4, 5],
  });
  // Högskåp och kyl efter bänkraden
  addTallUnit(C, { x: -7.9, z: R.z0, kind: 'oven' });
  addTallUnit(C, { x: -7.3, z: R.z0, kind: 'pantry' });
  addTallUnit(C, { x: -6.63, z: R.z0, w: 0.72, kind: 'fridge' });
  addWindow(C, { x: -16.1, z: R.z0, w: 1.6, h: 1.1, sill: 1.05, mullions: 1 });
  addWindow(C, { x: R.x0, z: -9.6, rotY: PI / 2, w: 1.2, h: 1.0, sill: 1.1, mullions: 1 });

  addCounterClutter(C, {
    x: -14.1, z: R.z0,
    items: [
      { kind: 'jars', at: -5.0, d: 0.18 }, { kind: 'bread', at: -4.3 }, { kind: 'board', at: -3.5 }, { kind: 'knives', at: -3.0, d: 0.15 },
      { kind: 'rack', at: -1.2 }, { kind: 'plant', at: -0.4, d: 0.12, seed: 2 }, { kind: 'bottles', at: 0.4, d: 0.16 },
      { kind: 'kettle', at: 2.2 }, { kind: 'bowl', at: 3.2, seed: 4 }, { kind: 'toaster', at: 4.2 }, { kind: 'jars', at: 5.0, d: 0.16 },
    ],
  });
  addCounterClutter(C, { x: R.x0, z: -9.9, rotY: PI / 2, items: [{ kind: 'micro', at: -1.4, d: 0.3 }, { kind: 'coffee', at: 0.6 }, { kind: 'plant', at: 2.4, seed: 8 }, { kind: 'board', at: -2.9 }] });

  // --- norra väggens matsalsdel: fönster, element, bokhylla med kokböcker ---
  for (const wx of [2.2, 10.8]) {
    addWindow(C, { x: wx, z: R.z0, w: 2.2, h: 1.45, sill: 0.85, mullions: 2, curtains: true });
    addRadiator(C, { x: wx, z: R.z0, w: 1.8 });
  }
  addBookshelf(C, { x: 6.5, z: R.z0, w: 1.8, h: 1.9 });
  addFrame(C, { x: 15.0, y: 1.55, z: R.z0, w: 0.6, h: 0.75, art: 'art2' });
  addFrame(C, { x: 16.2, y: 1.4, z: R.z0, w: 0.45, h: 0.55, art: 'art3' });
  addFrame(C, { x: -1.6, y: 1.6, z: R.z0, w: 0.5, h: 0.62, art: 'art1' });
  if (C.B) C.B.add('decal', place(atlasPlane(0.34, 0.34, cellUV('wallclock')).translate(0, 1.95, 0.02), -2.8, 0, R.z0, 0), [1, 1, 1]);
  // Hoppet: kokböcker utdragna ur hyllan, trappstegen bredvid kanten
  addStepStool(C, { x: K.jump.lip + 0.3, z: NZ + track.roadHalf + 0.62, rotY: 0.2 });
  addBookStack(C, { x: K.jump.lip - 1.2, z: NZ + track.roadHalf + 0.4, rotY: 0.4, n: 6, seed: 2 });
  addBookStack(C, { x: K.jump.lip + 1.4, z: NZ + track.roadHalf + 0.45, rotY: -0.3, n: 3, seed: 5 });
  if (C.B) C.B.add('wood', place(box(0.42, 0.02, 0.3, 0, 0, 0).rotateX(-1.05).translate(0, 0.16, 0.06), K.jump.lip + 0.3, 0, NZ + track.roadHalf + 0.88, 0.2), rgb(0xd8b07a));
  addJumpDress(C, track);

  // --- östra väggen: dörr ut mot hallen, tavla ---------------------------
  if (C.B) {
    const F = frame(C, R.x1, -9.0, -PI / 2);
    F.box('lacquer', 1.0, 2.1, 0.04, 0, 1.05, 0.02, rgb(0xf3f1ec));
    F.box('lacquer', 1.16, 0.08, 0.06, 0, 2.14, 0.03, rgb(0xf6f4ef));
    for (const s of [-1, 1]) F.box('lacquer', 0.08, 2.1, 0.06, s * 0.54, 1.05, 0.03, rgb(0xf6f4ef));
    F.box('brass', 0.14, 0.025, 0.05, -0.36, 1.02, 0.06, rgb(BRASSC));
    F.box('lacquer', 0.8, 0.8, 0.012, 0, 1.45, 0.045, rgb(0xeae7e0));
    F.box('lacquer', 0.8, 0.7, 0.012, 0, 0.55, 0.045, rgb(0xeae7e0));
  }
  addFrame(C, { x: R.x1, y: 1.5, z: 6.2, rotY: -PI / 2, w: 0.9, h: 0.7, art: 'art2' });
  addWindow(C, { x: R.x1, z: 9.8, rotY: -PI / 2, w: 1.6, h: 1.4, sill: 0.85, mullions: 1, curtains: true });

  // --- frukostbaren vid östra mittgången: barbord och tre barstolar --------
  {
    const bx = 10.5, bz = BAR - track.roadHalf - 2.0;
    const F = frame(C, bx, bz, 0);
    F.solid(1.3, 0.02, 0.32, 0, 1.03, 0);
    for (const s of [-1, 1]) F.solid(0.03, 0.5, 0.25, s * 1.15, 0.5, 0);
    if (C.B) {
      F.box('wood', 2.6, 0.04, 0.64, 0, 1.03, 0, rgb(0xe8c99c));
      for (const s of [-1, 1]) {
        F.box('steel', 0.04, 1.01, 0.04, s * 1.15, 0.505, 0, rgb(0x2b2d31));
        F.box('steel', 0.06, 0.02, 0.5, s * 1.15, 0.01, 0, rgb(0x2b2d31));
        F.box('steel', 0.04, 0.03, 0.5, s * 1.15, 0.99, 0, rgb(0x2b2d31));
      }
      F.box('steel', 2.3, 0.03, 0.03, 0, 0.3, 0, rgb(0x2b2d31));
    }
    addCounterClutter(C, { x: bx, z: bz, rotY: 0, items: [{ kind: 'bowl', at: -0.6, d: 0, seed: 9 }, { kind: 'coffee', at: 0.7, d: 0.0 }] });
    for (const k of [-0.8, 0, 0.8]) addStool(C, { x: bx + k, z: BAR - track.roadHalf - 0.62 - (k === 0 ? 0 : 0.12), seat: 0.76, rotY: k * 0.3 });
    addPendant(C, { x: bx - 0.7, z: bz, y: 1.75, color: 0xc49a5a, r: 0.14 });
    addPendant(C, { x: bx + 0.7, z: bz, y: 1.75, color: 0xc49a5a, r: 0.14 });
  }
  addPlant(C, { x: 15.6, z: -6.2, size: 1.2, seed: 4 });
  addDogBed(C, { x: 7.0, z: -7.4, rotY: 0.3 });
  addGroceryBag(C, { x: 13.4, z: -8.6, rotY: -0.4, seed: 2 });
  addGroceryBag(C, { x: 13.8, z: -8.2, rotY: 0.6, seed: 5 });

  // --- matsalen: bordet över gången, stolar dragna ut, mattan --------------
  const T = K.table;
  addTable(C, { x: T.x, z: T.z, len: T.len, depth: T.depth, h: T.h });
  const legOut = T.len / 2 - 0.08; // 1,62 m
  // Gavelstolar
  addChair(C, { x: T.x - T.len / 2 - 0.42, z: T.z + 0.05, rotY: PI / 2 + 0.08 });
  addChair(C, { x: T.x + T.len / 2 + 0.42, z: T.z - 0.06, rotY: -PI / 2 - 0.1, color: 0x2b2b2b, paint: true });
  // Utdragna stolar på båda sidor om gången (benen blir porten in under bordet)
  addChair(C, { x: T.x - legOut - 0.36, z: T.z - T.depth / 2 - 0.5, rotY: PI + 0.35 });
  addChair(C, { x: T.x + legOut + 0.38, z: T.z - T.depth / 2 - 0.55, rotY: PI - 0.4, color: 0x2b2b2b, paint: true });
  addChair(C, { x: T.x - legOut - 0.38, z: T.z + T.depth / 2 + 0.55, rotY: 0.4, color: 0x2b2b2b, paint: true });
  addChair(C, { x: T.x + legOut + 0.36, z: T.z + T.depth / 2 + 0.5, rotY: -0.3 });
  for (const k of [-1.1, 0, 1.1]) addPendant(C, { x: T.x + k, z: T.z, y: 1.55, color: 0x3d4a45, r: 0.2 });
  // Barnstol vid bordets västra hörn
  {
    const F = frame(C, T.x - legOut - 1.25, T.z + 0.9, 0.5);
    F.solid(0.22, 0.4, 0.22, 0, 0.4, 0);
    if (C.B) {
      const w = rgb(0xf3f1ec);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) F.add('lacquer', rod(sx * 0.15, 0.55, sz * 0.13, sx * 0.24, 0, sz * 0.22, 0.016), w);
      F.box('lacquer', 0.34, 0.03, 0.32, 0, 0.56, 0, w);
      F.box('lacquer', 0.34, 0.32, 0.03, 0, 0.73, -0.15, w);
      F.box('wood', 0.4, 0.025, 0.2, 0, 0.78, 0.2, rgb(0xd7b07c));
    }
  }

  // Mattan under bordet (lite lägre grepp än parketten)
  const rug = { x: T.x, z: T.z, w: 4.8, d: 3.4 };
  if (C.world) {
    const col = solid(C, rug.w / 2, 0.003, rug.d / 2, rug.x, 0.003, rug.z, 0, 0.9);
    world.__surfaces ||= new Map();
    world.__surfaces.set(col.handle, { grip: 0.88 });
  }
  if (C.scene) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(rug.w, rug.d).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: rugTexture(), roughness: 0.96, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -2 })
    );
    m.position.set(rug.x, 0.0075, rug.z);
    m.receiveShadow = true;
    scene.add(m);
  }

  // --- vardagsrummet i sydost: soffa, tv, fåtölj, bokhylla ---------------
  addSofa(C, { x: 13.2, z: 8.9, rotY: PI });
  addCoffeeTable(C, { x: 13.2, z: 6.9 });
  addTvBench(C, { x: 13.2, z: 3.0, rotY: 0 });
  addArmchair(C, { x: 17.2, z: 6.4, rotY: -PI / 2 - 0.3 });
  addBookshelf(C, { x: R.x1, z: 2.6, rotY: -PI / 2, w: 1.6, h: 2.0 });
  addPlant(C, { x: 18.9, z: 12.9, size: 1.35, seed: 9, pot: 0x6f7f6a });
  addPlant(C, { x: 8.6, z: 2.2, size: 0.9, seed: 12 });
  {
    // Golvlampa
    const F = frame(C, 18.6, 8.6, 0);
    F.solid(0.14, 0.02, 0.14, 0, 0.02, 0);
    F.solid(0.02, 0.8, 0.02, 0, 0.8, 0);
    if (C.B) {
      F.add('black', cyl(0.14, 0.15, 0.03, 0, 0, 0, 18), rgb(0x1e1e1e));
      F.add('black', rod(0, 0.03, 0, 0, 1.5, 0, 0.012), rgb(0x1e1e1e));
      F.add('fabric', lathe([[0.12, 0], [0.18, 0], [0.13, 0.26], [0.09, 0.26]], 0, 1.42, 0, 20), rgb(0xf1e6cf));
      F.add('lit', new THREE.SphereGeometry(0.04, 10, 8).translate(0, 1.5, 0), [2, 1.8, 1.4]);
    }
  }
  if (C.scene) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 2.6).rotateX(-Math.PI / 2),
      cached('livingRug', () => new THREE.MeshStandardMaterial({ color: 0xd9d2c4, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -2 }))
    );
    m.position.set(13.2, 0.0075, 6.6);
    m.receiveShadow = true;
    scene.add(m);
  }

  // --- södra väggen: altandörrar, fönster, husdjurshörnan -------------------
  addOpenDoors(C, { x: A.doors.x, z: R.z1, w: A.doors.w });
  addFlapDoor(C, { x: A.flap.x, z: R.z1, flap: A.flap });
  addPatio(C, R, A, gaps);
  if (!track.freeRoam) addInnerList(C, track, 8); // öppen bana: ingen list att ersätta
  addWindow(C, { x: -4.0, z: R.z1, rotY: PI, w: 1.8, h: 1.4, sill: 0.85, mullions: 1, curtains: true });
  addWindow(C, { x: 6.0, z: R.z1, rotY: PI, w: 1.8, h: 1.4, sill: 0.85, mullions: 1, curtains: true });
  addRadiator(C, { x: -4.0, z: R.z1, rotY: PI, w: 1.4 });
  addRadiator(C, { x: 6.0, z: R.z1, rotY: PI, w: 1.4 });
  addFrame(C, { x: 1.0, y: 1.5, z: R.z1, rotY: PI, w: 0.7, h: 0.9, art: 'art1' });
  addSunPatch(C, { x0: -14.0, x1: -10.8, z0: 8.6, z1: R.z1, skew: 1.4 });
  addSunPatch(C, { x0: -5.0, x1: -3.0, z0: 10.2, z1: R.z1 - 0.3, skew: 0.8 });
  addSunPatch(C, { x0: 5.0, x1: 7.0, z0: 10.2, z1: R.z1 - 0.3, skew: 0.8 });
  const spill = K.spill;
  addBowls(C, { x: (spill.x0 + spill.x1) / 2 + 0.6, z: R.z1 - 0.45, rotY: PI });
  addPlant(C, { x: R.x0 + 0.55, z: R.z1 - 0.55, size: 1.25, seed: 6 });
  addBench(C, { x: -16.0, z: R.z1 - 0.3, len: 1.4 });

  // Vattenpölen från vattenskålen: halt golv rakt över vägen
  {
    const len = spill.x1 - spill.x0, cx = (spill.x0 + spill.x1) / 2;
    if (C.world) {
      const col = solid(C, len / 2, 0.003, track.roadHalf - 0.05, cx, 0.003, SZ, 0, 0.3);
      world.__surfaces ||= new Map();
      world.__surfaces.set(col.handle, { grip: 0.55 });
    }
    if (C.B) {
      const shape = new THREE.Shape();
      const r = rng(77);
      const n = 26;
      for (let k = 0; k <= n; k++) {
        const a = (k / n) * Math.PI * 2;
        const rr = 1 + (r() - 0.5) * 0.25;
        const px = Math.cos(a) * (len / 2) * rr, pz = Math.sin(a) * (track.roadHalf + 0.25) * rr;
        if (k === 0) shape.moveTo(px, pz); else shape.lineTo(px, pz);
      }
      const g = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(cx, 0.0085, SZ + 0.15);
      C.B.add('water', g, rgb(0xcfe6f5));
      // Strimma från skålen
      C.B.add('water', new THREE.PlaneGeometry(0.35, 1.4).rotateX(-Math.PI / 2).translate(cx + 0.5, 0.0085, R.z1 - 1.0), rgb(0xcfe6f5));
    }
  }

  // --- västra väggens södra del: skänk med kaffehörna, tavlor --------------
  {
    const F = frame(C, R.x0, 0.0, PI / 2);
    F.solid(0.9, 0.4, 0.23, 0, 0.4, 0.23);
    if (C.B) {
      F.box('lacquer', 1.8, 0.7, 0.45, 0, 0.45, 0.225, rgb(SAGE));
      F.box('wood', 1.84, 0.03, 0.47, 0, 0.815, 0.235, rgb(OAK));
      for (const s of [-1, 1]) for (const zz of [0.05, 0.4]) F.add('wood', cyl(0.02, 0.016, 0.1, s * 0.82, 0, zz, 8), rgb(0x6b4a2f));
      for (const k of [-0.45, 0.45]) F.box('brass', 0.012, 0.12, 0.02, k + 0.38 * Math.sign(-k), 0.55, 0.46, rgb(BRASSC));
    }
    addCounterClutter(C, { x: R.x0, z: 0, rotY: PI / 2, items: [{ kind: 'plant', at: -0.6, d: 0.22, seed: 14 }, { kind: 'bowl', at: 0.4, d: 0.22, seed: 15 }] });
    addFrame(C, { x: R.x0, y: 1.5, z: -0.5, rotY: PI / 2, w: 0.7, h: 0.9, art: 'art3' });
    addFrame(C, { x: R.x0, y: 1.45, z: 0.6, rotY: PI / 2, w: 0.5, h: 0.6, art: 'art1' });
  }
  addWindow(C, { x: R.x0, z: 8.5, rotY: PI / 2, w: 1.6, h: 1.4, sill: 0.85, mullions: 1, curtains: true });
  addRadiator(C, { x: R.x0, z: 8.5, rotY: PI / 2, w: 1.4 });

  // --- köksön i fickan mellan gångarna, med barstolar ----------------------
  const IX = (WX + SX) / 2 + 0.6, IZ = 0;
  addIsland(C, { x: IX, z: IZ - 0.1, rotY: 0, len: 3.2 });
  for (const k of [-1.0, 0, 1.0]) addStool(C, { x: IX + k, z: IZ + 1.25 + (k === 0 ? 0.45 : 0), rotY: k * 0.5 });
  addCounterClutter(C, { x: IX, z: IZ - 0.1, rotY: 0, items: [{ kind: 'bowl', at: 0.8, d: 0.0, seed: 21 }, { kind: 'board', at: -0.5, d: 0.05 }, { kind: 'plant', at: -1.2, d: -0.1, seed: 22 }] });
  for (const k of [-0.9, 0, 0.9]) addPendant(C, { x: IX + k, z: IZ - 0.05, y: 1.7, color: 0xe9e3d6, r: 0.13 });

  // --- golvet i kökets mitt och mittfältet -----------------------------------
  addBroom(C, { x: -5.85, z: R.z0 + 0.72, rotY: 0, lean: 0.12 });
  addCereal(C, { x: -9.4, z: -6.9, rotY: 0.7 });
  addGroceryBag(C, { x: -3.0, z: -8.3, rotY: 0.3, seed: 7 });
  addGroceryBag(C, { x: -2.6, z: -8.6, rotY: -0.5, seed: 8 });
  addPlant(C, { x: -1.0, z: -6.0, size: 1.3, seed: 3 });
  addBench(C, { x: -1.0, z: 7.5, rotY: PI / 2, len: 1.5 });
  addDogBed(C, { x: -1.2, z: 1.3, rotY: -0.4 });
  addPlant(C, { x: -16.8, z: -1.6, size: 0.8, seed: 17 });

  // Öppen hylla som rumsavdelare mellan köket och mittfältet
  {
    const F = frame(C, -1.2, -7.6, PI / 2);
    const w = 2.8, h = 1.5, d = 0.4;
    F.solid(w / 2, h / 2, d / 2, 0, h / 2, 0);
    if (C.B) {
      const col = rgb(0xf3efe6);
      for (let k = 0; k <= 4; k++) F.box('lacquer', 0.025, h, d, -w / 2 + k * (w / 4), h / 2, 0, col);
      for (let k = 0; k <= 4; k++) F.box('lacquer', w, 0.025, d, 0, 0.04 + k * ((h - 0.06) / 4), 0, col);
      const r = rng(31);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        const cx = -w / 2 + (i + 0.5) * (w / 4), cy = 0.055 + j * ((h - 0.06) / 4);
        const kind = r();
        if (kind < 0.35) F.add('fabric', box(0.6, 0.3, 0.34, cx, cy + 0.15, 0), rgb([0xc9b58f, 0x9fb3a0, 0xd9a07a][j % 3]));
        else if (kind < 0.7) for (const s of [-1, 1]) F.add('decal', atlasPlane(0.62, 0.3, cellUV('spines')).rotateY(s < 0 ? Math.PI : 0).translate(cx, cy + 0.16, s * 0.16), [1, 1, 1]);
        else F.add('ceramic', lathe([[0, 0], [0.08, 0], [0.12, 0.12], [0.06, 0.26], [0.04, 0.3]], cx, cy, 0, 16), rgb([0x2f4660, 0xd9643e, 0xe8e2d6][i % 3]));
      }
    }
  }
  // Barnhörna i mittfältet: litet bord med två pallar, leksakslåda
  {
    const F = frame(C, -1.0, 4.6, 0.2);
    F.solid(0.35, 0.25, 0.3, 0, 0.25, 0);
    if (C.B) {
      F.box('lacquer', 0.7, 0.03, 0.6, 0, 0.5, 0, rgb(0xf3efe6));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) F.add('wood', cyl(0.02, 0.02, 0.485, sx * 0.3, 0, sz * 0.25, 8), rgb(0xd7b07c));
      F.add('decal', atlasPlane(0.24, 0.24, cellUV('drawing')).rotateX(-Math.PI / 2).translate(0.1, 0.517, 0), [1, 1, 1]);
    }
    for (const [lx, lz, col] of [[-0.6, 0.1, 0xe8b64a], [0.6, -0.1, 0x7fae8c]]) {
      const [wx, wz] = F.at(lx, lz);
      const G2 = frame(C, wx, wz, 0.3);
      G2.solid(0.15, 0.15, 0.15, 0, 0.15, 0);
      if (C.B) {
        G2.add('lacquer', cyl(0.15, 0.15, 0.03, 0, 0.27, 0, 18), rgb(col));
        for (let k = 0; k < 3; k++) { const a = k * 2.1; G2.add('wood', cyl(0.015, 0.015, 0.27, Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1, 6), rgb(0xd7b07c)); }
      }
    }
    const T2 = frame(C, 0.8, -2.0, -0.3);
    T2.solid(0.35, 0.22, 0.25, 0, 0.22, 0);
    if (C.B) {
      T2.box('lacquer', 0.7, 0.44, 0.5, 0, 0.22, 0, rgb(0xd9643e));
      T2.box('lacquer', 0.72, 0.04, 0.52, 0, 0.46, -0.02, rgb(0xe8b64a));
      for (let k = 0; k < 4; k++) T2.add('lacquer', box(0.09, 0.09, 0.09, -0.5 + k * 0.12, 0.045, 0.4 + (k % 2) * 0.1).rotateY(k), rgb([0xe53935, 0x1e88e5, 0xfdd835, 0x43a047][k]));
    }
    const L2 = frame(C, -2.6, -3.2, 0);
    L2.solid(0.22, 0.2, 0.22, 0, 0.2, 0);
    if (C.B) {
      L2.add('fabric', lathe([[0, 0], [0.2, 0], [0.23, 0.4], [0.21, 0.4], [0.18, 0.02], [0, 0.02]], 0, 0, 0, 18), rgb(0xd9cdb8));
      L2.add('fabric', new THREE.SphereGeometry(0.2, 10, 6).scale(1, 0.3, 1).translate(0, 0.4, 0), rgb(0x9fb3c9));
    }
  }

  C.B?.flush(C.scene);

  // --- lösa saker vid vägkanten ----------------------------------------------
  const loose = [];
  const edge = (px, pz, side, inset = 0.35) => {
    const i = track.nearest(px, pz).index;
    return track.poseAt(i, side * (track.roadHalf - inset));
  };
  const fruit = [['apple', 6, NZ, -1], ['orange', -13.0, SN, 1], ['green', -12.6, SN, 1], ['orange', 12.6, BAR, 1]];
  for (const [kind, px, pz, side] of fruit) { const p = edge(px, pz, side); loose.push(addFruit(C, { x: p.x, z: p.z, y0: p.y, kind })); }
  { const p = edge(-14.5, ISL, -1, 0.3); loose.push(addToyBall(C, { x: p.x, z: p.z, y0: p.y })); }
  { const p = edge(-2.5, SZ, -1, 0.3); loose.push(addRoll(C, { x: p.x, z: p.z, y0: p.y, rotY: 0.6, r: 0.04, len: 0.1, color: 0xf6f3ea, cup: true })); }
  { const p = edge(EX, -6.5, 1, 0.3); loose.push(addRoll(C, { x: p.x, z: p.z, y0: p.y, rotY: 1.2, r: 0.025, len: 0.22, color: 0xe9e0cf })); }
  void ISL;
  return loose.filter((p) => p && p.body);
}
