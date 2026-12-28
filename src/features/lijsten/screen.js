// Lijsten: een nieuwe lijst, en een lijst bekijken.
import { openScherm } from '../../ui/scherm.js';
import { $ } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { S } from '../../core/shell.js';
import { isTmdb } from '../../core/tmdb/client.js';
import { keyOf, filmOf } from '../../core/films.js';
import { openSheet } from '../../core/sheets.js';
import { vensterHtml } from '../../core/venster.js';
import { t } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { card4 } from '../film/parts.js';
import { listOf, itemTitle } from './logic.js';
import { mascotte } from '../../ui/mascotte.js';

const count = L => t('lijsten.aantal', { n: L.items.length });
/** preventScroll: het venster staat dan nog onder het scherm, en WebKit schoof er de hele app voor omhoog. */
export function focusLn() { const el = $('#ln'); if (el) { el.focus({ preventScroll: true }); const n = el.value.length; try { el.setSelectionRange(n, n) } catch (e) {} } }
const lnewHtml = (val, btn) => `<div class="lnew"><input class="field" id="ln" type="text" maxlength="60" autocomplete="off" enterkeyhint="done" placeholder="${t('lijsten.naamLabel')}" value="${esc(val || '')}" aria-label="${t('lijsten.naamLabel')}"><button class="btn pri" data-act="lsave">${btn}</button></div>`;

/* sheet: nieuwe lijst maken (eventueel meteen met film desc.id) */
export function drawLMake(desc) {
  const f = desc && desc.id != null ? filmOf(desc.id) : null;
  openSheet(`<h3 class="mq">${t('lijsten.nieuweLijst')}</h3><div class="sub">${f ? t('lijsten.komtErIn', { t: esc(f.t) }) : t('lijsten.voorbeeld')}</div>${lnewHtml(desc?.naam, t('lijsten.maken'))}`, { tall: true });
  focusLn();
}
/* sheet: een lijst bekijken */
export function drawList(desc) {
  const L = listOf(desc.lid);
  if (!L) { openScherm({ titel: '' }, `<div class="empty"><b>${t('lijsten.bestaatNiet')}</b></div>`); return }
  const kaart = it => {
    const d = S.docs.get(keyOf(it.id));
    let c = card4(it.id, itemTitle(it), d && d.logs.length ? d.rating : null, !!(d && d.custom) || (!isTmdb(it.id)));
    if (desc.edit) c = c.replace('data-open=', () => `aria-label="${esc(itemTitle(it))}, ${t('lijsten.uitLijst')}" data-lrm=`).replace('</button>', `<span class="lx">${svg('x', 3)}</span></button>`);
    return c;
  };
  openScherm({ titel: esc(L.name), onder: count(L) }, `${desc.edit ? `<div class="ltools"><button class="pill on" data-act="ledit">${t('lijsten.klaar')}</button></div>` : ''}
  ${desc.ren ? lnewHtml(desc.naam ?? L.name, t('lijsten.bewaren')) : ''}
  ${L.items.length ? vensterHtml('lijst-' + L.id, L.items, kaart, { cls: 'g4grid' + (desc.edit ? ' edit' : '') }) : `<div class="empty">${mascotte({ staat: 'slapen' })}<b>${t('lijsten.leeg')}</b>${t('lijsten.leegUitleg')}</div>`}
  ${desc.edit ? '' : `<div class="ltools"><button class="pill${desc.ren ? ' on' : ''}" data-act="lren">${t('lijsten.naamWijzigen')}</button>${L.items.length ? `<button class="pill" data-act="ledit">${t('lijsten.filmsWeghalen')}</button>` : ''}<button class="pill dng" data-act="ldel">${desc.confirm ? t('lijsten.nogmaals') : t('lijsten.verwijderen')}</button></div>`}`);
}
