import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng, artCache, canvas, toTex, box, shadowed, fixedBody, boxCollider } from './artKit.js';
import { G, groups } from '../core/physics.js';
import { limb, smoothNormals, trunkGeo } from './foliage.js';
import { patchMap } from './mudArt.js';

const cached = artCache();

// ---------------------------------------------------------------------------
// Sommaräng i leksaksbilens ögonhöjd: högt gräs strå för strå, ängsblommor,
// sten och björklöv, björkar, gärdesgård och en faluröd stuga i bakgrunden.
// Allt som växer rör sig i vinden och böjer sig undan för bilarna.
// ---------------------------------------------------------------------------

const BEND = 6; // så många bilar böjer gräset samtidigt (de närmaste)
const wind = { time: { value: 0 }, cars: { value: Array.from({ length: BEND }, () => new THREE.Vector3(0, -99, 0)) }, eye: { value: new THREE.Vector3() }, car: { value: new THREE.Vector3() } };

// Material för allt som växer. Vertexattributet tip är 0 vid roten och 1 i toppen.
// Solljus genom strået: starkast när man tittar mot solen.
function plantMaterial(key, { through = 1.5, sway = 1 } = {}) {
  return cached('plant' + key, () => {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uTime: wind.time, uCars: wind.cars, uEye: wind.eye, uCar: wind.car });
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>
          attribute float tip; varying float vTip; uniform float uTime; uniform vec3 uCars[${BEND}], uEye, uCar;`)
        // Normalen pekar mest uppåt: då ljussätts gräset som en mjuk yta i stället för som tusen blad
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = normalize(objectNormal * vec3(0.55, 0.3, 0.55) + vec3(0.0, 0.85, 0.0));')
        .replace('#include <project_vertex>', `
          vTip = tip;
          vec4 wp = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
          vec3 root = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          float k = tip * tip, high = max(0.0, wp.y - root.y);
          float gust = sin(uTime * 0.9 - root.x * 0.35 - root.z * 0.22) * 0.5 + 0.5;
          vec2 w = vec2(sin(uTime * 2.1 + root.x * 1.7 + root.z), cos(uTime * 1.7 + root.z * 1.9)) * 0.045 + vec2(0.11, 0.05) * gust;
          wp.xz += w * k * high * ${(3.2 * sway).toFixed(2)};
          for (int i = 0; i < ${BEND}; i++) {
            vec2 d = root.xz - uCars[i].xz; float l = length(d);
            float p = (1.0 - smoothstep(0.12, 0.5, l)) * step(abs(root.y - uCars[i].y), 0.7);
            wp.xz += (l > 0.001 ? d / l : vec2(1.0, 0.0)) * p * k * min(high, 0.3) * 1.1;
            wp.y -= p * high * 0.72 * tip;
          }
          // Fri sikt: strån mellan kameran och bilen fälls ihop, annars täcker ett enda strå halva bilden
          vec2 ab = uCar.xz - uEye.xz, ap = root.xz - uEye.xz;
          float along = clamp(dot(ap, ab) / max(dot(ab, ab), 0.01), 0.0, 1.0);
          float clear = smoothstep(0.16, 0.5, length(ap - ab * along)) * smoothstep(0.25, 0.95, length(ap));
          wp.y = root.y + (wp.y - root.y) * mix(0.16, 1.0, clear);
          vec4 mvPosition = viewMatrix * wp;
          gl_Position = projectionMatrix * mvPosition;`)
        .replace('#include <worldpos_vertex>', '#if defined(USE_SHADOWMAP) || defined(USE_ENVMAP)\nvec4 worldPosition = wp;\n#endif');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vTip;')
        // Bladens baksida ska inte vändas mot marken: normalen är vald för ytan, inte för det enskilda strået
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
        .replace('#include <opaque_fragment>', `
          #if NUM_DIR_LIGHTS > 0
            float back = pow(max(0.0, dot(normalize(-vViewPosition), directionalLights[0].direction)), 3.0);
            outgoingLight += reflectedLight.directDiffuse * back * ${through.toFixed(2)} * vTip;
          #endif
          outgoingLight *= mix(0.3, 1.12, smoothstep(0.0, 0.75, vTip)); // mörkt nere mellan stråna
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'plant' + key + through + sway;
    return m;
  });
}

// En tofs: strån som breder ut sig från en punkt, höjden 1 (skalas per instans)
function tuftGeo(seed, blades, { spread = 0.1, width = 0.0042, lean = 0.42, bend = 0.6 } = {}) {
  const r = rng(seed), pos = [], nor = [], col = [], tip = [], idx = [];
  for (let b = 0; b < blades; b++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * spread, bx = Math.cos(a) * d, bz = Math.sin(a) * d;
    const dir = a + (r() - 0.5) * 2.2, L = lean * (0.3 + r()), h = 0.5 + r() * 0.5, w = width * (0.7 + r() * 0.6);
    const sx = -Math.sin(dir), sz = Math.cos(dir), base = pos.length / 3;
    const warm = r(), c = warm < 0.2 ? [1.35, 1.0, 0.75] : [0.6 + warm * 0.34, 0.84 + r() * 0.16, 0.36 + r() * 0.18];
    // Fyra nivåer: rot, två knän och spets. Höjden är i enheter av tofsens höjd, bredd och lutning i meter.
    for (const [t, ww] of [[0, 1], [0.38, 0.95], [0.72, 0.62], [1, 0]]) {
      const o = L * bend * t * t, y = h * (t - 0.16 * L * t * t);
      for (const s of ww ? [-1, 1] : [0]) {
        pos.push(bx + Math.cos(dir) * o + sx * w * ww * s, y, bz + Math.sin(dir) * o + sz * w * ww * s);
        nor.push(Math.cos(dir) * 0.8 + sx * s * 0.6, 0.35, Math.sin(dir) * 0.8 + sz * s * 0.6);
        col.push(...c); tip.push(t * h);
      }
    }
    const q = base; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2, q + 2, q + 3, q + 4, q + 3, q + 5, q + 4, q + 4, q + 5, q + 6);
  }
  return geo(pos, nor, col, tip, idx);
}

function geo(pos, nor, col, tip, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('tip', new THREE.Float32BufferAttribute(tip, 1));
  g.setIndex(idx);
  return g;
}

// Blommor: stjälk och krona i ett stycke, höjden 1 m (skalas), kronan i verklig storlek vid s = 0.4
function flowerGeo(kind) {
  return cached('flower' + kind, () => {
    const pos = [], nor = [], col = [], tip = [], idx = [], r = rng(kind.length * 7 + 3);
    const v = (p, n, c, t) => { pos.push(...p); nor.push(...n); col.push(...c); tip.push(t); return pos.length / 3 - 1; };
    const green = [0.42, 0.6, 0.24];
    let prev = null;
    for (let i = 0; i <= 4; i++) { const t = i / 4, x = 0.05 * t * t, w = 0.009; const a = v([x - w, t * 0.94, 0], [0, 0.4, 1], green, t), b = v([x + w, t * 0.94, 0], [0, 0.4, 1], green, t); if (prev) idx.push(prev[0], prev[1], a, prev[1], b, a); prev = [a, b]; }
    for (let k = 0; k < 4; k++) { const a = r() * 6.28, y = 0.12 + r() * 0.4, l = 0.16 + r() * 0.1, c = Math.cos(a), s = Math.sin(a); const p = v([0, y, 0], [c, 1, s], green, y), q = v([c * l * 0.5 - s * 0.022, y + l * 0.5, s * l * 0.5 + c * 0.022], [c, 1, s], green, y + 0.1), w = v([c * l * 0.5 + s * 0.022, y + l * 0.5, s * l * 0.5 - c * 0.022], [c, 1, s], green, y + 0.1), e = v([c * l, y + l * 0.62, s * l], [c, 1, s], green, y + 0.15); idx.push(p, q, w, q, e, w); }
    // Kronbladen: [antal, längd, bredd, resning, färg inne, färg ute, krusning]
    const P = {
      vallmo: [5, 0.125, 0.085, 0.75, [0.16, 0.01, 0.02], [1.0, 0.13, 0.05], 0.012],
      blaklint: [11, 0.1, 0.028, 0.55, [0.2, 0.12, 0.6], [0.2, 0.34, 1.0], 0.02],
      smorblomma: [5, 0.06, 0.04, 0.8, [0.9, 0.55, 0.02], [1.0, 0.8, 0.05], 0],
    }[kind];
    const [n, L, W, up, c0, c1, frill] = P, cx = 0.05, cy = 0.93;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 6.283 + r() * 0.2, c = Math.cos(a), s = Math.sin(a), ring = [];
      for (const [t, w] of [[0.05, 0.25], [0.5, 0.9], [1, kind === 'blaklint' ? 1.25 : 0.72]]) {
        const y = cy + L * 0.5 * up * (t - 0.3 * t * t) + (r() - 0.5) * frill, d = L * t * (1.05 - up * 0.25);
        const mixc = c0.map((q, j) => q + (c1[j] - q) * Math.min(1, t * 1.8));
        ring.push([-1, 0, 1].map((u) => v([cx + c * d - s * W * w * u, y + Math.abs(u) * L * 0.12 + (r() - 0.5) * frill, s * d + c * W * w * u], [-c * 0.4, 0.8, -s * 0.4], mixc, 1)));
      }
      for (let q = 0; q < 2; q++) for (let u = 0; u < 2; u++) idx.push(ring[q][u], ring[q][u + 1], ring[q + 1][u], ring[q][u + 1], ring[q + 1][u + 1], ring[q + 1][u]);
    }
    return geo(pos, nor, col, tip, idx);
  });
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

// Instanser i rutor: rutor utanför bild eller för långt bort ritas inte alls, och
// tofsarna ligger i slumpad ordning så att en avlägsen ruta kan ritas med färre.
function patches(scene, geometry, material, list, { cell = 6, far = 34, thin = true, cast = false } = {}) {
  const map = new Map(), out = [];
  for (const it of list) { const k = `${Math.floor(it.x / cell)},${Math.floor(it.z / cell)}`; (map.get(k) || map.set(k, []).get(k)).push(it); }
  for (const items of map.values()) {
    const mesh = new THREE.InstancedMesh(geometry, material, items.length);
    items.forEach((it, i) => {
      _q.setFromEuler(_e.set(it.rx ?? 0, it.ry ?? 0, it.rz ?? 0));
      mesh.setMatrixAt(i, _m.compose(_p.set(it.x, it.y, it.z), _q, _s.set(it.s ?? 1, it.h ?? it.s ?? 1, it.s ?? 1)));
      mesh.setColorAt(i, _c.setRGB(...(it.c ?? [1, 1, 1])));
    });
    mesh.computeBoundingSphere();
    mesh.receiveShadow = true; mesh.castShadow = cast;
    mesh.userData.full = items.length; mesh.userData.far = far; mesh.userData.thin = thin;
    scene.add(mesh); out.push(mesh);
  }
  return out;
}

// ground(x, z), roadDist(x, z), free(x, z, r): platsen är ledig
export function growMeadow(scene, { size, roadHalf, ground, roadDist, onBridge, seed = 5 }) {
  if (!scene) return [];
  const r = rng(seed), half = size / 2 - 1, tall = [], short = [], wild = [], flowers = { vallmo: [], blaklint: [], smorblomma: [] };
  const pd = patchMap().image.data, patch = (x, z, scale, ch) => pd[((((Math.floor(z / scale * 256)) & 255) << 8) | (Math.floor(x / scale * 256) & 255)) * 4 + ch] / 255;
  const green = (x, z) => { const a = patch(x, z, 17, 1), k = 0.8 + r() * 0.35; return [(0.13 + a * 0.2) * k, (0.2 + a * 0.09) * k, (0.045 + a * 0.035) * k]; };
  const step = 0.17;
  for (let x = -half; x < half; x += step) for (let z = -half; z < half; z += step) {
    const px = x + (r() - 0.5) * step * 1.6, pz = z + (r() - 0.5) * step * 1.6;
    const roll = r(); if (roll > 0.92) continue;
    const d = roadDist(px, pz) - roadHalf;
    // Tätt närmast stigen, sedan glesare: längre bort skymmer det främre gräset ändå
    if (d > 1.4 && roll > (d > 9 ? 0.12 : d > 4 ? 0.3 : 0.62)) continue;
    if (d < -roadHalf * 0.98 || onBridge(px, pz)) continue;
    const y = ground(px, pz), lush = patch(px, pz, 9, 2);
    if (d < 0.05) {
      // På stigen: låga tofsar i mittsträngen och in över kanten
      const mid = d < -roadHalf * 0.8, edge = d > -0.35;
      if ((mid && lush > 0.3 && roll < 0.85) || (edge && roll < 0.35 + d)) short.push({ x: px, z: pz, y, ry: r() * 6.28, s: 0.75, h: 0.03 + r() * 0.045 + (edge ? 0.04 : 0), c: green(px, pz) });
      continue;
    }
    const rise = Math.min(1, 0.16 + d * 0.62), h = (0.42 + lush * 0.34 + r() * 0.16) * rise; // verkliga mått: bilen är 20 cm hög
    (d > 4 ? wild : tall).push({ x: px, z: pz, y: y - 0.01, ry: r() * 6.28, rx: (r() - 0.5) * 0.2, s: d > 4 ? 1.7 : 0.55 + rise * 0.6, h, c: green(px, pz) });
    // Blommor i bestånd
    if (d > 0.3 && d < 12) {
      const f = r();
      if (patch(px, pz, 13, 0) > 0.6 && f < 0.085) flowers.vallmo.push({ x: px, z: pz, y, ry: r() * 6.28, rx: (r() - 0.5) * 0.3, s: 0.4 + r() * 0.12, h: h * 0.95 + 0.08 + r() * 0.14 });
      else if (patch(px, pz, 11, 3) > 0.6 && f < 0.1) flowers.blaklint.push({ x: px, z: pz, y, ry: r() * 6.28, rx: (r() - 0.5) * 0.3, s: 0.36 + r() * 0.1, h: h * 0.95 + 0.06 + r() * 0.14 });
      else if (f > 0.975) flowers.smorblomma.push({ x: px, z: pz, y, ry: r() * 6.28, s: 0.38, h: h * 0.8 + 0.03 + r() * 0.08 });
    }
  }
  const mat = plantMaterial('grass'), T = (k, n, o) => cached(k, () => tuftGeo(n[0], n[1], o));
  const out = [
    ...patches(scene, T('tuftTall', [31, 19]), mat, tall),
    ...patches(scene, T('tuftShort', [32, 16], { width: 0.003, lean: 0.8, spread: 0.07, bend: 0.12 }), mat, short, { far: 14 }),
    ...patches(scene, T('tuftWild', [33, 18], { width: 0.0055, spread: 0.16 }), mat, wild, { cell: 9, far: 60 }),
  ];
  const fm = plantMaterial('flower', { through: 2.2, sway: 0.8 });
  for (const [k, list] of Object.entries(flowers)) out.push(...patches(scene, flowerGeo(k), fm, list, { cell: 9, far: 45 }));
  return out;
}

// --- Sten och löv --------------------------------------------------------------
const stoneGeos = () => cached('stoneGeos', () => [5, 9, 14].map((seed) => {
  const r = rng(seed), g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position;
  const w = Array.from({ length: 5 }, () => [(r() - 0.5) * 4, (r() - 0.5) * 4, (r() - 0.5) * 4, r() * 6]), sq = 0.55 + r() * 0.2, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let k = 1; for (const [a, b, c, ph] of w) k += Math.sin(x * a + y * b + z * c + ph) * 0.055;
    p.setXYZ(i, x * k * 1.12, y * k * sq, z * k * 0.9);
    const speck = 0.86 + 0.14 * Math.sin(x * 21 + z * 17) * Math.sin(y * 19 + x * 13), low = 0.5 + 0.5 * Math.min(1, Math.max(0, y + 0.75));
    col.fill(speck * low, i * 3, i * 3 + 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return smoothNormals(g);
}));
const stoneMat = () => cached('stoneMat', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, envMapIntensity: 0.7 }));

export function scatterStones(scene, world, RAPIER, { track, ground, onBridge, seed = 9 }) {
  const r = rng(seed), lists = [[], [], []], { pts, normals, N, roadHalf } = track;
  const body = world ? fixedBody(world, RAPIER) : null;
  const tone = () => { const t = 0.17 + r() * r() * 0.3, w = r() * 0.08; return [t + w, t + w * 0.5, t - w * 0.4]; };
  for (let i = 0; i < N; i++) for (let k = 0; k < 9; k++) {
    const side = r() < 0.5 ? -1 : 1, u = r();
    // Småsten samlas i kanten, där hjulen har sprätt undan dem. Större sten ligger utanför stigen och är fast.
    const big = u > 0.965, s = big ? 0.07 + Math.pow(r(), 2) * 0.13 : 0.004 + Math.pow(r(), 4) * 0.018;
    const off = big ? roadHalf + 0.45 + s + r() * 1.3 : u < 0.2 ? r() * roadHalf * 0.9 : roadHalf - 0.22 + r() * r() * 0.8;
    const x = pts[i].x + normals[i].x * off * side + (r() - 0.5) * 0.6, z = pts[i].z + normals[i].z * off * side + (r() - 0.5) * 0.6;
    if (onBridge(x, z)) continue;
    if (big && Math.sqrt(track.nearest(x, z).d2) < roadHalf + 0.35 + s) continue;
    const y = ground(x, z) + s * (big ? 0.28 : 0.3);
    lists[Math.floor(r() * 3)].push({ x, y, z, ry: r() * 6.28, rx: (r() - 0.5) * 0.5, rz: (r() - 0.5) * 0.5, s, c: tone() });
    if (big && world) world.createCollider(RAPIER.ColliderDesc.ball(s * 0.85).setTranslation(x, y - s * 0.15, z).setFriction(0.6).setCollisionGroups(groups(G.WORLD)), body);
  }
  if (!scene) return [];
  return lists.flatMap((l, i) => [
    ...patches(scene, stoneGeos()[i], stoneMat(), l.filter((o) => o.s >= 0.05), { cell: 12, far: 45, thin: false, cast: true }),
    ...patches(scene, cached('pebble' + i, () => smallStone(i)), stoneMat(), l.filter((o) => o.s < 0.05), { cell: 6, far: 16, cast: true }),
  ]);
}
// Småsten behöver inte samma finhet: 80 trianglar räcker när stenen är en centimeter
function smallStone(i) {
  const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, r = rng(40 + i), a = r() * 5, b = r() * 5;
  for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), q = 1 + 0.12 * Math.sin(x * 2 + a) * Math.cos(z * 2 + b); p.setXYZ(k, x * q * 1.15, y * q * 0.6, z * q * 0.9); }
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(0.9), 3));
  return smoothNormals(g);
}

// Fallna björklöv: gula, några bruna, lite kupade
export function scatterLeaves(scene, { track, ground, onBridge, seed = 12 }) {
  if (!scene) return [];
  const g = cached('leafGeo', () => {
    const pos = [], nor = [], col = [], tip = [], idx = [];
    const out = [[0, -1.25], [0, -0.55], [0.46, -0.32], [0.55, 0.02], [0.34, 0.45], [0, 1], [-0.34, 0.45], [-0.55, 0.02], [-0.46, -0.32]];
    pos.push(0, 0.06, 0); nor.push(0, 1, 0); col.push(1, 1, 1); tip.push(0.7);
    for (const [x, z] of out) { pos.push(x, 0.1 + (x * x) * 0.9 + z * z * 0.16, z); nor.push(-x * 0.9, 1, -z * 0.2); col.push(0.86, 0.8, 0.7); tip.push(0.9); }
    for (let i = 1; i <= out.length; i++) idx.push(0, i, (i % out.length) + 1);
    return geo(pos, nor, col, tip, idx);
  });
  const r = rng(seed), list = [], { pts, normals, N, roadHalf } = track;
  for (let i = 0; i < N; i++) for (let k = 0; k < 5; k++) {
    const side = r() < 0.5 ? -1 : 1, off = (r() < 0.3 ? r() * 0.9 : 0.75 + r() * 0.6) * roadHalf;
    const x = pts[i].x + normals[i].x * off * side + (r() - 0.5) * 0.6, z = pts[i].z + normals[i].z * off * side + (r() - 0.5) * 0.6;
    if (onBridge(x, z)) continue;
    const t = r(), c = t < 0.62 ? [1, 0.6 + r() * 0.16, 0.08] : t < 0.85 ? [0.85, 0.32, 0.07] : [0.42, 0.24, 0.11];
    list.push({ x, z, y: ground(x, z) + 0.016, ry: r() * 6.28, rx: (r() - 0.5) * 0.5, rz: (r() - 0.5) * 0.5, s: 0.015 + r() * 0.012, c });
  }
  const m = cached('leafMat', () => new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.55 }));
  return patches(scene, g, m, list, { cell: 8, far: 26, cast: true });
}

// --- Björkar, gärdesgård, stuga -------------------------------------------------
const birchMat = () => cached('birchMat', () => {
  const [c, x] = canvas(256, 512), r = rng(71);
  x.fillStyle = '#d9d3c6'; x.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '120,108,96' : '245,240,232'},${0.12 + r() * 0.25})`; x.fillRect(r() * 256, r() * 512, 10 + r() * 60, 1 + r() * 2); }
  for (let i = 0; i < 34; i++) { x.fillStyle = `rgba(34,28,24,${0.6 + r() * 0.35})`; x.beginPath(); x.ellipse(r() * 256, r() * 512, 8 + r() * 26, 2 + r() * 7, (r() - 0.5) * 0.3, 0, 7); x.fill(); }
  return new THREE.MeshStandardMaterial({ map: toTex(c), roughness: 0.85 });
});

export function addBirches(scene, world, RAPIER, trees) {
  if (world) {
    const body = fixedBody(world, RAPIER);
    for (const t of trees) world.createCollider(RAPIER.ColliderDesc.cylinder(1.2, 0.2 * t.s).setTranslation(t.x, t.y + 1, t.z).setFriction(0.6).setCollisionGroups(groups(G.WORLD)), body);
  }
  if (!scene) return;
  const trunks = [], r = rng(72), strip = (g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g.index ? g.toNonIndexed() : g; };
  const pos = [], nor = [], uv = [], col = [];
  // Ett lövkort: hänger nedåt och har normalen ut från kronans mitt, så att kronan ljussätts som en mjuk volym
  const card = (x, y, z, s, cx, cy, cz, c) => {
    const a = r() * 6.283, tilt = (r() - 0.5) * 1.1, ux = Math.cos(a) * s, uz = Math.sin(a) * s, vx = -Math.sin(a) * Math.sin(tilt) * s, vy = Math.cos(tilt) * s, vz = Math.cos(a) * Math.sin(tilt) * s;
    let nx = x - cx, ny = (y - cy) * 0.7 + s, nz = z - cz; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (const [i, j] of [[-1, 0], [1, 0], [1, -2], [-1, 0], [1, -2], [-1, -2]]) { pos.push(x + ux * i + vx * j, y + vy * j + s * 0.6, z + uz * i + vz * j); nor.push(nx, ny, nz); uv.push(i * 0.5 + 0.5, 1 + j / 2); col.push(...c); }
  };
  for (const t of trees) {
    const H = 20 * t.s, cy = t.y + H * 0.66;
    trunks.push(strip(trunkGeo(0.05 * t.s, 0.2 * t.s, H, 14).translate(t.x, t.y - 0.05, t.z)));
    for (let k = 0; k < 30; k++) {
      const f = 0.2 + (k / 30) * 0.8, h = H * f, a = k * 2.4 + r(), len = (4.6 - f * 3.7) * t.s * (0.8 + r() * 0.4);
      const ex = t.x + Math.cos(a) * len, ey = t.y + h + 0.9 * t.s, ez = t.z + Math.sin(a) * len;
      trunks.push(strip(limb(t.x, t.y + h - 1.0 * t.s, t.z, ex, ey, ez, 0.045 * t.s, 0.008, 5)));
      const yellow = r() < 0.28;
      for (let q = 0; q < 30; q++) {
        const u = 0.35 + r() * 0.75, w = 0.6 * t.s, b = 0.75 + r() * 0.5;
        const c = yellow || r() < 0.12 ? [0.95 * b, 0.66 * b, 0.13 * b] : [0.42 * b, 0.5 * b, 0.13 * b];
        card(t.x + (ex - t.x) * u + (r() - 0.5) * w * 2, t.y + h + (ey - t.y - h) * u - r() * 1.6 * t.s, t.z + (ez - t.z) * u + (r() - 0.5) * w * 2, 0.34 + r() * 0.24, t.x, cy, t.z, c);
      }
    }
  }
  scene.add(shadowed(new THREE.Mesh(mergeGeometries(trunks), birchMat())));
  const g = new THREE.BufferGeometry();
  for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
  const leaves = shadowed(new THREE.Mesh(g, birchLeafMat()));
  leaves.customDepthMaterial = cached('birchDepth', () => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: birchLeafMat().map, alphaTest: 0.4, side: THREE.DoubleSide }));
  scene.add(leaves);
}

const birchLeafMat = () => cached('birchLeaf', () => {
  const [c, x] = canvas(256), r = rng(73);
  x.strokeStyle = '#6b5a3c'; x.lineWidth = 2;
  for (let k = 0; k < 7; k++) {
    const X = 40 + k * 30 + r() * 10, dx = (r() - 0.5) * 50;
    x.beginPath(); x.moveTo(128 + (X - 128) * 0.4, 6); x.quadraticCurveTo(X, 90, X + dx, 240); x.stroke();
    for (let i = 0; i < 17; i++) {
      const t = 0.1 + i / 18, lx = 128 + (X - 128) * (0.4 + 0.6 * Math.min(1, t * 1.6)) + dx * t * t + (r() - 0.5) * 24, ly = 6 + t * 236, L = 9 + r() * 7;
      const v = 175 + r() * 80; x.fillStyle = `rgb(${v},${v},${v * 0.9})`;
      x.save(); x.translate(lx, ly); x.rotate((r() - 0.5) * 2.4); x.beginPath(); x.moveTo(0, -L); x.quadraticCurveTo(L * 0.95, 0, 0, L); x.quadraticCurveTo(-L * 0.95, 0, 0, -L); x.fill(); x.restore();
    }
  }
  const m = new THREE.MeshLambertMaterial({ map: toTex(c, { repeat: false }), alphaTest: 0.4, vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <opaque_fragment>', `
        #if NUM_DIR_LIGHTS > 0
          float back = pow(max(0.0, dot(normalize(-vViewPosition), directionalLights[0].direction)), 2.0);
          outgoingLight += diffuseColor.rgb * directionalLights[0].color * back * 0.16; // solen lyser igenom kronan
        #endif
        #include <opaque_fragment>`);
  };
  return m;
});

const woodMat = () => cached('greyWood', () => {
  const [c, x] = canvas(256), r = rng(81);
  x.fillStyle = '#8d8375'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) { x.strokeStyle = `rgba(${r() < 0.55 ? '58,48,40' : '188,178,162'},${0.15 + r() * 0.3})`; x.lineWidth = 0.6 + r() * 1.6; const X = r() * 256; x.beginPath(); x.moveTo(X, -4); x.bezierCurveTo(X + (r() - 0.5) * 14, 80, X + (r() - 0.5) * 14, 170, X + (r() - 0.5) * 10, 260); x.stroke(); }
  return new THREE.MeshStandardMaterial({ map: toTex(c), roughness: 0.9 });
});

// Gärdesgård: par av störar med snedställda gärden mellan. runs: [{ax, az, bx, bz}]
export function addSplitFence(scene, world, RAPIER, runs, ground, { h = 1.35 } = {}) {
  const body = world ? fixedBody(world, RAPIER) : null, geos = [], r = rng(82);
  for (const f of runs) {
    const L = Math.hypot(f.bx - f.ax, f.bz - f.az), ux = (f.bx - f.ax) / L, uz = (f.bz - f.az) / L, n = Math.max(1, Math.round(L / 1.1));
    for (let i = 0; i < n; i++) {
      const s = ((i + 0.5) / n) * L, x = f.ax + ux * s, z = f.az + uz * s, y = ground(x, z);
      if (world) boxCollider(world, RAPIER, body, L / n / 2, h / 2, 0.07, x, y + h / 2, z, -Math.atan2(uz, ux), 0.6);
      if (!scene) continue;
      for (const o of [-0.09, 0.09]) geos.push(limb(x - uz * o, y - 0.1, z + ux * o, x - uz * o * 0.7, y + h * (1.05 + r() * 0.15), z + ux * o * 0.7, 0.032, 0.022, 6));
      for (let k = 0; k < 8; k++) {
        const a = s - 1.0 + r() * 0.1, b = s + 1.1 + r() * 0.2, y0 = y + 0.02 + k * 0.15 + r() * 0.03, o = (r() - 0.5) * 0.08;
        geos.push(limb(f.ax + ux * a - uz * o, y0, f.az + uz * a + ux * o, f.ax + ux * b - uz * o, y0 + 0.4 + r() * 0.06, f.az + uz * b + ux * o, 0.03 + r() * 0.012, 0.02 + r() * 0.01, 6));
      }
    }
  }
  if (scene && geos.length) scene.add(shadowed(new THREE.Mesh(mergeGeometries(geos), woodMat())));
}

// Faluröd stuga med vita knutar. Står utanför banan och är alltid ur skärpa, så formen räcker.
export function addCottage(scene, { x, z, y = 0, ry = 0, w = 9, d = 6, h = 3 }) {
  if (!scene) return;
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry;
  const M = (k, c, o = {}) => cached('cot' + k, () => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o }));
  const red = M('red', 0x8a2a1c), white = M('white', 0xf0ebdf), roof = M('roof', 0x9a4a30), glass = M('glass', 0x38424c, { roughness: 0.1, metalness: 0.2 }), dark = M('stone', 0x6d675e);
  const add = (geo_, mat) => g.add(shadowed(new THREE.Mesh(geo_, mat)));
  const slats = []; for (let i = 0; i < w / 0.24; i++) for (const s of [-1, 1]) slats.push(box(0.05, h, 0.05, -w / 2 + 0.12 + i * 0.24, h / 2 + 0.4, s * (d / 2 + 0.02), 0));
  add(box(w, h, d, 0, h / 2 + 0.4, 0, 0), red); add(mergeGeometries(slats), red); add(box(w + 0.1, 0.45, d + 0.1, 0, 0.2, 0, 0), dark);
  const tri = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, d * 0.42)]);
  add(new THREE.ExtrudeGeometry(tri, { depth: w - 0.02, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-w / 2 + 0.01, h + 0.4, 0), red);
  const sl = Math.hypot(d / 2, d * 0.42) + 0.5, an = Math.atan2(d * 0.42, d / 2);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(w + 0.8, 0.12, sl).rotateX(s * an).translate(0, h + 0.4 + d * 0.21 - 0.06, s * (d / 4 + 0.1)), roof);
  const trim = []; for (const a of [-1, 1]) for (const b of [-1, 1]) trim.push(box(0.24, h, 0.24, a * w / 2, h / 2 + 0.4, b * d / 2, 0));
  const win = []; for (const s of [-1, 1]) for (const k of [-0.3, 0, 0.3]) { trim.push(box(1.25, 1.4, 0.1, k * w, h / 2 + 0.7, s * (d / 2 + 0.05), 0)); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) win.push(box(0.46, 0.54, 0.12, k * w + a * 0.27, h / 2 + 0.7 + b * 0.31, s * (d / 2 + 0.06), 0)); }
  add(mergeGeometries(trim), white); add(mergeGeometries(win), glass);
  add(box(0.7, 1.3, 0.7, w * 0.2, h + d * 0.42 + 0.7, 0.3, 0), dark);
  scene.add(g);
}

// Skogsrand i diset: granar och björkar som silhuetter runt hela horisonten
export function addForestEdge(scene, { radius = 100, h = 25 } = {}) {
  if (!scene) return;
  const tex = cached('forestEdge', () => {
    const [c, x] = canvas(2048, 256), r = rng(91);
    for (const [n, base, shade] of [[150, 0.62, 74], [190, 0.42, 54]]) for (let i = 0; i < n; i++) {
      const X = r() * 2048, H = 256 * base * (0.6 + r() * 0.75), w = H * (0.13 + r() * 0.07), v = shade * (0.8 + r() * 0.4);
      x.fillStyle = `rgb(${v * 0.82},${v},${v * 0.6})`;
      for (const X0 of [X, X - 2048, X + 2048]) {
        if (r() < 0.75) for (let k = 0; k < 9; k++) { const t = k / 9, y = 256 - H * (1 - t * 0.92), W = w * (0.22 + t * 0.9); x.beginPath(); x.moveTo(X0, y - H * 0.13); x.lineTo(X0 + W, y + H * 0.09); x.lineTo(X0 - W, y + H * 0.09); x.fill(); }
        else for (let k = 0; k < 16; k++) { x.beginPath(); x.ellipse(X0 + (r() - 0.5) * w * 1.7, 256 - H * (0.3 + r() * 0.6), w * 0.5, w * 0.6, 0, 0, 7); x.fill(); }
      }
    }
    x.fillStyle = '#2e3a22'; x.fillRect(0, 236, 2048, 20);
    const t = toTex(c); t.repeat.set(3, 1); return t;
  });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, h, 64, 1, true), new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: THREE.BackSide, emissive: 0x2a2a1c }));
  m.position.y = h / 2 - 0.6;
  scene.add(m);
}

// Körs varje bildruta: vinden, bilarna som böjer gräset, och vilka rutor som ritas
export function meadowTick(meshes) {
  const v = new THREE.Vector3();
  return (t, game) => {
    wind.time.value = t;
    const eye = wind.eye.value.copy(game.camera.position);
    wind.car.value.copy(game.p1 ? game.p1.model.root.position : eye);
    const near = game.cars.map((c) => c.model.root.position).sort((a, b) => a.distanceToSquared(eye) - b.distanceToSquared(eye));
    for (let i = 0; i < BEND; i++) near[i] ? wind.cars.value[i].copy(near[i]) : wind.cars.value[i].set(0, -99, 0);
    for (const m of meshes) {
      const b = m.boundingSphere, d = v.copy(b.center).distanceTo(eye) - b.radius, F = m.userData.far;
      m.visible = d < F;
      if (m.visible && m.userData.thin) m.count = Math.max(1, Math.ceil(m.userData.full * (d < 7 ? 1 : 1 - 0.72 * Math.min(1, (d - 7) / (F - 7)))));
    }
  };
}
