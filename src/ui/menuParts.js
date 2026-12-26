import { CARS, carStats } from '../vehicle/carDefs.js';
import { loadRecords } from '../race/records.js';
import { formatTime, ordinal } from './hud.js';
import { CHALLENGE, fmt as fmtChallenge } from '../race/progress.js';
import { buildTrackData } from '../track/track.js';
import { trackSvg, profileSvg, heightRange } from './minimap.js';
import { icon } from './icons.js';
import { loadObject } from '../util/saved.js';

// ---------------------------------------------------------------------------
// Menyns gemensamma delar: texter, loggan, inställningarnas värden, korten och
// tabellerna, och de sparade inställningarna (revolt.settings). Själva
// skärmarna ligger i menu.js, menuResults.js och menuOptions.js.
// ---------------------------------------------------------------------------

export const CLASSES = ['Rookie', 'Amateur', 'Advanced', 'Semi-Pro', 'Pro'];
export const BLURB = {
  vaningen: 'Våningen. En stor lägenhet, rum för rum: hallen, barnkammaren med leksakståget, sovrummet under lakanskojan, biblioteket, det smala köket och rakt in under matsalsbordet. Genvägen går över badrummets hala kakel.',
  saluhallen: 'Saluhallen. Trånga gångar mellan frukt, blommor, ost och fisk. Därefter genom kylrummet och ett hopp från lastkajen. Genvägen går bakom kulisserna, genom lagret.',
  ormen: 'Ormen. En nedsänkt skejtränna som slingrar sig genom parken. Kör högt på de välvda väggarna, hoppa nerför trappan och håll farten genom betongröret.',
  granden: 'Gränden. En gammal stadskärna i skymning, med upplysta skyltfönster, torget, den låga vinkällaren, bakgården och trappan ner igen. Genvägen går rakt genom bageriet.',
  verkstaden: 'Verkstaden. Under veteranbilarna på lyftarna, mellan däcktravarna, ut på skrotgården, genom lackboxen och in under skrivbordet på kontoret. Genvägen går ner i smörjgropen.',
  varvet: 'Varvet. Ett träbåtsvarv vid vattnet: genom båthuset, ut på bryggan, upp för slipen, under skutan i varvshallen och bort genom segelloftet. Genvägen går över flytbryggan, och den är både smal och gungig.',
  lagret: 'Leksakslagret. Breda gångar utan påkörningsskydd, där pallställen är kanterna. Ett hopp från en körbrygga, en tom kartong att köra igenom och en genväg genom ett tomt fack under truckens pall.',
  spokstaden: 'Spökstaden. Öppen öken utan kantvallar: västerngatan, ner genom bäckens ravin, sandvallen och upp på den smala åsen med stup åt båda sidor, och sist gruvtunneln. Ladan är en genväg.',
  kryssaren: 'En gammal ångare i låg sol: promenaddäcket under livbåtarna, hoppet från lastluckan, matsalen, byssan, maskinrummet och hyttkorridoren.',
  tradgarden: 'Trädgården. Palmhuset på riktigt kuperad mark: uppför slänten till den höga terrassen, ner i hålvägen och under stenbron, och sedan över samma bro ett halvt varv senare. Två doserade kurvor och låga häckar i svängarna.',
  leksaksaffaren: 'Leksaksaffären. Efter stängning mellan plåtrobotar, nallar och dockskåp: hopp från klossborgens vindbrygga och genväg under tågbordet.',
  museet: 'Museet. Efter stängning: röda mattan genom dinosauriens bröstkorg, gravkammaren med målade pelare, riddarsalen, ett hopp från månlandaren i rymdsalen och in under valen. Genvägen är personalgången, i slalom mellan städvagnar och skåp.',
  kvarteret: 'Kvarteret. Villagatan i solsken utan höga kantstenar: gena över gräsremsan om du vågar, men akta brevlådorna, staketen och träden. Den branta backen uppför Oak Avenue, rondellen på kullen och nerför bakgården. Genvägen går genom garaget.',
};
export const SETTINGS_KEY = 'revolt.settings';
// Utvecklarläget (lås upp allt) visas bara med ?dev=1 i adressen: i spelarens meny låg det tre tryck från startmenyn
export const DEV_MODE = new URLSearchParams(location.search).has('dev');

// Loggan: namnet tryckt på en röd etikett, i samma stil som resten av gränssnittet.
// Ren text i spelets rubriktypsnitt, så att den är skarp i alla storlekar.
export const LOGO_HTML = '<span class="brand" role="img" aria-label="ToyTorque">Toy<i>Torque</i></span>';
// Rutnät (startmenyn): första valet ligger över hela bredden, resten i två kolumner.
// Ger nästa markering för en piltangent; i är nuvarande val och n antalet val.
export function gridMove(i, n, dir) {
  if (dir === 'down') return i === 0 ? 1 : i + 2 < n ? i + 2 : 0;
  if (dir === 'up') return i === 0 ? n - 1 : i <= 2 ? 0 : i - 2;
  if (dir === 'right') return i === 0 ? 1 : i % 2 === 1 && i + 1 < n ? i + 1 : i;
  if (dir === 'left') return i > 0 && i % 2 === 0 ? i - 1 : i;
  return i;
}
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

// Banans form räknas ur bandatan första gången kortet visas (några millisekunder) och sparas sedan
const _shape = new Map();
function trackShape(l) {
  const key = `${l.id}:${l.layout ?? 1}`;
  if (!_shape.has(key)) {
    let v = null;
    try {
      const t = buildTrackData(l.track);
      const [y0, y1] = heightRange(t);
      v = { map: trackSvg(t), profile: profileSvg(t), length: Math.round(t.length), climb: y1 - y0 };
    } catch { /* en bana utan giltig slinga får ett kort utan karta */ }
    _shape.set(key, v);
  }
  return _shape.get(key);
}

export function carCard(d, fresh = false) {
  const s = carStats(d);
  return `<div class="card${fresh ? ' fresh' : ''}">
    <h3>${fresh ? icon('olast', 'rad') + ' ' : ''}${d.name}</h3>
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
  const mine = rec && rec.layout === (l.layout ?? 1) ? rec : null;
  const goal = CHALLENGE[l.id];
  const diff = menu.flow === 'timetrial' ? '' : ` · ${difficultyLabel(menu.settings).toLowerCase()}`;
  const sh = trackShape(l);
  // Kartan, och bredvid den de två tider som är värda att jaga: det egna rekordet och banans utmaning
  const times = `<div class="tider">
      <div class="tid rek"><span>Ditt rekord</span><b>${mine ? formatTime(mine.lap) : '–'}</b></div>
      ${mine?.car && CARS[mine.car] ? `<div class="meta">med ${CARS[mine.car].name}</div>` : ''}
      ${goal != null ? `<div class="tid"><span>Utmaning</span><b>${fmtChallenge(goal)}</b></div>` : ''}
      ${sh ? `<div class="meta">${sh.length} m${sh.climb > 0.5 ? ` · ${sh.climb.toFixed(1).replace('.', ',')} m höjdskillnad` : ' · plan'}</div>` : ''}
    </div>`;
  const shape = sh ? `<div class="bankarta">${sh.map}${times}</div>${sh.profile ? `<div class="banprofil">${sh.profile}</div>` : ''}` : `<div class="bankarta ensam">${times}</div>`;
  return `<div class="card"><h3>${l.name}</h3>${shape}<p>${BLURB[l.id] ?? ''}</p><p class="meta">${menu.settings.laps} varv · ${opp} motståndare · vapen ${menu.settings.weapons ? 'på' : 'av'}${diff}</p></div>`;
}

export function table(rows) {
  return `<table>${rows.map(([a, b, c, me]) => `<tr class="${me ? 'me' : ''}"><td>${a}</td><td>${b}</td><td>${c}</td></tr>`).join('')}</table>`;
}

export function resultsTable(racers) {
  const sorted = [...racers].sort((a, b) => a.position - b.position);
  return table(sorted.map((r) => [`${r.position}${ordinal(r.position)}`, r.name, r.finished ? formatTime(r.finishTime) : '–', r.isPlayer]));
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
