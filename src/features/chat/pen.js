// De pen in Chat waaiert open: een nieuw gesprek, een nieuwe groep of een vriend erbij. De keuzes liggen in een laag over de pagina, met precies over de pen een
// tweede pen die een kruisje wordt. Valt er maar één ding te kiezen (of staat de vlag penKeuze uit), dan opent de pen meteen Nieuw gesprek, zoals eerst.
import { flags } from '../../flags.js';
import { $, focusKnop } from '../../core/dom.js';
import { registerActions } from '../../core/actions.js';
import { genavigeerd, registerLaag } from '../../core/router.js';
import { bovenlaag, onShow } from '../../core/sheets.js';
import { onRender, S } from '../../core/shell.js';
import { t } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { an, daarna, mag, naElkaar } from '../../ui/beweeg/basis.js';
import { DUUR, VEER, veerStappen } from '../../ui/beweeg/stappen.js';
import { onthoudTeken } from '../../ui/beweeg/teken.js';
import { bron } from '../vrienden/bron.js';
import { toevoegActie } from '../zoeken/waar.js';

/** Waar je uit kiest: [teken, wat de knop doet, tekst]. De eerste komt het dichtst bij je duim. */
function keuzes() {
  const erbij = toevoegActie();
  return [['quote', 'nieuwGesprek', t('chat.nieuwGesprek')], ...(bron().kan().groepen ? [['groepplus', 'nieuweGroep', t('chat.nieuweGroep')]] : []),
    ...(erbij === 'nieuwGesprek' ? [] : [['ikplus', erbij, t('vrienden.echt.toevoegen')]])];
}
/** De knop rechtsonder in de lijst met gesprekken. */
export const penHtml = () => (flags.penKeuze && keuzes().length > 1
  ? `<button class="vpen" data-act="penOpen" aria-expanded="false" aria-label="${t('chat.pen')}">${svg('pen', 2.1)}</button>`
  : `<button class="vpen" data-act="nieuwGesprek" aria-label="${t('chat.nieuwGesprek')}">${svg('pen', 2.1)}</button>`);

const laagHtml = () => `<div class="penlaag" role="dialog" aria-modal="false" aria-label="${t('chat.pen')}"><div class="penwaas" data-act="penDicht"></div><h2 class="vo">${t('chat.pen')}</h2>
  <div class="penvak">${keuzes().map(([teken, act, tekst]) => `<button data-act="${act}"><span>${tekst}</span><i>${svg(teken, 2)}</i></button>`).join('')}</div>
  <button class="vpen" data-act="penDicht" aria-expanded="true" aria-label="${t('ui.sluiten')}">${svg('x', 2.4)}</button></div>`;

const pen = () => $('#v-sociaal .vpen'), DICHTBIJ = { opacity: 0, transform: 'translateY(26px) scale(.9)' };
let laag = null, weg = null;   // laag: de waaier staat open; weg: hij is al dicht, maar je ziet hem nog net verdwijnen

function open() {
  if (laag || !pen()) return;
  weg?.remove(); const toetsen = !!focusKnop(), erna = onthoudTeken(pen());
  document.body.insertAdjacentHTML('beforeend', laagHtml()); laag = document.body.lastElementChild;
  const rijen = $('.penvak', laag).children;
  bovenlaag(true, 'pen', () => dicht()); erna($('.vpen', laag)); laag.addEventListener('click', e => { if (e.target.closest('.penvak button')) dicht() });   // en daarna gebeurt wat je koos
  if (mag()) {
    an($('.penwaas', laag), [{ opacity: 0 }, {}], 200, { vaart: 'linear' });
    naElkaar(rijen, [{ opacity: 0 }, { opacity: 1 }], { stap: DUUR.penStap, duur: 160, vaart: 'linear' });
    naElkaar([...rijen].map(r => r.lastElementChild), i => veerStappen(VEER.zacht, p => ({ transform: `translateY(${(70 * (i + 1) * (1 - p)).toFixed(2)}px) scale(${(.7 + .3 * p).toFixed(4)})` })), { stap: DUUR.penStap, duur: DUUR.pen });
  }
  if (toetsen) rijen[0].focus({ preventScroll: true });
  genavigeerd();
}

/** Alles eronder doet het meteen weer; de waaier zelf vouwt nog even in. */
function dicht() {
  if (!laag) return;
  const el = laag, erin = el.contains(document.activeElement); laag = null; bovenlaag(false, 'pen'); el.inert = true;
  if (erin) pen()?.focus({ preventScroll: true });
  if (mag()) {
    const knop = $('.vpen', el), erna = onthoudTeken(knop); knop.innerHTML = svg('pen', 2.1); erna(knop);
    weg = el; daarna([an($('.penwaas', el), [{}, { opacity: 0 }], 200, { vaart: 'linear', blijf: true }),
      ...naElkaar([...$('.penvak', el).children].reverse(), [{ opacity: 1, transform: 'none' }, DICHTBIJ], { stap: 28, duur: 130, vaart: 'ease-in', blijf: true })], () => { el.remove(); if (weg === el) weg = null });
  } else el.remove();
  genavigeerd();
}

registerActions({ penOpen: open, penDicht: dicht }, { account: 'vrienden' });
registerLaag('pen', { open: () => !!laag, sluit: dicht });   // website: de terugknop
onShow(dicht);
onRender(() => { if (S.tab !== 'sociaal') { dicht(); weg?.remove() } });
document.addEventListener('keydown', e => { if (laag && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); dicht() } }, true);
