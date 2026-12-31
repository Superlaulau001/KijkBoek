// Wat er verandert tussen een oude en een nieuwe tekst: welke letters blijven staan, en welke cijfers doordraaien. Puur (test/beweeg.test.js).

/** De letters die in dezelfde volgorde in allebei staan (spaties tellen niet mee). oud, nieuw = rijtjes van losse letters. → Map: plek in nieuw → plek in oud */
export function zelfdeLetters(oud, nieuw) {
  const zelfde = (i, j) => oud[i] === nieuw[j] && oud[i].trim() !== '', lang = Array.from({ length: oud.length + 1 }, () => new Uint16Array(nieuw.length + 1)), paar = new Map();
  for (let i = oud.length - 1; i >= 0; i--) for (let j = nieuw.length - 1; j >= 0; j--) lang[i][j] = zelfde(i, j) ? lang[i + 1][j + 1] + 1 : Math.max(lang[i + 1][j], lang[i][j + 1]);
  for (let i = 0, j = 0; i < oud.length && j < nieuw.length;) { if (zelfde(i, j)) paar.set(j++, i++); else if (lang[i + 1][j] >= lang[i][j + 1]) i++; else j++ }
  return paar;
}

/** Het eerste getal in een regel (een heel getal): '1.204 films' → {voor: '', getal: '1.204', na: ' films'}. Staat er geen getal, dan null. */
export function getalIn(tekst) {
  const m = /\d+(?:[.,]\d{3})*/.exec(tekst); if (!m) return null;
  return { voor: tekst.slice(0, m.index), getal: m[0], na: tekst.slice(m.index + m[0].length) };
}
export const waarde = getal => +getal.replace(/\D/g, '');

/** Twee getallen onder elkaar, van rechts af: per plek wat er nu staat (nu) en wat er stond (was). was = null als het gelijk bleef, '' als er niets stond. */
export function rolCijfers(oud, nieuw) {
  const n = Math.max(oud.length, nieuw.length), o = oud.padStart(n), w = nieuw.padStart(n);
  return [...w].map((c, i) => ({ nu: c.trim(), was: c === o[i] ? null : o[i].trim() }));
}
