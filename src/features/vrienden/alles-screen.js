// Alles van een vriend: zijn films, reviews of lijsten (venster 'vanVriend': {naam: id, soort, sort, n}) en één lijst
// (venster 'lijstVan': {naam: id, id}). Een lijst is een affiche, net als die van jou (features/lijsten). Alleen tekenen.
import { esc } from '../../core/format.js';
import { openSheet } from '../../core/sheets.js';
import { vensterHtml } from '../../core/venster.js';
import { t, fmtKort } from '../../core/i18n/index.js';
import { maskeer } from '../../core/moderatie/woordfilter.js';
import { META, want } from '../../core/tmdb/meta.js';
import { docOf } from '../../core/films.js';
import { button } from '../../ui/button.js';
import { affiche } from '../../ui/affiche.js';
import { cijferTekst } from '../../ui/stars.js';
import { kopBalk } from '../../ui/balk.js';
import { card4, phHtml, bigPoster } from '../film/parts.js';
import { afficheKnop } from '../lijsten/affiche.js';
import { afficheVanAnder } from '../lijsten/logic.js';
import { lijstPagina } from '../lijsten/affiche-pagina.js';
import { meldKnop } from '../melden/screen.js';
import { bron } from './bron.js';
import { laadLijst, lijstStand } from './lijst-logic.js';
import { standHtml, laadFout } from './stand.js';

const tk = (k, v) => t('vrienden.sam.' + k, v);
export const EERST = 60, MEER = 120;
/** Titel van een film van een vriend; een zelf toegevoegde heeft die vriend zelf getypt, dus door het woordfilter. */
export function titelBij(f) { if (f.custom) return maskeer(f.titel || ''); want(f.id, false); return META.get(f.id)?.t || docOf(f.id)?.t || f.titel || t('ui.onbekendeFilm') }

/** Een film in het raster. Een eigen film van een ander kun je niet openen: die bestaat alleen daar. */
const kaart = f => { const titel = titelBij(f); return f.custom ? `<div class="g4">${affiche(phHtml(titel, false), f.r, true)}</div>` : card4(f.id, titel, f.r, false, '', true) };

function filmsHtml(d, films) {
  const sort = d.sort === 'datum' ? 'datum' : 'cijfer', n = d.n || EERST;
  const rij = [...films].sort((a, b) => (sort === 'datum' ? (b.moment || 0) - (a.moment || 0) : (b.r || 0) - (a.r || 0) || (b.moment || 0) - (a.moment || 0)));
  return `<div class="csort">${['cijfer', 'datum'].map(k => `<button class="pill${sort === k ? ' on' : ''}" aria-pressed="${sort === k}" data-pv-sort="${k}">${t('profiel.sort.' + k)}</button>`).join('')}</div>
    <div class="g4grid">${rij.slice(0, n).map(kaart).join('')}</div>${rij.length > n ? `<div class="acts">${button({ label: t('vrienden.echt.pv.meer', { n: rij.length - n }), act: 'pvMeer' })}</div>` : ''}`;
}
const reviewHtml = (r, p) => { const titel = titelBij({ id: r.filmId, custom: r.custom, titel: r.titel }), film = r.custom ? phHtml(titel, true) : `<button data-open="${r.filmId}" aria-label="${esc(titel)}">${bigPoster(r.filmId, titel, 'w154')}</button>`;
  return `<li>${film}<div><b>${esc(titel)}</b><span>${cijferTekst(r.r)}<small>${r.moment ? fmtKort(r.moment) : ''}</small></span><q class="citaat">${esc(maskeer(r.citaat))}</q>${r.kb ? meldKnop({ soort: 'review', doel: r.kb, wie: p.gebruikersnaam }) : ''}</div></li>` };
/** Een tik op het affiche opent die lijst. l = Lijst, p = van wie hij is (echt-vormen.js). */
export const naarLijst = (l, p) => `data-vlijst="${esc(l.id)}" data-van="${esc(p.id)}"`;
const lijstenHtml = (lijsten, p) => vensterHtml('vriendlijsten-' + p.id, lijsten, l => afficheKnop(afficheVanAnder(l), naarLijst(l, p)), { cls: 'lafgrid' });

/** Er is (nu) niets te laten zien: aan het laden, een fout met 'Opnieuw proberen', privé geworden, of weg. */
const niets = (s, naam, weg) => standHtml(s, laadFout, 'samenOpnieuw') || `<p class="vstand">${s.stand === 'prive' ? esc(tk('prive', { naam })) : t('vrienden.echt.pv.' + weg)}</p>`;
export function drawVanVriend(d) {
  bron().laadSamen?.(d.naam);
  const s = bron().samen(d.naam), p = s.persoon, naam = p?.naam || '';
  const inhoud = s.stand !== 'ok' ? niets(s, naam, 'weg')
    : d.soort === 'films' ? filmsHtml(d, s.ander) : d.soort === 'reviews' ? `<ul class="vreviews">${s.reviews.map(r => reviewHtml(r, p)).join('')}</ul>` : lijstenHtml(s.lijsten, p);
  openSheet(`${kopBalk({ titel: esc(tk(d.soort + 'Van', { naam })) })}<div class="vvan">${inhoud}</div>`, { kaal: true, tabs: true, smal: d.soort === 'reviews' });
}
/** Een film op zijn lijst. Eentje die nog komt (lijst-logic.js) is een leeg vak: zo verspringt er niets. */
const opLijst = f => (f.komt ? '<div class="g4"><span class="po"></span></div>' : kaart(f));
export function drawVriendLijst(d) {
  laadLijst(d);
  const { stand, fout, persoon: p, lijst: l, films } = lijstStand(d), naam = p?.naam || '';
  if (!l) return openSheet(`${kopBalk({ titel: esc(naam) })}${niets({ stand, fout }, naam, 'lijstWeg')}`, { kaal: true, tabs: true, smal: true });
  lijstPagina({ a: afficheVanAnder(l), blok: 'vriendlijst-' + l.id, films, teken: opLijst, onder: esc(`${naam}, ${t('lijsten.aantal', { n: l.aantal })}`), leeg: `<p class="lleeg">${t('vrienden.echt.pv.lijstLeeg')}</p>`,
    na: (stand === 'fout' ? standHtml({ stand, fout }, laadFout, 'samenOpnieuw') : '') + (bron().voorbeeld ? '' : meldKnop({ soort: 'lijst', doel: l.id, wie: p.gebruikersnaam })) });
}
