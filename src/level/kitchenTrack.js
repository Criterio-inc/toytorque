import * as THREE from 'three';
import { rng } from './artKit.js';
import { barrierSegments, edge3, bankY } from '../track/track.js';
import { pillars } from '../track/trackPhysics.js';
import { box, contact, rgb, place, rod, orient } from './kitchenParts.js';

// ---------------------------------------------------------------------------
// Banans upphöjda delar: skärbrädesplatån i nordvästra hörnet och hoppet över
// kokböckerna. På golvet finns ingen egen väg, där kör man på klinker och
// parkett. Fysiken är banans vanliga, här ritas bara det som syns.
// ---------------------------------------------------------------------------

const BOOKS = [0x8a3226, 0x28466a, 0xb98a2e, 0x35603e, 0x5d3556, 0xb9ac92, 0x2b2e33, 0xa85a34];

export function dressTrack(C, track) {
  if (!C.B) return;
  const { pts, normals, N, roadHalf, isGap, dist } = track, hw = roadHalf + 0.01, high = (i) => pts[i].y > 0.002;
  let g0 = -1;
  for (let i = 0; i < N; i++) if (!isGap[i] && isGap[(i + 1) % N]) g0 = i;
  let g1 = (g0 + 1) % N; while (isGap[g1]) g1 = (g1 + 1) % N;
  let r0 = g0; while (high((r0 - 1 + N) % N)) r0 = (r0 - 1 + N) % N;
  let e1 = g1; while (high((e1 + 1) % N)) e1 = (e1 + 1) % N;
  const inRun = (i, a, b) => ((i - a + N) % N) < ((b - a + N) % N);

  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    if (isGap[i] || isGap[j] || (!high(i) && !high(j))) continue;
    const a = pts[i], b = pts[j], na = normals[i], nb = normals[j], down = inRun(i, g1, e1), lift = 0.008, da = bankY(track, i, hw), db = bankY(track, j, hw);
    const L = (dist[j] || track.length), strips = 5, pos = [], uv = [];
    // Delad på bredden: i den doserade kurvan vrider sig ytan
    for (let q = 0; q < strips; q++) {
      const s0 = 1 - 2 * q / strips, s1 = 1 - 2 * (q + 1) / strips, P = (p, n, y, d, s) => [p.x + n.x * hw * s, y + lift + d * s, p.z + n.z * hw * s];
      pos.push(...P(a, na, a.y, da, s0), ...P(a, na, a.y, da, s1), ...P(b, nb, b.y, db, s1), ...P(a, na, a.y, da, s0), ...P(b, nb, b.y, db, s1), ...P(b, nb, b.y, db, s0));
      const u = (s) => s * hw / 1.2, v0 = dist[i] / 1.2, v1 = L / 1.2;
      uv.push(v0, u(s0), v0, u(s1), v1, u(s1), v0, u(s0), v1, u(s1), v1, u(s0));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    C.B.add(down ? 'tray' : 'ramp', orient(g, [0, 1, 0]), down ? rgb(0x7d8187) : rgb(0xb8966c));
    // Skivans kant ner till golvet (platån) eller till böckerna (hoppet)
    for (const s of [-1, 1]) {
      const o = (hw + 0.003) * s, A = [a.x + na.x * o, a.y + da * s + lift, a.z + na.z * o], Q = [b.x + nb.x * o, b.y + db * s + lift, b.z + nb.z * o], t = down ? 0.03 : 0.06;
      const y0 = Math.max(0, A[1] - t), y1 = Math.max(0, Q[1] - t), e = new THREE.BufferGeometry();
      e.setAttribute('position', new THREE.Float32BufferAttribute([A[0], y0, A[2], Q[0], y1, Q[2], ...Q, A[0], y0, A[2], ...Q, ...A], 3));
      e.setAttribute('uv', new THREE.Float32BufferAttribute([dist[i] / 1.2, 0, L / 1.2, 0, L / 1.2, 0.05, dist[i] / 1.2, 0, L / 1.2, 0.05, dist[i] / 1.2, 0.05], 2));
      C.B.add(down ? 'steel' : 'ramp', orient(e, [na.x * s, 0, na.z * s]), down ? rgb(0x8a8e94) : rgb(0xa5835a));
    }
  }

  // Kokböckerna som bär hoppet: riktiga böcker staplade upp till skivan
  const r = rng(41);
  const stack = (from, to) => {
    let at = from;
    while (inRun(at, from, to)) {
      const p = pts[at], n = normals[at], t = track.tangents[at], next = (at + 1) % N, rot = Math.atan2(-t.z, t.x), step = track.spacing;
      for (const s of [-1, 1]) for (let h = 0; h < 2; h++) {
        const top = p.y + (pts[next].y - p.y) * (h ? 0.5 : 0) - 0.055, along = (h + 0.5) * step / 2;
        for (let y = 0; y < top - 0.014;) {
          const T = Math.min(top - y, 0.026 + r() * 0.03), w = step / 2 - 0.006 - r() * 0.02, d = 0.2, off = hw - d / 2 - 0.012 - r() * 0.022, c = rgb(BOOKS[Math.floor(r() * BOOKS.length)]);
          const x = p.x + t.x * along + n.x * off * s, z = p.z + t.z * along + n.z * off * s, R = rot + (r() - 0.5) * 0.05, B = (g, col, key) => C.B.add(key, place(g, x, y + T / 2, z, R), col);
          if (r() < 0.62) B(box(w, T - 0.001, d, 0, 0, 0, 1, 0.004), c, 'lacquer'); // ryggen utåt
          else { // snittet utåt: pärmar och papper
            for (const e of [-1, 1]) B(box(w, 0.0035, d, 0, e * (T / 2 - 0.0025), 0, 1, 0.001), c, 'lacquer');
            B(box(w - 0.008, T - 0.008, d - 0.012, 0, 0, 0, 1, 0.001), rgb(0xd8ceb4), 'paper');
          }
          y += T;
        }
      }
      at = next;
    }
  };
  stack(r0, g0); stack(g1, e1);
  // Fronterna mot glappet: en rad liggande böcker under kanten
  for (const [i, dir] of [[g0, 1], [g1, -1]]) {
    const p = pts[i], t = track.tangents[i], n = normals[i], rot = Math.atan2(-n.z, n.x);
    for (let k = 0; k < 9; k++) for (let y = 0; y < p.y - 0.07;) {
      const T = Math.min(p.y - 0.055 - y, 0.028 + r() * 0.03), off = -hw + (k + 0.5) * hw * 2 / 9, d = 0.2;
      C.B.add('lacquer', place(box(hw * 2 / 9 - 0.01 - r() * 0.02, T - 0.001, d, 0, y + T / 2, 0, 1, 0.004), p.x + n.x * off - t.x * dir * (d / 2 + r() * 0.02), 0, p.z + n.z * off - t.z * dir * (d / 2 + r() * 0.02), rot), rgb(BOOKS[Math.floor(r() * BOOKS.length)]));
      y += T;
    }
  }
  // Bakplåtens uppvikta kant
  for (const s of [-1, 1]) for (let i = g1; i !== e1; i = (i + 1) % N) {
    const a = pts[i], b = pts[(i + 1) % N], n = normals[i];
    C.B.add('steel', rod(a.x + n.x * hw * s, a.y + 0.018, a.z + n.z * hw * s, b.x + n.x * hw * s, b.y + 0.018, b.z + n.z * hw * s, 0.012, 8), rgb(0x8a8e94));
  }

  // Listerna: hyvlad furu med rundad ovankant, i längder på knappt två meter
  const { height, thick } = track.barrier;
  let k = 0;
  for (const seg of barrierSegments(track)) for (const s of [1, -1]) {
    const o = s * (roadHalf + thick / 2), A = edge3(track, seg.i, o), Q = edge3(track, seg.j, o), L = Math.hypot(Q.x - A.x, Q.y - A.y, Q.z - A.z);
    const g = box(L + 0.004, height, thick, 0, height / 2, 0, 1, 0.012), m = new THREE.Matrix4(), X = new THREE.Vector3(Q.x - A.x, Q.y - A.y, Q.z - A.z).normalize(), Z = new THREE.Vector3(-X.z, 0, X.x).normalize(), Y = new THREE.Vector3().crossVectors(Z, X);
    m.makeBasis(X, Y, Z).setPosition((A.x + Q.x) / 2, (A.y + Q.y) / 2, (A.z + Q.z) / 2);
    C.B.add('wood', g.applyMatrix4(m), rgb(k++ % 4 < 2 ? 0xb9946a : 0xa98458));
  }
  // Golvet under platån och bredvid böckerna ligger i skugga
  for (let i = 0; i < N; i += 2) if (pts[i].y > 0.03) contact(C, 0.62 * track.spacing * 2 * 0.8, hw, pts[i].x, pts[i].z, Math.atan2(-track.tangents[i].z, track.tangents[i].x), { dark: 0.62, soft: 0.3 });
  // Benen under platån
  for (const p of pillars(track)) C.B.add('wood', box(0.12, p.h, 0.12, p.x, p.y0 + p.h / 2, p.z), rgb(0xa67c4c));
}
