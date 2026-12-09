// Vertalingen: alle zichtbare tekst via t('feature.sleutel').
// Elke feature levert eigen teksten met addTexts('nl', {...}) en addTexts('en', {...}).
// Een tekst mag {naam}-plekken hebben: t('lijst.items', {n: 3}).
// Meervoud: geef een object { one: '1 film', other: '{n} films' } en geef n mee.
import { getSetting, onSettingChange } from '../settings.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };

const TEKSTEN = { nl: {}, en: {} };
const TALEN = ['nl', 'en'];

/** Voeg teksten toe (plat of genest; genest wordt 'a.b.c'). */
export function addTexts(taal, obj, prefix = '') {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? prefix + '.' + k : k;
    if (v && typeof v === 'object' && !('one' in v || 'other' in v)) addTexts(taal, v, key);
    else TEKSTEN[taal][key] = v;
  }
}
addTexts('nl', nl); addTexts('en', en);

/** Taal van het apparaat: 'nl' of 'en'. */
export function deviceLang() {
  const l = (typeof navigator !== 'undefined' && (navigator.languages?.[0] || navigator.language)) || 'nl';
  return l.toLowerCase().startsWith('nl') ? 'nl' : 'en';
}

let taal = 'nl';
function kies() { const s = getSetting('taal'); taal = TALEN.includes(s) ? s : deviceLang(); }
kies(); onSettingChange(n => { if (n === 'taal') kies(); });

/** Huidige taal ('nl' of 'en'). */
export const lang = () => taal;
/** Locale voor Intl (datums, getallen). */
export const locale = () => (taal === 'nl' ? 'nl-NL' : 'en-US');

/** Tekst ophalen. Ontbreekt hij in de huidige taal, dan Nederlands, anders de sleutel zelf. */
export function t(key, vars = {}) {
  let v = TEKSTEN[taal][key] ?? TEKSTEN.nl[key];
  if (v === undefined) { if (import.meta.env?.DEV) console.warn('Tekst ontbreekt:', key); return key; }
  if (typeof v === 'object') v = (vars.n === 1 ? v.one : v.other) ?? v.other ?? v.one;
  return String(v).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
}

/** Getal in de huidige taal (3,8 / 3.8). */
export const fmtNumber = (n, opt) => new Intl.NumberFormat(locale(), opt).format(n);
