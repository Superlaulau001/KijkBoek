// De losse zegel: een tik op het vel haalt hem eraf, groot over een donkere laag, met de titel, de eerste zin, je cijfer en je kijklijst.
// Het is een eigen laag over de app, ook over 'Vorige vellen'. Komen er gegevens binnen, dan wordt alleen vervangen wat verandert
// (zetHtml), zodat de animaties niet opnieuw beginnen. Wat erop staat en bewaren: zegel-logic.js. De sterren: zegel-sterren.js.
// Terug op het vel: omlaag slepen (zegel-veeg.js) of ernaast tikken. De knop daarvoor is er alleen voor VoiceOver en het toetsenbord.
import { $, zetHtml, stopScroll } from '../../core/dom.js';
import { accountNodig } from '../../core/actions.js';
import { isBezoeker } from '../../core/bezoek.js';
import { esc, fmtR } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { S, render, onRender } from '../../core/shell.js';
import { registerLaag, genavigeerd } from '../../core/router.js';
import { onShow, refreshSheet, bovenlaag } from '../../core/sheets.js';
import { feedback } from '../../core/feedback/index.js';
import { svg } from '../../ui/icon.js';
import { onthoudTeken } from '../../ui/beweeg/teken.js';
import { pimg } from '../film/parts.js';
import { onderschrift, stempel } from './vel.js';
import { losse } from './vellen.js';
import { haalNu, geefCijfer, wisselKijklijst } from './zegel-logic.js';
import { maakSterren, sterrenHtml } from './zegel-sterren.js';
import { maakSleepbaar } from './zegel-veeg.js';

let los = null;   // wat er los is: {id, el, vak (waar het vel in staat), zet (sterren), vegen, opTekst}

// twee keer dezelfde poster: de kleine van het vel is er meteen, de scherpe komt er vanzelf overheen
const html = x => `<div class="los" role="dialog" aria-modal="false" aria-label="${esc(x.t)}" tabindex="-1"><div class="loswaas"></div><div class="losrol" data-act="zegelTerug"><div class="loskolom">
  <div class="losomhul"><button class="loszegel" data-act="zegelFilm" aria-label="${esc(t('start.allesOver', { t: x.t }))}"><span class="po">${pimg(x.p, 'w342')}${pimg(x.p, 'w500')}</span><span class="losland"></span></button><span class="losmerk"></span></div>
  <div class="lostekst"><h2>${esc(x.t)}</h2><p class="loszin"></p><p class="losregel"></p><p class="losvraag"></p>${sterrenHtml()}
    <div class="losknoppen"><button class="btn" data-act="zegelLijst"></button></div><button class="vo" data-act="zegelTerug">${t('start.terug')}</button></div>
</div></div></div>`;

const zet = (kies, inhoud) => { const el = $(kies, los.el); zetHtml(el, inhoud); el.hidden = !inhoud };
const vraag = x => t(isBezoeker() ? 'bezoek.kop.cijfer' : x.r ? 'start.jouwCijferKop' : x.stand === 'gezien' ? 'start.geefCijfer' : 'start.gezienGeef');

/** De losse zegel bijwerken: na een cijfer, of als er gegevens binnenkomen. */
export function zegelBij() {
  const x = los && losse(los.id); if (!x) return;
  zet('.losland', onderschrift(x)); zet('.losmerk', x.stand === 'gezien' ? stempel(x.r) : '');
  zet('.loszin', esc(x.zin)); zet('.losregel', esc(x.regel));
  zet('.losvraag', los.vegen ? `<b>${fmtR(los.vegen)}</b>` : vraag(x)); los.zet(x.r);
  const lijst = $('[data-act="zegelLijst"]', los.el), erna = onthoudTeken(lijst);
  lijst.setAttribute('aria-pressed', x.watch); zetHtml(lijst, svg(x.watch ? 'check' : 'plus', 2.6) + t('ui.kijklijst')); erna(lijst);
}

const tril = {
  nieuw: () => feedback('film-beoordeeld'), gewijzigd: r => feedback(r === 100 ? 'cijfer-vol' : 'cijfer-los'), weg: () => feedback('cijfer-bijgewerkt'),
  op: () => feedback('toegevoegd-aan-kijklijst'), af: () => feedback('van-kijklijst-gehaald')
};
/** Alles waar deze film op staat opnieuw: Start (met de losse zegel erbij, zie screen.js) en 'Vorige vellen'. */
const overal = () => { render(); refreshSheet() };
/** Je liet los op cijfer r. */
async function kies(r, tik) {
  if (accountNodig('cijfer')) return;
  const wat = await geefCijfer(los.id, r, tik, w => { tril[w](r); overal() });
  if (!wat) overal();   // niets veranderd of niet gelukt: de sterren weer zoals het was
}
export async function wisselLijst() { if (!await wisselKijklijst(los.id, w => { tril[w](); overal() })) overal() }

/** Zegel `knop` van film id van het vel halen: hij komt vanaf zijn plek naar voren. */
export function openZegel(id, knop) {
  const x = !los && losse(id); if (!x) return;
  haalNu(id); document.body.insertAdjacentHTML('beforeend', html(x));
  const el = document.body.lastElementChild, vak = knop.closest('#panel') || $('#scroller');
  stopScroll(vak, vak.scrollTop);   // het vel eronder rolt niet door
  bovenlaag(true, 'zegel', () => sluitZegel({ focus: false }));
  los = { id, el, vak, vegen: 0, opTekst: false };
  los.zet = maakSterren($('.sterren', el), { kies, bijVegen: r => { los.vegen = r; zet('.losvraag', r ? `<b>${fmtR(r)}</b>` : vraag(losse(id))) } });
  maakSleepbaar({ laag: $('.losrol', el), zegel: $('.losomhul', el), waas: $('.loswaas', el), weg: glij => sluitZegel({ glij }) });
  zegelBij();
  const van = knop.getBoundingClientRect(), z = $('.losomhul', el);   // offset…: de plek zonder de draaiing
  z.style.setProperty('--dx', van.left + van.width / 2 - z.offsetLeft - z.offsetWidth / 2 + 'px');
  z.style.setProperty('--dy', van.top + van.height / 2 - z.offsetTop - z.offsetHeight / 2 + 'px');
  z.style.setProperty('--klein', van.width / z.offsetWidth);
  el.classList.add('in'); el.focus({ preventScroll: true });
  el.addEventListener('pointerdown', e => { if (los) los.opTekst = !!e.target.closest('.lostekst') });
  genavigeerd();
}

/** Terug op het vel. focus = weer op dezelfde zegel; onder = er komt een scherm overheen: pas weghalen als dat er staat.
 *  glij = hij is weggesleept en is over zoveel ms uit beeld; het vel werkt dan al. */
export function sluitZegel({ focus = true, onder = false, glij = 0 } = {}) {
  if (!los) return;
  const { el, vak, id } = los, erin = el.contains(document.activeElement); bovenlaag(false, 'zegel'); los = null;
  if (onder) { el.classList.add('onder'); el.inert = true; setTimeout(() => el.remove(), 400) }
  else if (glij) { el.classList.add('glijdt'); el.inert = true; setTimeout(() => el.remove(), glij) } else el.remove();
  if (focus || (onder && erin)) $(`[data-zegel="${id}"]`, vak)?.focus({ preventScroll: true });   // onder: dan weet het venster waar het straks naar terug moet
  genavigeerd();
}
/** De film van de losse zegel. */
export const losId = () => los?.id;
/** Naast de zegel getikt? Niet als je op de tekst tikt, of daar begon (vegen over de sterren en ernaast loslaten). */
export const ernaast = e => !e.target.closest('.lostekst') && !los?.opTekst;

registerLaag('zegel', { open: () => !!los, sluit: () => sluitZegel() });   // website: de terugknop legt hem terug op het vel
onShow(() => sluitZegel({ focus: false, onder: true }));
onRender(() => { if (S.tab !== 'zoek') sluitZegel({ focus: false }) });
// Escape hoort bij de bovenste laag: niet ook het venster eronder sluiten (core/sheets.js)
document.addEventListener('keydown', e => { if (los && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); sluitZegel() } }, true);
