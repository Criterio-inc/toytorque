import { CARS, CAR_ORDER } from '../vehicle/carDefs.js';
import { CUPS, saveCupState, clearCupState } from '../race/championship.js';
import { resetRecords } from '../race/records.js';
import { progressSummary, setDevAll, resetProgress, CHALLENGE, fmt as fmtChallenge } from '../race/progress.js';
import { CLASSES, DEV_MODE, DIFF, GFX, ASSIST, assistOf, table, saveSettings } from './menuParts.js';

// ---------------------------------------------------------------------------
// Inställningar, framsteg, Om spelet, bekräftelsefrågan och pausen. Varje
// funktion tar menyn och ger ett skärmobjekt; Menu har tunna metoder som pekar hit.
// ---------------------------------------------------------------------------

export function optionsScreen(menu) {
  const s = menu.settings;
  const cyc = (arr, v, d) => arr[(arr.indexOf(v) + d + arr.length) % arr.length];
  const vol = () => menu.game.audio?.getVolume?.() || null;
  const items = [
    { get label() { return `Svårighet: ${DIFF.find((d) => d[0] === s.difficulty)[1]}`; }, left: () => { s.difficulty = cyc(DIFF.map((d) => d[0]), s.difficulty, -1); }, right: () => { s.difficulty = cyc(DIFF.map((d) => d[0]), s.difficulty, 1); } },
    { get label() { return `Körhjälp: ${(ASSIST.find((a) => a[0] === s.assist) || ASSIST[1])[1]}`; }, left: () => { s.assist = cyc(ASSIST.map((a) => a[0]), s.assist, -1); menu.game.setAssist(assistOf(s.assist)); }, right: () => { s.assist = cyc(ASSIST.map((a) => a[0]), s.assist, 1); menu.game.setAssist(assistOf(s.assist)); } },
    { get label() { return `Varv: ${s.laps}`; }, left: () => { s.laps = Math.max(1, s.laps - 1); }, right: () => { s.laps = Math.min(9, s.laps + 1); } },
    { get label() { return `Motståndare: ${s.opponents}`; }, left: () => { s.opponents = Math.max(0, s.opponents - 1); }, right: () => { s.opponents = Math.min(7, s.opponents + 1); } },
    { get label() { return `Vapen: ${s.weapons ? 'På' : 'Av'}`; }, left: () => { s.weapons = !s.weapons; }, right: () => { s.weapons = !s.weapons; } },
    { get label() { return `Grafik: ${GFX.find((g) => g[0] === s.gfx)?.[1] ?? 'Auto'}`; }, left: () => { s.gfx = cyc(GFX.map((g) => g[0]), s.gfx, -1); menu.game.setGraphics(s.gfx); }, right: () => { s.gfx = cyc(GFX.map((g) => g[0]), s.gfx, 1); menu.game.setGraphics(s.gfx); } },
    { get label() { return `Skakning: ${s.shake !== false ? 'På' : 'Av'}`; }, left: () => { s.shake = s.shake === false; menu.game.shakeOn = s.shake; }, right: () => { s.shake = s.shake === false; menu.game.shakeOn = s.shake; } },
  ];
  if (vol()) {
    items.push({ get label() { return `Ljud: ${vol().muted ? 'Av' : 'På'}`; }, left: () => menu.game.audio.mute(), right: () => menu.game.audio.mute() });
    for (const [k, name] of [['music', 'Musik'], ['sfx', 'Ljudeffekter']]) {
      items.push({
        get label() { return `${name}: ${Math.round((vol()[k] ?? 1) * 10)}`; },
        left: () => menu.game.audio.setVolume({ [k]: Math.max(0, (vol()[k] ?? 1) - 0.1) }),
        right: () => menu.game.audio.setVolume({ [k]: Math.min(1, (vol()[k] ?? 1) + 0.1) }),
      });
    }
  }
  items.push({ label: 'Framsteg', select: () => menu.go(menu.progressScreen()) });
  items.push({ label: 'Om spelet', select: () => menu.go(menu.aboutScreen()) });
  items.push({ label: 'Klar', select: () => menu.back() });
  for (const it of items) for (const f of ['left', 'right']) if (it[f]) { const fn = it[f]; it[f] = () => { fn(); saveSettings(s); }; }
  return { title: 'Inställningar', items, onBack: () => { saveSettings(s); menu.back(); }, hint: '↑↓ välj · ◀▶ ändra · Esc klar' };
}

export function pauseScreen(menu) {
  const stunt = menu.game.mode === 'stunt', cup = menu.flow === 'cup';
  // Mästerskapet har tre försök; en omstart från pausen får inte vara gratis, så den finns inte där
  const leaveCup = () => menu.go(menu.confirmScreen('Lämna mästerskapet?', 'Loppet räknas som ett försök. Ställningen sparas, och du kan fortsätta senare från cupmenyn.', () => {
    const c = menu.cup;
    c.tries--;
    if (c.tries <= 0) { c.over = c.failed = true; clearCupState(); } else saveCupState(c);
    menu.home();
  }, 'Ja, lämna'));
  return {
    title: 'Paus',
    items: [
      { label: 'Fortsätt', select: () => menu.hide() },
      ...(cup ? [] : [{ label: stunt ? 'Börja om' : 'Starta om loppet', select: () => { menu.hide(); menu._restart(); } }]),
      ...(stunt ? [{ label: 'Nollställ stjärnorna', select: () => { menu.game.stunt?.resetStars(); menu.hide(); menu._restart(); } }] : []),
      ...(menu.flow === 'editor' ? [{ label: 'Till banbyggaren', select: () => menu.openEditor() }] : []),
      { label: 'Till startmenyn', select: () => (cup && !menu.game.race.racers?.find((r) => r.isPlayer)?.finished ? leaveCup() : menu.home()) },
    ],
    onBack: () => menu.hide(),
    onStart: () => menu.hide(),
    hint: 'Esc fortsätt',
  };
}

// --- Framsteg: cuper, bilar, tidsutmaningar; utvecklarläge och nollställning ---
export function progressScreen(menu) {
  const sum = () => progressSummary();
  const toggle = () => setDevAll(!sum().devAll);
  return {
    title: 'Framsteg',
    get sub() { const p = sum(); return `${p.carsUnlocked}/${p.carsTotal} bilar · ${p.cupsWon}/${p.cupsTotal} cuper`; },
    items: [
      ...(DEV_MODE ? [{ get label() { return `Utvecklarläge, lås upp allt: ${sum().devAll ? 'På' : 'Av'}`; }, select: () => { toggle(); menu.render(); }, left: toggle, right: toggle }] : []),
      { label: 'Nollställ framsteg', select: () => menu.go(menu.confirmScreen('Nollställ?', 'Cuper, bilar, tidsutmaningar, banrekord och ett pågående mästerskap börjar om från början. Spökbilar och stuntstjärnor finns kvar.', () => { resetProgress(); resetRecords(); clearCupState(); menu.back(); })) },
      { label: 'Tillbaka', select: () => menu.back() },
    ],
    side: () => {
      const p = sum();
      const cups = CUPS.map((c) => `${p.won.includes(c.id) ? '★' : '☆'} ${c.name}`).join(' · ');
      const cls = CLASSES.map((k) => {
        const all = CAR_ORDER.filter((id) => CARS[id].cls === k);
        return `${k} <b>${all.filter((id) => p.cars.includes(id)).length}/${all.length}</b>`;
      }).join(' · ');
      const tt = Object.entries(CHALLENGE).map(([id, t]) => [p.ttLevels.includes(id) ? '★' : '☆', menu._levelName(id), fmtChallenge(t), p.ttLevels.includes(id)]);
      return `<div class="card"><h3>Cuper ${p.cupsWon}/${p.cupsTotal}</h3><p>${cups}</p>
        <h3>Bilar ${p.carsUnlocked}/${p.carsTotal}</h3><p>${cls}</p>
        <h3>Tidsutmaningar ${p.ttBeaten}/${p.ttTotal}</h3>${table(tt)}
        <p class="meta">Vinn ett mästerskapslopp så låses en bil i klassen över din upp.</p></div>`;
    },
    hint: '↑↓ välj · Enter · Esc tillbaka',
  };
}

// Upphov och licenser. Hela licenstexterna följer med i licenser.txt.
export function aboutScreen(menu) {
  return {
    title: 'Om spelet',
    items: [{ label: 'Tillbaka', select: () => menu.back() }],
    side: () => `<div class="card"><h3>ToyTorque</h3>
      <p>Radiostyrd racing av Pär Levander, Critero Consulting. Fri programvara under MIT-licensen.</p>
      <h3>Byggt med</h3>
      <p>three.js (MIT) och Rapier (Apache 2.0). Licenstexterna finns i filen licenser.txt bredvid spelet.</p></div>`,
    hint: 'Enter · Esc tillbaka',
  };
}

export function confirmScreen(menu, title, text, yes, yesLabel = 'Ja, nollställ') {
  return {
    title,
    items: [{ label: 'Nej', select: () => menu.back() }, { label: yesLabel, select: yes }],
    side: () => `<div class="card"><p>${text}</p></div>`,
    hint: 'Enter välj · Esc avbryt',
  };
}
