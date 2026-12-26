import * as THREE from 'three';
import { rng, canvas, toTex, artCache, valueNoise, dataTex, reliefTex } from './artKit.js';
import { patchMap } from './mudArt.js';

const cached = artCache();

// ---------------------------------------------------------------------------
// Ytor i närbild som flera inomhusbanor delar: hur en yta byggs (färg och
// ytlutning ur samma höjdkarta, i verkliga mått) och de vanliga materialen
// (målat, trä, stål, gummi, glas, markskugga). Banans egna ytor ligger i dess
// egen fil och läggs till i samma sorts tabell.
// ---------------------------------------------------------------------------

const clamp = (v) => Math.max(0, Math.min(255, v));

// Fyller en karta punkt för punkt. at(x, y) → [höjd, r, g, b, grovhet], allt 0..1
export function build(S, strength, at) {
  const H = new Float32Array(S * S), R = new Float32Array(S * S), col = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, [h, r, g, b, rough] = at(x, y, i);
    H[i] = h; R[i] = Math.max(0, Math.min(1, rough)); col[i * 4] = clamp(r * 255); col[i * 4 + 1] = clamp(g * 255); col[i * 4 + 2] = clamp(b * 255); col[i * 4 + 3] = clamp(h * 255);
  }
  return [dataTex(col, S, S), reliefTex(H, S, S, strength, (i) => R[i])];
}

// Streck längs x som sakta byter läge: penseldrag, borstat stål och ådring
export function streaks(S, seed, cells, nodes = 8) {
  const r = rng(seed), lines = Array.from({ length: nodes }, () => valueNoise(S, 1, cells, 3, r)), out = new Float32Array(S * S), w = S / nodes;
  for (let x = 0; x < S; x++) {
    const k = Math.floor(x / w), f = x / w - k, t = f * f * (3 - 2 * f), a = lines[k], b = lines[(k + 1) % nodes];
    for (let y = 0; y < S; y++) out[y * S + x] = a[y] * (1 - t) + b[y] * t;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Gemensamt material. tri: kartan läggs i världens koordinater från den sida ytan vetter åt.
// turn: vriden 45 grader (parketten). swap: ett kvarts varv (stående panel i stället för liggande). color och rough är GLSL; t är kartan, gN ytlutningen
// med grovheten i a, big och mid storskaligt brus, at läget i meter. head: egna GLSL-funktioner,
// emit: ljus som ytan speglar utöver omgivningskartan (lamporna i ett blankt golv).
// ---------------------------------------------------------------------------
export function surface(key, maps, { metres = 1, tri = true, turn = false, swap = false, relief = 1, color = 'c *= 2.0;', rough = 'roughness * (0.4 + gN.a * 1.2)', offset = 0, vertexColors = true, head = '', emit = '', ...props } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors, ...props });
  if (offset) Object.assign(m, { polygonOffset: true, polygonOffsetFactor: offset, polygonOffsetUnits: offset });
  m.onBeforeCompile = (s) => {
    s.uniforms.tCol = { value: maps[0] }; s.uniforms.tNor = { value: maps[1] }; s.uniforms.tPatch = { value: patchMap() };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW, vNw; varying vec2 vS;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz; vNw = mat3(modelMatrix) * objectNormal; vS = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW, vNw; varying vec2 vS; uniform sampler2D tCol, tNor, tPatch; vec4 gN, gM; vec3 gT, gB; float gK = 1.0;' + head)
      .replace('#include <map_fragment>', `
        { vec2 at; vec3 an = abs(vNw);
          ${tri ? `
          if (an.y > max(an.x, an.z)) { at = vW.xz; gT = vec3(1.0, 0.0, 0.0); gB = vec3(0.0, 0.0, 1.0); }
          else if (an.x > an.z) { at = vW.zy; gT = vec3(0.0, 0.0, 1.0); gB = vec3(0.0, 1.0, 0.0); }
          else { at = vW.xy; gT = vec3(1.0, 0.0, 0.0); gB = vec3(0.0, 1.0, 0.0); }` : `
          at = vS;
          { vec3 q0 = dFdx(vW), q1 = dFdy(vW); vec2 s0 = dFdx(vS), s1 = dFdy(vS); float det = s0.x * s1.y - s0.y * s1.x, sg = det < 0.0 ? -1.0 : 1.0;
            gT = normalize((q0 * s1.y - q1 * s0.y) * sg + 1e-9); gB = normalize((q1 * s0.x - q0 * s1.x) * sg + 1e-9); }`}
          ${turn ? 'at = vec2(at.x + at.y, at.y - at.x) * 0.70711; { vec3 a = gT; gT = (a + gB) * 0.70711; gB = (gB - a) * 0.70711; }' : ''}
          ${swap ? 'at = at.yx; { vec3 a = gT; gT = gB; gB = a; }' : ''}
          vec4 t = texture2D(tCol, at / ${metres.toFixed(3)}); gN = texture2D(tNor, at / ${metres.toFixed(3)}); gN.xy = gN.xy * 2.0 - 1.0;
          vec4 big = texture2D(tPatch, vW.xz / 7.3 + vW.y * 0.23), mid = texture2D(tPatch, vW.zx / 1.27 + vW.y * 0.61 + 0.37);
          gM = mid; vec3 c = t.rgb;
          ${color}
          diffuseColor.rgb *= c; }`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = clamp(${rough}, 0.04, 1.0);`)
      .replace('#include <normal_fragment_maps>', `
        { vec3 wn = inverseTransformDirection(normal, viewMatrix);
          wn = normalize(wn + (gT * gN.x + gB * gN.y) * gK * ${relief.toFixed(2)});
          normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz); }`);
    if (emit) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += ${emit};`);
  };
  m.customProgramCacheKey = () => 'yta-' + key;
  return m;
}

// ===========================================================================
// Allmänna kartor. De är grå kring 0,5 och tonas av vertexfärgen.
// ===========================================================================

// Ljus ådring längs u, tonas med vertexfärgen. 1,2 m per upprepning.
export const woodMaps = () => cached('woodMaps', () => {
  const S = 1024, r = rng(11), g1 = streaks(S, 12, 22, 5), g2 = streaks(S, 13, 240, 12), n = valueNoise(S, S, 4, 4, r), knots = Array.from({ length: 7 }, () => [r() * S, r() * S, 5 + r() * 9]);
  return build(S, 1.8, (x, y, i) => {
    let kn = 0, warp = 0;
    for (const [kx, ky, kr] of knots) { const dx = ((x - kx + S * 1.5) % S) - S / 2, dy = ((y - ky + S * 1.5) % S) - S / 2, d = Math.hypot(dx * 0.42, dy); kn = Math.max(kn, 1 - d / kr); warp += Math.exp(-d / (kr * 3)) * 1.1 * Math.sign(dy); }
    const ring = Math.sin((y * 0.022 + g1[i] * 4 + n[i] * 1.6 + warp) * 6.283) * 0.5, pore = Math.max(0, g2[i] - 0.6) * 2.4, dark = Math.max(0, kn), q = (0.42 + ring * 0.06 + (g1[i] - 0.5) * 0.16 - pore * 0.15) * (1 - dark * 0.6);
    return [0.7 + ring * 0.03 - pore * 0.14, q * 1.03, q * 0.98, q * 0.92, 0.45 + pore * 0.4];
  });
});
export const paintMaps = () => cached('paintMaps', () => {
  const S = 512, s = streaks(S, 81, 90, 5), n = valueNoise(S, S, 60, 2, rng(82));
  return build(S, 1.6, (x, y, i) => { const v = s[x * S + y]; const k = 0.5 + (v - 0.5) * 0.05 + (n[i] - 0.5) * 0.03; return [0.5 + (v - 0.5) * 0.5 + n[i] * 0.1, k, k, k, 0.42 + v * 0.16]; });
});
export const plasterMaps = () => cached('plasterMaps', () => {
  const S = 512, r = rng(51), n = valueNoise(S, S, 9, 4, r), f = valueNoise(S, S, 120, 2, r);
  return build(S, 2.2, (x, y, i) => { const k = 0.5 + (n[i] - 0.5) * 0.06 + (f[i] - 0.5) * 0.05; return [0.5 + (f[i] - 0.5) * 0.7 + (n[i] - 0.5) * 0.3, k, k, k, 0.5]; });
});
// Tuskaftsväv: trådarna går över och under varandra, 2,5 mm mellan trådarna
export const weaveMaps = () => cached('weaveMaps', () => {
  const S = 512, P = 8, r = rng(101), n = valueNoise(S, S, 7, 4, r), tw = Array.from({ length: 128 }, () => 0.84 + r() * 0.32);
  return build(S, 2.4, (x, y, i) => {
    const a = Math.floor(x / P), b = Math.floor(y / P), u = (x % P) / P, v = (y % P) / P, over = (a + b) % 2, p = over ? v : u, q = over ? u : v, h = Math.sin(p * Math.PI) * (0.6 + 0.4 * Math.sin(q * Math.PI)), k = (0.26 + h * 0.3) * (0.55 + 0.45 * (over ? tw[b] : tw[64 + a])) * (0.92 + n[i] * 0.18);
    return [h, k, k, k, 0.5];
  });
});
export const brushedMaps = () => cached('brushedMaps', () => {
  const S = 512, s = streaks(S, 111, 256, 5), n = valueNoise(S, S, 5, 3, rng(112));
  return build(S, 1, (x, y, i) => { const v = s[i], k = 0.5 + (v - 0.5) * 0.12 + (n[i] - 0.5) * 0.06; return [v, k, k, k, 0.35 + v * 0.3 + (n[i] - 0.5) * 0.3]; });
});

export const smudge = 'c *= 2.0; c *= 0.93 + mid.g * 0.13;';
export const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
export const BASE = {
  paint: () => cached('m_paint', () => surface('paint', paintMaps(), { metres: 0.42, relief: 0.3, roughness: 0.66, color: smudge })),
  lacquer: () => cached('m_lacq', () => surface('lacquer', paintMaps(), { metres: 0.36, relief: 0.2, roughness: 0.4, color: smudge })),
  wood: () => cached('m_wood', () => surface('wood', woodMaps(), { metres: 1.2, tri: false, relief: 0.6, roughness: 0.62, color: 'c *= 2.0; c *= 0.86 + mid.g * 0.24;' })),
  steel: () => cached('m_steel', () => surface('steel', brushedMaps(), { metres: 0.3, relief: 0.12, roughness: 0.36, metalness: 0.9 })),
  chrome: () => cached('m_chrome', () => std({ roughness: 0.12, metalness: 1 })),
  rubber: () => cached('m_rub', () => surface('rubber', plasterMaps(), { metres: 0.3, relief: 0.5, roughness: 0.85 })),
  lit: () => cached('m_lit', () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })),
  // Färdigräknade markskuggor (contact i roomKit.js): multipliceras med det som ligger under
  contact: () => cached('m_contact', () => new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.MultiplyBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })),
  // Ljuspölar under lamporna på kvällen
  pool: () => cached('m_pool', () => {
    const [c, x] = canvas(128), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, '#fff'); g.addColorStop(0.35, '#777'); g.addColorStop(0.7, '#1c1c1c'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    return new THREE.MeshBasicMaterial({ map: toTex(c, { repeat: false }), vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
  }),
  glass: () => cached('m_glass', () => std({ roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.12, depthWrite: false, envMapIntensity: 1.2 })),
};
