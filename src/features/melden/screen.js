// Melden (fase 2, blok S6b): de sheet 'melden' en de kleine knoppen die andere schermen gebruiken (meldKnop,
// verbergKnop, geschorstMelding). Alleen tekenen; wat de
// knoppen doen staat in index.js.
import { esc } from '../../core/format.js';
import { $ } from '../../core/dom.js';
import { openSheet } from '../../core/sheets.js';
import { t } from '../../core/i18n/index.js';
import { button } from '../../ui/button.js';
import { roepnaam } from '../chat/gesprek-logic.js';
import { meldenAan, REDENEN, MAX_TOELICHTING } from './logic.js';

const tk = (k, v) => t('melden.' + k, v);
const FOUTEN = ['kies-reden', 'te-lang', 'niet-gevonden', 'jezelf', 'te-veel-vandaag', 'geschorst', 'offline'];
export const foutTekst = (f, soort) => tk('fout.' + (f === 'jezelf' && soort === 'groep' ? 'jezelfGroep' : FOUTEN.includes(f) ? f : 'anders'));

/**
 * Een kleine knop 'Melden' (leeg als melden uit staat). soort: review | bericht | profiel | tmdb_review | lijst | groep; doel: het id
 * (bij een profiel de gebruikersnaam); wie: gebruikersnaam van de schrijver (voor 'ook blokkeren'); naam: hoe die op het scherm heette; filmId: bij TMDB.
 */
export function meldKnop({ soort, doel, wie = null, naam = null, filmId = null, klasse = 'linkbtn' }) {
  if (!meldenAan() || !doel) return '';
  const extra = (wie ? ` data-meld-wie="${esc(wie)}"` : '') + (naam ? ` data-meld-naam="${esc(naam)}"` : '') + (filmId != null ? ` data-meld-film="${esc(filmId)}"` : '');
  return `<button class="${klasse} md-knop" data-meld="${esc(soort)}" data-meld-doel="${esc(doel)}"${extra}>${tk('knop')}</button>`;
}

/** Knop 'Verberg' bij een TMDB-review (alleen voor jezelf). */
export const verbergKnop = id => (meldenAan() && id
  ? `<button class="linkbtn md-knop" data-verberg-tmdb="${esc(id)}" aria-label="${esc(tk('verbergLabel'))}">${tk('verberg')}</button>` : '');

/** Melding bovenaan de Vrienden-tab als je account geschorst is. */
export const geschorstMelding = () => `<p class="md-geschorst" role="status">${tk('geschorst')}</p>`;

/** Wat er in het tekstveld staat (om het bij opnieuw tekenen te bewaren). */
export const toelichtingTekst = () => $('#meld-toel')?.value ?? '';

/** Sheet 'melden'. desc: {soort, doel, filmId, wie, naam, reden, toel, fout, bezig, klaar, nieuw} */
export function drawMelden(desc) {
  const naam = desc.naam || (desc.wie && '@' + desc.wie), kop = `<h3 class="mq">${tk('titel.' + desc.soort)}</h3>${naam ? `<div class="sub">${esc(naam)}</div>` : ''}`;
  if (desc.klaar) {
    const blok = desc.wie && desc.soort !== 'tmdb_review' ? button({ label: tk('blokkeer', { naam: desc.naam ? roepnaam(desc.naam) : naam }), act: 'meldBlokkeer', variant: 'dng' }) : '';
    openSheet(`${kop}<div class="empty" role="status"><b>${tk(desc.nieuw === false ? 'al' : 'klaar')}</b>${desc.nieuw === false ? '' : tk(desc.soort === 'tmdb_review' ? 'klaarUitlegTmdb' : 'klaarUitleg')}</div>
      <div class="acts">${blok}${button({ label: tk('sluit'), act: 'meldKlaar', variant: 'pri' })}</div>`);
    return;
  }
  const uit = desc.bezig ? { disabled: 'disabled' } : {};
  const redenen = REDENEN.map(r => `<button class="md-reden${desc.reden === r ? ' on' : ''}" data-meld-reden="${r}" aria-pressed="${desc.reden === r}"${desc.bezig ? ' disabled' : ''}>${tk('reden.' + r)}</button>`).join('');
  const uitleg = desc.soort === 'tmdb_review' ? tk('uitlegTmdb') : desc.wie ? tk('uitleg', { naam: esc(naam) }) : tk('uitlegZonderNaam');
  openSheet(`${kop}
    <p class="small" id="md-kies">${tk('kies')}</p>
    <div class="md-redenen" role="group" aria-labelledby="md-kies">${redenen}</div>
    <label class="small" for="meld-toel">${tk('toelichting')}</label>
    <textarea class="field" id="meld-toel" rows="3" maxlength="${MAX_TOELICHTING}">${esc(desc.toel || '')}</textarea>
    ${desc.fout ? `<p class="small md-fout" role="alert">${foutTekst(desc.fout, desc.soort)}</p>` : ''}
    <div class="acts">${button({ label: desc.bezig ? tk('bezig') : tk('verstuur'), act: 'meldVerstuur', variant: 'pri', attrs: uit })}</div>
    <p class="small">${uitleg}</p>`);
}
