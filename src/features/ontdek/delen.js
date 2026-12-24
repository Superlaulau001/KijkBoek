// Onderdelen die de straat en de makerpagina allebei gebruiken.
import { esc, fmtWeekdag, fmtTijd, cap, maanden } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { posterImg } from '../../ui/poster.js';
import { VOORBEELD } from './agenda.js';

/** Knop Kijklijst. De html begint altijd op 'uit'; actions.js zet hem daarna goed (zo verandert de pagina niet bij een tik). */
export const kijkInhoud = op => `${svg(op ? 'check' : 'plus', 2.6)}<span>${t(op ? 'ui.opKijklijst' : 'ui.kijklijst')}</span>`;
/** Alleen bij films die op je kijklijst kunnen. Films van echte makers nog niet (plan-nieuw-ontdek, stap 5). */
export const kijkKnop = (f, klasse = 'btn pri') => !f.kijk ? '' : `<button class="${klasse}" data-mk-kijk="${esc(f.id)}" aria-pressed="false">${kijkInhoud(false)}</button>`;
/** Naar een site buiten de app. Zonder link niets; in het voorbeeld bestaat de site nog niet. */
export const naarBuiten = (tekst, link, klasse) => !link ? '' : link === VOORBEELD ? `<button class="${klasse}" data-act="geenSite">${esc(tekst)}</button>`
  : `<a class="${klasse}" href="${esc(link)}" target="_blank" rel="noopener">${esc(tekst)}</a>`;
/** De rij knoppen bij een film. Is de site de enige knop, dan krijgt die de volle kleur. */
export function knoppen(f, tekst, link) {
  const html = kijkKnop(f) + naarBuiten(tekst, link, f.kijk ? 'btn' : 'btn pri');
  return html && `<div class="mkknop">${html}</div>`;
}
/** Een plaatje van onszelf (x = het adres) of van TMDB (x = {pad}). Dat laatste gaat via posterImg: dan bewaart de iOS-app het ook. lui = laden als het bijna in beeld is. */
export const plaatje = (x, { alt = '', klasse = '', maat = 'w780', lui = true } = {}) => (x?.pad ? posterImg(x.pad, maat, { alt, klasse })
  : `<img${klasse ? ` class="${klasse}"` : ''} src="${x}" alt="${esc(alt)}"${lui ? ' loading="lazy"' : ''}>`);
/** alt leeg: het beeld staat in een knop met de titel erbij. */
export const filmBeeld = (f, alt = t('ontdek.beeldUit', { titel: f.titel })) => plaatje(f.beeld, { alt, klasse: 'mkbeeld' });
export const dagTekst = h => cap(fmtWeekdag(h.datum));
export const tijdTekst = h => fmtTijd(h.tijd);
/** De datum met een groot cijfer: 23, en daaronder 'december' (of 'vanavond'). */
export const datumBlok = (h, onder = maanden()[+h.datum.slice(5, 7) - 1]) => `<span class="mkdatum"><b>${+h.datum.slice(8)}</b><span>${onder}</span></span>`;
export const stuurIn = () => `<button class="btn mkin" data-act="talent">${t('ontdek.stuurIn')}</button>`;
