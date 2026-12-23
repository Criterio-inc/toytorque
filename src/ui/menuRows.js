// ---------------------------------------------------------------------------
// Menyns rader och musen: raderna ligger kvar på plats när markeringen flyttas,
// och ett klick gäller alltid raden man klickade på.
// ---------------------------------------------------------------------------

// Pekarens senaste läge, även utanför raderna (se hover)
export function trackPointer(menu) {
  for (const t of ['mousemove', 'mousedown']) window.addEventListener(t, (e) => { menu._mouse = { x: e.clientX, y: e.clientY }; });
}

// Raderna uppdateras på plats. Byts de ut när markeringen flyttas försvinner raden under
// musknappen mitt i ett klick, och då räknar webbläsaren det inte som ett klick.
export function updateRows(menu, ul, rows) {
  while (ul.children.length > rows.length) ul.lastChild.remove();
  while (ul.children.length < rows.length) {
    const li = document.createElement('li');
    li.onmouseenter = (ev) => hover(menu, li, ev);
    li.onmousemove = (ev) => hover(menu, li, ev);
    li.onclick = (ev) => click(menu, li, ev);
    ul.appendChild(li);
  }
  rows.forEach((r, n) => {
    const li = ul.children[n];
    if (li.className !== r.cls) li.className = r.cls;
    if (li._style !== r.style) { li.style.cssText = r.style; li._style = r.style; }
    li.dataset.i = r.i;
    if (li._h !== r.html) { li.innerHTML = r.html; li._h = r.html; }
  });
}

function mark(menu, i) {
  if (menu.index === i) return;
  menu.index = i;
  menu.render();
  menu.screen.onMove?.(menu.screen.items.filter((x) => !x.disabled)[i]);
}

// En ny skärm som dyker upp under en stillastående muspekare får inte byta markering
// (annars valdes banan som råkade ligga där bilen nyss klickades)
function hover(menu, li, ev) {
  const still = menu._mouse && menu._mouse.x === ev.clientX && menu._mouse.y === ev.clientY;
  menu._mouse = { x: ev.clientX, y: ev.clientY };
  if (!still && +li.dataset.i >= 0) mark(menu, +li.dataset.i);
}

function click(menu, li, ev) {
  const i = +li.dataset.i;
  if (i < 0) return;
  mark(menu, i); // klicket gäller raden man klickade på, även om den inte hann bli markerad
  const it = menu.screen.items.filter((x) => !x.disabled)[i];
  // Rader med ◀▶ stegas med klick: på en pil, eller på vänster eller höger halva av en rad som inte går att välja
  const arr = ev.target.closest?.('.arr');
  if ((it.left || it.right) && (arr || !it.select)) {
    const r = li.getBoundingClientRect();
    const back = arr ? arr.classList.contains('l') : ev.clientX < r.left + r.width / 2;
    const fn = back ? it.left : it.right;
    if (fn) { fn(); menu.ui('move'); menu.render(); }
    return;
  }
  menu.ui('select'); it.select?.();
}
