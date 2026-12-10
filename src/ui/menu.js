import { CARS, CAR_ORDER } from '../vehicle/carDefs.js';
import { CUPS, Championship, loadProgress, QUALIFY, saveCupState, loadCupState } from '../race/championship.js';
import { RIVALS, loadRivals, isRivalOpen } from '../race/rivals.js';
import { GarageWall } from './garageWall.js';
import { isCarUnlocked, isCupOpen, progressSummary } from '../race/progress.js';
import { loadStuntProgress } from '../stunt/stunt.js';
import { TrackEditor } from '../editor/editor.js';
import { PadNav } from '../input/padNav.js';
import { icon } from './icons.js';
import { LOGO_HTML, gridMove, DIFF, KEY_NAV, assistOf, loadSettings, saveSettings, realDifficulty } from './menuParts.js';
import * as Pk from './menuPick.js';
import * as R from './menuResults.js';
import * as O from './menuOptions.js';

// ---------------------------------------------------------------------------
// Menyerna: startmeny, bilval, banval, mästerskap, tidskörning, inställningar,
// paus och resultat. Bakom menyn går ett demolopp med filmkameror.
// Styrs med piltangenter/WASD, Enter och Esc, med musen, eller med handkontroll
// (styrkors, A, B, Start). Tangentbord och handkontroll går samma väg: _nav().
// ---------------------------------------------------------------------------

export class Menu {
  constructor(game) {
    this.game = game;
    this.levels = game.levels;
    this.settings = { difficulty: 'auto', laps: 3, opponents: 7, weapons: true, gfx: 'auto', assist: 'normal', ...loadSettings() }; // ny spelare: svårighet Auto, som börjar på Lätt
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
    this._device('keys');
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
    if (this.screen.grid && ['up', 'down', 'left', 'right'].includes(name)) {
      const j = gridMove(this.index, items.length, name);
      if (j !== this.index) { this.index = j; this.ui('move'); this.render(); this.screen.onMove?.(items[j]); }
      return;
    }
    if (name === 'up') { this.index = (this.index - 1 + items.length) % items.length; this.ui('move'); this.render(); this.screen.onMove?.(items[this.index]); }
    else if (name === 'down') { this.index = (this.index + 1) % items.length; this.ui('move'); this.render(); this.screen.onMove?.(items[this.index]); }
    else if (name === 'left') { if (cur?.left) { cur.left(); this.ui('move'); this.render(); } else if (this.screen.left) { this.screen.left(); this.ui('move'); } }
    else if (name === 'right') { if (cur?.right) { cur.right(); this.ui('move'); this.render(); } else if (this.screen.right) { this.screen.right(); this.ui('move'); } }
    else if (name === 'start' && this.screen.onStart) this.screen.onStart();
    else if (name === 'select' || name === 'start') { if (cur?.select) { this.ui('select'); cur.select(); } }
    else if (name === 'back') { if (this.screen.onBack) this.screen.onBack(); else if (this.stack.length) this.back(); }
  }

  // Hjälpraden längst ner visar knapparna på det som användes sist
  _device(dev) {
    if (this.device === dev) return;
    this.device = dev;
    if (this.open) this.render();
  }

  // Handkontrollens menykommandon går till den som har skärmen just nu. Utan
  // meny pausar Start loppet, via spelets vanliga knappväg.
  _padEvent(ev) {
    const g = this.game;
    if (this.editor?.isOpen) return;
    this._device('pad');
    if (this.wall?.isOpen) this.wall.nav(ev);
    else if (g.replaying && !g.replay?.background) g.replay?.nav(ev);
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
        // Loppet du just körde rullar som film bakom resultatet
        g.startReplay(null, { background: true });
      }
    }
  }

  // --- Skärmar ------------------------------------------------------------------
  mainScreen() {
    const self = this;
    return {
      title: 'LOGO', sub: 'Radiostyrd racing', grid: true,
      items: [
        { icon: 'flagga', color: 'rod', label: 'Enkelt lopp', name: 'Enkelt lopp', desc: 'Ett lopp mot datorförare på valfri bana, med vapen. Senaste bilen är redan vald.', select: () => { this.flow = 'race'; this._quickRace(); } },
        { icon: 'pokal', color: 'gul', calm: true, label: 'Mästerskap', name: 'Mästerskap', desc: 'Fyra cuper med flera lopp och poäng. Vinster låser upp bilar och nästa cup.', select: () => { this.flow = 'cup'; this.go(this.cupScreen()); } },
        { icon: 'duell', color: 'lila', get label() { return `Rivaler <small>${loadRivals().beaten.length}/${RIVALS.length}</small>`; }, name: 'Rivaler', desc: 'Dueller en mot en på rivalens hemmabana. Slå alla åtta.', select: () => { this.flow = 'rival'; this.go(this.rivalScreen()); } },
        { icon: 'tva', color: 'gron', label: 'Två spelare', name: 'Två spelare', desc: 'Delad skärm: WASD mot piltangenterna, eller två handkontroller.', select: () => { this.flow = 'race2'; this.go(this.carScreen(() => this.go(this.carScreen(() => this.go(this.trackScreen(() => this.startRace(2))), 2)))); } },
        { icon: 'klocka', color: 'orange', label: 'Tidskörning', name: 'Tidskörning', desc: 'Ensam mot klockan och ditt eget spöke. Slå banans utmaningstid så låses en bil upp.', select: () => { this.flow = 'timetrial'; this.go(this.carScreen(() => this.go(this.trackScreen(() => this.startTimeTrial())))); } },
        // --- Stuntläge: fri körning i Stuntarenan ---
        { icon: 'stjarna', color: 'bla', get label() { const p = loadStuntProgress(); return `Stuntarena <small>★ ${p.stars.length}/20${p.allStars ? ' · klar' : ''}</small>`; }, name: 'Stuntarena', desc: 'Fri körning i en arena med tjugo stjärnor att nå. Alla stjärnor ger en bil.', select: () => { this.flow = 'stunt'; this.go(this.carScreen(() => this.startStunt())); } },
        // Garaget: en vägg i en leksaksaffär med alla bilar i sina kartonger (ui/garageWall.js)
        { icon: 'garage', color: 'turkos', get label() { return `Garage <small>${progressSummary().carsUnlocked}/${CAR_ORDER.length}</small>`; }, name: 'Garage', desc: 'Alla bilar i sina kartonger, och vad som krävs för att låsa upp dem.', select: () => { (this.wall ||= new GarageWall(this.game)).open(this.sel, () => this.render()); } },
        { icon: 'penna', color: 'kartong-l', calm: true, label: 'Banbyggaren', name: 'Banbyggaren', desc: 'Rita en egen bana, spara den och kör den.', select: () => this.openEditor() },
        { icon: 'kugg', color: 'kartong-l', calm: true, label: 'Inställningar', name: 'Inställningar', desc: 'Svårighet, körhjälp, grafik, ljud och framsteg.', select: () => this.go(this.optionsScreen()) },
      ],
      // Ett kort som förklarar det markerade läget med en mening (startmenyn hade nio val utan förklaring)
      side: () => { const it = self.screen?.items?.[self.index]; return it?.desc ? `<div class="card"><h3>${it.name}</h3><p>${it.desc}</p></div>` : null; },
      onBack: () => {},
      enter: () => this._demoBehind(),
      // Webbläsaren släpper inte ljudet förrän spelaren tryckt på något; säg det i stället för att vara tyst
      get hint() { return self._audioWaiting() ? 'Tryck på valfri tangent för ljud · piltangenterna väljer · Enter starta' : 'Piltangenterna väljer · Enter starta'; },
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

  // --- Starta lopp --------------------------------------------------------------
  startRace(players = 1) {
    const s = this.settings;
    this.stack = [];
    this.hide();
    this.game.raceInfo = { mode: players === 2 ? 'Två spelare' : 'Enkelt lopp' };
    this._remember();
    this.game.setup({ mode: 'race', level: this.sel.level, carId: this.sel.carId, carId2: this.sel.carId2, players, opponents: s.opponents, difficulty: realDifficulty(s), laps: s.laps, weapons: s.weapons });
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
    else this.game.setup({ mode: 'race', level, carId: this.sel.carId, opponents: s.opponents, difficulty: realDifficulty(s), laps: s.laps, weapons: s.weapons });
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

  // --- Skärmar i egna filer: bil- och banval (ui/menuPick.js), resultat (ui/menuResults.js), inställningar och paus (ui/menuOptions.js) ---
  carScreen(next, player = 1) { return Pk.carScreen(this, next, player); }
  trackScreen(next) { return Pk.trackScreen(this, next); }
  _soon(screenOf, fn, wait = 220) { return Pk.soon(this, screenOf, fn, wait); }
  resultScreen() { return R.resultScreen(this); }
  rivalResultScreen() { return R.rivalResultScreen(this); }
  cupResultScreen() { return R.cupResultScreen(this); }
  _nextItem() { return R.nextItem(this); }
  _withUnlocks(newCars, scr) { return R.withUnlocks(this, newCars, scr); }
  _replayItem(getScreen) { return R.replayItem(this, getScreen); }
  optionsScreen() { return O.optionsScreen(this); }
  pauseScreen() { return O.pauseScreen(this); }
  aboutScreen() { return O.aboutScreen(this); }
  confirmScreen(...a) { return O.confirmScreen(this, ...a); }

  // Hjälpraden med handkontrollens knappar när den användes sist
  _hint(s) {
    const h = s.hint || '';
    if (this.device !== 'pad') return h;
    return h.replace(/↑↓/g, 'Styrkors').replace(/◀▶/g, 'vänster/höger').replace(/Enter/g, 'A').replace(/Esc/g, 'B');
  }

  // --- Rita -----------------------------------------------------------------------
  render() {
    const s = this.screen;
    if (!s) return;
    const items = s.items;
    let k = -1;
    const rows = items.map((it) => {
      if (!it.disabled) k++;
      const on = !it.disabled && k === this.index;
      const arrows = it.left ? '<span class="arr l">◀</span>' : '';
      const arrowsR = it.right ? '<span class="arr">▶</span>' : '';
      const ik = it.icon ? `<span class="ik">${icon(it.icon)}</span>` : it.locked ? `<span class="ik">${icon('las')}</span>` : '';
      return `<li class="${on ? 'on' : ''}${it.disabled ? ' off' : ''}${it.locked ? ' locked' : ''}${it.calm ? ' lugn' : ''}"${it.color ? ` style="--c:var(--${it.color})"` : ''} data-i="${it.disabled ? -1 : k}">${ik}${on ? arrows : ''}<span class="txt">${it.label}</span>${on ? arrowsR : ''}</li>`;
    }).join('');
    // Startmenyn är ett rutnät av etiketter; långa listor (banvalet, inställningarna) packas tätare
    const ulCls = s.grid ? 'grid' : items.length > 9 ? 'many' : '';
    const side = s.side ? s.side() : null;
    const q = (sel) => this.el.querySelector(sel);
    // Samma skärm som förra gången: byt bara det som ändrats. Att bygga om allt för varje
    // knapptryck ritar om loggan med sin skugga varje gång, och det märks som tröghet.
    const same = this._drawn === s && q('ul') && q('ul').className === ulCls && !!q('.sub') === !!s.sub && !!q('.side') === (side != null);
    const set = (el, html) => { if (el && el._h !== html) { el.innerHTML = html; el._h = html; return true; } return false; };
    let bind = true;
    if (same) {
      if (s.title !== 'LOGO') set(q('.logo'), s.title);
      set(q('.sub'), s.sub);
      bind = set(q('ul'), rows);
      set(q('.side'), side);
      set(q('.hintbar'), this._hint(s));
      this._hintShown = s.hint;
    } else {
      this.el.innerHTML = `
      <div class="panel well">
        <div class="logo">${s.title === 'LOGO' ? LOGO_HTML : s.title}</div>
        ${s.sub ? `<div class="sub">${s.sub}</div>` : ''}
        <ul class="${ulCls}">${rows}</ul>
      </div>
      ${side != null ? `<div class="side">${side}</div>` : ''}
      <div class="hintbar">${this._hint(s)}</div>`;
      this._drawn = s;
      this._hintShown = s.hint;
      for (const [sel, html] of [['.logo', s.title], ['.sub', s.sub], ['ul', rows], ['.side', side], ['.hintbar', this._hint(s)]]) { const el = q(sel); if (el) el._h = html; }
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
          const back = arr ? arr.classList.contains('l') : ev.clientX < r.left + r.width / 2;
          const fn = back ? it.left : it.right;
          if (fn) { fn(); this.ui('move'); this.render(); }
          return;
        }
        this.ui('select'); it.select?.();
      };
    });
  }
}
