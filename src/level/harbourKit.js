import * as THREE from 'three';
import { box, cyl, rgb, rod } from './roomKit.js';
import { artCache, canvas, toTex, valueNoise, rng } from './artKit.js';
import { PI, shade } from './propKit.js';

// ---------------------------------------------------------------------------
// Hamnens byggdelar: skrov bord för bord, vatten, nät, tågvirke, livboj och
// ankare. add är alltid (material, geometri, färg).
// ---------------------------------------------------------------------------

const cached = artCache();
export const ROPE = 0xb59a68, W1 = [1, 1, 1];

// Skrov längs z med fören mot +z och kölen på y = 0. Borden läggs ett och ett så att
// varje bord får egen ton. paint(v) ger färg efter höjd, 0 = köl och 1 = reling
export function hull(add, { L = 4, B = 1.5, H = 0.7, n = 9, paint = () => 0xb0743c, key = 'bord', keel = 0.12, deck = null, thwarts = 0, inside = 0x8a6238 } = {}) {
  const K = 22, half = (u) => { const a = Math.min(1, u / 0.42), f = Math.min(1, Math.max(0, (u - 0.42) / 0.58)); return B / 2 * (0.68 + 0.32 * Math.sin(a * PI / 2)) * Math.pow(1 - f ** 2.3, 0.85); }; // akter 68 % bredd, för spetsig
  const rise = (u) => 0.1 * H * (1 - u) ** 2 * 2 + H * 0.3 * Math.max(0, (u - 0.6) / 0.4) ** 2.2, top = (u) => H * (1 + 0.16 * (1 - u) ** 2 + 0.34 * u ** 3), at = (u, v) => { const s = Math.pow(Math.sin(v * PI / 2), 0.82); return [half(u) * s, rise(u) + (top(u) - rise(u)) * (0.36 * v + 0.64 * (1 - Math.cos(v * PI / 2))), (u - 0.5) * L + 0.16 * L * v * Math.max(0, u - 0.7) ** 1 * 1.6]; };
  for (let k = 0; k < n; k++) for (const s of [-1, 1]) {
    const P = [], U = [], v0 = k / n, v1 = (k + 1) / n, lap = 0.012 * (k + 1) / n;
    for (let i = 0; i < K; i++) { const u0 = i / K, u1 = (i + 1) / K, a = at(u0, v0), b = at(u1, v0), c = at(u1, v1), d = at(u0, v1), q = (p, o) => [(p[0] + o) * s, p[1], p[2]]; const T = [q(a, lap), q(b, lap), q(c, 0), q(a, lap), q(c, 0), q(d, 0)], W = [[a, 0], [b, 0], [c, 1], [a, 0], [c, 1], [d, 1]]; const I = s > 0 ? [0, 2, 1, 3, 5, 4] : [0, 1, 2, 3, 4, 5]; for (const j of I) { P.push(...T[j]); U.push(W[j][0][2] + k * 0.37, W[j][1] * 0.14 + k * 0.29); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); add(key, g, shade(paint((k + 0.5) / n), 0.86 + ((k * 7) % 5) * 0.07));
  }
  // Akterspegel, köl, stäv, relingslist
  const e = new THREE.Shape(), E = Array.from({ length: 11 }, (_, i) => at(0, i / 10)); e.moveTo(0, E[0][1]); for (const p of E) e.lineTo(p[0], p[1]); for (const p of [...E].reverse()) e.lineTo(-p[0], p[1]); add(key, new THREE.ShapeGeometry(e).rotateY(PI).translate(0, 0, -L / 2 + 0.002), rgb(paint(0.7))); add(key, new THREE.ShapeGeometry(e).translate(0, 0, -L / 2 + 0.01), rgb(inside));
  for (let i = 0; i < K; i++) { const a = at(i / K, 0), b = at((i + 1) / K, 0); add('wood', rod(0, a[1] - keel * 0.3, a[2], 0, b[1] - keel * 0.3, b[2], keel * 0.5, 6), rgb(0x5a3a22)); for (const s of [-1, 1]) { const c = at(i / K, 1), d = at((i + 1) / K, 1); add('wood', rod(c[0] * s, c[1], c[2], d[0] * s, d[1], d[2], 0.028, 6), rgb(0x6a4426)); } }
  for (let k = 0; k < 6; k++) { const a = at(1, k / 6), b = at(1, (k + 1) / 6); add('wood', rod(0, a[1], a[2] + 0.01, 0, b[1], b[2] + 0.01, 0.035, 7), rgb(0x5a3a22)); }
  if (deck != null) { const s = new THREE.Shape(), D = Array.from({ length: K + 1 }, (_, i) => at(i / K, 0.96)); s.moveTo(D[0][0], -D[0][2]); for (const p of D) s.lineTo(p[0], -p[2]); for (const p of [...D].reverse()) s.lineTo(-p[0], -p[2]); add('plankwall', new THREE.ShapeGeometry(s).rotateX(-PI / 2).translate(0, H * 1.0, 0), rgb(deck)); }
  for (let k = 0; k < thwarts; k++) { const u = 0.22 + k * 0.6 / Math.max(1, thwarts), p = at(u, 0.72); add('wood', box(p[0] * 1.96, 0.03, 0.22, 0, p[1], p[2]), rgb(0x9a7044)); }
  return at;
}

// Vatten: krusningar i två lager som glider, spegling ur himlen. Ger tick(t)
export function water(scene, { y = -0.42, size = 400, color = 0x1f5f78 } = {}) {
  const time = { value: 0 }, mat = new THREE.MeshStandardMaterial({ color, roughness: 0.1, metalness: 0.15, envMapIntensity: 1.25, normalScale: new THREE.Vector2(0.5, 0.5), normalMap: cached('krus', () => {
    const S = 512, a = valueNoise(S, S, 7, 4, rng(901)), b = valueNoise(S, S, 22, 2, rng(902)), [c, x] = canvas(S), img = x.createImageData(S, S), h = (i, j) => { const q = ((j + S) % S) * S + ((i + S) % S); return a[q] * 1.0 + b[q] * 0.35; };
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const dx = (h(i + 1, j) - h(i - 1, j)) * 13, dy = (h(i, j + 1) - h(i, j - 1)) * 13, l = Math.hypot(dx, dy, 1), k = (j * S + i) * 4; img.data[k] = (-dx / l * 0.5 + 0.5) * 255; img.data[k + 1] = (-dy / l * 0.5 + 0.5) * 255; img.data[k + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[k + 3] = 255; }
    x.putImageData(img, 0, 0); const t = toTex(c, { srgb: false }); t.anisotropy = 8; return t;
  }) });
  mat.onBeforeCompile = (s) => { s.uniforms.uT = time; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <normal_fragment_maps>', 'vec3 mapN = texture2D(normalMap, vNormalMapUv + vec2(uT * 0.021, uT * 0.013)).xyz + texture2D(normalMap, vNormalMapUv.yx * 0.43 - vec2(uT * 0.011, -uT * 0.017)).xyz - 1.0; mapN.xy *= normalScale * clamp(14.0 / length(vViewPosition), 0.12, 1.0); normal = normalize(tbn * mapN);'); };
  const g = new THREE.PlaneGeometry(size, size, 1, 1).rotateX(-PI / 2), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * size / 3.2, uv.getY(i) * size / 3.2);
  const m = new THREE.Mesh(g, mat); m.position.y = y; m.receiveShadow = true; m.name = 'vatten'; scene.add(m); return (t) => { time.value = t; };
}

// Fiskenät: maskor i genomskinlig textur, 5 cm på diagonalen
export const netMaterial = () => cached('nat', () => { const [c, x] = canvas(128); x.clearRect(0, 0, 128, 128); x.strokeStyle = '#fff'; x.lineWidth = 5; for (let k = -2; k <= 2; k++) for (const s of [-1, 1]) { x.beginPath(); x.moveTo(k * 64, s > 0 ? 0 : 128); x.lineTo(k * 64 + 128, s > 0 ? 128 : 0); x.stroke(); } x.fillStyle = '#fff'; for (const [a, b] of [[0, 0], [64, 64], [128, 0], [0, 128], [128, 128]]) { x.beginPath(); x.arc(a, b, 6, 0, 7); x.fill(); } const t = toTex(c); t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, vertexColors: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.95 }); });
// Nätduk mellan två punkter i överkant, hängande med veck. uv i maskor
export function net(add, x0, x1, yTop, h, z, col, { sag = 0.12, fold = 0.05, bag = 0 } = {}) { const w = x1 - x0, g = new THREE.PlaneGeometry(w, h, 18, 8), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const a = p.getX(i) / w + 0.5, b = 0.5 - p.getY(i) / h; uv.setXY(i, a * w / 0.075, b * h / 0.075); p.setXYZ(i, x0 + a * w, yTop - sag * 4 * a * (1 - a) - b * h * (1 - 0.12 * Math.sin(a * 9)), z + Math.sin(a * 17 + b * 2) * fold * (0.4 + b) + bag * b * b); } g.computeVertexNormals(); add('net', g, rgb(col)); }

// Tamp längs punkter, slagen: tre kardeler som tvinnar
export function rope(add, pts, R = 0.022, col = ROPE) { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n = Math.max(8, Math.ceil(c.getLength() / 0.07)); class Strand extends THREE.Curve { constructor(k) { super(); this.k = k; } getPoint(t, o = new THREE.Vector3()) { c.getPoint(t, o); const T = c.getTangent(t), a = this.k * 2.094 + t * n * 1.1, X = new THREE.Vector3(-T.z, 0, T.x).normalize(), Y = new THREE.Vector3().crossVectors(T, X); return o.addScaledVector(X, Math.cos(a) * R * 0.5).addScaledVector(Y, Math.sin(a) * R * 0.5); } } for (let k = 0; k < 3; k++) add('fabric', new THREE.TubeGeometry(new Strand(k), n * 2, R * 0.62, 5), shade(col, 0.85 + k * 0.12)); }

export function lifeRing(add, x, y, z, R = 0.3, col = 0xd8502c) { for (let k = 0; k < 8; k++) add('fabric', new THREE.TorusGeometry(R, R * 0.24, 12, 9, PI / 4 + 0.01).rotateZ(k * PI / 4 + 0.3).translate(x, y, z), rgb(k % 2 ? 0xf0ece0 : col)); for (let k = 0; k < 4; k++) { const a = k * PI / 2 + 0.3 + PI * 0.375, b = a + PI / 2, q = R * 1.3, m = (a + b) / 2; add('fabric', new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(x + Math.cos(a) * q, y + Math.sin(a) * q, z), new THREE.Vector3(x + Math.cos(m) * q * 1.32, y + Math.sin(m) * q * 1.32, z), new THREE.Vector3(x + Math.cos(b) * q, y + Math.sin(b) * q, z)), 8, 0.009, 5), rgb(0xe8e0c8)); } }
export function anchor(add, H = 1.1, col = 0x5a4438) { const c = rgb(col), T = 0.045; add('rost', rod(0, 0.1, 0, 0, H, 0, T, 9), c); add('rost', rod(-0.34, H * 0.84, 0, 0.34, H * 0.84, 0, T * 0.7, 9), c); for (const s of [-1, 1]) add('rost', new THREE.SphereGeometry(T * 1.2, 10, 8).translate(s * 0.34, H * 0.84, 0), c); add('rost', new THREE.TorusGeometry(0.075, 0.018, 8, 18).translate(0, H + 0.07, 0), c); add('rost', new THREE.TorusGeometry(H * 0.4, T, 9, 22, PI * 0.86).rotateZ(PI + PI * 0.07).translate(0, H * 0.5, 0), c); for (const s of [-1, 1]) add('rost', new THREE.ConeGeometry(0.1, 0.24, 4).scale(1, 1, 0.35).rotateZ(-s * 0.35).translate(s * H * 0.39, H * 0.46, 0), c); }
export function oar(add, x, y, z, L = 2.4, band = 0x2a4a5a) { const w = rgb(0xb8834a); add('wood', rod(x, y, z, x, y + L * 0.72, z, 0.022, 9), w); add('wood', box(0.13, L * 0.28, 0.018, x, y + L * 0.86, z, 1, 0.008), w); add('lacquer', cyl(0.024, 0.024, 0.09, x, y + L * 0.66, z, 10), rgb(band)); add('wood', cyl(0.028, 0.028, 0.14, x, y, z, 10), rgb(0x6a4426)); }
export const buoy = (add, x, y, z, R, col, band = null) => { add('lacquer', new THREE.SphereGeometry(R, 16, 12).scale(1, 1.18, 1).translate(x, y, z), rgb(col)); add('lacquer', cyl(R * 0.3, R * 0.4, R * 0.35, x, y + R * 1.1, z, 10), shade(col, 0.6)); if (band != null) add('lacquer', new THREE.CylinderGeometry(R * 1.01, R * 1.01, R * 0.4, 16, 1, true).translate(x, y, z), rgb(band)); };

