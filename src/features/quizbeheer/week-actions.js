// De knoppen van één week: het genre, verzetten, afzeggen of toch laten doorgaan, en na de quiz een vraag schrappen en iemand uitsluiten.
import { $, vergeetHtml } from '../../core/dom.js';
import { registerActions, registerAttrs } from '../../core/actions.js';
import { back, belowTop, keepTop, show, topS } from '../../core/sheets.js';
import { toast } from '../../core/toast.js';
import { feedback } from '../../core/feedback/index.js';
import { schrap, sluitUit, verzet, zegAf, zetWeek } from '../../core/gedeeld/quizbeheer.js';
import { heleWeek, laadWeek, nu, weekVan, weken } from './logic.js';
import { huidigePrijs, keurStart, tijdenBij } from './taken.js';
import { inNederland, plusDagen, tijdstip } from './tijd.js';
import { foutTekst, tk } from './woorden.js';
import { alsnog } from './vragen.js';
import { filmsNog } from './films.js';
import { afSoort, tijdUit, verzetVraag } from './week-screen.js';
import { laatZien } from './plek.js';
import { doe, herteken, isTop, teken, vergeetVraag, weetZeker, wek } from './doen.js';

/** Een venster over één week openen, en die week (opnieuw) ophalen. Zijn er kaartjes onderweg, of kwamen ze niet aan, dan is het hetzelfde venster als
 *  toen: met de plaatjes, en 'Bezig…' of de fout er nog in. */
export function openWeek(k, id, meer = {}) {
  const was = k === 'quizWeek' && huidigePrijs(heleWeek(id))?.zending; if (was) { vergeetVraag(was); delete was.vooraan }
  show(was || { k, id, ...meer }); return laadWeek(id).then(() => { herteken(); wek() });
}
const id2 = waarde => { const i = waarde.indexOf('/'); return [waarde.slice(0, i), waarde.slice(i + 1)] };
const spelerRijen = () => [...paneel.querySelectorAll('[data-qb-speler]')];
/** Wie je uitsluit, staat daarna onderaan of niet meer in de lijst. Kwam je hier met het toetsenbord of VoiceOver, dan ga je na dit venster verder bij wie er
 *  nu op die plek staat. (Met je vinger is er geen focus om terug te zetten.) */
function verderOpPlek(d) {
  const onder = topS() === d && belowTop(); if (!onder?.focus) return;
  onder.focus = () => { const l = spelerRijen(), e = l[Math.min(d.plek, l.length - 1)]; if (e) { e.focus({ preventScroll: true }); laatZien(e) } };   // de lijst kan korter zijn: dan stond die regel half achter de kop
}

registerActions({
  qbAf() {
    const d = topS(), q = isTop('quizWeek') && weekVan(d.id); if (q && !d.bezig && weetZeker(d, 'zekerAf', afSoort(q, nu()))) doe(d, 'zekerAf', () => zegAf(d.id));
  },
  qbDoor() {   // meldde er zich intussen iemand af en was er nog niet geteld, dan kan hij alsnog niet doorgaan
    const d = topS(), klaar = r => toast(r.week.afgezegd ? foutTekst('te-weinig') : tk('terug.klaar'));
    if (isTop('quizWeek', 'qbVragen')) doe(d, 'door', () => zegAf(d.id, false), klaar);
  },
  qbVerzet() {
    const d = topS(), q = weekVan(d.id); if (!isTop('qbTijd') || d.bezig || !q) return;
    const startOp = tijdstip(d.dag, d.tijd), alle = weken(), mis = keurStart(q, startOp, { nu: nu(), weken: alle, d: heleWeek(d.id) }), weer = !!q.afgezegd;
    if (mis === 'zelfde' && !weer) return back();
    if (mis && mis !== 'zelfde') return feedback('fout');   // waarom niet staat er al
    if (!weetZeker(d, 'zekerTijd', verzetVraag(d, q))) return undefined;
    // een afgezegde week gaat daarna meteen weer door, en vragen en films die nog op dit toestel wachtten kunnen er nu heen
    return doe(d, 'zekerTijd', async () => {
      const r = mis ? { ok: true } : await verzet(d.id, tijdenBij(q, startOp, alle)); return r.ok && weer ? zegAf(d.id, false) : r;
    }, () => { alsnog(d.id); filmsNog(d.id, herteken); if (topS() === d) back() });   // was je zelf al terug, dan sluit er niets meer
  },
  qbSchrap() {
    const d = topS(), v = isTop('qbNakijk') && heleWeek(d.id)?.vragen.find(x => x.nr === d.nr); if (v) doe(d, 'schrap', () => schrap(d.id, d.nr, !v.geschrapt));
  },
  qbUitsluiten() {
    const d = topS(); if (!isTop('qbSpeler') || d.bezig) return;
    if (!d.uit) { d.uit = true; keepTop(); return $('#qb-reden')?.focus() }
    const reden = (d.tekst || '').trim();
    if (!reden) { Object.assign(d, { fout: 'leeg', foutBij: 'uit' }); feedback('fout'); keepTop(); return $('#qb-reden')?.focus() }
    doe(d, 'uit', () => sluitUit(d.id, d.naam, reden), () => { d.uit = false; d.tekst = ''; verderOpPlek(d) });
  },
  qbTerugzetten() { const d = topS(); if (isTop('qbSpeler')) doe(d, 'uit', () => sluitUit(d.id, d.naam, null)) },
  qbVragenOpen() { const d = topS(); if (isTop('quizWeek')) { d.vragenOpen = !d.vragenOpen; keepTop() } }
}, { account: 'profiel' });

registerAttrs({
  qbWeek: (b, e, id) => openWeek('quizWeek', id),
  qbSpelers: (b, e, id) => openWeek('qbSpelers', id),
  // over: een klein venster over de week heen. Veeg je het weg, dan sta je daar weer waar je was
  qbSpeler(b, e, waarde) { const [id, naam] = id2(waarde); show({ k: 'qbSpeler', id, naam, plek: spelerRijen().indexOf(b), over: true }) },
  qbNakijk(b, e, waarde) { const [id, nr] = id2(waarde); show({ k: 'qbNakijk', id, nr: +nr, over: true }) },
  qbTijd(b, e, id) {
    const q = weekVan(id); if (!q) return;
    const t = nu(), was = inNederland(q.startOp), dag = q.startOp > t ? was.dag : plusDagen(inNederland(t).dag, 1);
    show({ k: 'qbTijd', id, ...was, dag, over: true });
  }
}, { account: 'profiel' });

const paneel = $('#panel');
paneel.addEventListener('input', e => {
  const d = topS(), el = e.target;
  if (d?.k === 'qbSpeler' && el.id === 'qb-reden') { d.tekst = el.value; d.fout = null; $('#panel [data-fout]')?.remove() }   // 'Schrijf eerst waarom' klopt dan niet meer
  if (d?.k === 'qbTijd' && (el.id === 'qb-dag' || el.id === 'qb-uur')) {
    d[el.id === 'qb-dag' ? 'dag' : 'tijd'] = el.value; delete d.zekerTijd; d.fout = null;
    const uit = $('#qb-tijduit'), knop = $('#panel [data-act="qbVerzet"]'); if (uit) uit.innerHTML = tijdUit(d); if (knop) knop.textContent = tk('verzet.doe');
  }
});
/** Het genre, of er kaartjes te winnen zijn. Kies je iets anders terwijl het vorige nog onderweg is, dan gaat dat er meteen achteraan. */
async function kiesVoorWeek(d, wat, waarde) {
  if (d.bezig && d.bezig !== wat) { vergeetHtml(paneel); return keepTop() }   // er loopt iets anders: dan staat het weer zoals het is
  d[wat] = waarde; if (d.bezig) return undefined;
  let r, wil; do { wil = d[wat]; r = await doe(d, wat, () => zetWeek(d.id, { [wat]: wil })) } while (r?.ok && d[wat] !== wil);
  d[wat] = undefined; return teken(d);
}
paneel.addEventListener('change', e => {
  const d = topS(), el = e.target; if (d?.k !== 'quizWeek') return;
  if (el.id === 'qb-genre') kiesVoorWeek(d, 'genre', el.value); if (el.id === 'qb-kaartjes') kiesVoorWeek(d, 'kaartjes', el.checked);
});
