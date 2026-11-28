// ---------------------------------------------------------------------------
// Handkontrollen i menyerna. Spelet läser knapparna som loppkommandon
// (input.js); det här läser dem som menykommandon: styrkorset eller vänster
// spak ger upp, ner, vänster, höger, A väljer, B går tillbaka och Start pausar
// eller fortsätter. Varje tryck ger en händelse, en hållen riktning upprepas.
// Startknappen läses bara här, så att samma tryck inte både pausar i spelet
// och fortsätter i menyn.
// ---------------------------------------------------------------------------

const DEAD = 0.5;
const REPEAT_AFTER = 0.45, REPEAT_EVERY = 0.12;
const DIRS = ['up', 'down', 'left', 'right'];

export class PadNav {
  constructor() {
    this.prev = {};
    this.held = {}; // riktning → när den trycktes, för upprepning
    this.last = performance.now();
  }

  // Händelser sedan förra anropet, från alla anslutna handkontroller
  poll() {
    const now = performance.now(), t = now / 1000;
    this.last = now;
    const out = [];
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter((p) => p && p.connected) : [];
    const st = {};
    for (const p of pads) {
      const b = (i) => !!p.buttons[i]?.pressed;
      const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
      st.up ||= b(12) || ay < -DEAD;
      st.down ||= b(13) || ay > DEAD;
      st.left ||= b(14) || ax < -DEAD;
      st.right ||= b(15) || ax > DEAD;
      st.select ||= b(0);
      st.back ||= b(1);
      st.start ||= b(9);
    }
    for (const k of Object.keys(st)) {
      if (st[k] && !this.prev[k]) { out.push(k); if (DIRS.includes(k)) this.held[k] = t + REPEAT_AFTER; }
      else if (st[k] && DIRS.includes(k) && t >= this.held[k]) { out.push(k); this.held[k] = t + REPEAT_EVERY; }
    }
    this.prev = st;
    return out;
  }
}
