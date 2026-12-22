// Zoeken-tab ('browse'): het zoekveld, de resultaten tijdens het typen, en de films bij een filter.
// Zonder zoekwoord en zonder filter: open.js.
import { $, zetHtml } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { S } from '../../core/shell.js';
import { docOf, titelVan } from '../../core/films.js';
import { META } from '../../core/tmdb/meta.js';
import { t, lijstTekst } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { chip } from '../../ui/chip.js';
import { avatar } from '../../ui/avatar.js';
import { cijferTekst } from '../../ui/stars.js';
import { skeletRaster, skeletRijen } from '../../ui/skelet.js';
import { posterCard } from '../../ui/card.js';
import { mascotte } from '../../ui/mascotte.js';
import { pimg, phHtml, poster } from '../film/parts.js';
import { tmdbOn, results, zorgVoorZoeken, BR, brFresh, brMaybeLoad } from './logic.js';
import { activeChips, anyFree } from './filters.js';
import { markeer } from './markeer.js';
import { openHtml, raadAan } from './open.js';

export function syncBack() { const b = $('#tback'); if (b) b.hidden = !(S.tab === 'browse' && tmdbOn() && activeChips().length) }

/** Na bladeren: opnieuw tekenen (fin = klaar met laden: alleen als je nog op Zoeken zonder zoekwoord staat). */
export const brDone = fin => { if (!fin || (S.tab === 'browse' && !S.q.trim())) renderResults() };

export function renderResults() {
  syncBack();
  const res = $('#res'); if (!res) return;
  const veld = $('.search', $('#v-browse')), typt = !!S.q;
  $('.clear', veld).hidden = !typt; $('.filterknop', veld).hidden = typt || !tmdbOn();
  if (!S.q.trim()) { veld.classList.remove('bezig'); zetHtml(res, bladerHtml()); brMaybeLoad(brDone); return }
  zorgVoorZoeken(renderResults);   // bijv. terug naar Zoeken of terug online: zoeken als dat nog moet
  const r = results();
  veld.classList.toggle('bezig', r.zoekt || r.meerBezig);   // dun balkje onder het zoekveld: de lijst verspringt niet
  zetHtml(res, zoekHtml(r));
}

/** Filmrij: titel met wat je typte in kleur, jaar en regisseur, en jouw cijfer. sub = een eigen onderregel. */
function filmRij({ f, sub }) {
  const d = docOf(f.id), m = META.get(f.id) || {}, titel = d ? titelVan(d) : m.t || f.t;
  const onder = sub || (f.custom ? t('film.zelfToegevoegd') : [m.y, ...(m.dir || []).slice(0, 2).map(x => x[1])].filter(Boolean).join(', '));
  const rechts = d && d.rating ? cijferTekst(d.rating, { jij: true }) : d && d.watch ? chip(t('ui.kijklijst')) : '';
  return `<li><button class="zrij" data-open="${f.id}">${f.custom ? phHtml(titel, true) : poster(f.id, 'w154', titel)}<span class="t"><b>${markeer(titel, S.q)}</b><small>${esc(onder)}</small></span>${rechts}</button></li>`;
}

const makerRij = m => `<li><button class="zrij maker" data-person="${m.id}" data-pname="${esc(m.naam)}">${m.foto ? `<span class="zfoto">${pimg(m.foto, 'w185')}</span>` : avatar(m.naam, m.id, { maat: 46 })}<span class="t"><b>${esc(m.naam)}</b><small>${esc(t('zoeken.maker.' + m.soort, { films: lijstTekst(m.films) }))}</small></span></button></li>`;

/** Het denkende maatje met een korte zin, en eventueel een knop. */
const denkt = (kop, uitleg, onder) => `<div class="zniets">${mascotte({ staat: 'denken' })}<p>${t(kop)}<br><span>${t(uitleg)}</span></p></div>${onder || ''}`;
const melding = (tekst, act) => `<div class="zfout"><span>${esc(tekst)}</span>${act ? `<button data-act="${act}">${t('zoeken.opnieuw')}</button>` : ''}</div>`;

/** De lijst bij een zoekwoord. 'Die ken ik niet' pas als het antwoord er echt is; tot dan plaatshouders of de vorige treffers. */
function zoekHtml(r) {
  const fout = melding(t('zoeken.zoekFout'), 'zoekopnieuw'), makers = r.makers.length ? `<ul class="zlijst">${r.makers.map(makerRij).join('')}</ul>` : '';
  if (!r.rows.length) {
    if (makers) return makers;
    if (r.zoekt) return `<div class="zlaadt">${skeletRijen(6)}</div>`;
    if (r.offline) return denkt('zoeken.geenInternet', 'zoeken.alleenEigen');
    if (r.fout) return fout;
    return denkt('zoeken.nietsGevonden', 'zoeken.nietsGevondenUitleg', `<button class="btn" data-act="zelftoe">${t('zoeken.zelfToevoegen')}</button>`);
  }
  return `<ul class="zlijst${r.oud ? ' verouderd' : ''}"${r.oud ? ' aria-busy="true"' : ''}>${r.rows.map(filmRij).join('')}</ul>`
    + (r.offline ? `<p class="hint">${t('zoeken.alleenEigen')}</p>` : r.fout ? fout : '')
    + (r.meer ? `<button class="more" data-act="more"${r.meerBezig ? ' disabled' : ''}>${t(r.meerBezig ? 'ui.laden' : 'zoeken.meerResultaten')}</button>` : '') + makers;
}

export function viewSearch(m) {
  if (!$('#q', m)) {
    const l = t('zoeken.zoekEenFilm');
    m.innerHTML = `<div class="zkop"><button class="zterug" id="tback" data-act="fhome" aria-label="${t('ui.terugFilters')}" hidden>${svg('back', 2.2)}</button><div class="search">${svg('browse', 2)}<input id="q" type="search" placeholder="${l}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" aria-label="${l}"><button class="filterknop" data-act="fcats" aria-label="${t('zoeken.alleFilters')}">${svg('schuiven', 2)}</button><button class="clear" data-act="clearq" aria-label="${t('zoeken.leegmaken')}" hidden>${svg('x', 2.2)}</button></div></div><div id="res"></div>`;
    $('#q').value = S.q;
  }
  renderResults();
}

function gridCard(x) {
  const d = docOf(x.id), r = d && d.logs.length && d.rating;
  return posterCard({ id: x.id, posterHtml: x.p ? `<span class="po">${pimg(x.p, 'w185')}</span>` : phHtml(x.t, false), title: x.t, rating: r });   // nooit een TMDB-score tonen (ook niet bij Top): sorteren erop mag, laten zien niet
}

/** Zonder zoekwoord: de open pagina, of de films bij je filters. */
function bladerHtml() {
  if (!tmdbOn()) return melding(t('zoeken.tmdbWeg')) + raadAan();
  const ch = activeChips();
  if (!ch.length) return openHtml();
  const state = BR.busy ? (BR.items.length && !BR.oud ? skeletRaster(3) : '')
    : BR.err ? melding(BR.err, 'bretry')
      : !BR.items.length && brFresh() ? denkt('zoeken.geenFilms', 'zoeken.geenFilmsUitleg')
        : BR.page < BR.total ? `<button class="more" data-act="brmore">${t('zoeken.meerFilms')}</button>` : '';
  return `<div class="zchips">${ch.map(c => `<button class="aan" data-frm="${c.k}" aria-label="${t('zoeken.weghalenLabel', { l: esc(c.l) })}">${esc(c.l)}${svg('x', 2.6)}</button>`).join('')}${anyFree() ? `<button data-act="fcats">${svg('plus', 2.6)}${t('zoeken.filterKnop')}</button>` : ''}</div>
  ${BR.items.length ? `<div class="grid3${BR.oud ? ' verouderd' : ''}"${BR.oud ? ' aria-busy="true"' : ''}>${BR.items.map(gridCard).join('')}</div>` : BR.busy ? skeletRaster(9) : ''}
  ${state}${BR.items.length && ch.some(c => c.k === 'serv') ? `<p class="src">${t('kijklijst.bron')}</p>` : ''}
  <button class="add" data-act="fclear">${svg('x')}${t('zoeken.allesWissen')}</button>`;
}
