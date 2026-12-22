// Een gesprek: wat de knoppen doen. Alles gaat via bron(), dus hetzelfde voor het voorbeeld en het echte.
import { $ } from '../../core/dom.js';
import { registerSheet } from '../../core/router.js';
import { registerActions, registerAttrs } from '../../core/actions.js';
import { show, back, naar, belowTop, topS, keepTop, registerSheetRefresh } from '../../core/sheets.js';
import { toast } from '../../core/toast.js';
import { feedback } from '../../core/feedback/index.js';
import { t } from '../../core/i18n/index.js';
import { toggleWatchId } from '../film/logic.js';
import { watchMsg } from '../film/parts.js';
import { zoekTitel } from '../zoeken/titels.js';
import { bron, opWijziging } from '../vrienden/bron.js';
import { zetBerichten, zetVoet, naarOnder, foutTekst } from './gesprek-screen.js';
import { drawNieuw, zetNieuw } from './nieuw-screen.js';
import { drawFilmKies, zetFilmKies } from './filmkies-screen.js';

const open = k => { const d = topS(); return d && d.k === k ? d : null };
const mis = f => { feedback('fout'); toast(foutTekst(f)) };

/** Het gesprek met deze vriend openen. opt: {vervang: dit venster weg, tekst: alvast in het tekstvak}. Staat dat gesprek al onder
 *  dit venster, dan terug daarheen. */
export function openGesprek(persoonId, { vervang = false, tekst = '' } = {}) {
  const r = bron().openMet(persoonId); if (r.fout) return mis(r.fout);
  const onder = belowTop();
  if (!vervang && onder?.k === 'gesprek' && onder.id === r.id) { if (tekst) onder.concept = tekst; delete onder.sc; return back() }
  show({ k: 'gesprek', id: r.id, ...(tekst ? { concept: tekst } : {}) }, { replace: vervang });
}

/** Versturen wat er klaarstaat: de tekst en de film. */
export async function verstuur() {
  const d = open('gesprek'), el = $('#ch-tekst'); if (!d || !el) return;
  const tekst = el.value.trim(), film = d.film; if (!tekst && !film) return;
  el.value = d.concept = ''; d.film = null; d.open = null;
  const r = bron().stuur(d.id, { tekst, filmId: film?.id ?? null });
  zetBerichten(d, { onder: true }); zetVoet(d);
  const uit = await r; if (uit.ok) feedback('bericht-uit'); else mis(uit.fout);
}
async function stuurFilm(id) {
  const onder = belowTop(); if (!open('filmKies') || onder?.k !== 'gesprek') return;
  const r = bron().stuur(onder.id, { filmId: id }); onder.open = null; delete onder.sc; back();
  const uit = await r; if (uit.ok) feedback('bericht-uit'); else mis(uit.fout);
}

registerSheet('nieuwGesprek', drawNieuw); registerSheet('filmKies', drawFilmKies);
registerSheetRefresh('nieuwGesprek', zetNieuw); registerSheetRefresh('filmKies', zetFilmKies);
opWijziging(() => { const d = open('gesprek'); if (d) zetBerichten(d) });

registerAttrs({
  bericht(b, e, v) { const d = open('gesprek'); if (d) { d.open = d.open === v ? null : v; zetBerichten(d) } },
  async berichtWeg(b, e, v) { const d = open('gesprek'); if (!d) return; d.open = null; const r = await bron().verwijder(d.id, v); if (r.fout) mis(r.fout); else toast(t('chat.klaarVerwijderd')) },
  berichtOpnieuw: (b, e, v) => { const d = open('gesprek'); if (d) bron().opnieuwSturen?.(d.id, v) },
  async stem(b, e, v) { const d = open('gesprek'), i = v.lastIndexOf('|'); if (!d) return; const r = await bron().stem(d.id, v.slice(0, i), +v.slice(i + 1)); if (r.fout) mis(r.fout); else feedback('gestemd') },
  async gkijk(b, e, v) {
    const f = await toggleWatchId(+v); if (!f) return;
    feedback(f.watch ? 'toegevoegd-aan-kijklijst' : 'van-kijklijst-gehaald'); watchMsg(f); const d = open('gesprek'); if (d) zetBerichten(d);
  },
  stuurFilm: (b, e, v) => stuurFilm(+v)
});
registerActions({
  nieuwGesprek: () => show({ k: 'nieuwGesprek' }),
  stuurBericht: verstuur,
  filmKiezen: () => show({ k: 'filmKies' }),
  filmWeg() { const d = open('gesprek'); if (d) { d.film = null; zetVoet(d) } },
  beginOver() {
    const d = open('gesprek'), wie = d && bron().gesprek(d.id).info?.met, f = wie && bron().laatsteFilm(wie.id); if (!f) return;
    d.film = { id: f.filmId, titel: f.titel }; zetVoet(d); $('#ch-tekst')?.focus();
  },
  gesprekKop() { const i = open('gesprek') && bron().gesprek(topS().id).info; if (i) naar(i.groep ? { k: 'groep', id: i.groep.id } : { k: 'vriend', naam: i.met.id }) },
  gesprekOpnieuw: () => { const d = open('gesprek'); if (d) { bron().laadGesprek?.(d.id); keepTop() } },
  gesprekMeer: () => { const d = open('gesprek'); if (d) bron().meerBerichten?.(d.id) }
});

document.addEventListener('input', e => {
  const id = e.target?.id, d = topS(); if (!d) return;
  if (id === 'ch-tekst' && d.k === 'gesprek') { d.concept = e.target.value; zetVoet(d) }
  if (id === 'n-zoek') { d.q = e.target.value; zetNieuw(d) }
  if (id === 'fk-zoek') { d.q = e.target.value; zoekTitel(d.q, () => { if (topS() === d) zetFilmKies(d) }); zetFilmKies(d) }
});
// De verstuurknop pakt de aandacht niet van het tekstvak: het toetsenbord blijft staan.
document.addEventListener('mousedown', e => { if (e.target.closest?.('.gstuur')) e.preventDefault() });
