// De meldingen van de filmquiz in Instellingen. Alleen in de iOS-app: op de website zijn er geen meldingen. En niet voor wie nooit mee kan doen: daar
// deden de schakelaars niets (herinner.js).
import { t } from '../../core/i18n/index.js';
import { sectieKop } from '../../ui/balk.js';
import { schakelRij } from '../../ui/instelrij.js';
import { bron, quizAan } from './bron.js';
import { herinner } from './herinner.js';
import { isSpeler } from './logic.js';

const tk = k => t('quiz.herinner.' + k);
/** Valt er iets te kiezen over meldingen? */
export function kanMelden() {
  if (!quizAan() || !herinner.kan()) return false;
  const { stand, mij } = bron().stand(); return stand !== 'ok' || isSpeler(mij);
}
/** De regel 'Meldingen' in Instellingen, met zijn pagina (features/instellingen/lijst.js). */
export const herinnerRegel = {
  id: 'meldingen', plek: 12, icoon: 'bel', account: 'vrienden', naam: () => tk('regel'), teZien: kanMelden,
  waarde() { const s = herinner.staat(); return tk((s.opgeven || s.meedoen) && !s.magNiet ? 'aan' : 'uit') },
  pagina() {
    const s = herinner.staat();
    return `<h2 class="ikop">${tk('filmquiz')}</h2><p class="iuitleg">${tk(s.magNiet ? 'magNiet' : 'uitleg')}</p><div class="ischakels">${['opgeven', 'meedoen'].map(k => schakelRij({ naam: tk(k), aan: s[k], attr: `data-quiz-meld="${k}"` })).join('')}</div>`;
  }
};
/** Het blok in het oude scherm (flags.instellingenLijst uit). */
export function herinnerBlok() {
  if (!kanMelden()) return '';
  const s = herinner.staat();
  const rij = k => `<button class="kv qmeld" role="switch" aria-checked="${s[k]}" aria-label="${tk(k)}" data-quiz-meld="${k}"><span>${tk(k)}</span><i class="qschuif"></i></button>`;
  return `${sectieKop(tk('kop'))}${rij('opgeven')}${rij('meedoen')}<p class="small">${tk(s.magNiet ? 'magNiet' : 'uitleg')}</p>`;
}
