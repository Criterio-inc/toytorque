import * as THREE from 'three';
import { rng, canvas, toTex, artCache, valueNoise } from './artKit.js';
import { build, surface, weaveMaps, plasterMaps, woodMaps } from './surfaceKit.js';
import { MATERIALS as HOME, parquetMaterial } from './kitchenSurface.js';

const cached = artCache();

// ---------------------------------------------------------------------------
// Våningens ytor: tapeter, mattorna som är vägen, schackrutigt kökskalk,
// badrummets mosaik och barnkammarens vägmatta. Möblernas material kommer ur
// kitchenSurface.js.
// ---------------------------------------------------------------------------

// Medaljongtapet: motiv i halvförskjutna rader, 0,48 m per upprepning. Tonas av vertexfärgen.
const damaskMaps = () => cached('damask', () => {
  const S = 512, n = valueNoise(S, S, 90, 2, rng(21));
  const motif = (u, v) => { // spegelvänd ranka med blad och en knopp
    const a = Math.abs(u), stem = Math.abs(a - 0.23 * Math.cos(v * 2.9) ** 2) < 0.022, bud = (a / 0.13) ** 2 + ((v - 0.08) / 0.2) ** 2 < 1, core = (a / 0.05) ** 2 + ((v - 0.06) / 0.1) ** 2 < 1;
    let leaf = false; for (const [x, y, q] of [[0.17, -0.24, 0.7], [0.3, 0.02, -0.5], [0.12, 0.38, 1.1], [0.27, 0.27, 0.3]]) { const dx = a - x, dy = v - y, c = Math.cos(q), s = Math.sin(q); if (((dx * c + dy * s) / 0.1) ** 2 + ((dy * c - dx * s) / 0.035) ** 2 < 1) leaf = true; }
    return (bud && !core) || stem || leaf ? 1 : 0;
  };
  return build(S, 1.2, (x, y, i) => {
    let u = x / S, v = y / S, m = 0; for (const [ox, oy] of [[0, 0], [0.5, 0.5]]) { const a = ((u + ox) % 1) * 2 - 1, b = ((v + oy) % 1) * 2 - 1; m = Math.max(m, motif(a, b)); }
    const k = 0.44 + m * 0.15 + (n[i] - 0.5) * 0.04; return [0.5 + m * 0.3 + n[i] * 0.2, k, k, k * 0.97, m ? 0.35 : 0.75];
  });
});
// Randig tapet med smal bård i randen, 0,36 m per upprepning
const stripeMaps = () => cached('stripe', () => {
  const S = 512, n = valueNoise(S, S, 80, 2, rng(23));
  return build(S, 0.8, (x, y, i) => { const u = (x / S * 3) % 1, a = u < 0.5 ? 1 : 0, l = Math.abs(u - 0.06) < 0.012 || Math.abs(u - 0.44) < 0.012 ? 1 : 0, k = 0.46 + a * 0.06 - l * 0.12 + (n[i] - 0.5) * 0.03; return [0.5 + n[i] * 0.3, k, k, k, 0.7 - a * 0.2]; });
});
// Barnkammarens tapet: stjärnor och prickar i två storlekar, 0,6 m per upprepning
const starMaps = () => cached('stars', () => {
  const S = 512, r = rng(31), P = Array.from({ length: 22 }, (_, i) => [r() * S, r() * S, i % 3 ? 5 + r() * 4 : 17 + r() * 6, i % 3 === 0, r() * 6]), n = valueNoise(S, S, 70, 2, r);
  return build(S, 0.4, (x, y, i) => {
    let m = 0; for (const [px, py, R, star, q] of P) { const dx = ((x - px + S * 1.5) % S) - S / 2, dy = ((y - py + S * 1.5) % S) - S / 2, d = Math.hypot(dx, dy); if (d > R) continue; if (!star || d < R * (0.55 + 0.45 * Math.cos((Math.atan2(dy, dx) + q) * 5))) m = 1; }
    const k = 0.46 + (n[i] - 0.5) * 0.03; return [0.5, k + m * 0.3, k + m * 0.28, k + m * 0.2, 0.7];
  });
});
// Schackrutor 40 cm i sliten sten, svart och benvit, 0,8 m per upprepning
const chessMaps = () => cached('chess', () => {
  const S = 1024, r = rng(41), n = valueNoise(S, S, 5, 5, r), v = valueNoise(S, S, 3, 5, r), f = valueNoise(S, S, 120, 2, r);
  return build(S, 2.4, (x, y, i) => {
    const h = S / 2, a = Math.floor(x / h), b = Math.floor(y / h), e = Math.min(x % h, h - 1 - x % h, y % h, h - 1 - y % h), fog = e < 2.4 ? 1 : 0, dark = (a + b) % 2, vein = Math.max(0, 1 - Math.abs(v[i] - 0.5) * 34), edge = Math.max(0, 1 - e / 9);
    const q = fog ? 0.2 : dark ? 0.052 + n[i] * 0.05 + vein * 0.12 : 0.6 + n[i] * 0.16 - vein * 0.2;
    return [0.8 - fog * 0.3 - edge * edge * 0.2 + f[i] * 0.05, q, q * (dark ? 1.02 : 0.96), q * (dark ? 1.06 : 0.86), fog ? 0.9 : 0.16 + n[i] * 0.24];
  });
});
// Sexkantig mosaik, plattor på 5 cm med enstaka blå
const hexMaps = () => cached('hex', () => {
  const S = 512, r = rng(51), T = Array.from({ length: 400 }, () => r()), W = S / 8, rows = 10, HH = S / rows;
  return build(S, 3, (x, y) => {
    let best = 9e9, second = 9e9, id = 0;
    for (let j = Math.floor(y / HH) - 1; j <= Math.floor(y / HH) + 1; j++) { const o = (((j % 2) + 2) % 2) * W / 2, i0 = Math.round((x - o) / W); for (let i = i0 - 1; i <= i0 + 1; i++) { const d = Math.hypot(x - o - i * W, (y - (j + 0.5) * HH) * (W * 0.866 / HH)); if (d < best) { second = best; best = d; id = (((i % 8) + 8) % 8) + (((j % rows) + rows) % rows) * 8; } else if (d < second) second = d; } }
    const e = (second - best) / 2, fog = e < 1.7, t = T[id], blue = t > 0.86, k = fog ? 0.38 : 0.7 + t * 0.12;
    return [fog ? 0.4 : 0.8 - Math.max(0, 1 - e / 7) * 0.2, blue && !fog ? 0.12 : k, blue && !fog ? 0.22 : k * 0.99, blue && !fog ? 0.36 : k * 0.95, fog ? 0.95 : 0.14];
  });
});

// Hallmattan: röd botten, mörkblå bård med rosetter och en rad medaljonger. Bredden är en
// hel väg, mönstret upprepas var 3,2 meter.
function runnerTexture(P, seed) {
  const W = 1024, [c, x] = canvas(W), r = rng(seed), Q = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  Q(0, 0, W, W, P.edge); Q(26, 0, W - 52, W, P.line); Q(36, 0, W - 72, W, P.band); Q(166, 0, W - 332, W, P.line); Q(178, 0, W - 356, W, P.edge); Q(200, 0, W - 400, W, P.field);
  const petal = (px, py, R, n, col, a0 = 0, thin = 0.34) => { x.fillStyle = col; for (let k = 0; k < n; k++) { x.save(); x.translate(px, py); x.rotate(a0 + k / n * 6.2832); x.beginPath(); x.ellipse(0, -R * 0.55, R * thin, R * 0.5, 0, 0, 6.3); x.fill(); x.restore(); } };
  const dot = (px, py, R, col) => { x.fillStyle = col; x.beginPath(); x.arc(px, py, R, 0, 6.3); x.fill(); };
  const vine = (px, col) => { x.strokeStyle = col; x.lineWidth = 6; x.beginPath(); for (let y = 0; y <= W; y += 8) x.lineTo(px + Math.sin(y / W * 6.2832 * 4) * 26, y); x.stroke(); };
  for (const px of [101, W - 101]) { vine(px, P.vine); for (let k = 0; k < 8; k++) { const y = (k + 0.5) * W / 8; petal(px, y, 44, 8, k % 2 ? P.a : P.b); dot(px, y, 13, P.line); petal(px + (k % 2 ? 34 : -34), y + 62 > W ? y + 62 - W : y + 62, 17, 5, P.vine); } }
  // Fältet: två rader små medaljonger i halvförskjutning, med rankor och småblommor emellan
  const K = 0.52, medal = (cx, cy) => {
    const dia = (a, b, col) => { x.fillStyle = col; x.beginPath(); for (let k = 0; k <= 64; k++) { const t = k / 64 * 6.2832, q = 1 + 0.07 * Math.cos(t * 12); x.lineTo(cx + Math.sin(t) * a * K * q * (1 - 0.18 * Math.abs(Math.cos(t))), cy + Math.cos(t) * b * K * q); } x.fill(); };
    dia(236, 226, P.line); dia(222, 212, P.band); dia(178, 170, P.vine); dia(168, 160, P.field2); petal(cx, cy, 76, 12, P.a, 0, 0.16); petal(cx, cy, 52, 8, P.b, 0.39, 0.3); dot(cx, cy, 20, P.band); petal(cx, cy, 19, 6, P.line); dot(cx, cy, 6, P.a);
  };
  for (let k = 0; k < 420; k++) { const px = 214 + r() * (W - 428), py = 10 + r() * (W - 20); petal(px, py, 8 + r() * 4, 5, pickP(r, [P.vine, P.vine, P.a, P.b]), r() * 6); }
  for (let j = -1; j <= 4; j++) for (const c of j % 2 ? [W / 2] : [W / 2 - 176, W / 2 + 176]) { const cy = (j + 0.5) * W / 4; medal(c, cy); }
  for (let j = -1; j <= 4; j++) for (const c of j % 2 ? [W / 2 - 196, W / 2 + 196] : [W / 2]) { const cy = (j + 0.5) * W / 4; petal(c, cy, 34, 7, P.b, 0.3); petal(c, cy, 19, 7, P.line); dot(c, cy, 6, P.band); }
  // Slitage och trådar
  const img = x.getImageData(0, 0, W, W), D = img.data, n = valueNoise(W, W, 5, 5, r);
  for (let i = 0; i < W * W; i++) { const y = Math.floor(i / W), k = 0.86 + n[i] * 0.26 + ((y % 4) < 2 ? 0.03 : -0.03); for (let q = 0; q < 3; q++) D[i * 4 + q] = Math.min(255, D[i * 4 + q] * k + 4); }
  x.putImageData(img, 0, 0);
  const t = toTex(c); t.anisotropy = 16; return t;
}
const pickP = (r, l) => l[Math.floor(r() * l.length)];
const RED = { edge: '#5d1716', line: '#d9bf8c', band: '#1e2a45', field: '#8f201d', field2: '#a5342a', vine: '#8f7a45', a: '#d8a24e', b: '#c9836b' };
const GREEN = { edge: '#1f3528', line: '#d8c79a', band: '#5b2220', field: '#2f4d38', field2: '#3f6147', vine: '#93894f', a: '#d3a65a', b: '#c98f6c' };
const BLUE = { edge: '#26304f', line: '#ddd0b0', band: '#6d3b46', field: '#3f5478', field2: '#50688c', vine: '#8d92a0', a: '#d9b98a', b: '#c99aa0' };
const runner = (name, P, seed) => () => cached('m_' + name, () => { const m = surface(name, weaveMaps(), { metres: 0.2, relief: 1.2, roughness: 0.97, offset: -4, envMapIntensity: 0.45, color: 'c *= 2.1; c *= texture2D(map, vMapUv).rgb * (0.8 + mid.g * 0.3);' }); m.map = runnerTexture(P, seed); return m; });

// Vägmattan i barnkammaren: gata med mittstreck, trottoar och kvarter i filt
function playTexture() {
  const W = 1024, [c, x] = canvas(W), r = rng(77), Q = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  Q(0, 0, W, W, '#6c9a52'); Q(170, 0, W - 340, W, '#cfc8b4'); Q(204, 0, W - 408, W, '#5d6269');
  for (let k = 0; k < 8; k++) Q(W / 2 - 9, k * W / 8 + 20, 18, W / 8 - 52, '#efe9d6');
  for (const e of [222, W - 230]) Q(e, 0, 8, W, '#e3b63e');
  for (let k = 0; k < 7; k++) Q(232 + k * 82, 470, 46, 92, '#efe9d6'); // övergångsställe
  const house = (a, b, w, h, col, roof) => { Q(a, b, w, h, col); Q(a, b, w, h * 0.28, roof); for (let q = 0; q < 2; q++) Q(a + w * (0.18 + q * 0.42), b + h * 0.45, w * 0.22, h * 0.26, '#f2e7b0'); };
  const cols = [['#c9523f', '#6e2f2a'], ['#e0b04a', '#8a5a2c'], ['#5b86b0', '#2f4a6a'], ['#e6ddc8', '#8a3b2f']];
  for (const s of [14, W - 156]) for (let k = 0; k < 4; k++) { const [a, b] = cols[(k + (s > 20 ? 2 : 0)) % 4]; house(s, k * 256 + 24, 128, 110, a, b); x.fillStyle = '#3f7a3a'; for (let q = 0; q < 3; q++) { x.beginPath(); x.arc(s + 24 + q * 42, k * 256 + 190 + (r() - 0.5) * 20, 20 + r() * 6, 0, 6.3); x.fill(); } }
  const img = x.getImageData(0, 0, W, W), D = img.data, n = valueNoise(W, W, 6, 5, r); for (let i = 0; i < W * W; i++) { const k = 0.84 + n[i] * 0.28 + (r() - 0.5) * 0.08; for (let q = 0; q < 3; q++) D[i * 4 + q] = Math.min(255, D[i * 4 + q] * k); } x.putImageData(img, 0, 0);
  const t = toTex(c); t.anisotropy = 16; return t;
}

const paperOn = (key, maps, metres) => () => cached('m_' + key, () => surface(key, maps(), { metres, relief: 0.22, roughness: 0.82, envMapIntensity: 0.7, color: 'c *= 2.0; c *= 0.93 + big.g * 0.12;' }));
export const MATERIALS = {
  ...HOME,
  parquet: () => parquetMaterial(true),
  damask: paperOn('damask', damaskMaps, 0.48),
  stripes: paperOn('stripes', stripeMaps, 0.36),
  stars: paperOn('stars', starMaps, 0.6),
  // Fyllningsdörrarnas panel nertill: slät målad yta, ramarna ritas i vaningenArt.js
  dado: () => cached('m_dado', () => surface('dado', plasterMaps(), { metres: 0.9, relief: 0.1, roughness: 0.5, color: 'c *= 2.0; c *= 0.94 + mid.g * 0.12; c = mix(c, c * vec3(0.66, 0.6, 0.52), smoothstep(0.28, 0.02, vW.y) * (0.2 + mid.b * 0.5));' })),
  chess: () => cached('m_chess', () => surface('chess', chessMaps(), { metres: 0.8, relief: 0.6, roughness: 0.3, offset: -4, rough: 'gN.a', color: 'c *= 0.86 + big.g * 0.26; c = mix(c, c * vec3(0.72, 0.64, 0.55), smoothstep(0.5, 0.85, mid.b) * 0.45);' })),
  hex: () => cached('m_hex', () => surface('hex', hexMaps(), { metres: 0.44, relief: 0.7, roughness: 0.2, offset: -3, rough: 'gN.a', color: 'c *= 0.9 + big.g * 0.18;' })),
  roadred: runner('roadred', RED, 5), roadgreen: runner('roadgreen', GREEN, 6), roadblue: runner('roadblue', BLUE, 7),
  roadplay: () => cached('m_roadplay', () => { const m = surface('roadplay', weaveMaps(), { metres: 0.12, relief: 0.8, roughness: 1, offset: -4, envMapIntensity: 0.4, color: 'c = texture2D(map, vMapUv).rgb * (0.86 + mid.g * 0.24) * (0.8 + t.r * 0.8);' }); m.map = playTexture(); return m; }),
  board: () => cached('m_board', () => surface('board', woodMaps(), { metres: 1.2, tri: false, relief: 0.7, roughness: 0.6, offset: -4, color: 'c *= 2.0; c *= 0.8 + mid.g * 0.36;' })),
  litcloth: () => cached('m_litcloth', () => { const m = surface('litcloth', weaveMaps(), { metres: 0.1, relief: 0.6, roughness: 0.9, side: THREE.DoubleSide, color: 'c *= 2.0;' }); m.emissive.set(0xffc27a); m.emissiveIntensity = 0.55; return m; }),
  // Lakanen i kojan: ljuset lyser igenom
  sheet: () => cached('m_sheet', () => { const m = surface('sheet', weaveMaps(), { metres: 0.16, relief: 0.5, roughness: 0.95, side: THREE.DoubleSide, color: 'c *= 2.0; c *= 0.9 + mid.g * 0.16;' }); m.emissive.set(0x6a4a34); m.emissiveIntensity = 0.35; return m; }),
};
