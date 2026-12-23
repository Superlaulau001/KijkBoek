// Het onderste deel van het filmscherm: wat je vrienden schreven, over de film, waar je hem kunt kijken en wat erop lijkt.
import { esc } from '../../core/format.js';
import { t, inLand, lijstTekst } from '../../core/i18n/index.js';
import { isLiked } from '../persoon/logic.js';
import { T, isTmdb } from '../../core/tmdb/client.js';
import { IMG } from '../../core/tmdb/images.js';
import { META, hasFailed, aanraders } from '../../core/tmdb/meta.js';
import { docOf } from '../../core/films.js';
import { SERV, onMyServices } from '../../core/diensten.js';
import { svg } from '../../ui/icon.js';
import { sectieKop } from '../../ui/balk.js';
import { avatar } from '../../ui/avatar.js';
import { cijferTekst } from '../../ui/stars.js';
import { affiche } from '../../ui/affiche.js';
import { pimg, phHtml } from './parts.js';
import { overOf, reviewsMogelijk, vriendenVanFilm } from './logic.js';
import { kaartjesLink } from './kaartjes.js';
import { reviewsAan } from '../reviews/logic.js';
import { genreNaam } from '../zoeken/filters.js';
import { maskeer } from '../../core/moderatie/woordfilter.js';

/** 'Je vrienden schreven': cijfer en tekst per vriend. Weg als niemand de film zag. */
export function vriendenHtml(id) {
  const l = vriendenVanFilm(id); if (!l.length) return '';
  return sectieKop(t('film.vriendenSchreven')) + `<ul class="fvr">${l.map(v => `<li><button ${v.attr || 'disabled'}>${avatar(v.naam, v.id, { maat: 38 })}<span class="fvt"><span class="fvk"><b>${esc(v.naam)}</b>${cijferTekst(v.r)}</span>${v.rev ? `<span class="citaat">${esc(maskeer(v.rev))}</span>` : ''}</span></button></li>`).join('')}</ul>`;
}

const link = p => `<button class="flink" data-person="${p[0]}" data-pname="${esc(p[1])}">${esc(p[1])}</button>`;
/** Knop die een deel eronder openklapt (data-act="fklap" in actions.js). */
const klap = (c, id, klasse, html) => `<button class="${klasse}" data-act="fklap" aria-controls="${id}" aria-expanded="${!!c['open_' + id]}">${html}</button>`;
const vak = (c, id, html) => `<div id="${id}"${c['open_' + id] ? '' : ' hidden'}>${html}</div>`;

function mensenHtml(m) {
  const l = [...m.dir.map(p => ({ id: p[0], name: p[1], ph: p[2], sub: t('film.regie') })), ...m.cast.slice(0, 8).map(p => ({ id: p[0], name: p[1], ph: p[3], sub: p[2] || t('film.acteur') }))];
  return `${m.g?.length ? `<p class="small">${esc(m.g.map(genreNaam).join(', '))}</p>` : ''}<ul class="people">${l.map(p => `<li><button class="person" data-person="${p.id}" data-pname="${esc(p.name)}"><span class="ph">${p.ph ? `<img src="${IMG}w185${p.ph}" alt="" loading="lazy">` : ''}</span><span class="t"><b>${esc(p.name)}</b><small>${esc(p.sub)}</small></span>${isLiked(p.id) ? `<span class="plk">${svg('heart', 2, 'currentColor')}</span>` : ''}</button></li>`).join('')}</ul>`;
}
function overHtml(c, m) {
  const ov = overOf(m), met = m.cast.slice(0, 2), mensen = m.dir.length + m.cast.length;
  if (!ov && !mensen) return '';
  return sectieKop(t('film.overDeFilm')) + (ov ? `<p class="ov${ov.length > 220 && !c.meer ? ' clamp' : ''}" id="ov">${esc(ov)}</p>${ov.length > 220 && !c.meer ? `<button class="linkbtn" data-act="ovmore">${t('film.meerLezen')}</button>` : ''}` : '')
    + (met.length ? `<p class="fmet">${t('film.met', { wie: lijstTekst(met.map(link)) })}</p>` : '')
    + (mensen ? klap(c, 'fmensen', 'linkbtn fklap', t('film.alleMakers') + svg('down', 2.4)) + vak(c, 'fmensen', mensenHtml(m)) : '');
}

const rij = (icoon, tekst, sub = '', pijl = '') => `${svg(icoon)}<span>${tekst}${sub ? `<small>${sub}</small>` : ''}</span>${pijl && svg(pijl, 2.2)}`;
const buiten = (url, html) => `<a class="fdoe" href="${esc(url)}" target="_blank" rel="noopener">${html}</a>`;
/** Waar je de film kunt kijken; een tik toont de hele lijst met logo's. */
function streamHtml(c, m) {
  const w = m.wp || { flat: [], free: [], rent: [], buy: [] }, stream = [...w.flat, ...w.free];
  const rows = [[t('film.streamen'), w.flat], [t('film.gratis'), w.free], [t('film.huren'), w.rent], [t('film.kopen'), w.buy]].filter(r => r[1] && r[1].length);
  const tekst = onMyServices(m).length ? t('film.opJeDienst') : stream.length ? t('film.opDienst', { d: esc(stream[0][1]) }) : t('film.nietStreamen', { inLand: inLand() });
  if (!rows.length) return `<div class="fdoe">${rij('play', tekst, t('film.bronJustWatch'))}</div>`;
  const lijst = rows.map(([n, a]) => `<div class="prov"><span>${n}</span><div class="logos">${a.slice(0, 8).map(p => `<img src="${IMG}w92${p[2]}" alt="${esc(p[1])}" title="${esc(p[1])}" class="${SERV.has(p[0]) ? 'mine' : ''}" loading="lazy">`).join('')}</div></div>`).join('');
  return klap(c, 'fwaar', 'fdoe', rij('play', tekst, t('film.bronJustWatch'), 'down')) + vak(c, 'fwaar', lijst + (w.link ? `<a class="linkbtn" href="${esc(w.link)}" target="_blank" rel="noopener">${t('film.alleOpties')}</a>` : ''));
}
/** Eén rij per ding dat je kunt doen: streamen, naar de bioscoop (flags.kaartjes), trailer (buiten de app) en reviews. */
function doeHtml(c, m) {
  const { f, d } = c, bios = m && kaartjesLink({ id: f.id, t: m.t, y: m.y }), full = m && m.full;
  const h = (bios ? buiten(bios, rij('cal', t('film.kaartjes'), t('film.kaartjesBron'), 'chev')) : '') + (full ? streamHtml(c, m) : '')
    + (full && m.tr ? buiten('https://www.youtube.com/watch?v=' + m.tr, rij('clips', t('film.trailer'), '', 'chev')) : '')
    + (reviewsMogelijk(d, isTmdb(f.id) && (!!T.key || reviewsAan())) ? `<button class="fdoe" data-act="reviews">${rij('quote', t('film.alleReviews'), '', 'chev')}</button>` : '');
  return h && `<div class="fdoen">${h}</div>`;
}
function lijktHtml(m) {
  const recs = aanraders(m); if (!recs.length) return '';
  return sectieKop(t('film.lijktHierop')) + `<div class="hscroll flijkt">${recs.map(r => `<button class="affk" data-open="${r.id}">${affiche(r.p ? `<span class="po">${pimg(r.p, 'w185')}</span>` : phHtml(r.t, false), docOf(r.id)?.rating)}<span class="vo">${esc(r.t)}</span></button>`).join('')}</div>`;
}

/** Welke gegevens van TMDB er in beeld staan: het moment van ophalen, 'mis' (ophalen lukt echt niet) of '' (nog bezig). */
export function detailStaat(id) { const m = META.get(id); return m?.full ? String(m.at || 0) : hasFailed(id) ? 'mis' : '' }
/** Alles onder je kijkbeurten; op een groot scherm staan de twee delen ergens anders (groot.css). data-full: detailStaat (verandert die, dan tekent refreshFilm dit deel opnieuw) */
export function detailHtml(c) {
  const { f } = c, m = f.custom ? null : META.get(f.id), full = !!(m && m.full), staat = detailStaat(f.id);
  if (f.custom) return `<div id="fdet"><div class="fover">${doeHtml(c, null)}</div></div>`;
  if (full && T.key) return `<div id="fdet" data-full="${staat}"><div class="fover">${overHtml(c, m)}${doeHtml(c, m)}</div><div class="flijk">${lijktHtml(m)}</div></div>`;
  return `<div id="fdet" data-full="${staat}"><div class="fover">${doeHtml(c, m)}<p class="small">${!T.key ? t('film.tmdbUit') : staat === 'mis' ? t('film.geenGegevens') : navigator.onLine ? t('film.detailsLaden') : t('film.detailsOffline')}</p></div></div>`;
}
