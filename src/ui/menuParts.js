import { CARS, carStats } from '../vehicle/carDefs.js';
import { loadRecords } from '../race/records.js';
import { formatTime, ordinal } from './hud.js';
import { loadObject } from '../util/saved.js';

// ---------------------------------------------------------------------------
// Menyns gemensamma delar: texter, loggan, inställningarnas värden, korten och
// tabellerna, och de sparade inställningarna (revolt.settings). Själva
// skärmarna ligger i menu.js, menuResults.js och menuOptions.js.
// ---------------------------------------------------------------------------

export const CLASSES = ['Rookie', 'Amateur', 'Advanced', 'Semi-Pro', 'Pro'];
export const BLURB = {
  lagret: 'Leksakslagret. Breda gångar utan påkörningsskydd, där pallställen är kanterna. Ett hopp från en körbrygga, en tom kartong att köra igenom och en genväg genom ett tomt fack under truckens pall.',
  kitchen: 'Köket. Ett stort kök med matsal i riktig skala: längs bänkskåpen förbi spisen och kylen, hopp över kokböckerna, runt köksön med barstolarna och rakt in under matbordet mellan stolsbenen. Inga lister på golvet: möblerna är kanterna. Den som vågar tar luckan i köksdörren och en sväng över altanen.',
  spokstaden: 'Spökstaden. Öppen öken utan kantvallar: västerngatan, ner genom bäckens ravin, sandvallen och upp på den smala åsen med stup åt båda sidor, och sist gruvtunneln. Ladan är en genväg.',
  kryssaren: 'Kryssaren. Kappkörning på öppet däck mellan relingen och däckshuset, upp till soldäcket och genom promenaden.',
  tradgarden: 'Trädgården. Palmhuset på riktigt kuperad mark: uppför slänten till den höga terrassen, ner i hålvägen och under stenbron, och sedan över samma bro ett halvt varv senare. Två doserade kurvor och låga häckar i svängarna.',
  leksaksaffaren: 'Leksaksaffären. Nattöppet bland hyllorna utan kantvallar: regnbågsrampen, borgtunneln vid roboten och hoppet.',
  museet: 'Museet. Nattligt museum där montrarna och pelarna är kanterna: dinosaurien, Egyptensalen, hoppet över det svarta hålet och rulltrappan upp till galleriet.',
  skejtparken: 'Skejtparken. Öppen bana i parken utan kantvallar: bordshopp, S-kurvan över puckeln, stora hoppet och sedan uppför till platån med skålen. Därifrån bär det brant nedför.',
  kvarteret: 'Kvarteret. Villagatan i solsken utan höga kantstenar: gena över gräsremsan om du vågar, men akta brevlådorna, staketen och träden. Den branta backen uppför Oak Avenue, rondellen på kullen och nerför bakgården. Genvägen går genom garaget.',
  supermarket: 'Supermarketen. Hyllgångar utan kantvallar, där gondolerna, frysdiskarna och backstaplarna är kanterna. Kampanjhopp, lastkajen och det hala frysrummet.',
};
export const SETTINGS_KEY = 'revolt.settings';
// Utvecklarläget (lås upp allt) visas bara med ?dev=1 i adressen: i spelarens meny låg det tre tryck från startmenyn
export const DEV_MODE = new URLSearchParams(location.search).has('dev');

// Loggan som SVG: tjock svart kontur, vit innerkant, glansiga gradienter,
// fartstreck och rutig flagga (i stil med ToyTorque-omslaget)
export const LOGO_SVG = `<svg class="brand" viewBox="0 0 1200 330" overflow="visible" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="ToyTorque">
  <defs>
    <linearGradient id="gToy" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff7a0"/><stop offset=".35" stop-color="#ffd21a"/><stop offset=".7" stop-color="#ff8a12"/><stop offset="1" stop-color="#ff4a0e"/></linearGradient>
    <linearGradient id="gTorque" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6fbff"/><stop offset=".35" stop-color="#5fd2ff"/><stop offset=".75" stop-color="#1f86f0"/><stop offset="1" stop-color="#0e4fc4"/></linearGradient>
    <linearGradient id="gShine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <pattern id="chk" width="18" height="18" patternUnits="userSpaceOnUse"><rect width="18" height="18" fill="#fff"/><rect width="9" height="9" fill="#111"/><rect x="9" y="9" width="9" height="9" fill="#111"/></pattern>
  </defs>
  <g transform="translate(60 40) skewX(-14) rotate(-5 520 150)">
    <path d="M40 70 L620 22 L624 34 L44 84 Z" fill="#ff8a12" opacity=".85"/>
    <path d="M560 40 L1080 0 L1083 10 L563 52 Z" fill="#39b9ff" opacity=".85"/>
    <path d="M60 205 L760 150 L770 168 L70 222 Z" fill="#ff6a12" opacity=".9"/>
    <path d="M90 232 L700 186 L705 198 L95 244 Z" fill="#39b9ff" opacity=".85"/>
    <rect x="600" y="214" width="240" height="36" fill="url(#chk)" transform="skewX(-20)" opacity=".95"/>
    <g font-family="'Arial Black','Trebuchet MS',sans-serif" font-weight="900" font-style="italic" font-size="180" letter-spacing="-6" paint-order="stroke" stroke-linejoin="round">
      <text x="40" y="200" stroke="#0b0716" stroke-width="64" fill="#0b0716" transform="translate(10 12)">ToyTorque</text>
      <text x="40" y="200" stroke="#0b0716" stroke-width="60">ToyTorque</text>
      <text x="40" y="200" stroke="#ffffff" stroke-width="14">ToyTorque</text>
      <text x="40" y="200"><tspan fill="url(#gToy)">Toy</tspan><tspan fill="url(#gTorque)">Torque</tspan></text>
      <text x="40" y="200" fill="url(#gShine)">ToyTorque</text>
    </g>
  </g>
</svg>`;
// Auto börjar på Lätt och följer hur det går i enkla lopp (se autoDifficulty nedan)
export const DIFF = [['auto', 'Auto'], ['easy', 'Lätt'], ['normal', 'Normal'], ['hard', 'Svår']];
const LEVELS3 = ['easy', 'normal', 'hard'];
// Den svårighet som faktiskt körs
export const realDifficulty = (s) => (s.difficulty === 'auto' ? (LEVELS3.includes(s.autoLevel) ? s.autoLevel : 'easy') : s.difficulty);
export const difficultyLabel = (s) => (s.difficulty === 'auto' ? `Auto (${DIFF.find((d) => d[0] === realDifficulty(s))[1].toLowerCase()})` : DIFF.find((d) => d[0] === s.difficulty)[1]);
// Efter ett enkelt lopp i Auto: två lopp i rad i botten gör datorförarna ett snäpp lättare,
// två klara segrar i rad ett snäpp svårare. Ger +1, -1 eller 0 (ändrades svårigheten?).
export function autoDifficulty(s, { position, field, clearWin }) {
  if (s.difficulty !== 'auto' || field < 3) return 0;
  const i = LEVELS3.indexOf(realDifficulty(s));
  let streak = Number.isInteger(s.autoStreak) ? s.autoStreak : 0;
  if (position >= field - 1) streak = streak < 0 ? streak - 1 : -1;
  else if (position === 1 && clearWin) streak = streak > 0 ? streak + 1 : 1;
  else streak = 0;
  let step = 0;
  if (streak <= -2 && i > 0) step = -1;
  else if (streak >= 2 && i < 2) step = 1;
  if (step) { s.autoLevel = LEVELS3[i + step]; streak = 0; }
  s.autoStreak = Math.max(-2, Math.min(2, streak));
  return step;
}
// Grafik: Auto sänker sig själv när datorn inte hinner (core/game.js)
export const GFX = [['auto', 'Auto'], ['high', 'Tuff'], ['low', 'Enkel']];
// Tangent → menykommando (samma namn som handkontrollen ger i input/padNav.js)
export const KEY_NAV = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Enter: 'select', NumpadEnter: 'select', Space: 'select', Escape: 'back', Backspace: 'back',
};
// Körhjälp för spelarnas bilar: antisladd, antispinn och hjälp vid väggträffar
export const ASSIST = [['off', 'Av', 0], ['normal', 'Normal', 0.4], ['high', 'Mycket', 1]];
export const assistOf = (k) => (ASSIST.find((a) => a[0] === k) || ASSIST[1])[2];

// --- Kort och tabeller ------------------------------------------------------------
export function bar(label, v, cls = '') {
  const pct = Math.round(Math.max(0.06, Math.min(1, v)) * 100);
  return `<div class="stat"><span>${label}</span><div class="bar ${cls}"><i style="width:${pct}%"></i></div></div>`;
}

export function carCard(d, fresh = false) {
  const s = carStats(d);
  return `<div class="card${fresh ? ' fresh' : ''}">
    <h3>${fresh ? '🔓 ' : ''}${d.name}</h3>
    <p class="meta">${d.cls} · ${d.engine === 'Glow' ? 'Glow (nitro)' : 'El'} · ${d.drive}${d.assist ? ' · körhjälp' : ''}</p>
    ${d.desc ? `<p class="desc">${d.desc}</p>` : ''}
    ${bar('Fart', s.fart)}
    ${bar('Acceleration', s.acc)}
    ${bar('Grepp', s.grepp)}
    ${bar('Vikt', s.vikt)}
    ${bar('Svårighet', s.svar, 'hard')}
    <p class="meta">${Math.round(d.topSpeed * 3.6)} km/h · 0–topp ${d.accTime.toFixed(1)} s · ${d.mass.toFixed(1)} kg</p>
  </div>`;
}

export function trackCard(l, menu) {
  const opp = menu.flow === 'race2' ? Math.min(6, menu.settings.opponents) : menu.settings.opponents; // delad skärm kör med högst sex
  const rec = loadRecords()[l.id];
  const record = rec && rec.layout === (l.layout ?? 1) ? `Rekord: <b>${formatTime(rec.lap)}</b>${rec.car && CARS[rec.car] ? ` med ${CARS[rec.car].name}` : ''}` : 'Inget rekord än';
  const diff = menu.flow === 'timetrial' ? '' : ` · ${difficultyLabel(menu.settings).toLowerCase()}`;
  return `<div class="card"><h3>${l.name}</h3><p>${BLURB[l.id] ?? ''}</p><p class="meta">${menu.settings.laps} varv · ${opp} motståndare · vapen ${menu.settings.weapons ? 'på' : 'av'}${diff}</p><p class="meta">${record}</p></div>`;
}

export function table(rows) {
  return `<table>${rows.map(([a, b, c, me]) => `<tr class="${me ? 'me' : ''}"><td>${a}</td><td>${b}</td><td>${c}</td></tr>`).join('')}</table>`;
}

export function resultsTable(racers) {
  const sorted = [...racers].sort((a, b) => a.position - b.position);
  return table(sorted.map((r) => [`${r.position}${ordinal(r.position)}`, r.name, r.finished ? formatTime(r.finishTime) : '--', r.isPlayer]));
}

// Sparade inställningar rensas: okända värden faller tillbaka på standard
export function loadSettings() {
  const raw = loadObject(SETTINGS_KEY, null);
  if (!raw) return {};
  const out = {};
  const pick = (k, ok) => { if (ok.includes(raw[k])) out[k] = raw[k]; };
  pick('difficulty', DIFF.map((d) => d[0]));
  pick('autoLevel', LEVELS3);
  if (Number.isInteger(raw.autoStreak)) out.autoStreak = Math.max(-2, Math.min(2, raw.autoStreak));
  pick('assist', ASSIST.map((a) => a[0]));
  pick('gfx', ['auto', 'high', 'low']);
  pick('weapons', [true, false]);
  pick('shake', [true, false]);
  pick('evening', [true, false]);
  pick('helpSeen', [true]);
  if (Number.isInteger(raw.laps)) out.laps = Math.max(1, Math.min(9, raw.laps));
  if (typeof raw.lastCar === 'string' && CARS[raw.lastCar]) out.lastCar = raw.lastCar;
  if (typeof raw.lastLevel === 'string') out.lastLevel = raw.lastLevel; // menyn kollar mot banlistan
  if (Number.isInteger(raw.camera) && raw.camera >= 0 && raw.camera <= 3) out.camera = raw.camera;
  if (Number.isInteger(raw.opponents)) out.opponents = Math.max(0, Math.min(7, raw.opponents));
  return out;
}
export function saveSettings(s) { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* inget sparande */ } }
