// Seizoenen en gelegenheden: voor het filter 'Seizoen' (Zoeken), de suggesties in Zoeken en 'Voor jou vandaag' (Start).
import { t } from './i18n/index.js';

const DEF = [['kerst', { kw: 'christmas' }], ['oudnieuw', { kw: "new year's eve", genres: [35] }], ['pasen', { kw: 'easter' }], ['halloween', { kw: 'halloween' }],
  ['zomer', { kw: 'summer' }], ['date', { genres: [10749, 35] }], ['gezin', { genres: [10751] }]];
/** [[sleutel, naam, {kw?, genres?}]] */
export const seasons = () => DEF.map(([k, q]) => [k, t('seizoen.' + k), q]);
export const seasonQuery = k => (DEF.find(x => x[0] === k) || [])[1];
export const seasonName = k => t('seizoen.' + k);

/** Seizoen of gelegenheid van nu (voor Start): {k, t, s, kw?} of null. */
export function seasonNow(d = new Date()) {
  const m = d.getMonth() + 1, day = d.getDate();
  const s = (k, naam, kw) => ({ k, t: t('seizoen.' + naam), s: t('seizoen.' + naam + 'Sub'), ...(kw ? { kw } : {}) });
  if (m === 12 && day <= 26) return s('kerst', 'kerst', 'christmas');
  if ((m === 10 && day >= 10) || (m === 11 && day === 1)) return s('halloween', 'halloween', 'halloween');
  if (m === 2 && day <= 14) return s('date', 'valentijn');
  if (m >= 6 && m <= 8) return s('zomer', 'zomer', 'summer');
  return null;
}

const dagNr = (y, m, d) => Date.UTC(y, m - 1, d) / 864e5;   // dagen sinds 1970, zonder zomertijdgedoe

/** Paaszondag in jaar y (gregoriaanse kalender, 'anonieme' rekenregel) → [maand, dag]. */
export function paaszondag(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  return [Math.floor((h + l - 7 * m + 114) / 31), ((h + l - 7 * m + 114) % 31) + 1];
}

/**
 * Feestdag of bijzonder moment van nu, voor bovenaan de suggesties in Zoeken: {k, t, s, kleur} of null.
 * Alleen echte momenten (geen 'zomer'): Kerst 1–26 dec, Oud en nieuw 27 dec–1 jan, Valentijn 1–14 feb,
 * Pasen (Palmzondag t/m tweede paasdag) en Halloween 10 okt–1 nov. k is ook het seizoensfilter (DEF hierboven).
 */
export function feestdagNu(d = new Date()) {
  const y = d.getFullYear(), m = d.getMonth() + 1, day = d.getDate(), nu = dagNr(y, m, day);
  const s = (k, naam) => ({ k, t: t('seizoen.' + naam), s: t('seizoen.' + naam + 'Sub'), kleur: naam });
  if (m === 12 && day <= 26) return s('kerst', 'kerst');
  if ((m === 12 && day >= 27) || (m === 1 && day === 1)) return s('oudnieuw', 'oudnieuw');
  if (m === 2 && day <= 14) return s('date', 'valentijn');
  const [pm, pd] = paaszondag(y), pasen = dagNr(y, pm, pd);
  if (nu >= pasen - 7 && nu <= pasen + 1) return s('pasen', 'pasen');
  if ((m === 10 && day >= 10) || (m === 11 && day === 1)) return s('halloween', 'halloween');
  return null;
}
