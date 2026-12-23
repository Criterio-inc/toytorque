import * as THREE from 'three';
import { G, groups } from '../core/physics.js';

// ---------------------------------------------------------------------------
// Gemensamma småverktyg för banornas art-filer. De låg förut som kopior i
// varje fil (upp till tio stycken av samma funktion), så att en rättning
// måste göras på nio ställen och sällan blev det. Här finns de en gång.
// Allt är byggt i kod: texturer ritas på en canvas, kroppar är lådor och
// cylindrar, och slumpen är seedad så att en bana ser likadan ut varje gång.
// ---------------------------------------------------------------------------

// Seedad slump (mulberry32): samma frö ger samma bana
export function rng(seed = 1) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// En cache per art-fil (nycklarna krockar mellan filer: 'floorTex' finns i tre).
// Material, texturer och geometrier som ligger i cachen delas mellan banor och
// märks som delade: core/game.js kasserar dem aldrig med en gammal bana. Annars
// pollade nästa banas förkompilering ett kasserat material och kastade i en timer.
const markShared = (v) => { if (v && (v.isMaterial || v.isTexture || v.isBufferGeometry)) (v.userData ||= {}).shared = true; };
export function artCache() {
  const cache = new Map();
  return (key, make) => {
    if (!cache.has(key)) {
      const v = make();
      markShared(v);
      if (Array.isArray(v)) v.forEach(markShared);
      cache.set(key, v);
    }
    return cache.get(key);
  };
}

// --- Texturer ----------------------------------------------------------------
export function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

export function toTex(c, { repeat = true, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Textur direkt ur räknade byte (RGBA), sömlös och med mipmappar
export function dataTex(d, w, h, { srgb = false, aniso = 8 } = {}) {
  const t = new THREE.DataTexture(d, w, h);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  return t;
}

// Ytlutning ur en höjdkarta H (0..1). alpha(i) läggs i alfakanalen, oftast grovheten 0..1.
export function reliefTex(H, w, h, strength, alpha = () => 1) {
  const d = new Uint8Array(w * h * 4), at = (x, y) => H[((y + h) % h) * w + ((x + w) % w)];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, dx = (at(x + 1, y) - at(x - 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1);
    d[i * 4] = (-dx / l * 0.5 + 0.5) * 255; d[i * 4 + 1] = (-dy / l * 0.5 + 0.5) * 255; d[i * 4 + 2] = (1 / l * 0.5 + 0.5) * 255; d[i * 4 + 3] = alpha(i) * 255;
  }
  return dataTex(d, w, h);
}

// Ritar fn på nio ställen runt kanterna så att en sömlös textur blir sömlös
export function wrapDraw(w, h, x, y, rad, fn) {
  for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
    if (x + ox + rad < 0 || x + ox - rad > w || y + oy + rad < 0 || y + oy - rad > h) continue;
    fn(x + ox, y + oy);
  }
}

// Mjukt brus i flera oktaver, 0..1, sömlöst i båda led
export function valueNoise(w, h, cells, octaves, r) {
  const out = new Float32Array(w * h);
  let amp = 1, total = 0;
  for (let o = 0; o < octaves; o++) {
    const cx = cells << o, cy = Math.max(1, Math.round((cells << o) * h / w));
    const lat = new Float32Array(cx * cy);
    for (let i = 0; i < lat.length; i++) lat[i] = r();
    for (let y = 0; y < h; y++) {
      const fy = (y / h) * cy, y0 = Math.floor(fy) % cy, y1 = (y0 + 1) % cy;
      let ty = fy - Math.floor(fy); ty = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < w; x++) {
        const fx = (x / w) * cx, x0 = Math.floor(fx) % cx, x1 = (x0 + 1) % cx;
        let tx = fx - Math.floor(fx); tx = tx * tx * (3 - 2 * tx);
        const a = lat[y0 * cx + x0] + (lat[y0 * cx + x1] - lat[y0 * cx + x0]) * tx;
        const b = lat[y1 * cx + x0] + (lat[y1 * cx + x1] - lat[y1 * cx + x0]) * tx;
        out[y * w + x] += amp * (a + (b - a) * ty);
      }
    }
    total += amp;
    amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

// Fyller en canvas med en färg som varierar med brus och korn. alpha(x, y, n)
// kan ge en egen genomskinlighet per punkt.
export function paintNoise(ctx, w, h, [R, G_, B], { cells = 4, oct = 5, amt = 0.22, grain = 6, seed = 1, alpha = null } = {}) {
  const r = rng(seed);
  const n = valueNoise(w, h, cells, oct, r);
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let i = 0; i < w * h; i++) {
    const k = 1 - amt / 2 + amt * n[i];
    const g = (r() - 0.5) * grain;
    d[i * 4] = R * k + g;
    d[i * 4 + 1] = G_ * k + g;
    d[i * 4 + 2] = B * k + g;
    d[i * 4 + 3] = alpha ? alpha(i % w, Math.floor(i / w), n[i]) : 255;
  }
  ctx.putImageData(img, 0, 0);
}

// --- Geometri ----------------------------------------------------------------
export const yQuat = (a) => ({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) });

// Låda med texturen i meter: m = hur många meter en texturupprepning är (0 = rör inte UV).
// opts kan vara talet m eller { m, swap, ry }; swap byter u och v, ry vrider lådan runt y.
export function box(w, h, d, x = 0, y = 0, z = 0, opts = 1) {
  const { m = 1, swap = false, ry = 0 } = typeof opts === 'number' ? { m: opts } : opts;
  const g = new THREE.BoxGeometry(w, h, d);
  if (m) {
    const uv = g.attributes.uv;
    const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
      const k = f * 4 + i;
      let u = uv.getX(k) * faces[f][0] / m, v = uv.getY(k) * faces[f][1] / m;
      if (swap) [u, v] = [v, u];
      uv.setXY(k, u, v);
    }
  }
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return g;
}

// Låda med fasade kanter: normalerna delas mellan sidorna, så att fasen ser rundad ut och
// fångar ljuset som en riktig kant. UV i meter / m, med u längs varje sidas längsta håll.
export function softBox(w, h, d, x = 0, y = 0, z = 0, m = 1, bevel = null) {
  const b = Math.min(bevel ?? Math.min(0.006, Math.min(w, h, d) * 0.22), Math.min(w, h, d) * 0.49), H = [w / 2, h / 2, d / 2], P = [], N = [], U = [], I = [], id = {};
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
    const p = (a + 1) % 3, q = (a + 2) % 3, long = H[p] >= H[q];
    for (const sp of [-1, 1]) for (const sq of [-1, 1]) {
      const v = [0, 0, 0], n = [0, 0, 0]; v[a] = s * H[a]; v[p] = sp * (H[p] - b); v[q] = sq * (H[q] - b); n[a] = s;
      id[[a, s, sp, sq]] = P.length / 3; P.push(v[0] + x, v[1] + y, v[2] + z); N.push(...n);
      U.push(...(long ? [(v[p] + H[p]) / m, (v[q] + H[q]) / m] : [(v[q] + H[q]) / m, (v[p] + H[p]) / m]));
    }
  }
  // Hörnet hos sida a, givet lådans tre tecken
  const at = (a, g) => id[[a, g[a], g[(a + 1) % 3], g[(a + 2) % 3]]];
  const tri = (i, j, k, dir) => { // vänds så att den pekar utåt
    const e = (t) => [P[t * 3] - P[i * 3], P[t * 3 + 1] - P[i * 3 + 1], P[t * 3 + 2] - P[i * 3 + 2]], A = e(j), B = e(k);
    const c = (A[1] * B[2] - A[2] * B[1]) * dir[0] + (A[2] * B[0] - A[0] * B[2]) * dir[1] + (A[0] * B[1] - A[1] * B[0]) * dir[2];
    if (c >= 0) I.push(i, j, k); else I.push(i, k, j);
  };
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
    const c = (sp, sq) => id[[a, s, sp, sq]], dir = [0, 0, 0]; dir[a] = s;
    tri(c(-1, -1), c(1, -1), c(1, 1), dir); tri(c(-1, -1), c(1, 1), c(-1, 1), dir);
  }
  for (let e = 0; e < 3; e++) { // kanterna som löper längs axel e
    const a = (e + 1) % 3, c = (e + 2) % 3;
    for (const sa of [-1, 1]) for (const sc of [-1, 1]) {
      const g = (se) => { const v = [0, 0, 0]; v[e] = se; v[a] = sa; v[c] = sc; return v; }, dir = g(0);
      tri(at(a, g(-1)), at(a, g(1)), at(c, g(1)), dir); tri(at(a, g(-1)), at(c, g(1)), at(c, g(-1)), dir);
    }
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) { const g = [sx, sy, sz]; tri(at(0, g), at(1, g), at(2, g), g); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  return g;
}

// Skalar om en lådas UV så att texturen upprepas var `metres` meter
export function boxWorldUV(geo, w, h, d, metres) {
  const uv = geo.attributes.uv;
  const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
    const k = f * 4 + i;
    uv.setXY(k, uv.getX(k) * faces[f][0] / metres, uv.getY(k) * faces[f][1] / metres);
  }
  return geo;
}

// Cylinder som står på (x, y, z)
export function cyl(rt, rb, h, x, y, z, seg = 12, open = false) {
  return new THREE.CylinderGeometry(rt, rb, h, seg, 1, open).translate(x, y + h / 2, z);
}

// Balk från a till b med tjocklek t (och t2), texturen längs balken
const _ba = new THREE.Vector3(), _bb = new THREE.Vector3(), _bu = new THREE.Vector3(), _bm = new THREE.Matrix4();
export function beam(ax, ay, az, bx, by, bz, t = 0.1, t2 = t) {
  _ba.set(ax, ay, az); _bb.set(bx, by, bz);
  const len = _ba.distanceTo(_bb);
  const g = box(t, t2, len, 0, 0, 0, { m: 1, swap: true });
  const dir = _bb.clone().sub(_ba).normalize();
  _bu.set(0, 1, 0);
  if (Math.abs(dir.y) > 0.95) _bu.set(1, 0, 0);
  _bm.lookAt(_ba, _bb, _bu);
  g.applyMatrix4(_bm);
  g.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  return g;
}

// Plan med UV ur en cell [u0, v0, u1, v1] i en atlas
export function atlasPlane(w, h, cell) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  const [u0, v0, u1, v1] = cell;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
  return g;
}

export function shadowed(mesh, cast = true) {
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  return mesh;
}

// --- Fysik -------------------------------------------------------------------
export function fixedBody(world, RAPIER, x = 0, y = 0, z = 0, rotY = 0) {
  return world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z).setRotation(yQuat(rotY)));
}

export function boxCollider(world, RAPIER, body, hx, hy, hz, x, y, z, rotY = 0, friction = 0.6) {
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setRotation(yQuat(rotY))
      .setFriction(friction).setRestitution(0.1).setCollisionGroups(groups(G.WORLD)),
    body
  );
}
