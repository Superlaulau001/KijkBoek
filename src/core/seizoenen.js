// Seizoenen en gelegenheden: voor het filter 'Seizoen' (Zoeken), de kijkprofielen en 'Voor jou vandaag' (Start).
import { t } from './i18n/index.js';

const DEF = [['kerst', { kw: 'christmas' }], ['halloween', { kw: 'halloween' }], ['zomer', { kw: 'summer' }], ['date', { genres: [10749, 35] }], ['gezin', { genres: [10751] }]];
/** [[sleutel, naam, {kw?, genres?}]] */
export const seasons = () => DEF.map(([k, q]) => [k, t('seizoen.' + k), q]);
export const seasonQuery = k => (DEF.find(x => x[0] === k) || [])[1];
export const seasonName = k => t('seizoen.' + k);

/** Seizoen of gelegenheid van nu: {k, t, s, kw?} of null. */
export function seasonNow(d = new Date()) {
  const m = d.getMonth() + 1, day = d.getDate();
  const s = (k, naam, kw) => ({ k, t: t('seizoen.' + naam), s: t('seizoen.' + naam + 'Sub'), ...(kw ? { kw } : {}) });
  if (m === 12 && day <= 26) return s('kerst', 'kerst', 'christmas');
  if ((m === 10 && day >= 10) || (m === 11 && day === 1)) return s('halloween', 'halloween', 'halloween');
  if (m === 2 && day <= 14) return s('date', 'valentijn');
  if (m >= 6 && m <= 8) return s('zomer', 'zomer', 'summer');
  return null;
}
