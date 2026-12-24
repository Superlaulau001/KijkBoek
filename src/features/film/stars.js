// De sterren op het filmscherm en in zijn menu: vegen = per 0,1 ster, tikken = halve sterren, pijltjestoetsen = halve ster.
// Het cijfer telt pas als je loslaat (niet als je vinger even stilstaat). Veeg je vooral omhoog of omlaag
// (venster dichtvegen, scrollen), dan is het geen beoordeling en blijft het oude cijfer staan.
import { $ } from '../../core/dom.js';
import { fmtR } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { cijferBij, halveBij, vulSterren } from '../../ui/stars.js';
import { sterrenTekst } from '../../ui/affiche.js';
import { cur, clampRating } from './logic.js';
import { feedback } from '../../core/feedback/index.js';
import { VEEG_DREMPEL } from '../../core/sheet-veeg.js';

/** De sterren die je nu kunt aanraken. In #panel: ligt het menu over de pagina, dan kan daar achter ook nog een rij staan. */
const rij = () => $('#panel #srow');
export function paintStars(v) {
  const row = rij(); if (!row) return;
  vulSterren(row, v); $('#panel #sval').textContent = v ? fmtR(v) : '';   // nog geen cijfer: lege sterren
  row.setAttribute('aria-valuenow', ((v || 0) / 20).toFixed(1)); row.setAttribute('aria-valuetext', v ? sterrenTekst(v) : t('film.nogGeenCijfer'));
}

let naCijfer = () => {};
/** Wordt aangeroepen als de gebruiker het cijfer echt verandert (actions.js bewaart dan automatisch). */
export const bijCijfer = fn => { naCijfer = fn; };
let naZetten = () => {};
/** Seintje bij elk cijfer dat gezet wordt, ook tijdens vegen: fn(cijfer, losgelaten). Voor het maatje naast de sterren. */
export const bijZetten = fn => { naZetten = fn; };

/** Cijfer zetten en tekenen; bewaren pas bij loslaten. Trilt elke keer dat je een halve ster passeert. */
function setRt(v, stil = false) {
  const c = cur(); if (!c) return;
  const oud = c.rt; c.rt = clampRating(v); if (c.rt === oud) return;
  if (!stil && Math.floor(c.rt / 10) !== Math.floor(oud / 10)) feedback('ster-tik');
  paintStars(c.rt); naZetten(c.rt, false);
}
/** Losgelaten: dit is je cijfer. */
function los(oud) {
  const c = cur(); if (!c) return;
  feedback(c.rt === 100 ? 'cijfer-vol' : 'cijfer-los'); naZetten(c.rt, true);
  if (c.rt !== oud) naCijfer();
}

let g = null;   // de aanraking: {x0, y0, start (cijfer ervoor), richting: null | 'h' | 'v', id}
/** Gaat er nu een vinger over de sterren? */
export const veegt = () => !!g;
/** Plek van de vinger, als deel van de breedte van de sterren. */
function plekVan(e) { const r = rij().getBoundingClientRect(); return (e.clientX - r.left) / r.width }
const terug = () => { const c = cur(); if (!c || !g || c.rt === g.start) return; if (g.start) setRt(g.start, true); else { c.rt = null; paintStars(null) } };

function beweeg(e) {
  if (!g || e.pointerId !== g.id) return;
  if (!g.richting) {
    const dx = Math.abs(e.clientX - g.x0), dy = Math.abs(e.clientY - g.y0);
    if (Math.max(dx, dy) <= VEEG_DREMPEL) return;
    g.richting = dx >= dy ? 'h' : 'v';
  }
  if (g.richting === 'h' && rij()) setRt(cijferBij(plekVan(e)));
}
function klaar(e, afgebroken) {
  if (!g || e.pointerId !== g.id) return;
  const c = cur(), { start, richting } = g;
  if (c && rij()) {
    if (afgebroken || richting === 'v') terug();
    else if (richting === 'h') los(start);
    else { setRt(halveBij(plekVan(e)), true); los(start) }
  }
  g = null;
}

export function initStars() {
  document.addEventListener('pointerdown', e => {
    const c = cur(); if (!c || !e.target.closest('#srow')) return;
    e.preventDefault(); g = { x0: e.clientX, y0: e.clientY, start: c.rt, richting: null, id: e.pointerId };
  });
  document.addEventListener('pointermove', beweeg);
  document.addEventListener('pointerup', e => klaar(e, false));
  document.addEventListener('pointercancel', e => klaar(e, true));   // de browser nam het over (scrollen): geen beoordeling
  // Tijdens het vegen schuift het venster niet mee. Op het venster zelf, niet op de hele pagina: een touchmove die het scrollen kan
  // tegenhouden laat op een iPhone elke scroll wachten tot de app klaar is met wat hij aan het doen is (zie core/viewport.js).
  $('#panel').addEventListener('touchmove', e => { if (g && g.richting === 'h') e.preventDefault() }, { passive: false });
  document.addEventListener('keydown', e => {
    const c = cur(); if (!c || e.target.id !== 'srow' || e.altKey || e.ctrlKey || e.metaKey) return;   // Alt+pijl (op een Mac Cmd+pijl) is 'vorige pagina'
    const stap = { ArrowRight: 10, ArrowUp: 10, ArrowLeft: -10, ArrowDown: -10 }[e.key]; if (!stap) return;
    e.preventDefault(); const oud = c.rt; setRt(c.rt + stap, true); los(oud);
  });
}
