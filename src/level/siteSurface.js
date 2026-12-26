import * as THREE from 'three';
import { rng, artCache, valueNoise, canvas, toTex, atlasPlane } from './artKit.js';
import { build, streaks, surface, plasterMaps } from './surfaceKit.js';

const cached = artCache();

// ---------------------------------------------------------------------------
// Byggnadsytor som Saluhallen, Gränden, Verkstaden och Varvet delar: tegel,
// betong, gatsten, klinker, plank, korrugerad plåt och durkplåt. Kartorna är
// grå och tonas av vertexfärgen, om inget annat står. Skyltmålaren ligger sist.
// ---------------------------------------------------------------------------

const wrap = (v, n) => ((v % n) + n) % n;
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// Tegel 25 x 7,5 cm i löpförband med ljus fog, 2 x 1,2 m per upprepning
const brickMaps = () => cached('brick', () => {
  const S = 1024, r = rng(301), n = valueNoise(S, S, 90, 3, r), big = valueNoise(S, S, 5, 3, r), T = Array.from({ length: 256 }, () => [0.78 + r() * 0.44, r()]), bw = S / 8, bh = S / 16;
  return build(S, 2.6, (x, y, i) => {
    const row = Math.floor(y / bh), u = wrap(x + (row % 2) * bw / 2 + (n[i] - 0.5) * 7, S), a = Math.floor(u / bw), e = Math.min(u % bw, bw - (u % bw), (y % bh) * 1, bh - (y % bh)) + (n[i] - 0.5) * 5, m = smooth(4, 9, e), [k, q] = T[(row * 8 + a) % 256], v = 0.44 * k * (0.86 + n[i] * 0.28), dark = q > 0.92 ? 0.55 : 1;
    const f = 0.62 + (n[i] - 0.5) * 0.12;
    return [m * 0.8 + n[i] * 0.2, f + (v * dark - f) * m, f + (v * dark - f) * m, f + (v * dark * 0.98 - f) * m, 0.5 + big[i] * 0.2];
  });
});
// Slät gjuten betong med porer, 2,4 m per upprepning
export const concreteMaps = () => cached('concrete', () => {
  const S = 1024, r = rng(311), n = valueNoise(S, S, 6, 5, r), f = valueNoise(S, S, 160, 2, r), P = Array.from({ length: 260 }, () => [r() * S, r() * S, 1 + r() * r() * 5]), pit = new Float32Array(S * S);
  for (const [px, py, R] of P) for (let y = -R - 1; y <= R + 1; y++) for (let x = -R - 1; x <= R + 1; x++) { const d = Math.hypot(x, y) / R; if (d < 1) pit[wrap(Math.round(py + y), S) * S + wrap(Math.round(px + x), S)] = 1 - d * d; }
  return build(S, 1.7, (x, y, i) => { const k = 0.5 + (n[i] - 0.5) * 0.26 + (f[i] - 0.5) * 0.07 - pit[i] * 0.2; return [0.7 + (f[i] - 0.5) * 0.35 - pit[i] * 0.6, k, k * 0.99, k * 0.96, 0.4 + n[i] * 0.35]; });
});
// Rektangulär gatsten i förband, kullrig: 12 x 18 cm, 1,44 x 1,44 m per upprepning
const cobbleMaps = () => cached('cobble', () => {
  const S = 1024, r = rng(321), n = valueNoise(S, S, 70, 3, r), cols = 8, rows = 12, bw = S / cols, bh = S / rows, T = Array.from({ length: cols * rows }, () => [r() - 0.5, r() - 0.5, 0.68 + r() * 0.6, r(), r() - 0.5]);
  return build(S, 7, (x, y, i) => {
    const row = Math.floor(y / bh), ux = wrap(x + (row % 2) * bw / 2, S), a = Math.floor(ux / bw), [ox, oy, k, t, tilt] = T[row * cols + a];
    const u = ((ux % bw) / bw - 0.5) * 2 + ox * 0.07, v = ((y % bh) / bh - 0.5) * 2 + oy * 0.09, d = (Math.abs(u * 1.07) ** 5 + Math.abs(v * 1.12) ** 5) ** 0.2 + (n[i] - 0.5) * 0.16, m = 1 - smooth(0.86, 1.02, d), dome = Math.max(0, 1 - (u * u + v * v) * 0.42);
    const g = 0.42 * k * (0.84 + n[i] * 0.32), s = 0.13 + n[i] * 0.08, warm = t > 0.6 ? 1.07 : 1;
    return [m * (0.42 + dome * 0.46 + tilt * u * 0.1) + n[i] * 0.06, s + (g * warm - s) * m, s + (g - s) * m, s * 0.9 + (g * (2 - warm) - s * 0.9) * m, m ? 0.22 + n[i] * 0.4 : 0.95];
  });
});
// Plattor utan egen färg, n per upprepning, slitna i kanterna
const slabMaps = (n = 2, key = 'slab') => cached(key + n, () => {
  const S = 1024, r = rng(331 + n), f = valueNoise(S, S, 60, 3, r), c = valueNoise(S, S, 4, 5, r), T = Array.from({ length: n * n }, () => 0.86 + r() * 0.28), w = S / n;
  return build(S, 2.6, (x, y, i) => { const e = Math.min(x % w, w - (x % w), y % w, w - (y % w)) + (f[i] - 0.5) * 3, m = smooth(2, 5.5, e), k = (0.45 + (c[i] - 0.5) * 0.14 + (f[i] - 0.5) * 0.07) * T[Math.floor(y / w) * n + Math.floor(x / w)], g = 0.2; return [m * (0.8 + f[i] * 0.12) - Math.max(0, 1 - e / 16) * 0.08, g + (k - g) * m, g + (k - g) * m, g + (k - g) * m, 0.26 + c[i] * 0.42 + (1 - m) * 0.4]; });
});
// Plank i längder, 14 cm breda längs v, 1,12 x 3,4 m
const plankMaps = () => cached('plank', () => {
  const S = 1024, r = rng(341), g1 = streaks(S, 342, 60, 4), g2 = streaks(S, 343, 320, 10), P = 8, w = S / P, T = Array.from({ length: P * 2 }, () => [0.72 + r() * 0.5, r(), r()]), n = valueNoise(S, S, 8, 4, r);
  return build(S, 3.2, (x, y, i) => { // ådring längs x
    const b = Math.floor(y / w), cut = T[b][1] * S, seg = wrap(x - cut, S) < S / 2 ? 0 : 1, [k] = T[b + seg * P], j = wrap(x - cut, S / 2), e = Math.min(y % w, w - (y % w)), je = Math.min(j, S / 2 - j), m = smooth(1.5, 5, e) * smooth(0.5, 3, je), nail = (Math.hypot(je - 14, (y % w) - w * 0.25) < 3.4 || Math.hypot(je - 14, (y % w) - w * 0.75) < 3.4) ? 1 : 0;
    const crack = Math.max(0, g2[i] - 0.63) * 2.6, v = (0.44 + (g1[i] - 0.5) * 0.3 + (n[i] - 0.5) * 0.1 - crack * 0.24) * k * (1 - nail * 0.55), q = 0.05;
    return [m * (0.8 - crack * 0.5 + (g1[i] - 0.5) * 0.12) - nail * 0.1, q + (v * 1.02 - q) * m, q + (v * 0.98 - q) * m, q + (v * 0.92 - q) * m, 0.55 + g1[i] * 0.3];
  });
});
// Durkplåt: korslagda ränder, 0,24 m per upprepning
const plateMaps = () => cached('plate', () => {
  const S = 256, n = valueNoise(S, S, 7, 4, rng(351));
  return build(S, 2.4, (x, y, i) => { let h = 0; for (const [ox, oy, q] of [[0, 0, 1], [32, 32, -1]]) { const u = wrap(x + ox, 64) - 32, v = wrap(y + oy, 64) - 32, a = (u + v * q) * 0.7071, b = (u - v * q) * 0.7071; h = Math.max(h, 1 - Math.sqrt((a / 21) ** 2 + (b / 5) ** 2)); } h = Math.max(0, Math.min(1, h * 2.4)); const k = 0.42 + h * 0.2 + (n[i] - 0.5) * 0.16; return [h, k, k, k, 0.36 + n[i] * 0.3 - h * 0.12]; });
});
// Schackrutigt klinker, två färger i kartan. tile = rutans mått i meter
const checkMaps = (key, A, B, seed) => cached('check' + key, () => {
  const S = 1024, r = rng(seed), f = valueNoise(S, S, 130, 2, r), c = valueNoise(S, S, 5, 4, r), n = 4, w = S / n, T = Array.from({ length: 16 }, () => [0.8 + r() * 0.36, r()]);
  return build(S, 2.4, (x, y, i) => {
    const a = Math.floor(x / w), b = Math.floor(y / w), e = Math.min(x % w, w - (x % w), y % w, w - (y % w)) + (f[i] - 0.5) * 3, m = smooth(2, 5, e), [t] = T[b * 4 + a], P = (a + b) % 2 ? A : B, k = t * (0.8 + c[i] * 0.4) * (0.94 + f[i] * 0.12), g = 0.2;
    return [m * 0.85 - Math.max(0, 1 - e / 14) * 0.1 + f[i] * 0.06, g + (P[0] * k - g) * m, g * 0.92 + (P[1] * k - g * 0.92) * m, g * 0.8 + (P[2] * k - g * 0.8) * m, 0.2 + c[i] * 0.42 + (1 - m) * 0.5];
  });
});

const dirt = 'c *= 2.0; c *= 0.82 + mid.g * 0.36; c *= 0.9 + big.g * 0.2;';
const foot = ' c = mix(c, c * vec3(0.6, 0.55, 0.48), smoothstep(0.55, 0.0, vW.y) * (0.25 + mid.b * 0.5));'; // smuts nertill på väggar
export const checkMaterial = (key, A, B, seed, { tile = 0.4, wet = 0 } = {}) => () => cached('m_check' + key, () => surface('check' + key, checkMaps(key, A, B, seed), { metres: tile * 4, relief: 0.7, roughness: 0.4, offset: -3, rough: wet ? `mix(gN.a, 0.06, smoothstep(${(0.62 - wet * 0.4).toFixed(2)}, 0.75, gM.b))` : 'gN.a', color: 'c *= 0.84 + mid.g * 0.3; c = mix(c, c * vec3(0.7, 0.63, 0.55), smoothstep(0.5, 0.85, mid.b) * 0.4);' }));
export const SITE = {
  brick: () => cached('m_brick', () => surface('tegel', brickMaps(), { metres: 2, relief: 0.8, roughness: 0.9, color: dirt + foot })),
  concrete: () => cached('m_conc', () => surface('betong', concreteMaps(), { metres: 2.4, relief: 0.6, roughness: 0.85, color: dirt })),
  concwall: () => cached('m_concw', () => surface('betongvagg', concreteMaps(), { metres: 2.4, relief: 0.6, roughness: 0.9, color: dirt + foot })),
  render: () => cached('m_render', () => surface('puts', plasterMaps(), { metres: 0.8, relief: 0.6, roughness: 0.95, color: dirt + foot + ' c = mix(c, c * 0.78, smoothstep(0.62, 0.8, big.b) * 0.7);' })),
  cobble: () => cached('m_cobble', () => surface('gatsten', cobbleMaps(), { metres: 1.44, relief: 1.1, roughness: 0.7, offset: -3, rough: 'mix(gN.a, 0.1, smoothstep(0.42, 0.7, gM.b) * 0.8)', envMapIntensity: 1.2, color: 'c *= 2.0; c *= 0.76 + mid.g * 0.44; c = mix(c, c * 0.6, smoothstep(0.42, 0.7, mid.b) * 0.7);' })),
  slab: () => cached('m_slab', () => surface('stenplatta', slabMaps(2), { metres: 1.6, relief: 0.7, roughness: 0.7, rough: 'gN.a + 0.2', color: dirt })),
  plank: () => cached('m_plank', () => surface('plank', plankMaps(), { metres: 1.12, tri: false, relief: 0.9, roughness: 0.8, offset: -2, color: dirt })),
  plankwall: () => cached('m_plankw', () => surface('plankvagg', plankMaps(), { metres: 1.12, tri: false, relief: 0.9, roughness: 0.85, color: dirt + foot })),
  planklong: () => cached('m_plankl', () => surface('planklangs', plankMaps(), { metres: 1.12, tri: false, swap: true, relief: 0.9, roughness: 0.8, offset: -2, color: dirt })), // bräderna ligger längs vägen
  boards: () => cached('m_boards', () => surface('lockpanel', plankMaps(), { metres: 1.12, tri: false, swap: true, relief: 1.0, roughness: 0.88, side: THREE.DoubleSide, color: dirt + ' c = mix(c, vec3(0.3, 0.27, 0.23) * (0.6 + t.g), smoothstep(0.62, 0.95, mid.b * 0.6 + t.a * 0.5) * 0.5);' })), // stående målad panel, sliten till trä
  plate: () => cached('m_plate', () => surface('durk', plateMaps(), { metres: 0.24, relief: 0.8, roughness: 0.45, metalness: 0.75, offset: -2, color: 'c *= 1.7; c *= 0.8 + mid.g * 0.4;' })),
  // Korrugerad plåt: vågen räknas i skuggaren, 8 cm mellan topparna, stående
  corrugated: () => cached('m_corr', () => surface('korrugerad', plasterMaps(), { metres: 0.7, relief: 0.3, roughness: 0.5, metalness: 0.35, color: dirt + foot + ' { float a = at.x * 78.54; gN.x += cos(a) * 0.9; c *= 0.86 + 0.16 * sin(a); }' })),
};

// --- Skyltar -------------------------------------------------------------------------
// signs('namn', { nyckel: { t: ['rad 1', 'rad 2'], bg, fg, font, frame, draw(x, w, h) } }) ger
// { material, plane(nyckel, bredd, höjd) }. Åtta rader och fyra kolumner, 512 x 256 punkter var.
export function signs(name, defs) {
  const keys = Object.keys(defs), uv = (key) => { const i = keys.indexOf(key), a = i % 4, b = Math.floor(i / 4), e = 0.0015; return [a / 4 + e, 1 - (b + 1) / 8 + e, (a + 1) / 4 - e, 1 - b / 8 - e]; };
  return {
    plane: (key, w, h = w / 2) => atlasPlane(w, h, uv(key)),
    material: () => cached('signs_' + name, () => {
      const [c, x] = canvas(2048); x.fillStyle = '#888'; x.fillRect(0, 0, 2048, 2048);
      keys.forEach((k, i) => {
        const d = defs[k], X = (i % 4) * 512, Y = Math.floor(i / 4) * 256; x.save(); x.translate(X, Y); x.beginPath(); x.rect(0, 0, 512, 256); x.clip(); x.fillStyle = d.bg ?? '#1f2a26'; x.fillRect(0, 0, 512, 256);
        if (d.frame) { x.strokeStyle = d.frame; x.lineWidth = 9; x.strokeRect(14, 14, 484, 228); }
        d.draw?.(x, 512, 256);
        const L = d.t ?? [], font = d.font ?? "'Lilita One', 'Arial Rounded MT Bold', sans-serif"; x.fillStyle = d.fg ?? '#f1e6c8'; x.textAlign = 'center'; x.textBaseline = 'middle';
        L.forEach((t, j) => { let s = d.size?.[j] ?? (L.length === 1 ? 118 : j ? 58 : 92); x.font = `${s}px ${font}`; const W = x.measureText(t).width; if (W > 440) { s *= 440 / W; x.font = `${s}px ${font}`; } x.fillText(t, 256, L.length === 1 ? 134 : 128 + (j - (L.length - 1) / 2) * (L.length > 2 ? 66 : 92)); });
        // slitage
        const r = rng(i + 5); x.globalAlpha = 0.1; for (let q = 0; q < 60; q++) { x.fillStyle = r() < 0.5 ? '#000' : '#fff'; x.fillRect(r() * 512, r() * 256, 2 + r() * 26, 1 + r() * 2); } x.restore();
      });
      const t = toTex(c, { repeat: false }); t.anisotropy = 8;
      return new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    }),
  };
}
