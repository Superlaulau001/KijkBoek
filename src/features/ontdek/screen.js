// Ontdek-tab: genrechips, 'Nieuw talent' en de planken.
import { esc, today, fmtDate, fmtShort, cap } from '../../core/format.js';
import { zetHtml } from '../../core/dom.js';
import { openSheet } from '../../core/sheets.js';
import { t, inLand } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { balk, balkKnop } from '../../ui/balk.js';
import { skeletLijst } from '../../ui/skelet.js';
import { pimg, addwBtn } from '../film/parts.js';
import { tmdbOn, shelves, stateOf } from './logic.js';
import { mascotte } from '../../ui/mascotte.js';

function dcard(x) {
  const td = today(), soon = x.d > td;
  const dl = x.d ? (x.d.slice(0, 4) === td.slice(0, 4) ? fmtShort(x.d) : fmtDate(x.d)) : '';
  return `<div class="dcard"><div class="dpo"><button data-open="${x.id}" aria-label="${esc(x.t)}"><span class="po">${pimg(x.p, 'w185')}</span></button>${addwBtn(x.id)}</div>
  <button class="dt" data-open="${x.id}"><span class="dtag${soon ? ' soon' : ''}">${t(soon ? 'ontdek.binnenkort' : 'ontdek.netUit')}</span><b>${esc(x.t)}</b><span class="meta">${esc([x.y, x.g.join(', ')].filter(Boolean).join(' · '))}</span>${dl ? `<span class="when">${svg('cal', 2)}${cap(t(soon ? 'ontdek.vanaf' : 'ontdek.sinds', { datum: dl, inLand: inLand() }))}</span>` : ''}<span class="ov">${esc(x.ov)}</span></button></div>`;
}
const genreChips = sh => { const D = stateOf(sh.id); return `<div class="dchips">${sh.genres.map(id => `<button class="pill${D.g === id ? ' on' : ''}" data-dgen="${sh.id}|${id}">${t('ontdek.genre.' + id)}</button>`).join('')}</div>` };
function feed(sh) {
  const D = stateOf(sh.id);   // laden gebeurt vooraf in laadPlanken (index.js)
  if (D.items.length) return `<h2 class="sec">${t(sh.titel)}</h2>` + D.items.map(dcard).join('')
    + (D.busy ? skeletLijst(2) : D.page < D.pages ? `<button class="more" data-dmore="${sh.id}">${t('ontdek.meerFilms')}</button>` : '');
  if (D.busy) return `<h2 class="sec">${t(sh.titel)}</h2>` + skeletLijst(3);
  if (D.err) return `<div class="empty">${mascotte({ staat: 'verdrietig' })}<b>${t('ontdek.fout')}</b>${t(navigator.onLine ? 'ontdek.probeerOpnieuw' : 'ontdek.internetNodig')}<br><button class="pill" style="margin-top:12px" data-dretry="${sh.id}">${t('zoeken.opnieuw')}</button></div>`;
  return `<div class="empty">${mascotte({ staat: 'denken' })}<b>${t('zoeken.nietsGevonden')}</b>${t('ontdek.anderGenre')}</div>`;
}

export function viewDiscover(m) {
  const talent = `<button class="talent" data-act="talent"><span class="tic">${svg('spark', 1.9)}</span><span class="tt"><b>${t('ontdek.talent')}</b><small>${t('ontdek.talentUitleg')}</small></span>${svg('chev', 2)}</button>`;
  if (!tmdbOn()) { zetHtml(m, talent + `<div class="notice"><span>${t('ontdek.tmdbWeg')}</span></div>`); return }
  const snel = balk(balkKnop('cards', 'data-act="swipe"', t('ontdek.snelRaten')));
  const [eerste, ...rest] = shelves();
  // de chips van de eerste plank staan bovenaan, daarna 'Nieuw talent' en de planken (zoals het altijd was)
  zetHtml(m, snel + (eerste ? genreChips(eerste) : '') + talent + [eerste, ...rest].filter(Boolean).map(sh => (sh === eerste ? '' : genreChips(sh)) + feed(sh)).join(''));
}

export function drawTalent() {
  const li = k => `<ul class="tlist">${t('ontdek.talentSheet.' + k).split('|').map(x => `<li>${x}</li>`).join('')}</ul>`;
  openSheet(`<h3 class="mq">${t('ontdek.talent')}</h3><div class="sub">${t('ontdek.talentSheet.sub')}</div>
  <div class="sect"><h4>${t('ontdek.talentSheet.krijgKop')}</h4>${li('krijg')}</div>
  <div class="sect"><h4>${t('ontdek.talentSheet.vraagKop')}</h4>${li('vraag')}</div>
  <p class="small">${t('ontdek.talentSheet.binnenkort')}</p>
  <div class="acts"><button class="btn" data-act="back">${t('ontdek.sluiten')}</button></div>`);
}
