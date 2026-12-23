import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng, artCache, canvas, toTex, paintNoise } from './artKit.js';
import { limb, trunkGeo } from './foliage.js';
import { patches, leafCardMaterial } from './plants.js';
import { growBeds, growLawn } from './gardenGrowth.js';
import { addHedges } from './gardenArt.js';

const cached = artCache();

// ---------------------------------------------------------------------------
// Det som växer i ett villakvarter: lövträd med riktiga kvistar, häckar,
// rabatter och klippta gräsmattor. HoodBatch samlar in var allt står, och här
// ritas det som instanser så att bara det som syns kostar något.
// ---------------------------------------------------------------------------

// --- Lövträd ------------------------------------------------------------------------
const TREE = { h: 9, r: 3 }; // måtten geometrin ritas i, varje träd skalas därifrån

// Kvist med ett trettiotal lövblad, ungefär 90 cm bred. Gråskala: färgen kommer från kronan.
const twigMaterial = () => cached('twig', () => {
  const S = 512, [c, x] = canvas(S), r = rng(801);
  const leaf = (X, Y, L, a, v) => {
    x.save(); x.translate(X, Y); x.rotate(a);
    x.fillStyle = `rgb(${v},${v},${v * 0.92})`; x.beginPath(); x.moveTo(0, L * 0.5); x.bezierCurveTo(L * 0.62, L * 0.3, L * 0.4, -L * 0.3, 0, -L * 0.62); x.bezierCurveTo(-L * 0.4, -L * 0.3, -L * 0.62, L * 0.3, 0, L * 0.5); x.fill();
    x.strokeStyle = `rgba(255,255,235,.35)`; x.lineWidth = 1.6; x.beginPath(); x.moveTo(0, L * 0.5); x.lineTo(0, -L * 0.5); x.stroke(); x.restore();
  };
  x.strokeStyle = '#4a4032'; x.lineCap = 'round';
  const tips = [];
  for (let k = 0; k < 9; k++) { const a = -1.25 + k * 0.31, L = 190 + r() * 60; x.lineWidth = 4; x.beginPath(); x.moveTo(S / 2, S * 0.86); const X = S / 2 + Math.sin(a) * L, Y = S * 0.86 - Math.cos(a) * L * 1.5; x.quadraticCurveTo(S / 2 + Math.sin(a) * L * 0.3, S * 0.86 - Math.cos(a) * L, X, Y); x.stroke(); tips.push([a, L]); }
  for (let p = 0; p < 3; p++) for (const [a, L] of tips) for (let q = 0; q < 6; q++) {
    const t = 0.25 + (q / 6) * 0.8, X = S / 2 + Math.sin(a) * L * t * t + (r() - 0.5) * 44, Y = S * 0.86 - Math.cos(a) * L * 1.5 * t + (r() - 0.5) * 44;
    leaf(Math.max(30, Math.min(S - 30, X)), Math.max(34, Math.min(S - 30, Y)), 34 + r() * 24, a + (r() - 0.5) * 2.6, 128 + p * 38 + r() * 50);
  }
  return leafCardMaterial(toTex(c, { repeat: false }), { through: 0.2 });
});

const barkMaterial = () => cached('bark', () => {
  const W = 256, H = 512, [c, x] = canvas(W, H), r = rng(412);
  paintNoise(x, W, H, [98, 86, 74], { cells: 4, oct: 5, amt: 0.4, grain: 22, seed: 411 });
  for (let i = 0; i < 90; i++) {
    let X = r() * W; const dark = r() < 0.7; x.strokeStyle = dark ? `rgba(34,27,21,${0.25 + r() * 0.4})` : 'rgba(170,160,145,.22)'; x.lineWidth = 1 + r() * 3;
    x.beginPath(); x.moveTo(X, -4); for (let y = 0; y <= H; y += 22) { X += (r() - 0.5) * 9; x.lineTo(X, y); } x.stroke();
  }
  // Grönalger på ena sidan av stammen
  const g = x.createLinearGradient(0, 0, W, 0); g.addColorStop(0, 'rgba(78,92,44,0)'); g.addColorStop(0.5, 'rgba(78,92,44,.4)'); g.addColorStop(1, 'rgba(78,92,44,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  return new THREE.MeshStandardMaterial({ map: toTex(c), roughness: 0.95, envMapIntensity: 0.5 });
});

const strip = (g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g.index ? g.toNonIndexed() : g; };

// Kronan byggs av ett tiotal lövklungor på var sin gren. Kvistarna sitter ytterst på
// klungorna, och normalen pekar ut från kronan så att den ljussätts som en volym.
function treeGeo(v, lumps, perLump, size) {
  return cached(`tree${v}_${lumps}`, () => {
    const r = rng(820 + v), wood = [], pos = [], nor = [], uv = [], col = [], idx = [], cy = TREE.h * 0.63, C = [], d = new THREE.Vector3(), p = new THREE.Vector3(), n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let k = 0; k < lumps; k++) {
      const up = 1 - 2 * ((k + 0.5) / lumps), e = Math.sqrt(1 - up * up), g = k * 2.4 + r() * 0.6, q = 0.6 + r() * 0.16;
      C.push({ x: Math.cos(g) * e * TREE.r * q, y: cy + up * 3.3 * q + 0.2, z: Math.sin(g) * e * TREE.r * q, R: 1.12 + r() * 0.5 });
    }
    C.push({ x: 0, y: cy + 0.5, z: 0, R: 1.7 });
    wood.push(strip(trunkGeo(0.1, 0.19, TREE.h * 0.66, 12).translate(0, -0.05, 0)));
    for (const L of C.slice(0, -1)) { const h = Math.min(L.y - 0.4, 2.3 + r() * 2.2); wood.push(strip(limb(0, h, 0, L.x * 0.9, L.y, L.z * 0.9, 0.085, 0.02, 6))); for (let k = 0; k < 3; k++) wood.push(strip(limb(L.x * 0.6, h + (L.y - h) * 0.66, L.z * 0.6, L.x + (r() - 0.5) * 1.6, L.y + (r() - 0.2), L.z + (r() - 0.5) * 1.6, 0.028, 0.007, 4))); }
    for (const L of C) for (let k = 0; k < perLump; k++) {
      d.set(r() - 0.5, r() - 0.46, r() - 0.5).normalize(); p.set(L.x, L.y, L.z).addScaledVector(d, L.R * (0.72 + r() * 0.4));
      if (C.some((o) => o !== L && (o.x - p.x) ** 2 + (o.y - p.y) ** 2 + (o.z - p.z) ** 2 < (o.R * 0.66) ** 2)) continue;
      n.set(p.x, (p.y - cy) * 0.9, p.z).normalize().multiplyScalar(0.7).addScaledVector(d, 0.6); n.y += 0.22; n.normalize();
      // Kvistens plan: ungefär vänd utåt, men med slumpad lutning och riktning
      a.set(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.5).add(d).normalize(); b.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(a).normalize(); a.cross(b);
      const s = size * (0.75 + r() * 0.5), out = Math.min(1, Math.hypot(p.x / TREE.r, (p.y - cy) / 3.4, p.z / TREE.r)), lit = 1.45 * (0.5 + 0.45 * out * out + 0.2 * Math.max(0, (p.y - cy) / 3)) * (0.82 + r() * 0.36), warm = r(), base = pos.length / 3;
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(p.x + (b.x * i + a.x * j) * s, p.y + (b.y * i + a.y * j) * s, p.z + (b.z * i + a.z * j) * s); nor.push(n.x, n.y, n.z); uv.push(i * 0.5 + 0.5, j * 0.5 + 0.5); col.push((0.135 + warm * 0.07) * lit, (0.27 + warm * 0.05) * lit, 0.05 * lit); }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    const g = new THREE.BufferGeometry(); g.setIndex(idx);
    for (const [k, q, m] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(q, m));
    return [mergeGeometries(wood), g];
  });
}

// trees: [{x, y, z, h, s (kronans radie), seed, tint, far}]
export function growTrees(scene, trees) {
  const live = [], depth = cached('twigDepth', () => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: twigMaterial().map, alphaTest: 0.4, side: THREE.DoubleSide }));
  for (const far of [false, true]) for (let v = 0; v < 3; v++) {
    const list = trees.filter((t) => !!t.far === far && t.seed % 3 === v).map((t) => {
      const r = rng(t.seed + 9000), k = 0.86 + r() * 0.3, gold = (t.tint ?? 0) * 0.3;
      return { x: t.x, y: t.y ?? 0, z: t.z, ry: r() * 6.283, s: t.s / TREE.r, h: t.h / TREE.h, c: [k * (0.92 + gold), k, k * 0.95] };
    });
    if (!list.length) continue;
    const [wood, leaves] = far ? treeGeo(v, 7, 34, 0.75) : treeGeo(v, 12, 74, 0.46);
    const cell = far ? 90 : 26, a = patches(scene, wood, barkMaterial(), list.map((o) => ({ ...o, c: [1, 1, 1] })), { cell, far: 400, thin: false, cast: !far }), b = patches(scene, leaves, twigMaterial(), list, { cell, far: 400, thin: false, cast: !far });
    for (const m of b) m.customDepthMaterial = depth;
    live.push(...a, ...b);
  }
  return live;
}

// Allt som samlats i en HoodBatch: träd, häckar, buskar och blommor
export function growPlanted(scene, { trees, hedges, bushes, flowers }) {
  return [...growTrees(scene, trees), ...addHedges(scene, null, null, hedges), ...growBeds(scene, { bushes, ferns: [], flowers })];
}

// --- Gräsmattorna ---------------------------------------------------------------------
// Var gräset får växa läses av ur det som redan är ritat: allt hårdgjort och alla
// husgrunder ritas in i ett rutnät. Då behöver ingen regel om uppfarter, trottoarer
// eller staket skrivas två gånger.
const HARD = ['asphalt', 'concrete', 'pavers', 'plywood', 'dirt', 'sand', 'brick', 'rubber'];
const EDGE = ['brick', 'wood', 'trim', 'metal', 'plastic']; // här når klipparen inte ända fram
const CELL = 0.1;

function groundMask(B, half, ground) {
  const n = Math.ceil(half * 2 / CELL), mask = new Uint8Array(n * n);
  const fill = (keys, v, low) => { for (const key of keys) for (const g of B.lists.get(key) ?? []) {
    const P = g.attributes.position.array;
    for (let t = 0; t < P.length; t += 9) {
      const ax = P[t], az = P[t + 2], bx = P[t + 3], bz = P[t + 5], cx = P[t + 6], cz = P[t + 8], lo = Math.min(P[t + 1], P[t + 4], P[t + 7]);
      if (low > 9 && Math.max(P[t + 1], P[t + 4], P[t + 7]) < ground(ax, az)) continue; // kullens fot ligger under gräset
      if (Math.max(Math.abs(ax), Math.abs(az)) > half || lo - ground((ax + bx + cx) / 3, (az + bz + cz) / 3) > low) continue;
      const D = (bx - ax) * (cz - az) - (cx - ax) * (bz - az), pad = v === 2 ? 0.14 : 0;
      const x0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - pad + half) / CELL)), x1 = Math.min(n - 1, Math.floor((Math.max(ax, bx, cx) + pad + half) / CELL)), z0 = Math.max(0, Math.floor((Math.min(az, bz, cz) - pad + half) / CELL)), z1 = Math.min(n - 1, Math.floor((Math.max(az, bz, cz) + pad + half) / CELL));
      if (v === 2) { if ((x1 - x0) * (z1 - z0) < 900) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) mask[z * n + x] ||= 2; continue; }
      if (Math.abs(D) < 1e-6) continue;
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        const px = (x + 0.5) * CELL - half - ax, pz = (z + 0.5) * CELL - half - az, u = (px * (cz - az) - (cx - ax) * pz) / D, w = ((bx - ax) * pz - px * (bz - az)) / D;
        if (u >= 0 && w >= 0 && u + w <= 1) mask[z * n + x] = 1;
      }
    }
  } };
  fill(EDGE, 2, 0.35); fill(HARD, 1, 0.6); fill(['earth'], 1, 99);
  if (import.meta.env?.DEV) window.__mask = { B, mask, n, half, ground };
  return (x, z) => mask[Math.floor((z + half) / CELL) * n + Math.floor((x + half) / CELL)];
}

// islands: runda gräsytor ovanpå marken, [{x, z, r, y}]
export function growHoodLawn(scene, B, { size, tracks, ground, islands = [], reach = 17 }) {
  const half = size / 2, at = groundMask(B, half, ground), M = Math.ceil(half) * 2, dist = new Float32Array(M * M);
  const exact = (x, z) => { let d = Infinity; for (const t of tracks) d = Math.min(d, Math.sqrt(t.nearest(x, z).d2) - t.roadHalf); return d; };
  for (let a = 0; a < M; a++) for (let b = 0; b < M; b++) dist[a * M + b] = exact(b - M / 2 + 0.5, a - M / 2 + 0.5);
  // Interpolerat avstånd räcker: bara gräsets täthet beror på det, kanterna kommer ur masken
  const roadDist = (x, z) => {
    const u = Math.max(0, Math.min(M - 1.001, x + M / 2 - 0.5)), w = Math.max(0, Math.min(M - 1.001, z + M / 2 - 0.5)), i = Math.floor(u), j = Math.floor(w), a = u - i, b = w - j, o = j * M + i;
    const d = (dist[o] * (1 - a) + dist[o + 1] * a) * (1 - b) + (dist[o + M] * (1 - a) + dist[o + M + 1] * a) * b;
    return d > reach ? Infinity : Math.max(d, 0.25);
  };
  const isle = (x, z) => islands.find((I) => (x - I.x) ** 2 + (z - I.z) ** 2 < I.r ** 2);
  return growLawn(scene, { size, roadHalf: 0, thick: [[2.2, 1], [5, 0.75], [9, 0.42], [Infinity, 0.2]], tint: [1.45, 1.3, 1.3], ground: (x, z) => isle(x, z)?.y ?? ground(x, z), roadDist, reach, clip: (x, z) => { const m = at(x, z); return m === 1 ? -1 : m === 2 ? 0.7 : 0; } });
}
