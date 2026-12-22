// Dag en week volgens de tijd van de regio, en een vaste 'toeval'-reeks per dag.
// NL: Nederlandse tijd, zodat iedereen in NL om 00:00 een nieuwe 'Voor jou vandaag' krijgt en de
// startpagina op maandag vernieuwt. US: de tijdzone van het toestel (de VS hebben er meerdere).
import { iso, today } from './format.js';
import { regio } from './settings.js';

/** Tijdzone van de regio (undefined = die van het toestel). */
export const appTZ = () => (regio() === 'NL' ? 'Europe/Amsterdam' : undefined);

/** Datum van vandaag in de regio als 'jjjj-mm-dd'. */
export const appDay = () => { try { return new Intl.DateTimeFormat('en-CA', { timeZone: appTZ(), year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()) } catch (e) { return today() } };

/** De maandag (jjjj-mm-dd) van de week (in de regio) waarin tijdstip ts valt; een nieuwe week begint zondagnacht 00:00. */
export function appWeek(ts) {
  try {
    const p = {}; new Intl.DateTimeFormat('en-US', { timeZone: appTZ(), year: 'numeric', month: 'numeric', day: 'numeric', weekday: 'short' }).formatToParts(new Date(ts)).forEach(x => p[x.type] = x.value);
    const back = (['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday) + 6) % 7;
    return new Date(Date.UTC(+p.year, +p.month - 1, +p.day - back)).toISOString().slice(0, 10);
  } catch (e) { return iso(new Date(ts - ((new Date(ts).getDay() + 6) % 7) * 864e5)) }
}

const WEEK0 = Date.UTC(2026, 0, 5) / 864e5;   // maandag 5 januari 2026 = week 0
/** Weeknummer op tijdstip ts; een nieuwe week begint zondagnacht 00:00 (appWeek geeft de maandag). */
export const weekNr = (ts = Date.now()) => Math.round((Date.parse(appWeek(ts)) / 864e5 - WEEK0) / 7);

/** Reeks 'willekeurige' getallen (0–1) die alleen van seed afhangt: dezelfde seed geeft dezelfde reeks. */
export function dayRng(seed) {
  let h = 2166136261; for (const c of seed) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) }
  return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296 };
}
/** Schud een array op zijn plek met rng. */
export function shuffle(a, rng) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a }
