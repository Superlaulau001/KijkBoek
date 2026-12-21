// Lijsten: rij 'Mijn lijsten', lijst kiezen, nieuwe lijst en een lijst bekijken.
import { $ } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { S } from '../../core/shell.js';
import { META } from '../../core/tmdb/meta.js';
import { isTmdb } from '../../core/tmdb/client.js';
import { keyOf, filmOf } from '../../core/films.js';
import { openSheet } from '../../core/sheets.js';
import { vensterHtml } from '../../core/venster.js';
import { t } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { pimg, card4 } from '../film/parts.js';
import { lists, listOf, inList, itemTitle, coverOf } from './logic.js';
import { mascotte } from '../../ui/mascotte.js';

const count = L => t('lijsten.aantal', { n: L.items.length });
function coverCell(it) {
  const c = coverOf(it);
  return c.p ? pimg(c.p, 'w185') : c.laden ? '<span></span>' : `<i class="pt">${esc(c.titel)}</i>`;
}
export function listCover(L) {
  const it = L.items;
  if (!it.length) return `<span class="lcov"><span class="e">${svg('lists', 1.8)}</span></span>`;
  if (it.length < 4) return `<span class="lcov">${coverCell(it[0])}</span>`;
  return `<span class="lcov q">${it.slice(0, 4).map(coverCell).join('')}</span>`;
}
const lijstKaart = L => `<button class="lcard" data-list="${esc(L.id)}">${listCover(L)}<b>${esc(L.name)}</b><small>${count(L)}</small></button>`;
/** Al je lijsten in een raster (Profiel, onderdeel Lijsten; 'Nieuwe lijst' staat daar in de balk). */
export const listsGrid = () => (lists().length ? `<div class="drie lgrid">${lists().map(lijstKaart).join('')}</div>` : `<p class="small">${t('lijsten.voorbeeld')}</p>`);
/** Horizontale rij met je lijsten en 'Nieuwe lijst' (Kijklijst). */
export function listsRow() {
  return `<h2 class="sec" style="margin-top:4px">${t('lijsten.mijnLijsten')}</h2><div class="hscroll lists">${lists().map(lijstKaart).join('')}
  <button class="lcard new" data-act="lmake">${`<span class="lcov">${svg('plus', 2)}</span>`}<b>${t('lijsten.nieuweLijst')}</b><small></small></button></div>`;
}
export function focusLn() { const el = $('#ln'); if (el) { el.focus(); const n = el.value.length; try { el.setSelectionRange(n, n) } catch (e) {} } }
const lnewHtml = (val, btn) => `<div class="lnew"><input class="field" id="ln" type="text" maxlength="60" autocomplete="off" enterkeyhint="done" placeholder="${t('lijsten.naamLabel')}" value="${esc(val || '')}" aria-label="${t('lijsten.naamLabel')}"><button class="btn pri" data-act="lsave">${btn}</button></div>`;

/* sheet: film in een of meer lijsten zetten */
export function drawLPick(desc) {
  const f = filmOf(desc.id);
  openSheet(`<h3 class="mq">${t('lijsten.opslaanIn')}</h3><div class="sub">${esc(f.t)}</div><div class="lrows">
  ${lists().map(L => { const on = inList(L, desc.id); return `<button class="lrow${on ? ' on' : ''}" data-ltog="${esc(L.id)}" aria-pressed="${on}">${listCover(L)}<span class="t"><b>${esc(L.name)}</b><small>${count(L)}</small></span><span class="tg">${svg(on ? 'check' : 'plus', 2.4)}</span></button>` }).join('')}
  <button class="lrow new" data-act="lnew"><span class="lcov">${svg('plus', 2)}</span><span class="t"><b>${t('lijsten.nieuweMaken')}</b><small>${t('lijsten.nieuweUitleg')}</small></span></button>
  </div><div class="acts"><button class="btn" data-act="back">${t('lijsten.klaar')}</button></div>`, { tall: true });
}
/* sheet: nieuwe lijst maken (eventueel meteen met film desc.id) */
export function drawLMake(desc) {
  const f = desc && desc.id != null ? filmOf(desc.id) : null;
  openSheet(`<h3 class="mq">${t('lijsten.nieuweLijst')}</h3><div class="sub">${f ? t('lijsten.komtErIn', { t: esc(f.t) }) : t('lijsten.voorbeeld')}</div>${lnewHtml('', t('lijsten.maken'))}`, { tall: true });
  focusLn();
}
/* sheet: een lijst bekijken */
export function drawList(desc) {
  const L = listOf(desc.lid);
  if (!L) { openSheet(`<div class="empty"><b>${t('lijsten.bestaatNiet')}</b></div>`, { tall: true }); return }
  const kaart = it => {
    const d = S.docs.get(keyOf(it.id)), m = META.get(it.id);
    let c = card4(it.id, itemTitle(it), d && d.logs.length ? d.rating : null, !!(d && d.custom) || (!isTmdb(it.id)), m && m.y ? String(m.y) : '');
    if (desc.edit) c = c.replace('data-open=', `aria-label="${t('lijsten.uitLijst')}" data-lrm=`).replace('</button>', `<span class="lx">${svg('x', 3)}</span></button>`);
    return c;
  };
  openSheet(`<h3 class="mq">${esc(L.name)}</h3><div class="sub">${count(L)}</div>
  ${desc.edit ? `<div class="ltools"><button class="pill on" data-act="ledit">${t('lijsten.klaar')}</button></div>` : ''}
  ${desc.ren ? lnewHtml(L.name, t('lijsten.bewaren')) : ''}
  ${L.items.length ? vensterHtml('lijst-' + L.id, L.items, kaart, { cls: 'g4grid' + (desc.edit ? ' edit' : '') }) : `<div class="empty">${mascotte({ staat: 'slapen' })}<b>${t('lijsten.leeg')}</b>${t('lijsten.leegUitleg')}</div>`}
  ${desc.edit ? '' : `<div class="ltools"><button class="pill${desc.ren ? ' on' : ''}" data-act="lren">${t('lijsten.naamWijzigen')}</button>${L.items.length ? `<button class="pill" data-act="ledit">${t('lijsten.filmsWeghalen')}</button>` : ''}<button class="pill dng" data-act="ldel">${desc.confirm ? t('lijsten.nogmaals') : t('lijsten.verwijderen')}</button></div>`}`, { tall: true });
}
