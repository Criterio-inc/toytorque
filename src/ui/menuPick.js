import { GarageWall } from './garageWall.js';
import { DIFF, trackCard, saveSettings } from './menuParts.js';

// ---------------------------------------------------------------------------
// Bilvalet (bilhyllan) och banvalet med förhandsvisning bakom menyn. Varje
// funktion tar menyn och ger ett skärmobjekt; Menu har tunna metoder som pekar hit.
// ---------------------------------------------------------------------------

// Bilvalet inför ett lopp görs vid bilhyllan (ui/garageWall.js). Skärmen här under är
// tom: den finns för att Esc från nästa skärm ska leda tillbaka till hyllan.
export function carScreen(menu, next, player = 1) {
  const scr = {
    title: 'Välj bil', items: [], hint: '',
    enter: () => {
      menu.render();
      (menu.wall ||= new GarageWall(menu.game)).open(menu.sel, () => { if (menu.screen === scr) (scr.onBack ? scr.onBack() : menu.back()); }, {
        key: player === 2 ? 'carId2' : 'carId',
        title: player === 2 ? 'SPELARE 2: VÄLJ BIL' : menu.flow === 'race2' ? 'SPELARE 1: VÄLJ BIL' : 'VÄLJ BIL',
        note: player === 2 ? 'Spelare 2 kör med piltangenterna eller den andra handkontrollen: höger Shift skjuter, komma ger turbo, N spolar tillbaka, punkt sätter tillbaka på vägen'
          : menu.flow === 'race2' ? 'Spelare 1 kör med WASD eller den första handkontrollen: mellanslag skjuter, Q ger turbo, B spolar tillbaka, R sätter tillbaka på vägen' : '',
        onPick: () => next(),
      });
    },
  };
  return scr;
}

// Förhandsvisningen bakom menyn bygger om hela banan, vilket tar en stund. Den
// väntar därför tills markeringen stått still en kort stund, så att det går
// fort att bläddra. Har spelaren hunnit lämna skärmen görs ingenting.
export function soon(menu, screenOf, fn, wait = 220) {
  clearTimeout(menu._pv);
  menu._pv = setTimeout(() => { if (menu.screen === screenOf()) fn(); }, wait);
}

export function trackScreen(menu, next) {
  // Att bygga en bana tar upp till en halv sekund och fryser allt under tiden. Banan bakom
  // byts därför först när markeringen stått still en god stund, och inte om den redan visas.
  const preview = () => menu._soon(() => scr, () => {
    const g = menu.game;
    if (g.mode === 'demo' && g.levelDef.id === menu.sel.level && !!g.level?.level?.night === !!(g.evening && g.levelDef.evening)) return;
    g.setup({ mode: 'demo', level: menu.sel.level, carId: menu.sel.carId });
  }, 650);
  const dusk = () => !!menu.game.evening;
  const self = menu;
  const cycDiff = (d) => { const ids = DIFF.map((x) => x[0]); return ids[(ids.indexOf(self.settings.difficulty) + d + ids.length) % ids.length]; };
  const scr = {
    title: 'Välj bana',
    // Banor med kvällsvariant växlas med ◀▶; valet sparas och gäller alla lägen
    items: [...menu.levels.map((l) => {
      const item = { get label() { return `${l.name}${l.evening ? (dusk() ? ' · kväll' : ' · dag') : ''}`; }, id: l.id, select: () => next() };
      if (l.evening) item.left = item.right = () => { menu.settings.evening = menu.game.evening = !dusk(); saveSettings(menu.settings); preview(); };
      return item;
    }),
    // Svårigheten går att ändra på vägen in i loppet, inte bara under Inställningar
    ...(menu.flow === 'timetrial' ? [] : [{
      get label() { return `Svårighet: ${DIFF.find((d) => d[0] === self.settings.difficulty)[1]}`; },
      left: () => { self.settings.difficulty = cycDiff(-1); saveSettings(self.settings); },
      right: () => { self.settings.difficulty = cycDiff(1); saveSettings(self.settings); },
    }])],
    side: () => trackCard(menu.levels.find((l) => l.id === menu.sel.level), menu),
    enter: () => {
      menu.index = Math.max(0, menu.levels.findIndex((l) => l.id === menu.sel.level));
      menu.render();
      preview();
    },
    onMove: (item) => { if (item.id) { menu.sel.level = item.id; preview(); } menu.render(); },
    // Bara banor med kvällsvariant har pilarna
    get hint() { return self.levels.find((l) => l.id === self.sel.level)?.evening ? '↑↓ bana · ◀▶ dag eller kväll · Enter kör · Esc tillbaka' : '↑↓ bana · Enter kör · Esc tillbaka'; },
  };
  return scr;
}
