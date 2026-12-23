import { rng, canvas, toTex, artCache } from './artKit.js';

const cached = artCache();

// ---------------------------------------------------------------------------
// Dekalatlas: utsikt, bokryggar, flingpaket, teckningar, tavlor, klockor m.m.
// ---------------------------------------------------------------------------
const AS = 2048;
const CELLS = {
  view: [0, 0, 1024, 512],
  bookstack: [1024, 0, 1024, 512],
  cereal: [0, 512, 256, 384],
  drawing: [256, 512, 256, 256],
  clock: [512, 512, 256, 96],
  art1: [768, 512, 256, 320],
  art2: [1024, 512, 256, 320],
  art3: [1280, 512, 256, 320],
  wallclock: [1536, 512, 256, 256],
  calendar: [1792, 512, 256, 320],
  board: [0, 1024, 512, 512],
  bag: [512, 1024, 256, 320],
  tv: [768, 1024, 512, 288],
  cooktop: [1280, 1024, 512, 320],
  spines: [0, 1536, 1024, 256],
  oven: [1024, 1536, 512, 320],
  magazine: [1536, 1536, 256, 320],
};
export function cellUV(key) {
  const [x, y, w, h] = CELLS[key];
  return [x / AS, 1 - (y + h) / AS, (x + w) / AS, 1 - y / AS];
}

export function atlas() {
  return cached('atlas', () => {
    const [c, ctx] = canvas(AS);
    ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, AS, AS);
    const r = rng(71);
    const at = (key, draw) => {
      const [x, y, w, h] = CELLS[key];
      ctx.save(); ctx.translate(x, y); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
      draw(w, h); ctx.restore();
    };
    // Utsikt: sommarhimmel, träd och häck i en trädgård
    at('view', (w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#7fb6ea'); g.addColorStop(0.55, '#cfe6f6'); g.addColorStop(0.56, '#9cc489'); g.addColorStop(1, '#5f9a4c');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 9; i++) {
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        const x = r() * w, y = 30 + r() * 120;
        for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(x + k * 26, y + (k % 2) * 8, 34, 16, 0, 0, Math.PI * 2); ctx.fill(); }
      }
      for (let i = 0; i < 14; i++) {
        const x = r() * w, y = h * 0.56, s = 50 + r() * 80;
        ctx.fillStyle = '#6b4a2e'; ctx.fillRect(x - 5, y - s * 0.6, 10, s * 0.6);
        ctx.fillStyle = ['#3f7a35', '#4f8c3c', '#356b2d'][i % 3];
        ctx.beginPath(); ctx.ellipse(x, y - s * 0.8, s * 0.55, s * 0.5, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#3e6f34'; ctx.fillRect(0, h * 0.62, w, 26);
      ctx.fillStyle = '#cf6a75';
      for (let i = 0; i < 60; i++) { ctx.beginPath(); ctx.arc(r() * w, h * 0.72 + r() * h * 0.25, 3 + r() * 4, 0, Math.PI * 2); ctx.fill(); }
    });
    // Bokstapel från sidan: liggande böcker i olika färger med sidkanter
    at('bookstack', (w, h) => {
      ctx.fillStyle = '#f2ead8'; ctx.fillRect(0, 0, w, h);
      const cols = ['#b23a2e', '#2f5d8a', '#e0b23c', '#3e7d4f', '#7a3f6e', '#d9683a', '#1f2f45', '#8a8f2e', '#c94f6d', '#5a7fa8'];
      let y = 0, k = 0;
      while (y < h) {
        const bh = 18 + r() * 22;
        const col = cols[k++ % cols.length];
        ctx.fillStyle = col; ctx.fillRect(0, y, w, bh);
        ctx.fillStyle = '#f4ecd9'; ctx.fillRect(0, y + 4, w, bh - 8);
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        for (let s = y + 6; s < y + bh - 6; s += 3) ctx.fillRect(0, s, w, 1);
        ctx.fillStyle = col; ctx.fillRect(0, y, w, 4); ctx.fillRect(0, y + bh - 4, w, 4);
        y += bh;
      }
    });
    // Flingpaket
    at('cereal', (w, h) => {
      ctx.fillStyle = '#f2b51d'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#d2421f'; ctx.fillRect(0, 0, w, 90);
      ctx.fillStyle = '#fff'; ctx.font = '900 46px Arial Black, Arial'; ctx.textAlign = 'center';
      ctx.fillText('KNAPRA', w / 2, 62);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(w / 2, 230, 92, 70, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d9a14a';
      for (let i = 0; i < 26; i++) { ctx.beginPath(); ctx.arc(w / 2 + (r() - 0.5) * 140, 230 + (r() - 0.5) * 90, 8 + r() * 5, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#2b5fa8'; ctx.font = 'bold 26px Arial'; ctx.fillText('HAVRE & HONUNG', w / 2, 350);
    });
    // Barnteckning med kylskåpsmagneter
    at('drawing', (w, h) => {
      ctx.fillStyle = '#fbfaf5'; ctx.fillRect(0, 0, w, h);
      ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.strokeStyle = '#2b8be0'; ctx.beginPath(); ctx.moveTo(10, 210); ctx.lineTo(246, 210); ctx.stroke();
      ctx.strokeStyle = '#e04a2b'; ctx.strokeRect(70, 120, 110, 80);
      ctx.beginPath(); ctx.moveTo(60, 125); ctx.lineTo(125, 70); ctx.lineTo(190, 125); ctx.stroke();
      ctx.fillStyle = '#ffcf21'; ctx.beginPath(); ctx.arc(215, 45, 26, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#27a043'; ctx.beginPath(); ctx.moveTo(30, 210); ctx.lineTo(30, 160); ctx.stroke();
      ctx.fillStyle = '#27a043'; ctx.beginPath(); ctx.arc(30, 150, 18, 0, Math.PI * 2); ctx.fill();
      for (const [x, y, col] of [[20, 14, '#e8392f'], [236, 14, '#2f7be8'], [128, 240, '#f2c21b']]) {
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill();
      }
    });
    // Ugnens klocka
    at('clock', (w, h) => {
      ctx.fillStyle = '#050505'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#3cf0ff'; ctx.font = 'bold 66px Courier New, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('10:24', w / 2, h / 2 + 2);
    });
    // Tavlor
    at('art1', (w, h) => {
      ctx.fillStyle = '#f3ede2'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#d9643e'; ctx.beginPath(); ctx.arc(w * 0.4, h * 0.42, 70, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2d4a6b'; ctx.fillRect(w * 0.45, h * 0.5, 90, 110);
      ctx.fillStyle = '#e8b64a'; ctx.fillRect(40, h * 0.75, 120, 22);
    });
    at('art2', (w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#f4d6b0'); g.addColorStop(1, '#8fb4c9');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#4f6f8a';
      ctx.beginPath(); ctx.moveTo(0, h * 0.7); ctx.lineTo(w * 0.3, h * 0.45); ctx.lineTo(w * 0.55, h * 0.62); ctx.lineTo(w * 0.8, h * 0.4); ctx.lineTo(w, h * 0.6); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill();
      ctx.fillStyle = '#fbe9c8'; ctx.beginPath(); ctx.arc(w * 0.7, h * 0.22, 26, 0, Math.PI * 2); ctx.fill();
    });
    at('art3', (w, h) => {
      ctx.fillStyle = '#efe9dd'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#3d6b47'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(w / 2, h - 30); ctx.quadraticCurveTo(w / 2 - 20, h / 2, w / 2 + 10, 40); ctx.stroke();
      ctx.fillStyle = '#5f9a5c';
      for (let i = 0; i < 9; i++) {
        const y = 60 + i * 26, s = i % 2 ? 1 : -1;
        ctx.beginPath(); ctx.ellipse(w / 2 + s * 30, y, 30, 12, s * 0.5, 0, Math.PI * 2); ctx.fill();
      }
    });
    // Väggklocka
    at('wallclock', (w, h) => {
      ctx.fillStyle = '#fafafa'; ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2 - 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#222'; ctx.lineWidth = 8; ctx.stroke();
      ctx.fillStyle = '#222';
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; ctx.fillRect(w / 2 + Math.cos(a) * 100 - 4, h / 2 + Math.sin(a) * 100 - 4, 8, 8); }
      ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(w / 2, h / 2); ctx.lineTo(w / 2 + 50, h / 2 - 20); ctx.stroke();
      ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(w / 2, h / 2); ctx.lineTo(w / 2 - 10, h / 2 - 85); ctx.stroke();
    });
    // Almanacka
    at('calendar', (w, h) => {
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#7fae8c'; ctx.fillRect(0, 0, w, 120);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 34px Arial'; ctx.textAlign = 'center'; ctx.fillText('OKTOBER', w / 2, 75);
      ctx.fillStyle = '#555';
      for (let i = 0; i < 31; i++) { ctx.fillRect(16 + (i % 7) * 33, 140 + Math.floor(i / 7) * 34, 24, 24); }
      ctx.strokeStyle = '#e03a3a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(16 + 4 * 33 + 12, 140 + 1 * 34 + 12, 18, 0, Math.PI * 2); ctx.stroke();
    });
    // Skärbräda (ändträ-ljus ek med saftränna)
    at('board', (w, h) => {
      ctx.fillStyle = '#dcb47c'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 16; i++) {
        ctx.fillStyle = i % 2 ? 'rgba(180,130,70,0.35)' : 'rgba(240,210,160,0.3)';
        ctx.fillRect(0, i * (h / 16), w, h / 16);
      }
      for (let i = 0; i < 120; i++) {
        ctx.strokeStyle = `rgba(130,85,40,${0.05 + r() * 0.1})`; ctx.lineWidth = 1;
        const y = r() * h; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y + (r() - 0.5) * 6); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(110,70,30,0.6)'; ctx.lineWidth = 7;
      ctx.strokeRect(22, 22, w - 44, h - 44);
      ctx.fillStyle = 'rgba(200,60,40,0.18)';
      ctx.beginPath(); ctx.ellipse(w * 0.6, h * 0.4, 50, 26, 0.4, 0, Math.PI * 2); ctx.fill();
    });
    // Papperskasse
    at('bag', (w, h) => {
      ctx.fillStyle = '#c49a64'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 400; i++) { ctx.fillStyle = `rgba(90,60,30,${r() * 0.12})`; ctx.fillRect(r() * w, r() * h, 2, 2); }
      ctx.fillStyle = '#2f6b3f'; ctx.beginPath(); ctx.arc(w / 2, h * 0.5, 54, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f3ead4'; ctx.font = 'bold 30px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('TORGET', w / 2, h * 0.5);
    });
    // Tv (avstängd, med reflex)
    at('tv', (w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#20242a'); g.addColorStop(0.45, '#0c0e11'); g.addColorStop(0.5, '#262b32'); g.addColorStop(1, '#08090b');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    });
    // Häll: svart glas med fyra plattor
    at('cooktop', (w, h) => {
      ctx.fillStyle = '#0d0d0f'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#4b4b52'; ctx.lineWidth = 4;
      for (const [x, y, rr] of [[0.27, 0.3, 70], [0.73, 0.3, 54], [0.27, 0.72, 54], [0.73, 0.72, 70]]) {
        ctx.beginPath(); ctx.arc(x * w, y * h, rr, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(x * w, y * h, rr - 12, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = '#ff5a2a'; ctx.fillRect(w * 0.45, h * 0.9, 50, 6);
    });
    // Bokryggar i bokhyllan (stående böcker)
    at('spines', (w, h) => {
      ctx.fillStyle = '#3b2b1f'; ctx.fillRect(0, 0, w, h);
      const cols = ['#7d3227', '#2c4a68', '#ae8a3a', '#3b5f45', '#583a52', '#9c5636', '#1f2b3a', '#d8cdb6', '#86475a', '#5d7388', '#6b6b34'];
      let x = 0;
      while (x < w) {
        const bw = 14 + r() * 26, bh = h * (0.7 + r() * 0.3);
        ctx.fillStyle = cols[Math.floor(r() * cols.length)];
        ctx.fillRect(x, h - bh, bw - 2, bh);
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(x + 3, h - bh + 20, bw - 8, 4);
        ctx.fillRect(x + 3, h - 30, bw - 8, 3);
        x += bw;
      }
    });
    // Ugnslucka: svart glas med ljus kant
    at('oven', (w, h) => {
      ctx.fillStyle = '#121316'; ctx.fillRect(0, 0, w, h);
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, 'rgba(255,255,255,0.12)'); g.addColorStop(0.4, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0.05)');
      ctx.fillStyle = g; ctx.fillRect(30, 60, w - 60, h - 90);
      ctx.strokeStyle = '#3a3c42'; ctx.lineWidth = 6; ctx.strokeRect(30, 60, w - 60, h - 90);
    });
    // Tidning
    at('magazine', (w, h) => {
      ctx.fillStyle = '#e9e3d6'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#c23b3b'; ctx.fillRect(0, 0, w, 60);
      ctx.fillStyle = '#fff'; ctx.font = '900 40px Arial Black, Arial'; ctx.textAlign = 'center'; ctx.fillText('LANTLIV', w / 2, 45);
      ctx.fillStyle = '#7da35c'; ctx.fillRect(20, 80, w - 40, 160);
      ctx.fillStyle = '#333'; for (let i = 0; i < 5; i++) ctx.fillRect(20, 255 + i * 12, w - 40 - (i % 2) * 60, 6);
    });
    return toTex(c, { repeat: false });
  });
}
