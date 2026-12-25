// Tijden en punten in woorden: 'vanavond om 20.00', 'woensdag om 20.00', 'zondag 17 januari om 13.00'. In de tijd van het toestel, net als in de rest van
// de app: ben je op reis, dan klopt het daar ook.
import { fmtDatum, fmtGetal, fmtKlok, locale, t } from '../../core/i18n/index.js';

/** Welke dag het is, op de kalender van het toestel: elke dag één meer. */
export const dagNr = ms => { const d = new Date(ms); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5 };
/** De dag: 'vandaag', 'vanavond' (vanaf 18.00), 'morgen', 'woensdag', en vanaf een week vooruit 'zondag 17 januari'. */
export function dagTekst(ms, nu) {
  const n = dagNr(ms) - dagNr(nu);
  if (n === 0) return t('quiz.dag.' + (new Date(ms).getHours() >= 18 ? 'vanavond' : 'vandaag'));
  if (n === 1) return t('quiz.dag.morgen');
  return fmtDatum(ms, Math.abs(n) < 7 ? { weekday: 'long' } : { weekday: 'long', day: 'numeric', month: 'long' });
}
/** Met een hoofdletter, voor vooraan een zin of in een lijst. */
export const hoofd = s => s.charAt(0).toLocaleUpperCase(locale()) + s.slice(1);
/** 'woensdag om 20.00', midden in een zin. */
export const wanneer = (ms, nu) => t('quiz.dag.om', { d: dagTekst(ms, nu), k: fmtKlok(ms) });
/** 'vanavond 23.59', na 'tot'. */
export const totWanneer = (ms, nu) => t('quiz.dag.tot', { d: dagTekst(ms, nu), k: fmtKlok(ms) });
/** '1.486 punten' */
export const puntenTekst = n => t('quiz.punten', { n, p: fmtGetal(n) });
