import * as THREE from 'three';
import { rng, artCache, valueNoise } from './artKit.js';
import { build, streaks, surface, paintMaps, plasterMaps, brushedMaps, std } from './surfaceKit.js';
import { atlas } from './lagretAtlas.js';

// ---------------------------------------------------------------------------
// Lagrets ytor i närbild: wellpapp, plywood, hålade ställstolpar, stötta
// plåtlacker, tryck och sträckfilm. Betong och durkplåt ligger i siteSurface.js.
// ---------------------------------------------------------------------------

const cached = artCache();
const cartonMaps = () => cached('carton', () => {
  const S = 1024, r = rng(21), n = valueNoise(S, S, 6, 4, r), f = valueNoise(S, S, 230, 2, r), s = streaks(S, 22, 200, 9);
  return build(S, 1.5, (x, y, i) => {
    const flute = Math.cos((x / S) * 6.28318 * 114) * 0.5, speck = f[i] > 0.86 ? 0.16 : 0, k = 0.5 + (n[i] - 0.5) * 0.1 + (f[i] - 0.5) * 0.09 + (s[i] - 0.5) * 0.07 + flute * 0.02 - speck;
    return [0.5 + flute * 0.2 + (f[i] - 0.5) * 0.3, k, k * 0.995, k * 0.985, 0.5 + f[i] * 0.2];
  });
});
const plyMaps = () => cached('ply', () => {
  const S = 1024, r = rng(31), g1 = streaks(S, 32, 9, 5), g2 = streaks(S, 33, 220, 12), n = valueNoise(S, S, 5, 4, r), knots = Array.from({ length: 9 }, () => [r() * S, r() * S, 6 + r() * 5]);
  return build(S, 1.4, (x, y, i) => {
    let kn = 0; for (const [kx, ky, kr] of knots) kn = Math.max(kn, 1 - Math.hypot((x - kx) * 0.5, y - ky) / kr);
    const ring = Math.sin((y * 0.012 + g1[i] * 9 + n[i] * 3.5) * 6.283), pore = Math.max(0, g2[i] - 0.6) * 2.2, q = (0.5 + ring * 0.045 - pore * 0.11 + (n[i] - 0.5) * 0.1) * (kn > 0 ? 0.72 : 1);
    return [0.6 - pore * 0.2 + ring * 0.02, q, q * 0.97, q * 0.92, 0.5 + pore * 0.3];
  });
});
const uprightMaps = () => cached('upright', () => {
  const S = 256, r = rng(41), n = valueNoise(S, S, 30, 2, r);
  return build(S, 2.6, (x, y, i) => {
    const u = ((x / S) * 2) % 1, v = y / S, dx = (u - 0.5) * 0.05, e = Math.min(...[0.32, 0.68].map((c) => Math.hypot(Math.max(0, Math.abs(dx) - 0.006), (v - c) * 0.1))), hole = e < 0.0052 ? 1 : 0, rim = Math.max(0, 1 - Math.abs(e - 0.0062) / 0.0016), k = hole ? 0.05 : 0.5 + (n[i] - 0.5) * 0.05 - rim * 0.06;
    return [hole ? 0.1 : 0.6, k, k, k, hole ? 0.9 : 0.5];
  });
});

const chipped = (at) => `c *= 2.0; c *= 0.9 + mid.g * 0.18;
    { float hit = smoothstep(${at}, 0.0, vW.y) * 0.5 + 0.12, n = mid.b * 0.6 + big.g * 0.4; c = mix(c, vec3(0.16, 0.15, 0.14), smoothstep(0.86 - hit * 0.3, 0.92 - hit * 0.3, n * 0.62 + t.a * 0.38) * 0.7); }`;

export const GODS = {
  carton: () => cached('m_carton', () => surface('kartong', cartonMaps(), { metres: 0.8, tri: false, relief: 0.35, roughness: 0.92, envMapIntensity: 0.7, color: 'c *= 2.0; c *= 0.9 + mid.g * 0.18;' })),
  plastic: () => cached('m_plastic', () => surface('plast', plasterMaps(), { metres: 0.2, relief: 0.12, roughness: 0.44 })),
  ply: () => cached('m_ply', () => surface('plywood', plyMaps(), { metres: 2.4, tri: false, relief: 0.4, roughness: 0.66, color: 'c *= 2.0; c *= 0.86 + mid.g * 0.24;' })),
  upright: () => cached('m_upright', () => surface('stolpe', uprightMaps(), { metres: 0.1, tri: false, relief: 0.6, roughness: 0.5, color: chipped('0.9') })),
  enamel: () => cached('m_enamel', () => surface('stallack', paintMaps(), { metres: 0.3, relief: 0.2, roughness: 0.46, color: chipped('0.7') })),
  galv: () => cached('m_galv', () => surface('galv', brushedMaps(), { metres: 0.45, relief: 0.1, roughness: 0.52, metalness: 0.7, color: 'c *= 2.0; c *= 0.82 + mid.b * 0.36;' })),
  // Tryck, etiketter och skyltar ligger strax utanpå ytan de sitter på
  print: () => cached('m_print', () => std({ map: atlas(), roughness: 0.62, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })),
  // Sträckfilm runt godset: nästan osynlig rakt på, blank på snedden
  film: () => cached('m_film', () => surface('film', brushedMaps(), { metres: 0.7, relief: 1.1, roughness: 0.2, rough: '0.16 + gN.a * 0.2', transparent: true, opacity: 0.2, depthWrite: false, envMapIntensity: 1.7, color: 'c = vec3(0.92, 0.95, 0.97);' })),
};
