import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { G, groups } from '../core/physics.js';
import { yQuat, softBox, cyl as kitCyl } from './artKit.js';

// ---------------------------------------------------------------------------
// Byggdelar för inomhusbanorna: kontexten (grafik och fysik), samlingen per
// material och små geometrier i meter. Alla lådor har fasade kanter.
// Banan skickar med sin materialtabell (surfaceKit.js plus banans egna).
// ---------------------------------------------------------------------------

export const box = softBox;
// Dynor och stoppning: stor rundning
export const pad = (w, h, d, x, y, z, r = 0.05) => softBox(w, h, d, x, y, z, 1, Math.min(r, Math.min(w, h, d) * 0.42));
export const cyl = (rt, rb, h, x, y, z, seg = 16) => kitCyl(rt, rb, h, x, y, z, seg);
const _c = new THREE.Color();
export const rgb = (hex) => { _c.set(hex); return [_c.r, _c.g, _c.b]; };

// ===========================================================================
// Kontext, batch och kolliderare
// ===========================================================================

export function roomCtx(scene, world, RAPIER, materials, night = false) {
  const B = scene ? new Batch(materials) : null;
  if (B) B.night = night;
  return {
    night,
    scene, world, RAPIER,
    B,
    body: world ? world.createRigidBody(RAPIER.RigidBodyDesc.fixed()) : null,
  };
}

// Mjuk markskugga som räknas en gång i stället för varje bildruta: mörkast mitt under
// saken och borta en bit utanför. Färgen multipliceras med golvet.
const strip3 = (h, m) => [-h - m, -h, h, h + m];
export function contact(C, hx, hz, x, z, rotY = 0, { dark = 0.5, soft = 0.12, y = 0.0105 } = {}) {
  if (!C.B) return;
  const X = strip3(Math.max(0.005, hx - soft * 0.3), soft), Z = strip3(Math.max(0.005, hz - soft * 0.3), soft), P = [], K = [], I = [];
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { P.push(X[i], y, Z[j]); const k = i % 3 && j % 3 ? dark : 1; K.push(k, k, k); }
  // Hörnen delas så att de tonar runt, inte över diagonalen
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const a = j * 4 + i, b = a + 1, c = a + 5, d = a + 4; if ((i === 0 && j === 0) || (i === 2 && j === 2)) I.push(a, d, c, a, c, b); else I.push(a, d, b, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); g.computeVertexNormals();
  C.B.add('contact', place(g, x, 0, z, rotY));
}
// En yta som tonar från mörk (kanten a-b) till ingenting (kanten c-d), längs väggar och tak
export function fade(C, a, b, c, d, dark) {
  if (!C.B) return;
  const g = new THREE.BufferGeometry(), k = [dark, dark, dark], o = [1, 1, 1];
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute([...k, ...k, ...o, ...k, ...o, ...o], 3));
  C.B.add('contact', g);
}

export function solid(C, hx, hy, hz, x, y, z, rotY = 0, friction = 0.6) {
  // Allt fast som står på golvet eller svävar strax över det skuggar golvet under sig
  const low = y - hy;
  if (C.B && y + hy > 0.03 && low < 0.9 && hx < 12 && hz < 12) contact(C, hx, hz, x, z, rotY, { dark: 1 - 0.55 * Math.exp(-Math.max(0, low) * 2.2), soft: 0.13 + Math.max(0, low) * 0.5 });
  if (!C.world) return null;
  return C.world.createCollider(
    C.RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setRotation(yQuat(rotY))
      .setFriction(friction).setRestitution(0.15).setCollisionGroups(groups(G.WORLD)),
    C.body
  );
}

class Batch {
  constructor(materials) { this.materials = materials; this.lists = new Map(); this.pieces = 0; }

  add(key, geo, col = [1, 1, 1]) {
    if (key === 'wood' || key === 'block') col = this.grain(geo, col);
    // Rumsbanor (roomPlan.js): lampljuset räknas in i färgen och varje rum blir en egen del
    const base = key.split('@')[0];
    if (this.zone && key === base) key = this.zone(key, geo);
    const g = geo.index ? geo.toNonIndexed() : geo;
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k) && k !== 'color') g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    const n = g.attributes.position.count;
    if (base === 'contact') { if (!this.lists.has(key)) this.lists.set(key, []); this.lists.get(key).push(g); return; }
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    const arr = new Float32Array(n * 3);
    const own = g.attributes.color?.array; // egen skuggning per hörn (gardinernas veck) multipliceras in
    for (let i = 0; i < n * 3; i++) arr[i] = col[i % 3] * (own ? own[i] : 1);
    if (this.bake && !UNLIT.has(base)) this.bake(g.attributes.position.array, g.attributes.normal.array, arr);
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    g.clearGroups();
    if (!this.lists.has(key)) this.lists.set(key, []);
    this.lists.get(key).push(g);
  }

  // Varje träbit får en egen bit av texturen och en egen ton. Runda ben och pinnar
  // får ådringen på längden.
  grain(geo, col) {
    const uv = geo.attributes.uv; if (!uv) return col;
    const n = ++this.pieces, a = (n * 0.618) % 1, b = (n * 0.387) % 1, q = geo.type === 'CylinderGeometry' && geo.parameters;
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i), v = uv.getY(i);
      if (q) uv.setXY(i, v * q.height + a, u * 6.283 * q.radiusBottom + b); else uv.setXY(i, u + a, v + b);
    }
    const k = 0.88 + ((n * 0.271) % 1) * 0.22;
    return col.map((c) => c * k);
  }

  flush(scene) {
    const lost = [...new Set([...this.lists.keys()].map((k) => k.split('@')[0]))].filter((k) => !this.materials[k]);
    if (lost.length) throw new Error(`Banan saknar material: ${lost.join(', ')}`);
    for (const [key, list] of this.lists) {
      if (!list.length) continue;
      const mesh = new THREE.Mesh(mergeGeometries(list), this.materials[key.split('@')[0]]()); // 'paint@3': egen del av banan, så att det som ligger utanför bild inte ritas
      const kind = key.split('@')[0];
      mesh.castShadow = !NO_SHADOW.has(kind) && !kind.startsWith('road') && !(this.night && (kind === 'wall' || kind === 'ceiling'));
      mesh.receiveShadow = !['lit', 'glass', 'pool', 'contact'].includes(kind);
      mesh.name = 'rum-' + key;
      if (kind === 'contact') mesh.renderOrder = 1; // före pölen, bilarna och glaset
      if (kind === 'glass' || kind === 'water') mesh.renderOrder = 2;
      scene.add(mesh);
    }
    this.lists.clear();
  }
}
const UNLIT = new Set(['lit', 'glass', 'pool', 'water']); // lampljuset räknas inte in i dem
// Väggar och tak ('wall', 'ceiling') kastar skugga: solen kommer bara in genom fönstren
const NO_SHADOW = new Set(['lit', 'glass', 'tile', 'panel', 'facade', 'water', 'ramp', 'tray', 'pool', 'soil', 'contact', 'floor', 'stripe', 'print', 'film', 'strip', 'deck', 'road', 'runner']);

// ===========================================================================
// Geometrihjälp
// ===========================================================================

const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);
const _va = new THREE.Vector3(), _vb = new THREE.Vector3(), _vs = new THREE.Vector3(1, 1, 1);

export function place(geo, x, y, z, rotY = 0) {
  geo.applyMatrix4(_m4.makeRotationY(rotY).setPosition(x, y, z));
  return geo;
}

// Rund stång mellan två punkter
export function rod(ax, ay, az, bx, by, bz, r = 0.01, seg = 6) {
  _va.set(ax, ay, az); _vb.set(bx, by, bz);
  const len = _va.distanceTo(_vb);
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1, false);
  _vb.sub(_va).normalize();
  _q.setFromUnitVectors(_up, _vb);
  _va.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  g.applyMatrix4(_m4.compose(_va, _q, _vs));
  return g;
}

export function lathe(profile, x, y, z, seg = 20) {
  return new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), seg).translate(x, y, z);
}

// Vänd trianglarna (icke-indexerad geometri) så att normalen pekar åt dir
export function orient(g, dir) {
  g.computeVertexNormals();
  const n = g.attributes.normal;
  if (n.getX(0) * dir[0] + n.getY(0) * dir[1] + n.getZ(0) * dir[2] >= 0) return g;
  const p = g.attributes.position.array, u = g.attributes.uv?.array;
  for (let t = 0; t < p.length / 9; t++) {
    for (let k = 0; k < 3; k++) { const a = t * 9 + 3 + k, b = t * 9 + 6 + k; [p[a], p[b]] = [p[b], p[a]]; }
    if (u) for (let k = 0; k < 2; k++) { const a = t * 6 + 2 + k, b = t * 6 + 4 + k; [u[a], u[b]] = [u[b], u[a]]; }
  }
  g.computeVertexNormals();
  return g;
}

// Lokal ram för en möbel: (lx, lz) i möbelns ram, framsidan mot +z.
export function frame(C, x, z, rotY = 0, y0 = 0) {
  const c = Math.cos(rotY), s = Math.sin(rotY);
  const at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  return {
    C, rot: rotY,
    at,
    add(key, geo, col) { if (C.B) C.B.add(key, place(geo, x, y0, z, rotY), col); },
    box(key, w, h, d, lx, ly, lz, col, m = 1) { if (C.B) this.add(key, key === 'fabric' ? pad(w, h, d, lx, ly, lz) : box(w, h, d, lx, ly, lz, m), col); },
    solid(hx, hy, hz, lx, ly, lz, rot = 0, fr = 0.6) {
      const [wx, wz] = at(lx, lz);
      return solid(C, hx, hy, hz, wx, y0 + ly, wz, rotY + rot, fr);
    },
    // Synlig låda som också är fast
    both(key, w, h, d, lx, ly, lz, col, m = 1) {
      this.box(key, w, h, d, lx, ly, lz, col, m);
      this.solid(w / 2, h / 2, d / 2, lx, ly, lz);
    },
  };
}
