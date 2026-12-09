// Kort hulpje om één element te vinden.
export const $ = (s, r = document) => r.querySelector(s);
/** Waarde van een CSS-variabele uit tokens.css (voor canvas en kleurberekeningen). */
export const cssVar = naam => getComputedStyle(document.documentElement).getPropertyValue(naam).trim();
