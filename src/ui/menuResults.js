import { CARS } from '../vehicle/carDefs.js';
import { QUALIFY } from '../race/championship.js';
import { loadRecords, recordLap } from '../race/records.js';
import { RIVALS, loadRivals, isRivalOpen, recordDuel } from '../race/rivals.js';
import { formatTime, ordinal } from './hud.js';
import { applyTimeTrial, fmt as fmtChallenge } from '../race/progress.js';
import { carCard, table, resultsTable, autoDifficulty, saveSettings } from './menuParts.js';

// ---------------------------------------------------------------------------
// Skärmarna efter målgång: resultat, cupresultat, duellresultat, UPPLÅST!,
// "nästa"-raden och reprisvalet. Varje funktion tar menyn och ger ett
// skärmobjekt; Menu har tunna metoder som pekar hit.
// ---------------------------------------------------------------------------

// Får bara anropas en gång per målgång: segern sparas här
export function rivalResultScreen(menu) {
  const r = menu.rival, res = recordDuel(r.id, menu.game.racer.position);
  recordLap(menu.game.levelDef.id, menu.game.racer.bestLap, menu.game.carId, menu.game.levelDef.layout ?? 1);
  if (res.won && !res.cars?.length) menu.game.events.emit('podium', { won: true });
  const items = [];
  if (res.next) items.push({ label: `Nästa rival: ${res.next.name}`, select: () => { menu.rival = res.next; menu.startDuel(); } });
  items.push({ label: res.won ? 'Kör duellen igen' : 'Försök igen', select: () => menu.startDuel() });
  items.push(...menu._replayItem(() => scr));
  items.push({ label: 'Till startmenyn', select: () => menu.home() });
  const scr = {
    title: res.all && res.first ? 'Alla rivaler slagna!' : res.won ? `Du slog ${r.name}!` : `${r.name} vann`,
    sub: `${menu.game.levelDef.name} · ${CARS[menu.game.carId].name}`,
    items,
    side: () => `<div class="card"><h3>Duell</h3>
      <p>${res.won ? (res.next ? `Nästa rival väntar: <b>${res.next.name}</b>.` : 'Det finns ingen kvar att slå. Du är snabbast.') : `”${r.line}”`}</p>
      <p>Total tid: <b>${formatTime(menu.game.racer.finishTime) ?? '--'}</b></p>
      ${resultsTable(menu.game.race.racers)}</div>`,
    onBack: () => menu.home(),
    hint: 'Enter välj',
  };
  return menu._withUnlocks(res.cars, scr);
}

export function resultScreen(menu) {
  const g = menu.game;
  const r = g.racer;
  const best = g.ghost?.bestTime;
  // Tidskörning: jämför bästa varvet med banans utmaningstid (en gång per målgång)
  const tt = g.mode === 'timetrial' ? applyTimeTrial(g.levelDef.id, r.bestLap) : null;
  if (tt?.beaten && !tt.cars?.length) g.events.emit('podium', { won: true }); // utmaningstiden slagen
  // Två spelare: vem av spelarna kom först, och båda placeringarna
  const r2 = g.p2?.racer;
  const pl = (x) => `${x.position}${ordinal(x.position)}`;
  const rec = recordLap(g.levelDef.id, r.bestLap, g.carId, g.levelDef.layout ?? 1);
  // Svårighet Auto följer utfallet i enkla lopp: klar seger = ingen annan i mål när resultatet visas
  let shift = 0;
  if (menu.flow === 'race' && g.mode === 'race' && !r2) {
    const others = g.race.racers.filter((x) => x !== r);
    shift = autoDifficulty(menu.settings, { position: r.position, field: g.race.racers.length, clearWin: !others.some((x) => x.finished) });
    saveSettings(menu.settings);
  }
  const nextItem = menu.flow === 'editor' ? null : menu._nextItem();
  const scr = {
    title: g.mode === 'timetrial' ? 'Tidskörning' : r2 ? `Spelare ${r2.position < r.position ? 2 : 1} vann!` : `${pl(r)} plats`,
    sub: r2 ? `${g.levelDef.name} · Spelare 1: ${pl(r)} · Spelare 2: ${pl(r2)}` : `${g.levelDef.name} · ${CARS[g.carId].name}`,
    items: [
      ...(nextItem ? [nextItem] : []),
      { label: 'Kör igen', select: () => { menu.hide(); menu._restart(); } },
      menu.flow === 'editor' ? { label: 'Till banbyggaren', select: () => menu.openEditor() } : { label: 'Byt bana', select: () => { menu.stack = []; menu.screen = null; const scr = menu.trackScreen(() => (menu.flow === 'timetrial' ? menu.startTimeTrial() : menu.startRace(menu.flow === 'race2' ? 2 : 1))); scr.onBack = () => menu.home(); menu.go(scr, { replace: true }); } },
      ...menu._replayItem(() => scr),
      { label: 'Till startmenyn', select: () => menu.home() },
    ],
    side: () => `<div class="card"><h3>Resultat</h3>
      <p>Total tid: <b>${formatTime(r.finishTime) ?? '--'}</b></p>
      <p>Bästa varv: <b>${formatTime(r.bestLap) ?? '--'}</b>${rec.improved ? ' <span class="ok">nytt banrekord!</span>' : rec.best != null ? ` · rekord ${formatTime(rec.best)}` : ''}</p>
      ${best != null ? `<p>Spöke: <b>${formatTime(best)}</b></p>` : ''}
      ${tt?.challenge != null ? `<p>Utmaning: <b>${fmtChallenge(tt.challenge)}</b> · ${tt.beaten ? '<span class="ok">Slagen! ★</span>' : '<span class="no">Inte slagen</span>'}</p>` : ''}
      ${shift ? `<p>${shift > 0 ? 'Det där gick lätt. Datorförarna blir lite snabbare nästa lopp.' : 'Datorförarna tar det lite lugnare nästa lopp.'}</p>` : ''}
      ${g.mode !== 'timetrial' ? resultsTable(g.race.racers) : ''}</div>`,
    onBack: () => menu.home(),
    hint: 'Enter välj',
  };
  return menu._withUnlocks(tt?.cars, scr);
}

// Resultatskärmens förstaval: det rimliga nästa steget. En rival som bor på banan och
// inte är slagen, annars nästa bana du inte har rekord på, annars nästa i listan.
export function nextItem(menu) {
  const id = menu.game.levelDef.id;
  const st = loadRivals();
  const ri = RIVALS.findIndex((r) => r.level === id);
  if (ri >= 0 && isRivalOpen(ri, st) && !st.beaten.includes(RIVALS[ri].id)) {
    const r = RIVALS[ri];
    return { label: `Utmana ${r.name} här`, select: () => { menu.flow = 'rival'; menu.rival = r; menu.startDuel(); } };
  }
  const ids = menu.levels.map((l) => l.id), i = ids.indexOf(id);
  if (i < 0) return null;
  const rec = loadRecords();
  const order = [...ids.slice(i + 1), ...ids.slice(0, i)];
  const next = order.find((x) => !rec[x]) ?? order[0];
  if (!next) return null;
  const two = menu.flow === 'race2', tt = menu.flow === 'timetrial';
  return { label: `Nästa bana: ${menu._levelName(next)}`, select: () => { menu.sel.level = next; menu.hide(); if (tt) menu.startTimeTrial(); else menu.startRace(two ? 2 : 1); } };
}

// --- Upplåsning: "UPPLÅST!" före resultatskärmen om något nytt öppnats ---
export function withUnlocks(menu, newCars, scr) {
  if (!newCars?.length) return scr;
  const cont = () => { menu.stack = []; menu.go(scr, { replace: true }); };
  return {
    title: '<span class="unlocked">UPPLÅST!</span>',
    sub: newCars.length === 1 ? 'En ny bil i garaget' : `${newCars.length} nya bilar i garaget`,
    items: [{ label: 'Fortsätt', select: cont }],
    side: () => `<div class="unlockgrid">${newCars.map((id) => carCard(CARS[id], true)).join('')}</div>`,
    enter: () => menu.game.events.emit('unlock'),
    onBack: cont,
    hint: 'Enter fortsätt',
  };
}

// "Se repris": spela upp loppet och kom tillbaka till samma skärmobjekt
// (cupResultScreen() får inte anropas igen, då räknas poängen två gånger)
export function replayItem(menu, getScreen) {
  if (!menu.game.canReplay) return [];
  return [{
    label: 'Se repris',
    select: () => {
      const scr = getScreen();
      const index = scr.items.filter((i) => !i.disabled).findIndex((i) => i.label === 'Se repris');
      const ok = menu.game.startReplay(() => {
        menu.stack = [];
        menu.go(scr, { replace: true, index: Math.max(0, index) });
        menu._swallow();
        menu.game.startReplay(null, { background: true }); // tillbaka på resultatet: filmen rullar vidare bakom
      });
      if (ok) { menu.stack = []; menu.hide(); menu.game.input.queue.length = 0; }
    },
  }];
}

export function cupResultScreen(menu) {
  const c = menu.cup;
  recordLap(menu.game.levelDef.id, menu.game.racer.bestLap, menu.game.carId, menu.game.levelDef.layout ?? 1);
  const outcome = c.record(menu.game.race.racers);
  if (outcome === 'done' || outcome === 'failed') menu.game.events.emit('podium', { won: outcome === 'done' && c.won });
  const titles = { next: 'Vidare!', retry: 'Försök igen', failed: 'Utslagen', done: c.won ? `Du vann ${c.cup.name}!` : `${c.cup.name} klar` };
  const items = [];
  if (outcome === 'next') items.push({ label: `Nästa lopp: ${menu._levelName(c.level)}`, select: () => menu.startCupRound() });
  if (outcome === 'retry') items.push({ label: `Kör om (${c.tries} försök kvar)`, select: () => menu.startCupRound() });
  items.push(...menu._replayItem(() => scr));
  items.push({ label: 'Till startmenyn', select: () => menu.home() });
  const scr = {
    title: titles[outcome],
    sub: outcome === 'retry' ? `Du måste bli topp ${QUALIFY} för att gå vidare` : outcome === 'done' || outcome === 'failed' ? c.cup.name : c.roundLabel,
    items,
    side: () => `<div class="card"><h3>Loppet</h3>${table(c.lastResult.map((r) => [`${r.position}${ordinal(r.position)}`, r.name, outcome === 'retry' || outcome === 'failed' ? '' : `+${r.points}`, r.isPlayer]))}
      <h3>Ställning</h3>${table(c.standings().map((r, i) => [`${i + 1}.`, r.name, `${r.points} p`, r.isPlayer]))}</div>`,
    onBack: () => menu.home(),
    hint: 'Enter välj',
  };
  return menu._withUnlocks(c.newCars, scr); // record() har körts en gång ovan
}
