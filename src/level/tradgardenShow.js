import * as THREE from 'three';
import { rng } from './artKit.js';
import { box, cyl, rod, rgb, solid, frame, lathe } from './roomKit.js';
import { claim } from './roadside.js';
import { PI, shade, pick } from './propKit.js';
import { runs, wallFrame, vine, plant, pot, G, edgeDist } from './yardKit.js';
import { sign, handle } from './tradgardenItems.js';

// ---------------------------------------------------------------------------
// Trädgårdens stora byggen: pergolan med rosor, växthuset av glas, bron över
// dammen, cementröret under jordhögen och redskapsbodens utsida.
// ---------------------------------------------------------------------------

const W1 = [1, 1, 1], OAK = 0x8d7c66, WHITE = 0xe6e8e0;
const planeQ = (a, b, c, d) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2)); g.computeVertexNormals(); return g; };

// Pergola över vägen, längs x. Rosorna klättrar på stolparna och ligger över läkten
export function pergola(C, x0, x1, z, { half = 2.0, h = 2.45, bays = 3, seed = 3, roses = 1 } = {}) {
  const r = rng(seed), F = frame(C, (x0 + x1) / 2, z), L = x1 - x0;
  for (let k = 0; k <= bays; k++) for (const s of [-1, 1]) { const x = -L / 2 + k * L / bays; F.solid(0.085, h / 2, 0.085, x, h / 2, s * half, 0, 0.1); claim(C, F.at(x, 0)[0], z + s * half, 0.12, 0.12); }
  if (!C.B) return;
  for (let k = 0; k <= bays; k++) { const x = -L / 2 + k * L / bays;
    for (const s of [-1, 1]) { F.box('wood', 0.13, h, 0.13, x, h / 2, s * half, shade(OAK, 0.85 + r() * 0.25)); F.box('sten', 0.24, 0.12, 0.24, x, 0.06, s * half, rgb(0x9a958a)); F.add('wood', rod(x, h - 0.62, s * half, x, h - 0.06, s * (half - 0.55), 0.045, 6), rgb(OAK)); if (k < bays) F.add('wood', rod(x, h - 0.5, s * half, x + 0.45, h - 0.02, s * half, 0.04, 6), rgb(OAK));
      const [X, Z] = F.at(x, s * half); for (let q = 0; q < 70 * roses; q++) { const a = r() * 6.283, y = 0.15 + r() * (h - 0.2), n = new THREE.Vector3(Math.cos(a), 0.4, Math.sin(a)).normalize(); G.vines.push({ p: new THREE.Vector3(X + Math.cos(a) * 0.1, y, Z + Math.sin(a) * 0.1), n, s: 1.05 }); if (q % 6 === 0 && Math.sin(a) * s < 0.6) G.plants.push({ kind: 'klasros', x: X + Math.cos(a) * 0.16, y, z: Z + Math.sin(a) * 0.16, s: 1.1 + r() * 0.5 }); } }
    F.box('wood', 0.09, 0.16, half * 2 + 0.7, x, h + 0.08, 0, shade(OAK, 1.05)); }
  for (const s of [-1, 1]) F.box('wood', L + 0.7, 0.16, 0.09, 0, h + 0.2, s * half, rgb(OAK));
  for (let k = 0, n = Math.round(L / 0.62); k <= n; k++) F.box('wood', 0.06, 0.11, half * 2 + 0.9, -L / 2 + k * L / n, h + 0.32, 0, shade(OAK, 0.85 + r() * 0.3));
  for (let q = 0; q < 95 * L * roses; q++) { const u = r(), s = r() < 0.5 ? 1 : -1, zz = s * half * (0.25 + 0.85 * Math.sqrt(r())), hang = r() ** 3 * 0.55, [X, Z] = F.at((r() - 0.5) * (L + 0.5), zz), y = h + 0.4 - hang * (Math.abs(zz) > half * 0.7 ? 1.4 : 0.6); G.vines.push({ p: new THREE.Vector3(X, y, Z), n: new THREE.Vector3((r() - 0.5) * 1.2, u, (r() - 0.5) * 1.2).normalize(), s: 1.1 }); if (q % 6 === 0) G.plants.push({ kind: 'klasros', x: X, y: y + 0.03 - (r() < 0.5 ? 0.12 : 0), z: Z, s: 1.1 + r() * 0.5 }); }
}

// --- Växthuset --------------------------------------------------------------------------------
export function glasshouse(C, track, R) {
  const E = 2.6, H = 4.5, xm = (R.x0 + R.x1) / 2, hw = (R.x1 - R.x0) / 2, top = (x) => H - (H - E) * Math.abs(x - xm) / hw, glass = rgb(0xdceee6), W = rgb(WHITE), r = rng(9);
  const lines = [{ along: 'z', c: R.x0, a: R.z0, b: R.z1, out: -1 }, { along: 'z', c: R.x1, a: R.z0, b: R.z1, out: 1 }, { along: 'x', c: R.z0, a: R.x0, b: R.x1, out: -1 }, { along: 'x', c: R.z1, a: R.x0, b: R.x1, out: 1 }];
  for (const w of lines) {
    const { holes, pieces } = runs(track, w, 0.32), gable = w.along === 'x', high = (u) => (gable ? top(u) : E);
    for (const [a, b] of pieces) {
      const F = wallFrame(C, w, (a + b) / 2), L = b - a, [x, z] = F.at(0, 0), u = (lx) => (gable ? F.at(lx, 0)[0] : 0);
      F.solid(L / 2, 1.35, 0.1, 0, 1.35, 0, 0, 0.1); claim(C, x, z, L / 2, 0.13, F.rot); if (!C.B) continue;
      F.add('brick', box(L, 0.55, 0.2, 0, 0.275, 0), rgb(0x9a6a56)); F.box('sten', L + 0.03, 0.05, 0.27, 0, 0.575, 0, rgb(0xb8b2a4));
      const n = Math.max(1, Math.round(L / 0.72)); for (let k = 0; k <= n; k++) { const lx = -L / 2 + k * L / n, h = high(u(lx)); F.box('paint', k % n ? 0.035 : 0.09, h - 0.6, k % n ? 0.05 : 0.1, lx, 0.6 + (h - 0.6) / 2, 0, W); }
      for (const y of [1.55, E]) F.box('paint', L, y === E ? 0.1 : 0.035, y === E ? 0.12 : 0.05, 0, y, 0, W);
      F.add('glass', planeQ([-L / 2, 0.6, 0], [L / 2, 0.6, 0], [L / 2, E, 0], [-L / 2, E, 0]), glass);
    }
    // Över portarna: överstycke, spröjsat fönster, skylt och ett par öppna dörrar
    for (const h of holes) { const F = wallFrame(C, w, h.at, w.out), y = 2.35; F.solid(h.w / 2, 0.2, 0.1, 0, y + 0.2, 0); if (!C.B) continue; F.box('paint', h.w + 0.1, 0.12, 0.16, 0, y, 0, W); for (let k = 1; k < 6; k++) { const lx = -h.w / 2 + k * h.w / 6, t = gable ? top(F.at(lx, 0)[0]) : E; if (t - y > 0.1) F.box('paint', 0.035, t - y, 0.05, lx, (t + y) / 2, 0, W); }
      F.box('paint', 1.5, 0.36, 0.03, 0, y + 0.32, 0.1, W); sign(F, 'vaxthus', 1.4, 0.3, 0, y + 0.32, 0.12); sign(F, gable ? 'hack' : 'rosen', 1.4, 0.3, 0, y + 0.32, -0.06, PI);
      for (const s of [-1, 1]) { const D = (k, g, c) => F.add(k, g.rotateY(-s * 1.95).translate(s * (h.w / 2 + 0.02), 0, 0.12), c), dw = 1.02, m = -s * dw / 2; for (const lx of [0.03, dw - 0.03]) D('paint', box(0.07, 2.2, 0.04, -s * lx, 1.12, 0), W); for (const yy of [0.12, 0.72, 1.5, 2.2]) D('paint', box(dw, 0.08, 0.04, m, yy, 0), W); D('paint', box(dw - 0.1, 0.56, 0.02, m, 0.42, 0), W); D('paint', box(0.03, 1.5, 0.03, m, 1.45, 0), W); D('glass', box(dw - 0.1, 1.45, 0.004, m, 1.46, 0), glass); D('brass', cyl(0.018, 0.018, 0.12, 0, -0.06, 0, 9).rotateZ(PI / 2).translate(-s * (dw - 0.1), 1.05, 0.05), rgb(0xc09a50)); }
      const [a, b] = [F.at(-h.w / 2 - 0.42, 0.55), F.at(h.w / 2 + 0.42, 0.55)]; for (const [px, pz] of [a, b]) { solid(C, 0.12, 1.1, 0.5, px, 1.1, pz, F.rot, 0.1); claim(C, px, pz, 0.45, 0.6, F.rot); } }
  }
  if (!C.B) return;
  // Taket: spröjs var sjunde decimeter, takstolar, nock med krona och ett par öppna luckor
  const L = R.z1 - R.z0, zm = (R.z0 + R.z1) / 2, sl = Math.hypot(hw, H - E), a = Math.atan2(H - E, hw), n = Math.round(L / 0.72), add = (k, g, c) => C.B.add(k + '@vaxthus', g, c);
  for (const s of [-1, 1]) { const T = (g) => g.rotateZ(-s * a).translate(xm + s * hw / 2, (H + E) / 2, zm); for (let k = 0; k <= n; k++) add('paint', T(box(sl, k % 4 ? 0.03 : 0.08, k % 4 ? 0.035 : 0.07, 0, 0, -L / 2 + k * L / n)), W); for (const u of [-0.33, 0, 0.33]) add('paint', T(box(0.035, 0.03, L, u * sl, 0, 0)), W); add('glass', planeQ([xm + s * hw, E, R.z0], [xm + s * hw, E, R.z1], [xm, H, R.z1], [xm, H, R.z0]), glass); }
  add('paint', box(0.12, 0.12, L + 0.2, xm, H, zm), W); for (let z = R.z0; z <= R.z1 + 0.1; z += 0.45) add('paint', new THREE.ConeGeometry(0.03, 0.16, 6).translate(xm, H + 0.13, z), W); for (const z of [R.z0, R.z1]) add('paint', lathe([[0.05, 0], [0.03, 0.12], [0.07, 0.2], [0, 0.5]], xm, H, z, 14), W);
  for (let k = 0; k < 4; k++) { const z = R.z0 + 1.6 + k * 2.8; add('paint', rod(xm - hw, E, z, xm + hw, E, z, 0.022, 7), W); add('paint', rod(xm, E, z, xm, H, z, 0.016, 7), W); }
  // Ampelkorgar i takstolarna
  for (const [x, z] of [[14.6, 11.4], [17.4, 11.4], [14.6, 15.4], [17.6, 9.8], [21.6, 9.8], [17.6, 7], [21.6, 12.6]]) { const y = 2.3; for (let k = 0; k < 3; k++) { const q = k * 2.094; add('steel', rod(x + Math.cos(q) * 0.2, y, z + Math.sin(q) * 0.2, x, y + 0.5, z, 0.004, 4), rgb(0x55504a)); } add('steel', rod(x, y + 0.5, z, x, top(x), z, 0.004, 4), rgb(0x55504a)); add('jord', new THREE.SphereGeometry(0.21, 18, 8, 0, 6.29, PI / 2, PI / 2).scale(1, 0.85, 1).translate(x, y, z), rgb(0x5a4a2c)); for (let k = 0; k < 6; k++) G.plants.push({ kind: pick(r, ['pelargonRod', 'pelargonRosa', 'ormbunke']), x: x + Math.cos(k * 1.05) * 0.12, y: y - 0.05, z: z + Math.sin(k * 1.05) * 0.12, s: 0.8 }); }
}

// --- Dammen och den trasiga bron ------------------------------------------------------------------
// Vattnet ligger tvärs under bron. Kanten är sten, och där vägen går är den nedsänkt.
export function pond(C, track, K) {
  const s0 = K.lip - 0.15, s1 = K.land - 0.12, sm = (s0 + s1) / 2, [cx, cz] = K.at(sm), F = frame(C, cx, cz, K.rot), hw = track.roadHalf, r = rng(5), edge = (q) => 0.86 + 1.15 * Math.min(1, Math.max(0, (Math.abs(q) - hw - 0.35) / 1.1)), far = 4.6;
  // Kanten: stenar runt om utom där vägen landar
  const ring = []; for (let q = -far; q <= far; q += 0.36) ring.push([edge(q), q, 0], [-edge(q), q, PI]); for (const e of [-1, 1]) for (let x = -edge(far); x <= edge(far); x += 0.36) ring.push([x, e * (far + 0.12), PI / 2]);
  for (const [x, z, a] of ring) { const [X, Z] = F.at(x, z), d = edgeDist(track, X, Z), low = d < 0.2; if (!low) { solid(C, 0.17, 0.13, 0.19, X, 0.13, Z, K.rot + a, 0.1); claim(C, X, Z, 0.16, 0.18, K.rot + a); } if (C.B) F.add('sten', box(0.34, low ? 0.05 : 0.2 + r() * 0.08, 0.33, 0, low ? 0.0 : 0.12, 0, 2, 0.03).rotateY(a + (r() - 0.5) * 0.12).translate(x, 0, z), shade(0x99948a, 0.72 + r() * 0.42)); }
  for (const e of [-1, 1]) { const [X, Z] = F.at(0, e * 3.1); claim(C, X, Z, 1.9, 1.4, K.rot); F.solid(1.7, 0.1, 1.2, 0, 0.1, e * 3.35, 0, 0.1); }
  if (!C.B) return;
  const g = new THREE.PlaneGeometry(4.2, far * 2 + 0.2, 6, 14).rotateX(-PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, Math.sign(p.getX(i)) * Math.min(Math.abs(p.getX(i)), edge(p.getZ(i)) + 0.05)); F.add('damm', g.translate(0, 0.016, 0), W1);
  for (const e of [-1, 1]) { for (let k = 0; k < 7; k++) plant(F, 'nackros', (r() - 0.5) * 2.7, 0.017, e * (2.3 + r() * 1.9), 1 + r() * 0.3); for (let k = 0; k < 9; k++) plant(F, k % 3 ? 'kaveldun' : 'iris', (k % 2 ? 1 : -1) * (1.4 + r() * 0.35), 0, e * (2.7 + r() * 1.7), 0.85 + r() * 0.3); }
  for (let k = 0; k < 26; k++) F.add('sten', new THREE.IcosahedronGeometry(0.05 + r() * 0.07, 1).scale(1.3, 0.35, 1).rotateY(r() * 6).translate((r() - 0.5) * 1.4, 0.012, (r() - 0.5) * 3.4), shade(0x8a8a7c, 0.6 + r() * 0.5));
  // En groda av järn med vattenstråle, som ser på när bilarna hoppar
  { const T = (k, q, c) => F.add(k, q.translate(0, 0.17, -2.95), c), c = rgb(0x4a7a4a); F.add('sten', new THREE.IcosahedronGeometry(0.28, 2).scale(1.3, 0.6, 1).translate(0, 0.02, -2.95), rgb(0x8a8a7c)); T('ceramic', new THREE.SphereGeometry(0.13, 18, 12).scale(1, 0.8, 1.15), c); T('ceramic', new THREE.SphereGeometry(0.095, 18, 12).scale(1.15, 0.75, 1).translate(0, 0.1, 0.1), c); for (const s of [-1, 1]) { T('ceramic', new THREE.SphereGeometry(0.032, 12, 9).translate(s * 0.055, 0.17, 0.11), rgb(0xe0c040)); T('ceramic', new THREE.SphereGeometry(0.07, 12, 9).scale(0.8, 0.7, 1.4).translate(s * 0.13, -0.04, 0), c); } }
}

// Bron: plank på bockar upp till kanten där plankorna är av, räcke av rep
export function bridge(C, track, K) {
  const hw = track.roadHalf, [x0, z0] = K.at(K.up), L = Math.hypot(K.lip - K.up, K.h), a = Math.atan2(K.h, K.lip - K.up), F = frame(C, x0, z0, K.rot), r = rng(14), len = K.lip - K.up;
  for (const s of [-1, 1]) { F.solid(len / 2, 0.42, 0.06, len / 2, 0.42, s * (hw + 0.14), 0, 0.1); const [X, Z] = F.at(len / 2, s * (hw + 0.14)); claim(C, X, Z, len / 2 + 0.1, 0.12, K.rot); }
  if (!C.B) return; const T = (g) => g.rotateZ(a), n = 19, c = 0x9a8464;
  for (let k = 0; k < n; k++) F.add('wood', T(box(L / n - 0.014, 0.045, hw * 2 + 0.3 + r() * 0.1, (k + 0.5) * L / n, 0.002, 0)), shade(c, 0.72 + r() * 0.45));
  for (const s of [-1, 0, 1]) F.add('wood', T(box(L + 0.06, 0.15, 0.1, L / 2, -0.09, s * (hw - 0.05))), shade(c, 0.6));
  for (let k = 0; k < 6; k++) F.add('wood', T(box(0.18 + r() * 0.34, 0.04, 0.12, L + 0.04, 0, -hw + 0.3 + k * 0.56).rotateY(0)), shade(0xc8a878, 0.8 + r() * 0.3)); // avbrutna ändar
  for (const s of [-1, 1]) { const y = (u) => u / len * K.h, z = s * (hw + 0.14); let prev = null; for (let k = 0; k < 5; k++) { const u = 0.1 + k * (len - 0.2) / 4; F.box('wood', 0.09, 0.95, 0.09, u, y(u) + 0.38, z, shade(c, 0.75)); F.add('wood', cyl(0.06, 0.06, 0.03, u, y(u) + 0.85, z, 14), shade(c, 0.9)); if (prev) for (const h of [0.32, 0.72]) for (let q = 0; q < 6; q++) { const P = (t) => { const X = prev + (u - prev) * t; return [X, y(X) + h - Math.sin(t * PI) * 0.09, z]; }; F.add('fabric', rod(...P(q / 6), ...P((q + 1) / 6), 0.017, 6), rgb(0xb59a68)); } prev = u; } }
  // Plankor som fallit i vattnet, och varningen
  for (const [u, z, q] of [[len + 0.7, 0.5, 0.5], [len + 0.95, -0.9, -0.35]]) F.add('wood', box(1.0, 0.03, 0.17, 0, 0, 0).rotateY(q).translate(u, 0.02, z), shade(0x7a6a50, 0.9));
  const S = frame(C, ...K.at(-1.7), K.rot); { const z = -hw - 0.62; S.box('wood', 0.07, 1.2, 0.07, 0, 0.6, z, rgb(OAK)); S.box('wood', 0.03, 0.4, 0.8, -0.05, 1.0, z, rgb(0xd8b23a)); sign(S, 'bro', 0.76, 0.36, -0.068, 1.0, z, -PI / 2); }
}

// --- Cementröret under jordhögen i äppelgården ---------------------------------------------------------
// Röret ligger längs x med mitten i (x, z)
export function culvert(C, track, { x, z, L }) {
  const T = track.shortcuts?.[0]?.path; if (!T) return;
  const R = 1.36, cy = 0.5, hw = T.roadHalf, F = frame(C, x, z, PI / 2), r = rng(6);
  for (const s of [-1, 1]) { F.solid(0.75, 0.9, L / 2 + 0.1, s * (hw + 0.06 + 0.75), 0.9, 0, 0, 0.05); claim(C, ...F.at(s * (hw + 0.95), 0), 0.95, L / 2 + 0.55, F.rot); } F.solid(1.6, 0.2, L / 2, 0, R + cy + 0.2, 0);
  if (!C.B) return; const c = 0x9c9a92, n = 3;
  for (let k = 0; k < n; k++) { const l = L / n, zz = -L / 2 + (k + 0.5) * l; F.add('concwall', new THREE.CylinderGeometry(R, R, l, 44, 3, true).scale(-1, 1, 1).rotateX(PI / 2).translate(0, cy, zz), shade(c, 0.7)); F.add('concwall', new THREE.CylinderGeometry(R + 0.12, R + 0.12, l - 0.02, 44, 1, true).rotateX(PI / 2).translate(0, cy, zz), rgb(c)); }
  for (const e of [-1, 1]) { F.add('concwall', new THREE.RingGeometry(R, R + 0.16, 44, 1).rotateY(e > 0 ? 0 : PI).translate(0, cy, e * (L / 2 + 0.01)), rgb(0xb0aea4)); F.add('concwall', new THREE.CylinderGeometry(R + 0.16, R + 0.16, 0.22, 44, 1, true).rotateX(PI / 2).translate(0, cy, e * (L / 2 - 0.1)), rgb(0xb0aea4)); }
  // Jordhögen med gräs och blommor ovanpå
  const g = new THREE.SphereGeometry(1, 40, 20, 0, 6.29, 0, PI / 2), p = g.attributes.position, Hh = R + cy + 0.55, w = 2.85, d = L / 2 - 0.12, P = (a, b) => { const q = Math.max(0, 1 - Math.abs(a / w) ** 2.6); return Math.sqrt(q) * Hh * (0.93 + 0.07 * Math.sin(b * 3 + a * 2)); };
  g.dispose(); const m = new THREE.PlaneGeometry(w * 2, d * 2, 34, 12).rotateX(-PI / 2), q = m.attributes.position; for (let k = 0; k < q.count; k++) q.setY(k, P(q.getX(k), q.getZ(k))); m.computeVertexNormals(); F.add('mull', m, rgb(0x5c4a30));
  for (const e of [-1, 1]) { const s = new THREE.Shape(); s.moveTo(-w, 0); for (let k = 0; k <= 30; k++) { const a = -w + k * w * 2 / 30; s.lineTo(a, P(a, e * d)); } s.lineTo(w, 0); s.closePath(); const h = new THREE.Path(); h.absarc(0, cy, R + 0.1, 0, 6.2832); const hole = new THREE.Path(); const aa = Math.asin(cy / (R + 0.1)); hole.moveTo(-Math.cos(aa) * (R + 0.1), 0.001); for (let k = 0; k <= 30; k++) { const t = PI + aa - (PI + 2 * aa) * k / 30; hole.lineTo(Math.cos(t) * (R + 0.1), Math.max(0.001, cy + Math.sin(t) * (R + 0.1))); } s.holes.push(hole); F.add('cobble', new THREE.ShapeGeometry(s, 1).rotateY(e > 0 ? 0 : PI).translate(0, 0, e * d), rgb(0x8a8478)); }
  for (let k = 0; k < 560; k++) { const a = (r() * 2 - 1) * w * 0.99, b = (r() * 2 - 1) * d; const [X, Z] = F.at(a, b); G.tufts.push({ x: X, y: P(a, b) - 0.02, z: Z, ry: r() * 6.283, s: 0.9 + r() * 0.6, h: 0.09 + r() * 0.13, c: [0.17 + r() * 0.05, 0.25 + r() * 0.06, 0.055] }); if (k % 34 === 0) G.plants.push({ kind: pick(r, ['prastkrage', 'ringblomma', 'ormbunke']), x: X, y: P(a, b) - 0.02, z: Z, s: 0.8 }); }
}

// --- Bodens utsida: sadeltak av plåt, vindskivor och knutar -----------------------------------------------
export function shedRoof(C, R, col = 0x8a3a2c) {
  if (!C.B) return; const xm = (R.x0 + R.x1) / 2, zm = (R.z0 + R.z1) / 2, w = R.x1 - R.x0 + 0.7, d = (R.z1 - R.z0) / 2, H = R.H + 0.05, top = 1.9, a = Math.atan2(top, d), sl = Math.hypot(d, top) + 0.45, add = (k, g, c) => C.B.add(k + '@ute', g, c), W = rgb(WHITE);
  for (const s of [-1, 1]) add('corrugated', box(w, 0.05, sl, 0, 0, sl / 2 - 0.02).rotateX(s > 0 ? a : PI - a).translate(xm, H + top, zm), rgb(0x55595a));
  add('enamel', box(w + 0.05, 0.05, 0.35, xm, H + top + 0.05, zm), rgb(0x4a4e50));
  for (const s of [-1, 1]) { const x = xm + s * ((R.x1 - R.x0) / 2 + 0.1), g = new THREE.Shape(); g.moveTo(-d, 0); g.lineTo(d, 0); g.lineTo(0, top); g.closePath(); add('boards', new THREE.ShapeGeometry(g).rotateY(s * PI / 2).translate(x, H - 0.05, zm), rgb(col)); for (const q of [-1, 1]) add('paint', box(0.04, 0.17, sl, 0, -0.02, sl / 2 - 0.02).rotateX(q > 0 ? a : PI - a).translate(x + s * 0.24, H + top - 0.03, zm), W); }
  for (const x of [R.x0, R.x1]) for (const z of [R.z0, R.z1]) add('paint', box(0.3, R.H + 0.1, 0.3, x, R.H / 2, z), W);
}
export { handle, pot, vine };
