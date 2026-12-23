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

const gemaakt = new Map();
/** Een Intl-hulpje (bijv. 'DateTimeFormat') in de huidige taal. Maken is duur, gebruiken niet: per soort en opties één keer. Voor een
 *  tijdstip ook per tijdzone: op reis verandert die terwijl de app openstaat. */
function intl(soort, opt = {}) {
  const k = soort + locale() + JSON.stringify(opt) + (soort === 'DateTimeFormat' ? new Date().getTimezoneOffset() : ''); let f = gemaakt.get(k);
  if (!f) gemaakt.set(k, f = new Intl[soort](locale(), opt));
  return f;
}
/** Datum of tijd in de huidige taal: fmtDatum(Date.now(), { weekday: 'long' }). */
export const fmtDatum = (ms, opt) => intl('DateTimeFormat', opt).format(ms);
/** Meervoudsvorm van n in de huidige taal: 'one', 'other', ... */
export const pluralOf = n => intl('PluralRules').select(Number(n));

// Vaste namen die elke tekst mag gebruiken zonder ze mee te geven: {app} en {maatje}. Meegegeven vars gaan voor.
const VAST = { app: APP_NAME, maatje: MAATJE_NAAM };

/** Tekst ophalen. Ontbreekt hij in de huidige taal, dan Nederlands, anders de sleutel zelf. */
export function t(key, vars = {}) {
  let v = TEKSTEN[taal][key] ?? TEKSTEN.nl[key];
  if (v === undefined) { if (import.meta.env?.DEV) console.warn('Tekst ontbreekt:', key); return key; }
  if (typeof v === 'object') v = v[pluralOf(vars.n)] ?? v.other ?? v.one;
  return String(v).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : k in VAST ? VAST[k] : m));
}

/** 'A en B' of 'A, B en C'; met of = true 'A of B'. De delen mogen HTML zijn (al ge-escaped). */
export const lijstTekst = (delen, of = false) => intl('ListFormat', { type: of ? 'disjunction' : 'conjunction' }).format(delen);
/** Getal in de huidige taal (3,8 / 3.8). */
export const fmtNumber = (n, opt) => intl('NumberFormat', opt).format(n);

const EENHEDEN = [['year', 31536e3], ['month', 2592e3], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]];
/**
 * Relatieve tijd in de huidige taal: '2 dagen geleden', 'gisteren', 'in 3 days', 'nu'.
 * Bij precies 1 eenheid een woord ('gisteren', 'vorige week'), anders een getal ('2 dagen geleden').
 */
export function fmtRelative(ms, nu = Date.now()) {
  const s = (ms - nu) / 1000;
  for (const [eenheid, sec] of EENHEDEN) {
    const n = Math.round(s / sec);
    if (Math.abs(n) >= 1) return intl('RelativeTimeFormat', { numeric: Math.abs(n) === 1 ? 'auto' : 'always' }).format(n, eenheid);
  }
  return intl('RelativeTimeFormat', { numeric: 'auto' }).format(0, 'second');
}

const DAG = 864e5, datum = fmtDatum;
/** Hoeveel kalenderdagen ms geleden is (0 = vandaag). */
function dagenGeleden(ms, nu) { const a = new Date(ms), b = new Date(nu); a.setHours(0, 0, 0, 0); b.setHours(0, 0, 0, 0); return Math.round((b - a) / DAG) }
const jaarBij = (ms, nu) => (new Date(ms).getFullYear() === new Date(nu).getFullYear() ? {} : { year: 'numeric' });
const gisteren = () => intl('RelativeTimeFormat', { numeric: 'auto' }).format(-1, 'day');
/** Een moment midden in een zin: 'vanmiddag', 'gisteren', 'zondag' (on Sunday), '12 december' (on December 12). */
export function fmtMoment(ms, nu = Date.now()) {
  const n = dagenGeleden(ms, nu), u = new Date(ms).getHours();
  if (n <= 0) return t('moment.' + (u < 6 ? 'vannacht' : u < 12 ? 'vanochtend' : u < 18 ? 'vanmiddag' : 'vanavond'));
  if (n === 1) return gisteren();
  return t('moment.op', { d: n < 7 ? datum(ms, { weekday: 'long' }) : datum(ms, { day: 'numeric', month: 'long', ...jaarBij(ms, nu) }) });
}
/** Een moment in een lijst, met een hoofdletter: '21.14' (9:14 PM), 'Gisteren', 'Zondag', '12 dec'. */
export function fmtKort(ms, nu = Date.now()) {
  const n = dagenGeleden(ms, nu);
  if (n <= 0) return datum(ms, { hour: 'numeric', minute: '2-digit' }).replace(/^(\d+):(\d+)$/, '$1.$2');
  if (n >= 7) return datum(ms, { day: 'numeric', month: 'short', ...jaarBij(ms, nu) }).replace('.', '');
  const w = n === 1 ? gisteren() : datum(ms, { weekday: 'long' });
  return w[0].toLocaleUpperCase() + w.slice(1);
}

/** Teksten die vast in index.html staan: <html lang> en aria-labels met data-t-aria="sleutel". */
export function applyPageTexts(doc = document) {
  doc.documentElement.lang = taal;
  doc.querySelectorAll('[data-t-aria]').forEach(el => el.setAttribute('aria-label', t(el.dataset.tAria)));
}

/** Losse landnaam in de app-taal: landNaam('NL') → 'Nederland' / 'Netherlands'. */
export const landNaam = code => { try { return intl('DisplayNames', { type: 'region' }).of(code) } catch (e) { return code } };
/** Korte landnaam: 'VS', 'VK', 'Japan', of '' als de code niets is. Een eigen tekst (ui.land) gaat voor: voor landen die er niet meer
 *  zijn (van de Sovjet-Unie maakt Intl Rusland) en voor namen die anders veel te lang zijn. */
export function landKort(code) {
  if (!code) return '';
  if (TEKSTEN.nl['ui.land.' + code]) return t('ui.land.' + code);
  try { return intl('DisplayNames', { type: 'region', style: 'short', fallback: 'none' }).of(code) || '' } catch (e) { return '' }
}
/** 'in Nederland' / 'in the Netherlands' voor de huidige regio (met lidwoord waar de taal dat vraagt). */
export const inLand = () => t('ui.inLand.' + regio());
