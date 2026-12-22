// Vertalingen: alle zichtbare tekst via t('feature.sleutel').
// Elke feature levert eigen teksten met addTexts('nl', {...}) en addTexts('en', {...}).
// Een tekst mag {naam}-plekken hebben: t('lijst.items', {n: 3}).
// Meervoud: geef een object { one: '1 film', other: '{n} films' } en geef n mee; de vorm kiest
// Intl.PluralRules voor de huidige taal (one/other, en zero/two/few/many voor talen die dat hebben).
import { getSetting, onSettingChange, regio } from '../settings.js';
import { APP_NAME, MAATJE_NAAM } from '../../app.config.js';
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

const meervoud = {};
/** Meervoudsvorm van n in de huidige taal: 'one', 'other', ... */
export const pluralOf = n => (meervoud[taal] ??= new Intl.PluralRules(locale())).select(Number(n));

/** Tekst ophalen. Ontbreekt hij in de huidige taal, dan Nederlands, anders de sleutel zelf. */
// Vaste namen die elke tekst mag gebruiken zonder ze mee te geven: {app} en {maatje}. Meegegeven vars gaan voor.
const VAST = { app: APP_NAME, maatje: MAATJE_NAAM };

export function t(key, vars = {}) {
  let v = TEKSTEN[taal][key] ?? TEKSTEN.nl[key];
  if (v === undefined) { if (import.meta.env?.DEV) console.warn('Tekst ontbreekt:', key); return key; }
  if (typeof v === 'object') v = v[pluralOf(vars.n)] ?? v.other ?? v.one;
  return String(v).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : k in VAST ? VAST[k] : m));
}

/** Getal in de huidige taal (3,8 / 3.8). */
/** 'A en B' of 'A, B en C'; met of = true 'A of B'. De delen mogen HTML zijn (al ge-escaped). */
export const lijstTekst = (delen, of = false) => new Intl.ListFormat(locale(), { type: of ? 'disjunction' : 'conjunction' }).format(delen);
export const fmtNumber = (n, opt) => new Intl.NumberFormat(locale(), opt).format(n);

const EENHEDEN = [['year', 31536e3], ['month', 2592e3], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]];
/**
 * Relatieve tijd in de huidige taal: '2 dagen geleden', 'gisteren', 'in 3 days', 'nu'.
 * Bij precies 1 eenheid een woord ('gisteren', 'vorige week'), anders een getal ('2 dagen geleden').
 */
export function fmtRelative(ms, nu = Date.now()) {
  const s = (ms - nu) / 1000;
  for (const [eenheid, sec] of EENHEDEN) {
    const n = Math.round(s / sec);
    if (Math.abs(n) >= 1) return new Intl.RelativeTimeFormat(locale(), { numeric: Math.abs(n) === 1 ? 'auto' : 'always' }).format(n, eenheid);
  }
  return new Intl.RelativeTimeFormat(locale(), { numeric: 'auto' }).format(0, 'second');
}

/** Teksten die vast in index.html staan: <html lang> en aria-labels met data-t-aria="sleutel". */
export function applyPageTexts(doc = document) {
  doc.documentElement.lang = taal;
  doc.querySelectorAll('[data-t-aria]').forEach(el => el.setAttribute('aria-label', t(el.dataset.tAria)));
}

/** Losse landnaam in de app-taal: landNaam('NL') → 'Nederland' / 'Netherlands'. */
export const landNaam = code => { try { return new Intl.DisplayNames(locale(), { type: 'region' }).of(code) } catch (e) { return code } };
/** 'in Nederland' / 'in the Netherlands' voor de huidige regio (met lidwoord waar de taal dat vraagt). */
export const inLand = () => t('ui.inLand.' + regio());
