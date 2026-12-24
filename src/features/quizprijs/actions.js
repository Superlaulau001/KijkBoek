// Het kaartje van de winnaar: wat de knoppen doen.
import { $ } from '../../core/dom.js';
import { registerSheet } from '../../core/router.js';
import { eenKeer, registerActions, registerAttrs } from '../../core/actions.js';
import { back, belowTop, keepTop, registerSheetRefresh, show, topS } from '../../core/sheets.js';
import { feedback } from '../../core/feedback/index.js';
import { metMuis } from '../../core/groot.js';
import { toast } from '../../core/toast.js';
import { zodraLos } from '../../core/vinger.js';
import { bewaar, bladWeer, openKaartjes, sluitKaartjes } from './bekijk.js';
import { conceptVan, kiesFilm, mist, verstuur, zetIn } from './concept.js';
import { drawFilms, zetFilms } from './film-screen.js';
import { haalLijst, weerFilms, zoek, zorg } from './filmkeuze.js';
import { drawKaartje, toonMis, zetFormulier } from './formulier-screen.js';
import { KLAAR, foutTekst } from './fouten.js';
import { hertekenen, houdBij, kaartStand } from './logic.js';

const open = k => { const d = topS(); return d?.k === k ? d : null };
const tekenFilms = () => { const d = open('quizFilm'); if (d) zetFilms(d) };
/** Er kwam iets binnen: niet tekenen onder een vinger. */
const bijFilms = () => zodraLos(tekenFilms);
const bijDag = () => { const d = open('quizKaartje'); if (d) zetFormulier(d) };

registerSheet('quizKaartje', drawKaartje); registerSheetRefresh('quizKaartje', zetFormulier);
registerSheet('quizFilm', drawFilms); registerSheetRefresh('quizFilm', d => { zorg(d, bijFilms); zetFilms(d) });

/** Iets ingevuld: het formulier bijwerken. Wat er misging bij het versturen geldt dan niet meer. */
function vul(wat) { const d = open('quizKaartje'); if (!d) return; zetIn(d.id, wat); d.fout = null; zetFormulier(d) }

async function stuur() {
  const d = open('quizKaartje'), s = d && kaartStand(d.id); if (s?.stand !== 'invullen') return;
  d.fout = null; if (mist(conceptVan(d.id), s.prijs)) { d.zeg = true; feedback('fout'); zetFormulier(d); return toonMis() }
  document.activeElement?.blur?.(); d.bezig = true; zetFormulier(d);
  const r = await verstuur(d.id), nog = topS() === d; d.bezig = false;   // nog: het formulier staat nog open
  if (r.ok) { if (nog) { feedback('mijlpaal'); back() } return hertekenen() }
  if (!nog) return;
  feedback('fout'); if (KLAAR.includes(r.fout)) { toast(foutTekst(r.fout)); return back() }
  d.fout = r.fout; zetFormulier(d);
}

registerAttrs({
  /** Vanuit het gesprek: het kaartje invullen, of de echte kaartjes bekijken. */
  qpVul: (b, e, gesprek) => show({ k: 'quizKaartje', id: gesprek }),
  qpBekijk: (b, e, gesprek) => openKaartjes(gesprek),
  qpOpnieuw: (b, e, gesprek) => { houdBij(gesprek, { getikt: true }); hertekenen() },
  qpFilm(b, e, welke) { const d = open('quizKaartje'); if (!d) return; const f = { k: 'quizFilm', gesprek: d.id, welke: +welke, q: '' }; show(f); haalLijst(f, bijFilms) },
  qpKies(b, e, id) { const d = open('quizFilm'), onder = belowTop(); if (!d) return; kiesFilm(d.gesprek, d.welke, +id); if (onder?.k === 'quizKaartje') onder.fout = null; feedback('gestemd'); back() },
  qpDeel: (b, e, dagdeel) => { feedback('gestemd'); vul({ dagdeel }) },
  qpBewaar: (b, e, nr) => eenKeer('qpBewaar', () => bewaar(+nr)),
  qpBladWeer: (b, e, nr) => bladWeer(+nr)
}, { account: 'vrienden' });
registerActions({
  qpTweedeWeg: () => vul({ film2Id: null }),
  qpFilmsWeer() { const d = open('quizFilm'); if (d) weerFilms(d, bijFilms) },
  qpHaal() { const d = open('quizKaartje'); if (d) { houdBij(d.id, { getikt: true }); keepTop() } },
  qpStuur: () => eenKeer('qpStuur', stuur),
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
