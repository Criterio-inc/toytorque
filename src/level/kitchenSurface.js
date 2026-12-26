import * as THREE from 'three';
import { rng, artCache, valueNoise } from './artKit.js';
import { build, streaks, surface, plasterMaps, weaveMaps, brushedMaps, paintMaps, std, BASE } from './surfaceKit.js';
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

// ===========================================================================
// Golven
// ===========================================================================

export const TILE = 0.3; // klinkerplattans sida
 // plattor per upprepning, i varje led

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
// baked: rumsbanorna räknar in lampljuset i hörnens färg (roomPlan.js)
export const parquetMaterial = (baked = false) => cached('m_parquet' + baked, () => surface('parquet' + baked, parquetMaps(), {
  metres: STAVE * FISH * 2, turn: true, relief: 0.75, vertexColors: baked, offset: -3, envMapIntensity: 0.95,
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

// Pärlspont: spont med en smal pärla var nionde centimeter, 36 cm per upprepning
const beadMaps = () => cached('beadMaps', () => {
  const S = 512, W = S / 4, s = streaks(S, 91, 120, 5);
  return build(S, 7, (x, y) => {
    const u = x % W, v = s[x * S + y], bead = Math.abs(u - 14) < 9 ? Math.sqrt(1 - ((u - 14) / 9) ** 2) : 0, groove = Math.max(0, 1 - Math.abs(u - 3) / 3.4, 1 - Math.abs(u - 25) / 2.4), k = (0.5 + (v - 0.5) * 0.06) * (1 - groove * 0.62);
    return [0.6 + bead * 0.1 - groove * 0.42 + (v - 0.5) * 0.02, k, k, k, 0.5];
  });
});
// Glaserat kakel 15 × 7,5 cm i förband, med handgjord ojämnhet. 0,6 m per upprepning.
const subwayMaps = () => cached('subwayMaps', () => {
  const S = 512, w = S / 4, h = S / 8, r = rng(41), n = valueNoise(S, S, 12, 3, r), tone = Array.from({ length: 40 }, () => 0.9 + r() * 0.12);
  return build(S, 3, (x, y, i) => {
    const b = Math.floor(y / h), X = (x + (b % 2) * w / 2) % S, a = Math.floor(X / w), e = Math.min(X - a * w, w - 1 - (X - a * w), y - b * h, h - 1 - (y - b * h)), fog = e < 1.8 ? 1 : 0, edge = Math.max(0, 1 - e / 7), k = fog ? 0.36 : 0.72 * tone[b * 4 + a] * (0.96 + n[i] * 0.08);
    return [0.8 - edge * edge * 0.4 - fog * 0.2 + n[i] * 0.16, k, k * 0.985, k * 0.94, fog ? 0.95 : 0.12 + edge * 0.1];
  });
});

export const MATERIALS = {
  ...BASE,
  block: () => cached('m_block', () => surface('block', blockMaps(), { metres: 1.2, tri: false, relief: 0.6, roughness: 0.55, color: 'c *= 2.0; c *= 0.84 + big.g * 0.3; c = mix(c, c * vec3(0.72, 0.64, 0.54), smoothstep(0.55, 0.85, mid.b) * 0.5);' })),
  // Rampernas skivor ligger ovanpå vägytan och är repade och dammiga av däcken
  ramp: () => cached('m_ramp', () => surface('ramp', blockMaps(), { metres: 1.2, tri: false, relief: 0.7, roughness: 0.62, offset: -4, color: 'c *= 2.0; c *= 0.8 + big.g * 0.36; c = mix(c, c * vec3(0.56, 0.5, 0.44), smoothstep(0.45, 0.8, mid.b * 0.6 + big.r * 0.4) * 0.6);' })),
  brass: () => cached('m_brass', () => surface('brass', brushedMaps(), { metres: 0.2, relief: 0.06, roughness: 0.32, metalness: 0.95 })),
  black: () => cached('m_black', () => std({ roughness: 0.16, metalness: 0.2 })),
  ceramic: () => cached('m_cer', () => surface('ceramic', plasterMaps(), { metres: 0.7, relief: 0.05, roughness: 0.2 })),
  fabric: () => cached('m_fab', () => surface('fabric', weaveMaps(), { metres: 0.13, relief: 0.8, roughness: 0.95, envMapIntensity: 0.6, color: 'c *= 2.0; c *= 0.84 + mid.g * 0.28;' })),
  plant: () => cached('m_plant', () => surface('plant', paintMaps(), { metres: 0.2, relief: 0.35, roughness: 0.5, side: THREE.DoubleSide })),
  soil: () => cached('m_soil', () => surface('soil', plasterMaps(), { metres: 0.16, relief: 1.4, roughness: 1, color: 'c *= 1.2 + (t.a - 0.5) * 2.4;' })),
  paper: () => cached('m_paper', () => surface('paper', brushedMaps(), { metres: 0.05, relief: 0.5, roughness: 0.95 })),
  tile: () => cached('m_tile', () => surface('subway', subwayMaps(), { tri: false, relief: 0.7, roughness: 0.2, rough: 'gN.a', color: 'c *= 1.0;' })),
  wall: () => cached('m_wall', () => surface('wall', plasterMaps(), { metres: 0.6, relief: 0.34, roughness: 0.92, envMapIntensity: 0.8, color: 'c *= 2.0; c *= 0.95 + big.g * 0.09;' })),
  panel: () => cached('m_panel', () => surface('panel', beadMaps(), { metres: 0.36, relief: 0.8, roughness: 0.55, color: `
    c *= 2.0; c *= 0.94 + mid.g * 0.12;
    c = mix(c, c * vec3(0.62, 0.57, 0.5), smoothstep(0.3, 0.02, vW.y) * (0.25 + mid.b * 0.5)); // skor, moppar och bilar når längst ner` })),
  ceiling: () => cached('m_ceil', () => surface('ceiling', beadMaps(), { metres: 0.54, relief: 0.6, roughness: 0.8, color: 'c *= 2.0; c *= 0.93 + big.g * 0.13;' })),
  facade: () => sidingMaterial(),
  decal: () => cached('m_decal', () => std({ map: atlas(), roughness: 0.55 })),
  water: () => cached('m_water', () => std({ roughness: 0.03, metalness: 0, transparent: true, opacity: 0.3, depthWrite: false, envMapIntensity: 0.9, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -3 })),
  tray: () => cached('m_tray', () => surface('tray', brushedMaps(), { metres: 0.5, relief: 0.2, roughness: 0.42, metalness: 0.85, offset: -4, color: 'c *= 2.0; c = mix(c, c * vec3(0.5, 0.42, 0.36), smoothstep(0.5, 0.8, mid.b * 0.6 + big.g * 0.4) * 0.7);' })),
};

// ===========================================================================
// Mattorna
// ===========================================================================

