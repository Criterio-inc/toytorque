// Förhandsvisningen bakom menyn bygger om hela banan, vilket tar en stund. Den
// väntar därför tills markeringen stått still en kort stund, så att det går
// fort att bläddra. Har spelaren hunnit lämna skärmen eller startat loppet görs
// ingenting, annars hade demobanan byggts ovanpå loppet.
export function soon(menu, screenOf, fn, wait = 220) {
  clearTimeout(menu._pv);
  menu._pv = setTimeout(() => { if (menu.open && menu.screen === screenOf()) fn(); }, wait);
}
