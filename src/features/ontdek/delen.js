// Onderdelen die de straat en de makerpagina allebei gebruiken.
import { esc, fmtWeekdag, fmtTijd, cap, maanden } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';

/** Knop Kijklijst. De html begint altijd op 'uit'; actions.js zet hem daarna goed (zo verandert de pagina niet bij een tik). */
export const kijkInhoud = op => `${svg(op ? 'check' : 'plus', 2.6)}<span>${t(op ? 'ui.opKijklijst' : 'ui.kijklijst')}</span>`;
export const kijkKnop = f => `<button class="btn pri" data-mk-kijk="${esc(f.id)}" aria-pressed="false">${kijkInhoud(false)}</button>`;
/** Knop naar een site. In het voorbeeld bestaat die nog niet. */
export const siteKnop = tekst => `<button class="btn" data-act="geenSite">${esc(tekst)}</button>`;
export const filmBeeld = f => `<img class="mkbeeld" src="${f.beeld}" alt="${esc(t('ontdek.beeldUit', { titel: f.titel }))}" loading="lazy">`;
export const dagTekst = h => cap(fmtWeekdag(h.datum));
export const tijdTekst = h => fmtTijd(h.tijd);
/** De datum met een groot cijfer: 23, en daaronder 'december' (of 'vanavond'). */
export const datumBlok = (h, onder = maanden()[+h.datum.slice(5, 7) - 1]) => `<span class="mkdatum"><b>${+h.datum.slice(8)}</b><span>${onder}</span></span>`;
export const stuurIn = () => `<button class="btn mkin" data-act="talent">${t('ontdek.stuurIn')}</button>`;
