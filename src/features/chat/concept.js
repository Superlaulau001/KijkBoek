// Wat je in een gesprek typte maar nog niet stuurde: per gesprek onthouden zolang de app draait, zodat het er nog staat als je even iets
// anders bekijkt. Bewust niets op het toestel, en weg bij uitloggen. Wat je
// wel verstuurde maar nog niet weg is, blijft wel bewaard (core/gedeeld/bewaard.js).
const concepten = new Map();   // id van het gesprek → tekst

export const conceptVan = id => concepten.get(id) || '';
export function zetConcept(id, tekst) { if (tekst) concepten.set(id, tekst); else concepten.delete(id); return tekst }
/** Een zin erbij ('Vraag Sara mee'), achter wat je al had getypt. */
export function voegConceptToe(id, zin) { const al = conceptVan(id).trimEnd(); return zetConcept(id, al.includes(zin) ? al : al ? al + ' ' + zin : zin) }
export const vergeetConcepten = () => concepten.clear();
