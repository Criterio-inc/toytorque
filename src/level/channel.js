import * as THREE from 'three';
import { G, groups } from '../core/physics.js';

// ---------------------------------------------------------------------------
// En nedsänkt ränna längs banan: platt botten, välvda väggar och en kant uppe
// i marknivå. Ger fysiken (väggarna går att köra på), ytor att rita på och
// markens höjd runt omkring.
//
// Läget tvärs anges med q: 0 är mitten, 1 är där väggen börjar, 2 är väggens
// överkant och 2 till 2,4 är kanten utanför. side: 1 är vänster, -1 höger.
// ---------------------------------------------------------------------------

const TOP = 1.44; // så brant blir väggen högst upp (radianer)

export function channel(track, { wall = 1.2, high = () => 1.25, lip = 0.55 } = {}) {
  const { N, pts, normals, dist, length, roadHalf } = track, W = (i) => ((i % N) + N) % N;
  const H = [1, -1].map((s) => Float32Array.from({ length: N }, (_, i) => high(i, s)));
  for (const h of H) for (let k = 0; k < 8; k++) { const o = h.slice(); for (let i = 0; i < N; i++) h[i] = (o[W(i - 2)] + o[W(i - 1)] + o[i] + o[W(i + 1)] + o[W(i + 2)]) / 5; }
  const cross = (i, side, q) => { // [ut från mitten, höjd över botten]
    if (q <= 1) return [q * roadHalf, 0];
    const h = H[side > 0 ? 0 : 1][W(i)], t = Math.min(1, q - 1) * TOP, a = wall / Math.sin(TOP), b = h / (1 - Math.cos(TOP));
    const o = roadHalf + a * Math.sin(t), y = b * (1 - Math.cos(t)); return q <= 2 ? [o, y] : [o + (q - 2) / 0.4 * lip, y + 0.012];
  };
  const pos = (i, side, q) => { const k = W(Math.floor(i)), j = W(k + 1), f = i - Math.floor(i), at = (n) => { const [o, y] = cross(n, side, q), p = pts[n], m = normals[n]; return [p.x + m.x * o * side, p.y + y, p.z + m.z * o * side]; }; const a = at(k); if (!f) return a; const b = at(j); return a.map((v, n) => v + (b[n] - v) * f); };
  const arc = (i, side, q) => { let s = Math.min(q, 1) * roadHalf, p = null; if (q > 1) for (let k = 0; k <= 8; k++) { const c = cross(i, side, 1 + (q - 1) * k / 8); if (p) s += Math.hypot(c[0] - p[0], c[1] - p[1]); p = c; } return s; };

  // Rutnät över en bit av rännan. qs: värden tvärs (negativa är höger sida). uv i meter,
  // eller 0..1 över hela biten med fit
  function sheet(i0, i1, qs, { lift = 0, fit = false, step = 1, shift = 0 } = {}) {
    const P = [], U = [], Q = [], I = [], n = Math.max(1, Math.round((i1 - i0) / step)), m = qs.length, e = 0.02;
    const at = (i, q) => pos(i, q < 0 ? -1 : 1, Math.abs(q));
    for (let a = 0; a <= n; a++) { const i = i0 + (i1 - i0) * a / n, k = W(Math.floor(i)), d = dist[k] + (i - Math.floor(i)) * track.spacing + (Math.floor(i) >= N ? length : 0);
      qs.forEach((q, b) => {
        const p = at(i, q), q0 = at(i, q - e), q1 = at(i, q + e), f = at(i + 0.5, q), g = at(i - 0.5, q), u = q1.map((v, x) => v - q0[x]), v = f.map((w, x) => w - g[x]);
        let nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0]; const L = Math.hypot(nx, ny, nz) * (ny < 0 ? -1 : 1) || 1; nx /= L; ny /= L; nz /= L;
        P.push(p[0] + nx * lift, p[1] + ny * lift, p[2] + nz * lift); Q.push(nx, ny, nz); U.push(...(fit ? [a / n, b / (m - 1)] : [arc(k, q < 0 ? -1 : 1, Math.abs(q)) * Math.sign(q || 1) + shift, d]));
      }); }
    const flip = (() => { const [a, b, c] = [0, 1, m].map((k) => P.slice(k * 3, k * 3 + 3)), u = b.map((v, x) => v - a[x]), v = c.map((w, x) => w - a[x]); return (u[1] * v[2] - u[2] * v[1]) * Q[0] + (u[2] * v[0] - u[0] * v[2]) * Q[1] + (u[0] * v[1] - u[1] * v[0]) * Q[2] < 0; })();
    for (let a = 0; a < n; a++) for (let b = 0; b < m - 1; b++) { const A = a * m + b, B = A + 1, D = A + m, E = D + 1; I.push(...(flip ? [A, D, B, B, D, E] : [A, B, D, B, E, D])); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
  }

  // Väggarna som fysik, plus en osynlig spärr ovanför kanten så att ingen hamnar i parken
  function solid(C, { stop = 1.5 } = {}) {
    const qs = [0.985, 1.12, 1.24, 1.36, 1.48, 1.6, 1.72, 1.84, 2, 2.4], put = (g) => C.world.createCollider(C.RAPIER.ColliderDesc.trimesh(new Float32Array(g.attributes.position.array), new Uint32Array(g.index.array)).setFriction(0.7).setCollisionGroups(groups(G.WORLD)), C.body);
    for (const s of [1, -1]) {
      put(sheet(0, N, qs.map((q) => q * s)));
      const P = [], I = []; for (let i = 0; i <= N; i++) { const p = pos(i, s, 2.4); P.push(p[0], p[1] - 0.3, p[2], p[0], p[1] + stop, p[2]); if (i) { const a = (i - 1) * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
      C.world.createCollider(C.RAPIER.ColliderDesc.trimesh(new Float32Array(P), new Uint32Array(I)).setFriction(0.05).setCollisionGroups(groups(G.WORLD)), C.body);
    }
  }

  // Marken runt rännan följer kanternas höjd, mjukt utjämnad mellan banans delar
  const rim = pts.map((p, i) => p.y + (H[0][i] + H[1][i]) / 2), deck = roadHalf + wall + lip;
  function ground(x, z) {
    let w = 0, y = 0, best = Infinity, near = 0; for (let i = 0; i < N; i++) { const d = (pts[i].x - x) ** 2 + (pts[i].z - z) ** 2; if (d < best) { best = d; near = i; } const k = 1 / (d + 0.6) ** 2; w += k; y += rim[i] * k; }
    const d = Math.sqrt(best), side = (x - pts[near].x) * normals[near].x + (z - pts[near].z) * normals[near].z >= 0 ? 0 : 1, edge = pts[near].y + H[side][near], t = Math.max(0, Math.min(1, (d - deck) / 1.6)), v = edge + (y / w - edge) * t * t * (3 - 2 * t);
    return { d, y: v };
  }
  return { pos, sheet, solid, ground, deck, H };
}
