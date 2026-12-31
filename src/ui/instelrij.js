// De regels van een pagina met instellingen (docs/stijl.md): een regel met een icoon en rechts wat er gekozen is, keuzes met een rondje, en een schakelaar.
// Alleen tekenen, en wat er bij een tik beweegt. Wat een regel doet staat in zijn attr. Teksten zijn gewone tekst: hier worden ze ge-escaped. Opmaak: instelrij.css.
import { esc } from '../core/format.js';
import { svg } from './icon.js';
import { afRing, openRing, ringHtml } from './beweeg/ring.js';

const tekstVak = (naam, onder) => `<span class="irtekst"><span class="irnaam">${esc(naam)}</span>${onder ? `<small>${esc(onder)}</small>` : ''}</span>`;
/**
 * Eén regel, met een uitleg eronder (onder) en rechts wat er nu gekozen is (waarde). attr = kant-en-klare attributen, zoals 'data-act="wipe"'.
 * pijl: er zit een pagina of een venster achter. hoog: met wat meer ruimte, voor een regel met uitleg. rood: hij haalt iets weg.
 * soort: 'a' voor een link (attr met href), 'div' als er niets te tikken valt.
 */
export const instelRij = ({ icoon, tekst, onder, waarde, attr = '', pijl = true, hoog = false, rood = false, soort = 'button' }) => `<${soort} class="irij${hoog ? ' hoog' : ''}${rood ? ' rood' : ''}" ${attr}>${
  icoon ? `<span class="iricoon">${svg(icoon)}</span>` : ''}${tekstVak(tekst, onder)}${waarde ? `<span class="irwaarde">${esc(waarde)}</span>` : ''}${pijl ? `<span class="irpijl">${svg('chev', 2.2)}</span>` : ''}</${soort}>`;
/** Een rustige knop met alleen tekst, onder de knop waar het om gaat ('Nieuwe code', 'Toch niet'). */
export const instelLink = ({ tekst, attr }) => `<button class="irlink" ${attr}><span>${esc(tekst)}</span></button>`;

/** Hoe het ervoor staat, bovenaan een pagina: een ring (af = met een vinkje), een zin, en eronder een paar regels uitleg. */
export const instelStand = ({ af, titel, regels }) => `<div class="irstand">${ringHtml({ maat: 26, af })}<div><p>${esc(titel)}</p>${regels.filter(Boolean).map(r => `<p class="irsuitleg">${esc(r)}</p>`).join('')}</div></div>`;

/** Een groep regels. Tussen twee groepen staat een lijn. */
export const instelGroep = html => (html ? `<div class="irgroep">${html}</div>` : '');
/** Een lijn tussen twee stukken van een pagina. */
export const instelLijn = '<hr class="irlijn">';

/** Eén keuze uit een paar: naam, uitleg eronder, en een rondje dat een vinkje wordt. rijen = [{naam, onder, aan, attr}] */
export const keuzeLijst = (label, rijen) => `<div class="irkeuzes" role="radiogroup" aria-label="${esc(label)}">${rijen.map(r =>
  `<button class="irkeuze" role="radio" aria-checked="${!!r.aan}" ${r.attr}>${tekstVak(r.naam, r.onder)}${ringHtml({ maat: 26, af: r.aan })}</button>`).join('')}</div>`;
/** Een vakje om aan te vinken, voor een raster met namen. */
export const vinkRij = ({ naam, aan, attr }) => `<button class="irvink" role="checkbox" aria-checked="${!!aan}" ${attr}><span>${esc(naam)}</span>${ringHtml({ maat: 24, af: aan })}</button>`;
/** Aan of uit. Gaat hij om, geef dan het bolletje zijn beweging: schakel(knop.querySelector('.irschuif'), aan) uit beweeg/vak.js. */
export const schakelRij = ({ naam, aan, attr }) => `<button class="irschakel" role="switch" aria-checked="${!!aan}" ${attr}><span>${esc(naam)}</span><i class="irschuif"></i></button>`;

const zet = (knop, aan) => { knop.setAttribute('aria-checked', String(aan)); const ring = knop.querySelector('.bw-ring'); return aan ? afRing(ring, { kort: true }) : openRing(ring) };
/** Een vakje om: het rondje wordt een vinkje, of andersom. → staat het nu aan? */
export function zetVink(knop) { const aan = knop.getAttribute('aria-checked') !== 'true'; zet(knop, aan); return aan }
/** De keuze gaat naar deze regel. → {was: de vorige regel, klaar: een belofte, als het vinkje er staat} */
export function kiesRij(knop) {
  const was = knop.parentElement.querySelector('[aria-checked="true"]'); if (was === knop) return { was, klaar: Promise.resolve() };
  if (was) zet(was, false); return { was, klaar: zet(knop, true) };
}
