// Alles van een vriend: zijn films, reviews of lijsten (venster 'vanVriend': {naam: id, soort, sort, n}) en één lijst
// (venster 'lijstVan': {naam: id, id}). Alleen tekenen.
import { esc } from '../../core/format.js';
import { openSheet } from '../../core/sheets.js';
import { t, fmtKort } from '../../core/i18n/index.js';
import { maskeer } from '../../core/moderatie/woordfilter.js';
import { META, want } from '../../core/tmdb/meta.js';
import { docOf } from '../../core/films.js';
import { button } from '../../ui/button.js';
import { affiche } from '../../ui/affiche.js';
import { cijferTekst } from '../../ui/stars.js';
import { kopBalk } from '../../ui/balk.js';
import { card4, phHtml, bigPoster } from '../film/parts.js';
import { meldKnop } from '../melden/screen.js';
import { bron } from './bron.js';
import { standHtml, laadFout } from './stand.js';

const tk = (k, v) => t('vrienden.sam.' + k, v);
export const EERST = 60, MEER = 120;
/** Titel van een film van een vriend; een zelf toegevoegde heeft die vriend zelf getypt, dus door het woordfilter. */
export function titelBij(f) { if (f.custom) return maskeer(f.titel || ''); want(f.id, false); return META.get(f.id)?.t || docOf(f.id)?.t || f.titel || t('ui.onbekendeFilm') }

/** Een film in het raster. Een eigen film van een ander kun je niet openen: die bestaat alleen daar. */
const kaart = f => { const titel = titelBij(f); return f.custom ? `<div class="g4">${affiche(phHtml(titel, false), f.r, true)}<b>${esc(titel)}</b></div>` : card4(f.id, titel, f.r, false, '', true) };

function filmsHtml(d, films) {
  const sort = d.sort === 'datum' ? 'datum' : 'cijfer', n = d.n || EERST;
  const rij = [...films].sort((a, b) => (sort === 'datum' ? (b.moment || 0) - (a.moment || 0) : (b.r || 0) - (a.r || 0) || (b.moment || 0) - (a.moment || 0)));
  return `<div class="csort">${['cijfer', 'datum'].map(k => `<button class="pill${sort === k ? ' on' : ''}" aria-pressed="${sort === k}" data-pv-sort="${k}">${t('profiel.sort.' + k)}</button>`).join('')}</div>
    <div class="g4grid">${rij.slice(0, n).map(kaart).join('')}</div>${rij.length > n ? `<div class="acts">${button({ label: t('vrienden.echt.pv.meer', { n: rij.length - n }), act: 'pvMeer' })}</div>` : ''}`;
}
const reviewHtml = (r, p) => { const titel = titelBij({ id: r.filmId, custom: r.custom, titel: r.titel }), film = r.custom ? phHtml(titel, true) : `<button data-open="${r.filmId}" aria-label="${esc(titel)}">${bigPoster(r.filmId, titel, 'w154')}</button>`;
  return `<li>${film}<div><b>${esc(titel)}</b><span>${cijferTekst(r.r)}<small>${r.moment ? fmtKort(r.moment) : ''}</small></span><q class="citaat">${esc(maskeer(r.citaat))}</q>${r.kb ? meldKnop({ soort: 'review', doel: r.kb, wie: p.gebruikersnaam }) : ''}</div></li>` };
const lijstHtml = (l, p) => `<li><button data-vlijst="${esc(l.id)}" data-van="${esc(p.id)}"><span class="lposters">${l.films.slice(0, 4).map(id => bigPoster(id, '', 'w154')).join('')}</span><b>${esc(maskeer(l.naam))}</b><small>${t('lijsten.aantal', { n: l.aantal })}</small></button></li>`;

/** Er is (nu) niets te laten zien: aan het laden, een fout met 'Opnieuw proberen', privé geworden, of weg. */
const niets = (s, naam, weg) => standHtml(s, laadFout, 'samenOpnieuw') || `<p class="vstand">${s.stand === 'prive' ? esc(tk('prive', { naam })) : t('vrienden.echt.pv.' + weg)}</p>`;
export function drawVanVriend(d) {
  bron().laadSamen?.(d.naam);
  const s = bron().samen(d.naam), p = s.persoon, naam = p?.naam || '';
  const inhoud = s.stand !== 'ok' ? niets(s, naam, 'weg')
    : d.soort === 'films' ? filmsHtml(d, s.ander) : d.soort === 'reviews' ? `<ul class="vreviews">${s.reviews.map(r => reviewHtml(r, p)).join('')}</ul>` : `<ul class="vlijsten">${s.lijsten.map(l => lijstHtml(l, p)).join('')}</ul>`;
  openSheet(`${kopBalk({ titel: esc(tk(d.soort + 'Van', { naam })) })}<div class="vvan">${inhoud}</div>`, { kaal: true, tabs: true, smal: d.soort !== 'films' });
}
export function drawVriendLijst(d) {
  bron().laadSamen?.(d.naam);
  const s = bron().samen(d.naam), l = s.lijsten?.find(x => x.id === d.id), p = s.persoon;
  if (!l) return openSheet(kopBalk({ titel: esc(p?.naam || '') }) + niets(s.fout ? { ...s, stand: 'fout' } : s, p?.naam || '', 'lijstWeg'), { kaal: true, tabs: true, smal: true });
  const films = (l.items || l.films.map(id => ({ id }))).map(f => ({ ...f, r: s.ander.find(x => x.id === f.id)?.r }));
  openSheet(`${kopBalk({ titel: esc(maskeer(l.naam)), onder: esc(`${p.naam}, ${t('lijsten.aantal', { n: l.aantal })}`) })}<div class="vvan">${films.length ? `<div class="g4grid">${films.map(kaart).join('')}</div>` : `<p class="vstand">${t('vrienden.echt.pv.lijstLeeg')}</p>`}
    ${bron().voorbeeld ? '' : meldKnop({ soort: 'lijst', doel: l.id, wie: p.gebruikersnaam })}</div>`, { kaal: true, tabs: true });
}
