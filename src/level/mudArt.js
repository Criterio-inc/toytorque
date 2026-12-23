import * as THREE from 'three';
import { rng, artCache, valueNoise, dataTex } from './artKit.js';
import { bankY } from '../track/track.js';

const cached = artCache();

// ---------------------------------------------------------------------------
// Jordstig och mark i närbild: jord med småsten och barr, blöta partier och
// pölar som speglar himlen, hjulspår med gräs emellan. Ytan räknas i kod ur en
// höjdkarta, så att färg, blänk och ytlutning hör ihop.
// ---------------------------------------------------------------------------

const TILE = 1.7; // meter per upprepning
export { TILE as SOIL };

// Höjdkarta med småsten → färg (alfa = höjd), normal (alfa = grovhet)
export function soilMaps() {
  return cached('soilMaps', () => {
    const S = 1024, r = rng(811), H = new Float32Array(S * S), peb = new Float32Array(S * S), tone = new Float32Array(S * S);
    const big = valueNoise(S, S, 5, 4, r), fine = valueNoise(S, S, 40, 4, r);
    for (let i = 0; i < H.length; i++) H[i] = big[i] * 0.55 + Math.pow(fine[i], 1.5) * 0.45;
    // Småsten: halvklot som trycks ner i jorden. De flesta är någon centimeter.
    const stone = (x, y, rad, flat, rot, t) => {
      const c = Math.cos(rot), s = Math.sin(rot), R = Math.ceil(rad * 1.2);
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
        const u = (dx * c + dy * s) / rad, v = (-dx * s + dy * c) / (rad * flat), q = u * u + v * v;
        const i = ((y + dy + S) % S) * S + ((x + dx + S) % S);
        if (q < 1) {
          const h = 0.5 + Math.sqrt(1 - q) * Math.min(0.55, rad * 0.045);
          if (h > H[i]) { H[i] = h; peb[i] = 1; tone[i] = t; }
        } else if (q < 1.5) H[i] -= 0.03 * (1.5 - q) * 2; // jorden ligger lite lägre intill stenen
      }
    };
    for (let k = 0; k < 3400; k++) stone(Math.floor(r() * S), Math.floor(r() * S), 1.1 + Math.pow(r(), 8) * 8, 0.6 + r() * 0.4, r() * 3.14, r());
    const col = new Uint8Array(S * S * 4), nor = new Uint8Array(S * S * 4);
    const at = (x, y) => H[((y + S) % S) * S + ((x + S) % S)];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x, h = H[i], g = (r() - 0.5) * 0.1;
      let R, G, B;
      if (peb[i]) { const t = 0.2 + tone[i] * tone[i] * 0.36; R = t * 1.08; G = t * 0.95; B = t * 0.8; }
      else { const t = 0.18 + h * 0.46; R = t * 1.0; G = t * 0.72; B = t * 0.47; }
      const k = 1 + g + (fine[i] - 0.5) * 0.35;
      col.set([R * k * 255, G * k * 255, B * k * 255, Math.max(0, Math.min(1, h)) * 255].map((v) => Math.max(0, Math.min(255, v))), i * 4);
      const dx = (at(x + 1, y) - at(x - 1, y)) * 7, dy = (at(x, y + 1) - at(x, y - 1)) * 7, l = Math.hypot(dx, dy, 1);
      nor.set([(-dx / l * 0.5 + 0.5) * 255, (-dy / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255, (peb[i] ? 0.62 : 0.86) * 255], i * 4);
    }
    // Barr och strån: ljusa och mörka streck i färgen
    for (let k = 0; k < 900; k++) {
      let x = r() * S, y = r() * S; const a = r() * 6.28, n = 8 + r() * 26, light = r() < 0.6;
      const c = light ? [150, 104, 58] : [52, 34, 22];
      for (let j = 0; j < n; j++) { const i = ((Math.floor(y) + S) % S) * S + ((Math.floor(x) + S) % S); col[i * 4] = c[0]; col[i * 4 + 1] = c[1]; col[i * 4 + 2] = c[2]; x += Math.cos(a); y += Math.sin(a); }
    }
    return [dataTex(col, S, S, { srgb: true }), dataTex(nor, S, S)];
  });
}

// Storskaligt brus (var det är blött, torrt, mossigt), samma för stig och mark
export function patchMap() {
  return cached('patchMap', () => {
    const S = 256, d = new Uint8Array(S * S * 4), ch = [61, 62, 63, 64].map((s) => valueNoise(S, S, 6, 4, rng(s)));
    for (let i = 0; i < S * S; i++) for (let k = 0; k < 4; k++) d[i * 4 + k] = Math.max(0, Math.min(255, ((ch[k][i] - 0.5) * 1.9 + 0.5) * 255));
    return dataTex(d, S, S, { aniso: 1 });
  });
}

// path: stigen (attributet lane = läget tvärs över, -1..1, och kanten löses upp). Annars marken under gräset.
export function soilMaterial({ path = false } = {}) {
  return cached('soil' + path, () => {
    const [map, normalMap] = soilMaps(), patch = patchMap();
    const m = new THREE.MeshStandardMaterial({ map, roughness: 0.9, envMapIntensity: 1.1, transparent: path, depthWrite: !path, polygonOffset: path, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    m.onBeforeCompile = (s) => {
      s.uniforms.tNor = { value: normalMap }; s.uniforms.tPatch = { value: patch };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying float vLane; attribute float lane;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz; vLane = lane;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vW; varying float vLane; uniform sampler2D tNor, tPatch; float gWet, gPool; vec4 gN;`)
        .replace('#include <map_fragment>', `
          vec4 big = texture2D(tPatch, vW.xz / 19.0), mid = texture2D(tPatch, vW.zx / 4.3 + 0.37);
          vec2 uvA = vW.xz / ${TILE.toFixed(2)}, uvB = vec2(vW.z, -vW.x) / ${(TILE * 1.63).toFixed(2)} + 0.21;
          float sw = smoothstep(0.35, 0.65, mid.a);
          vec4 tA = texture2D(map, uvA), tB = texture2D(map, uvB), t = mix(tA, tB, sw);
          vec4 nA = texture2D(tNor, uvA), nB = texture2D(tNor, uvB);
          nA.xy = nA.xy * 2.0 - 1.0; nB.xy = nB.xy * 2.0 - 1.0; nB.xy = vec2(-nB.y, nB.x); gN = mix(nA, nB, sw);
          float rut = ${path ? 'exp(-pow((abs(vLane) - 0.46) / 0.17, 2.0))' : '0.0'};
          // Blött: där bruset säger det, och mest i hjulspåren
          gWet = smoothstep(0.5, 0.76, big.r * 0.62 + mid.g * 0.38 + rut * 0.13) * ${path ? '1.0' : '0.45'};
          gPool = smoothstep(0.03, 0.12, gWet * 0.78 + rut * 0.05 - t.a - 0.04) * smoothstep(0.55, 0.95, gWet);
          ${path ? 'float level = 1.0 - smoothstep(0.03, 0.09, vMapUv.y); gPool *= level; gWet *= 0.5 + 0.5 * level;' : ''}
          vec3 c = t.rgb;
          c = mix(c, c * vec3(1.32, 1.24, 1.12) + 0.012, (1.0 - gWet) * ${path ? '0.75' : '0.2'}); // torr jord är ljusare
          ${path ? `// Avtryck av traktordäck i hjulspåren: visar hur stor stigen är
          float ru = (abs(vLane) - 0.46) * 9.0, bar = abs(fract(vMapUv.x / 0.21 + abs(ru) * 0.9 + (mid.r - 0.5) * 0.25) - 0.5) * 2.0;
          float tread = smoothstep(0.42, 0.62, bar) * (1.0 - smoothstep(0.75, 1.05, abs(ru))) * smoothstep(0.35, 0.6, mid.b * 0.5 + big.g * 0.5) * (1.0 - gPool);
          c *= 1.0 - tread * 0.42;` : ''}
          c *= mix(1.0, 0.4, gWet);
          c = mix(c, vec3(0.045, 0.036, 0.024), gPool * 0.85);
          float moss = smoothstep(0.5, 0.75, mid.b * 0.6 + big.b * 0.4) * ${path ? 'smoothstep(0.62, 1.0, abs(vLane)) * 0.8' : '0.9'};
          c = mix(c, vec3(0.1, 0.105, 0.028) * (0.6 + t.a), moss * 0.8 * (1.0 - gPool));
          diffuseColor.rgb = c;
          ${path ? 'float edge = 1.0 - abs(vLane) + (mid.r - 0.5) * 0.34 + (t.a - 0.5) * 0.16; diffuseColor.a = smoothstep(0.02, 0.14, edge);' : ''}`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(gN.a, 0.38, gWet), 0.05, gPool);')
        .replace('#include <normal_fragment_maps>', `
          { vec3 wn = inverseTransformDirection(normal, viewMatrix);
            wn = normalize(wn + vec3(gN.x, 0.0, gN.y) * mix(1.0, 0.0, gPool) * 0.95);
            normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz); }`);
    };
    m.customProgramCacheKey = () => 'soil' + path;
    return m;
  });
}

// crown: hur mycket mitten och kanterna reser sig (0 = slät gång).
// Stigen ritas ovanpå banans väg. Mitten och kanterna reser sig en centimeter,
// hjulspåren ligger i vägens egen höjd så att hjulen varken svävar eller sjunker.
export function makeMudPath(scene, track, { wide = 1.28, across = 22, sub = 3, crown = 1, bridge = 0.97, material = soilMaterial({ path: true }) } = {}) {
  if (!scene) return;
  const { pts, normals, N, roadHalf, isGap } = track, r = rng(821);
  const bump = valueNoise(256, 256, 32, 3, r), W = across + 1, pos = [], lane = [], uv = [], idx = [];
  const rows = N * sub; // along: meter längs stigen, för traktordäckens mönster
  for (let j = 0; j <= rows; j++) {
    const i = Math.floor(j / sub) % N, k = (i + 1) % N, f = (j % sub) / sub;
    const L = (a, b) => a + (b - a) * f;
    const cx = L(pts[i].x, pts[k].x), cz = L(pts[i].z, pts[k].z), nx = L(normals[i].x, normals[k].x), nz = L(normals[i].z, normals[k].z);
    // På bron slutar stigen vid brokanten
    const w = roadHalf * (track.isBridge?.[i] || track.isBridge?.[k] ? bridge : wide);
    // Vägen under är två trianglar per bit. Stigen räknas i samma trianglar, annars sticker vägen upp där en doserad kurva vrider sig.
    const bi = bankY(track, i, roadHalf), bk = bankY(track, k, roadHalf), yA = pts[i].y + bi, yB = pts[i].y - bi, yC = pts[k].y + bk, yD = pts[k].y - bk;
    const roadY = (e) => { const s = (e + 1) / 2; return f <= s ? yB + s * (yA - yB) + f * (yC - yA) : yB + f * (yD - yB) + s * (yC - yD); };
    const along = (j / sub) * track.spacing;
    const steep = Math.abs(pts[(i + 2) % N].y - pts[(i - 2 + N) % N].y) / (4 * track.spacing); // vatten blir inte stående i en backe
    for (let a = 0; a < W; a++) {
      const l = (a / across) * 2 - 1, off = l * w, x = cx + nx * off, z = cz + nz * off;
      const inRut = Math.exp(-Math.pow((Math.abs(l) - 0.46) / 0.2, 2));
      const n = bump[((Math.floor(z * 11) & 255) << 8) | (Math.floor(x * 11) & 255)];
      let y = roadY(Math.min(1, Math.max(-1, off / roadHalf))) + 0.007 + (1 - inRut) * (0.004 + n * 0.02) * crown;
      const out = Math.abs(off) - roadHalf;
      if (out > 0 && track.ground && !track.isBridge?.[i]) y = Math.max(y - out * 0.05, track.ground.heightAt(x, z) + 0.012);
      pos.push(x, y, z); lane.push(l); uv.push(along, steep);
    }
  }
  for (let j = 0; j < rows; j++) {
    const i = Math.floor(j / sub) % N;
    if (isGap[i] || isGap[(i + 1) % N]) continue;
    for (let a = 0; a < across; a++) { const p = j * W + a; idx.push(p, p + W, p + 1, p + 1, p + W, p + W + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('lane', new THREE.Float32BufferAttribute(lane, 1));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  // Vägen under dras mot kameran (se trackMesh), så stigen måste dras lite mer för att ligga överst
  Object.assign(material, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -2 });
  const mesh = new THREE.Mesh(g, material);
  mesh.receiveShadow = true; mesh.renderOrder = 1;
  scene.add(mesh);
}
