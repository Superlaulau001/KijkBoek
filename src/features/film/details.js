// Alles over de film zelf op de filmpagina: waar hij over gaat, de filmstrook, wat je vrienden schreven, waar je hem kunt kijken en wat erop lijkt.
// Elke functie geeft de html van één deel ('' als er niets is); screen.js zet hem neer.
import { esc } from '../../core/format.js';
import { t, inLand, lijstTekst } from '../../core/i18n/index.js';
import { isLiked } from '../persoon/logic.js';
import { T, isTmdb } from '../../core/tmdb/client.js';
import { IMG } from '../../core/tmdb/images.js';
import { META, hasFailed, hapert, aanraders } from '../../core/tmdb/meta.js';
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
import { melding } from '../zoeken/melding.js';
import { maskeer } from '../../core/moderatie/woordfilter.js';

/** De naam van een maker of acteur in een zin: een tik opent zijn pagina. p = [id, naam, …] */
export const persoonLink = p => `<button class="flink" data-person="${p[0]}" data-pname="${esc(p[1])}">${esc(p[1])}</button>`;
/** De gegevens van TMDB als ze er helemaal zijn, anders null. */
const compleet = f => { const m = f.custom || !T.key ? null : META.get(f.id); return m?.full ? m : null };

/** Waar de film over gaat en wie erin spelen. Zijn de gegevens er nog niet, dan een plaatshouder, of waarom ze er niet zijn (bij een storing met 'Opnieuw'). */
export function plotHtml(c) {
  const { f } = c, m = compleet(f); if (f.custom) return '';
  if (!m) {
    const waarom = !T.key ? 'tmdbUit' : hasFailed(f.id) ? 'geenGegevens' : navigator.onLine ? '' : 'detailsOffline';
    return waarom ? `<p class="small">${t('film.' + waarom)}</p>` : hapert(f.id) ? melding(t('film.detailsMislukt'), 'filmWeer') : `<span class="skelet-regel"></span><span class="skelet-regel"></span><span class="skelet-regel kort"></span><span class="vo">${t('film.detailsLaden')}</span>`;
  }
  const ov = overOf(m), met = m.cast.slice(0, 2), lang = ov.length > 220 && !c.meer;
  return (ov ? `<p class="ov${lang ? ' clamp' : ''}" id="ov">${esc(ov)}</p>${lang ? `<button class="linkbtn" data-act="ovmore">${t('film.meerLezen')}</button>` : ''}` : '')
    + (met.length ? `<p class="fmet">${t('film.met', { wie: lijstTekst(met.map(persoonLink)) })}</p>` : '');
}

const trailerLink = m => `href="https://www.youtube.com/watch?v=${esc(m.tr)}" target="_blank" rel="noopener"`;   // buiten de app, nooit een speler erin
/** De filmstrook: het affiche (een tik maakt het groot), en een beeld uit de film met de trailer erop. */
export function strookHtml(f) {
  const m = f.custom || !T.key ? null : META.get(f.id); if (!m?.p && !m?.b) return '';
  const beeld = m.b ? pimg(m.b, 'w780') : '';
  return `<div class="strook"><div class="fbeelden">${m.p ? `<button id="fpo" data-act="posterGroot" aria-label="${t('film.posterGroot')}"><span class="po">${pimg(m.p, 'w342')}</span></button>` : ''}${
    m.tr ? `<a class="ftrail" ${trailerLink(m)}>${beeld}<span>${svg('play')}${t('film.trailer')}</span></a>` : beeld && `<span class="fstil">${beeld}</span>`}</div></div>`;
}

/** 'Je vrienden schreven': cijfer en tekst per vriend. Weg als niemand de film zag. */
export function vriendenHtml(id) {
  const l = vriendenVanFilm(id); if (!l.length) return '';
  return sectieKop(t('film.vriendenSchreven')) + `<ul class="fvr">${l.map(v => `<li><button ${v.attr || 'disabled'}>${avatar(v.naam, v.id)}<span class="fvt"><span class="fvk"><b>${esc(v.naam)}</b>${cijferTekst(v.r)}</span>${v.rev ? `<span class="citaat">${esc(maskeer(v.rev))}</span>` : ''}</span></button></li>`).join('')}</ul>`;
}

/** Knop die een deel eronder openklapt (data-act="fklap" in actions.js). */
const klap = (c, id, html) => `<button class="fdoe" data-act="fklap" aria-controls="${id}" aria-expanded="${!!c['open_' + id]}">${html}</button>`;
const vak = (c, id, html) => `<div class="fvak" id="${id}"${c['open_' + id] ? '' : ' hidden'}>${html}</div>`;
const rij = (icoon, tekst, sub = '') => `${svg(icoon)}<span>${tekst}${sub ? `<small>${sub}</small>` : ''}</span>`;

/** Waar je de film kunt kijken; een tik toont de hele lijst met logo's. */
function streamHtml(c, m) {
  const w = m.wp || { flat: [], free: [], rent: [], buy: [] }, stream = [...w.flat, ...w.free];
  const rows = [[t('film.streamen'), w.flat], [t('film.gratis'), w.free], [t('film.huren'), w.rent], [t('film.kopen'), w.buy]].filter(r => r[1] && r[1].length);
  const tekst = onMyServices(m).length ? t('film.opJeDienst') : stream.length ? t('film.opDienst', { d: esc(stream[0][1]) }) : t('film.nietStreamen', { inLand: inLand() });
  if (!rows.length) return `<div class="fdoe">${rij('tv', tekst, t('film.bronJustWatch'))}</div>`;
  const lijst = rows.map(([n, a]) => `<div class="prov"><span>${n}</span><div class="logos">${a.slice(0, 8).map(p => `<img src="${IMG}w92${p[2]}" alt="${esc(p[1])}" title="${esc(p[1])}" class="${SERV.has(p[0]) ? 'mine' : ''}" loading="lazy">`).join('')}</div></div>`).join('');
  return klap(c, 'fwaar', rij('tv', tekst, t('film.bronJustWatch'))) + vak(c, 'fwaar', lijst + (w.link ? `<a class="linkbtn" href="${esc(w.link)}" target="_blank" rel="noopener">${t('film.alleOpties')}</a>` : ''));
}
/** Iedereen die de film maakte, met de genres erboven. */
function mensenHtml(c, m) {
  const l = [...m.dir.map(p => ({ id: p[0], name: p[1], ph: p[2], sub: t('film.regie') })), ...m.cast.slice(0, 8).map(p => ({ id: p[0], name: p[1], ph: p[3], sub: p[2] || t('film.acteur') }))];
  if (!l.length) return '';
  return klap(c, 'fmensen', rij('sociaal', t('film.alleMakers'))) + vak(c, 'fmensen', `${m.g?.length ? `<p class="small">${esc(m.g.map(genreNaam).join(', '))}</p>` : ''}<ul class="people">${l.map(p => `<li><button class="person" data-person="${p.id}" data-pname="${esc(p.name)}"><span class="ph">${p.ph ? `<img src="${IMG}w185${p.ph}" alt="" loading="lazy">` : ''}</span><span class="t"><b>${esc(p.name)}</b><small>${esc(p.sub)}</small></span>${isLiked(p.id) ? `<span class="plk">${svg('heart', 2, 'currentColor')}</span>` : ''}</button></li>`).join('')}</ul>`);
}
/** Eén rij per ding dat je kunt doen: naar de bioscoop (flags.kaartjes), streamen, alle makers en alle reviews. */
export function doeHtml(c) {
  const { f, d } = c, m = f.custom ? null : META.get(f.id), vol = compleet(f), bios = m && kaartjesLink({ id: f.id, t: m.t, y: m.y });
  const h = (bios ? `<a class="fdoe" href="${esc(bios)}" target="_blank" rel="noopener">${rij('cal', t('film.kaartjes'), t('film.kaartjesBron'))}</a>` : '') + (vol ? streamHtml(c, vol) + mensenHtml(c, vol) : '')
    + (vol?.tr && !m.p && !m.b ? `<a class="fdoe" ${trailerLink(vol)}>${rij('play', t('film.trailer'))}</a>` : '')   // geen enkel beeld, dus ook geen filmstrook
    + (reviewsMogelijk(d, isTmdb(f.id) && (!!T.key || reviewsAan())) ? `<button class="fdoe" data-act="reviews">${rij('quote', t('film.alleReviews'))}</button>` : '');
  return h && `<div class="fdoen">${h}</div>`;
}
export function lijktHtml(f) {
  const m = compleet(f), recs = m ? aanraders(m) : []; if (!recs.length) return '';
  return sectieKop(t('film.lijktHierop')) + `<div class="hscroll flijkt">${recs.map(r => `<button class="affk" data-open="${r.id}">${affiche(r.p ? `<span class="po">${pimg(r.p, 'w185')}</span>` : phHtml(r.t, false), docOf(r.id)?.rating)}<span class="vo">${esc(r.t)}</span></button>`).join('')}</div>`;
}
