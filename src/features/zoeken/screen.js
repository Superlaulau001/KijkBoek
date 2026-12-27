// Zoeken-tab ('browse'): het zoekveld, de resultaten tijdens het typen, en de films bij een filter.
// Zonder zoekwoord en zonder filter: open.js. De knoppen onder het veld: veld.js. Zoek je vrienden in plaats van films: vrienden-screen.js.
import { flags } from '../../flags.js';
import { $, zetHtml, zetRijen } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { S, markStale } from '../../core/shell.js';
import { docOf, titelVan } from '../../core/films.js';
import { META } from '../../core/tmdb/meta.js';
import { zodraLos } from '../../core/vinger.js';
import { t, lijstTekst } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { chip } from '../../ui/chip.js';
import { avatar } from '../../ui/avatar.js';
import { cijferTekst } from '../../ui/stars.js';
import { skeletKaart, skeletRijen } from '../../ui/skelet.js';
import { posterCard } from '../../ui/card.js';
import { mascotte } from '../../ui/mascotte.js';
import { pimg, phHtml, poster } from '../film/parts.js';
import { tmdbOn, results, zorgVoorZoeken, brFresh, brMaybeLoad, brErbij } from './logic.js';
import { BR, perKeer, brFilms, brMeer, brOnderweg } from './bladeren.js';
import { activeChips, anyFree } from './filters.js';
import { markeer } from './markeer.js';
import { openHtml, raadAan } from './open.js';
import { melding } from './melding.js';
import { waarHtml, zetKop } from './veld.js';
import { vriendenUit } from './vrienden-screen.js';
import { inVrienden } from './waar.js';

export function syncBack() { const b = $('#tback'); if (b) b.hidden = !(S.tab === 'browse' && !inVrienden() && tmdbOn() && activeChips().length) }
/** Staan er nu films bij een filter (of de open pagina)? Dus geen zoekwoord, en je zoekt geen vrienden. */
const bladert = () => S.tab === 'browse' && !S.q.trim() && !inVrienden();

/** Na bladeren: opnieuw tekenen (klaar = er kwam iets binnen: alleen als je nog op Zoeken zonder zoekwoord staat, anders zodra je terugkomt). */
export function brDone(klaar) { if (klaar) zodraLos(brBinnen); else renderResults() }
function brBinnen() {
  if (!bladert()) return markStale('browse');
  renderResults(); kijkOnderaan();
}
/** Er zijn zoekresultaten binnen. Niet tekenen onder je vinger: dan verspringt de lijst net als je een film aantikt. */
export const zoekBinnen = () => zodraLos(renderResults);
/** Bijna onderaan de films bij je filter (minder dan een scherm te gaan)? Dan komen er vanzelf bij. Pas als je zelf scrolt: eerst zie je er PER_KEER.
 *  Vullen die een heel groot scherm nog niet, dan valt er niets te scrollen en komen de volgende er meteen bij. */
export function kijkOnderaan() {
  const sc = $('#scroller'); if (!bladert() || !BR.key || (!sc.scrollTop && sc.scrollHeight > sc.clientHeight)) return;
  if (sc.scrollHeight - sc.scrollTop - sc.clientHeight < sc.clientHeight) brErbij(brDone, true);
}

export function renderResults() {
  syncBack(); zetKop();
  const res = $('#res'); if (!res) return;
  const veld = $('.search', $('#v-browse')), typt = !!S.q, wie = inVrienden();
  $('.clear', veld).hidden = !typt; $('.filterknop', veld).hidden = typt || wie || !tmdbOn();
  if (wie) { const v = vriendenUit(); veld.classList.toggle('bezig', !!v.bezig); zetHtml(res, v.html); return zeg(v.zeg) }
  if (!S.q.trim()) { veld.classList.remove('bezig'); zeg(''); tekenBladeren(res); brMaybeLoad(brDone); return }
  zorgVoorZoeken(zoekBinnen);   // bijv. terug naar Zoeken of terug online: zoeken als dat nog moet
  const r = results();
  veld.classList.toggle('bezig', r.zoekt || r.meerBezig);   // dun balkje onder het zoekveld: de lijst verspringt niet
  zetHtml(res, zoekHtml(r)); zeg(r.zoekt ? '' : hoeveel(r));
}
/** Wat er gevonden is, voor VoiceOver: pas als het antwoord er is. */
function zeg(tekst = '') { const el = $('#zstand'); if (el && el.textContent !== tekst) el.textContent = tekst }
const hoeveel = r => { const n = r.rows.length + r.makers.length; return n ? t('zoeken.gevonden', { n }) : t(leeg(r)) };
/** Waarom er niets staat. */
const leeg = r => (r.offline ? 'zoeken.geenInternet' : r.uit ? 'zoeken.sleutelWerktNiet' : r.fout ? 'zoeken.zoekFout' : 'zoeken.nietsGevondenKort');

/** Filmrij: titel met wat je typte in kleur, jaar en regisseur, en jouw cijfer. sub = een eigen onderregel. */
function filmRij({ f, sub }) {
  const d = docOf(f.id), m = META.get(f.id) || {}, titel = d ? titelVan(d) : m.t || f.t;
  const onder = sub || (f.custom ? t('film.zelfToegevoegd') : [m.y, ...(m.dir || []).slice(0, 2).map(x => x[1])].filter(Boolean).join(', '));
  const rechts = d && d.rating ? cijferTekst(d.rating, { jij: true }) : d && d.watch ? chip(t('ui.kijklijst')) : '';
  return `<li><button class="zrij" data-open="${f.id}">${f.custom ? phHtml(titel, true) : poster(f.id, 'w154', titel)}<span class="t"><b>${markeer(titel, S.q)}</b><small>${esc(onder)}</small></span>${rechts}</button></li>`;
}

const makerRij = m => `<li><button class="zrij maker" data-person="${m.id}" data-pname="${esc(m.naam)}">${m.foto ? `<span class="zfoto">${pimg(m.foto, 'w185')}</span>` : avatar(m.naam, m.id, { maat: 46 })}<span class="t"><b>${esc(m.naam)}</b><small>${esc(t('zoeken.maker.' + m.soort, { films: lijstTekst(m.films) }))}</small></span></button></li>`;

/** Het denkende maatje (als hij aan staat) met een korte zin, en eventueel een knop. */
const denkt = (kop, uitleg, onder) => `<div class="zniets">${mascotte({ staat: 'denken' })}<p>${t(kop)}<br><span>${t(uitleg)}</span></p></div>${onder || ''}`;

/** De lijst bij een zoekwoord. 'Die ken ik niet' pas als het antwoord er echt is; tot dan plaatshouders of de vorige treffers. */
function zoekHtml(r) {
  const fout = melding(t('zoeken.zoekFout'), 'zoekopnieuw'), weg = melding(t('zoeken.sleutelWerktNiet')), makers = r.makers.length ? `<ul class="zlijst">${r.makers.map(makerRij).join('')}</ul>` : '';
  // alles gezien en toch niet gevonden (een studentenfilm met een gewone titel): zelf toevoegen kan hier ook
  const erniet = r.zoekt || r.oud || r.meer || r.offline || r.uit || r.fout ? '' : melding(t('zoeken.nietErbij'), 'zelftoe', 'zoeken.zelfToevoegen');
  if (!r.rows.length) {
    if (makers) return makers + erniet;
    if (r.zoekt) return `<div class="zlaadt">${skeletRijen(6)}</div>`;
    if (r.offline) return denkt('zoeken.geenInternet', 'zoeken.alleenEigen');
    if (r.uit) return weg;
    if (r.fout) return fout;
    // 'Die ken ik niet.' zegt het maatje; zonder maatje een gewone zin
    return denkt(flags.mascotte ? 'zoeken.nietsGevonden' : 'zoeken.nietsGevondenKort', 'zoeken.nietsGevondenUitleg', `<button class="btn" data-act="zelftoe">${t('zoeken.zelfToevoegen')}</button>`);
  }
  return `<ul class="zlijst${r.oud ? ' verouderd' : ''}"${r.oud ? ' aria-busy="true"' : ''}>${r.rows.map(filmRij).join('')}</ul>`
    + (r.offline ? `<p class="hint">${t('zoeken.alleenEigen')}</p>` : r.uit ? weg : r.fout ? fout : '')
    + (r.meer ? (r.meerMis ? melding(t('zoeken.ladenMislukt'), 'more') : `<button class="more" data-act="more"${r.meerBezig ? ' aria-disabled="true"' : ''}>${t(r.meerBezig ? 'ui.laden' : 'zoeken.meerResultaten')}</button>`) : '') + makers + erniet;
}

export function viewSearch(m) {
  if (!$('#q', m)) {
    const l = t('zoeken.zoekEenFilm');
    m.innerHTML = `<div class="zkop"><button class="zterug" id="tback" data-act="fhome" aria-label="${t('ui.terugFilters')}" hidden>${svg('back', 2.2)}</button><div class="search">${svg('browse', 2)}<input id="q" type="search" placeholder="${l}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" aria-label="${l}"><button class="filterknop" data-act="fcats" aria-label="${t('zoeken.alleFilters')}">${svg('schuiven', 2)}</button><button class="clear" data-act="clearq" aria-label="${t('zoeken.leegmaken')}" hidden>${svg('x', 2.2)}</button></div>${waarHtml()}</div><p class="vo" id="zstand" role="status"></p><div id="res"></div>`;
    $('#q').value = S.q;
  }
  renderResults();
}

function gridCard(x) {
  const d = docOf(x.id), r = d && d.logs.length && d.rating;
  return posterCard({ id: x.id, posterHtml: x.p ? `<span class="po">${pimg(x.p, 'w185')}</span>` : phHtml(x.t, false), title: x.t, rating: r });   // nooit een TMDB-score tonen (ook niet bij Top): sorteren erop mag, laten zien niet
}

/**
 * Zonder zoekwoord: de open pagina, of de films bij je filters. De films en wat eronder staat gaan los in hun eigen rij
 * (zetRijen): wat er al staat blijft staan als er films bijkomen, dus er knippert of verspringt niets terwijl je scrolt.
 */
function tekenBladeren(res) {
  const ch = tmdbOn() ? activeChips() : [];
  if (!ch.length) return zetHtml(res, tmdbOn() ? openHtml() : melding(t('zoeken.tmdbWeg')) + raadAan());
  const oud = BR.oud || !brFresh(), films = brFilms().slice(0, oud ? perKeer() : undefined);
  const wissen = `<button class="add" data-act="fclear">${svg('x')}${t('zoeken.allesWissen')}</button>`;
  const onder = oud || BR.busy ? [`<p class="vo" role="status">${t('ui.laden')}</p>`]
    : BR.err ? [melding(t(BR.err), 'bretry'), wissen]
      : brMeer() ? [] : films.length ? [wissen] : [denkt('zoeken.geenFilms', 'zoeken.geenFilmsUitleg'), wissen];
  zetRijen(res, `<div class="zchips">${ch.map(c => `<button class="aan" data-frm="${c.k}" aria-label="${t('zoeken.weghalenLabel', { l: esc(c.l) })}">${esc(c.l)}${svg('x', 2.6)}</button>`).join('')}${anyFree() ? `<button data-act="fcats">${svg('plus', 2.6)}${t('zoeken.filterKnop')}</button>` : ''}</div>
  ${ch.some(c => c.k === 'serv') ? `<p class="src">${t('kijklijst.bron')}</p>` : ''}
  <div class="grid3${oud ? ' verouderd' : ''}" data-rij="films"${oud ? ' aria-busy="true"' : ''}></div>
  <div data-rij="onder"></div>`, { films: [...films.map(gridCard), ...Array(brOnderweg()).fill(skeletKaart)], onder });
}
