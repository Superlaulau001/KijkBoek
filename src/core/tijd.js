// Dag en week volgens Nederlandse tijd, en een vaste 'toeval'-reeks per dag.
// Zo krijgt iedereen in NL om 00:00 een nieuwe 'Voor jou vandaag', en vernieuwt de startpagina op maandag.
// (Bij stap 7 laten meegaan met de regio.)
import { iso, today } from './format.js';

const TZ = 'Europe/Amsterdam';

/** Datum van vandaag in NL als 'jjjj-mm-dd'. */
export const nlDay = () => { try { return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()) } catch (e) { return today() } };

/** De maandag (jjjj-mm-dd) van de NL-week waarin tijdstip ts valt; een nieuwe week begint zondagnacht 00:00. */
export function nlWeek(ts) {
  try {
    const p = {}; new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: 'numeric', day: 'numeric', weekday: 'short' }).formatToParts(new Date(ts)).forEach(x => p[x.type] = x.value);
    const back = (['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday) + 6) % 7;
    return new Date(Date.UTC(+p.year, +p.month - 1, +p.day - back)).toISOString().slice(0, 10);
  } catch (e) { return iso(new Date(ts - ((new Date(ts).getDay() + 6) % 7) * 864e5)) }
}

/** Reeks 'willekeurige' getallen (0–1) die alleen van seed afhangt: dezelfde seed geeft dezelfde reeks. */
export function dayRng(seed) {
  let h = 2166136261; for (const c of seed) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) }
  return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296 };
}
/** Schud een array op zijn plek met rng. */
export function shuffle(a, rng) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a }
