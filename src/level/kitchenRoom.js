import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { atlasPlane } from './artKit.js';
import { cellUV } from './kitchenAtlas.js';
import { tileFloorMaterial, parquetMaterial } from './kitchenSurface.js';
import { box, fade, rgb, solid, place, rod, frame, cyl } from './kitchenParts.js';

// ===========================================================================
// Rummet: golv, väggar med riktiga fönsterhål, bröstpanel, bjälktak med
// takfönster, dörrar och gardiner. Väggar och tak kastar skugga, så solen når
// golvet bara där det finns en öppning.
// ===========================================================================

const WHITE = 0xe9e4d8, PANEL = 0xd9d4c4, WALL = 0xb9bfa9, CEIL = 0xf0ebdf;
const PANEL_H = 0.8; // bröstpanelens höjd, strax under fönsterbänkarna
const THICK = 0.3; // väggens tjocklek
const BEAM = 4; // meter mellan takbjälkarna
// Lampornas styrka: tända men svaga på dagen
export const glow = (C, k = 1) => (C.night ? [3.4 * k, 2.5 * k, 1.35 * k] : [1.35 * k, 1.2 * k, 0.95 * k]);

export function addFloors(C, R, tileRect) {
  // Fysik: hela golvet
  solid(C, 22, 0.5, 22, 0, -0.5, 0, 0, 1);
  if (!C.scene) return;
  const Y = 0.0052; // en hårsmån över banans egen yta, som finns kvar i fysiken
  const plane = (x0, x1, z0, z1) => new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, Y, (z0 + z1) / 2);
  const [tx0, tx1, tz0, tz1] = tileRect;
  for (const [g, m] of [[plane(tx0, tx1, tz0, tz1), tileFloorMaterial()], [mergeGeometries([plane(tx1, R.x1, R.z0, R.z1), plane(R.x0, tx1, tz1, R.z1)]), parquetMaterial()]]) {
    const mesh = new THREE.Mesh(g, m);
    mesh.receiveShadow = true;
    C.scene.add(mesh);
  }
  // Tröskellist i mässing mellan klinker och parkett
  C.B.add('brass', box(0.035, 0.005, tz1 - tz0, tx1, 0.007, (tz0 + tz1) / 2), rgb(0xc9a46a));
  C.B.add('brass', box(tx1 - tx0, 0.005, 0.035, (tx0 + tx1) / 2, 0.007, tz1), rgb(0xc9a46a));
}

// Väggyta med hål. holes: [{x, w, h, y}] i väggens egna koordinater, y = underkant (0 = dörr)
export function wallSurface(len, H, holes) {
  const s = new THREE.Shape();
  s.moveTo(-len / 2, 0);
  for (const h of holes.filter((o) => !o.y).sort((a, b) => a.x - b.x)) {
    s.lineTo(h.x - h.w / 2, 0); s.lineTo(h.x - h.w / 2, h.h); s.lineTo(h.x + h.w / 2, h.h); s.lineTo(h.x + h.w / 2, 0);
  }
  s.lineTo(len / 2, 0); s.lineTo(len / 2, H); s.lineTo(-len / 2, H);
  for (const h of holes.filter((o) => o.y)) s.holes.push(rectPath(h.x, h.y + h.h / 2, h.w, h.h));
  return new THREE.ShapeGeometry(s);
}
function rectPath(x, y, w, h) {
  const p = new THREE.Path();
  p.moveTo(x - w / 2, y - h / 2); p.lineTo(x - w / 2, y + h / 2); p.lineTo(x + w / 2, y + h / 2); p.lineTo(x + w / 2, y - h / 2); p.closePath();
  return p;
}

// gaps: dörrhål i södra väggen ut mot altanen, [{x, w, h}] med karmen inräknad
// windows: [{ x, z, rotY, w, h, sill }] i rummets koordinater, skylights: [[x, z]]
export function addRoom(C, R, gaps = [], windows = [], skylights = []) {
  const W = R.x1 - R.x0, D = R.z1 - R.z0, cx = (R.x0 + R.x1) / 2, cz = (R.z0 + R.z1) / 2;
  for (const [hx, hz, x, z] of [[W / 2 + 0.3, 0.15, cx, R.z0 - 0.15], [0.15, D / 2 + 0.3, R.x0 - 0.15, cz], [0.15, D / 2 + 0.3, R.x1 + 0.15, cz]]) {
    solid(C, hx, R.H / 2, hz, x, R.H / 2, z, 0, 0.5);
  }
  // Södra väggen delas runt dörrhålen, med en bit vägg kvar ovanför varje hål
  const cuts = [...gaps].sort((a, b) => a.x - b.x);
  let from = R.x0 - 0.3;
  for (const g of cuts) {
    const a = g.x - g.w / 2 + 0.07, b = g.x + g.w / 2 - 0.07;
    solid(C, (a - from) / 2, R.H / 2, 0.15, (a + from) / 2, R.H / 2, R.z1 + 0.15, 0, 0.5);
    solid(C, (b - a) / 2, (R.H - g.h) / 2, 0.15, g.x, (R.H + g.h) / 2, R.z1 + 0.15, 0, 0.5);
    from = b;
  }
  solid(C, (R.x1 + 0.3 - from) / 2, R.H / 2, 0.15, (R.x1 + 0.3 + from) / 2, R.H / 2, R.z1 + 0.15, 0, 0.5);
  if (!C.B) return;
  const sides = [{ x: cx, z: R.z0, rot: 0, len: W }, { x: cx, z: R.z1, rot: Math.PI, len: W, doors: cuts }, { x: R.x0, z: cz, rot: Math.PI / 2, len: D }, { x: R.x1, z: cz, rot: -Math.PI / 2, len: D }];
  for (const s of sides) {
    const c = Math.cos(s.rot), q = Math.sin(s.rot), along = (x, z) => (x - s.x) * c - (z - s.z) * q;
    const doors = (s.doors ?? []).map((g) => ({ x: along(g.x, s.z), w: g.w, h: g.h })).sort((a, b) => a.x - b.x);
    const wins = windows.filter((w) => Math.abs((w.rotY ?? 0) - s.rot) < 0.01).map((w) => ({ x: along(w.x, w.z), w: w.w, h: w.h, y: w.sill }));
    const at = (key, g, col) => C.B.add(key, place(g, s.x, 0, s.z, s.rot), rgb(col));
    at('wall', wallSurface(s.len, R.H, [...doors, ...wins]), WALL);
    // Bröstpanel, sockel och list, brutna vid dörrhålen
    let a = -s.len / 2;
    for (const h of [...doors, { x: s.len / 2, w: 0 }]) {
      const b = h.x - h.w / 2, L = b - a, m = (a + b) / 2;
      if (L > 0.02) {
        at('panel', box(L, PANEL_H, 0.014, m, PANEL_H / 2, 0.007), PANEL);
        at('paint', box(L, 0.12, 0.026, m, 0.06, 0.013), WHITE);
        at('paint', box(L, 0.035, 0.036, m, PANEL_H, 0.018), WHITE);
      }
      a = h.x + h.w / 2;
    }
    at('paint', box(s.len, 0.08, 0.05, 0, R.H - 0.04, 0.025), WHITE); // taklist
  }

  // Mörkare in mot hörnen: golvet längs väggarna, väggarna upp mot taket och taket ut mot väggen
  const { x0, x1, z0, z1, H } = R, q = 0.02;
  for (const [ax, az, bx, bz, nx, nz] of [[x0, z0, x1, z0, 0, 1], [x1, z1, x0, z1, 0, -1], [x0, z1, x0, z0, 1, 0], [x1, z0, x1, z1, -1, 0]]) {
    const at = (x, z, o, y) => [x + nx * o, y, z + nz * o];
    fade(C, at(ax, az, 0, 0.0104), at(bx, bz, 0, 0.0104), at(bx, bz, 0.9, 0.0104), at(ax, az, 0.9, 0.0104), 0.6);
    fade(C, at(ax, az, q, H - 0.08), at(bx, bz, q, H - 0.08), at(bx, bz, q, H - 0.7), at(ax, az, q, H - 0.7), 0.72);
    fade(C, at(ax, az, 0.05, H - q), at(bx, bz, 0.05, H - q), at(bx, bz, 1.1, H - q), at(ax, az, 1.1, H - q), 0.7);
    fade(C, at(ax, az, q, 0.12), at(bx, bz, q, 0.12), at(bx, bz, q, 0.6), at(ax, az, q, 0.6), 0.8);
  }

  // Taket: hål för takfönstren, bjälkar emellan
  const S = new THREE.Shape(), w = 1.5, d = 2.4, up = 0.34;
  S.moveTo(-W / 2, -D / 2); S.lineTo(W / 2, -D / 2); S.lineTo(W / 2, D / 2); S.lineTo(-W / 2, D / 2);
  for (const [x, z] of skylights) S.holes.push(rectPath(x - cx, z - cz, w, d));
  C.B.add('ceiling', new THREE.ShapeGeometry(S).rotateX(Math.PI / 2).translate(cx, R.H, cz), rgb(CEIL));
  for (let x = R.x0 + BEAM / 2; x < R.x1; x += BEAM) for (let k = 0; k < 4; k++) {
    C.B.add('wood', box(0.17, 0.2, D / 4 - 0.004, x, R.H - 0.1, R.z0 + (k + 0.5) * D / 4), rgb(0x9c8060));
  }
  for (const [x, z] of skylights) {
    for (const e of [-1, 1]) {
      C.B.add('lacquer', box(0.03, up, d + 0.06, x + e * (w / 2 + 0.013), R.H + up / 2 - 0.01, z), rgb(WHITE));
      C.B.add('lacquer', box(w + 0.06, up, 0.03, x, R.H + up / 2 - 0.01, z + e * (d / 2 + 0.013)), rgb(WHITE));
      C.B.add('paint', box(0.05, 0.05, d, x + e * (w / 2 - 0.025), R.H + up, z), rgb(WHITE));
    }
    C.B.add('paint', box(w, 0.05, 0.045, x, R.H + up, z), rgb(WHITE));
    C.B.add('glass', new THREE.PlaneGeometry(w, d).rotateX(Math.PI / 2).translate(x, R.H + up, z), [1, 1, 1]);
  }
  // Infällda spotlights, mitt emellan bjälkarna och aldrig i ett takfönster
  const lamps = [];
  for (let x = R.x0 + BEAM; x < R.x1 - 1; x += BEAM) for (let z = R.z0 + 2; z < R.z1 - 1; z += 4) {
    if (skylights.some(([sx, sz]) => Math.abs(sx - x) < w / 2 + 0.2 && Math.abs(sz - z) < d / 2 + 0.2)) continue;
    C.B.add('lit', cyl(0.04, 0.04, 0.008, x, R.H - 0.012, z, 14), glow(C, 1.1));
    C.B.add('chrome', cyl(0.06, 0.06, 0.006, x, R.H - 0.006, z, 14), rgb(0xdddddd));
    lamps.push([x, z]);
  }
  return lamps;
}

// Ett gardinpar med veck som fördjupas nedåt. at = avstånd från mitten, top = stångens höjd
function curtains(F, at, top) {
  for (const s of [-1, 1]) {
    const g = new THREE.PlaneGeometry(0.46, top - 0.02, 44, 4), p = g.attributes.position, shade = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), t = 0.5 - p.getY(i) / top;
      const fold = Math.sin(x * 62 + Math.sin(x * 9 + s) * 1.6);
      p.setZ(i, fold * (0.022 + t * 0.026) + Math.sin(x * 23 + t * 2) * 0.012 * t);
      p.setX(i, x * (0.94 + t * 0.12));
      const k = 0.5 + 0.5 * Math.pow(fold * 0.5 + 0.5, 0.8); shade.push(k, k * 0.98, k * 0.95); // djupt i vecken når ljuset inte in
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3));
    g.computeVertexNormals();
    const col = rgb(0xd6c9ab);
    F.add('fabric', g.clone().translate(s * at, top / 2, 0.15), col);
    const back = g.toNonIndexed();
    for (const q of [back.attributes.position.array, back.attributes.color.array]) for (let i = 0; i < q.length; i += 9) for (let k = 0; k < 3; k++) [q[i + 3 + k], q[i + 6 + k]] = [q[i + 6 + k], q[i + 3 + k]];
    back.computeVertexNormals();
    F.add('fabric', back.translate(s * at, top / 2, 0.148), col);
  }
}

// Fönster i ett hål i väggen: bågen sitter ytterst, nischen är väggens djup.
// (x, z) på väggen, framsidan inåt rummet (+z i ramen).
export function addWindow(C, { x, z, rotY = 0, w = 1.4, h = 1.2, sill = 1.0, curtains: cloth = false, mullions = 1 }) {
  if (!C.B) return;
  const F = frame(C, x, z, rotY), white = rgb(WHITE), cy = sill + h / 2, t = 0.09, zf = -THICK + 0.07;
  // Nischen
  for (const s of [-1, 1]) F.box('paint', 0.02, h, THICK, s * (w / 2 - 0.01), cy, -THICK / 2, white);
  F.box('paint', w, 0.02, THICK, 0, sill + h - 0.01, -THICK / 2, white);
  F.box('lacquer', w + 0.2, 0.032, THICK + 0.13, 0, sill - 0.004, -THICK / 2 + 0.075, white); // fönsterbänk
  // Foder inåt rummet
  for (const s of [-1, 1]) F.box('paint', t, h + t, 0.024, s * (w / 2 + t / 2), cy + t / 2, 0.012, white);
  F.box('paint', w + t * 2 + 0.05, t + 0.02, 0.032, 0, sill + h + t / 2, 0.016, white);
  // Bågar med spröjs
  const n = mullions + 1, bw = w / n;
  for (let i = 0; i < n; i++) {
    const bx = -w / 2 + (i + 0.5) * bw;
    for (const s of [-1, 1]) {
      F.box('lacquer', 0.055, h, 0.055, bx + s * (bw / 2 - 0.0275), cy, zf, white);
      F.box('lacquer', bw - 0.1, 0.055, 0.055, bx, cy + s * (h / 2 - 0.0275), zf, white);
    }
    F.box('lacquer', bw - 0.1, 0.026, 0.035, bx, sill + h * 0.64, zf, white);
  }
  F.add('glass', new THREE.PlaneGeometry(w, h).translate(0, cy, zf), [1, 1, 1]);
  if (cloth) {
    curtains(F, w / 2 + 0.3, sill + h + 0.3);
    F.add('brass', rod(-w / 2 - 0.6, sill + h + 0.3, 0.15, w / 2 + 0.6, sill + h + 0.3, 0.15, 0.012, 10), rgb(0xb8925a));
    for (const s of [-1, 1]) F.add('brass', new THREE.SphereGeometry(0.024, 12, 8).translate(s * (w / 2 + 0.61), sill + h + 0.3, 0.15), rgb(0xb8925a));
  }
}

// Karm runt ett dörrhål i södra väggen, lika djup som väggen är tjock. w och h är hålets mått.
export function doorFrame(F, w, h) {
  const white = rgb(WHITE), t = 0.07;
  for (const s of [-1, 1]) F.box('lacquer', t, h, 0.4, s * (w / 2 - t / 2), h / 2, -0.12, white);
  F.box('lacquer', w, t, 0.4, 0, h - t / 2, -0.12, white);
  F.box('steel', w, 0.012, 0.36, 0, 0.006, -0.13, rgb(0x9a9a9a));
}

// Glasat dörrblad med gångjärnen i (x, z) i väggens koordinater. flap: hål för en
// husdjurslucka nertill, då är nedre delen en slät panel.
export function addLeaf(F, { x, z, rot = 0, w, h, flap = null, color = WHITE }) {
  const white = rgb(color), st = 0.09, d = 0.045;
  const put = (key, g, col) => F.add(key, place(g, x, 0, z, rot), col);
  put('lacquer', box(st, h, d, st / 2, h / 2, 0), white);
  put('lacquer', box(st, h, d, w - st / 2, h / 2, 0), white);
  put('lacquer', box(w - st * 2, st, d, w / 2, h - st / 2, 0), white);
  let y0 = 0.12;
  if (!flap) put('lacquer', box(w - st * 2, y0, d, w / 2, y0 / 2, 0), white);
  else {
    y0 = 0.85;
    const side = (w - st * 2 - flap.w) / 2;
    for (const s of [-1, 1]) put('lacquer', box(side, y0, d * 0.7, w / 2 + s * (flap.w / 2 + side / 2), y0 / 2, 0), white);
    put('lacquer', box(flap.w, y0 - flap.h, d * 0.7, w / 2, flap.h + (y0 - flap.h) / 2, 0), white);
    put('lacquer', box(w - st * 2, 0.07, d, w / 2, y0, 0), white);
    // Luckans ram i mörk plast och själva luckan uppfälld utåt
    const rim = rgb(0x3a3d42);
    for (const s of [-1, 1]) put('rubber', box(0.025, flap.h, 0.07, w / 2 + s * (flap.w / 2 + 0.0125), flap.h / 2, 0), rim);
    put('rubber', box(flap.w + 0.05, 0.025, 0.07, w / 2, flap.h + 0.0125, 0), rim);
    const sheet = new THREE.PlaneGeometry(flap.w - 0.02, flap.h - 0.02).translate(0, -(flap.h - 0.02) / 2, 0).rotateX(1.3);
    put('glass', sheet.clone().translate(w / 2, flap.h, -0.04), rgb(0x8fa3b0));
    const back = sheet.clone().scale(-1, 1, 1);
    back.computeVertexNormals();
    put('glass', back.translate(w / 2, flap.h, -0.04), rgb(0x8fa3b0));
    put('rubber', box(flap.w - 0.02, 0.012, 0.012, w / 2, flap.h - Math.cos(1.3) * (flap.h - 0.02), -0.04 - Math.sin(1.3) * (flap.h - 0.02)), rim);
  }
  const gw = w - st * 2, gh = h - st - y0, gy = y0 + gh / 2;
  put('glass', new THREE.PlaneGeometry(gw, gh).translate(w / 2, gy, 0), [1, 1, 1]);
  put('glass', new THREE.PlaneGeometry(gw, gh).rotateY(Math.PI).translate(w / 2, gy, 0), [1, 1, 1]);
  put('chrome', box(0.03, 0.2, 0.09, w - st / 2, 1.02, 0), rgb(0xcfcfcf));
}

// Köksdörren ut mot altanen: stängd, med en husdjurslucka i bilhöjd
export function addFlapDoor(C, { x, z, flap }) {
  const F = frame(C, x, z, Math.PI);
  const w = flap.door, h = 2.05, side = (w - flap.w) / 4;
  for (const s of [-1, 1]) F.solid(side, h / 2, 0.025, s * (flap.w / 2 + side), h / 2, -0.03);
  F.solid(flap.w / 2, (h - flap.h) / 2, 0.025, 0, flap.h + (h - flap.h) / 2, -0.03);
  if (!C.B) return;
  doorFrame(F, w + 0.14, h + 0.07);
  addLeaf(F, { x: -w / 2, z: -0.03, w, h, flap, color: 0x8fb7a6 }); // målad köksdörr, lätt att känna igen på håll
}

// Pardörrarna mot altanen står öppna en solig förmiddag. Bladen är uppslagna
// utåt och styr in bilarna mot öppningen.
export function addOpenDoors(C, { x, z, w }) {
  const F = frame(C, x, z, Math.PI);
  const h = 2.1, lw = w / 2;
  const leaves = [{ lx: w / 2, rot: Math.PI / 2 - 0.15 }, { lx: -w / 2, rot: Math.PI / 2 + 0.15 }];
  for (const l of leaves) {
    const dx = Math.cos(l.rot), dz = -Math.sin(l.rot);
    F.solid(lw / 2, h / 2, 0.025, l.lx + dx * lw / 2, h / 2, -0.32 + dz * lw / 2, l.rot);
  }
  if (!C.B) return;
  doorFrame(F, w + 0.14, h + 0.07);
  for (const l of leaves) addLeaf(F, { x: l.lx, z: -0.32, rot: l.rot, w: lw, h: h - 0.02 });
  curtains(F, w / 2 + 0.36, h + 0.29);
  F.add('brass', rod(-w / 2 - 0.7, h + 0.32, 0.16, w / 2 + 0.7, h + 0.32, 0.16, 0.012), rgb(0xb8925a));
}

// Där banans egen list är borttagen för dörrarna sätts innerlisten tillbaka,
// så att öppningen bara leder ut mot väggen och inte in över golvet.
export function addInnerList(C, track, minZ) {
  const { pts, normals, isOpen, N, roadHalf } = track;
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    if (!isOpen[i] || !isOpen[j] || pts[i].z < minZ) continue;
    const off = roadHalf + 0.045;
    const ax = pts[i].x - normals[i].x * off, az = pts[i].z - normals[i].z * off;
    const bx = pts[j].x - normals[j].x * off, bz = pts[j].z - normals[j].z * off;
    const L = Math.hypot(bx - ax, bz - az), rot = Math.atan2(-(bz - az), bx - ax);
    solid(C, L / 2 + 0.02, 0.065, 0.045, (ax + bx) / 2, 0.065, (az + bz) / 2, rot, 0.4);
    if (C.B) C.B.add('paint', place(box(L + 0.04, 0.13, 0.09, 0, 0.065, 0), (ax + bx) / 2, 0, (az + bz) / 2, rot), rgb(i % 2 ? 0xd8b98c : 0xc4a172));
  }
}

export function addRadiator(C, { x, z, rotY = 0, w = 1.2 }) {
  const F = frame(C, x, z, rotY);
  F.solid(w / 2, 0.3, 0.05, 0, 0.42, 0.07);
  if (!C.B) return;
  const white = rgb(WHITE);
  F.box('lacquer', w, 0.6, 0.08, 0, 0.42, 0.07, rgb(0x9b968a));
  for (let i = 0; i < w / 0.05; i++) F.box('lacquer', 0.036, 0.58, 0.022, -w / 2 + 0.025 + i * 0.05, 0.42, 0.118, white);
  F.box('chrome', 0.02, 0.12, 0.02, w / 2 + 0.04, 0.14, 0.06, rgb(0xd0d0d0));
}

export function addFrame(C, { x, y, z, rotY = 0, w, h, art }) {
  if (!C.B) return;
  const F = frame(C, x, z, rotY);
  F.box('paint', w + 0.06, h + 0.06, 0.025, 0, y, 0.0125, rgb(0x2a2420));
  F.add('decal', atlasPlane(w - 0.06, h - 0.06, cellUV(art)).translate(0, y, 0.0265), [1, 1, 1]);
}
