// De losse zegel wegslepen: pak hem bij de bovenste rand van de poster en trek hem omlaag, dan kom je weer op het vel.
// Alles gaat met je vinger mee. Ver genoeg of snel genoeg losgelaten: hij glijdt het scherm uit. Anders veert hij terug.
import { VEEG_DREMPEL } from '../../core/sheets.js';

const GREEP = .2;      // het bovenste deel van de zegel waar je hem vastpakt
const ERBOVEN = 24;    // en zoveel pixels erboven, want je mikt niet precies
const VER = 110, SNEL = .35, KORT = 24;   // zoals een venster omlaag vegen (core/sheets.js)

/** Pak je hier de zegel vast? vak = waar de zegel staat. */
export const opGreep = (x, y, vak) => x >= vak.left && x <= vak.right && y >= vak.top - ERBOVEN && y <= vak.top + vak.height * GREEP;
/** Losgelaten na dy pixels met snelheid v (pixels per ms): is hij weg? */
export const isWeg = (dy, v) => dy > VER || (v > SNEL && dy > KORT);

/** laag = wat meebeweegt (en kan scrollen), zegel = de zegel, waas = de donkere laag. weg(ms) = weggesleept, en over ms uit beeld. */
export function maakSleepbaar({ laag, zegel, waas, weg }) {
  let g = null, klikWeg = false;   // g = de aanraking: {id, x, y, dy, sleept, punten}
  const rustig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const zet = (dy, over) => {
    laag.style.transition = over ? `transform ${over}` : 'none'; waas.style.transition = over ? `opacity ${over}` : 'none';
    laag.style.transform = dy ? `translate3d(0, ${dy}px, 0)` : ''; waas.style.opacity = dy ? String(Math.max(0, 1 - dy / laag.offsetHeight)) : '';
  };

  laag.addEventListener('pointerdown', e => {
    klikWeg = false;
    if (g || e.button > 0 || laag.scrollTop > 0 || !opGreep(e.clientX, e.clientY, zegel.getBoundingClientRect())) return;
    g = { id: e.pointerId, x: e.clientX, y: e.clientY, dy: 0, sleept: false, punten: [] };
  });
  laag.addEventListener('pointermove', e => {
    if (e.pointerId !== g?.id) return;
    const dx = Math.abs(e.clientX - g.x), dy = e.clientY - g.y;
    if (!g.sleept) {
      if (Math.max(dx, Math.abs(dy)) <= VEEG_DREMPEL) return;
      if (dy <= dx) { g = null; return }   // opzij of omhoog: niet slepen
      g.sleept = klikWeg = true; g.y = e.clientY; laag.setPointerCapture?.(e.pointerId);
    }
    g.dy = Math.max(0, e.clientY - g.y); zet(g.dy);
    g.punten.push([e.timeStamp, e.clientY]); while (g.punten.length > 2 && e.timeStamp - g.punten[0][0] > 100) g.punten.shift();
  });
  const los = (e, af) => {
    if (e.pointerId !== g?.id) return;
    const { sleept, dy, punten } = g; g = null; if (!sleept) return;
    const a = punten[0], z = punten[punten.length - 1];
    const v = e.timeStamp - z[0] > 100 ? 0 : (z[1] - a[1]) / Math.max(16, z[0] - a[0]);   // stilgehouden voor het loslaten: geen snelheid
    if (af || !isWeg(dy, v)) return zet(0, rustig ? '' : '.36s cubic-bezier(.2, .85, .25, 1)');
    const rest = laag.offsetHeight - dy, ms = rustig ? 0 : Math.round(Math.min(340, Math.max(180, rest / Math.max(v, .9))));
    zet(laag.offsetHeight, `${ms}ms cubic-bezier(.25, .8, .35, 1)`); weg(ms);
  };
  laag.addEventListener('pointerup', e => los(e, false));
  laag.addEventListener('pointercancel', e => los(e, true));
  // anders gaat de browser zelf scrollen en stopt het slepen
  laag.addEventListener('touchmove', e => { if (g && (g.sleept || e.touches[0].clientY >= g.y)) e.preventDefault() }, { passive: false });
  // na slepen geen tik: die zou de film openen
  laag.addEventListener('click', e => { if (klikWeg) { klikWeg = false; e.preventDefault(); e.stopPropagation() } }, true);
}
