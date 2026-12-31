// Je opgeven voor de filmquiz, en je weer afmelden. De eerste keer vink je aan dat je 18 bent en de spelregels kent (venster 'quizMee'); daarna is één
// tik genoeg. Lukt het niet, dan haalt bron.js de stand opnieuw op, en staat op de pagina waarom.
import { $ } from '../../core/dom.js';
import { eenKeer, registerActions, zeker } from '../../core/actions.js';
import { feedback } from '../../core/feedback/index.js';
import { registerSheet } from '../../core/router.js';
import { keepTop, naar, show, sluit, topS } from '../../core/sheets.js';
import { toast, zeg } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';
import { bron } from './bron.js';
import { herinner } from './herinner.js';
import { beeldVan } from './logic.js';
import { drawMee, zetMeeKnop } from './meedoen-screen.js';

const EIGEN = ['vol', 'dicht', 'oude-app', 'te-veel-vandaag', 'offline'], NOGEENS = ['offline', 'server', 'onbekend', 'niet-beschikbaar'];
/** nee = wat we zeggen als de server het niet goed vindt om een reden die hier niet bij staat. */
const foutTekst = (f, nee) => t('quiz.mee.fout.' + (EIGEN.includes(f) ? f : NOGEENS.includes(f) ? 'onbekend' : nee));
const mislukt = (f, nee = 'kanNiet') => { feedback('fout'); toast(foutTekst(f, nee)) };
/** Wat er nu bij 'Doe mee' hoort: null = het kan, 'mee' = je doet al mee, en anders waarom het niet kan. Tussen openen en tikken kan er van alles veranderd zijn. */
function watNu(b) { return b.stand !== 'ok' ? 'onbekend' : b.mee ? 'mee' : b.fase === 'open' ? null : 'dicht' }

/** Je opgeven. d = het venster met de knop: de quizpagina, of 'quizMee' met het vinkje. */
async function geefOp(d, akkoord) {
  const b = beeldVan(bron().stand(), bron().nu()); let fout = watNu(b);
  if (!fout) { d.bezig = true; keepTop(); fout = (await bron().doeMee(b.q.id, akkoord)).fout; d.bezig = false }
  const hier = topS() === d, venster = d.k === 'quizMee';
  if (fout === 'geen-akkoord' && hier && !venster) return show({ k: 'quizMee', over: true });
  if (hier && venster && !NOGEENS.includes(fout)) sluit(); else if (hier) keepTop();
  if (fout && fout !== 'mee') return mislukt(fout);
  // de pagina zegt het zelf al. Staat de focus daar, dan leest VoiceOver het ook al voor
  feedback('quiz-mee'); if (!document.activeElement?.closest?.('.qstand')) zeg(t('quiz.mee.gelukt')); herinner.doetMee();
}

/** Na 'Meld je af' staat onder de knop dat je je daarna niet meer kunt opgeven. Valt dat net buiten beeld (een kleine telefoon, grote letters), dan rolt de pagina mee. */
function toonUitleg() {
  const p = $('#panel'), weg = p.querySelector('#qzeker')?.getBoundingClientRect().bottom + 12 - p.getBoundingClientRect().bottom;
  if (weg > 0) p.scrollBy({ top: weg, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}

registerSheet('quizMee', drawMee, { account: 'vrienden' });
registerActions({
  /** 'Doe mee' op de quizpagina. */
  quizDoeMee: () => eenKeer('quizMee', async () => {
    const d = topS(); if (d?.k !== 'quiz') return;
    if (bron().stand().mij?.akkoord) await geefOp(d, false); else show({ k: 'quizMee', over: true });
  }),
  /** 'Doe mee' in het venster: alleen met het vinkje. */
  quizMeeJa: () => eenKeer('quizMee', async () => {
    const d = topS(); if (d?.k !== 'quizMee') return;
    if (d.vink) await geefOp(d, true); else { feedback('fout'); $('#q-akkoord')?.focus() }
  }),
  quizAfmelden: () => eenKeer('quizMee', async () => {
    const d = topS(); if (d?.k !== 'quiz') return;
    if (!zeker(d, 'afmelden')) { keepTop(); return toonUitleg() }
    const q = bron().stand().quiz; d.bezig = true; keepTop();   // 'Ja, meld me af' blijft staan tot er antwoord is, en knippert als dat even duurt
    const r = q ? await bron().meldAf(q.id) : { ok: true }; d.afmelden = null; d.bezig = false; if (topS() === d) keepTop();
    if (r.fout) mislukt(r.fout, 'afmelden'); else toast(t('quiz.pagina.afmelden.klaar'));
  }),
  /** Naar het gesprek met Fillem, waar het kaartje in staat. */
  quizPrijs() { const p = bron().stand().prijs; if (p) naar({ k: 'gesprek', id: p.gesprek }) }
}, { account: 'vrienden', wacht: ['quizAfmelden'] });
$('#panel').addEventListener('change', e => { const d = topS(); if (e.target.id === 'q-akkoord' && d?.k === 'quizMee') { d.vink = e.target.checked; zetMeeKnop(d) } });
