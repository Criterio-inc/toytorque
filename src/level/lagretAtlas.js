import * as THREE from 'three';
import { rng, canvas, toTex, artCache } from './artKit.js';

const cached = artCache();

// ---------------------------------------------------------------------------
// Lagrets tryck och skyltar i en bild: fraktetiketter, symboler på kartonger,
// tejp, platsmärken på ställen, gångnummer, portnummer och varningsskyltar.
// Bakgrunden är genomskinlig, så att trycket ligger direkt på kartongen.
// ---------------------------------------------------------------------------
const AS = 2048;
const CELLS = {
  up: [0, 0, 256, 256], glass: [256, 0, 256, 256], umbrella: [512, 0, 256, 256], recycle: [768, 0, 256, 256],
  fragile: [1024, 0, 512, 192], toys: [1536, 0, 512, 192], car: [1024, 192, 512, 256], kit: [1536, 192, 512, 256],
  label0: [0, 256, 320, 224], label1: [320, 256, 320, 224], label2: [640, 256, 320, 224],
  tape: [0, 480, 512, 64], white: [528, 496, 32, 32], hazard: [576, 480, 448, 64],
  g11: [0, 560, 512, 320], g12: [512, 560, 512, 320], g13: [1024, 560, 512, 320], g14: [1536, 560, 512, 320],
  p1: [0, 896, 256, 256], p2: [256, 896, 256, 256], p3: [512, 896, 256, 256], p4: [768, 896, 256, 256], p5: [1024, 896, 256, 256],
  exit: [1280, 896, 512, 256], fire: [1792, 896, 256, 256],
  truck: [0, 1168, 256, 256], speed: [256, 1168, 256, 256], load: [512, 1168, 384, 256], board: [896, 1168, 512, 256], hall: [1408, 1168, 640, 256],
  ...Object.fromEntries(Array.from({ length: 12 }, (_, k) => ['loc' + k, [(k % 6) * 256, 1440 + Math.floor(k / 6) * 96, 256, 88]])),
  plate: [1536, 1440, 512, 192],
};
export function cellUV(key) {
  const [x, y, w, h] = CELLS[key], e = 1.5;
  return [(x + e) / AS, 1 - (y + h - e) / AS, (x + w - e) / AS, 1 - (y + e) / AS];
}
// Ruta med ett tryck, framsidan mot +z. w är bredden i meter, höjden följer bilden om den inte anges.
export function printPlane(key, w, h = (w * CELLS[key][3]) / CELLS[key][2]) {
  const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv, [u0, v0, u1, v1] = cellUV(key);
  for (let i = 0; i < 4; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
  return g;
}

const INK = '#2b1d12', F = 'Arial, Helvetica, sans-serif';
const bars = (x, r, x0, y, w, h) => { x.fillStyle = '#111'; for (let p = x0; p < x0 + w;) { const b = 1.5 + Math.floor(r() * 4) * 1.5; if (r() < 0.55) x.fillRect(p, y, b, h); p += b; } };
const text = (x, s, px, py, size, { col = '#111', al = 'left', w = 700 } = {}) => { x.fillStyle = col; x.font = `${w} ${size}px ${F}`; x.textAlign = al; x.textBaseline = 'middle'; x.fillText(s, px, py); };
const plate = (x, w, h, col, edge = null, rad = 14) => { x.fillStyle = col; x.beginPath(); x.roundRect(4, 4, w - 8, h - 8, rad); x.fill(); if (edge) { x.strokeStyle = edge; x.lineWidth = 8; x.beginPath(); x.roundRect(14, 14, w - 28, h - 28, rad); x.stroke(); } };

export function atlas() {
  return cached('atlas', () => {
    const [c, ctx] = canvas(AS), r = rng(77);
    const at = (key, draw) => { const [x, y, w, h] = CELLS[key]; ctx.save(); ctx.translate(x, y); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip(); draw(ctx, w, h); ctx.restore(); };
    const line = (x, pts, lw = 14) => { x.strokeStyle = INK; x.lineWidth = lw; x.lineJoin = x.lineCap = 'round'; x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); };
    at('up', (x) => { x.fillStyle = INK; for (const o of [78, 178]) { x.beginPath(); x.moveTo(o, 34); x.lineTo(o + 40, 96); x.lineTo(o - 40, 96); x.fill(); x.fillRect(o - 12, 94, 24, 98); } x.fillRect(26, 208, 204, 14); });
    at('glass', (x) => { x.fillStyle = INK; x.beginPath(); x.moveTo(66, 30); x.lineTo(190, 30); x.bezierCurveTo(190, 120, 160, 142, 137, 146); x.lineTo(137, 204); x.lineTo(176, 222); x.lineTo(80, 222); x.lineTo(119, 204); x.lineTo(119, 146); x.bezierCurveTo(96, 142, 66, 120, 66, 30); x.fill(); x.globalCompositeOperation = 'destination-out'; x.lineWidth = 8; x.beginPath(); x.moveTo(136, 28); x.lineTo(116, 62); x.lineTo(140, 80); x.lineTo(122, 112); x.stroke(); });
    at('umbrella', (x) => { x.fillStyle = INK; x.beginPath(); x.arc(128, 124, 96, Math.PI, 0); for (let k = 0; k < 4; k++) x.arc(200 - k * 48, 124, 24, 0, Math.PI, true); x.fill(); line(x, [[128, 120], [128, 206], [116, 220], [98, 214]], 11); for (const a of [40, 90, 170, 216]) line(x, [[a, 14], [a - 8, 30]], 6); });
    at('recycle', (x) => { x.strokeStyle = INK; x.lineWidth = 26; for (let k = 0; k < 3; k++) { x.save(); x.translate(128, 138); x.rotate(k * 2.0944); x.beginPath(); x.moveTo(-58, 34); x.lineTo(-22, -34); x.stroke(); x.fillStyle = INK; x.beginPath(); x.moveTo(0, -78); x.lineTo(12, -18); x.lineTo(-44, -46); x.fill(); x.restore(); } });
    at('fragile', (x, w, h) => { x.strokeStyle = x.fillStyle = 'rgba(176,34,24,0.9)'; x.lineWidth = 12; x.strokeRect(14, 14, w - 28, h - 28); text(x, 'ÖMTÅLIGT', w / 2, h / 2 + 4, 82, { col: 'rgba(176,34,24,0.9)', al: 'center', w: 900 }); });
    at('toys', (x, w) => { text(x, 'LEKSAKER', 10, 64, 88, { col: INK, w: 900 }); text(x, 'ART 4071-22    ANTAL 24', 12, 140, 34, { col: INK }); x.fillStyle = INK; x.fillRect(10, 166, w - 40, 6); });
    // Radiostyrd bil i siluett
    at('car', (x) => {
      x.fillStyle = INK; x.beginPath(); x.moveTo(60, 160); x.lineTo(74, 118); x.lineTo(176, 104); x.lineTo(226, 62); x.lineTo(330, 62); x.lineTo(372, 106); x.lineTo(448, 124); x.lineTo(456, 164); x.closePath(); x.fill();
      for (const o of [140, 378]) { x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(o, 168, 58, 0, 7); x.fill(); x.globalCompositeOperation = 'source-over'; x.beginPath(); x.arc(o, 170, 48, 0, 7); x.arc(o, 170, 20, 0, 7, true); x.fill(); }
      line(x, [[96, 116], [74, 14]], 5); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.moveTo(234, 74); x.lineTo(276, 74); x.lineTo(276, 104); x.lineTo(202, 104); x.fill(); x.fillRect(288, 74, 38, 30);
    });
    at('kit', (x, w) => { text(x, 'BYGGSATS 1:10', 8, 50, 58, { col: INK, w: 900 }); text(x, 'RADIOSTYRD BIL', 8, 112, 44, { col: INK }); text(x, 'FRÅN 8 ÅR   BATTERI INGÅR EJ', 8, 160, 28, { col: INK }); bars(x, r, 8, 188, 200, 56); text(x, '2 000041 220718', 226, 226, 26, { col: INK }); x.fillStyle = INK; x.fillRect(8, 78, w - 30, 4); });
    for (let k = 0; k < 3; k++) at('label' + k, (x, w, h) => {
      x.fillStyle = ['#efeee8', '#f4f1e6', '#e9ebea'][k]; x.fillRect(2, 2, w - 4, h - 4); x.strokeStyle = '#333'; x.lineWidth = 2; x.strokeRect(10, 10, w - 20, h - 20);
      x.fillStyle = '#333'; x.fillRect(10, 62, w - 20, 2); x.fillRect(196, 10, 2, 52);
      text(x, ['LAGER 3', 'HALL 3', 'RETUR'][k], 20, 38, 30, { w: 900 }); text(x, ['12 KG', '7 KG', '18 KG'][k], 208, 38, 26);
      text(x, ['ART 4071-22', 'ART 2218-05', 'ART 9130-41'][k], 20, 84, 22); text(x, ['ANTAL 24', 'ANTAL 6', 'ANTAL 48'][k], 200, 84, 20); bars(x, r, 22, 104, w - 48, 74); text(x, '(00) 0 0000041 0' + (4427 + k * 811), w / 2, 194, 17, { al: 'center' });
    });
    at('tape', (x, w, h) => { x.fillStyle = 'rgba(196,158,98,0.86)'; x.fillRect(0, 2, w, h - 4); for (let k = 0; k < 60; k++) { x.fillStyle = `rgba(${r() < 0.5 ? '255,238,200' : '120,86,44'},${r() * 0.16})`; x.fillRect(r() * w, 2, 2 + r() * 24, h - 4); } x.fillStyle = 'rgba(90,60,30,0.35)'; x.fillRect(0, h / 2 - 1, w, 2); });
    at('white', (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(-4, -4, w + 8, h + 8); });
    at('hazard', (x, w, h) => { x.fillStyle = '#e8ae10'; x.fillRect(0, 0, w, h); x.fillStyle = '#17171a'; for (let k = -2; k < 9; k++) { x.beginPath(); x.moveTo(k * 64, h); x.lineTo(k * 64 + 32, h); x.lineTo(k * 64 + 32 + h, 0); x.lineTo(k * 64 + h, 0); x.fill(); } });
    for (const n of [11, 12, 13, 14]) at('g' + n, (x, w, h) => { plate(x, w, h, '#1f3f63', '#f3f2ec', 18); text(x, 'GÅNG', 44, 62, 44, { col: '#f3f2ec' }); text(x, String(n), w / 2, 190, 210, { col: '#f3f2ec', al: 'center', w: 900 }); });
    for (let n = 1; n <= 5; n++) at('p' + n, (x, w, h) => { plate(x, w, h, '#f0efe9', '#22262b', 10); text(x, String(n), w / 2, h / 2 + 8, 190, { al: 'center', w: 900 }); });
    // Utrymningsskylt: dörr, pil och springande figur
    at('exit', (x, w, h) => {
      plate(x, w, h, '#12894a', null, 10); x.fillStyle = '#f4fff8'; x.fillRect(330, 42, 118, 176); x.fillStyle = '#12894a'; x.beginPath(); x.arc(362, 72, 15, 0, 7); x.fill();
      x.strokeStyle = '#12894a'; x.lineWidth = 17; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(372, 100); x.lineTo(394, 142); x.lineTo(424, 158); x.moveTo(394, 142); x.lineTo(372, 172); x.lineTo(348, 196); x.moveTo(346, 122); x.lineTo(376, 104); x.lineTo(410, 116); x.stroke();
      x.fillStyle = '#f4fff8'; x.beginPath(); x.moveTo(286, 128); x.lineTo(196, 62); x.lineTo(196, 104); x.lineTo(62, 104); x.lineTo(62, 152); x.lineTo(196, 152); x.lineTo(196, 194); x.fill();
    });
    at('fire', (x, w, h) => { plate(x, w, h, '#c22318', null, 10); x.fillStyle = '#fff'; x.beginPath(); x.roundRect(98, 86, 62, 134, 18); x.fill(); x.fillRect(116, 60, 26, 30); x.fillRect(84, 52, 72, 12); x.strokeStyle = '#fff'; x.lineWidth = 9; x.beginPath(); x.moveTo(98, 72); x.quadraticCurveTo(58, 92, 66, 170); x.stroke(); });
    at('truck', (x) => { x.fillStyle = '#17171a'; x.beginPath(); x.moveTo(128, 14); x.lineTo(246, 226); x.lineTo(10, 226); x.fill(); x.fillStyle = '#f2b90f'; x.beginPath(); x.moveTo(128, 46); x.lineTo(218, 210); x.lineTo(38, 210); x.fill(); x.fillStyle = '#17171a'; x.fillRect(92, 144, 60, 34); x.fillRect(98, 108, 6, 40); x.fillRect(98, 106, 44, 6); x.fillRect(138, 108, 6, 40); x.fillRect(158, 100, 6, 84); x.fillRect(158, 180, 34, 6); for (const o of [104, 142]) { x.beginPath(); x.arc(o, 184, 12, 0, 7); x.fill(); } });
    at('speed', (x) => { x.fillStyle = '#c22318'; x.beginPath(); x.arc(128, 128, 120, 0, 7); x.fill(); x.fillStyle = '#f7f6f0'; x.beginPath(); x.arc(128, 128, 92, 0, 7); x.fill(); text(x, '10', 128, 136, 120, { al: 'center', w: 900 }); });
    at('load', (x, w, h) => { plate(x, w, h, '#f2c21a', '#17171a', 6); text(x, 'MAX LAST', w / 2, 56, 44, { al: 'center', w: 900 }); text(x, '3 × 800 kg / plan', w / 2, 116, 36, { al: 'center' }); text(x, 'Fack 2 700 mm', w / 2, 162, 30, { al: 'center' }); text(x, 'Besiktigat 2026', w / 2, 206, 26, { al: 'center' }); });
    // Anslagstavla
    at('board', (x, w, h) => { x.fillStyle = '#b98d58'; x.fillRect(0, 0, w, h); for (let k = 0; k < 11; k++) { const bw = 56 + r() * 40, bh = 66 + r() * 34, px = 16 + (k % 6) * 82, py = 14 + Math.floor(k / 6) * 118; x.fillStyle = ['#f4f2ea', '#f6eda8', '#dfeaf2', '#f4f2ea'][k % 4]; x.fillRect(px, py, bw, bh); x.fillStyle = 'rgba(40,40,50,0.6)'; for (let j = 0; j < 6; j++) x.fillRect(px + 7, py + 12 + j * 9, (bw - 14) * (0.5 + r() * 0.5), 3); } });
    at('hall', (x) => { text(x, 'HALL 3', 0, 100, 170, { col: '#1f3f63', w: 900 }); text(x, 'PLOCK OCH UTLASTNING', 6, 214, 48, { col: '#1f3f63' }); });
    for (let k = 0; k < 12; k++) at('loc' + k, (x, w, h) => { x.fillStyle = k % 3 === 2 ? '#f2c21a' : '#f2f1ea'; x.fillRect(1, 1, w - 2, h - 2); text(x, `${11 + (k % 4)}-${String(3 + k * 5).slice(0, 2).padStart(2, '0')}-${'ABCD'[(k * 3) % 4]}`, 10, 26, 34, { w: 900 }); bars(x, r, 12, 48, w - 26, 32); });
    at('plate', (x, w, h) => { plate(x, w, h, '#24272b', null, 8); text(x, 'T 25', 34, 96, 110, { col: '#f0efe9', w: 900 }); text(x, '2 500 kg', 300, 70, 44, { col: '#f0efe9' }); text(x, 'el', 300, 128, 44, { col: '#f0efe9' }); });
    return toTex(c, { repeat: false });
  });
}
