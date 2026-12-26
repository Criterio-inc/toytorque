import * as THREE from 'three';
import { rng, artCache, canvas, valueNoise, dataTex, reliefTex } from './artKit.js';
import { patchMap, soilMaps, SOIL } from './mudArt.js';
import { groundMaterial } from './gardenGround.js';

const cached = artCache();

// ---------------------------------------------------------------------------
// Gatans ytor i närbild: asfalt med synlig ballast, sprickor och lagningar,
// betongplattor med smutsiga fogar, marksten och uppgrävd jord. Ur bilens
// ögonhöjd syns varje sten i asfalten, så kornen har verklig storlek.
// ---------------------------------------------------------------------------

const ASPHALT = 0.7, WEAR = 6.5; // meter per upprepning: ballasten, sprickorna
const clamp = (v) => Math.max(0, Math.min(255, v));

// Packade stenar i ett bindemedel. Den högsta stenen vinner, och topparna är nötta plana.
function packed(S, seed, n, { rad, pal, base, top }) {
  const r = rng(seed), H = new Float32Array(S * S).fill(0.06), id = new Float32Array(S * S), fine = valueNoise(S, S, 48, 3, r), cols = [base];
  for (let k = 0; k < n; k++) {
    const X = Math.floor(r() * S), Y = Math.floor(r() * S), R0 = rad(r), sq = 0.6 + r() * 0.4, a = r() * 3.14, c = Math.cos(a), s = Math.sin(a), R = Math.ceil(R0), lift = 0.1 + r() * 0.3;
    const p = pal[Math.floor(r() * pal.length)], v = 0.72 + r() * 0.5; cols.push(p.map((q) => q * v));
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const u = (dx * c + dy * s) / R0, w = (-dx * s + dy * c) / (R0 * sq), q = Math.pow(Math.abs(u), 2.6) + Math.pow(Math.abs(w), 2.6);
      if (q >= 1) continue;
      const i = ((Y + dy + S) % S) * S + ((X + dx + S) % S), h = Math.min(top, lift + Math.sqrt(1 - q) * R0 * 0.055);
      if (h > H[i]) { H[i] = h; id[i] = k + 1; }
    }
  }
  const col = new Uint8Array(S * S * 4);
  for (let i = 0; i < H.length; i++) {
    const c = cols[id[i]], k = (0.62 + Math.min(1, H[i] * 1.6) * 0.42) * (0.84 + fine[i] * 0.32) * 255;
    col.set([clamp(c[0] * k), clamp(c[1] * k), clamp(c[2] * k), clamp(H[i] * 255)], i * 4);
  }
  return { H, id, col };
}

// Ballast 3 till 11 mm: grå granit, någon ljus kvarts och någon rödaktig sten i mörk bitumen
export const asphaltMaps = () => cached('asphaltMaps', () => {
  const S = 1024, { H, id, col } = packed(S, 611, 34000, {
    rad: (r) => 1.8 + Math.pow(r(), 3) * 5, top: 0.4, base: [0.105, 0.104, 0.104],
    pal: [[0.165, 0.164, 0.163], [0.14, 0.14, 0.143], [0.19, 0.187, 0.182], [0.125, 0.125, 0.128], [0.225, 0.22, 0.21], [0.155, 0.155, 0.16], [0.17, 0.152, 0.138]],
  });
  return [dataTex(col, S, S), reliefTex(H, S, S, 2.6, (i) => (id[i] ? 0.76 : 0.9))];
});

// Slitaget i stor skala: R sprickor, G tjärade fogar, B oljefläckar, A lagningar
export const wearMap = () => cached('wearMap', () => {
  const S = 1024, r = rng(621), out = new Uint8Array(S * S * 4);
  const layer = (ch, paint) => {
    const [c, x] = canvas(S); x.fillStyle = '#000'; x.fillRect(0, 0, S, S); x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = x.lineJoin = 'round';
    paint(x, (fn) => { for (const a of [-S, 0, S]) for (const b of [-S, 0, S]) { x.save(); x.translate(a, b); fn(); x.restore(); } });
    const d = x.getImageData(0, 0, S, S).data; for (let i = 0; i < S * S; i++) out[i * 4 + ch] = d[i * 4];
  };
  const walk = (n, step, turn) => { let a = r() * 6.283, X = r() * S, Y = r() * S; const p = [[X, Y]]; for (let k = 0; k < n; k++) { a += (r() - 0.5) * turn; X += Math.cos(a) * step; Y += Math.sin(a) * step; p.push([X, Y]); } return p; };
  const line = (x, p, w) => { for (let i = 1; i < p.length; i++) { x.lineWidth = w * (0.6 + 0.8 * Math.abs(Math.sin(i * 1.7))); x.beginPath(); x.moveTo(...p[i - 1]); x.lineTo(...p[i]); x.stroke(); } };
  layer(0, (x, tile) => { for (let k = 0; k < 9; k++) { const p = walk(60, 9, 0.9), b = [0, 1, 2].map(() => { const s = p[Math.floor(r() * 60)], q = walk(16, 7, 1); return q.map(([u, v]) => [u - q[0][0] + s[0], v - q[0][1] + s[1]]); }); tile(() => { line(x, p, 1.5); b.forEach((q) => line(x, q, 1)); }); } });
  layer(1, (x, tile) => { for (let k = 0; k < 3; k++) { const p = walk(46, 14, 0.35); tile(() => { x.lineWidth = 9; x.beginPath(); p.forEach(([u, v], i) => x[i ? 'lineTo' : 'moveTo'](u, v)); x.stroke(); }); } });
  layer(2, (x, tile) => { for (let k = 0; k < 26; k++) { const X = r() * S, Y = r() * S, R = 5 + r() * r() * 46, g = x.createRadialGradient(X, Y, 0, X, Y, R), v = Math.round(90 + r() * 150); g.addColorStop(0, `rgba(${v},${v},${v},1)`); g.addColorStop(0.6, `rgba(${v},${v},${v},.5)`); g.addColorStop(1, 'rgba(0,0,0,0)'); tile(() => { x.fillStyle = g; x.beginPath(); x.arc(X, Y, R, 0, 7); x.fill(); }); } });
  layer(3, (x, tile) => { for (const [X, Y, w, h, a] of [[180, 240, 250, 130, 0.04], [690, 640, 130, 300, -0.03]]) tile(() => { x.translate(X, Y); x.rotate(a); x.fillRect(0, 0, w, h); }); });
  return dataTex(out, S, S);
});

const decal = (m, f) => Object.assign(m, { polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: f });

export const asphaltMaterial = () => cached('asphalt', () => decal(groundMaterial('asphalt', asphaltMaps(), ASPHALT, {
  uniforms: { tWear: wearMap },
  color: `
    vec4 wear = texture2D(tWear, vW.xz / ${WEAR.toFixed(1)} + (mid.rg - 0.5) * 0.012);
    float patched = smoothstep(0.4, 0.6, wear.a), rim = patched * (1.0 - patched) * 4.0;
    // Solblekt och dammigt där ingen kör, mörkare där bruset säger att det är nyare
    c *= mix(vec3(0.86, 0.88, 0.93), vec3(1.3, 1.25, 1.15), smoothstep(0.3, 0.72, big.r * 0.6 + mid.g * 0.4)) * (0.86 + big.b * 0.28);
    c = mix(c, c * 0.62 + vec3(0.006), patched);
    c = mix(c, vec3(0.19, 0.17, 0.14), smoothstep(0.55, 0.85, mid.b * 0.5 + big.g * 0.5) * smoothstep(0.5, 0.15, t.a) * 0.55); // sand i groparna
    c *= 1.0 - wear.b * 0.55;
    c = mix(c, vec3(0.014), max(wear.r, rim * 0.6) * 0.85);
    c = mix(c, vec3(0.03, 0.03, 0.032), wear.g * 0.85);
    gPool = wear.g * 0.8; gWet = wear.b;`,
  rough: 'roughness / 0.9 * mix(mix(gN.a, 0.5, gWet * 0.6), 0.74, gPool)', relief: 0.72,
}), -4));

// Uppgrävd jord: lera, småsten och torra kokor. Branta sidor får texturen från sidan, annars dras den ut.
const soil = (key, tile, extra) => groundMaterial(key, soilMaps(), tile, {
  steep: true, vertexColors: true, relief: 1.1, rough: 'mix(gN.a, 0.6, gWet)', tint: 0.3,
  color: `
    gWet = smoothstep(0.52, 0.78, big.r * 0.6 + mid.g * 0.4);
    c = c * vec3(1.42, 1.3, 1.16) * (0.78 + big.g * 0.5) + 0.012;
    c = mix(c, c * vec3(0.5, 0.47, 0.44), gWet * 0.8);
    c = mix(c, c * vec3(1.25, 1.1, 0.9), smoothstep(0.5, 0.8, mid.b));
    c = mix(vec3(dot(c, vec3(0.33, 0.5, 0.17))), c, 0.6) * 1.2;${extra}`, // avmättad i slutet: matjord, inte rödlera
});
export const dirtMaterial = () => cached('dirt', () => decal(soil('dirt', SOIL, ''), -4));
export const earthMaterial = () => cached('earth', () => soil('earth', SOIL * 1.15, ''));

// --- Betong och marksten ------------------------------------------------------------------
// Dessa följer sina egna UV (plattorna ligger längs gatan). Smuts, fukt och fläckar
// läggs på i världens koordinater, så att två plattor intill varandra aldrig är lika.
export function weathered(key, map, normalMap, { color, rough = 0.88, f, vertexColors = true, tone = 0.16 }) {
  const m = decal(new THREE.MeshStandardMaterial({ map, normalMap, vertexColors, roughness: rough, envMapIntensity: 0.8 }), f); if (!f) m.polygonOffset = false;
  m.onBeforeCompile = (s) => {
    s.uniforms.tPatch = { value: patchMap() };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform sampler2D tPatch;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec4 big = texture2D(tPatch, vW.xz / 11.0), mid = texture2D(tPatch, vW.zx / 2.3 + 0.37 + vW.y * 0.6);
          vec2 slab = floor(vMapUv); float id = fract(sin(dot(slab, vec2(12.99, 78.23))) * 4375.5), deep = 1.0 - texture2D(map, vMapUv).a;
          vec3 c = diffuseColor.rgb * (1.0 + (id - 0.5) * ${(tone * 2).toFixed(2)});
          ${color}
          diffuseColor.rgb = c; }`);
  };
  m.customProgramCacheKey = () => key;
  return m;
}

// Betongplatta, 1,5 m: borstad yta, enstaka porer och frilagda korn, avrundad fog i kanten
const concreteMaps = () => cached('concreteMaps', () => {
  const S = 1024, r = rng(631), n = valueNoise(S, S, 6, 5, r), fine = valueNoise(S, S, 90, 2, r), H = new Float32Array(S * S), col = new Uint8Array(S * S * 4), dot = new Float32Array(S * S);
  const spot = (X, Y, R, v) => { for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) if (a * a + b * b <= R * R) dot[((Y + a + S) % S) * S + ((X + b + S) % S)] = v; };
  for (let k = 0; k < 5200; k++) spot(Math.floor(r() * S), Math.floor(r() * S), 1 + Math.floor(Math.pow(r(), 4) * 4), r() < 0.45 ? -1 : 0.4 + r() * 0.6);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, e = Math.min(x, y, S - 1 - x, S - 1 - y), joint = Math.max(0, 1 - e / 7), broom = Math.sin(y * 0.9 + n[i] * 9) * 0.5;
    H[i] = 0.6 + (n[i] - 0.5) * 0.12 + fine[i] * 0.08 + broom * 0.018 + dot[i] * 0.05 - joint * joint * 0.6;
    const k = (0.4 + (n[i] - 0.5) * 0.14 + (fine[i] - 0.5) * 0.1 + broom * 0.012 + (dot[i] < 0 ? -0.13 : dot[i] * 0.07)) * (1 - joint * 0.72) * 255;
    col.set([clamp(k), clamp(k * 0.965), clamp(k * 0.885), clamp((1 - joint) * 255)], i * 4);
  }
  return [dataTex(col, S, S), reliefTex(H, S, S, 3)];
});
export const concreteMaterial = () => cached('concrete', () => weathered('concrete', ...concreteMaps(), {
  f: -5, color: `
    c *= 0.82 + big.g * 0.4;
    c = mix(c, c * vec3(0.55, 0.51, 0.44), smoothstep(0.55, 0.85, mid.r * 0.55 + big.b * 0.45) * 0.75); // gammal smuts
    c = mix(c, vec3(0.05, 0.062, 0.018), smoothstep(0.35, 0.7, big.r * 0.5 + mid.b * 0.5) * smoothstep(0.1, 0.6, deep) * 0.9); // mossa i fogen
    c *= 1.0 - smoothstep(0.03, 0.0, abs(mid.a - 0.5)) * smoothstep(0.62, 0.7, id) * 0.45; // spricka i vissa plattor`,
}));

// Marksten 21 × 10,5 cm i halvförband, åtta rader på 1,26 m
const paverMaps = () => cached('paverMaps', () => {
  const S = 1024, r = rng(641), n = valueNoise(S, S, 10, 5, r), fine = valueNoise(S, S, 80, 2, r), H = new Float32Array(S * S), col = new Uint8Array(S * S * 4), bw = S / 6, bh = S / 12, tones = Array.from({ length: 84 }, () => [0.75 + r() * 0.5, r()]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, row = Math.floor(y / bh), X = (x + (row % 2) * bw / 2) % S, k = Math.floor(X / bw), u = X - k * bw, v = y - row * bh, e = Math.min(u, v, bw - u, bh - v), joint = Math.max(0, 1 - e / 6), [t, h] = tones[row * 7 + k];
    H[i] = 0.6 + (n[i] - 0.5) * 0.16 + fine[i] * 0.1 - joint * 0.55 + t * 0.05;
    const q = t * (0.8 + n[i] * 0.3 + (fine[i] - 0.5) * 0.2) * 255, c = h < 0.25 ? [0.2, 0.17, 0.15] : [0.33, 0.145, 0.095];
    col.set([...c.map((p) => clamp((p * (1 - joint) + 0.09 * joint) * q)), clamp((1 - joint) * 255)], i * 4);
  }
  return [dataTex(col, S, S), reliefTex(H, S, S, 3)];
});
export const paverMaterial = () => cached('pavers', () => weathered('pavers', ...paverMaps(), {
  f: -4, vertexColors: false, tone: 0, color: `
    c *= 0.8 + big.g * 0.45;
    c = mix(c, vec3(0.05, 0.066, 0.018), smoothstep(0.3, 0.65, big.r * 0.5 + mid.b * 0.5) * smoothstep(0.1, 0.7, deep) * 0.9);`,
}));
