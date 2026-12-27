// Lijsten: je lijsten naast elkaar, lijst kiezen, nieuwe lijst en een lijst bekijken.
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
/** Drie beelden naast elkaar; heeft een lijst er minder, dan blijft de rest leeg. */
function strookCel(it) {
  if (!it) return '<span></span>';
  const c = coverOf(it), p = c.b || c.p;
  return p ? pimg(p, 'w780') : c.laden ? '<span></span>' : `<i class="pt">${esc(c.titel)}</i>`;
}
const lijstKaart = L => `<button class="lkaart" ${L.attr || `data-list="${esc(L.id)}"`}><span class="lstrook">${[0, 1, 2].map(i => strookCel(L.items[i])).join('')}</span><b>${esc(L.name)}</b><small>${count(L)}</small></button>`;
/** Je lijsten, twee naast elkaar (Profiel). max = hooguit zoveel; eerst = een kaart vooraan die geen eigen lijst is: {name, items, attr} (je kijklijst). */
export function listsGrid(max = Infinity, eerst = null) {
  const eigen = lists().slice(0, max), kaarten = eerst ? [eerst, ...eigen] : eigen;
  return (kaarten.length ? `<div class="lgrid">${kaarten.map(lijstKaart).join('')}</div>` : '') + (eigen.length ? '' : `<p class="puitleg">${t('lijsten.geen')}</p>`);
}
/** preventScroll: het venster staat dan nog onder het scherm, en WebKit schoof er de hele app voor omhoog. */
export function focusLn() { const el = $('#ln'); if (el) { el.focus({ preventScroll: true }); const n = el.value.length; try { el.setSelectionRange(n, n) } catch (e) {} } }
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
