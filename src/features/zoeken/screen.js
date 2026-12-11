// Zoeken-tab ('browse'): zoekbalk, resultaten, en zonder zoekwoord: kijkprofielen, snelle filters of het filterraster.
import { $, zetHtml } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { colorOf } from '../../core/rating-color.js';
import { S } from '../../core/shell.js';
import { docOf } from '../../core/films.js';
import { t, locale } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { skeletRaster, skeletRijen } from '../../ui/skelet.js';
import { posterCard } from '../../ui/card.js';
import { pimg, phHtml, filmRow } from '../film/parts.js';
import { tmdbOn, hasServices, results, catalogInfo, zorgVoorZoeken, BR, brFresh, brMaybeLoad } from './logic.js';
import { genres, runtimeKeys, activeChips, anyFree, kprofs } from './filters.js';
import { mascotte } from '../../ui/mascotte.js';

let kp = [];
/** Kijkprofiel i (zoals laatst getoond). */
export const kprof = i => kp[i];

const sugBtn = () => `<button class="suggest" data-act="suggest" style="margin-top:28px">${svg('dice', 1.7)}<span><b>${t('zoeken.raadAan')}</b><small>${tmdbOn() ? t('zoeken.raadAanUitleg') : t('zoeken.raadAanSleutel')}</small></span></button>`;

export function syncBack() { const b = $('#tback'); if (b) b.hidden = !(S.tab === 'browse' && tmdbOn() && activeChips().length) }

/** Na bladeren: opnieuw tekenen (fin = klaar met laden: alleen als je nog op Zoeken zonder zoekwoord staat). */
export const brDone = fin => { if (!fin || (S.tab === 'browse' && !S.q.trim())) renderResults() };

export function renderResults() {
  syncBack();
  const res = $('#res'); if (!res) return;
  $('.clear').hidden = !S.q;
  const zoekbalk = $('.search', $('#v-browse'));
  if (!S.q.trim()) { if (zoekbalk) zoekbalk.classList.remove('bezig'); zetHtml(res, browseHtml()); brMaybeLoad(brDone); return }
  zorgVoorZoeken(renderResults);   // bijv. terug naar Zoeken of terug online: zoeken als dat nog moet
  const r = results();
  if (zoekbalk) zoekbalk.classList.toggle('bezig', r.zoekt || r.meerBezig);   // dun balkje onder het zoekveld: de lijst verspringt niet
  zetHtml(res, zoekHtml(r));
}

/** De lijst bij een zoekwoord. 'Niets gevonden' pas als het antwoord er echt is; tot dan plaatshouders of de vorige treffers. */
function zoekHtml(r) {
  const fout = `<div class="notice"><span>${t('zoeken.zoekFout')}</span><button data-act="zoekopnieuw">${t('zoeken.opnieuw')}</button></div>`;
  if (!r.rows.length) {
    if (r.zoekt) return skeletRijen(6);
    if (r.offline) return `<div class="empty">${mascotte({ staat: 'denken' })}<b>${t('zoeken.geenInternet')}</b>${t('zoeken.alleenEigen')}</div>`;
    if (r.fout) return fout;
    return `<div class="empty">${mascotte({ staat: 'denken' })}<b>${t('zoeken.nietsGevonden')}</b>${t('zoeken.nietsGevondenUitleg')}</div>`;
  }
  return `<ul class="list${r.oud ? ' verouderd' : ''}"${r.oud ? ' aria-busy="true"' : ''}>${r.rows.map(x => filmRow(x.f, x.sub)).join('')}</ul>`
    + (r.offline ? `<p class="hint">${t('zoeken.alleenEigen')}</p>` : r.fout ? fout : '')
    + (r.meer ? `<button class="more" data-act="more"${r.meerBezig ? ' disabled' : ''}>${t(r.meerBezig ? 'ui.laden' : 'zoeken.meerResultaten')}</button>` : '');
}

export function viewSearch(m) {
  if (!$('#q', m)) {
    m.innerHTML = `<div class="search">${svg('browse')}<input id="q" type="search" placeholder="${t('zoeken.zoekEenFilm')}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" aria-label="${t('zoeken.zoekEenFilm')}"><button class="clear" data-act="clearq" aria-label="${t('zoeken.leegmaken')}" hidden>${svg('x', 2.2)}</button></div><div id="res"></div>`;
    $('#q').value = S.q;
  }
  renderResults();
}

function gridCard(x) {
  const d = docOf(x.id), r = d && d.logs.length && d.rating;
  return posterCard({ id: x.id, posterHtml: x.p ? `<span class="po">${pimg(x.p, 'w185')}</span>` : phHtml(x.t, false), title: x.t, rating: r, subHtml: S.flt.list === 'top' && x.va ? `<span class="tsc" style="color:${colorOf(Math.round(x.va * 10))}">★ ${Math.round(x.va * 10)}</span>` : '' });
}

function quickHtml() {
  kp = kprofs();
  const chips = (arr, attr) => `<div class="qch">${arr.map(([v, l]) => `<button class="pill" ${attr}="${v}">${esc(l)}</button>`).join('')}</div>`;
  const kleur = (p, i) => p.kleur ? `var(--kp-${p.kleur})` : `var(--kp-${i % 8 + 1})`;
  return `<h2 class="sec">${t('zoeken.waarZin')}</h2><div class="hscroll kps">${kp.map((p, i) => `<button class="kp" data-kp="${i}" style="--kc:${kleur(p, i)}"><b>${esc(p.t)}</b><small>${esc(p.s)}</small></button>`).join('')}</div>
  <div class="bgrp">${t('zoeken.filter.genre')}</div>${chips(genres(), 'data-qg')}
  <div class="bgrp">${t('zoeken.groep.tijd')}</div>${chips([['recent', t('zoeken.netUit')], ...[2020, 2010, 2000, 1990, 1980].map(d => [String(d), t('zoeken.jaren', { d: d < 2000 ? String(d).slice(2) : d })]), ['classic', t('zoeken.chip.classic')]], 'data-qt')}
  <div class="bgrp">${t('zoeken.duur')}</div>${chips(runtimeKeys.map(k => [k, t('zoeken.duurKort.' + k)]), 'data-qr')}
  ${hasServices() ? `<div class="bgrp">${t('zoeken.groep.kijken')}</div>${chips([['1', t('zoeken.chip.serv')]], 'data-qs')}` : ''}
  <button class="brow qmore" data-act="fcats"><span>${t('zoeken.meerFilters')}</span>${svg('chev', 2)}</button>`;
}

function browseHtml() {
  const c = catalogInfo();
  const info = c.state === 'uit' ? '' : c.state === 'laden' ? t('zoeken.catalogusLaden') : c.state === 'fout' ? t('zoeken.catalogusFoutLang') : c.state === 'verlopen' ? t('zoeken.alleenOnline') : t('zoeken.zoekOpTitel', { n: c.n.toLocaleString(locale()) });
  if (!tmdbOn()) return `${info ? `<p class="hint">${info}</p>` : ''}<div class="notice"><span>${t('zoeken.tmdbWeg')}</span></div>${sugBtn()}`;
  const ch = activeChips();
  if (!ch.length) return (c.state === 'ok' || !info ? '' : `<p class="hint">${info}</p>`) + quickHtml() + sugBtn();
  const state = BR.busy ? (BR.items.length && !BR.oud ? skeletRaster(3) : '')
    : BR.err ? `<div class="notice"><span>${esc(BR.err)}</span><button data-act="bretry">${t('zoeken.opnieuw')}</button></div>`
      : !BR.items.length && brFresh() ? `<div class="empty">${mascotte({ staat: 'denken' })}<b>${t('zoeken.geenFilms')}</b>${t('zoeken.geenFilmsUitleg')}</div>`
        : BR.page < BR.total ? `<button class="more" data-act="brmore">${t('zoeken.meerFilms')}</button>` : '';
  return `<div class="chips">${ch.map(c => `<button class="chip2" data-frm="${c.k}" aria-label="${t('zoeken.weghalenLabel', { l: esc(c.l) })}">${esc(c.l)}${svg('x', 2.6)}</button>`).join('')}${anyFree() ? `<button class="chip2 add" data-act="fcats">${svg('plus', 2.6)}${t('zoeken.filterKnop')}</button>` : ''}</div>
  ${BR.items.length ? `<div class="grid3${BR.oud ? ' verouderd' : ''}"${BR.oud ? ' aria-busy="true"' : ''}>${BR.items.map(gridCard).join('')}</div>` : BR.busy ? skeletRaster(9) : ''}
  ${state}${BR.items.length && ch.some(c => c.k === 'serv') ? `<p class="src">${t('kijklijst.bron')}</p>` : ''}
  <button class="add" data-act="fclear">${svg('x')}${t('zoeken.allesWissen')}</button>${sugBtn()}`;
}
