import * as THREE from 'three';
import { rng, artCache, valueNoise } from './artKit.js';
import { build, streaks, surface, paintMaps, plasterMaps, brushedMaps, std, BASE } from './surfaceKit.js';
import { atlas } from './lagretAtlas.js';

const cached = artCache();

// ---------------------------------------------------------------------------
// Lagrets ytor i närbild: slipat betonggolv med sågade fogar och däckspår,
// wellpapp, hålade ställstolpar, durkplåt, plywood, väggpaneler och takplåt.
// ---------------------------------------------------------------------------

export const AISLES = [-22, -10, 0, 10, 22]; // gångarnas mitt i x, där däckspåren och lamporna ligger
export const LAMP = { y: 7.8, step: 4, len: 1.5, w: 0.28 }; // ledarmaturerna över gångarna
export const SKY = { step: 8, z: -28, w: 1.5 }; // ljusbanden i taket

// ===========================================================================
// Golvet
// ===========================================================================

// Stålglättad betong: molnig, med svaga bågar efter glättmaskinen och små porer. 3 m per upprepning.
const concreteMaps = () => cached('concrete', () => {
  const S = 1024, r = rng(11), n = valueNoise(S, S, 3, 7, r), f = valueNoise(S, S, 170, 2, r), m = valueNoise(S, S, 11, 4, r), arcs = Array.from({ length: 9 }, () => [r() * S, r() * S, 120 + r() * 130]);
  return build(S, 1.5, (x, y, i) => {
    let a = 0;
    for (const [cx, cy, R] of arcs) { const dx = ((x - cx + S * 1.5) % S) - S / 2, dy = ((y - cy + S * 1.5) % S) - S / 2, d = Math.hypot(dx, dy); if (d < R) a += Math.sin(d * 0.42 + m[i] * 3) * (1 - d / R) * 0.5; }
    const pore = Math.max(0, f[i] - 0.74) * 5, k = 0.5 + (n[i] - 0.5) * 0.34 + (f[i] - 0.5) * 0.05 + a * 0.016 - pore * 0.12;
    return [0.6 + (f[i] - 0.5) * 0.16 + a * 0.02 - pore * 0.35, k * 1.01, k, k * 0.975, 0.4 + (m[i] - 0.5) * 0.5 + pore * 0.3];
  });
});

const FLOOR_HEAD = `
  float lane(float d) { d = (abs(d) - 0.47) / 0.17; return exp(-d * d); }
  float band(float d, float half_, float blur) { return smoothstep(half_ + blur, half_ - blur, abs(d)); }
  // Taklampor och ljusband speglade i golvet: var i taket träffar blicken efter studsen?
  vec3 roofGlow(vec3 w, vec3 n, float rough) {
    vec3 V = normalize(w - cameraPosition), R = reflect(V, n); if (R.y < 0.02) return vec3(0.0);
    float F = 0.035 + 0.75 * pow(1.0 - max(dot(-V, n), 0.0), 5.0);
    float a = ${LAMP.y.toFixed(1)} / R.y; vec2 h = w.xz + R.xz * a; float bl = 0.12 + rough * a * 0.10;
    float z = abs(fract(h.y / ${LAMP.step.toFixed(1)}) - 0.5) * ${LAMP.step.toFixed(1)}, L = 0.0;
    ${AISLES.map((x) => `L += band(h.x - (${x.toFixed(1)}), ${(LAMP.w / 2).toFixed(2)}, bl);`).join(' ')}
    L *= band(z, ${(LAMP.len / 2).toFixed(2)}, bl * 1.6) * 0.32 / (0.32 + bl) * step(abs(h.y), 30.0);
    return vec3(1.0, 0.96, 0.9) * L * F * LAMPGLOW;
  }`;
export const floorMaterial = (night) => cached('m_floor' + night, () => surface('lagergolv' + night, concreteMaps(), {
  metres: 3, relief: 0.5, vertexColors: false, envMapIntensity: 0.9,
  head: FLOOR_HEAD.replace('LAMPGLOW', night ? '26.0' : '15.0'),
  color: `
    c *= vec3(0.8, 0.79, 0.765) * (0.8 + big.g * 0.42);
    // Sågade fogar var femte meter, med damm i spåret och stötta kanter
    vec2 g = abs(fract((at + 2.5) / 5.0 + 0.5) - 0.5) * 5.0; float d = min(g.x, g.y), w = max(fwidth(at.x), fwidth(at.y)), thin = min(1.0, 0.007 / w);
    float saw = smoothstep(0.0035 + w, 0.0035, d) * thin, chip = smoothstep(0.018 + mid.b * 0.03, 0.004, d) * smoothstep(0.5, 0.7, mid.r) * min(1.0, 0.02 / w);
    // Spruckor som krupit ut från fogarna
    float vein = abs(big.r * 0.6 + mid.g * 0.4 - 0.5), crack = smoothstep(0.004 + w * 0.06, 0.0, vein) * smoothstep(0.62, 0.72, big.b) * min(1.0, 0.012 / w);
    // Truckarnas däckspår längs gångarna, och fläckar av olja och kaffe
    float run = ${AISLES.slice(0, 4).map((x) => `lane(at.x - (${x.toFixed(1)}))`).join(' + ')};
    run = max(run * smoothstep(-24.0, -20.0, at.y) * smoothstep(26.0, 22.0, at.y), lane(at.y + 26.0) + lane(at.y - 24.6) * 0.8) * (0.25 + 0.9 * smoothstep(0.35, 0.7, mid.g * 0.5 + big.r * 0.5));
    float spill = smoothstep(0.71, 0.77, big.b * 0.72 + mid.g * 0.28);
    c *= 1.0 - run * 0.3; c = mix(c, c * vec3(0.5, 0.47, 0.43), spill * 0.65);
    c = mix(c, vec3(0.05, 0.046, 0.04), max(saw, crack * 0.7)); c = mix(c, c * 1.35, chip * 0.6);
    gN.a = clamp(gN.a * 0.55 + 0.1 + big.r * 0.12 + run * 0.14 - spill * 0.2 + saw * 0.5, 0.06, 1.0);`,
  rough: 'gN.a',
  emit: 'roofGlow(vW, normalize(vec3(gN.x * -0.10, 1.0, gN.y * -0.10)), gN.a)',
}));

// Målade linjer: slitna där däcken går, så att betongen syns igenom
const stripe = () => cached('m_stripe', () => surface('linje', concreteMaps(), {
  metres: 1.3, relief: 0.4, roughness: 0.5, offset: -3,
  color: `c = vec3(0.86 + t.g * 0.28) * (0.86 + mid.g * 0.24);
    float worn = big.g * 0.35 + mid.b * 0.35 + t.g * 0.5; if (worn < 0.415 + 0.06 * mid.r) discard;`,
}));

// ===========================================================================
// Godset
// ===========================================================================

// Wellpapp: fibrer, enstaka mörka flingor och räfflorna som anas genom papperet. 0,8 m per upprepning.
const cartonMaps = () => cached('carton', () => {
  const S = 1024, r = rng(21), n = valueNoise(S, S, 6, 4, r), f = valueNoise(S, S, 230, 2, r), s = streaks(S, 22, 200, 9);
  return build(S, 1.5, (x, y, i) => {
    const flute = Math.cos((x / S) * 6.28318 * 114) * 0.5, speck = f[i] > 0.86 ? 0.16 : 0, k = 0.5 + (n[i] - 0.5) * 0.1 + (f[i] - 0.5) * 0.09 + (s[i] - 0.5) * 0.07 + flute * 0.02 - speck;
    return [0.5 + flute * 0.2 + (f[i] - 0.5) * 0.3, k, k * 0.995, k * 0.985, 0.5 + f[i] * 0.2];
  });
});
// Plywood (björk): vågig ådring och en och annan lagad kvist. 2,4 m per upprepning.
const plyMaps = () => cached('ply', () => {
  const S = 1024, r = rng(31), g1 = streaks(S, 32, 9, 5), g2 = streaks(S, 33, 220, 12), n = valueNoise(S, S, 5, 4, r), knots = Array.from({ length: 9 }, () => [r() * S, r() * S, 6 + r() * 5]);
  return build(S, 1.4, (x, y, i) => {
    let kn = 0; for (const [kx, ky, kr] of knots) kn = Math.max(kn, 1 - Math.hypot((x - kx) * 0.5, y - ky) / kr);
    const ring = Math.sin((y * 0.012 + g1[i] * 9 + n[i] * 3.5) * 6.283), pore = Math.max(0, g2[i] - 0.6) * 2.2, q = (0.5 + ring * 0.045 - pore * 0.11 + (n[i] - 0.5) * 0.1) * (kn > 0 ? 0.72 : 1);
    return [0.6 - pore * 0.2 + ring * 0.02, q, q * 0.97, q * 0.92, 0.5 + pore * 0.3];
  });
});

// ===========================================================================
// Stål
// ===========================================================================

// Ställstolpe: hål var femte centimeter i två rader. UV: u längs stolpen, v tvärs (0,1 m)
const uprightMaps = () => cached('upright', () => {
  const S = 256, r = rng(41), n = valueNoise(S, S, 30, 2, r);
  return build(S, 2.6, (x, y, i) => {
    const u = ((x / S) * 2) % 1, v = y / S, dx = (u - 0.5) * 0.05, e = Math.min(...[0.32, 0.68].map((c) => Math.hypot(Math.max(0, Math.abs(dx) - 0.006), (v - c) * 0.1))), hole = e < 0.0052 ? 1 : 0, rim = Math.max(0, 1 - Math.abs(e - 0.0062) / 0.0016), k = hole ? 0.05 : 0.5 + (n[i] - 0.5) * 0.05 - rim * 0.06;
    return [hole ? 0.1 : 0.6, k, k, k, hole ? 0.9 : 0.5];
  });
});
// Durkplåt: korta ribbor som ligger om varandra. 0,16 m per upprepning.
const treadMaps = () => cached('tread', () => {
  const S = 256, r = rng(51), n = valueNoise(S, S, 40, 2, r);
  return build(S, 5, (x, y, i) => {
    let h = 0; const q = S / 4;
    for (let a = -1; a < 5; a++) for (let b = -1; b < 5; b++) { const dx = x - (a + 0.5) * q, dy = y - (b + 0.5) * q, s = (a + b) & 1 ? 1 : -1, u = (dx + dy * s) * 0.7071, v = (dy - dx * s) * 0.7071; h = Math.max(h, 1 - Math.hypot(u / 27, v / 6.5)); }
    const k = 0.44 + Math.min(1, h * 2.4) * 0.16 + (n[i] - 0.5) * 0.08; return [Math.min(1, h * 2.2) * 0.5 + n[i] * 0.05, k, k, k, h > 0 ? 0.32 : 0.6];
  });
});
// Väggpanel: raka fogar var meter och en grund profil emellan. 1 m per upprepning, u tvärs panelen.
const claddingMaps = () => cached('cladding', () => {
  const S = 512, s = streaks(S, 61, 14, 5);
  return build(S, 5, (x, y, i) => {
    const e = Math.min(x, S - x), joint = Math.max(0, 1 - e / 3), p = (x % 64) / 64, prof = Math.min(1, Math.max(0, Math.min(p, 1 - p) * 12 - 0.8)), k = (0.5 + (s[y * S + x] - 0.5) * 0.02) * (1 - joint * 0.5);
    return [0.5 + prof * 0.1 - joint * 0.4, k, k, k, 0.5 + joint * 0.3];
  });
});
// Trapetsplåt i taket: djupa rännor var tjugonde centimeter. 0,8 m per upprepning.
const roofMaps = () => cached('roofdeck', () => {
  const S = 256;
  return build(S, 9, (x) => { const p = ((x / S) * 4) % 1, h = Math.min(1, Math.max(0, (Math.abs(p - 0.5) - 0.17) * 9)), k = 0.34 + h * 0.2; return [h, k, k, k, 0.6]; });
});

const chipped = (at) => `c *= 2.0; c *= 0.9 + mid.g * 0.18;
    { float hit = smoothstep(${at}, 0.0, vW.y) * 0.5 + 0.12, n = mid.b * 0.6 + big.g * 0.4; c = mix(c, vec3(0.16, 0.15, 0.14), smoothstep(0.74 - hit * 0.32, 0.8 - hit * 0.32, n) * 0.85); }`;

export const MATERIALS = {
  ...BASE,
  carton: () => cached('m_carton', () => surface('kartong', cartonMaps(), { metres: 0.8, tri: false, relief: 0.35, roughness: 0.92, envMapIntensity: 0.7, color: 'c *= 2.0; c *= 0.9 + mid.g * 0.18;' })),
  plastic: () => cached('m_plastic', () => surface('plast', plasterMaps(), { metres: 0.2, relief: 0.12, roughness: 0.44 })),
  ply: () => cached('m_ply', () => surface('plywood', plyMaps(), { metres: 2.4, tri: false, relief: 0.4, roughness: 0.66, color: 'c *= 2.0; c *= 0.86 + mid.g * 0.24;' })),
  // Skivorna man kör på: dammiga och svarta efter däck
  deck: () => cached('m_deck', () => surface('korskiva', plyMaps(), { metres: 2.4, tri: false, relief: 0.5, roughness: 0.62, offset: -4, color: `c *= 2.0; c *= 0.84 + big.g * 0.3;
    { vec2 s = abs(fract(vec2(at.x / 1.22, at.y / 1.6 + 0.5)) - 0.5) * vec2(1.22, 1.6); float seam = smoothstep(0.004, 0.0015, min(0.61 - s.x, 0.8 - s.y)); c *= 1.0 - seam * 0.7; }
    c = mix(c, c * vec3(0.5, 0.46, 0.42), smoothstep(0.42, 0.78, mid.b * 0.6 + big.r * 0.4) * 0.62);` })),
  tread: () => cached('m_tread', () => surface('durk', treadMaps(), { metres: 0.16, tri: false, relief: 0.8, roughness: 0.6, metalness: 0.75, offset: -4, color: 'c *= 2.0; c *= 0.8 + big.g * 0.4; c = mix(c, c * vec3(0.62, 0.52, 0.42), smoothstep(0.5, 0.8, mid.b * 0.5 + big.r * 0.5) * 0.7);' })),
  upright: () => cached('m_upright', () => surface('stolpe', uprightMaps(), { metres: 0.1, tri: false, relief: 0.6, roughness: 0.5, color: chipped('0.9') })),
  enamel: () => cached('m_enamel', () => surface('stallack', paintMaps(), { metres: 0.3, relief: 0.2, roughness: 0.46, color: chipped('0.7') })),
  galv: () => cached('m_galv', () => surface('galv', brushedMaps(), { metres: 0.45, relief: 0.1, roughness: 0.52, metalness: 0.7, color: 'c *= 2.0; c *= 0.82 + mid.b * 0.36;' })),
  concrete: () => cached('m_plinth', () => surface('sockel', concreteMaps(), { metres: 2, relief: 0.8, roughness: 0.9, color: 'c *= 2.0; c = mix(c, c * vec3(0.55, 0.52, 0.48), smoothstep(0.5, 0.0, vW.y) * (0.3 + mid.b * 0.6));' })),
  wall: () => cached('m_wall', () => surface('vagg', claddingMaps(), { metres: 1, relief: 0.7, roughness: 0.62, envMapIntensity: 0.6, color: 'c *= 2.0; c *= 0.93 + big.g * 0.12; c = mix(c, c * vec3(0.7, 0.67, 0.62), smoothstep(2.6, 1.0, vW.y) * mid.b * 0.6);' })),
  ceiling: () => cached('m_roof', () => surface('takplat', roofMaps(), { metres: 0.8, relief: 0.9, roughness: 0.7, side: THREE.DoubleSide, envMapIntensity: 0.5 })),
  stripe,
  // Tryck, etiketter och skyltar ligger strax utanpå ytan de sitter på
  print: () => cached('m_print', () => std({ map: atlas(), roughness: 0.62, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })),
  // Sträckfilm runt godset: nästan osynlig rakt på, blank på snedden
  film: () => cached('m_film', () => surface('film', brushedMaps(), { metres: 0.7, relief: 1.1, roughness: 0.2, rough: '0.16 + gN.a * 0.2', transparent: true, opacity: 0.2, depthWrite: false, envMapIntensity: 1.7, color: 'c = vec3(0.92, 0.95, 0.97);' })),
};
