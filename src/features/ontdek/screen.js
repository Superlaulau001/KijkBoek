// Ontdek-tab: genrechips, 'Nieuw talent' en de planken.
import { esc, today, fmtDate, fmtShort } from '../../core/format.js';
import { zetHtml } from '../../core/dom.js';
import { openSheet } from '../../core/sheets.js';
import { t } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { balk, balkKnop } from '../../ui/balk.js';
import { skeletLijst } from '../../ui/skelet.js';
import { afficheBericht } from '../../ui/strook.js';
import { pimg, addwBtn } from '../film/parts.js';
import { voorJouPlank, meerPlanken } from '../start/planken.js';
import { tmdbOn, shelves, stateOf } from './logic.js';
import { mascotte } from '../../ui/mascotte.js';

function dcard(x) {
  const td = today(), soon = x.d > td;
  const dl = x.d ? (x.d.slice(0, 4) === td.slice(0, 4) ? fmtShort(x.d) : fmtDate(x.d)) : '';
  const po = `<span class="po">${pimg(x.p, 'w185')}</span>`;
  return `<div class="dcard"><div class="dpo"><button data-open="${x.id}" aria-label="${esc(x.t)}">${dl ? afficheBericht(po, t(soon ? 'ontdek.vanaf' : 'ontdek.sinds', { datum: dl })) : po}</button>${addwBtn(x.id)}</div>
  <button class="dt" data-open="${x.id}"><b>${esc(x.t)}</b><span class="meta">${esc([x.y, x.g.join(', ')].filter(Boolean).join(', '))}</span><span class="ov">${esc(x.ov)}</span></button></div>`;
}
const genreChips = sh => { const D = stateOf(sh.id); return `<div class="dchips">${sh.genres.map(id => `<button class="pill${D.g === id ? ' on' : ''}" data-dgen="${sh.id}|${id}">${t('ontdek.genre.' + id)}</button>`).join('')}</div>` };
function feed(sh) {
  const D = stateOf(sh.id);   // laden gebeurt vooraf in laadPlanken (index.js)
  if (D.items.length) return D.items.slice(0, D.toon).map(dcard).join('')
    + (D.busy ? skeletLijst(2) : D.toon < D.items.length || D.page < D.pages ? `<button class="more" data-dmore="${sh.id}">${t('ontdek.meerFilms')}</button>` : '');
  if (D.busy) return skeletLijst(3);
  if (D.err) return `<div class="empty">${mascotte({ staat: 'verdrietig' })}<b>${t('ontdek.fout')}</b>${t(navigator.onLine ? 'ontdek.probeerOpnieuw' : 'ontdek.internetNodig')}<br><button class="pill" style="margin-top:12px" data-dretry="${sh.id}">${t('zoeken.opnieuw')}</button></div>`;
  return `<div class="empty">${mascotte({ staat: 'denken' })}<b>${t('zoeken.nietsGevonden')}</b>${t('ontdek.anderGenre')}</div>`;
}

export function viewDiscover(m) {
  const talent = `<button class="talent" data-act="talent"><span class="tic">${svg('spark', 1.9)}</span><span class="tt"><b>${t('ontdek.talent')}</b><small>${t('ontdek.talentUitleg')}</small></span>${svg('chev', 2)}</button>`;
  if (!tmdbOn()) { zetHtml(m, talent + `<div class="notice"><span>${t('ontdek.tmdbWeg')}</span></div>`); return }
  const snel = balk(balkKnop('cards', 'data-act="swipe"', t('ontdek.snelRaten')));
  const klein = sh => `<h2 class="sec">${t(sh.titel)}</h2>${genreChips(sh)}${feed(sh)}`;
  // eerst je dagelijkse top 10, dan de kleine films en nieuwe makers, daarna de andere planken
  zetHtml(m, snel + voorJouPlank() + shelves().map(klein).join('') + talent + meerPlanken());
}

export function drawTalent() {
  const li = k => `<ul class="tlist">${t('ontdek.talentSheet.' + k).split('|').map(x => `<li>${x}</li>`).join('')}</ul>`;
  openSheet(`<h3 class="mq">${t('ontdek.talent')}</h3><div class="sub">${t('ontdek.talentSheet.sub')}</div>
  <div class="sect"><h4>${t('ontdek.talentSheet.krijgKop')}</h4>${li('krijg')}</div>
  <div class="sect"><h4>${t('ontdek.talentSheet.vraagKop')}</h4>${li('vraag')}</div>
  <p class="small">${t('ontdek.talentSheet.binnenkort')}</p>
  <div class="acts"><button class="btn" data-act="back">${t('ontdek.sluiten')}</button></div>`);
}
