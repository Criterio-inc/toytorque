// ---------------------------------------------------------------------------
// Banrekord: bästa varv per bana oavsett läge (enkelt lopp, mästerskap, duell,
// tidskörning), sparat i 'revolt.records'. Spöket (ghost.js) är tidskörningens
// eget och rent; rekordet är det som banvalet och resultatskärmen visar, så
// att varje bana har en siffra att slå. En ombyggd bana (högre layout i
// bandatan) nollar rekordet, på samma sätt som spökena.
// ---------------------------------------------------------------------------

import { storeSafely } from './progress.js';

const KEY = 'revolt.records';
const num = (n) => typeof n === 'number' && Number.isFinite(n);

// { <bana>: { lap, car, layout } }. Trasiga poster faller bort.
export function loadRecords() {
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(KEY)); } catch { /* trasig data: inga rekord */ }
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [id, r] of Object.entries(raw)) {
    if (!r || typeof r !== 'object' || !num(r.lap) || r.lap <= 0) continue;
    out[id] = { lap: r.lap, car: typeof r.car === 'string' ? r.car : null, layout: Number.isInteger(r.layout) ? r.layout : 1 };
  }
  return out;
}

export function bestLap(levelId, layout = 1) {
  const r = loadRecords()[levelId];
  return r && r.layout === layout ? r.lap : null;
}

// Ett kört varv. Returnerar { best, improved }: improved när det blev nytt rekord.
export function recordLap(levelId, lap, carId, layout = 1) {
  if (!num(lap) || lap <= 0) return { best: bestLap(levelId, layout), improved: false };
  const all = loadRecords();
  const cur = all[levelId];
  const stale = !cur || cur.layout !== layout;
  if (!stale && cur.lap <= lap) return { best: cur.lap, improved: false };
  all[levelId] = { lap, car: carId ?? null, layout };
  storeSafely(KEY, JSON.stringify(all));
  return { best: lap, improved: true };
}

export function resetRecords() { storeSafely(KEY, '{}'); }
