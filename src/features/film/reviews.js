// Reviews in een eigen sheet onder het filmscherm: eerst jouw eigen review(s), dan openbare reviews van vrienden en van
// andere kijkers (fase 2, S4: features/reviews, alleen als dat aan staat), daarna die van TMDB-gebruikers (Engels, zonder
// cijfers). De volgorde van de bronnen staat in reviewbronnen.js.
import { openScherm } from '../../ui/scherm.js';
import { $ } from '../../core/dom.js';
import { esc, fmtDate, fmtR } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { T, isTmdb, tmdb } from '../../core/tmdb/client.js';
import { keyBad } from '../../core/tmdb/meta.js';
import { topS, drawTop, keepTop } from '../../core/sheets.js';
import { registerActions } from '../../core/actions.js';
import { opOnline, opVoorgrond } from '../../core/levensloop.js';
import { button } from '../../ui/button.js';
import { samenvoegen, zonderOpmaak } from './reviewbronnen.js';
import { mascotte } from '../../ui/mascotte.js';
import { onderFilm, meerOnderFilm, verversOnder } from '../reviews/logic.js';
import { reviewVanAnder } from '../reviews/screen.js';
import { meldKnop, verbergKnop } from '../melden/screen.js';
import { tmdbVerborgen } from '../melden/logic.js';

const REV = new Map();   // film-id -> {items, page, pages, total, busy, err, open}

/**
 * TMDB-reviews bevatten soms wat opmaak: tags weghalen, alinea's houden.
 * Via DOMParser (een los, 'inert' document): daar laden geen afbeeldingen en draait geen code. Een losse div met
 * innerHTML is NIET veilig: `<img src=x onerror=…>` voert daar wel code uit (getest in nachtwerk D1).
 */
function revText(s) {
  const doc = new globalThis.DOMParser().parseFromString(String(s || '').replace(/<br\s*\/?>/gi, '\n'), 'text/html');
  doc.querySelectorAll('script, style').forEach(e => e.remove());
  return zonderOpmaak((doc.body.textContent || '').replace(/\r/g, '')).replace(/\n{3,}/g, '\n\n').trim();
}

async function loadReviews(id, page) {
  const st = REV.get(id) || { items: [], page: 0, pages: 1, total: 0 }; st.busy = true; st.err = false; REV.set(id, st);
  try {
    const j = await tmdb(`/movie/${id}/reviews`, { page });
    st.items.push(...(j.results || []).map(r => ({
      a: (r.author_details && r.author_details.name) || r.author || (r.author_details && r.author_details.username) || t('film.revOnbekend'),
      id: /^[0-9a-f]{24}$/.test(r.id || '') ? r.id : null,   // om te verbergen of te melden (S6)
      u: (r.author_details && r.author_details.username) || '', d: (r.created_at || '').slice(0, 10), c: revText(r.content), url: /^https:\/\//i.test(r.url || '') ? r.url : ''   // alleen echte webadressen (geen javascript:)
    })).filter(r => r.c));
    st.page = j.page || page; st.pages = j.total_pages || 1; st.total = j.total_results || st.items.length;
  } catch (e) { st.err = true; if (e.auth) keyBad() }
  st.busy = false;
  const d = topS(); if (d && d.k === 'reviews' && d.id === id) drawTop();
}

/** Lukte het laden de vorige keer niet, dan bij de volgende tekening opnieuw: van TMDB en van andere kijkers. */
export function reviewsOpnieuw(id) {
  const st = REV.get(id); if (st?.err && !st.busy && !st.items.length) REV.delete(id);
  verversOnder('m' + id, { naFout: true });
}
/** Staat de melding dat het niet lukte er nog? Dan nog eens proberen: met de knop, en vanzelf als het internet of de app terugkomt. */
function nogEens() { const d = topS(); if (d?.k === 'reviews' && d.mis) { reviewsOpnieuw(d.id); keepTop() } }
opOnline(nogEens); opVoorgrond(nogEens);

/** Bij het openen van een film alvast de eerste reviews ophalen (zodat de knop direct werkt). */
export function preloadReviews(id) {
  if (isTmdb(id) && T.key && !REV.has(id)) setTimeout(() => { if (!REV.has(id) && navigator.onLine) loadReviews(id, 1) }, 600);
}

const skelet = n => '<div class="rsk"><i></i><i></i><i style="width:92%"></i><i style="width:70%"></i></div>'.repeat(n);

/** Eén review: jouw eigen (label, cijfer, datum, hele tekst), van een andere kijker, of een van TMDB (Engels, inklapbaar). */
function revHtml(r, st) {
  if (r.bron === 'gebruikers') return reviewVanAnder(r, { vriend: r.vriend });
  if (r.bron === 'eigen') return `<article class="rev open"><div class="rh"><b>${t('film.revJouw')}</b><small>${[r.r ? t('film.revSterren', { c: fmtR(r.r) }) : '', r.d ? fmtDate(r.d) : ''].filter(Boolean).join(', ')}</small></div><p class="rt citaat">${esc(r.c)}</p></article>`;
  const op = st.open && st.open.has(r.i); return `<article class="rev${op ? ' open' : ''}" data-i="${r.i}"><div class="rh"><b>${esc(r.a)}</b><small>${r.d ? fmtDate(r.d) : ''}</small></div>
    <p class="rt citaat" lang="en">${esc(r.c)}</p>${op ? '' : `<button class="linkbtn" data-act="revopen">${t('film.revVerder')}</button>`}${r.url ? `<a class="linkbtn rl" href="${esc(r.url)}" target="_blank" rel="noopener">${t('film.revOpTmdb')}</a>` : ''}${verbergKnop(r.id)}${meldKnop({ soort: 'tmdb_review', doel: r.id, filmId: st && st.filmId })}</article>`;
}

const herteken = () => { if (topS()?.k === 'reviews') drawTop() };

/** Sheet 'reviews': desc = {id, t, eigen} (eigen = jouw reviews, zie reviewbronnen.js). Eigen, kijkers van de app, dan TMDB. */
export function drawReviews(desc) {
  const id = desc.id, eigen = desc.eigen || [], metTmdb = isTmdb(id) && !!T.key, st = metTmdb ? REV.get(id) : null;
  if (metTmdb && !st) loadReviews(id, 1);
  const g = isTmdb(id) ? onderFilm('m' + id, herteken) : null;   // null: openbare reviews staan uit
  const gebruikers = g ? [...g.vrienden.map(r => ({ ...r, vriend: true })), ...g.anderen] : [];
  const weg = st ? tmdbVerborgen(st.items.map(r => r.id).filter(Boolean), herteken) : new Set();   // verborgen (S6)
  if (st) st.filmId = id;
  const tmdbItems = st ? st.items.map((r, i) => ({ ...r, i })).filter(r => !weg.has(r.id)) : [], aantal = st ? (st.total || 0) - weg.size : 0;
  const head = { titel: t('film.reviews'), onder: esc(desc.t) + (aantal > 0 ? ', ' + t('film.revAantal', { n: aantal }) : '') };
  const laden = (metTmdb && (!st || (st.busy && !st.items.length))) || !!(g && g.laadt);
  const tmdbFout = !!(st && st.err && !st.items.length), fout = tmdbFout || !!(g && g.fout && !gebruikers.length);
  desc.mis = tmdbFout || !!g?.fout;
  if (!eigen.length && !gebruikers.length && !tmdbItems.length && !(st && st.items.length && st.page < st.pages)) {
    if (laden) { desc.wasLoading = true; openScherm(head, '<div class="revs">' + skelet(3) + '</div>', { smal: true }); return }
    if (fout) { openScherm(head, `<div class="empty storing">${mascotte({ staat: 'verdrietig' })}<b>${t('film.revFout')}</b>${t('film.revFoutUitleg')}${button({ label: t('ui.opnieuwProberen'), act: 'revnog', variant: 'pri' })}</div>`, { smal: true }); return }
    const [kop, uitleg] = weg.size ? ['revVerborgen', 'revVerborgenUitleg'] : ['revGeen', g ? 'revGeenNiemand' : 'revGeenUitleg'];   // er was er wel een, maar jij of beheer verborg hem
    openScherm(head, `<div class="empty">${mascotte({ staat: 'slapen' })}<b>${t('film.' + kop)}</b>${t('film.' + uitleg)}</div>`, { smal: true }); return;
  }
  const fade = desc.wasLoading; desc.wasLoading = false;
  const lijst = samenvoegen({ eigen, gebruikers, tmdb: tmdbItems });
  const laatsteG = lijst.map(r => r.bron).lastIndexOf('gebruikers');
  const meerG = g && g.meer ? `<button class="more" data-act="rvMeerOnder" data-id="${id}"${g.laadtMeer ? ' disabled' : ''}>${g.laadtMeer ? t('film.laden') : t('reviews.meer')}</button>` : '';
  const items = lijst.map((r, i) => revHtml(r, st) + (i === laatsteG ? meerG : '')).join('');
  openScherm(head, `<div class="revs${fade ? ' fade' : ''}">${items}${laden ? skelet(2) : ''}</div>
    ${g && g.fout ? `<p class="small">${t('reviews.onderFilmFout')}</p>` : ''}
    ${st && st.err ? `<p class="small" role="status">${t('film.revFout')}</p>` : ''}
    ${desc.mis ? `<div class="acts">${button({ label: t('ui.opnieuwProberen'), act: 'revnog' })}</div>` : ''}
    ${st && st.page < st.pages ? `<button class="more" id="revmore" data-act="revmore" data-id="${id}">${t('film.revMeer')}</button>` : ''}
    ${tmdbItems.length ? `<p class="small">${t('film.revBron')}</p>` : ''}`, { smal: true });
  // "Lees verder" alleen tonen als de tekst echt is ingekort
  requestAnimationFrame(() => document.querySelectorAll('#panel .rev').forEach(r => { const p = r.querySelector('.rt'), b = r.querySelector('[data-act=revopen]'); if (p && b && p.scrollHeight <= p.clientHeight + 2) b.remove() }));
}

registerActions({
  rvMeerOnder(b) { const id = +b.dataset.id; meerOnderFilm('m' + id, herteken); drawTop() },
  revmore(b) {
    const id = +b.dataset.id, st = REV.get(id); if (!st || st.busy || st.page >= st.pages) return;
    loadReviews(id, st.page + 1); const m = $('#revmore'); if (m) { m.textContent = t('film.laden'); m.disabled = true }
  },
  revnog: nogEens,
  revopen(b) {
    const r = b.closest('.rev'), d = topS(), st = d && REV.get(d.id);
    r.classList.add('open'); b.remove(); if (st) (st.open || (st.open = new Set())).add(+r.dataset.i);
  }
});
