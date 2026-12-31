// Een gesprek: wat de knoppen doen. Alles gaat via bron(), dus hetzelfde voor het voorbeeld en het echte.
import { $ } from '../../core/dom.js';
import { registerSheet } from '../../core/router.js';
import { registerActions, registerAttrs, eenKeer } from '../../core/actions.js';
import { show, back, naar, belowTop, topS, registerSheetRefresh } from '../../core/sheets.js';
import { toast } from '../../core/toast.js';
import { feedback } from '../../core/feedback/index.js';
import { t } from '../../core/i18n/index.js';
import { isVoorgrond, opOnline, opVoorgrond } from '../../core/levensloop.js';
import { zelfde } from '../../ui/beweeg/basis.js';
import { DUUR } from '../../ui/beweeg/stappen.js';
import { onthoudTeken } from '../../ui/beweeg/teken.js';
import { onthoudWoord } from '../../ui/beweeg/woord.js';
import { toggleWatchId } from '../film/logic.js';
import { watchMsg } from '../film/parts.js';
import { opnieuw, zoekTitel, zorgVoor } from '../zoeken/titels.js';
import { bron, opWijziging } from '../vrienden/bron.js';
import { laadFout } from '../vrienden/stand.js';
import { zetConcept, voegConceptToe } from './concept.js';
import { drawGesprek, zetBerichten, zetVoet, naarOnder, foutTekst, toonEerder } from './gesprek-screen.js';
import { drawNieuw, drawChatKies, metAnderen, zetNieuw } from './nieuw-screen.js';
import { drawFilmKies, zetFilmKies } from './filmkies-screen.js';

const open = k => { const d = topS(); return d && d.k === k ? d : null };
const mis = f => { feedback('fout'); toast(foutTekst(f)) };
/** Openen, ophalen, weghalen of stemmen lukte niet (de meeste teksten van foutTekst gaan over versturen). */
const misAnders = f => { feedback('fout'); toast(['niet-gevonden', 'geen-vriend', 'geschorst'].includes(f) ? foutTekst(f) : laadFout(f)) };

/** Het gesprek met deze vriend openen. opt: {vervang: dit venster weg, tekst: alvast in het tekstvak}. Staat dat gesprek al onder
 *  dit venster, dan terug daarheen. */
export async function openGesprek(persoonId, { vervang = false, tekst = '' } = {}) {
  const van = topS(), r = await bron().openMet(persoonId); if (r.fout) return (van?.k === 'chatKies' ? mis : misAnders)(r.fout);   // bij 'Stuur naar…' was je al aan het versturen
  if (topS() !== van) return;   // intussen iets anders geopend of gesloten
  if (tekst) voegConceptToe(r.id, tekst);
  const onder = belowTop();
  if (!vervang && onder?.k === 'gesprek' && onder.id === r.id) { onder.volgt = true; back(); return r.id }
  show({ k: 'gesprek', id: r.id }, { replace: vervang });
  return r.id;
}
/** Een bericht aantikken: de tijd en wat je ermee kunt, of juist weer weg. */
const tikBericht = id => { const d = open('gesprek'); if (d) { d.open = d.open === id ? null : id; zetBerichten(d) } };
/** Fouten bij versturen staan al bij het bericht zelf, met 'Opnieuw sturen'; alleen wat er niet eens komt te staan melden we los. */
const misStuur = f => { if (bron().opnieuwSturen && !['leeg', 'te-lang'].includes(f)) feedback('fout'); else mis(f) };

/** Versturen wat er klaarstaat: de tekst en de film. */
async function verstuur() {
  const d = open('gesprek'), el = $('#ch-tekst'); if (!d || !el) return;
  const tekst = el.value.trim(), film = d.film; if (!tekst && !film) return;
  el.value = zetConcept(d.id, ''); d.film = null; d.open = null;
  const r = bron().stuur(d.id, { tekst, filmId: film?.id ?? null });
  zetBerichten(d, { onder: true }); zetVoet(d);
  const uit = await r; if (uit.ok) feedback('bericht-uit'); else misStuur(uit.fout);
}
async function stuurFilm(id) {
  const onder = belowTop(); if (!open('filmKies') || onder?.k !== 'gesprek') return;
  const r = bron().stuur(onder.id, { filmId: id }); onder.open = null; onder.volgt = true; back();
  const uit = await r; if (uit.ok) feedback('bericht-uit'); else misStuur(uit.fout);
}

registerSheet('nieuwGesprek', drawNieuw); registerSheet('filmKies', drawFilmKies);
registerSheet('gesprek', drawGesprek, { account: 'vrienden', pad: 'gesprek', id: d => d.id, van: id => ({ k: 'gesprek', id }), onder: ['sociaal', 'chat'], titel: () => t('chat.gesprek'), attr: 'gesprek' });
registerSheet('chatKies', drawChatKies);
registerSheetRefresh('gesprek', d => zetBerichten(d)); registerSheetRefresh('chatKies', zetNieuw);
registerSheetRefresh('nieuwGesprek', zetNieuw); registerSheetRefresh('filmKies', zetFilmKies);
opWijziging(wat => {
  const d = topS(); if (!d || wat === 'film') return;
  if (d.k === 'nieuwGesprek' || d.k === 'chatKies') return zetNieuw(d);
  if (d.k !== 'gesprek' || wat === 'zoek') return;
  zetBerichten(d); if (!bron().voorbeeld && isVoorgrond() && d.las != null) bron().gelezen(d.id);   // las: eerst weten waar je was, anders komt er geen streep
});

registerAttrs({
  gesprek: (b, e, v) => show({ k: 'gesprek', id: v }),
  /** Iemand gekozen: het gesprek openen, en in 'Stuur naar…' meteen die film sturen. */
  async chMet(b, e, v) {
    const d = topS(), filmId = d?.k === 'chatKies' ? d.filmId ?? null : null, id = await openGesprek(v, { vervang: ['nieuwGesprek', 'chatKies'].includes(d?.k) });
    if (!id || filmId == null) return;
    const uit = await bron().stuur(id, { filmId }); if (uit.ok) feedback('bericht-uit'); else misStuur(uit.fout);
  },
  bericht: (b, e, v) => tikBericht(v),
  berichtWeg(b, e, v) {
    const d = open('gesprek'); if (!d) return;
    return eenKeer('bericht:' + v, async () => { d.open = null; const r = await bron().verwijder(d.id, v); if (r.fout) misAnders(r.fout); else toast(t('chat.klaarVerwijderd')) });
  },
  berichtOpnieuw: (b, e, v) => { const d = open('gesprek'); if (d) bron().opnieuwSturen?.(d.id, v) },
  async stem(b, e, v) { const d = open('gesprek'), i = v.lastIndexOf('|'); if (!d) return; const r = await bron().stem(d.id, v.slice(0, i), +v.slice(i + 1)); if (r.fout) misAnders(r.fout); else feedback('gestemd') },
  async gkijk(b, e, v) {
    const f = await toggleWatchId(+v); if (!f) return; const weer = zelfde(b, `[data-gkijk="${+v}"]`), teken = onthoudTeken(b), woord = onthoudWoord($('span', b), { duur: DUUR.zin });
    feedback(f.watch ? 'toegevoegd-aan-kijklijst' : 'van-kijklijst-gehaald'); watchMsg(f); const d = open('gesprek'); if (d) zetBerichten(d);
    const nu = weer(); if (nu) { teken(nu); woord($('span', nu)) }
  },
  stuurFilm: (b, e, v) => stuurFilm(+v)
}, { account: 'vrienden', wacht: ['chMet', 'berichtWeg', 'stem'] });
registerActions({
  nieuwGesprek: () => show({ k: 'nieuwGesprek' }),
  stuurBericht: verstuur, gesprekOnder: naarOnder,
  filmKiezen: () => show({ k: 'filmKies' }),
  filmsWeer() { const d = open('filmKies'); if (d) opnieuw(d.q, bijFilms(d)) },
  filmWeg() { const d = open('gesprek'); if (d) { d.film = null; zetVoet(d) } },
  beginOver() {
    const d = open('gesprek'), wie = d && bron().gesprek(d.id).info?.met, f = wie && bron().laatsteFilm(wie.id); if (!f) return;
    d.film = { id: f.filmId, titel: f.titel }; zetVoet(d); $('#ch-tekst')?.focus();
  },
  /** De kop: met wie je praat, of waar het over gaat. Via naar(): tussen de quizpagina en zijn groep loop je heen en weer, dat stapelt niet. */
  gesprekKop() {
    const i = open('gesprek') && bron().gesprek(topS().id).info; if (!i) return;
    naar(i.soort === 'quiz' ? { k: 'quiz' } : i.groep ? { k: 'groep', id: i.groep.id } : { k: 'vriend', naam: i.met.id });
  },
  gesprekOpnieuw: () => { const d = open('gesprek'); if (d) { bron().laadGesprek?.(d.id, true); zetBerichten(d) } },
  async gesprekMeer() { const d = open('gesprek'); if (!d || toonEerder(d)) return; const r = await bron().meerBerichten?.(d.id); if (r?.fout && topS() === d) misAnders(r.fout) }
}, { account: 'vrienden' });

document.addEventListener('input', e => {
  const id = e.target?.id, d = topS(); if (!d) return;
  if (id === 'ch-tekst' && d.k === 'gesprek') { zetConcept(d.id, e.target.value); zetVoet(d) }
  if (id === 'n-zoek') { d.q = e.target.value; if (metAnderen(d)) bron().zoekMensen(d.q); zetNieuw(d) }
  if (id === 'fk-zoek') { d.q = e.target.value; zoekTitel(d.q, bijFilms(d)); zetFilmKies(d) }
});
/** Een film zoeken: er is een antwoord, of het lukte niet. Weer internet of terug in de app: wat toen niet lukte, gaat vanzelf nog eens. */
const bijFilms = d => () => { if (topS() === d) zetFilmKies(d) }, filmsAlsnog = () => { const d = open('filmKies'); if (d?.q) { zorgVoor(d.q, bijFilms(d)); zetFilmKies(d) } };
opOnline(filmsAlsnog); opVoorgrond(filmsAlsnog);
// Een kaart van Fillem aantikken, naast de knoppen erin: de tijd.
document.addEventListener('click', e => { const k = e.target.closest?.('.gbkaart'); if (k && !e.target.closest('button,a,[data-act]')) tikBericht(k.querySelector('.gbtik').dataset.bericht) });
// Enter = versturen (Shift+Enter = nieuwe regel).
document.addEventListener('keydown', e => { if (e.target?.id === 'ch-tekst' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); verstuur() } });
// De verstuurknop pakt de aandacht niet van het tekstvak: het toetsenbord blijft staan.
document.addEventListener('mousedown', e => { if (e.target.closest?.('.gstuur')) e.preventDefault() });
