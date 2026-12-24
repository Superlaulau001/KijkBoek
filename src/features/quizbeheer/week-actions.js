// De knoppen van één week: het genre, verzetten, afzeggen of toch laten doorgaan, en na de quiz een vraag schrappen en iemand uitsluiten.
import { $ } from '../../core/dom.js';
import { registerActions, registerAttrs, zeker } from '../../core/actions.js';
import { back, keepTop, show, topS } from '../../core/sheets.js';
import { feedback } from '../../core/feedback/index.js';
import { schrap, sluitUit, verzet, zegAf, zetWeek } from '../../core/gedeeld/quizbeheer.js';
import { heleWeek, laadWeek, nu, weekVan, weken } from './logic.js';
import { keurStart, tijdenBij } from './taken.js';
import { inNederland, plusDagen, tijdstip } from './tijd.js';
import { tk } from './woorden.js';
import { tijdUit } from './week-screen.js';
import { doe, herteken, isTop, wek } from './doen.js';

/** Een venster over één week openen, en die week (opnieuw) ophalen. */
export function openWeek(k, id, meer = {}) { show({ k, id, ...meer }); return laadWeek(id).then(() => { herteken(); wek() }) }
const id2 = waarde => { const i = waarde.indexOf('/'); return [waarde.slice(0, i), waarde.slice(i + 1)] };

registerActions({
  qbAf() {
    const d = topS(); if (!isTop('quizWeek') || d.bezig) return;
    if (!zeker(d, 'zekerAf')) return keepTop();
    doe(d, 'zekerAf', () => zegAf(d.id));
  },
  qbDoor() { const d = topS(); if (isTop('quizWeek')) doe(d, 'door', () => zegAf(d.id, false), tk('terug.klaar')) },
  qbVerzet() {
    const d = topS(), q = weekVan(d.id); if (!isTop('qbTijd') || d.bezig || !q) return;
    const startOp = tijdstip(d.dag, d.tijd), alle = weken(), mis = keurStart(q, startOp, { nu: nu(), weken: alle }), weer = !!q.afgezegd;
    if (mis === 'zelfde' && !weer) return back();
    if (mis && mis !== 'zelfde') return feedback('fout');   // waarom niet staat er al
    if (!zeker(d, 'zekerTijd', startOp)) return keepTop();
    // een afgezegde week gaat daarna meteen weer door
    doe(d, 'zekerTijd', async () => {
      const r = mis ? { ok: true } : await verzet(d.id, tijdenBij(q, startOp, alle)); return r.ok && weer ? zegAf(d.id, false) : r;
    }, () => back());
  },
  qbSchrap() {
    const d = topS(), v = isTop('qbNakijk') && heleWeek(d.id)?.vragen.find(x => x.nr === d.nr); if (v) doe(d, 'schrap', () => schrap(d.id, d.nr, !v.geschrapt));
  },
  qbUitsluiten() {
    const d = topS(); if (!isTop('qbSpeler') || d.bezig) return;
    if (!d.uit) { d.uit = true; keepTop(); return $('#qb-reden')?.focus() }
    const reden = (d.tekst || '').trim(); if (!reden) { Object.assign(d, { fout: 'leeg', foutBij: 'uit' }); feedback('fout'); return keepTop() }
    doe(d, 'uit', () => sluitUit(d.id, d.naam, reden), () => { d.uit = false; d.tekst = '' });
  },
  qbTerugzetten() { const d = topS(); if (isTop('qbSpeler')) doe(d, 'uit', () => sluitUit(d.id, d.naam, null)) },
  qbVragenOpen() { const d = topS(); if (isTop('quizWeek')) { d.vragenOpen = !d.vragenOpen; keepTop() } }
}, { account: 'profiel' });

registerAttrs({
  qbWeek: (b, e, id) => openWeek('quizWeek', id),
  qbSpelers: (b, e, id) => openWeek('qbSpelers', id),
  qbSpeler(b, e, waarde) { const [id, naam] = id2(waarde); show({ k: 'qbSpeler', id, naam }) },
  qbNakijk(b, e, waarde) { const [id, nr] = id2(waarde); show({ k: 'qbNakijk', id, nr: +nr }) },
  qbTijd(b, e, id) {
    const q = weekVan(id); if (!q) return;
    const t = nu(), was = inNederland(q.startOp); show({ k: 'qbTijd', id, ...was, dag: q.startOp > t ? was.dag : plusDagen(inNederland(t).dag, 1) });
  }
}, { account: 'profiel' });

const paneel = $('#panel');
paneel.addEventListener('input', e => {
  const d = topS(), el = e.target;
  if (d?.k === 'qbSpeler' && el.id === 'qb-reden') d.tekst = el.value;
  if (d?.k === 'qbTijd' && (el.id === 'qb-dag' || el.id === 'qb-uur')) {
    d[el.id === 'qb-dag' ? 'dag' : 'tijd'] = el.value; delete d.zekerTijd; d.fout = null;
    const uit = $('#qb-tijduit'), knop = $('#panel [data-act="qbVerzet"]'); if (uit) uit.innerHTML = tijdUit(d); if (knop) knop.textContent = tk('verzet.doe');
  }
});
paneel.addEventListener('change', e => {
  const d = topS(), el = e.target, wat = { 'qb-genre': 'genre', 'qb-kaartjes': 'kaartjes' }[el.id]; if (d?.k !== 'quizWeek' || !wat) return;
  if (d.bezig) return keepTop();   // er loopt al iets: dan staat het weer zoals het is
  d[wat] = wat === 'genre' ? el.value : el.checked;
  doe(d, wat, () => zetWeek(d.id, { [wat]: d[wat] })).then(() => { d[wat] = undefined; if (topS() === d) keepTop() });
});
