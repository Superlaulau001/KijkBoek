// De letterbestanden laden terwijl de spoel er nog staat (core/opening.js). Een browser haalt een letter anders pas op als er tekst mee
// getekend wordt: dan zie je eerst niets, of een andere letter, en daarna verspringt de regel. De bestanden zelf staan in styles/base.css.
import { isNative } from './platform.js';

const GEWOON = ['560 23px Bronserif', '400 18px Hanken'];   // één per lettertype: alle diktes zitten in hetzelfde bestand
/** Zo lang wacht het openen er hooguit op (ms). Traag internet: dan komt de app gewoon, en de letters iets later. */
export const LETTERS_MAX = 500;

/**
 * → klaar als de letters er zijn, of na LETTERS_MAX. Gaat nooit mis. In de iOS-app staan de bestanden op het toestel, dus daar ook meteen de
 * letters met zeldzame accenten (ő, ş); op de website komen die pas als er zo'n naam in beeld komt.
 */
export function laadLetters(fonts = globalThis.document?.fonts, max = LETTERS_MAX) {
  if (!fonts?.load) return Promise.resolve();
  const laden = GEWOON.map(l => Promise.resolve(fonts.load(l, isNative() ? 'aéő' : 'aé')).catch(() => {}));
  return Promise.race([Promise.all(laden), new Promise(r => setTimeout(r, max))]).then(() => {});
}
