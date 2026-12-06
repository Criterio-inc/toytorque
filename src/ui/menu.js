import { CARS, CAR_ORDER, carStats } from '../vehicle/carDefs.js';
import { CUPS, Championship, loadProgress, QUALIFY, saveCupState, loadCupState, clearCupState } from '../race/championship.js';
import { loadRecords, bestLap, recordLap, resetRecords } from '../race/records.js';
import { RIVALS, loadRivals, isRivalOpen, recordDuel } from '../race/rivals.js';
import { GarageWall } from './garageWall.js';
import { formatTime, ordinal } from './hud.js';
import { isCarUnlocked, isCupOpen, unlockHint, applyTimeTrial, progressSummary, setDevAll, resetProgress, CHALLENGE, fmt as fmtChallenge } from '../race/progress.js';
import { loadStuntProgress } from '../stunt/stunt.js';
import { TrackEditor } from '../editor/editor.js';
import { PadNav } from '../input/padNav.js';

// ---------------------------------------------------------------------------
// Menyerna: startmeny, bilval, banval, mästerskap, tidskörning, inställningar,
// paus och resultat. Bakom menyn går ett demolopp med filmkameror.
// Styrs med piltangenter/WASD, Enter och Esc, med musen, eller med handkontroll
// (styrkors, A, B, Start). Tangentbord och handkontroll går samma väg: _nav().
// ---------------------------------------------------------------------------

const CLASSES = ['Rookie', 'Amateur', 'Advanced', 'Semi-Pro', 'Pro'];
const BLURB = {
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
const SETTINGS_KEY = 'revolt.settings';
// Utvecklarläget (lås upp allt) visas bara med ?dev=1 i adressen: i spelarens meny låg det tre tryck från startmenyn
const DEV_MODE = new URLSearchParams(location.search).has('dev');

// Loggan som SVG: tjock svart kontur, vit innerkant, glansiga gradienter,
// fartstreck och rutig flagga (i stil med ToyTorque-omslaget)
const LOGO_SVG = `<svg class="brand" viewBox="0 0 1200 330" overflow="visible" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="ToyTorque">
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
const DIFF = [['easy', 'Lätt'], ['normal', 'Normal'], ['hard', 'Svår']];
// Grafik: Auto sänker sig själv när datorn inte hinner (core/game.js)
const GFX = [['auto', 'Auto'], ['high', 'Tuff'], ['low', 'Enkel']];
// Tangent → menykommando (samma namn som handkontrollen ger i input/padNav.js)
const KEY_NAV = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Enter: 'select', NumpadEnter: 'select', Space: 'select', Escape: 'back', Backspace: 'back',
};
// Körhjälp för spelarnas bilar: antisladd, antispinn och hjälp vid väggträffar
const ASSIST = [['off', 'Av', 0], ['normal', 'Normal', 0.4], ['high', 'Mycket', 1]];
const assistOf = (k) => (ASSIST.find((a) => a[0] === k) || ASSIST[1])[2];

export class Menu {
  constructor(game) {
    this.game = game;
    this.levels = game.levels;
    this.settings = { difficulty: 'normal', laps: 3, opponents: 7, weapons: true, gfx: 'auto', assist: 'normal', ...loadSettings() };
    game.setAssist(assistOf(this.settings.assist));
    if (this.settings.evening) game.evening = true; // ?kvall=1 i adressen gäller annars
    game.setGraphics(this.settings.gfx);
    game.shakeOn = this.settings.shake !== false;
    this.sel = { carId: game.carId, cls: CARS[game.carId].cls, level: game.levelDef.id, cup: CUPS[0] };
    // Spelet minns senaste bil, bana och kameraläge
    const s0 = this.settings;
    if (s0.lastCar && CARS[s0.lastCar] && isCarUnlocked(s0.lastCar)) { this.sel.carId = s0.lastCar; this.sel.cls = CARS[s0.lastCar].cls; }
    if (this.levels.some((l) => l.id === s0.lastLevel)) this.sel.level = s0.lastLevel;
    game.cameraMode = s0.camera ?? 0;
    game.events.on('camera', (d) => { this.settings.camera = d.mode; saveSettings(this.settings); });
    this.stack = [];
    this.index = 0;
    this.open = false;
    this.flow = null; // 'race' | 'cup' | 'timetrial' | 'stunt'
    this.cup = null;
    this.resultShown = false;
    this.swallowUntil = 0;
    this.pad = new PadNav();
    game.helpLong = !this.settings.helpSeen; // hela hjälprutan visas länge bara första loppet

    this.el = document.createElement('div');
    this.el.id = 'menu';
    document.body.appendChild(this.el);

    // Spelet frågar menyn först om knapptryck
    game.onAction = (a) => this._onGameAction(a);
    window.addEventListener('keydown', (e) => this._key(e));
    // Med mus eller styrplatta: högerklick går tillbaka (som Esc)
    this.el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (!this.open || !this.screen) return;
      if (this.screen.onBack) this.screen.onBack(); else if (this.stack.length) this.back();
    });
    // Dold flik eller tappat fokus mitt i ett lopp: pausa, så att datorförarna
    // inte kör vidare medan spelaren är borta (Cmd+Tab i Mac-appen)
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.autoPause(); });
    window.addEventListener('blur', () => this.autoPause());
    // Sparandet misslyckades (lagringen full eller avstängd)
    // Bilhyllans bilder tas en stund efter start, när inget annat händer, så att hyllan öppnas direkt
    setTimeout(() => (window.requestIdleCallback || setTimeout)(() => (this.wall ||= new GarageWall(game)).prepare()), 1500);
    window.addEventListener('revolt:savefailed', () => this.game.hud.message('Kunde inte spara', { warn: true, time: 2.5 }));
  }

  autoPause() {
    const g = this.game;
    if (this.open || this.editor?.isOpen || g.replaying) return;
    if (!['race', 'timetrial', 'stunt'].includes(g.mode) || g.race.state === 'finished') return;
    this.stack = [];
    this.go(this.pauseScreen(), { replace: true });
  }

  // --- Navigering ----------------------------------------------------------------
  go(screen, opts = {}) {
    if (!opts.replace && this.screen) this.stack.push({ screen: this.screen, index: this.index });
    this.screen = screen;
    this.index = opts.index ?? 0;
    this.show();
    screen.enter?.();
  }

  back() {
    const prev = this.stack.pop();
    if (!prev) return;
    this.screen = prev.screen;
    this.index = prev.index;
    this.ui('back');
    this.show();
    this.screen.enter?.();
  }

  home() {
    this.stack = [];
    this.screen = null;
    this.flow = null;
    this.cup = null;
    this.rival = null;
    this.game.evening = !!this.settings.evening; // en rivalduell kan ha bytt till kväll
    this.game.setup({ mode: 'demo', level: this._randomLevel() });
    this.game.audio?.playMusic?.('menu');
    this.go(this.mainScreen(), { replace: true });
  }

  show() {
    this.open = true;
    this.game.post.lite = true; // billigare bakgrund medan menyn är öppen
    document.body.classList.add('menu-open');
    this.game.paused = this.game.mode !== 'demo' && this.game.mode !== 'showroom';
    this.el.style.display = 'flex';
    this.render();
  }

  hide() {
    this.open = false;
    this.game.post.lite = false;
    this.swallowUntil = performance.now() + 150; // samma knapptryck ska inte nå spelet
    document.body.classList.remove('menu-open');
    this.el.style.display = 'none';
    this.game.paused = false;
  }

  ui(name) { this.game.events.emit('ui', { name }); }

  _key(e) {
    // Hållen Enter får inte rusa genom bilhyllan och banvalet in i ett lopp
    if (e.repeat && (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space')) { if (this.open || this.wall?.isOpen) e.preventDefault(); return; }
    // Garagets vägg ligger ovanpå menyn och tar tangenterna själv
    if (this.wall?.isOpen) { if (this.wall.key(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); } return; }
    if (!this.open) return;
    const name = KEY_NAV[e.code];
    if (!name) return;
    this._nav(name);
    e.preventDefault();
    // Samma tangenttryck får inte nå banbyggaren som just öppnades (Enter la annars en bit)
    e.stopImmediatePropagation();
  }

  // Ett menykommando: upp, ner, vänster, höger, välj, bakåt eller start,
  // oavsett om det kom från tangentbordet eller handkontrollen
  _nav(name) {
    const items = this.screen.items.filter((i) => !i.disabled);
    const cur = items[this.index];
    if (name === 'up') { this.index = (this.index - 1 + items.length) % items.length; this.ui('move'); this.render(); this.screen.onMove?.(items[this.index]); }
    else if (name === 'down') { this.index = (this.index + 1) % items.length; this.ui('move'); this.render(); this.screen.onMove?.(items[this.index]); }
    else if (name === 'left') { if (cur?.left) { cur.left(); this.ui('move'); this.render(); } else if (this.screen.left) { this.screen.left(); this.ui('move'); } }
    else if (name === 'right') { if (cur?.right) { cur.right(); this.ui('move'); this.render(); } else if (this.screen.right) { this.screen.right(); this.ui('move'); } }
    else if (name === 'start' && this.screen.onStart) this.screen.onStart();
    else if (name === 'select' || name === 'start') { if (cur?.select) { this.ui('select'); cur.select(); } }
    else if (name === 'back') { if (this.screen.onBack) this.screen.onBack(); else if (this.stack.length) this.back(); }
  }

  // Handkontrollens menykommandon går till den som har skärmen just nu. Utan
  // meny pausar Start loppet, via spelets vanliga knappväg.
  _padEvent(ev) {
    const g = this.game;
    if (this.editor?.isOpen) return;
    if (this.wall?.isOpen) this.wall.nav(ev);
    else if (g.replaying) g.replay?.nav(ev);
    else if (this.open) this._nav(ev);
    else if (ev === 'start' && performance.now() >= this.swallowUntil) g.input.queue.push('pause');
  }

  // Under lopp: Esc öppnar paus. Med menyn öppen äter vi alla spelets knappar.
  _onGameAction(a) {
    if (this.editor?.isOpen) return true; // banbyggaren äter allt
    if (this.open || performance.now() < this.swallowUntil) return true;
    // Esc efter målgången: resultatet visas direkt i stället för en paus ovanpå ett avslutat lopp
    if (a === 'pause' && this.game.race.state === 'finished' && this.resultShown) { this._finishAt = performance.now() - 3000; return true; }
    if (a === 'pause') { this.go(this.pauseScreen(), { replace: true }); this.stack = []; return true; }
    if (a === 'restart' && this.game.race.state === 'finished') return true; // resultatmenyn sköter det
    // Inga genvägar i menyflöden: Enter mitt i loppet ska inte starta om (det görs i pausmenyn,
    // annars kan man i mästerskapet köra om utan att förbruka försök)
    if (a === 'restart' || a === 'level' || a.startsWith('car')) return this.flow !== null;
    return false;
  }

  // Efter målgång: visa resultatmenyn en stund senare
  // Anropas av spelet varje bild (fungerar även när fönstret är dolt)
  tick() {
    for (const ev of this.pad.poll()) this._padEvent(ev);
    // Startmenyns rad om ljudet byts när ljudet kommit igång
    if (this.open && this.screen?.title === 'LOGO' && this.screen.hint !== this._hintShown) this.render();
    {
      const g = this.game;
      if (g.race.state !== 'finished') { this.resultShown = false; this._finishAt = 0; }
      if (this.open || g.mode === 'demo' || g.mode === 'showroom') { this.resultShown = false; return; }
      if (g.race.state === 'finished' && !this.resultShown) {
        this.resultShown = true;
        this._finishAt = performance.now();
      }
      if (this.resultShown && this._finishAt && performance.now() - this._finishAt > 2600) {
        this._finishAt = 0;
        this.stack = [];
        this.go(this.flow === 'cup' ? this.cupResultScreen() : this.flow === 'rival' ? this.rivalResultScreen() : this.resultScreen(), { replace: true });
      }
    }
  }

  // --- Skärmar ------------------------------------------------------------------
  mainScreen() {
    const self = this;
    return {
      title: 'LOGO', sub: 'Radiostyrd racing',
      items: [
        { label: 'Enkelt lopp', name: 'Enkelt lopp', desc: 'Ett lopp mot datorförare på valfri bana, med vapen. Senaste bilen är redan vald.', select: () => { this.flow = 'race'; this._quickRace(); } },
        { label: 'Mästerskap', name: 'Mästerskap', desc: 'Fyra cuper med flera lopp och poäng. Vinster låser upp bilar och nästa cup.', select: () => { this.flow = 'cup'; this.go(this.cupScreen()); } },
        { get label() { return `Rivaler <small>${loadRivals().beaten.length}/${RIVALS.length}</small>`; }, name: 'Rivaler', desc: 'Dueller en mot en på rivalens hemmabana. Slå alla åtta.', select: () => { this.flow = 'rival'; this.go(this.rivalScreen()); } },
        { label: 'Två spelare', name: 'Två spelare', desc: 'Delad skärm: WASD mot piltangenterna, eller två handkontroller.', select: () => { this.flow = 'race2'; this.go(this.carScreen(() => this.go(this.carScreen(() => this.go(this.trackScreen(() => this.startRace(2))), 2)))); } },
        { label: 'Tidskörning', name: 'Tidskörning', desc: 'Ensam mot klockan och ditt eget spöke. Slå banans utmaningstid så låses en bil upp.', select: () => { this.flow = 'timetrial'; this.go(this.carScreen(() => this.go(this.trackScreen(() => this.startTimeTrial())))); } },
        // --- Stuntläge: fri körning i Stuntarenan ---
        { get label() { const p = loadStuntProgress(); return `Stuntarena <small>★ ${p.stars.length}/20${p.allStars ? ' · klar' : ''}</small>`; }, name: 'Stuntarena', desc: 'Fri körning i en arena med tjugo stjärnor att nå. Alla stjärnor ger en bil.', select: () => { this.flow = 'stunt'; this.go(this.carScreen(() => this.startStunt())); } },
        // Garaget: en vägg i en leksaksaffär med alla bilar i sina kartonger (ui/garageWall.js)
        { get label() { return `Garage <small>${progressSummary().carsUnlocked}/${CAR_ORDER.length}</small>`; }, name: 'Garage', desc: 'Alla bilar i sina kartonger, och vad som krävs för att låsa upp dem.', select: () => { (this.wall ||= new GarageWall(this.game)).open(this.sel, () => this.render()); } },
        { label: 'Banbyggaren', name: 'Banbyggaren', desc: 'Rita en egen bana, spara den och kör den.', select: () => this.openEditor() },
        { label: 'Inställningar', name: 'Inställningar', desc: 'Svårighet, körhjälp, grafik, ljud och framsteg.', select: () => this.go(this.optionsScreen()) },
      ],
      // Ett kort som förklarar det markerade läget med en mening (startmenyn hade nio val utan förklaring)
      side: () => { const it = self.screen?.items?.[self.index]; return it?.desc ? `<div class="card"><h3>${it.name}</h3><p>${it.desc}</p></div>` : null; },
      onBack: () => {},
      enter: () => this._demoBehind(),
      // Webbläsaren släpper inte ljudet förrän spelaren tryckt på något; säg det i stället för att vara tyst
      get hint() { return self._audioWaiting() ? 'Tryck på valfri tangent för ljud · ↑↓ välj · Enter starta' : '↑↓ välj · Enter starta'; },
    };
  }

  // Enkelt lopp: senaste bilen är redan vald, så banvalet kommer direkt. Bilhyllan ligger en Esc bort.
  _quickRace() {
    const carScr = this.carScreen(() => this.go(this.trackScreen(() => this.startRace())));
    if (!this.settings.lastCar || !isCarUnlocked(this.sel.carId)) { this.go(carScr); return; }
    this.go(this.trackScreen(() => this.startRace()));
    this.stack.push({ screen: carScr, index: 0 }); // Esc från banvalet öppnar bilhyllan
  }

  _audioWaiting() { const ctx = this.game.audio?.context; return !!this.game.audio && (!ctx || ctx.state !== 'running'); }

  // Bilvalet inför ett lopp görs vid bilhyllan (ui/garageWall.js). Skärmen här under är
  // tom: den finns för att Esc från nästa skärm ska leda tillbaka till hyllan.
  carScreen(next, player = 1) {
    const scr = {
      title: 'Välj bil', items: [], hint: '',
      enter: () => {
        this.render();
        (this.wall ||= new GarageWall(this.game)).open(this.sel, () => { if (this.screen === scr) (scr.onBack ? scr.onBack() : this.back()); }, {
          key: player === 2 ? 'carId2' : 'carId',
          title: player === 2 ? 'SPELARE 2: VÄLJ BIL' : this.flow === 'race2' ? 'SPELARE 1: VÄLJ BIL' : 'VÄLJ BIL',
          note: player === 2 ? 'Spelare 2 kör med piltangenterna eller den andra handkontrollen: höger Shift skjuter, komma ger turbo, N spolar tillbaka, punkt sätter tillbaka på vägen'
            : this.flow === 'race2' ? 'Spelare 1 kör med WASD eller den första handkontrollen: mellanslag skjuter, Q ger turbo, B spolar tillbaka, R sätter tillbaka på vägen' : '',
          onPick: () => next(),
        });
      },
    };
    return scr;
  }

  // Det gamla bilvalet som lista med bilen i 3D bakom (används inte längre i menyflödet)
  carListScreen(next, player = 1) {
    const key = player === 2 ? 'carId2' : 'carId';
    if (!this.sel[key]) this.sel[key] = this.sel.carId;
    const self = this;
    const list = () => CAR_ORDER.filter((id) => CARS[id].cls === this.sel.cls);
    const classes = CLASSES.filter((c) => CAR_ORDER.some((id) => CARS[id].cls === c));
    const preview = () => this._soon(() => scr, () => this.game.setup({ mode: 'showroom', carId: this.sel[key], level: this.sel.level, locked: !isCarUnlocked(this.sel[key]) }));
    const scr = {
      title: this.flow === 'garage' ? 'Garage' : player === 2 ? 'Spelare 2: välj bil' : this.flow === 'race2' ? 'Spelare 1: välj bil' : 'Välj bil',
      get sub() { return `◀ ${self.sel.cls} ▶`; },
      get items() {
        // Låsta bilar går att titta på men inte välja
        return list().map((id) => {
          const locked = !isCarUnlocked(id);
          return { label: locked ? `🔒 ${CARS[id].secret ? '???' : CARS[id].name}` : CARS[id].name, id, locked, select: () => { if (locked) self.ui('back'); else next(); } };
        });
      },
      side: () => (isCarUnlocked(this.sel[key])
        ? carCard(CARS[this.sel[key]])
        : lockedCard(CARS[this.sel[key]], unlockHint(this.sel[key], (id) => this._levelName(id)))),
      enter: () => {
        const ids = list();
        if (!ids.includes(this.sel[key])) this.sel[key] = ids.find((id) => isCarUnlocked(id)) ?? ids[0];
        this.index = Math.max(0, ids.indexOf(this.sel[key]));
        this.render();
        preview();
      },
      onMove: (item) => { this.sel[key] = item.id; this.render(); preview(); },
      left: () => switchClass(-1),
      right: () => switchClass(1),
      get hint() { return `↑↓ bil · ◀▶ klass · ${self.flow === 'garage' ? '' : 'Enter välj · '}Esc tillbaka · ${progressSummary().carsUnlocked}/${CAR_ORDER.length} bilar upplåsta`; },
    };
    const switchClass = (d) => {
      const i = classes.indexOf(this.sel.cls);
      this.sel.cls = classes[(i + d + classes.length) % classes.length];
      this.sel[key] = list().find((id) => isCarUnlocked(id)) ?? list()[0];
      this.index = Math.max(0, list().indexOf(this.sel[key]));
      this.render();
      preview();
    };
    return scr;
  }

  // Förhandsvisningen bakom menyn bygger om hela banan, vilket tar en stund. Den
  // väntar därför tills markeringen stått still en kort stund, så att det går
  // fort att bläddra. Har spelaren hunnit lämna skärmen görs ingenting.
  _soon(screenOf, fn, wait = 220) {
    clearTimeout(this._pv);
    this._pv = setTimeout(() => { if (this.screen === screenOf()) fn(); }, wait);
  }

  trackScreen(next) {
    // Att bygga en bana tar upp till en halv sekund och fryser allt under tiden. Banan bakom
    // byts därför först när markeringen stått still en god stund, och inte om den redan visas.
    const preview = () => this._soon(() => scr, () => {
      const g = this.game;
      if (g.mode === 'demo' && g.levelDef.id === this.sel.level && !!g.level?.level?.night === !!(g.evening && g.levelDef.evening)) return;
      g.setup({ mode: 'demo', level: this.sel.level, carId: this.sel.carId });
    }, 650);
    const dusk = () => !!this.game.evening;
    const self = this;
    const cycDiff = (d) => { const ids = DIFF.map((x) => x[0]); return ids[(ids.indexOf(self.settings.difficulty) + d + ids.length) % ids.length]; };
    const scr = {
      title: 'Välj bana',
      // Banor med kvällsvariant växlas med ◀▶; valet sparas och gäller alla lägen
      items: [...this.levels.map((l) => {
        const item = { get label() { return `${l.name}${l.evening ? (dusk() ? ' · kväll' : ' · dag') : ''}`; }, id: l.id, select: () => next() };
        if (l.evening) item.left = item.right = () => { this.settings.evening = this.game.evening = !dusk(); saveSettings(this.settings); preview(); };
        return item;
      }),
      // Svårigheten går att ändra på vägen in i loppet, inte bara under Inställningar
      ...(this.flow === 'timetrial' ? [] : [{
        get label() { return `Svårighet: ${DIFF.find((d) => d[0] === self.settings.difficulty)[1]}`; },
        left: () => { self.settings.difficulty = cycDiff(-1); saveSettings(self.settings); },
        right: () => { self.settings.difficulty = cycDiff(1); saveSettings(self.settings); },
      }])],
      side: () => trackCard(this.levels.find((l) => l.id === this.sel.level), this),
      enter: () => {
        this.index = Math.max(0, this.levels.findIndex((l) => l.id === this.sel.level));
        this.render();
        preview();
      },
      onMove: (item) => { if (item.id) { this.sel.level = item.id; preview(); } this.render(); },
      // Bara banor med kvällsvariant har pilarna
      get hint() { return self.levels.find((l) => l.id === self.sel.level)?.evening ? '↑↓ bana · ◀▶ dag eller kväll · Enter kör · Esc tillbaka' : '↑↓ bana · Enter kör · Esc tillbaka'; },
    };
    return scr;
  }

  // --- Rivaler: dueller en mot en, en rival i taget (race/rivals.js) ---
  rivalScreen() {
    const st = loadRivals();
    const cur = () => RIVALS[this.index] || RIVALS[0];
    return {
      title: 'Rivaler',
      items: RIVALS.map((r, i) => {
        const open = isRivalOpen(i, st);
        return {
          label: `${open ? r.name : '???'}${st.beaten.includes(r.id) ? ' ★' : ''}${open ? '' : ' (låst)'}`,
          disabled: !open,
          select: () => { this.rival = r; this.go(this.carScreen(() => this.startDuel())); },
        };
      }),
      side: () => {
        const r = cur(), open = isRivalOpen(RIVALS.indexOf(r), st);
        return `<div class="card"><h3>${open ? r.name : 'Okänd rival'}</h3>
          <p>${open ? `”${r.line}”` : 'Slå rivalen före för att få veta vem det är.'}</p>
          <p class="meta">${open ? `${this._levelName(r.level)}${r.evening ? ' på kvällen' : ''} · ${r.laps} varv · en mot en` : ''}</p>
          ${open && r.reward ? `<p class="meta">Vinsten: ${CARS[r.reward].name}</p>` : ''}
          <p class="meta">Rivalen kör en bil ur samma klass som din. Kom först i mål för att gå vidare.</p></div>`;
      },
      enter: () => { this.index = Math.min(RIVALS.length - 1, st.beaten.length); this.render(); this._demoBehind(); },
      onMove: () => this.render(),
      hint: '↑↓ välj rival · Enter · Esc tillbaka',
    };
  }

  startDuel() {
    const r = this.rival;
    this.stack = [];
    this.hide();
    this.game.evening = !!r.evening;
    this.game.raceInfo = { mode: 'Rivalduell', stage: r.name };
    this.game.setup({ mode: 'race', level: r.level, carId: this.sel.carId, opponents: 1, laps: r.laps, weapons: true, rival: r });
    this.game.audio?.playMusic?.(r.level);
    this._swallow();
  }

  // Får bara anropas en gång per målgång: segern sparas här
  rivalResultScreen() {
    const r = this.rival, res = recordDuel(r.id, this.game.racer.position);
    recordLap(this.game.levelDef.id, this.game.racer.bestLap, this.game.carId, this.game.levelDef.layout ?? 1);
    if (res.won && !res.cars?.length) this.game.events.emit('podium', { won: true });
    const items = [];
    if (res.next) items.push({ label: `Nästa rival: ${res.next.name}`, select: () => { this.rival = res.next; this.startDuel(); } });
    items.push({ label: res.won ? 'Kör duellen igen' : 'Försök igen', select: () => this.startDuel() });
    items.push(...this._replayItem(() => scr));
    items.push({ label: 'Till startmenyn', select: () => this.home() });
    const scr = {
      title: res.all && res.first ? 'Alla rivaler slagna!' : res.won ? `Du slog ${r.name}!` : `${r.name} vann`,
      sub: `${this.game.levelDef.name} · ${CARS[this.game.carId].name}`,
      items,
      side: () => `<div class="card"><h3>Duell</h3>
        <p>${res.won ? (res.next ? `Nästa rival väntar: <b>${res.next.name}</b>.` : 'Det finns ingen kvar att slå. Du är snabbast.') : `”${r.line}”`}</p>
        <p>Total tid: <b>${formatTime(this.game.racer.finishTime) ?? '--'}</b></p>
        ${resultsTable(this.game.race.racers)}</div>`,
      onBack: () => this.home(),
      hint: 'Enter välj',
    };
    return this._withUnlocks(res.cars, scr);
  }

  cupScreen() {
    const prog = loadProgress();
    const saved = loadCupState();
    return {
      title: 'Mästerskap',
      items: [...(saved ? [{ label: `Fortsätt: ${saved.cup.name}, lopp ${saved.round + 1} av ${saved.cup.races.length}`, select: () => { this.cup = saved; this.sel.cup = saved.cup; this.sel.carId = saved.carId; this.sel.cls = CARS[saved.carId].cls; this.startCupRound(); } }] : []), ...CUPS.map((c) => {
        const open = isCupOpen(c.id, prog);
        return {
          label: `${c.name}${prog.won.includes(c.id) ? ' ★' : ''}${open ? '' : ' (låst)'}`,
          disabled: !open,
          select: () => { this.sel.cup = c; this.go(this.carScreen(() => this.startCup())); },
        };
      })],
      side: () => `<div class="card"><h3>Så funkar det</h3><p>Åtta bilar kör ${CUPS[0].races.length}–${CUPS[CUPS.length - 1].races.length} lopp. Poäng 10, 6, 4, 3, 2, 1. Du måste bli topp ${QUALIFY} i varje lopp och har tre försök på dig. Vinner du cupen öppnas nästa.</p>
        ${CUPS.map((c) => `<p><b>${c.name}</b>: ${c.races.map((id) => this._levelName(id)).join(', ')} · ${DIFF.find((d) => d[0] === c.difficulty)[1]}</p>`).join('')}</div>`,
      enter: () => this._demoBehind(),
      hint: '↑↓ välj cup · Enter · Esc tillbaka',
    };
  }

  optionsScreen() {
    const s = this.settings;
    const cyc = (arr, v, d) => arr[(arr.indexOf(v) + d + arr.length) % arr.length];
    const vol = () => this.game.audio?.getVolume?.() || null;
    const items = [
      { get label() { return `Svårighet: ${DIFF.find((d) => d[0] === s.difficulty)[1]}`; }, left: () => { s.difficulty = cyc(DIFF.map((d) => d[0]), s.difficulty, -1); }, right: () => { s.difficulty = cyc(DIFF.map((d) => d[0]), s.difficulty, 1); } },
      { get label() { return `Körhjälp: ${(ASSIST.find((a) => a[0] === s.assist) || ASSIST[1])[1]}`; }, left: () => { s.assist = cyc(ASSIST.map((a) => a[0]), s.assist, -1); this.game.setAssist(assistOf(s.assist)); }, right: () => { s.assist = cyc(ASSIST.map((a) => a[0]), s.assist, 1); this.game.setAssist(assistOf(s.assist)); } },
      { get label() { return `Varv: ${s.laps}`; }, left: () => { s.laps = Math.max(1, s.laps - 1); }, right: () => { s.laps = Math.min(9, s.laps + 1); } },
      { get label() { return `Motståndare: ${s.opponents}`; }, left: () => { s.opponents = Math.max(0, s.opponents - 1); }, right: () => { s.opponents = Math.min(7, s.opponents + 1); } },
      { get label() { return `Vapen: ${s.weapons ? 'På' : 'Av'}`; }, left: () => { s.weapons = !s.weapons; }, right: () => { s.weapons = !s.weapons; } },
      { get label() { return `Grafik: ${GFX.find((g) => g[0] === s.gfx)?.[1] ?? 'Auto'}`; }, left: () => { s.gfx = cyc(GFX.map((g) => g[0]), s.gfx, -1); this.game.setGraphics(s.gfx); }, right: () => { s.gfx = cyc(GFX.map((g) => g[0]), s.gfx, 1); this.game.setGraphics(s.gfx); } },
      { get label() { return `Skakning: ${s.shake !== false ? 'På' : 'Av'}`; }, left: () => { s.shake = s.shake === false; this.game.shakeOn = s.shake; }, right: () => { s.shake = s.shake === false; this.game.shakeOn = s.shake; } },
    ];
    if (vol()) {
      items.push({ get label() { return `Ljud: ${vol().muted ? 'Av' : 'På'}`; }, left: () => this.game.audio.mute(), right: () => this.game.audio.mute() });
      for (const [k, name] of [['music', 'Musik'], ['sfx', 'Ljudeffekter']]) {
        items.push({
          get label() { return `${name}: ${Math.round((vol()[k] ?? 1) * 10)}`; },
          left: () => this.game.audio.setVolume({ [k]: Math.max(0, (vol()[k] ?? 1) - 0.1) }),
          right: () => this.game.audio.setVolume({ [k]: Math.min(1, (vol()[k] ?? 1) + 0.1) }),
        });
      }
    }
    items.push({ label: 'Framsteg', select: () => this.go(this.progressScreen()) });
    items.push({ label: 'Om spelet', select: () => this.go(this.aboutScreen()) });
    items.push({ label: 'Klar', select: () => this.back() });
    for (const it of items) for (const f of ['left', 'right']) if (it[f]) { const fn = it[f]; it[f] = () => { fn(); saveSettings(s); }; }
    return { title: 'Inställningar', items, onBack: () => { saveSettings(s); this.back(); }, hint: '↑↓ välj · ◀▶ ändra · Esc klar' };
  }

  pauseScreen() {
    const stunt = this.game.mode === 'stunt', cup = this.flow === 'cup';
    // Mästerskapet har tre försök; en omstart från pausen får inte vara gratis, så den finns inte där
    const leaveCup = () => this.go(this.confirmScreen('Lämna mästerskapet?', 'Loppet räknas som ett försök. Ställningen sparas, och du kan fortsätta senare från cupmenyn.', () => {
      const c = this.cup;
      c.tries--;
      if (c.tries <= 0) { c.over = c.failed = true; clearCupState(); } else saveCupState(c);
      this.home();
    }, 'Ja, lämna'));
    return {
      title: 'Paus',
      items: [
        { label: 'Fortsätt', select: () => this.hide() },
        ...(cup ? [] : [{ label: stunt ? 'Börja om' : 'Starta om loppet', select: () => { this.hide(); this._restart(); } }]),
        ...(stunt ? [{ label: 'Nollställ stjärnorna', select: () => { this.game.stunt?.resetStars(); this.hide(); this._restart(); } }] : []),
        ...(this.flow === 'editor' ? [{ label: 'Till banbyggaren', select: () => this.openEditor() }] : []),
        { label: 'Till startmenyn', select: () => (cup && !this.game.race.racers?.find((r) => r.isPlayer)?.finished ? leaveCup() : this.home()) },
      ],
      onBack: () => this.hide(),
      onStart: () => this.hide(),
      hint: 'Esc fortsätt',
    };
  }

  resultScreen() {
    const g = this.game;
    const r = g.racer;
    const best = g.ghost?.bestTime;
    // Tidskörning: jämför bästa varvet med banans utmaningstid (en gång per målgång)
    const tt = g.mode === 'timetrial' ? applyTimeTrial(g.levelDef.id, r.bestLap) : null;
    if (tt?.beaten && !tt.cars?.length) g.events.emit('podium', { won: true }); // utmaningstiden slagen
    // Två spelare: vem av spelarna kom först, och båda placeringarna
    const r2 = g.p2?.racer;
    const pl = (x) => `${x.position}${ordinal(x.position)}`;
    const rec = recordLap(g.levelDef.id, r.bestLap, g.carId, g.levelDef.layout ?? 1);
    const nextItem = this.flow === 'editor' ? null : this._nextItem();
    const scr = {
      title: g.mode === 'timetrial' ? 'Tidskörning' : r2 ? `Spelare ${r2.position < r.position ? 2 : 1} vann!` : `${pl(r)} plats`,
      sub: r2 ? `${g.levelDef.name} · Spelare 1: ${pl(r)} · Spelare 2: ${pl(r2)}` : `${g.levelDef.name} · ${CARS[g.carId].name}`,
      items: [
        ...(nextItem ? [nextItem] : []),
        { label: 'Kör igen', select: () => { this.hide(); this._restart(); } },
        this.flow === 'editor' ? { label: 'Till banbyggaren', select: () => this.openEditor() } : { label: 'Byt bana', select: () => { this.stack = []; this.screen = null; const scr = this.trackScreen(() => (this.flow === 'timetrial' ? this.startTimeTrial() : this.startRace(this.flow === 'race2' ? 2 : 1))); scr.onBack = () => this.home(); this.go(scr, { replace: true }); } },
        ...this._replayItem(() => scr),
        { label: 'Till startmenyn', select: () => this.home() },
      ],
      side: () => `<div class="card"><h3>Resultat</h3>
        <p>Total tid: <b>${formatTime(r.finishTime) ?? '--'}</b></p>
        <p>Bästa varv: <b>${formatTime(r.bestLap) ?? '--'}</b>${rec.improved ? ' <span class="ok">nytt banrekord!</span>' : rec.best != null ? ` · rekord ${formatTime(rec.best)}` : ''}</p>
        ${best != null ? `<p>Spöke: <b>${formatTime(best)}</b></p>` : ''}
        ${tt?.challenge != null ? `<p>Utmaning: <b>${fmtChallenge(tt.challenge)}</b> · ${tt.beaten ? '<span class="ok">Slagen! ★</span>' : '<span class="no">Inte slagen</span>'}</p>` : ''}
        ${g.mode !== 'timetrial' ? resultsTable(g.race.racers) : ''}</div>`,
      onBack: () => this.home(),
      hint: 'Enter välj',
    };
    return this._withUnlocks(tt?.cars, scr);
  }

  // Resultatskärmens förstaval: det rimliga nästa steget. En rival som bor på banan och
  // inte är slagen, annars nästa bana du inte har rekord på, annars nästa i listan.
  _nextItem() {
    const id = this.game.levelDef.id;
    const st = loadRivals();
    const ri = RIVALS.findIndex((r) => r.level === id);
    if (ri >= 0 && isRivalOpen(ri, st) && !st.beaten.includes(RIVALS[ri].id)) {
      const r = RIVALS[ri];
      return { label: `Utmana ${r.name} här`, select: () => { this.flow = 'rival'; this.rival = r; this.startDuel(); } };
    }
    const ids = this.levels.map((l) => l.id), i = ids.indexOf(id);
    if (i < 0) return null;
    const rec = loadRecords();
    const order = [...ids.slice(i + 1), ...ids.slice(0, i)];
    const next = order.find((x) => !rec[x]) ?? order[0];
    if (!next) return null;
    const two = this.flow === 'race2', tt = this.flow === 'timetrial';
    return { label: `Nästa bana: ${this._levelName(next)}`, select: () => { this.sel.level = next; this.hide(); if (tt) this.startTimeTrial(); else this.startRace(two ? 2 : 1); } };
  }

  // --- Upplåsning: "UPPLÅST!" före resultatskärmen om något nytt öppnats ---
  _withUnlocks(newCars, scr) {
    if (!newCars?.length) return scr;
    const cont = () => { this.stack = []; this.go(scr, { replace: true }); };
    return {
      title: '<span class="unlocked">UPPLÅST!</span>',
      sub: newCars.length === 1 ? 'En ny bil i garaget' : `${newCars.length} nya bilar i garaget`,
      items: [{ label: 'Fortsätt', select: cont }],
      side: () => `<div class="unlockgrid">${newCars.map((id) => carCard(CARS[id], true)).join('')}</div>`,
      enter: () => this.game.events.emit('unlock'),
      onBack: cont,
      hint: 'Enter fortsätt',
    };
  }

  // --- Framsteg: cuper, bilar, tidsutmaningar; utvecklarläge och nollställning ---
  progressScreen() {
    const sum = () => progressSummary();
    const toggle = () => setDevAll(!sum().devAll);
    return {
      title: 'Framsteg',
      get sub() { const p = sum(); return `${p.carsUnlocked}/${p.carsTotal} bilar · ${p.cupsWon}/${p.cupsTotal} cuper`; },
      items: [
        ...(DEV_MODE ? [{ get label() { return `Utvecklarläge, lås upp allt: ${sum().devAll ? 'På' : 'Av'}`; }, select: () => { toggle(); this.render(); }, left: toggle, right: toggle }] : []),
        { label: 'Nollställ framsteg', select: () => this.go(this.confirmScreen('Nollställ?', 'Cuper, bilar, tidsutmaningar, banrekord och ett pågående mästerskap börjar om från början. Spökbilar och stuntstjärnor finns kvar.', () => { resetProgress(); resetRecords(); clearCupState(); this.back(); })) },
        { label: 'Tillbaka', select: () => this.back() },
      ],
      side: () => {
        const p = sum();
        const cups = CUPS.map((c) => `${p.won.includes(c.id) ? '★' : '☆'} ${c.name}`).join(' · ');
        const cls = CLASSES.map((k) => {
          const all = CAR_ORDER.filter((id) => CARS[id].cls === k);
          return `${k} <b>${all.filter((id) => p.cars.includes(id)).length}/${all.length}</b>`;
        }).join(' · ');
        const tt = Object.entries(CHALLENGE).map(([id, t]) => [p.ttLevels.includes(id) ? '★' : '☆', this._levelName(id), fmtChallenge(t), p.ttLevels.includes(id)]);
        return `<div class="card"><h3>Cuper ${p.cupsWon}/${p.cupsTotal}</h3><p>${cups}</p>
          <h3>Bilar ${p.carsUnlocked}/${p.carsTotal}</h3><p>${cls}</p>
          <h3>Tidsutmaningar ${p.ttBeaten}/${p.ttTotal}</h3>${table(tt)}
          <p class="meta">Vinn ett mästerskapslopp så låses en bil i klassen över din upp.</p></div>`;
      },
      hint: '↑↓ välj · Enter · Esc tillbaka',
    };
  }

  // Upphov och licenser. Hela licenstexterna följer med i licenser.txt.
  aboutScreen() {
    return {
      title: 'Om spelet',
      items: [{ label: 'Tillbaka', select: () => this.back() }],
      side: () => `<div class="card"><h3>ToyTorque</h3>
        <p>Radiostyrd racing av Pär Levander, Critero Consulting. Fri programvara under MIT-licensen.</p>
        <h3>Byggt med</h3>
        <p>three.js (MIT) och Rapier (Apache 2.0). Licenstexterna finns i filen licenser.txt bredvid spelet.</p></div>`,
      hint: 'Enter · Esc tillbaka',
    };
  }

  confirmScreen(title, text, yes, yesLabel = 'Ja, nollställ') {
    return {
      title,
      items: [{ label: 'Nej', select: () => this.back() }, { label: yesLabel, select: yes }],
      side: () => `<div class="card"><p>${text}</p></div>`,
      hint: 'Enter välj · Esc avbryt',
    };
  }

  // "Se repris": spela upp loppet och kom tillbaka till samma skärmobjekt
  // (cupResultScreen() får inte anropas igen, då räknas poängen två gånger)
  _replayItem(getScreen) {
    if (!this.game.canReplay) return [];
    return [{
      label: 'Se repris',
      select: () => {
        const scr = getScreen();
        const index = scr.items.filter((i) => !i.disabled).findIndex((i) => i.label === 'Se repris');
        const ok = this.game.startReplay(() => {
          this.stack = [];
          this.go(scr, { replace: true, index: Math.max(0, index) });
          this._swallow();
        });
        if (ok) { this.stack = []; this.hide(); this.game.input.queue.length = 0; }
      },
    }];
  }

  cupResultScreen() {
    const c = this.cup;
    recordLap(this.game.levelDef.id, this.game.racer.bestLap, this.game.carId, this.game.levelDef.layout ?? 1);
    const outcome = c.record(this.game.race.racers);
    if (outcome === 'done' || outcome === 'failed') this.game.events.emit('podium', { won: outcome === 'done' && c.won });
    const titles = { next: 'Vidare!', retry: 'Försök igen', failed: 'Utslagen', done: c.won ? `Du vann ${c.cup.name}!` : `${c.cup.name} klar` };
    const items = [];
    if (outcome === 'next') items.push({ label: `Nästa lopp: ${this._levelName(c.level)}`, select: () => this.startCupRound() });
    if (outcome === 'retry') items.push({ label: `Kör om (${c.tries} försök kvar)`, select: () => this.startCupRound() });
    items.push(...this._replayItem(() => scr));
    items.push({ label: 'Till startmenyn', select: () => this.home() });
    const scr = {
      title: titles[outcome],
      sub: outcome === 'retry' ? `Du måste bli topp ${QUALIFY} för att gå vidare` : outcome === 'done' || outcome === 'failed' ? c.cup.name : c.roundLabel,
      items,
      side: () => `<div class="card"><h3>Loppet</h3>${table(c.lastResult.map((r) => [`${r.position}${ordinal(r.position)}`, r.name, outcome === 'retry' || outcome === 'failed' ? '' : `+${r.points}`, r.isPlayer]))}
        <h3>Ställning</h3>${table(c.standings().map((r, i) => [`${i + 1}.`, r.name, `${r.points} p`, r.isPlayer]))}</div>`,
      onBack: () => this.home(),
      hint: 'Enter välj',
    };
    return this._withUnlocks(c.newCars, scr); // record() har körts en gång ovan
  }

  // --- Starta lopp --------------------------------------------------------------
  startRace(players = 1) {
    const s = this.settings;
    this.stack = [];
    this.hide();
    this.game.raceInfo = { mode: players === 2 ? 'Två spelare' : 'Enkelt lopp' };
    this._remember();
    this.game.setup({ mode: 'race', level: this.sel.level, carId: this.sel.carId, carId2: this.sel.carId2, players, opponents: s.opponents, difficulty: s.difficulty, laps: s.laps, weapons: s.weapons });
    this.game.audio?.playMusic?.(this.sel.level);
    this._swallow();
  }

  startTimeTrial() {
    this.stack = [];
    this.hide();
    this._remember();
    this.game.setup({ mode: 'timetrial', level: this.sel.level, carId: this.sel.carId, laps: this.settings.laps, weapons: false });
    this.game.audio?.playMusic?.(this.sel.level);
    this._swallow();
  }

  // --- Stuntläge ---
  startStunt() {
    this.stack = [];
    this.hide();
    this.game.setup({ mode: 'stunt', level: 'stuntarena', carId: this.sel.carId, weapons: false });
    this.game.audio?.playMusic?.('stuntarena');
    this._swallow();
  }

  startCup() {
    this.cup = new Championship(this.sel.cup, this.sel.carId);
    saveCupState(this.cup); // en omladdning mitt i första loppet ska också gå att fortsätta
    this.startCupRound();
  }

  startCupRound() {
    const c = this.cup;
    this.stack = [];
    this.hide();
    this.game.raceInfo = { mode: c.cup.name, stage: `${c.round + 1} / ${c.cup.races.length}` };
    this.game.setup({ mode: 'race', level: c.level, carId: c.carId, opponents: 7, difficulty: c.cup.difficulty, laps: c.cup.laps, weapons: true });
    this.game.audio?.playMusic?.(c.level);
    this._swallow();
  }

  // Samma bana igen: utan kamerasvepet, det är redan sett
  _restart() {
    const g = this.game;
    g.setup({ mode: g.mode, level: g.levelDef.id, carId: g.carId, laps: g.opts.laps, weapons: g.opts.weapons, players: g.opts.players, carId2: g.opts.carId2, rival: g.opts.rival, intro: 0 });
    this._swallow();
  }

  // Senaste bil och bana sparas, så att nästa "Enkelt lopp" börjar där
  _remember() {
    this.settings.lastCar = this.sel.carId;
    this.settings.lastLevel = this.sel.level;
    saveSettings(this.settings);
  }

  // --- Banbyggaren (src/editor) ---------------------------------------------------
  openEditor() {
    this.editor ||= new TrackEditor({
      onClose: () => { this.editor.close(); this.home(); },
      onRace: (level, mode) => {
        // Bilval först, sedan loppet på den egna banan
        this.editor.close();
        this.editorRun = { level, mode };
        this.flow = 'editor';
        this.stack = [];
        this.screen = null;
        const scr = this.carScreen(() => this.startEditorRace());
        scr.onBack = () => this.openEditor();
        this.go(scr);
      },
    });
    this.stack = [];
    this.screen = null;
    this.hide();
    this._demoBehind();
    this.game.paused = true; // bara stillbild bakom banbyggaren
    this.editor.open();
  }

  startEditorRace() {
    const s = this.settings, { level, mode } = this.editorRun;
    this.stack = [];
    this.hide();
    if (mode === 'timetrial') this.game.setup({ mode, level, carId: this.sel.carId, laps: s.laps, weapons: false });
    else this.game.setup({ mode: 'race', level, carId: this.sel.carId, opponents: s.opponents, difficulty: s.difficulty, laps: s.laps, weapons: s.weapons });
    this.game.audio?.playMusic?.(level.music);
    this._swallow();
  }

  // Knappen som startade loppet ska inte nå det nya loppet (setup kan ta tid)
  _swallow() {
    this.game.input.queue.length = 0; this.swallowUntil = performance.now() + 150;
    if (!this.settings.helpSeen) { this.settings.helpSeen = true; saveSettings(this.settings); }
  }

  _demoBehind() { if (this.game.mode !== 'demo') this.game.setup({ mode: 'demo', level: this._randomLevel() }); }

  _levelName(id) { return this.levels.find((l) => l.id === id)?.name ?? id; }
  _randomLevel() { return this.levels[Math.floor(Math.random() * this.levels.length)].id; }

  // --- Rita -----------------------------------------------------------------------
  render() {
    const s = this.screen;
    if (!s) return;
    const items = s.items;
    let k = -1;
    const rows = items.map((it) => {
      if (!it.disabled) k++;
      const on = !it.disabled && k === this.index;
      const arrows = it.left ? '<span class="arr">◀</span>' : '';
      const arrowsR = it.right ? '<span class="arr">▶</span>' : '';
      return `<li class="${on ? 'on' : ''}${it.disabled ? ' off' : ''}${it.locked ? ' locked' : ''}" data-i="${it.disabled ? -1 : k}">${on ? arrows : ''}${it.label}${on ? arrowsR : ''}</li>`;
    }).join('');
    const side = s.side ? s.side() : null;
    const q = (sel) => this.el.querySelector(sel);
    // Samma skärm som förra gången: byt bara det som ändrats. Att bygga om allt för varje
    // knapptryck ritar om loggan med sin skugga varje gång, och det märks som tröghet.
    const same = this._drawn === s && q('ul') && !!q('.sub') === !!s.sub && !!q('.side') === (side != null);
    const set = (el, html) => { if (el && el._h !== html) { el.innerHTML = html; el._h = html; return true; } return false; };
    let bind = true;
    if (same) {
      if (s.title !== 'LOGO') set(q('.logo'), s.title);
      set(q('.sub'), s.sub);
      bind = set(q('ul'), rows);
      set(q('.side'), side);
      set(q('.hintbar'), s.hint || '');
      this._hintShown = s.hint;
    } else {
      this.el.innerHTML = `
      <div class="panel">
        <div class="logo">${s.title === 'LOGO' ? LOGO_SVG : s.title}</div>
        ${s.sub ? `<div class="sub">${s.sub}</div>` : ''}
        <ul>${rows}</ul>
      </div>
      ${side != null ? `<div class="side">${side}</div>` : ''}
      <div class="hintbar">${s.hint || ''}</div>`;
      this._drawn = s;
      this._hintShown = s.hint;
      for (const [sel, html] of [['.logo', s.title], ['.sub', s.sub], ['ul', rows], ['.side', side], ['.hintbar', s.hint || '']]) { const el = q(sel); if (el) el._h = html; }
    }
    if (!bind) return;
    this.el.querySelectorAll('li[data-i]').forEach((li) => {
      const i = +li.dataset.i;
      if (i < 0) return;
      li.onmouseenter = () => { if (this.index !== i) { this.index = i; this.render(); this.screen.onMove?.(this.screen.items.filter((x) => !x.disabled)[i]); } };
      li.onclick = (ev) => {
        const it = this.screen.items.filter((x) => !x.disabled)[i];
        // Rader med ◀▶ stegas med klick: på en pil, eller på vänster eller höger halva av en rad som inte går att välja
        const arr = ev.target.closest?.('.arr');
        if ((it.left || it.right) && (arr || !it.select)) {
          const r = li.getBoundingClientRect();
          const back = arr ? arr === li.firstElementChild : ev.clientX < r.left + r.width / 2;
          const fn = back ? it.left : it.right;
          if (fn) { fn(); this.ui('move'); this.render(); }
          return;
        }
        this.ui('select'); it.select?.();
      };
    });
  }
}

// --- Kort och tabeller ------------------------------------------------------------
function bar(label, v, cls = '') {
  const pct = Math.round(Math.max(0.06, Math.min(1, v)) * 100);
  return `<div class="stat"><span>${label}</span><div class="bar ${cls}"><i style="width:${pct}%"></i></div></div>`;
}

function carCard(d, fresh = false) {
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

// Låst bil: vad som krävs för att låsa upp den
function lockedCard(d, hint) {
  if (d.secret) return `<div class="card lockedcard"><h3>🔒 ???</h3><p class="meta">${d.cls} · hemlig bil</p><p class="req">${hint}</p></div>`;
  return `<div class="card lockedcard"><h3>🔒 ${d.name}</h3>
    <p class="meta">${d.cls} · ${d.engine === 'Glow' ? 'Glow (nitro)' : 'El'} · ${d.drive}</p>
    <p class="req">${hint}</p>
    ${d.desc ? `<p class="desc">${d.desc}</p>` : ''}
    <p class="meta">${Math.round(d.topSpeed * 3.6)} km/h · 0–topp ${d.accTime.toFixed(1)} s · ${d.mass.toFixed(1)} kg</p></div>`;
}

function trackCard(l, menu) {
  const opp = menu.flow === 'race2' ? Math.min(6, menu.settings.opponents) : menu.settings.opponents; // delad skärm kör med högst sex
  const rec = loadRecords()[l.id];
  const record = rec && rec.layout === (l.layout ?? 1) ? `Rekord: <b>${formatTime(rec.lap)}</b>${rec.car && CARS[rec.car] ? ` med ${CARS[rec.car].name}` : ''}` : 'Inget rekord än';
  const diff = menu.flow === 'timetrial' ? '' : ` · ${DIFF.find((d) => d[0] === menu.settings.difficulty)[1].toLowerCase()}`;
  return `<div class="card"><h3>${l.name}</h3><p>${BLURB[l.id] ?? ''}</p><p class="meta">${menu.settings.laps} varv · ${opp} motståndare · vapen ${menu.settings.weapons ? 'på' : 'av'}${diff}</p><p class="meta">${record}</p></div>`;
}

function table(rows) {
  return `<table>${rows.map(([a, b, c, me]) => `<tr class="${me ? 'me' : ''}"><td>${a}</td><td>${b}</td><td>${c}</td></tr>`).join('')}</table>`;
}

function resultsTable(racers) {
  const sorted = [...racers].sort((a, b) => a.position - b.position);
  return table(sorted.map((r) => [`${r.position}${ordinal(r.position)}`, r.name, r.finished ? formatTime(r.finishTime) : '--', r.isPlayer]));
}

// Sparade inställningar rensas: okända värden faller tillbaka på standard
function loadSettings() {
  let raw;
  try { raw = JSON.parse(localStorage.getItem(SETTINGS_KEY)); } catch { return {}; }
  if (!raw || typeof raw !== 'object') return {};
  const out = {};
  const pick = (k, ok) => { if (ok.includes(raw[k])) out[k] = raw[k]; };
  pick('difficulty', DIFF.map((d) => d[0]));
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
function saveSettings(s) { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* inget sparande */ } }
