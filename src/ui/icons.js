// ---------------------------------------------------------------------------
// Gränssnittets egna ikoner, ritade som enkla SVG-former i en ruta på 24 × 24.
// De tar färg av texten omkring sig (currentColor), så samma ikon fungerar
// på en röd etikett och på ett ljust kort. Emoji används inte: de ser olika
// ut på varje dator och passar inte det tryckta utseendet.
// ---------------------------------------------------------------------------

const P = {
  // Målflagga på pinne
  flagga: '<path d="M5 2.5h1.8v19H5z"/><path d="M7.6 4h11.9l-2.6 4 2.6 4H7.6z"/><path d="M10.4 4h2.8v2.7h-2.8zM13.2 6.7H16v2.6h-2.8zM10.4 9.3h2.8V12h-2.8z" fill="#fff" opacity=".75"/>',
  // Pokal
  pokal: '<path d="M7 3h10v4.5a5 5 0 0 1-10 0z"/><path d="M4 4.2h3v1.6H5.6v.7c0 1.2.8 2.2 2 2.5l-.4 1.5A4.2 4.2 0 0 1 4 6.5zM20 4.2h-3v1.6h1.4v.7c0 1.2-.8 2.2-2 2.5l.4 1.5A4.2 4.2 0 0 0 20 6.5z"/><path d="M11 12h2v4h-2z"/><path d="M7.5 17.5h9l1 3.5h-11z"/>',
  // Duell: två pilar mot varandra
  duell: '<path d="M2.5 8.2h8.2V5l5 4.6-5 4.6V11H2.5z"/><path d="M21.5 15.8h-8.2V19l-5-4.6 5-4.6V13h8.2z" opacity=".8"/>',
  // Två spelare
  tva: '<circle cx="8" cy="8" r="3.4"/><path d="M1.8 20a6.2 6.2 0 0 1 12.4 0z"/><circle cx="17" cy="9" r="2.8" opacity=".8"/><path d="M12.6 20a4.8 4.8 0 0 1 9.6 0z" opacity=".8"/>',
  // Stoppur
  klocka: '<path d="M9.5 1.5h5v2.2h-5z"/><path d="M12 4.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zm0 2.4a6.1 6.1 0 1 1 0 12.2 6.1 6.1 0 0 1 0-12.2z"/><path d="M11.1 8.4h1.8v4.2l2.7 2-1.1 1.4-3.4-2.5z"/><path d="M18.3 5.2l1.5-1.5 1.5 1.5-1.5 1.5z"/>',
  stjarna: '<path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8-6.1-3.4-6.1 3.4 1.4-6.8-5.1-4.7 6.9-.8z"/>',
  // Kartong på hyllan
  garage: '<path d="M3 8.5l9-5 9 5v11.5h-2.4v-8.2H5.4V20H3z"/><path d="M7 13.6h10v2H7zM7 17h10v3H7z"/>',
  penna: '<path d="M15.6 3.2l5.2 5.2-11 11-6.3 1.1 1.1-6.3z"/><path d="M13.6 5.9l4.5 4.5-1.2 1.2-4.5-4.5z" fill="#fff" opacity=".6"/>',
  kugg: '<path d="M10.3 2h3.4l.5 2.6 1.6.7 2.2-1.5 2.4 2.4-1.5 2.2.7 1.6 2.6.5v3.4l-2.6.5-.7 1.6 1.5 2.2-2.4 2.4-2.2-1.5-1.6.7-.5 2.6h-3.4l-.5-2.6-1.6-.7-2.2 1.5-2.4-2.4 1.5-2.2-.7-1.6L2 13.7v-3.4l2.6-.5.7-1.6-1.5-2.2 2.4-2.4 2.2 1.5 1.6-.7zM12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8z" fill-rule="evenodd"/>',
  las: '<path d="M7.2 10.5V7.8a4.8 4.8 0 0 1 9.6 0v2.7h-2.2V7.8a2.6 2.6 0 0 0-5.2 0v2.7z"/><path d="M5 10.5h14V21H5z"/><path d="M11 13.8h2v3.8h-2z" fill="#fff" opacity=".8"/>',
  olast: '<path d="M7.2 10.5V6.8a4.8 4.8 0 0 1 9.3-1.6l-2 .8a2.6 2.6 0 0 0-5.1.8v3.7z"/><path d="M5 10.5h14V21H5z"/><path d="M11 13.8h2v3.8h-2z" fill="#fff" opacity=".8"/>',
  blixt: '<path d="M13.8 1.5L4.5 13.4h5.9L9 22.5l9.5-12.4h-6z"/>',
};

export function icon(name, cls = '') {
  return `<svg class="ikon-svg${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${P[name] || ''}</svg>`;
}
