// ---------------------------------------------------------------------------
// Sparad data i webbläsaren (localStorage under revolt.*). Varje sparning har
// sin egen tolkning av vad som är giltigt, men läsningen är densamma: trasig,
// saknad eller otillåten lagring ger reservvärdet, aldrig ett fel. Validering
// av innehållet gör varje modul själv, med samma mönster: tillåtna fält,
// tillåtna typer, allt annat tillbaka till standard.
// ---------------------------------------------------------------------------

// Läser och tolkar JSON under key. fallback när inget finns eller det inte går att läsa.
export function loadJson(key, fallback = null) {
  try {
    const s = localStorage.getItem(key);
    return s == null ? fallback : JSON.parse(s);
  } catch {
    return fallback;
  }
}

// Ett vanligt objekt (inte null, inte en lista), annars fallback
export function loadObject(key, fallback = {}) {
  const v = loadJson(key, null);
  return v && typeof v === 'object' && !Array.isArray(v) ? v : fallback;
}
