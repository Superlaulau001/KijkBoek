// Het kaartje van de winnaar: wat de knoppen doen.
import { $, focusKnop, onthoudFocus } from '../../core/dom.js';
import { registerSheet } from '../../core/router.js';
import { BEDENKTIJD, eenKeer, registerActions, registerAttrs } from '../../core/actions.js';
import { back, keepTop, registerSheetRefresh, show, topS } from '../../core/sheets.js';
import { feedback } from '../../core/feedback/index.js';
import { metMuis } from '../../core/groot.js';
import { t } from '../../core/i18n/index.js';
import { toast, zeg } from '../../core/toast.js';
import { zodraLos } from '../../core/vinger.js';
import { bewaar, bladWeer, openKaartjes, sluitKaartjes } from './bekijk.js';
import { conceptVan, kiesFilm, mist, verstuur, zetIn } from './concept.js';
import { drawFilms, zetFilms } from './film-screen.js';
import { haalLijst, weerFilms, zoek, zorg } from './filmkeuze.js';
import { drawKaartje, toonMis, zetFormulier } from './formulier-screen.js';
import { KLAAR, foutTekst } from './fouten.js';
import { TE_VROEG, hertekenen, houdBij, kaartStand } from './logic.js';

const open = k => { const d = topS(); return d?.k === k ? d : null };
/** Idem, maar pas als het er al even staat. Een dubbele tik komt anders ook neer op wat er net in beeld kwam: op een film, of op 'Verstuur'. */
const bekeken = (k, ms = TE_VROEG) => { const d = open(k); return d && performance.now() - d.op >= ms ? d : null };
const tekenFilms = () => { const d = open('quizFilm'); if (d) zetFilms(d) };
/** Er kwam iets binnen: niet tekenen onder een vinger. */
const bijFilms = () => zodraLos(tekenFilms);
const bijDag = () => { const d = open('quizKaartje'); if (d) zetFormulier(d) };

registerSheet('quizKaartje', drawKaartje); registerSheetRefresh('quizKaartje', zetFormulier);
registerSheet('quizFilm', drawFilms); registerSheetRefresh('quizFilm', d => { zorg(d, bijFilms); zetFilms(d) });

/** Iets ingevuld: het formulier bijwerken. */
function vul(wat) { const d = open('quizKaartje'); if (!d) return; zetIn(d.id, wat); zetFormulier(d) }

async function stuur() {
  const d = bekeken('quizKaartje', BEDENKTIJD), s = d && kaartStand(d.id); if (s?.stand !== 'invullen') return;
  if (mist(conceptVan(d.id), s.prijs)) {
    const weer = d.zeg; d.zeg = true; feedback('fout'); zetFormulier(d); if (weer) zeg($('#qp-stuur small')?.textContent || '');   // dezelfde zin leest VoiceOver uit zichzelf niet nog eens voor
    return toonMis();
  }
  const knop = focusKnop(); if (!knop) document.activeElement?.blur?.();   // het toetsenbord weg
  const klaar = verstuur(d.id); zetFormulier(d); const r = await klaar; if (!r) return;
  const nog = open('quizKaartje')?.id === d.id;   // of je ging intussen al terug
  if (nog) feedback(r.ok ? 'mijlpaal' : 'fout');
  if (r.ok) { if (nog) { back(); if (knop) naarStrook() } return hertekenen() }
  const uit = KLAAR.includes(r.fout); if (uit || !nog) toast(uit ? foutTekst(r.fout) : t('quizprijs.nietVerstuurd'));
  if (uit && nog) back(); else hertekenen();
}
/** Gelukt, en je gebruikt VoiceOver of een toetsenbord: naar de strook van het kaartje, want daar staat dat het gelukt is. */
function naarStrook() { const el = $('#panel .qpkaart .qpk:not(.qpaf) .qpstrook'); if (el) { el.tabIndex = -1; el.focus({ preventScroll: true }) } }

registerAttrs({
  /** Vanuit het gesprek: het kaartje invullen, of de echte kaartjes bekijken. */
  qpVul: (b, e, gesprek) => show({ k: 'quizKaartje', id: gesprek }),
  qpBekijk: (b, e, gesprek) => openKaartjes(gesprek),
  qpOpnieuw: (b, e, gesprek) => { houdBij(gesprek, { getikt: true }); hertekenen() },
  qpFilm(b, e, welke) { const d = bekeken('quizKaartje'); if (!d) return; const f = { k: 'quizFilm', gesprek: d.id, welke: +welke, q: '' }; show(f); haalLijst(f, bijFilms) },
  qpKies(b, e, id) { const d = bekeken('quizFilm'); if (!d) return; kiesFilm(d.gesprek, d.welke, +id); feedback('gestemd'); back() },
  qpDeel(b, e, dagdeel) { if (!bekeken('quizKaartje')) return; feedback('gestemd'); vul({ dagdeel }) },
  qpBewaar: (b, e, nr) => eenKeer('qpBewaar', () => bewaar(+nr))
}, { account: 'vrienden' });
registerActions({
  /** Een tik op het kaartje zelf: hetzelfde als op zijn strook. (Die knop groter maken dan hij eruitziet kan niet: zijn masker knipt ook wat je kunt aantikken.) */
  qpKaart: b => $('.qpknop', b.parentElement)?.click(),
  qpTweedeWeg() { if (!bekeken('quizKaartje')) return; const terug = onthoudFocus($('#qp-tweede'), '[data-qp-film="2"]'); vul({ film2Id: null }); terug?.() },   // die knop is dan weg
  qpFilmsWeer() { const d = open('quizFilm'); if (d) weerFilms(d, bijFilms) },
  qpHaal() { const d = open('quizKaartje'); if (d) { houdBij(d.id, { getikt: true }); keepTop() } },
  qpStuur: () => stuur(),
  qpBladWeer: () => bladWeer(),
  qpSluit: () => sluitKaartjes()
}, { account: 'vrienden' });

document.addEventListener('input', e => {
  const el = e.target;
  if (el?.id === 'qp-bioscoop') vul({ bioscoop: el.value });
  // tijdens het typen van een jaar komt er eerst 0002, 0020 en 0202 langs: dat is nog geen dag
  if (el?.id === 'qp-dag') vul({ dag: /^2\d{3}-/.test(el.value) ? el.value : '' });
  if (el?.id === 'qp-zoek') { const d = open('quizFilm'); if (d) { zoek(d, el.value, bijFilms); zetFilms(d) } }
});
document.addEventListener('keydown', e => { if (e.target?.id === 'qp-bioscoop' && e.key === 'Enter' && !e.isComposing) { e.preventDefault(); e.target.blur() } });
// Klaar met de kalender: nu pas zeggen dat een dag niet kan. Niet meteen, anders schuift wat je aantikt onder je vinger weg.
document.addEventListener('focusout', e => { if (e.target?.id === 'qp-dag') setTimeout(() => zodraLos(bijDag)) });
// Met een muis opent de kalender alleen als je precies op het tekentje klikt; hier mag je overal klikken.
document.addEventListener('click', e => { if (e.target?.id === 'qp-dag' && metMuis()) try { e.target.showPicker() } catch (fout) { /* kan niet in elke browser: dan typ je de dag */ } });
