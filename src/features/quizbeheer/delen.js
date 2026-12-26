// Onderdelen die op meer schermen van het quizbeheer terugkomen. Alleen tekenen: wat erin gaat is al veilig voor html.
import { esc } from '../../core/format.js';
import { button } from '../../ui/button.js';
import { svg } from '../../ui/icon.js';
import { foutTekst, tk } from './woorden.js';
import { zelfdeTijd } from './tijd.js';

/** Het belangrijkste, bovenaan: wat er aan de hand is, en de ene knop die je het liefst gebruikt. */
export const kopDeel = ({ kop, zin = '', knop = '' }) => `<div class="qbkop"><h2>${kop}</h2>${zin ? `<p>${zin}</p>` : ''}${knop}</div>`;
export const foutRegel = (fout, tekst = foutTekst, meer = '') => (fout ? `<p class="poort-fout" role="alert"${meer}>${tekst(fout)}</p>` : '');
/** Iets bijwerken lukte niet, maar wat er stond staat er nog: de fout, met 'Opnieuw' ernaast. */
export const misRegel = (fout, act) => `<div class="qbmislukt">${foutRegel(fout)}<button class="linkbtn" data-act="${act}">${tk('opnieuw')}</button></div>`;
/** De fout van een knop, op de plek van die knop. namen = de knoppen die daar staan. doe() in doen.js schuift hem in beeld (data-fout). */
export const foutVan = (d, ...namen) => (namen.includes(d.foutBij) ? foutRegel(d.fout, foutTekst, ' data-fout') : '');
/** Laden, of waarom dat niet lukte. */
export function laadt(fout) {
  if (!fout) return `<p class="small" role="status">${tk('laden')}</p>`;
  return `${foutRegel(fout)}<div class="acts">${button({ label: tk('opnieuw'), act: 'qbLaad' })}</div>`;
}

export const attr = (naam, waarde) => `data-${naam}="${esc(waarde)}"`;
/**
 * Een regel: links wat het is (met kleiner eronder wat erbij hoort), rechts hoe het staat. naar = het attribuut dat hem een knop maakt; zonder is het
 * gewoon tekst. klaar: true of false zet er een bolletje voor, met een vinkje als het goed is; null laat die plek leeg, zodat de regel wel gelijk loopt met
 * de andere. keuze: html van een veld aan de rechterkant.
 */
export function regel({ wat, bij = '', waarde = '', klaar, naar = '', keuze = '' }) {
  const bol = klaar === undefined ? '' : `<i class="check${klaar ? ' on' : klaar === null ? ' geen' : ''}">${klaar ? svg('check', 3) : ''}</i>`;
  const tekst = `${bol}<span class="qbwat"><b>${wat}</b>${bij ? `<small>${bij}</small>` : ''}</span>
    ${keuze || `<span class="qbhoe">${waarde}</span>`}${klaar ? `<span class="vo">${tk('isKlaar')}</span>` : ''}`;
  return naar ? `<button class="qbrij" ${naar}>${tekst}${svg('chev', 2.2)}</button>` : `<div class="qbrij">${tekst}</div>`;
}

/**
 * Een knop die pas na een tweede tik iets doet. Vanaf de eerste tik staat eronder wat er dan gebeurt: erboven zou de knop wegschuiven onder je vinger.
 * Lukte het niet, dan maakt die uitleg plaats voor de fout (foutVan). weetZeker() in doen.js schuift de uitleg in beeld (data-uitleg). dicht: hij kan nu
 * even niets doen (wachtEven), en zo ziet hij er ook uit.
 */
export function zekerKnop(d, naam, { act, label, zeker, uitleg = '', variant = 'dng', dicht = false }) {
  const tekst = d.bezig === naam ? tk('bezig') : d[naam] ? zeker : label;
  const knop = button({ label: tekst, act, variant, attrs: dicht && { 'aria-disabled': true } });
  return knop + (d[naam] && uitleg && !foutVan(d, naam) ? `<p class="qbuitleg" role="status" data-uitleg="${naam}">${uitleg}</p>` : '');
}
/** 'Tik nogmaals' gaat over wat er stond toen je de eerste keer tikte (wat). Gaat het nu over iets anders, dan begint die vraag opnieuw. */
export const zolang = (d, wat, ...namen) => { for (const k of namen) if (d[k] !== wat) delete d[k] };
/** Is dit venster met iets anders bezig dan met deze knop? */
export const wachtEven = (d, naam) => !!d.openen || (!!d.bezig && d.bezig !== naam);
/** Een deel dat je zelf openklapt. naar = het attribuut van de knop, of alleen een actie. vast: het kan nu even niet dicht. */
export function uitklap(naar, titel, open, vast = false) {
  const wat = (naar.includes('=') ? naar : `data-act="${naar}"`) + (vast ? ' aria-disabled="true"' : '');
  return `<button class="qbmeer" ${wat} aria-expanded="${!!open}"><b>${titel}</b>${svg(open ? 'up' : 'down', 2)}</button>`;
}
/** Loopt je telefoon niet gelijk met Nederland, dan moet je weten dat de tijden hier niet die van je telefoon zijn. */
export const tijdUitleg = nu => (zelfdeTijd(nu) ? '' : `<p class="small">${tk('nlTijd')}</p>`);
