import * as THREE from 'three';
import { rng, artCache, valueNoise, dataTex, reliefTex } from './artKit.js';

const cached = artCache();

// ---------------------------------------------------------------------------
// Gammalt murverk: block i skift med djupa fogar, lavfläckar och mossa där det
// håller sig fuktigt. En upprepning är 2 m bred och 1 m hög.
// ---------------------------------------------------------------------------

function wallMaps() {
  return cached('wallMaps', () => {
    const W = 1024, Ht = 512, r = rng(511), rows = [0]; // 512 punkter per meter
    while (rows[rows.length - 1] < Ht - 60) rows.push(rows[rows.length - 1] + 56 + Math.floor(r() * 44));
    if (Ht - rows[rows.length - 1] < 50) rows.pop();
    rows.push(Ht);
    const blocks = rows.slice(0, -1).map((y0, k) => {
      const cuts = [Math.floor(r() * 90)]; while (cuts[cuts.length - 1] < cuts[0] + W - 90) cuts.push(cuts[cuts.length - 1] + 90 + Math.floor(r() * 150));
      if (cuts[0] + W - cuts[cuts.length - 1] < 70) cuts.pop();
      cuts.push(cuts[0] + W);
      return { y0, y1: rows[k + 1], cuts, tone: cuts.map(() => [0.75 + r() * 0.45, (r() - 0.5) * 0.1, 0.75 + r() * 0.3]) };
    });
    const wob = valueNoise(W, Ht, 14, 3, r), big = valueNoise(W, Ht, 5, 4, r), fine = valueNoise(W, Ht, 64, 4, r), damp = valueNoise(W, Ht, 4, 3, r);
    const H = new Float32Array(W * Ht), col = new Uint8Array(W * Ht * 4), rough = new Float32Array(W * Ht);
    let row = 0;
    for (let y = 0; y < Ht; y++) {
      while (y >= blocks[row].y1) row++;
      const B = blocks[row];
      for (let x = 0; x < W; x++) {
        const i = y * W + x, X = x < B.cuts[0] ? x + W : x; let c = 0; while (X >= B.cuts[c + 1]) c++;
        const dx = Math.min(X - B.cuts[c], B.cuts[c + 1] - X), dy = Math.min(y - B.y0, B.y1 - y), q = 15;
        // Avståndet till fogen med rundade hörn och ojämn kant
        const ex = Math.max(0, q - dx), ey = Math.max(0, q - dy), d = q - Math.hypot(ex, ey) + (wob[i] - 0.5) * 13;
        const face = Math.min(1, Math.max(0, (d - 2) / 9)), [t, warm, relief] = B.tone[c];
        H[i] = face * (0.55 + relief * 0.25) + (big[i] - 0.5) * 0.3 * face + fine[i] * 0.16;
        const joint = 1 - face, k = (0.23 + big[i] * 0.12) * t * (0.8 + fine[i] * 0.42);
        let R = k * (1.08 + warm), G = k, Bl = k * (0.86 - warm);
        const lichen = Math.max(0, (fine[i] * 0.45 + wob[(i + 5000) % H.length] * 0.55 - 0.61) * 9) * face; // ljusa lavfläckar
        R += (0.36 - R) * Math.min(0.75, lichen); G += (0.36 - G) * Math.min(0.75, lichen); Bl += (0.27 - Bl) * Math.min(0.75, lichen);
        R *= 1 - joint * 0.72; G *= 1 - joint * 0.74; Bl *= 1 - joint * 0.78;
        const moss = Math.min(1, Math.max(0, (damp[i] - 0.5) * 4 + joint * 0.9 - 0.35 + (fine[i] - 0.5) * 1.2)) * 0.85; // mossan börjar i fogarna
        const mk = 0.5 + fine[i] * 0.9;
        R += (0.07 * mk - R) * moss; G += (0.088 * mk - G) * moss; Bl += (0.02 * mk - Bl) * moss;
        H[i] += moss * fine[i] * 0.25; rough[i] = 0.82 + moss * 0.15;
        col.set([R, G, Bl, 1].map((v) => Math.max(0, Math.min(255, v * 255))), i * 4);
      }
    }
    return [dataTex(col, W, Ht), reliefTex(H, W, Ht, 5, (i) => rough[i])];
  });
}

export const wallMaterial = () => cached('wallMat', () => {
  const [map, normalMap] = wallMaps();
  return new THREE.MeshStandardMaterial({ map, normalMap, roughness: 0.9, envMapIntensity: 0.7 });
});

// Murkrön: mörk olivgrön mossa med ljusare skott, i knölar
export const mossMaterial = () => cached('mossMat', () => {
  const S = 512, r = rng(521), n = valueNoise(S, S, 12, 4, r), f = valueNoise(S, S, 90, 2, r), H = new Float32Array(S * S), col = new Uint8Array(S * S * 4);
  for (let i = 0; i < H.length; i++) {
    H[i] = n[i] * 0.7 + f[i] * 0.3; const k = 0.4 + H[i] * 1.1, bare = Math.min(1, Math.max(0, (0.42 - n[i]) * 9));
    col.set([(0.085 * k + (0.2 - 0.085 * k) * bare) * 255, (0.108 * k + (0.18 - 0.108 * k) * bare) * 255, (0.022 * k + (0.14 - 0.022 * k) * bare) * 255, 255], i * 4);
  }
  return new THREE.MeshStandardMaterial({ map: dataTex(col, S, S), normalMap: reliefTex(H, S, S, 9), roughness: 0.97, envMapIntensity: 0.5 });
});
