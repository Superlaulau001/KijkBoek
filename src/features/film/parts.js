// Filmonderdelen die veel features gebruiken: posters (met laden via TMDB), filmrijen, posterkaarten,
// persoonsrijen en de knop 'op kijklijst'. Gebruik deze in plaats van zelf posters op te bouwen.
import { esc, fmtDate } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { T, isTmdb } from '../../core/tmdb/client.js';
import { IMG } from '../../core/tmdb/images.js';
import { META, want, hasFailed } from '../../core/tmdb/meta.js';
import { docOf, lastDate, titelVan } from '../../core/films.js';
import { onMyServices } from '../../core/diensten.js';
import { isGroot } from '../../core/groot.js';
import { saveBar, hideSaveBar } from '../../core/savebar.js';
import { toast } from '../../core/toast.js';
import { svg } from '../../ui/icon.js';
import { posterImg as pimg, posterPlaceholder as phHtml } from '../../ui/poster.js';
import { scoreBadge } from '../../ui/stars.js';
import { chip } from '../../ui/chip.js';
import { filmRow as filmRowHtml } from '../../ui/row.js';
import { posterCard } from '../../ui/card.js';
import { affiche, afficheBericht } from '../../ui/affiche.js';

export { pimg, phHtml };

// Nog geen gegevens: een leeg vak (laadt nog). Lukt het ophalen echt niet (bijv. niet meer bij TMDB), dan de titel.
export const laadtNog = (id, m) => !m && isTmdb(id) && !hasFailed(id);

/** Kleine poster (vraagt de gegevens op als ze er nog niet zijn). '' zonder TMDB. */
export function poster(id, size = 'w154', title = '') {
  if (!T.key) return '';
  const m = META.get(id); want(id, false);
  if ((m && !m.p) || (!m && hasFailed(id))) return phHtml(title || (m && m.t), size === 'w154');
  return `<span class="po">${m && m.p ? pimg(m.p, size) : ''}</span>`;
}

/** Grote poster of een vlak met de titel. */
export function bigPoster(id, title, size = 'w185') {
  const m = META.get(id); if (m && m.p) return `<span class="po">${pimg(m.p, size)}</span>`;
  if (laadtNog(id, m) && T.key) { want(id, false); return '<span class="po"></span>' }
  return phHtml(title, false);
}

/** Breed beeld uit een film; anders het affiche (bijgesneden) of een vlak met de eerste letter. doek = op een groot scherm staat het heel breed in beeld. */
export function breedBeeld(id, title, { custom = false, maat = 'w780', doek = false } = {}) {
  if (custom || !T.key) return phHtml(title, true);
  const m = META.get(id); want(id, false);
  if (m?.b || m?.p) return `<span class="po">${pimg(m.b || m.p, doek && m.b && isGroot() ? 'w1280' : maat)}</span>`;
  return laadtNog(id, m) ? '<span class="po"></span>' : phHtml(title, true);
}

/** Logo's van jouw diensten waarop de film staat (max. 3). */
export function myLogos(id) {
  const l = onMyServices(META.get(id)).slice(0, 3);
  return l.length ? `<span class="minilogos">${l.map(p => `<img src="${IMG}w92${p[2]}" alt="${esc(p[1])}" loading="lazy">`).join('')}</span>` : '';
}

const gezien = dag => (dag ? t('film.gezienOp', { datum: fmtDate(dag) }) : t('film.gezien'));   // een kijkbeurt kan zonder datum zijn (import)
/**
 * Filmrij in een lijst. f = {id, t, custom}. sub = onderregel (standaard: jaar + 'Gezien op').
 * opts: {logos: diensten rechts tonen, rank: nummer, naam: sub begint met een naam (een rol), dus met een hoofdletter}
 */
export function filmRow(f, sub, opts = {}) {
  const d = docOf(f.id); const r = d && d.rating; const m = META.get(f.id);
  const title = d ? titelVan(d) : m && m.t ? m.t : f.t;
  let s = sub ?? (f.custom ? t('film.zelfToegevoegd') : d && d.logs.length ? gezien(lastDate(d)) : '');
  if (m && m.y && !f.custom) s = m.y + (s ? ', ' + (opts.naam ? s : s[0].toLowerCase() + s.slice(1)) : '');
  const right = opts.logos ? myLogos(f.id) : (d && d.watch && !r ? chip(t('ui.kijklijst')) : '');
  return filmRowHtml({ id: f.id, posterHtml: f.custom ? (T.key ? phHtml(title, true) : '') : poster(f.id, 'w154', title), title, sub: s, rightHtml: right, rating: r, rank: opts.rank });
}

/** Posterkaart in een raster: poster met cijfer, titel en een onderregel. ander = het cijfer is van iemand anders. */
export function card4(id, title, r, custom, sub, ander = false) {
  const m = META.get(id); if (!custom && isTmdb(id)) want(id, false);
  const po = T.key && !custom && m && m.p ? `<span class="po">${pimg(m.p, 'w185')}</span>` : (T.key && !custom && laadtNog(id, m) ? '<span class="po"></span>' : phHtml(title, false));
  return posterCard({ id, posterHtml: po, title, rating: r, sub, soort: 'g4', ander });
}

/**
 * Alleen het affiche als knop: met linksboven jouw cijfer als je dat gaf, of met een witte strook (bericht: tekst,
 * bijv. een datum). De titel is er voor VoiceOver; heeft de film geen affiche, dan staat hij op het vlak.
 */
export function afficheKnop(id, title, { custom = false, maat = 'w185', bericht = '' } = {}) {
  const d = docOf(id), po = custom ? phHtml(title, false) : bigPoster(id, title, maat);
  return `<button class="affk" data-open="${id}">${bericht ? afficheBericht(po, esc(bericht)) : affiche(po, d && d.logs.length ? d.rating : null)}<span class="vo">${esc(title)}</span></button>`;
}

/** Rij met een regisseur of acteur. e = {id, name, ph, sum, n} */
export function personRow(e, sub) {
  return `<li><button class="person" data-person="${e.id}" data-pname="${esc(e.name)}"><span class="ph">${e.ph ? `<img src="${IMG}w185${e.ph}" alt="" loading="lazy">` : ''}</span><span class="t"><b>${esc(e.name)}</b><small>${esc(sub)}</small></span>${e.sum ? scoreBadge(e.sum / e.n) : ''}</button></li>`;
}

/** Ronde knop + / ✓ op een filmkaart (data-wadd). */
export function addwBtn(id) {
  const d = docOf(id), on = d && d.watch;
  return `<button class="addw${on ? ' on' : ''}" data-wadd="${id}" aria-label="${waddLabel(on)}">${svg(on ? 'check' : 'plus', 2.4)}</button>`;
}
const waddLabel = on => (on ? t('ui.opKijklijst') : t('ui.zetOpKijklijst'));
/** De knop staat er al en de film ging op of van je kijklijst: teken en label mee (een filmtitel vóór het label blijft staan). */
export function zetWadd(b, on) {
  b.classList.toggle('on', on); b.innerHTML = svg(on ? 'check' : 'plus', 2.4);
  b.setAttribute('aria-label', (b.getAttribute('aria-label') || '').replace(waddLabel(!on), waddLabel(on)));
}

/** Melding na kijklijst aan/uit: balk met 'Aan lijst toevoegen', of 'Van je kijklijst gehaald'. */
export function watchMsg(d) { if (d.watch) saveBar(d.id); else { hideSaveBar(); toast(t('film.vanKijklijst')) } }
