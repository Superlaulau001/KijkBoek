// Mascotte: de keuze in Instellingen, het keuzescherm bij de eerste start en (flags.mascottePlekken, om te testen)
// het maatje op Start, Profiel en naast de sterren. Tik op een testmaatje = de volgende emotie (data-maatje-tik).
import { t } from '../../core/i18n/index.js';
import { flags } from '../../flags.js';
import { openSheet } from '../../core/sheets.js';
import { button } from '../../ui/button.js';
import { mascotte, speel } from '../../ui/mascotte.js';
import { maatjeKeuzes, startStemming, cijferStemming, groet, TIKKEN } from './logic.js';

const knoppen = () => maatjeKeuzes().map(o => `<button class="maatje${o.aan ? ' on' : ''}" data-maatje="${o.k}" aria-pressed="${o.aan}">${mascotte({ figuur: o.k })}<span>${t('mascotte.naam.' + o.k)}</span></button>`).join('');

export function maatjeKiezer() {
  return `<label class="lab">${t('mascotte.kop')}</label>
  <div class="maatjes">${knoppen()}</div>
  <p class="small">${t('mascotte.uitleg')}</p>`;
}

/** Sheet 'maatje-kies': het keuzescherm bij de eerste start. */
export function drawKies() {
  openSheet(`<div class="maatje-kies"><h2>${t('mascotte.kies.kop')}</h2><p>${t('mascotte.kies.uitleg')}</p>
  <div class="maatjes groot">${knoppen()}</div>
  ${button({ label: t('mascotte.kies.klaar'), act: 'maatjeKlaar', variant: 'pri' })}</div>`);
}

const tikbaar = (opt, maat) => `<button class="maatje-tik" data-maatje-tik aria-label="${t('mascotte.tik')}">${mascotte({ ...opt, maat })}</button>`;

/** Kaart bovenaan Start: stemming passend bij jouw situatie (zie startStemming); de actie 1× per keer dat de app open is. */
export function startGroet() {
  if (!flags.mascotte || !flags.mascottePlekken) return '';
  const s = startStemming();
  if (flags.maatjeGroet && s.actie === 'hallo') s.actie = null;   // zwaaien doet de dagelijkse groet (groet.js)
  return `<div class="maatje-groet">${tikbaar({ staat: s.staat, actie: s.actie, eenKeer: 'start-groet' }, 'var(--mascotte-groet)')}
  <p class="ballon"><b>${t('mascotte.' + s.kop)}</b>${t('mascotte.' + s.tekst, { n: s.n })}</p></div>`;
}

/** Dagelijkse groet: het maatje met 'Goedemorgen!' enz. even in beeld. stil (Beweging verminderen): hij zwaait niet.
 *  Versiering (aria-hidden) en geen tikken (pointer-events: none in style.css): hij zit nooit in de weg. */
export function dagGroetHtml(stil) {
  return `<div class="maatje-dag${stil ? ' stil' : ''}" aria-hidden="true">${mascotte({ staat: 'rust', actie: stil ? null : 'hallo', maat: 'var(--mascotte-groet)' })}
  <p class="ballon"><b>${t('mascotte.' + groet())}</b></p></div>`;
}

/** Regel bovenaan Profiel: het maatje juicht één keer per keer dat de app open is. */
export function profielMaatje(n) {
  if (!flags.mascotte || !flags.mascottePlekken || !n) return '';
  return `<div class="maatje-groet klein">${tikbaar({ actie: 'juich', eenKeer: 'profiel-juich' }, 'var(--mascotte-melding)')}
  <p class="ballon">${t('mascotte.cijfers', { n })}</p></div>`;
}

/** Maatje boven de sterren in het filmscherm; zijn stemming volgt het cijfer (reageerOpCijfer). */
export function sterrenMaatje(r) {
  if (!flags.mascotte || !flags.mascottePlekken) return '';
  const s = cijferStemming(r);
  return `<span class="maatje-ster" id="smaatje" data-groep="${s.groep}">${mascotte({ staat: s.staat, maat: 'var(--mascotte-groet)', label: t('mascotte.stemming.cijfer') })}</span>`;
}

/** Bij elk gezet cijfer (ook tijdens vegen): andere stemming; een actie alleen als de groep verandert. */
export function reageerOpCijfer(r) {
  const w = document.getElementById('smaatje'), el = w?.querySelector('[data-mascotte]'); if (!el) return;
  const s = cijferStemming(r); if (w.dataset.groep === s.groep) return;
  w.dataset.groep = s.groep; el.dataset.mascotte = s.staat;
  if (s.actie) speel(el, s.actie);
}

/** Tik op een testmaatje: de volgende beweging of stemming (TIKKEN), daarna terug naar zijn eigen stemming. */
export function tikMaatje(b) {
  const el = b.querySelector('[data-mascotte]'); if (!el) return;
  el.dataset.eigen ??= el.dataset.mascotte;
  const i = Number(b.dataset.tikI || 0), stap = TIKKEN[i % TIKKEN.length]; b.dataset.tikI = i + 1;
  if (stap.actie) speel(el, stap.actie); else el.dataset.mascotte = stap.staat || el.dataset.eigen;
}
