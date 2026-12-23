import { rng, artCache, valueNoise, dataTex, reliefTex } from './artKit.js';
import { weathered } from './hoodGround.js';

const cached = artCache();

// ---------------------------------------------------------------------------
// Husens och staketens ytor: fasspontad panel, takspån, tegel, grånat trä och
// plywood. Färg och ytlutning ur samma höjdkarta, i verkliga mått, och med
// smuts och väta som skiljer sig från plats till plats.
// ---------------------------------------------------------------------------

const clamp = (v) => Math.max(0, Math.min(255, v));
const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return v - Math.floor(v); };

// Fyller en karta punkt för punkt. at(x, y, n, f) → [höjd, r, g, b, djup] med n grovt och f fint brus
function build(S, seed, cells, strength, at) {
  const r = rng(seed), n = valueNoise(S, S, cells, 5, r), fine = valueNoise(S, S, 96, 2, r), H = new Float32Array(S * S), col = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, [h, R, G, B, deep] = at(x, y, n[i], fine[i]);
    H[i] = h; col.set([clamp(R * 255), clamp(G * 255), clamp(B * 255), clamp((1 - deep) * 255)], i * 4);
  }
  return [dataTex(col, S, S), reliefTex(H, S, S, strength)];
}

// Liggande panel, 14 bräder på två meter. Brädans underkant sticker ut och skuggar den under.
export const sidingMaterial = () => cached('siding', () => {
  const rows = 14, S = 1024, maps = build(S, 351, 5, 5, (x, y, n, f) => {
    const v = (y / S) * rows, row = Math.floor(v), t = v - row, seam = Math.abs((x / S + hash(row, 1)) % 1 - 0.5) * S < 1.5 ? 1 : 0, gap = Math.max(0, 1 - t / 0.09), k = 0.6 * (0.93 + hash(row, 7) * 0.1) * (0.93 + n * 0.1 + (f - 0.5) * 0.07) * (1 - gap * 0.62) * (1 - seam * 0.4);
    return [0.9 - t * 0.5 - gap * 0.5 - seam * 0.3 + f * 0.03, k, k * 0.985, k * 0.955, gap];
  });
  return weathered('siding', ...maps, { f: 0, rough: 0.72, tone: 0, color: `
    c *= 0.86 + big.g * 0.26;
    c = mix(c, c * vec3(0.62, 0.6, 0.52), smoothstep(0.58, 0.86, texture2D(tPatch, vec2(vW.x * 0.83 + vW.z, vW.y * 0.2) / 5.3).r) * 0.6 * mid.g); // rinnmärken` });
});

// Takspån, 14 cm synlig höjd och 25 cm breda
export const roofMaterial = () => cached('roof', () => {
  const rows = 14, S = 1024, maps = build(S, 361, 8, 4, (x, y, n, f) => {
    const v = (y / S) * rows, row = Math.floor(v), t = v - row, u = (x / S) * 8 + (row % 2) * 0.5, k0 = Math.floor(u) % 8, e = Math.min(u - Math.floor(u), 1 - u + Math.floor(u)) * 128, slot = Math.max(0, 1 - e / 3), lip = Math.max(0, 1 - t / 0.1), k = (0.48 + hash(row, k0) * 0.34) * (0.82 + n * 0.3 + (f - 0.5) * 0.5) * (1 - Math.max(slot * 0.7, lip * 0.6));
    return [0.8 - t * 0.35 - Math.max(slot, lip) * 0.4 + f * 0.12, k, k, k, Math.max(slot, lip)];
  });
  return weathered('roof', ...maps, { f: 0, rough: 0.93, tone: 0, color: `
    c *= 0.8 + big.r * 0.42;
    c = mix(c, vec3(0.06, 0.075, 0.03), smoothstep(0.62, 0.85, big.b * 0.6 + mid.g * 0.4) * 0.5); // alger och mossa` });
});

// Tegel 25 × 6,5 cm med fog: fyra stenar och tretton skift per meter
export const brickMaterial = () => cached('brick', () => {
  const S = 512, rows = 13, maps = build(S, 371, 10, 4, (x, y, n, f) => {
    const v = (y / S) * rows, row = Math.floor(v), u = (x / S) * 4 + (row % 2) * 0.5, k0 = Math.floor(u) % 4, e = Math.min((u - Math.floor(u)) * 128, (1 - u + Math.floor(u)) * 128, (v - row) * 39, (1 - v + row) * 39), joint = Math.max(0, 1 - e / 3.2), t = (0.7 + hash(row, k0) * 0.6) * (0.75 + n * 0.4 + (f - 0.5) * 0.4), m = 0.34 + (f - 0.5) * 0.12;
    return [0.7 - joint * 0.5 + n * 0.2 + f * 0.1, 0.36 * t * (1 - joint) + m * joint, 0.135 * t * (1 - joint) + m * 0.93 * joint, 0.085 * t * (1 - joint) + m * 0.82 * joint, joint];
  });
  return weathered('brick', ...maps, { f: 0, rough: 0.9, tone: 0, color: 'c *= 0.75 + big.g * 0.5;' });
});

// Brädor på högkant, åtta per upprepning, med ådring, kvistar och spikar. Tonas med vertexfärg.
export const woodMaterial = () => cached('wood', () => {
  const S = 512, n8 = 8, maps = build(S, 391, 3, 3, (x, y, n, f) => {
    const u = (x / S) * n8, b = Math.floor(u), t = u - b, e = Math.min(t, 1 - t) * (S / n8), gap = Math.max(0, 1 - e / 2.4), ky = hash(b, 3) * S, kd = Math.hypot((t - 0.3 - hash(b, 5) * 0.4) * 64, (y - ky) * 0.5), knot = Math.max(0, 1 - kd / 7), grain = Math.sin((t * 34 + n * 7 + Math.sin(y * 0.012 + b) * 1.5 + 30 / (kd + 6)) * 2) * 0.5;
    const k = 0.5 * (0.78 + hash(b, 9) * 0.4) * (1 + grain * 0.2 + (n - 0.5) * 0.3 + (f - 0.5) * 0.2) * (1 - gap * 0.85) * (1 - knot * 0.5);
    return [0.7 + grain * 0.07 + f * 0.05 - gap * 0.6, k * 1.05, k * 0.93, k * 0.78, gap];
  });
  return weathered('wood', ...maps, { f: 0, rough: 0.86, tone: 0, color: `
    c = mix(c, vec3(dot(c, vec3(0.34))) * vec3(1.02, 1.0, 0.95), 0.25 + 0.35 * big.r); // solgrånat
    c *= 0.8 + mid.g * 0.4;` });
});

// Plywood: skivor med fanerådring, skruvrader och slitna hjulspår, 2,4 m per upprepning
export const plywoodMaterial = () => cached('plywood', () => {
  const S = 1024, maps = build(S, 341, 3, 2.6, (x, y, n, f) => {
    const half = y > S / 2 ? 1 : 0, e = Math.min(x, S - x, y % (S / 2), S / 2 - (y % (S / 2))), seam = Math.max(0, 1 - e / 3), sx = (x % 64) - 32, sy = Math.min(Math.abs((y % (S / 2)) - 14), Math.abs((y % (S / 2)) - S / 2 + 14)), screw = Math.max(0, 1 - Math.hypot(sx, sy) / 4.5);
    const rings = Math.sin((x * 0.014 + (n + half * 0.37) * 13) * 6.283) * 0.5, fibre = f - 0.5, k = (0.88 + half * 0.08 + rings * 0.13 + fibre * 0.22 + (n - 0.5) * 0.3) * (1 - seam * 0.8) * (1 - screw * 0.75);
    return [0.6 + rings * 0.05 + fibre * 0.1 - seam * 0.5 - screw * 0.3, 0.45 * k, 0.28 * k, 0.135 * k, Math.max(seam, screw)];
  });
  return weathered('plywood', ...maps, { f: -5, rough: 0.78, tone: 0.1, vertexColors: false, color: `
    float dirt = smoothstep(0.42, 0.75, big.r * 0.5 + mid.g * 0.5), run = smoothstep(0.3, 0.7, texture2D(tPatch, vec2(vW.z / 1.4, vW.x / 14.0)).r);
    c = mix(c, vec3(0.2, 0.15, 0.1), dirt * 0.42 + run * 0.22); // lera och däckspår
    c = mix(c, c * vec3(0.66, 0.62, 0.6), smoothstep(0.6, 0.85, mid.b) * 0.7);` });
});
