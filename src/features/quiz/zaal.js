// De bioscoopzaal van de filmquiz van dichtbij: het doek, een stoel met armleuningen, en één rij. De quizpagina, het wachten, het spelen en de uitslag gebruiken
// dezelfde delen, met dezelfde maten. Alleen html; de opmaak staat in zaal.css.
import { fmtGetal, t } from '../../core/i18n/index.js';
import { avatar } from '../../ui/avatar.js';
import { ikPersoon } from '../vrienden/ik.js';

/** Jouw hoofd achter de leuning. */
export const mijnHoofd = () => { const ik = ikPersoon(); return avatar(ik.naam, ik.id, { maat: 64, jij: true }) };
/** Iemand in het donker, zonder letter: de server zegt hoeveel mensen er zijn, niet wie. */
export const IEMAND = '<span class="av m64" aria-hidden="true"></span>';

/** Het doek. soort: '' = het licht is aan (donkere letters op licht), 'dicht' = het gordijn hangt ervoor, 'zwart' = de film is uit. Een gordijn dat beweegt:
 *  .qgordijn in zaal.css. */
export const doek = (binnen, soort = '') => `<div class="qdoek${soort ? ' ' + soort : ''}">${binnen}</div>`;
/** Een streepje per vraag: eerst de goede, dan de rest. */
export const streep = (goed, van) => `<div class="qstreep" aria-hidden="true">${'<i></i>'.repeat(goed)}${'<i class="leeg"></i>'.repeat(Math.max(0, van - goed))}</div>`;
/** Je punten op het zwarte doek, met een streepje per vraag. */
export const puntenDoek = ({ punten, goed, van }) => doek(`<h2 class="qscore">${t('quiz.punten', { n: punten, p: `<b>${fmtGetal(punten)}</b>` })}</h2>
  ${streep(goed, van)}<p>${t('quiz.spel.goedVan', { n: goed, van })}</p>`, 'zwart');

/** Een stoel van dichtbij. klasse: 'licht' = in het licht (van jou), 'uit' = in het donker. hoofd = wie erop zit. */
export const stoel = (klasse, hoofd = '') => `<span class="qst ${klasse}">${hoofd}<i class="qrug"></i></span>`;
/** Jouw stoel, met jou erop. Verdiende je een gouden stoel (import/goud.js), dan zit je ook hier op goud: de quizgroep is een groep. */
export const mijnStoel = () => stoel(ikPersoon().goud ? 'licht goud' : 'licht', mijnHoofd());

/** Jij in het midden van de voorste rij, in het licht, zolang de quiz open staat. buren = hoeveel mensen er naast je zitten (hooguit twee): zijn er geen andere
 *  deelnemers, dan zijn die stoelen leeg. Alleen een plaatje: zet in woorden erbij wat het betekent. De quizpagina heeft een langere rij (pagina-screen.js). */
export const voorsteRij = ({ buren = 2 } = {}) =>
  `<div class="qrij" aria-hidden="true">${stoel('uit', buren > 0 ? IEMAND : '')}${mijnStoel()}${stoel('uit', buren > 1 ? IEMAND : '')}</div>`;
