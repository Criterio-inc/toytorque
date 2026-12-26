import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { rng, artCache, valueNoise, dataTex, reliefTex } from './artKit.js';
import { patchMap, makeMudPath } from './mudArt.js';
import { terrainGeometry } from './terrain.js';
import { patches } from './plants.js';
import { bankY } from '../track/track.js';

const cached = artCache();

// ---------------------------------------------------------------------------
// Trädgårdens mark i närbild: grusgång med verklig kornstorlek, fuktiga fläckar
// efter vattningen, tegelkant, och en gräsmatta med mossa och vissna strån.
// Färg och ytlutning räknas ur samma höjdkarta, så att blänket följer kornen.
// ---------------------------------------------------------------------------

const GRAVEL = 0.68, TURF = 1.5; // meter per upprepning
const clamp = (v) => Math.max(0, Math.min(255, v));

// Tätt packade korn, 3 till 14 mm: varje korn är en kupol, och det översta vinner
export function gravelMaps() {
  return cached('gravelMaps', () => {
    const S = 1024, r = rng(411), H = new Float32Array(S * S).fill(0.08), id = new Float32Array(S * S), fine = valueNoise(S, S, 48, 3, r);
    const pal = [[0.5, 0.45, 0.36], [0.4, 0.36, 0.3], [0.6, 0.57, 0.5], [0.34, 0.31, 0.28], [0.46, 0.38, 0.28], [0.52, 0.5, 0.47], [0.44, 0.33, 0.25]], cols = [[0.27, 0.235, 0.18]];
    for (let k = 0; k < 23000; k++) {
      const X = Math.floor(r() * S), Y = Math.floor(r() * S), rad = 2.4 + Math.pow(r(), 3) * 8, sq = 0.62 + r() * 0.38, a = r() * 3.14, c = Math.cos(a), s = Math.sin(a), R = Math.ceil(rad), lift = 0.12 + r() * 0.34;
      const p = pal[Math.floor(r() * pal.length)], v = 0.72 + r() * 0.5; cols.push(p.map((q) => q * v));
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
        const u = (dx * c + dy * s) / rad, w = (-dx * s + dy * c) / (rad * sq), q = u * u + w * w;
        if (q >= 1) continue;
        const i = ((Y + dy + S) % S) * S + ((X + dx + S) % S), h = lift + Math.sqrt(1 - q) * rad * 0.06;
        if (h > H[i]) { H[i] = h; id[i] = k + 1; }
      }
    }
    const col = new Uint8Array(S * S * 4);
    for (let i = 0; i < H.length; i++) {
      const c = cols[id[i]], k = (0.7 + Math.min(1, H[i] * 1.5) * 0.36) * (0.86 + fine[i] * 0.28) * 255;
      col[i * 4] = clamp(c[0] * k); col[i * 4 + 1] = clamp(c[1] * k); col[i * 4 + 2] = clamp(c[2] * k); col[i * 4 + 3] = clamp(H[i] * 255);
    }
    // Färgerna ovan är tänkta som ljusstyrka (linjärt), därför ingen sRGB-tolkning
    return [dataTex(col, S, S), reliefTex(H, S, S, 4, (i) => (id[i] ? 0.74 : 0.95))];
  });
}

// Hopfiltat gräs sett uppifrån: strån i lager, de understa mörka
function turfMaps() {
  return cached('turfMaps', () => {
    const S = 1024, r = rng(421), H = new Float32Array(S * S), col = new Uint8Array(S * S * 4), base = valueNoise(S, S, 24, 3, r);
    for (let i = 0; i < H.length; i++) { const k = 0.5 + base[i] * 0.6; col.set([26 * k, 24 * k, 12 * k, 255], i * 4); H[i] = base[i] * 0.1; }
    const N = 26000;
    for (let n = 0; n < N; n++) {
      const t = n / N, k = 0.34 + t * 0.62 + (r() - 0.5) * 0.2, dry = r();
      const c = dry < 0.1 ? [118, 98, 50] : dry < 0.2 ? [92, 88, 34] : [44 + r() * 22, 70 + r() * 22, 18 + r() * 8];
      let x = r() * S, y = r() * S, a = r() * 6.283; const L = 14 + r() * 34, w = r() < 0.6 ? 2 : 3, bend = (r() - 0.5) * 0.05;
      for (let j = 0; j < L; j++) {
        a += bend; x += Math.cos(a); y += Math.sin(a);
        for (let q = 0; q < w; q++) {
          const i = ((Math.floor(y + (Math.abs(Math.cos(a)) > 0.7 ? q : 0)) + S * 4) % S) * S + ((Math.floor(x + (Math.abs(Math.cos(a)) > 0.7 ? 0 : q)) + S * 4) % S);
          const e = k * (0.8 + 0.2 * (j / L)); col[i * 4] = clamp(c[0] * e); col[i * 4 + 1] = clamp(c[1] * e); col[i * 4 + 2] = clamp(c[2] * e); H[i] = t * 0.8 + 0.1 * (q === 1 ? 1 : 0.5);
        }
      }
    }
    for (let i = 0; i < H.length; i++) col[i * 4 + 3] = clamp(H[i] * 255);
    return [dataTex(col, S, S), reliefTex(H, S, S, 1.5, () => 0.8)];
  });
}

// Gemensam uppbyggnad: två vridna lager av samma karta blandas så att upprepningen inte syns.
// tint: hur mycket av vertexfärgens kulör som slår igenom (ljusheten gör det alltid).
// steep: branta sidor får texturen från sidan. uniforms: egna kartor, { namn: () => textur }.
export function groundMaterial(key, [map, nor], tile, { color, rough, relief = 0.9, steep = false, vertexColors = false, tint = 1, uniforms = {} }) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.9, envMapIntensity: 0.9, vertexColors });
  const names = Object.keys(uniforms);
  m.onBeforeCompile = (s) => {
    s.uniforms.tNor = { value: nor }; s.uniforms.tPatch = { value: patchMap() };
    for (const k of names) s.uniforms[k] = { value: uniforms[k]() };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float lane; varying vec3 vW; varying float vLane;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz; vLane = lane;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW; varying float vLane; uniform sampler2D tNor, tPatch; float gWet = 0.0, gPool = 0.0; vec4 gN;' + names.map((k) => `\nuniform sampler2D ${k};`).join(''))
      .replace('#include <map_fragment>', `
        vec4 big = texture2D(tPatch, vW.xz / 23.0), mid = texture2D(tPatch, vW.zx / 5.1 + 0.37);
        vec2 at = vW.xz;
        ${steep ? 'vec3 fn = abs(cross(dFdx(vW), dFdy(vW))); if (max(fn.x, fn.z) > fn.y * 1.2) at = fn.x > fn.z ? vW.zy : vW.xy;' : ''}
        vec2 uvA = at / ${tile.toFixed(2)}, uvB = vec2(at.y, -at.x) / ${(tile * 1.37).toFixed(2)} + 0.21;
        float sw = smoothstep(0.42, 0.58, mid.a);
        vec4 t = mix(texture2D(map, uvA), texture2D(map, uvB), sw), nA = texture2D(tNor, uvA), nB = texture2D(tNor, uvB);
        nA.xy = nA.xy * 2.0 - 1.0; nB.xy = nB.xy * 2.0 - 1.0; nB.xy = vec2(-nB.y, nB.x); gN = mix(nA, nB, sw);
        vec3 c = t.rgb;
        ${color}
        diffuseColor.rgb *= c;`)
      .replace('#include <color_fragment>', vertexColors ? `diffuseColor.rgb *= mix(vec3(dot(vColor, vec3(0.3333))), vColor, ${tint.toFixed(2)});` : '')
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = ${rough};`)
      .replace('#include <normal_fragment_maps>', `
        { vec3 wn = inverseTransformDirection(normal, viewMatrix);
          wn = normalize(wn + vec3(gN.x, 0.0, gN.y) * (1.0 - gPool) * ${relief.toFixed(2)});
          normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz); }`);
  };
  m.customProgramCacheKey = () => key;
  return m;
}

const gravelMaterial = () => cached('gravelMat', () => {
  const m = groundMaterial('gravel', gravelMaps(), GRAVEL, {
    color: `
      float rut = exp(-pow((abs(vLane) - 0.44) / 0.2, 2.0)), level = 1.0 - smoothstep(0.04, 0.1, vMapUv.y);
      // Fuktigt där bruset säger det (vattenslangen har varit framme) och i de hårt körda spåren
      gWet = smoothstep(0.5, 0.74, big.r * 0.55 + mid.g * 0.45 + rut * 0.07) * (0.45 + 0.55 * level);
      gPool = smoothstep(0.02, 0.09, gWet * 0.62 + rut * 0.06 - t.a - 0.02) * smoothstep(0.75, 1.0, gWet) * level;
      c *= vec3(0.86, 0.79, 0.69) * (0.8 + big.g * 0.4);
      // I spåren är gruset nerkört i finmaterialet, vid kanten ligger det löst och ljust
      c = mix(c, vec3(0.2, 0.165, 0.118) * (0.7 + t.a * 0.6), rut * 0.45);
      c *= mix(1.0, 0.42, gWet);
      c = mix(c, vec3(0.05, 0.048, 0.036), gPool * 0.8);
      float moss = smoothstep(0.45, 0.75, mid.b * 0.6 + big.b * 0.4) * smoothstep(0.7, 1.0, abs(vLane)) * smoothstep(0.62, 0.3, t.a);
      c = mix(c, vec3(0.075, 0.1, 0.022) * (0.6 + t.a), moss * 0.85);`,
    rough: 'mix(mix(gN.a, 0.5, gWet), 0.08, gPool)',
  });
  Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  return m;
});

export const turfMaterial = () => cached('turfMat', () => groundMaterial('turf', turfMaps(), TURF, {
  color: `
    float lush = big.b * 0.6 + mid.r * 0.4;
    c *= mix(vec3(1.18, 1.02, 0.74), vec3(0.82, 1.02, 0.8), smoothstep(0.35, 0.65, lush)) * (0.82 + mid.g * 0.42);
    c = mix(c, vec3(0.1, 0.115, 0.024) * (0.5 + t.a), smoothstep(0.6, 0.8, mid.b) * 0.5); // mossa
    c = mix(c, vec3(0.1, 0.07, 0.042) * (0.5 + t.a), smoothstep(0.68, 0.84, mid.a * 0.6 + big.r * 0.4) * 0.7); // bar jord`,
  rough: '0.86', relief: 0.8,
}));

export const flatLane = (g) => { g.setAttribute('lane', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1)); return g; };

// Gräsmattan inne i växthuset och parkens mark utanför glaset
export function makeTurf(scene, { size, ground }) {
  if (!scene) return;
  const lawn = new THREE.Mesh(flatLane(terrainGeometry(ground, 1)), turfMaterial());
  const outer = new THREE.Mesh(flatLane(new THREE.RingGeometry(size / 2 - 0.5, 190, 64, 1).rotateX(-Math.PI / 2)), turfMaterial());
  outer.position.y = -0.03;
  lawn.receiveShadow = true;
  scene.add(lawn, outer);
}

export function makeGravelWalk(scene, track) {
  if (scene) makeMudPath(scene, track, { wide: 1.02, bridge: 1, across: 18, crown: 0.15, material: gravelMaterial() });
}

// Tegelkant längs gången: 21 cm långa stenar på högkant, en knapp centimeter över gruset.
// Bara grafik (hjulen märker inte en centimeter). Alla vet hur stor en tegelsten är,
// så kanten är det som tydligast visar att bilen är en leksak.
export function brickEdging(scene, track, { onBridge }) {
  if (!scene) return [];
  const { pts, normals, tangents, N, roadHalf, spacing, isGap, isBridge } = track, r = rng(431), list = [], m = new THREE.Matrix4(), T = new THREE.Vector3(), U = new THREE.Vector3(), X = new THREE.Vector3(), Z = new THREE.Vector3(), tilt = new THREE.Quaternion(), e = new THREE.Euler(), step = 0.222, L = N * spacing;
  const other = (x, z, i) => { const n = track.nearest(x, z), d = Math.abs(n.index - i); return Math.min(d, N - d) > 8 && Math.sqrt(n.d2) < roadHalf + 0.1; };
  for (const side of [1, -1]) for (let s = 0; s < L; s += step) {
    const f = s / spacing, i = Math.floor(f) % N, k = (i + 1) % N, u = f - Math.floor(f);
    if (isGap[i] || isBridge[i] || isBridge[k] || r() < 0.025) continue;
    const l = (a, b) => a + (b - a) * u, off = (roadHalf + 0.045 + (r() - 0.5) * 0.012) * side;
    const x = l(pts[i].x, pts[k].x) + l(normals[i].x, normals[k].x) * off, z = l(pts[i].z, pts[k].z) + l(normals[i].z, normals[k].z) * off;
    if (onBridge(x, z) || other(x, z, i)) continue;
    const y = l(pts[i].y, pts[k].y) + side * l(bankY(track, i, roadHalf), bankY(track, k, roadHalf));
    const v = 0.62 + r() * 0.5, old = r();
    const c = old < 0.16 ? [0.24 * v, 0.2 * v, 0.16 * v] : [0.4 * v, (0.15 + r() * 0.05) * v, 0.095 * v];
    // Stenen följer vägens lutning, både längs och (i en doserad kurva) tvärs
    const by = (q) => pts[q].y + side * bankY(track, q, roadHalf);
    T.set(l(tangents[i].x, tangents[k].x) * spacing, by(k) - by(i), l(tangents[i].z, tangents[k].z) * spacing).normalize();
    X.set(l(normals[i].x, normals[k].x) * roadHalf, l(bankY(track, i, roadHalf), bankY(track, k, roadHalf)), l(normals[i].z, normals[k].z) * roadHalf).normalize();
    U.crossVectors(T, X).normalize(); if (U.y < 0) U.negate(); Z.crossVectors(T, U);
    const q = new THREE.Quaternion().setFromRotationMatrix(m.makeBasis(T, U, Z)).multiply(tilt.setFromEuler(e.set((r() - 0.5) * 0.07, (r() - 0.5) * 0.05, (r() - 0.5) * 0.04)));
    list.push({ x, z, y: y - 0.022 - r() * r() * 0.012, q, s: 1, c });
  }
  const g = cached('brickGeo', () => new RoundedBoxGeometry(0.212, 0.065, 0.1, 2, 0.008));
  return patches(scene, g, brickMaterial(), list, { cell: 9, far: 42, thin: false, cast: true });
}

const brickMaterial = () => cached('brickMat', () => {
  const S = 256, r = rng(441), n = valueNoise(S, S, 8, 5, r), H = new Float32Array(S * S), col = new Uint8Array(S * S * 4);
  for (let i = 0; i < H.length; i++) { H[i] = n[i]; const k = (0.55 + n[i] * 0.75 + (r() - 0.5) * 0.12) * 255; col.set([clamp(k), clamp(k), clamp(k), 255], i * 4); }
  for (let k = 0; k < 130; k++) { const X = r() * S, Y = r() * S, R = 1 + r() * r() * 7; for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) if (a * a + b * b < R * R) { const i = ((Math.floor(Y + a) + S) % S) * S + ((Math.floor(X + b) + S) % S); H[i] -= 0.2; col[i * 4] *= 0.72; col[i * 4 + 1] *= 0.72; col[i * 4 + 2] *= 0.72; } }
  return new THREE.MeshStandardMaterial({ map: dataTex(col, S, S), normalMap: reliefTex(H, S, S, 4), roughness: 0.88, envMapIntensity: 0.7 });
});
