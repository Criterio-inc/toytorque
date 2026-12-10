// ---------------------------------------------------------------------------
// HUD i tryckt kartong: placering och varv i ett block uppe i mitten med
// avstånden till grannarna under, tiderna uppe till vänster, kartan uppe till
// höger, och vapen, fartmätare och turbo på en bit nere i mitten.
// Skriver bara till DOM när något ändrats.
// ---------------------------------------------------------------------------

import { drawWeaponIcon } from '../weapons/icons.js';
import { WEAPONS } from '../weapons/defs.js';

const $ = (id) => document.getElementById(id);
const WEAPON_IDS = Object.keys(WEAPONS);
const DIAL_MAX = 80; // km/h vid visarens högra ändläge
const ARC = 331.6; // bågens längd i mätarens SVG

// Tider skrivs minuter:sekunder,hundradelar (0:21,43). Samma tal jämförs överallt:
// varvtider, rekord, utmaningstider och resultat.
export function formatTime(sec) {
  if (sec == null) return null;
  const cs = Math.floor(sec * 100 + 1e-6);
  return `${Math.floor(cs / 6000)}:${String(Math.floor((cs % 6000) / 100)).padStart(2, '0')},${String(cs % 100).padStart(2, '0')}`;
}
// Klockor som tickar visar tiondelar: hundradelarna hinner ingen läsa, och rutan skrivs om sex gånger mer sällan
export function formatClock(sec) {
  const ds = Math.floor((sec || 0) * 10 + 1e-6);
  return `${Math.floor(ds / 600)}:${String(Math.floor((ds % 600) / 10)).padStart(2, '0')},${ds % 10}`;
}
export const NO_TIME = '–:––,––';
// Svenska ordningstal: 1:a, 2:a, 3:e, 4:e … 11:e, 12:e, 21:a, 22:a
export const ordinal = (n) => ((n % 10 === 1 || n % 10 === 2) && n % 100 !== 11 && n % 100 !== 12 ? ':a' : ':e');

export class Hud {
  constructor() {
    this.el = {
      lap: $('lap'), tLast: $('tLast'), tBest: $('tBest'), tLap: $('tLap'), tRace: $('tRace'),
      posNum: $('posNum'), posSuf: $('posSuf'), mph: $('mph'), countdown: $('countdown'),
      message: $('message'), finish: $('finish'), finishPos: $('finishPos'), finishTime: $('finishTime'),
      finishBest: $('finishBest'), carName: $('carName'), carClass: $('carClass'), help: $('help'),
      gapA: $('gapA'), gapB: $('gapB'), stuntStars: $('stuntStars'), stuntTime: $('stuntTime'),
      posOf: $('posOf'), wName: $('wName'), wCount: $('wCount'), myCar: $('myCar'), myClass: $('myClass'),
    };
    this.cache = {};
    this.msgTimer = 0;

    this.needle = $('speedNeedle');
    this.arc = $('speedArc');
    this.helpTimer = 7;

    // Vapenetiketten: en canvas för ikonen i den vita rundeln
    this.wCanvas = document.createElement('canvas');
    this.wCanvas.width = this.wCanvas.height = 128;
    this.wCanvas.className = 'icon';
    $('weapon').querySelector('.ikon').append(this.wCanvas);
    this.wCtx = this.wCanvas.getContext('2d');
    this.rouletteT = 0;
  }

  _weapon(dt, racer) {
    let id = null, count = '', key;
    if (racer.roulette > 0) {
      // Rouletten snurrar och saktar in
      this.rouletteT += dt * (4 + racer.roulette * 6);
      id = WEAPON_IDS[Math.floor(this.rouletteT) % WEAPON_IDS.length];
      key = 'r' + id;
    } else if (racer.bomb > 0) {
      id = 'bomb';
      count = String(Math.ceil(racer.bomb));
      key = 'b' + count;
    } else if (racer.weapon) {
      id = racer.weapon.id;
      count = racer.weapon.shots > 1 ? `×${racer.weapon.shots}` : '';
      key = 'w' + id + count;
    } else key = 'none';
    this.set('weapon', key, () => {
      if (id) drawWeaponIcon(this.wCtx, id, 128); else this.wCtx.clearRect(0, 0, 128, 128);
      this.el.wCount.textContent = count;
      this.el.wName.textContent = racer.roulette > 0 ? '…' : id ? WEAPONS[id]?.name ?? id : 'Inget vapen';
      const slot = $('weapon');
      slot.classList.toggle('armed', !!id && racer.roulette <= 0);
      slot.classList.toggle('tom', !id);
    });
  }

  set(key, value, fn) {
    if (this.cache[key] === value) return;
    this.cache[key] = value;
    fn(value);
  }

  text(key, value) { this.set(key, value, (v) => { this.el[key].textContent = v; }); }

  message(text, { warn = false, time = 1.6 } = {}) {
    this.el.message.textContent = text;
    this.el.message.classList.toggle('warn', warn);
    this.el.message.classList.add('show');
    this.msgTimer = time;
  }

  // Resultatlista: de som gått i mål med tid, övriga med placering just nu
  _results(racers) {
    const list = document.getElementById('results');
    if (!list) return;
    const sorted = [...racers].sort((a, b) => a.position - b.position);
    list.innerHTML = sorted.map((r) => {
      const t = r.finished ? formatTime(r.finishTime) : NO_TIME;
      return `<div class="res${r.isPlayer ? ' me' : ''}"><span>${r.position}${ordinal(r.position)}</span><span>${r.name}</span><span class="num">${t}</span></div>`;
    }).join('');
    this._resultsAt = performance.now();
    this._racers = racers;
  }

  // Infokort under introsvepet: spelläge, etapp, bana, längd, varv
  showInfo(info, time) {
    const el = document.getElementById('raceinfo');
    if (!el) return;
    const row = (k, v) => (v == null || v === '' ? '' : `<div><span class="k">${k}:</span> <span class="v">${v}</span></div>`);
    el.innerHTML = row('Spelläge', info.mode) + row('Etapp', info.stage) + row('Bana', info.track) + row('Längd', info.length) + row('Varv', info.laps) + row('Spöke', info.ghost) + row('Styr', info.keys);
    el.classList.add('show');
    this.cache.intro = undefined; // så att kortet döljs om introt hoppas över
    clearTimeout(this._infoT);
    this._infoT = setTimeout(() => el.classList.remove('show'), Math.max(1, time - 0.4) * 1000);
  }

  // Stuntläget: stjärnor och tid (minuter:sekunder)
  stunt({ count, total, time }) {
    this.text('stuntStars', `★ ${count}/${total}`);
    const s = Math.floor(time);
    this.text('stuntTime', `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`);
  }

  // --- Turbomätare och stuntetiketter (race/stuntBonus.js) ---
  setBonus(on) {
    document.getElementById('turbo')?.classList.toggle('on', on);
    this.cache.turbo = undefined;
    this._pops?.forEach((p) => p.remove());
    this._pops = [];
  }

  // Tre steg som fylls var för sig; ett fullt steg lyser och kan brännas med Q
  bonus(dt, s, active) {
    const el = document.getElementById('turbo');
    if (!el || !s) return;
    const m = s.meter;
    const key = `${Math.round(m * 40)}|${active}`;
    this.set('turbo', key, () => {
      el.classList.toggle('burn', active);
      el.classList.toggle('ready', m >= 1);
      el.querySelectorAll('.seg i').forEach((fill, i) => { fill.style.width = `${Math.max(0, Math.min(1, m - i)) * 100}%`; });
    });
  }

  // --- Spola tillbaka (race/rewind.js): antal kvar, och en ton över bilden medan det spolas ---
  setRewind(left) {
    const el = document.getElementById('rewind');
    if (!el) return;
    el.classList.toggle('on', left >= 0);
    el.classList.toggle('empty', left === 0);
    el.querySelector('b').textContent = Math.max(0, left);
    document.getElementById('rewindfx')?.classList.remove('on');
  }

  rewind({ phase, left }) {
    this.setRewind(left);
    document.getElementById('rewindfx')?.classList.toggle('on', phase === 'start');
  }

  // Etikett som studsar upp i bild och tonar bort. Flera kan synas samtidigt.
  stuntPop(label, gain) {
    const root = document.getElementById('hud');
    if (!root) return;
    const el = document.createElement('div');
    el.className = 'stuntpop';
    el.innerHTML = `<b>${label}</b><span>+${Math.round(gain * 100)} % turbo</span>`;
    el.style.top = `${24 - (this._pops?.length || 0) * 6}vh`;
    root.appendChild(el);
    (this._pops ||= []).push(el);
    setTimeout(() => { el.remove(); this._pops = this._pops.filter((p) => p !== el); }, 1500);
  }

  setVisible(v) { document.getElementById('hud').style.display = v ? '' : 'none'; }

  showHelp(t) { this.helpTimer = t; this.cache.help = undefined; }

  // Hjälprutan visar handkontrollens knappar när den användes sist, annars tangenterna
  setDevice(dev) { this.set('device', dev, (v) => this.el.help.classList.toggle('pad', v === 'pad')); }

  toggleHelp() { this.helpTimer = this.el.help.classList.contains('hidden') ? 1e9 : 0; }

  update(dt, { race, racer, vehicle, racers }) {
    const laps = race.laps;
    this.text('lap', `${Math.min(racer.lap, laps)}/${laps}`);
    this.text('tLast', formatTime(racer.lastLap) ?? '');
    this.set('hasLast', racer.lastLap != null, (v) => $('rowLast').classList.toggle('off', !v));
    this.text('tBest', formatTime(racer.bestLap) ?? NO_TIME);
    this.text('tLap', formatClock(racer.started ? racer.lapTime : 0));
    this.text('tRace', formatClock(race.time));
    this.text('posNum', String(racer.position));
    this.text('posSuf', ordinal(racer.position));
    // Avstånd och namn på bilen före och efter
    const others = racers || [];
    const ahead = others.find((r) => r.position === racer.position - 1);
    const behind = others.find((r) => r.position === racer.position + 1);
    const gap = (a, b) => Math.max(0, Math.round(a.progress - b.progress));
    const solo = others.length < 2;
    this.text('posOf', String(others.length || 1));
    this.set('solo', solo, (v) => $('topBox').classList.toggle('solo', v));
    // Lapparna under blocket: ▲ den framför och hur långt bort, ▼ den bakom
    this.set('hasA', !!ahead && !racer.finished, (v) => $('gapAhead').classList.toggle('off', !v));
    this.set('hasB', !!behind && !racer.finished, (v) => $('gapBehind').classList.toggle('off', !v));
    this.text('carName', ahead ? ahead.name : '');
    this.text('gapA', ahead ? `+${ahead.finished ? 0 : gap(ahead, racer)} m` : '');
    this.text('carClass', behind ? behind.name : '');
    this.text('gapB', behind ? `−${gap(racer, behind)} m` : '');
    this.text('myCar', vehicle.def.name);
    this.text('myClass', vehicle.def.cls);

    this.set('intro', race.state === 'intro', (v) => {
      document.getElementById('hud').classList.toggle('intro', v);
      if (!v) document.getElementById('raceinfo')?.classList.remove('show'); // introt hoppades över
    });
    this._weapon(dt, racer);
    const kmh = Math.abs(vehicle.speed) * 3.6;
    this.text('mph', String(Math.round(kmh)));
    // Visaren och bågen följer farten i halva km/h-steg (0 till 80 över 250 grader)
    this.set('dial', Math.round(Math.min(DIAL_MAX, kmh) * 2), (h) => {
      const f = h / 2 / DIAL_MAX;
      this.needle.style.transform = `rotate(${-125 + 250 * f}deg)`;
      this.arc.setAttribute('stroke-dashoffset', (ARC * (1 - f)).toFixed(1));
    });

    // Nedräkning
    const cd = ''; // nedräkningen visas som 3D-siffror i världen (startFx)
    this.set('countdown', cd, (v) => {
      this.el.countdown.style.display = v === '' ? 'none' : 'flex';
      this.el.countdown.textContent = v;
    });

    // Mål
    const done = race.state === 'finished';
    this.set('finished', done, (v) => {
      this.el.finish.style.display = v ? 'flex' : 'none';
      if (v) {
        this.el.finishPos.textContent = `${racer.position}${ordinal(racer.position)}`;
        this.el.finishTime.textContent = formatTime(racer.finishTime);
        this.el.finishBest.textContent = formatTime(racer.bestLap);
        this._results(racers || [racer]);
      }
    });

    if (done && racers && performance.now() - (this._resultsAt || 0) > 500) this._results(racers);

    // Fel håll har företräde framför andra meddelanden
    if (racer.wrongWay && !done) this.message('FEL HÅLL!', { warn: true, time: 0.3 });
    if (this.msgTimer > 0) {
      this.msgTimer -= dt;
      if (this.msgTimer <= 0) this.el.message.classList.remove('show');
    }
    if (race.state === 'finished') this.helpTimer = 0;
    if (this.helpTimer > 0) {
      if (race.state !== 'intro') this.helpTimer -= dt; // rutan är dold under svepet: tiden räknas från att den syns
      this.set('help', this.helpTimer > 0, (v) => this.el.help.classList.toggle('hidden', !v));
    } else this.set('help', false, () => this.el.help.classList.add('hidden'));
  }
}
