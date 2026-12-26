import RAPIER from '@dimforge/rapier3d-compat';
import { Game } from './core/game.js';
import { kitchen } from './level/kitchen.js';
import { vaningen } from './level/vaningen.js';
import { saluhallen } from './level/saluhallen.js';
import { ormen } from './level/ormen.js';
import { granden } from './level/granden.js';
import { verkstaden } from './level/verkstaden.js';
import { varvet } from './level/varvet.js';
import { lagret } from './level/lagret.js';
import { spokstaden } from './level/spokstaden.js';
import { kryssaren } from './level/kryssaren.js';
import { tradgarden } from './level/tradgarden.js';
import { leksaksaffaren } from './level/leksaksaffaren.js';
import { museet } from './level/museet.js';
import { kvarteret } from './level/kvarteret.js';
import { skejtparken } from './level/skejtparken.js';
import { supermarket } from './level/supermarket.js';
import { stuntarena } from './level/stuntarena.js';
import { provbana } from './level/provbana.js';
import { angen } from './level/angen.js';
import { CARS } from './vehicle/carDefs.js';
import { Menu } from './ui/menu.js';
import { attachAudio } from './audio/audio.js';

// ---------------------------------------------------------------------------
// ToyTorque: start. Spelet öppnar startmenyn. För snabbtest kan ett lopp startas
// direkt med ?level=<nivåns id> (och ?car=, ?ai=0..7, ?diff=easy|normal|hard).
// ?level=stuntarena startar stuntläget direkt.
// ---------------------------------------------------------------------------

// Går starten fel (ingen WebGL, fysikmotorn laddar inte) stod "laddar" kvar för
// evigt utan förklaring. Nu byts texten mot ett besked, och felet loggas.
const loading = document.getElementById('loading');
const startFailed = (err) => {
  console.error('ToyTorque kunde inte starta:', err);
  loading.textContent = 'Spelet behöver WebGL. Prova Chrome, Safari eller Firefox med grafikacceleration på.';
  loading.style.textAlign = 'center';
  loading.style.padding = '0 8vw';
};

let game;
try {
  await RAPIER.init();
} catch (err) {
  startFailed(err);
  throw err;
}

const LEVELS = [lagret, kitchen, vaningen, saluhallen, ormen, granden, verkstaden, varvet, spokstaden, kryssaren, tradgarden, leksaksaffaren, museet, kvarteret, supermarket, skejtparken];
const params = new URLSearchParams(location.search);
const carId = CARS[params.get('car')] ? params.get('car') : 'rasket';
// Provbanan för höjdmotorn finns bara i dev-läge (?level=provbana)
const DEV_LEVELS = import.meta.env.DEV ? [provbana, angen] : [];
const level = [...LEVELS, ...DEV_LEVELS].find((l) => l.id === params.get('level')) || LEVELS[0];
const opponents = params.has('ai') ? Math.max(0, Math.min(7, +params.get('ai') || 0)) : 7;

try {
  // Bara ett direkt lopp (?level=) byggs här; annars bygger menyn sin demobana
  const direct = params.has('level') && params.get('level') !== 'stuntarena';
  game = new Game(RAPIER, { container: document.getElementById('app'), levels: LEVELS, extraLevels: [stuntarena, ...DEV_LEVELS], level, carId, opponents, difficulty: params.get('diff') || 'normal', evening: params.has('kvall'), build: direct }); // ?kvall=1: kvällsvarianten direkt
  attachAudio(game); // procedurellt ljud, startar vid första tangent/klick
} catch (err) {
  startFailed(err);
  throw err;
}
const menu = new Menu(game);
game.menu = menu;
if (params.get('level') === 'stuntarena') { menu.flow = 'stunt'; game.setup({ mode: 'stunt', level: 'stuntarena', carId }); }
else if (params.has('level')) menu.flow = null; // direkt in i ett lopp
else menu.home();
// "laddar" står kvar tills den första bilden är ritad
game.run(() => loading.remove());

// Felsökningskrokar, bara i utvecklingsläge
if (import.meta.env.DEV) {
  const { attachDebug } = await import('./debug/dbg.js');
  attachDebug(game);
}
