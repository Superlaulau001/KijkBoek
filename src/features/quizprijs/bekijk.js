// De echte bioscoopkaartjes over het hele scherm: groot en op een lichte achtergrond, zodat de code bij de deur te scannen is. Het scherm blijft aan. Op een
// telefoon veeg je van het ene kaartje naar het andere (één code tegelijk in beeld), op een groot scherm staan ze naast elkaar. Een eigen laag over de app,
// zoals de losse zegel (start/zegel.js). De afbeeldingen: plaatjes.js. Inzoomen: knijp.js.
import { $, stopScroll, zetHtml } from '../../core/dom.js';
import { t } from '../../core/i18n/index.js';
import { isGroot, opGroot } from '../../core/groot.js';
import { genavigeerd, registerLaag } from '../../core/router.js';
import { bijUitloggen } from '../../core/sessie.js';
import { shareFile } from '../../core/share.js';
import { bovenlaag, onShow } from '../../core/sheets.js';
import { toast } from '../../core/toast.js';
import { zodraLos } from '../../core/vinger.js';
import { blijfWakker, magSlapen } from '../../core/wakker.js';
import { kopBalk } from '../../ui/balk.js';
import { button } from '../../ui/button.js';
import { svg } from '../../ui/icon.js';
import { maakZoombaar } from './knijp.js';
import { TE_VROEG } from './logic.js';
import { haalPaden, haalPlaatje, ruimOp, vergeetPlaatjes } from './plaatjes.js';

const tp = (k, v) => t('quizprijs.' + k, v), LAAG = 'kaartjes';
let open = null;   // {gesprek, el, rij, op: wanneer het openging, bladen: [{pad, sleutel, url, vorm, blob, fout}], nr: welke er in beeld is, ronde: de laatste keer ophalen}

const naam = nr => (open.bladen.length > 1 ? tp('nummer', { n: nr + 1, van: open.bladen.length }) : tp('titelKaartjes'));
const mis = fout => `<div class="qpzmis"><p role="alert">${tp('laadfout.' + ({ offline: 'offline', 'niet-gevonden': 'weg' }[fout] || 'anders'))}</p>${fout === 'niet-gevonden' ? '' : button({ label: tp('opnieuw'), act: 'qpBladWeer' })}</div>`;
const blad = (b, nr) => (b.fout ? mis(b.fout) : !b.url ? `<p class="qpzmis" role="status">${t('ui.laden')}</p>`
  : `<div class="qpzvak"><img src="${b.url}" alt="${naam(nr)}"></div>${button({ label: tp('bewaar'), attrs: { 'data-qp-bewaar': nr } })}`);

function zetBlad(nr) {
  const el = open.rij.children[nr]; if (!el || !zetHtml(el, blad(open.bladen[nr], nr))) return;
  const vak = $('.qpzvak', el); if (vak) { el.style.setProperty('--vorm', open.bladen[nr].vorm); maakZoombaar(vak) }
  zetKop();
}
/** Op een telefoon zegt de titel welk kaartje er in beeld is, en de knop erachter bewaart dat kaartje. Op een groot scherm staan ze er allemaal. */
function zetKop() {
  const { el, rij, bladen } = open; open.nr = Math.min(bladen.length - 1, Math.max(0, Math.round(rij.scrollLeft / (rij.clientWidth || 1))));
  const kop = $('h1', el), tekst = isGroot() ? tp('titelKaartjes') : naam(open.nr); if (kop.textContent !== tekst) kop.textContent = tekst;
  $('.kopbalk [data-qp-bewaar]', el).dataset.qpBewaar = open.nr; el.classList.toggle('klaar', !!bladen[open.nr]?.url);
}

const zetBladen = () => open.bladen.forEach((b, nr) => zetBlad(nr));
function nieuweBladen(bladen) { open.bladen = bladen; zetHtml(open.rij, bladen.map(() => '<figure class="qpzblad"></figure>').join('')) }
const sleutels = bladen => bladen.map(b => b.sleutel).join('\n');
/** Welke kaartjes zijn er? Dan elk kaartje dat er nog niet is, één voor één en eerst wat je nu ziet: met weinig bereik heb je dat zo het snelst. */
async function haalAlles(opnieuw) {
  const o = open, ronde = o.ronde = {}, nog = () => open === o && o.ronde === ronde, missen = () => o.bladen.filter(b => !b.url);
  for (const b of missen()) b.fout = null; zetBladen();
  const { paden, fout } = await haalPaden(o.gesprek, opnieuw); if (!nog()) return;
  if (fout) { for (const b of missen()) b.fout = fout; return zetBladen() }
  if (sleutels(paden) !== sleutels(o.bladen)) { ruimOp(); nieuweBladen(paden); zetBladen() }
  for (let te = missen(); te.length; te = missen().filter(b => !b.fout)) {
    const b = te.includes(o.bladen[o.nr]) ? o.bladen[o.nr] : te[0], r = await haalPlaatje(b, nog); if (!r) return;
    Object.assign(b, r); zodraLos(() => { if (open === o) zetBladen() });
  }
}
/** De knop 'Opnieuw': alles wat er nog niet is. Ook welke kaartjes het zijn, want dat kan intussen veranderd zijn. */
export function bladWeer() { if (open) { haalAlles(true); open.el.focus({ preventScroll: true }) } }

export async function bewaar(nr) {
  const b = open?.bladen[nr]; if (!b?.blob || performance.now() - open.op < TE_VROEG) return;
  const soort = { 'image/jpeg': 'jpg', 'image/webp': 'webp' }[b.blob.type] || 'png';
  try { await shareFile(b.blob, `${tp('bestand')}-${nr + 1}.${soort}`, b.blob.type || 'image/png', naam(nr)) }
  catch (e) { if (e?.name !== 'AbortError') toast(tp('bewaarfout')) }
}

export function openKaartjes(gesprek) {
  if (open) return;
  document.body.insertAdjacentHTML('beforeend', `<div class="qpz" role="dialog" aria-modal="false" aria-label="${tp('titelKaartjes')}" tabindex="-1">${kopBalk({ terug: 'data-act="qpSluit"', titel: tp('titelKaartjes'),
    rechts: `<button class="kn" data-qp-bewaar="0" aria-label="${tp('bewaar')}">${svg('share', 2.2)}</button>` })}<div class="qpzrij hscroll"></div></div>`);
  const el = document.body.lastElementChild, rij = $('.qpzrij', el), p = $('#panel');
  stopScroll(p, p.scrollTop); bovenlaag(true, LAAG, () => sluitKaartjes({ focus: false })); blijfWakker(LAAG);
  open = { gesprek, el, rij, op: performance.now(), nr: 0 }; nieuweBladen([{}]); rij.addEventListener('scroll', () => { if (open) zetKop() }, { passive: true });
  haalAlles(); el.focus({ preventScroll: true }); genavigeerd();
}
export function sluitKaartjes({ focus = true } = {}) {
  if (!open) return;
  const { el } = open; open = null; el.remove(); ruimOp(); bovenlaag(false, LAAG); magSlapen(LAAG);
  if (focus) $('#panel [data-qp-bekijk]')?.focus({ preventScroll: true });
  genavigeerd();
}

registerLaag(LAAG, { open: () => !!open, sluit: () => sluitKaartjes() });   // website: de terugknop
onShow(() => sluitKaartjes({ focus: false }));   // er komt een ander scherm: een melding die je aantikt
opGroot(() => { if (open) zetKop() });
bijUitloggen(() => { sluitKaartjes({ focus: false }); vergeetPlaatjes() });
// Escape hoort bij de bovenste laag: niet ook het gesprek eronder sluiten (core/sheets.js)
document.addEventListener('keydown', e => { if (open && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); sluitKaartjes() } }, true);
