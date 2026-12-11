// Suggesties onder 'Waar heb je zin in?' in Zoeken: elke week (zondagnacht 00:00, Nederlandse tijd: dezelfde week als
// de Startpagina, core/tijd.js) een nieuwe greep uit een vaste pot, voor iedereen dezelfde en los van wat je zelf kijkt.
// Een feestdag (core/seizoenen.js) komt er vooraan bij. Geen DOM en geen opslag, zodat het te testen is.
//
// Hoe de greep werkt: de pot staat in een vaste volgorde en week w neemt PER_WEEK suggesties vanaf plek w × PER_WEEK
// (aan het eind weer vooraan verder). Zolang de pot minstens twee keer zo groot is als PER_WEEK, zit er in twee weken
// na elkaar nooit dezelfde suggestie. Met 25 in de pot en 8 per week duurt het 25 weken voor dezelfde greep terugkomt.
import { appWeek, dayRng, shuffle } from '../../core/tijd.js';
import { feestdagNu } from '../../core/seizoenen.js';
import { t } from '../../core/i18n/index.js';

/** [sleutel (tekst: zoeken.kp.<sleutel>), filter]. theme: een TMDB-trefwoord (naam staat in zoeken.thema.<trefwoord>). */
export const POT = [
  ['komedie', { genres: [35], anim: 'none' }], ['jaren80', { decade: 1980 }], ['korea', { lang: 'ko' }], ['tijdreizen', { theme: 'time travel' }],
  ['docu', { genres: [99] }], ['spanning', { genres: [53], runtime: 'kort' }], ['parels', { list: 'gems' }], ['western', { genres: [37] }],
  ['frans', { lang: 'fr' }], ['horror', { genres: [27] }], ['netUit', { time: 'recent' }], ['gezin', { season: 'gezin' }],
  ['overval', { theme: 'heist' }], ['waargebeurd', { genres: [18], truestory: true }], ['jaren90', { decade: 1990 }], ['japansAnimatie', { lang: 'ja', anim: 'only' }],
  ['mysterie', { genres: [9648] }], ['toppers', { list: 'top' }], ['oorlog', { genres: [10752] }], ['nederlands', { lang: 'nl' }],
  ['scifi', { genres: [878], time: 'classic' }], ['muziek', { genres: [10402] }], ['ruimte', { theme: 'outer space' }], ['misdaad', { genres: [80] }],
  ['epen', { runtime: 'lang' }],
];
export const PER_WEEK = 8;

const WEEK0 = Date.UTC(2026, 0, 5) / 864e5;   // maandag 5 januari 2026 = week 0
/** Weeknummer op tijdstip ts; een nieuwe week begint zondagnacht 00:00 (appWeek geeft de maandag). */
export const weekNr = (ts = Date.now()) => Math.round((Date.parse(appWeek(ts)) / 864e5 - WEEK0) / 7);

/** De suggesties van week w: [[sleutel, filter]], in een per week wisselende (vaste) volgorde. */
export function weekKeuze(w, pot = POT, n = PER_WEEK) {
  const start = ((w * n) % pot.length + pot.length) % pot.length;
  const greep = Array.from({ length: Math.min(n, pot.length) }, (_, i) => pot[(start + i) % pot.length]);
  return shuffle(greep, dayRng('suggesties-' + w));
}

/** Filter uit de pot zoals S.flt het wil: een thema wordt {kw, name}; het id zoekt query.js zelf op. */
const filterVan = f => f.theme ? { ...f, theme: { kw: f.theme, name: t('zoeken.thema.' + f.theme) } } : f;

/** Wat er onder 'Waar heb je zin in?' staat: [{t, s, f, kleur?}]. kleur: de feestdag ('kerst', 'pasen', …), anders de
 *  standaardkleur per plek. d: de feestdag volgens de tijd van het toestel; de week volgens Nederlandse tijd. */
export function kprofs(d = new Date()) {
  const out = [], fd = feestdagNu(d);
  if (fd) out.push({ t: fd.t, s: fd.s, f: { season: fd.k }, kleur: fd.kleur });
  weekKeuze(weekNr(d.getTime())).forEach(([k, f]) => out.push({ t: t('zoeken.kp.' + k), s: t('zoeken.kp.' + k + 'Sub'), f: filterVan(f) }));
  return out;
}
