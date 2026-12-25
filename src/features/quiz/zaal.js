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
/** Je punten op het zwarte doek, met een streepje per vraag: eerst de goede, dan de rest. */
export const puntenDoek = ({ punten, goed, van }) => doek(`<h2 class="qscore">${t('quiz.punten', { n: punten, p: `<b>${fmtGetal(punten)}</b>` })}</h2>
  <div class="qstreep" aria-hidden="true">${'<i></i>'.repeat(goed)}${'<i class="leeg"></i>'.repeat(Math.max(0, van - goed))}</div><p>${t('quiz.spel.goedVan', { n: goed, van })}</p>`, 'zwart');

/** Een stoel van dichtbij. klasse: 'licht' = in het licht (van jou), 'uit' = in het donker. op = wat er op de leuning staat, hoofd = wie erop zit. */
export const stoel = (klasse, hoofd = '', op = '') => `<span class="qst ${klasse}">${hoofd}<i class="qrug"></i>${op}</span>`;
/** Jouw stoel, met jou erop. Verdiende je een gouden stoel (import/goud.js), dan zit je ook hier op goud: de quizgroep is een groep. */
export const mijnStoel = (op = '') => stoel(ikPersoon().goud ? 'licht goud' : 'licht', mijnHoofd(), op);

/** Eén rij van dichtbij: jouw stoel in het midden, in het licht. ik = je zit erop. buren = hoeveel mensen er naast je zitten (hooguit twee): zijn er nog geen
 *  andere deelnemers, dan zijn die stoelen leeg. op = wat er op jouw leuning staat. Alleen een plaatje: zet in woorden erbij wat het betekent. */
export const voorsteRij = ({ ik = true, buren = 2, op = '' } = {}) =>
  `<div class="qrij" aria-hidden="true">${stoel('uit', buren > 0 ? IEMAND : '')}${ik ? mijnStoel(op) : stoel('licht', '', op)}${stoel('uit', buren > 1 ? IEMAND : '')}</div>`;
