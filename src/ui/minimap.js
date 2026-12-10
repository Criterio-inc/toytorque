// ---------------------------------------------------------------------------
// Minikarta: banan sedd uppifrån på en bit papper, med en prick per bil, och
// under den banans höjdprofil med en markör där spelaren är. Banan ritas en
// gång per nivå till en egen canvas; bara prickarna ritas om, och högst 30
// gånger i sekunden.
// ---------------------------------------------------------------------------

// Passa in punkter (x, z) i en kvadrat med sidan size och marginalen pad.
// Ren funktion så att den går att testa utan webbläsare. z går nedåt på
// kartan, alltså samma håll som kameran tittar när bilen kör mot -z.
export function fitMap(points, size, pad) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of points) {
    if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x;
    if (p.z < z0) z0 = p.z; if (p.z > z1) z1 = p.z;
  }
  const span = Math.max(x1 - x0, z1 - z0, 1e-6);
  const scale = (size - 2 * pad) / span;
  // Centrera den kortare sidan
  const ox = pad + ((size - 2 * pad) - (x1 - x0) * scale) / 2;
  const oz = pad + ((size - 2 * pad) - (z1 - z0) * scale) / 2;
  return {
    scale,
    map: (x, z) => [ox + (x - x0) * scale, oz + (z - z0) * scale],
  };
}

const SIZE = 256; // canvasens bildpunkter; skalas med CSS
const PW = 256, PH = 44; // höjdprofilens bildpunkter
// Papperskartans färger: vägen ljusare ju högre upp den ligger
const KANT = 'rgba(90,60,30,.6)', STRECK = '#7b5a35', LAG = [168, 146, 104], HOG = [226, 210, 172];
const tone = (u) => `rgb(${LAG.map((c, i) => Math.round(c + (HOG[i] - c) * u)).join(',')})`;

// Banan som SVG (karta och höjdprofil) till banvalets kort. Ren text ur bandatan.
export function trackSvg(track, size = 120) {
  const { map, scale } = fitMap(track.pts, size, 10);
  const d = track.pts.map((p, i) => { const [x, y] = map(p.x, p.z); return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; }).join('') + 'Z';
  const w = Math.max(5, track.roadHalf * 2 * scale);
  const [sx, sy] = map(track.pts[0].x, track.pts[0].z);
  return `<svg viewBox="0 0 ${size} ${size}" role="img" aria-label="Banans karta"><path d="${d}" fill="none" stroke="#c9b48a" stroke-width="${w.toFixed(1)}" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${STRECK}" stroke-width="1.6" stroke-dasharray="1.5 4" stroke-linecap="round"/><circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="4" fill="#e2402f" stroke="#fff6e3" stroke-width="1.5"/></svg>`;
}
export function heightRange(track) {
  let y0 = Infinity, y1 = -Infinity;
  for (const p of track.pts) { y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
  return [y0, y1];
}
export function profileSvg(track, w = 200, h = 34) {
  const [y0, y1] = heightRange(track);
  if (y1 - y0 <= 0.5) return '';
  const N = track.pts.length, step = Math.max(1, Math.floor(N / 100));
  let d = `M0 ${h}`;
  for (let i = 0; i <= N; i += step) { const p = track.pts[i % N]; d += `L${((i / N) * w).toFixed(1)} ${(h - 3 - ((p.y - y0) / (y1 - y0)) * (h - 8)).toFixed(1)}`; }
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="Banans höjdprofil"><path d="${d}L${w} ${h}Z" fill="#c9b48a" stroke="${STRECK}" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
}

export class Minimap {
  constructor(el) {
    this.el = el;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvas.height = SIZE;
    this.ctx = this.canvas.getContext('2d');
    (el.querySelector('.papper') || el).appendChild(this.canvas);
    // Höjdprofilen: en remsa under kartan (finns inte i alla vyer)
    const strip = el.querySelector('.profil');
    if (strip) {
      this.prof = document.createElement('canvas');
      this.prof.width = PW; this.prof.height = PH;
      strip.appendChild(this.prof);
      this.profBg = document.createElement('canvas');
      this.profBg.width = PW; this.profBg.height = PH;
    }
    this.bg = document.createElement('canvas');
    this.bg.width = this.bg.height = SIZE;
    this.t = 0;
    this.on = true;
  }

  // Ny bana: rita vägen (och genvägarna) en gång
  setTrack(track) {
    const pts = track.pts;
    const short = (track.shortcuts || []).map((s) => s.path?.pts || []).filter((p) => p.length > 1);
    this.fit = fitMap([...pts, ...short.flat()], SIZE, 18);
    const { map, scale } = this.fit;
    const g = this.bg.getContext('2d');
    g.clearRect(0, 0, SIZE, SIZE);
    g.lineJoin = g.lineCap = 'round';
    const path = (list, closed) => {
      g.beginPath();
      list.forEach((p, i) => { const [x, y] = map(p.x, p.z); i ? g.lineTo(x, y) : g.moveTo(x, y); });
      if (closed) g.closePath();
    };
    const w = Math.max(5, track.roadHalf * 2 * scale);
    // Brun kant under, sandfärgad väg över, som en ritad karta
    for (const s of short) { path(s, false); g.strokeStyle = KANT; g.lineWidth = w * 0.7 + 3; g.stroke(); }
    path(pts, true); g.strokeStyle = KANT; g.lineWidth = w + 4; g.stroke();
    for (const s of short) { path(s, false); g.strokeStyle = tone(0.75); g.setLineDash([w * 0.6, w * 0.5]); g.lineWidth = w * 0.7; g.stroke(); g.setLineDash([]); }
    path(pts, true); g.strokeStyle = tone(0.45); g.lineWidth = w; g.stroke();
    // Höjder: vägen ritas om i bitar från lägst till högst, så att en bro hamnar
    // ovanpå vägen under, och lägre partier blir mörkare
    let y0 = Infinity, y1 = -Infinity;
    for (const p of pts) { y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    if (y1 - y0 > 0.5) {
      const L = 6, bits = [];
      for (let i = 0; i < pts.length; i += L) bits.push(Array.from({ length: L + 2 }, (_, k) => pts[(i + k) % pts.length]));
      const yOf = (b) => b.reduce((s, p) => s + p.y, 0) / b.length;
      bits.sort((a, b) => yOf(a) - yOf(b));
      for (const b of bits) {
        const u = (yOf(b) - y0) / (y1 - y0);
        path(b, false); g.strokeStyle = KANT; g.lineWidth = w + 4; g.lineCap = 'butt'; g.stroke();
        path(b, false); g.strokeStyle = tone(u); g.lineWidth = w; g.stroke();
      }
      g.lineCap = 'round';
    }
    // Streckad mittlinje
    path(pts, true); g.strokeStyle = STRECK; g.lineWidth = 2; g.setLineDash([3, 8]); g.stroke(); g.setLineDash([]);
    // Höjdprofilen: banans höjd längs varvet, från start till start
    this.el.classList.toggle('flat', !(y1 - y0 > 0.5));
    if (this.profBg) {
      const pg = this.profBg.getContext('2d');
      pg.clearRect(0, 0, PW, PH);
      if (y1 - y0 > 0.5) {
        const N = pts.length, yAt = (i) => PH - 5 - ((pts[i % N].y - y0) / (y1 - y0)) * (PH - 14);
        pg.beginPath(); pg.moveTo(0, PH);
        for (let i = 0; i <= N; i += 2) pg.lineTo((i / N) * PW, yAt(i));
        pg.lineTo(PW, PH); pg.closePath();
        pg.fillStyle = '#c9b48a'; pg.fill();
        pg.strokeStyle = STRECK; pg.lineWidth = 2.5; pg.lineJoin = 'round'; pg.stroke();
        this.profY = (f) => yAt(Math.round(f * N));
      } else this.profY = null;
    }
    // Mållinjen: ett rutigt streck tvärs vägen vid första checkpointen
    const cp = track.checkpoints?.[0];
    if (cp?.normal) {
      const [ax, ay] = map(cp.x + cp.normal.x * track.roadHalf * 1.3, cp.z + cp.normal.z * track.roadHalf * 1.3);
      const [bx, by] = map(cp.x - cp.normal.x * track.roadHalf * 1.3, cp.z - cp.normal.z * track.roadHalf * 1.3);
      g.lineWidth = Math.max(3, w * 0.45);
      g.strokeStyle = '#3a2614'; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
      g.strokeStyle = '#fff6e3'; g.setLineDash([g.lineWidth, g.lineWidth]); g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); g.setLineDash([]);
    }
    this.t = 1; // rita direkt
  }

  // cars: [{ x, z, color, me, p2, frac }]. Spelarna ritas sist så att de ligger överst.
  // frac är hur långt in på varvet spelaren är (0 till 1), för markören i höjdprofilen.
  update(dt, cars) {
    if (!this.fit || !this.on) return;
    this.t += dt;
    if (this.t < 1 / 30) return;
    this.t = 0;
    const g = this.ctx, { map } = this.fit;
    g.clearRect(0, 0, SIZE, SIZE);
    g.drawImage(this.bg, 0, 0);
    const order = [...cars].sort((a, b) => (a.me || a.p2 ? 1 : 0) - (b.me || b.p2 ? 1 : 0));
    for (const c of order) {
      const [x, y] = map(c.x, c.z);
      const r = c.me || c.p2 ? 9 : 6.5;
      g.beginPath(); g.arc(x, y, r + 2.5, 0, Math.PI * 2); g.fillStyle = c.me || c.p2 ? '#3a2614' : '#fff6e3'; g.fill();
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = c.me ? '#e2402f' : c.p2 ? '#2f7fd8' : c.color; g.fill();
      if (c.me || c.p2) { g.lineWidth = 2.5; g.strokeStyle = '#fff6e3'; g.stroke(); }
    }
    if (this.prof && this.profY) {
      const pg = this.prof.getContext('2d');
      pg.clearRect(0, 0, PW, PH);
      pg.drawImage(this.profBg, 0, 0);
      for (const c of order) {
        if (c.frac == null) continue;
        const x = c.frac * PW, y = this.profY(c.frac);
        pg.beginPath(); pg.arc(x, y, 7, 0, Math.PI * 2); pg.fillStyle = c.me ? '#e2402f' : '#2f7fd8'; pg.fill();
        pg.lineWidth = 2.5; pg.strokeStyle = '#fff6e3'; pg.stroke();
      }
    }
  }

  setVisible(v) { this.on = v; this.el.classList.toggle('on', v); }

  // M: av/på, sparas till nästa gång
  toggle() {
    this.setVisible(!this.on);
    try { localStorage.setItem('revolt.minimap', this.on ? '1' : '0'); } catch { /* privat läge */ }
    return this.on;
  }
}

// Minikartan är på om spelaren inte stängt av den (M)
export function loadMapOn() {
  try { return localStorage.getItem('revolt.minimap') !== '0'; } catch { return true; }
}
export const carColor = (c) => (c._mapColor ||= '#' + (c.vehicle.def.colors?.body ?? 0xcccccc).toString(16).padStart(6, '0'));
