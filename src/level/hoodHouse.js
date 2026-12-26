import { rng, artCache, valueNoise, dataTex, reliefTex } from './artKit.js';
import { weathered } from './hoodGround.js';

const cached = artCache();

// ---------------------------------------------------------------------------
// Husväggarnas liggande panel. Färg och ytlutning ur samma höjdkarta, i verkliga
// mått, och med smuts och väta som skiljer sig från plats till plats.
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
