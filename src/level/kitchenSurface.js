import * as THREE from 'three';
import { rng, canvas, toTex, artCache, valueNoise, dataTex, reliefTex } from './artKit.js';
import { patchMap } from './mudArt.js';
import { sidingMaterial } from './hoodHouse.js';
import { atlas } from './kitchenAtlas.js';

const cached = artCache();

// ---------------------------------------------------------------------------
// Kökets ytor i närbild: klinker med nersänkta fogar, fiskbensparkett, stavlimmad
// bänkskiva, penselmålat trä, putsad vägg, vävt tyg och borstat stål. Färg och
// ytlutning räknas ur samma höjdkarta, i verkliga mått.
//
// De flesta ytor projiceras i världens koordinater (tri), så att en stolsits
// och ett skåp får lika stora penseldrag. Trä följer sina egna UV i meter,
// eftersom ådringen alltid ska gå längs brädan.
// ---------------------------------------------------------------------------

const clamp = (v) => Math.max(0, Math.min(255, v));

// Fyller en karta punkt för punkt. at(x, y) → [höjd, r, g, b, grovhet], allt 0..1
function build(S, strength, at) {
  const H = new Float32Array(S * S), R = new Float32Array(S * S), col = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, [h, r, g, b, rough] = at(x, y, i);
    H[i] = h; R[i] = Math.max(0, Math.min(1, rough)); col[i * 4] = clamp(r * 255); col[i * 4 + 1] = clamp(g * 255); col[i * 4 + 2] = clamp(b * 255); col[i * 4 + 3] = clamp(h * 255);
  }
  return [dataTex(col, S, S), reliefTex(H, S, S, strength, (i) => R[i])];
}

// Streck längs x som sakta byter läge: penseldrag, borstat stål och ådring
function streaks(S, seed, cells, nodes = 8) {
  const r = rng(seed), lines = Array.from({ length: nodes }, () => valueNoise(S, 1, cells, 3, r)), out = new Float32Array(S * S), w = S / nodes;
  for (let x = 0; x < S; x++) {
    const k = Math.floor(x / w), f = x / w - k, t = f * f * (3 - 2 * f), a = lines[k], b = lines[(k + 1) % nodes];
    for (let y = 0; y < S; y++) out[y * S + x] = a[y] * (1 - t) + b[y] * t;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Gemensamt material. tri: kartan läggs i världens koordinater från den sida ytan vetter åt.
// turn: vriden 45 grader (parketten). color och rough är GLSL; t är kartan, gN ytlutningen
// med grovheten i a, big och mid storskaligt brus, at läget i meter.
// ---------------------------------------------------------------------------
export function surface(key, maps, { metres = 1, tri = true, turn = false, relief = 1, color = 'c *= 2.0;', rough = 'roughness * (0.4 + gN.a * 1.2)', offset = 0, vertexColors = true, ...props } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors, ...props });
  if (offset) Object.assign(m, { polygonOffset: true, polygonOffsetFactor: offset, polygonOffsetUnits: offset });
  m.onBeforeCompile = (s) => {
    s.uniforms.tCol = { value: maps[0] }; s.uniforms.tNor = { value: maps[1] }; s.uniforms.tPatch = { value: patchMap() };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW, vNw; varying vec2 vS;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz; vNw = mat3(modelMatrix) * objectNormal; vS = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW, vNw; varying vec2 vS; uniform sampler2D tCol, tNor, tPatch; vec4 gN; vec3 gT, gB; float gK = 1.0;')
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
          vec4 t = texture2D(tCol, at / ${metres.toFixed(3)}); gN = texture2D(tNor, at / ${metres.toFixed(3)}); gN.xy = gN.xy * 2.0 - 1.0;
          vec4 big = texture2D(tPatch, vW.xz / 7.3 + vW.y * 0.23), mid = texture2D(tPatch, vW.zx / 1.27 + vW.y * 0.61 + 0.37);
          vec3 c = t.rgb;
          ${color}
          diffuseColor.rgb *= c; }`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = clamp(${rough}, 0.04, 1.0);`)
      .replace('#include <normal_fragment_maps>', `
        { vec3 wn = inverseTransformDirection(normal, viewMatrix);
          wn = normalize(wn + (gT * gN.x + gB * gN.y) * gK * ${relief.toFixed(2)});
          normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz); }`);
  };
  m.customProgramCacheKey = () => 'kok-' + key;
  return m;
}

// ===========================================================================
// Golven
// ===========================================================================

export const TILE = 0.3; // klinkerplattans sida
const TILES = 4; // plattor per upprepning, i varje led

// Klinker i schack: benvitt med ådror och mörkt grågrönt. Kanterna är rundade och fogen ligger lägre.
const tileMaps = () => cached('tileMaps', () => {
  const S = 1024, T = S / TILES, r = rng(21), n = valueNoise(S, S, 7, 5, r), v = valueNoise(S, S, 5, 5, r), f = valueNoise(S, S, 110, 2, r);
  return build(S, 3.4, (x, y, i) => {
    const a = Math.floor(x / T), b = Math.floor(y / T), light = (a + b) % 2 === 0, u = x - a * T, w = y - b * T, e = Math.min(u, w, T - 1 - u, T - 1 - w);
    const fog = e < 2.2 + (n[i] - 0.5) * 1.6 ? 1 : 0, edge = Math.max(0, 1 - e / 9);
    if (fog) { const k = 0.8 + (f[i] - 0.5) * 0.7; return [0.32 + f[i] * 0.1, 0.27 * k, 0.24 * k, 0.195 * k, 0.95]; }
    const vein = Math.max(0, 1 - Math.abs(v[i] - 0.5) * 26) * (0.35 + n[i] * 0.9), k = 1 + (n[i] - 0.5) * 0.24 + (f[i] - 0.5) * 0.07, c = light ? [0.63, 0.585, 0.49] : [0.12, 0.142, 0.13], d = light ? 1 - vein * 0.26 : 1 + vein * 1.1;
    return [0.86 - edge * edge * 0.42 + (n[i] - 0.5) * 0.05 + (f[i] - 0.5) * 0.012, c[0] * k * d, c[1] * k * d, c[2] * k * d * (light ? 1 - vein * 0.06 : 1), 0.24 + n[i] * 0.16 + edge * 0.12];
  });
});
export const tileFloorMaterial = () => cached('m_tileFloor', () => surface('tileFloor', tileMaps(), {
  metres: TILE * TILES, relief: 0.85, vertexColors: false, offset: -3, envMapIntensity: 1.1,
  color: `
    vec2 id = floor(at / ${TILE.toFixed(2)}); float h = fract(sin(dot(id, vec2(12.99, 78.23))) * 43758.5), fog = smoothstep(0.62, 0.5, t.a);
    c *= mix(0.9 + h * 0.18, 0.72 + big.g * 0.5, fog);
    // Skurtorkat: matta stråk där många går, blankare intill skåpen, smulor och fett i fogarna
    float worn = smoothstep(0.4, 0.72, big.r * 0.55 + mid.g * 0.45);
    c = mix(c, c * vec3(0.8, 0.75, 0.66), worn * 0.42);
    c = mix(c, vec3(0.055, 0.042, 0.03), fog * smoothstep(0.42, 0.75, mid.b) * 0.62);
    gN.a = clamp(gN.a + worn * 0.16 + (h - 0.5) * 0.06, 0.0, 1.0);`,
  rough: 'gN.a',
}));

// Fiskbensparkett, stavar 9 × 45 cm. Mönstret upprepas efter 90 cm, men varje stav får egen ton i shadern.
const STAVE = 0.09, FISH = 5;
const parquetMaps = () => cached('parquetMaps', () => {
  const S = 1000, W = S / (FISH * 2), r = rng(31), g1 = streaks(S, 32, 40, 6), g2 = streaks(S, 33, 260, 14), n = valueNoise(S, S, 6, 4, r);
  return build(S, 2.4, (x, y) => {
    const cx = Math.floor(x / W), cy = Math.floor(y / W), k = (((cx - cy) % (FISH * 2)) + FISH * 2) % (FISH * 2), lying = k < FISH;
    const along = lying ? k * W + (x - cx * W) : (FISH * 2 - 1 - k) * W + (y - cy * W), across = lying ? y - cy * W : x - cx * W, L = FISH * W, e = Math.min(across, W - 1 - across, along, L - 1 - along);
    const i = lying ? y * S + x : x * S + y, ring = Math.sin((across * 0.05 + g1[i] * 5 + n[i] * 2.4) * 6.283) * 0.5, gap = e < 1.1 ? 1 : 0, bevel = Math.max(0, 1 - e / 4), pore = Math.max(0, g2[i] - 0.6) * 2.4;
    const q = (0.94 + ring * 0.16 + (g1[i] - 0.5) * 0.34 - pore * 0.42) * (1 - gap * 0.86) * (1 - bevel * 0.2);
    return [0.75 - bevel * 0.3 - gap * 0.4 - pore * 0.1 + ring * 0.02, 0.4 * q, 0.235 * q * (1 - pore * 0.1), 0.115 * q * (1 - pore * 0.16), 0.36 + pore * 0.3 + gap * 0.5];
  });
});
export const parquetMaterial = () => cached('m_parquet', () => surface('parquet', parquetMaps(), {
  metres: STAVE * FISH * 2, turn: true, relief: 0.75, vertexColors: false, offset: -3, envMapIntensity: 0.95,
  color: `
    vec2 q = floor(at / ${STAVE.toFixed(2)}); float k = mod(q.x - q.y, ${(FISH * 2).toFixed(1)}); vec2 id = k < ${FISH.toFixed(1)} ? vec2(q.x - k, q.y) : vec2(q.x + 0.5, q.y - ${(FISH * 2 - 1).toFixed(1)} + k);
    float h = fract(sin(dot(id, vec2(12.99, 78.23))) * 43758.5), h2 = fract(h * 57.3);
    c *= 0.74 + h * 0.5; c = mix(c, c * vec3(1.06, 0.93, 0.8), h2);
    // Solblekt i stora fält, nött lack i stråken
    c = mix(c, c * vec3(1.12, 1.08, 1.0), smoothstep(0.42, 0.7, big.g));
    float worn = smoothstep(0.45, 0.75, big.r * 0.5 + mid.g * 0.5);
    c = mix(c, vec3(dot(c, vec3(0.34))) * vec3(1.2, 0.98, 0.74), worn * 0.2);
    gN.a = clamp(gN.a + 0.08 + worn * 0.1 + (h2 - 0.5) * 0.1, 0.0, 1.0);`,
  rough: 'gN.a',
}));

// ===========================================================================
// Trä
// ===========================================================================

// Ljus ådring längs u, tonas med vertexfärgen. 1,2 m per upprepning.
const woodMaps = () => cached('woodMaps', () => {
  const S = 1024, r = rng(11), g1 = streaks(S, 12, 22, 5), g2 = streaks(S, 13, 240, 12), n = valueNoise(S, S, 4, 4, r), knots = Array.from({ length: 7 }, () => [r() * S, r() * S, 5 + r() * 9]);
  return build(S, 1.8, (x, y, i) => {
    let kn = 0, warp = 0;
    for (const [kx, ky, kr] of knots) { const dx = ((x - kx + S * 1.5) % S) - S / 2, dy = ((y - ky + S * 1.5) % S) - S / 2, d = Math.hypot(dx * 0.42, dy); kn = Math.max(kn, 1 - d / kr); warp += Math.exp(-d / (kr * 3)) * 1.1 * Math.sign(dy); }
    const ring = Math.sin((y * 0.022 + g1[i] * 4 + n[i] * 1.6 + warp) * 6.283) * 0.5, pore = Math.max(0, g2[i] - 0.6) * 2.4, dark = Math.max(0, kn), q = (0.42 + ring * 0.06 + (g1[i] - 0.5) * 0.16 - pore * 0.15) * (1 - dark * 0.6);
    return [0.7 + ring * 0.03 - pore * 0.14, q * 1.03, q * 0.98, q * 0.92, 0.45 + pore * 0.4];
  });
});
// Stavlimmad skiva: stavar 4 cm breda och 30 till 60 cm långa, 1,2 m per upprepning
const blockMaps = () => cached('blockMaps', () => {
  const S = 1024, rows = 30, W = S / rows, r = rng(71), g1 = streaks(S, 72, 60, 6), g2 = streaks(S, 73, 260, 12), cuts = Array.from({ length: rows }, () => { const a = r() * S, L = S * (0.3 + r() * 0.2); return [a, a + L, a + L + S * (0.22 + r() * 0.1)].map((v) => v % S).sort((p, q) => p - q); }), tone = Array.from({ length: rows * 4 }, () => [0.78 + r() * 0.4, r()]);
  return build(S, 2, (x, y, i) => {
    const row = Math.floor(y / W), c = cuts[row], k = x < c[0] ? 2 : x < c[1] ? 0 : x < c[2] ? 1 : 2, e = Math.min(y - row * W, W - (y - row * W), ...c.map((v) => Math.abs(x - v))), seam = Math.max(0, 1 - e / 1.6), [t, h] = tone[row * 4 + k], pore = Math.max(0, g2[i] - 0.6) * 2.2, ring = Math.sin((y * 0.05 + g1[i] * 5 + h * 9) * 6.283) * 0.5;
    const q = 0.46 * t * (1 + ring * 0.14 + (g1[i] - 0.5) * 0.3 - pore * 0.3) * (1 - seam * 0.45);
    return [0.7 - seam * 0.2 - pore * 0.08, q, q * (0.95 - h * 0.05), q * (0.88 - h * 0.1), 0.42 + pore * 0.3 + seam * 0.2];
  });
});

// ===========================================================================
// Färg, puts, tyg och metall. Kartorna är grå kring 0,5 och tonas av vertexfärgen.
// ===========================================================================

const paintMaps = () => cached('paintMaps', () => {
  const S = 512, s = streaks(S, 81, 90, 5), n = valueNoise(S, S, 60, 2, rng(82));
  return build(S, 1.6, (x, y, i) => { const v = s[x * S + y]; const k = 0.5 + (v - 0.5) * 0.05 + (n[i] - 0.5) * 0.03; return [0.5 + (v - 0.5) * 0.5 + n[i] * 0.1, k, k, k, 0.42 + v * 0.16]; });
});
const plasterMaps = () => cached('plasterMaps', () => {
  const S = 512, r = rng(51), n = valueNoise(S, S, 9, 4, r), f = valueNoise(S, S, 120, 2, r);
  return build(S, 2.2, (x, y, i) => { const k = 0.5 + (n[i] - 0.5) * 0.06 + (f[i] - 0.5) * 0.05; return [0.5 + (f[i] - 0.5) * 0.7 + (n[i] - 0.5) * 0.3, k, k, k, 0.5]; });
});
// Pärlspont: spont med en smal pärla var nionde centimeter, 36 cm per upprepning
const beadMaps = () => cached('beadMaps', () => {
  const S = 512, W = S / 4, s = streaks(S, 91, 120, 5);
  return build(S, 7, (x, y) => {
    const u = x % W, v = s[x * S + y], bead = Math.abs(u - 14) < 9 ? Math.sqrt(1 - ((u - 14) / 9) ** 2) : 0, groove = Math.max(0, 1 - Math.abs(u - 3) / 3.4, 1 - Math.abs(u - 25) / 2.4), k = (0.5 + (v - 0.5) * 0.06) * (1 - groove * 0.62);
    return [0.6 + bead * 0.1 - groove * 0.42 + (v - 0.5) * 0.02, k, k, k, 0.5];
  });
});
// Tuskaftsväv: trådarna går över och under varandra, 2,5 mm mellan trådarna
const weaveMaps = () => cached('weaveMaps', () => {
  const S = 512, P = 8, r = rng(101), n = valueNoise(S, S, 7, 4, r), tw = Array.from({ length: 128 }, () => 0.84 + r() * 0.32);
  return build(S, 2.4, (x, y, i) => {
    const a = Math.floor(x / P), b = Math.floor(y / P), u = (x % P) / P, v = (y % P) / P, over = (a + b) % 2, p = over ? v : u, q = over ? u : v, h = Math.sin(p * Math.PI) * (0.6 + 0.4 * Math.sin(q * Math.PI)), k = (0.26 + h * 0.3) * (0.55 + 0.45 * (over ? tw[b] : tw[64 + a])) * (0.92 + n[i] * 0.18);
    return [h, k, k, k, 0.5];
  });
});
const brushedMaps = () => cached('brushedMaps', () => {
  const S = 512, s = streaks(S, 111, 256, 5), n = valueNoise(S, S, 5, 3, rng(112));
  return build(S, 1, (x, y, i) => { const v = s[i], k = 0.5 + (v - 0.5) * 0.12 + (n[i] - 0.5) * 0.06; return [v, k, k, k, 0.35 + v * 0.3 + (n[i] - 0.5) * 0.3]; });
});
// Glaserat kakel 15 × 7,5 cm i förband, med handgjord ojämnhet. 0,6 m per upprepning.
const subwayMaps = () => cached('subwayMaps', () => {
  const S = 512, w = S / 4, h = S / 8, r = rng(41), n = valueNoise(S, S, 12, 3, r), tone = Array.from({ length: 40 }, () => 0.9 + r() * 0.12);
  return build(S, 3, (x, y, i) => {
    const b = Math.floor(y / h), X = (x + (b % 2) * w / 2) % S, a = Math.floor(X / w), e = Math.min(X - a * w, w - 1 - (X - a * w), y - b * h, h - 1 - (y - b * h)), fog = e < 1.8 ? 1 : 0, edge = Math.max(0, 1 - e / 7), k = fog ? 0.36 : 0.72 * tone[b * 4 + a] * (0.96 + n[i] * 0.08);
    return [0.8 - edge * edge * 0.4 - fog * 0.2 + n[i] * 0.16, k, k * 0.985, k * 0.94, fog ? 0.95 : 0.12 + edge * 0.1];
  });
});

const smudge = 'c *= 2.0; c *= 0.93 + mid.g * 0.13;';
const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
export const MATERIALS = {
  paint: () => cached('m_paint', () => surface('paint', paintMaps(), { metres: 0.42, relief: 0.3, roughness: 0.66, color: smudge })),
  lacquer: () => cached('m_lacq', () => surface('lacquer', paintMaps(), { metres: 0.36, relief: 0.2, roughness: 0.4, color: smudge })),
  wood: () => cached('m_wood', () => surface('wood', woodMaps(), { metres: 1.2, tri: false, relief: 0.6, roughness: 0.62, color: 'c *= 2.0; c *= 0.86 + mid.g * 0.24;' })),
  block: () => cached('m_block', () => surface('block', blockMaps(), { metres: 1.2, tri: false, relief: 0.6, roughness: 0.55, color: 'c *= 2.0; c *= 0.84 + big.g * 0.3; c = mix(c, c * vec3(0.72, 0.64, 0.54), smoothstep(0.55, 0.85, mid.b) * 0.5);' })),
  // Rampernas skivor ligger ovanpå vägytan och är repade och dammiga av däcken
  ramp: () => cached('m_ramp', () => surface('ramp', blockMaps(), { metres: 1.2, tri: false, relief: 0.7, roughness: 0.62, offset: -4, color: 'c *= 2.0; c *= 0.8 + big.g * 0.36; c = mix(c, c * vec3(0.56, 0.5, 0.44), smoothstep(0.45, 0.8, mid.b * 0.6 + big.r * 0.4) * 0.6);' })),
  steel: () => cached('m_steel', () => surface('steel', brushedMaps(), { metres: 0.3, relief: 0.12, roughness: 0.36, metalness: 0.9 })),
  chrome: () => cached('m_chrome', () => std({ roughness: 0.12, metalness: 1 })),
  brass: () => cached('m_brass', () => surface('brass', brushedMaps(), { metres: 0.2, relief: 0.06, roughness: 0.32, metalness: 0.95 })),
  black: () => cached('m_black', () => std({ roughness: 0.16, metalness: 0.2 })),
  ceramic: () => cached('m_cer', () => surface('ceramic', plasterMaps(), { metres: 0.7, relief: 0.05, roughness: 0.2 })),
  fabric: () => cached('m_fab', () => surface('fabric', weaveMaps(), { metres: 0.13, relief: 0.8, roughness: 0.95, envMapIntensity: 0.6, color: 'c *= 2.0; c *= 0.84 + mid.g * 0.28;' })),
  plant: () => cached('m_plant', () => surface('plant', paintMaps(), { metres: 0.2, relief: 0.35, roughness: 0.5, side: THREE.DoubleSide })),
  soil: () => cached('m_soil', () => surface('soil', plasterMaps(), { metres: 0.16, relief: 1.4, roughness: 1, color: 'c *= 1.2 + (t.a - 0.5) * 2.4;' })),
  paper: () => cached('m_paper', () => surface('paper', brushedMaps(), { metres: 0.05, relief: 0.5, roughness: 0.95 })),
  rubber: () => cached('m_rub', () => surface('rubber', plasterMaps(), { metres: 0.3, relief: 0.5, roughness: 0.85 })),
  tile: () => cached('m_tile', () => surface('subway', subwayMaps(), { tri: false, relief: 0.7, roughness: 0.2, rough: 'gN.a', color: 'c *= 1.0;' })),
  wall: () => cached('m_wall', () => surface('wall', plasterMaps(), { metres: 0.6, relief: 0.34, roughness: 0.92, envMapIntensity: 0.8, color: 'c *= 2.0; c *= 0.95 + big.g * 0.09;' })),
  panel: () => cached('m_panel', () => surface('panel', beadMaps(), { metres: 0.36, relief: 0.8, roughness: 0.55, color: `
    c *= 2.0; c *= 0.94 + mid.g * 0.12;
    c = mix(c, c * vec3(0.62, 0.57, 0.5), smoothstep(0.3, 0.02, vW.y) * (0.25 + mid.b * 0.5)); // skor, moppar och bilar når längst ner` })),
  ceiling: () => cached('m_ceil', () => surface('ceiling', beadMaps(), { metres: 0.54, relief: 0.6, roughness: 0.8, color: 'c *= 2.0; c *= 0.93 + big.g * 0.13;' })),
  facade: () => sidingMaterial(),
  decal: () => cached('m_decal', () => std({ map: atlas(), roughness: 0.55 })),
  lit: () => cached('m_lit', () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })),
  // Färdigräknade markskuggor (kitchenParts.js): multipliceras med det som ligger under
  contact: () => cached('m_contact', () => new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.MultiplyBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })),
  // Ljuspölar under lamporna på kvällen
  pool: () => cached('m_pool', () => {
    const [c, x] = canvas(128), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, '#fff'); g.addColorStop(0.35, '#777'); g.addColorStop(0.7, '#1c1c1c'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    return new THREE.MeshBasicMaterial({ map: toTex(c, { repeat: false }), vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
  }),
  glass: () => cached('m_glass', () => std({ roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.12, depthWrite: false, envMapIntensity: 1.2 })),
  water: () => cached('m_water', () => std({ roughness: 0.03, metalness: 0, transparent: true, opacity: 0.3, depthWrite: false, envMapIntensity: 0.9, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -3 })),
  tray: () => cached('m_tray', () => surface('tray', brushedMaps(), { metres: 0.5, relief: 0.2, roughness: 0.42, metalness: 0.85, offset: -4, color: 'c *= 2.0; c = mix(c, c * vec3(0.5, 0.42, 0.36), smoothstep(0.5, 0.8, mid.b * 0.6 + big.g * 0.4) * 0.7);' })),
};

// ===========================================================================
// Mattorna
// ===========================================================================

// Vävd matta (kelim) med bård, romber och frans
export function rugTexture() {
  return cached('rugTex', () => {
    const W = 1024, H = 768;
    const [c, ctx] = canvas(W, H);
    const r = rng(61);
    const terra = '#b4553a', indigo = '#2d3b5c', cream = '#efe3c8', ochre = '#d39b3f', rose = '#c98f86';
    ctx.fillStyle = cream; ctx.fillRect(0, 0, W, H);
    // Frans i kortändarna
    ctx.fillStyle = '#e8dcc0';
    for (let y = 0; y < H; y += 6) { ctx.fillRect(0, y, 18, 3); ctx.fillRect(W - 18, y, 18, 3); }
    const m = 22;
    ctx.fillStyle = indigo; ctx.fillRect(m, 0, W - m * 2, H);
    ctx.fillStyle = terra; ctx.fillRect(m + 30, 30, W - m * 2 - 60, H - 60);
    ctx.fillStyle = cream; ctx.fillRect(m + 46, 46, W - m * 2 - 92, H - 92);
    ctx.fillStyle = terra; ctx.fillRect(m + 60, 60, W - m * 2 - 120, H - 120);
    // Tandad bård
    ctx.fillStyle = ochre;
    for (let x = m + 46; x < W - m - 46; x += 24) {
      for (const y of [46, H - 60]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 12, y + 14); ctx.lineTo(x + 24, y); ctx.fill(); }
    }
    // Romber i mittfältet
    const cols = [indigo, cream, ochre, rose];
    const cx0 = m + 60, cy0 = 60, cw = W - m * 2 - 120, ch = H - 120;
    const nx = 5, ny = 3;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const x = cx0 + (i + 0.5) * cw / nx, y = cy0 + (j + 0.5) * ch / ny;
      for (let k = 3; k >= 0; k--) {
        const s = (k + 1) * 0.24;
        ctx.fillStyle = cols[(k + i + j) % 4];
        ctx.beginPath();
        ctx.moveTo(x, y - (ch / ny / 2 - 8) * s); ctx.lineTo(x + (cw / nx / 2 - 8) * s, y);
        ctx.lineTo(x, y + (ch / ny / 2 - 8) * s); ctx.lineTo(x - (cw / nx / 2 - 8) * s, y);
        ctx.closePath(); ctx.fill();
      }
    }
    // Vävstruktur
    const img = ctx.getImageData(0, 0, W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const n = ((x + y) % 4 < 2 ? 8 : -8) + (r() - 0.5) * 14;
      img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
    }
    ctx.putImageData(img, 0, 0);
    return toTex(c, { repeat: false });
  });
}
// Kelimen: mönstret ur bilden, trådarna ur väven
export const rugMaterial = () => cached('m_rug', () => {
  const m = surface('rug', weaveMaps(), { metres: 0.24, relief: 1, vertexColors: false, roughness: 0.96, offset: -4, envMapIntensity: 0.5,
    color: 'c *= 2.1; c *= texture2D(map, vMapUv).rgb * (0.82 + mid.g * 0.26);' });
  m.map = rugTexture();
  return m;
});
// Vardagsrummets ullmatta
export const woolMaterial = () => cached('m_wool', () => surface('wool', weaveMaps(), { metres: 0.4, relief: 1.5, vertexColors: false, color: 'c *= 2.0; c *= vec3(0.56, 0.52, 0.45) * (0.8 + mid.g * 0.36);', roughness: 1, offset: -4, envMapIntensity: 0.5 }));
