// Wat de knoppen in het menu van een film doen (menu.js). Het menu blijft open staan; de ronde knop en je kijkbeurten eronder doen meteen mee (werkAchterBij).
import { $, focusKnop } from '../../core/dom.js';
import { registerActions, zeker } from '../../core/actions.js';
import { show, sluit, belowTop } from '../../core/sheets.js';
import { render } from '../../core/shell.js';
import { toast } from '../../core/toast.js';
import { feedback } from '../../core/feedback/index.js';
import { t } from '../../core/i18n/index.js';
import { daarna, mag, naElkaar } from '../../ui/beweeg/basis.js';
import { DUUR, VAART } from '../../ui/beweeg/stappen.js';
import { cur, toggleWatch, toggleFav, openInvoer, sluitInvoer } from './logic.js';
import { menuStaat, zetGezien, gekozen, haalGezienWeg, wegSoort } from './gezien.js';
import { werkMenuBij } from './menu.js';
import { drawKeep } from './screen.js';
import { nuBewaren, meldMijlpaal } from './actions.js';

/** Iets doen in het menu, één ding tegelijk. Daarna klopt wat er staat. doe(c) → 'weg' als er net een kijkbeurt weg is */
async function inMenu(doe) {
  const c = cur(); if (!c?.menu || c.bezig) return; let r;
  c.bezig = true; try { r = await doe(c) } finally { c.bezig = false }
  werkMenuBij(c, r === 'weg');
}

/** De vakken en regels komen vlak na elkaar omhoog, terwijl het menu nog schuift. Je kunt ze meteen aantikken. 'Klaar' staat onderaan en komt op zijn plek: schuivend viel hij even half buiten de rand. */
function komOp() {
  const m = $('#panel .fmenu'); if (!m || !mag()) return; m.classList.add('komt');
  daarna(naElkaar(m.querySelectorAll('.gezien > .fmster, .fmvak, .fmrij, .fmdeel > button, .fmklaar'), (i, el) => [{ opacity: 0, transform: el.matches('.fmklaar') ? 'scale(.94)' : 'translateY(42px)' }, { opacity: 1, transform: 'none' }],
    { duur: DUUR.menu, stap: DUUR.menuStap, wacht: 60, vaart: VAART.venster }), () => m.classList.remove('komt'));
}

/** Een kijkbeurt erbij: de eerste keer, of nog een keer. Stond op de pagina eronder de invoer voor een nieuwe kijkbeurt open, dan is dat deze: de sterren en de datum die
 *  je daar koos gaan mee, en de invoer gaat dicht. Typte je al aan een review, dan blijft alles daar staan. */
async function zetErbij(c) {
  const p = belowTop(), open = p?.k === 'film' && p.cur.invoer === 'nieuw' && !p.cur.rev.trim() && p.cur;
  await nuBewaren(); const r = await zetGezien(c, open ? gekozen(open) : {}); if (!r) return;
  feedback(r.mijlpaal ? 'mijlpaal' : 'film-beoordeeld'); render(); if (r.mijlpaal) meldMijlpaal(r.mijlpaal);
  if (open) sluitInvoer(open);
}

registerActions({
  /** De ronde knop: het menu komt over de pagina heen. */
  filmMenu() { const c = cur(); if (!c || c.menu) return; nuBewaren(); show({ k: 'filmMenu', cur: menuStaat(c.f.id), over: true }); komOp() },
  gezien: () => inMenu(async c => {
    if (!c.log) return zetErbij(c);
    const soort = wegSoort(c);
    if (soort === 'meer') { c.confirm = 'meer'; return }
    if (soort === 'niets' || (soort === 'vraag' && !zeker(c, 'confirm', 'gezien'))) return;   // de vraag staat nu onder de sterren
    await nuBewaren(); if (!await haalGezienWeg(c)) return;
    feedback('van-kijklijst-gehaald'); render(); if (soort === 'vraag') toast(t('film.kijkbeurtWeg')); return 'weg';
  }),
  weer: () => inMenu(zetErbij),
  fav: () => inMenu(async c => {
    c.confirm = null; const r = await toggleFav(c.d);
    if (r === 'vol') toast(t('film.favVol')); else if (r) { feedback('lijst-gewijzigd'); render() }
  }),
  watch: () => inMenu(async c => {
    c.confirm = null; if (await toggleWatch(c.d)) { feedback(c.d.watch ? 'toegevoegd-aan-kijklijst' : 'van-kijklijst-gehaald'); render() }
  }),
  /** 'Review of datum': het menu gaat dicht en op de pagina staat de invoer open, bij je laatste kijkbeurt of bij een nieuwe. */
  menuReview(b, e) {
    const id = cur()?.menu && cur().log?.id; sluit(); const c = cur(); if (!c || c.menu) return;
    const l = id && c.d.logs.find(x => x.id === id); if (l) openInvoer(c, l); else if (c.invoer !== 'nieuw') openInvoer(c);
    drawKeep(); naarInvoer(e);
  }
}, { account: { gezien: 'cijfer', weer: 'cijfer', menuReview: 'cijfer', fav: 'favoriet', watch: 'kijklijst' } });

/** De invoer in beeld rollen. VoiceOver en het toetsenbord gaan mee naar de sterren; klikte je met de muis, dan niet: pijl omlaag moet dan de pagina
 *  rollen en niet je cijfer veranderen. */
function naarInvoer(e) {
  const p = $('#panel'), blok = $('#fkb', p), el = blok && $(e?.pointerType === 'mouse' ? '.finvoer' : '#srow', blok); if (!el) return;
  const top = p.scrollTop + blok.getBoundingClientRect().top - p.getBoundingClientRect().top - (parseFloat(getComputedStyle(blok).scrollMarginTop) || 0);
  p.scrollTo({ top, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  if (!focusKnop()) return;
  if (el.id !== 'srow') el.tabIndex = -1; el.focus({ preventScroll: true });
}
