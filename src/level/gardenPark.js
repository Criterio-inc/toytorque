import * as THREE from 'three';
import { rng, artCache, canvas, toTex, valueNoise } from './artKit.js';

const cached = artCache();

// ---------------------------------------------------------------------------
// Parken utanför glaset: höga lövträd i diset, alltid ur skärpa. Två ringar
// med målade träd ger djup när bilen rör sig, och kostar två ritanrop.
// ---------------------------------------------------------------------------

// Lövträd målade klump för klump: mörkt nedtill, solbelyst upptill från ena sidan
function parkTexture(seed, n, [lo, hi], light) {
  return cached('park' + seed, () => {
    const W = 2048, H = 512, [c, x] = canvas(W, H), r = rng(seed);
    for (let i = 0; i < n; i++) {
      const X = (i + r() * 0.8) / n * W, h = H * (lo + r() * (hi - lo)), w = h * (0.36 + r() * 0.16), hue = r(), base = [40 + hue * 26, 62 + hue * 18, 24 + hue * 6];
      for (const X0 of [X, X - W, X + W]) {
        if (X0 < -w * 1.5 || X0 > W + w * 1.5) continue;
        const q = rng(seed * 100 + i);
        x.strokeStyle = 'rgb(44,36,28)'; x.lineCap = 'round';
        for (let k = 0; k < 5; k++) { x.lineWidth = k ? w * 0.03 : w * 0.085; x.beginPath(); x.moveTo(X0, H); x.quadraticCurveTo(X0, H - h * 0.4, X0 + (k - 2) * w * 0.24 * (k ? 1 : 0), H - h * 0.62); x.stroke(); }
        for (let k = 0; k < 620; k++) {
          const a = q() * 6.283, e = Math.sqrt(q()), dx = Math.cos(a) * e, dy = Math.sin(a) * e, lump = 0.84 + 0.13 * Math.sin(a * 5 + i * 3) + 0.1 * Math.sin(a * 11 + i), px = X0 + dx * w * lump, py = H - h * 0.6 + dy * h * 0.36 * lump;
          const lum = 0.52 + 0.5 * (-dy * 0.62 + dx * light * 0.42) + q() * 0.34, s = w * (0.035 + q() * 0.05);
          x.fillStyle = `rgb(${base.map((v) => Math.round(Math.max(0, v * (0.35 + lum)))).join(',')})`;
          x.beginPath(); x.ellipse(px, py, s * 1.25, s * 0.8, q() * 3, 0, 7); x.fill();
        }
      }
    }
    // Häck och undervegetation längst ner
    const bush = valueNoise(W, 1, 24, 4, r);
    for (let X = 0; X < W; X++) { const h = 40 + bush[X] * 110, g = x.createLinearGradient(0, H - h, 0, H); g.addColorStop(0, 'rgb(48,66,26)'); g.addColorStop(1, 'rgb(20,28,14)'); x.fillStyle = g; x.fillRect(X, H - h, 1, h); }
    const t = toTex(c); t.anisotropy = 4;
    return t;
  });
}

export function addPark(scene, { radius = 66, h = 27, night = false } = {}) {
  if (!scene) return;
  for (const [k, R, H, seed, n, range, rep] of [[0, radius * 1.45, h * 1.4, 702, 26, [0.5, 0.92], 2], [1, radius, h, 701, 11, [0.45, 0.96], 2]]) {
    const map = cached('parkMap' + k, () => { const t = parkTexture(seed, n, range, 0.7).clone(); t.repeat.set(rep, 1); t.needsUpdate = true; return t; });
    const m = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 72, 1, true), cached('parkMat' + k + (night ? 'kväll' : ''), () => new THREE.MeshBasicMaterial({ map, alphaTest: 0.5, side: THREE.BackSide, color: night ? new THREE.Color(0.2, 0.17, 0.3) : new THREE.Color(k ? 1.9 : 2.3, k ? 1.9 : 2.3, k ? 1.7 : 2.4) })));
    m.position.y = H / 2 - 0.5; m.rotation.y = k * 1.1;
    scene.add(m);
  }
}
