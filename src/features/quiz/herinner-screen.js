// Het blok 'Meldingen van de filmquiz' in Instellingen. Alleen in de iOS-app: op de website zijn er geen meldingen. En niet voor wie nooit mee kan doen: daar
// deden de schakelaars niets (herinner.js).
import { t } from '../../core/i18n/index.js';
import { sectieKop } from '../../ui/balk.js';
import { bron, quizAan } from './bron.js';
import { herinner } from './herinner.js';
import { isSpeler } from './logic.js';

export function herinnerBlok() {
  if (!quizAan() || !herinner.kan()) return '';
  const { stand, mij } = bron().stand(); if (stand === 'ok' && !isSpeler(mij)) return '';
  const s = herinner.staat(), tk = k => t('quiz.herinner.' + k);
  const rij = k => `<button class="kv qmeld" role="switch" aria-checked="${s[k]}" aria-label="${tk(k)}" data-quiz-meld="${k}"><span>${tk(k)}</span><b>${tk(s[k] ? 'aan' : 'uit')}</b></button>`;
  return `${sectieKop(tk('kop'))}${rij('opgeven')}${rij('meedoen')}<p class="small">${tk(s.magNiet ? 'magNiet' : 'uitleg')}</p>`;
}
