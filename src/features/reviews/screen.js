// Openbare reviews (fase 2, blok S4): de keuze onder het reviewveld, een review van iemand anders, en de kaart met de
// eenmalige vraag. Vormgeving bewust eenvoudig: de echte komt in de ontwerpfase. Alleen tekenen; wat de knoppen doen
// staat in features/film/actions.js (de keuze) en index.js (de vraag).
import { esc, fmtDate, fmtR } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { button } from '../../ui/button.js';
import { maskeer } from '../../core/moderatie/woordfilter.js';
import { meldKnop } from '../melden/screen.js';
import { reviewsAan, heeftProfiel, profielBekend, toonOpenbaar, zorgVoorProfiel, vraagNodig, vraagBezig, aantalOudeReviews } from './logic.js';

/** Onder het reviewveld: 'Openbare review' / 'Alleen voor mij'. c = staat van het filmscherm; herteken na het laden van je profiel. */
export function keuzeHtml(c, herteken) {
  if (!reviewsAan()) return '';
  zorgVoorProfiel(herteken);
  const open = toonOpenbaar(c);
  const uitleg = open ? 'openbaarUitleg' : profielBekend() && !heeftProfiel() && c.openbaar !== false ? 'geenProfielUitleg' : 'priveUitleg';
  return `<div class="seg rv-keuze" role="group" aria-label="${esc(t('reviews.keuzeLabel'))}">
    <button type="button" class="${open ? 'on' : ''}" data-rv-open="1" aria-pressed="${open}">${t('reviews.openbaar')}</button>
    <button type="button" class="${open ? '' : 'on'}" data-rv-open="0" aria-pressed="${!open}">${t('reviews.prive')}</button>
  </div><p class="small">${t('reviews.' + uitleg)}</p>`;
}

/** 'Openbaar' achter een eerdere kijkbeurt met een openbare review (leeg als reviews uit staan). */
export const openbaarLabel = l => (reviewsAan() && l && l.rev && l.openbaar === true ? ' · ' + t('reviews.openbaarKort') : '');

const sterren = r => (r ? t('reviews.sterren', { c: fmtR(r) }) : '');

/** Een review van iemand anders onder een film: naam (tik = profiel), cijfer, datum en tekst. vriend: 'Vriend' erbij. */
export function reviewVanAnder(r, { vriend = false } = {}) {
  const meta = [vriend ? t('reviews.vriend') : '@' + esc(r.gebruikersnaam), sterren(r.r), r.d ? fmtDate(r.d) : ''].filter(Boolean).join(' · ');
  return `<article class="rev open"><div class="rh"><button class="rv-naam" data-vriend="${esc(r.gebruikersnaam)}"><b>${esc(r.weergavenaam)}</b></button><small>${meta}</small></div><p class="rt">${esc(maskeer(r.rev))}</p>${meldKnop({ soort: 'review', doel: r.id, wie: r.gebruikersnaam })}</article>`;
}

/** Een review in het profiel van iemand (naam): filmtitel (tik = film, niet bij eigen films), cijfer, datum, tekst en 'Melden'. */
export function reviewInProfiel(r, naam = null) {
  const titel = `<b>${esc(r.titel || t('ui.onbekendeFilm'))}</b>`;
  const kop = r.custom ? titel : `<button class="rv-naam" data-open="${r.id}">${titel}</button>`;
  return `<article class="rev open"><div class="rh">${kop}<small>${[sterren(r.r), r.d ? fmtDate(r.d) : ''].filter(Boolean).join(' · ')}</small></div><p class="rt">${esc(maskeer(r.rev))}</p>${naam ? meldKnop({ soort: 'review', doel: r.kb, wie: naam }) : ''}</article>`;
}

/** Kaart met de eenmalige vraag (bovenaan de Vrienden-tab), of '' als die niet (meer) nodig is. */
export function vraagKaart() {
  if (!vraagNodig()) return '';
  const uit = vraagBezig() ? { disabled: 'disabled' } : {};
  return `<div class="rv-vraag"><b>${t('reviews.vraag.kop')}</b><p class="small">${t('reviews.vraag.tekst', { n: aantalOudeReviews() })}</p>
    <div class="vr-twee">${button({ label: t('reviews.vraag.ja'), act: 'rvVraagJa', variant: 'pri', attrs: uit })}${button({ label: t('reviews.vraag.nee'), act: 'rvVraagNee', attrs: uit })}</div>
    <p class="small">${t('reviews.vraag.later')}</p></div>`;
}
