// Hoe een tab eruitzag toen je wegging: hoe ver je gescrold was (ook in de horizontale rijen) en wanneer.
// Kom je binnen TERUG_BINNEN terug, dan staat alles weer zoals je het achterliet. Daarna begint de tab opnieuw,
// zoals bij de eerste keer openen: bovenaan, en de tab zet zijn eigen stand terug (registerTab({reset})).
// Alle tabs delen één scrollvlak (#scroller); daarom bewaren we de plek per tab hier.

export const TERUG_BINNEN = 2 * 60 * 1000;   // 2 minuten

const standen = new Map();   // tab-id → {y, rijen: {sleutel: scrollLeft}, weg: tijdstip}

/** Wat te doen bij terugkomen: 'herstel' (binnen de tijd), 'opnieuw' (te lang weg) of 'nieuw' (nooit eerder open). */
export function besluit(stand, nu = Date.now()) {
  if (!stand) return 'nieuw';
  return nu - stand.weg < TERUG_BINNEN ? 'herstel' : 'opnieuw';
}

/** Sleutel voor een horizontale rij: plek + de kop erboven, zodat een rij die verschoven is niet de plek van een andere krijgt. */
const rijSleutel = (el, i) => i + '|' + ((el.previousElementSibling && el.previousElementSibling.textContent) || '').trim().slice(0, 40);

/** Hoe ver de horizontale rijen in een stuk pagina opzij geschoven zijn: {sleutel: scrollLeft}. */
export function rijStanden(sectie) {
  const rijen = {};
  if (sectie) sectie.querySelectorAll('.hscroll').forEach((el, i) => { if (el.scrollLeft > 0) rijen[rijSleutel(el, i)] = el.scrollLeft });
  return rijen;
}
/** Zet ze terug, nadat dat stuk opnieuw getekend is (een nieuwe rij begint anders weer vooraan). */
export function zetRijen(rijen, sectie) {
  if (sectie) sectie.querySelectorAll('.hscroll').forEach((el, i) => { const x = rijen[rijSleutel(el, i)]; if (x && Math.abs(el.scrollLeft - x) > 1) el.scrollLeft = x });
}

/** Onthoud de stand van een tab op het moment dat je hem verlaat. */
export function bewaarStand(id, scroller, sectie, nu = Date.now()) {
  if (id && scroller) standen.set(id, { y: scroller.scrollTop, rijen: rijStanden(sectie), weg: nu });
}

/** De bewaarde stand van een tab (of undefined). */
export const standVan = id => standen.get(id);

/** Vergeet de stand van een tab (na 'opnieuw'). */
export const vergeetStand = id => { standen.delete(id) };

/** Zet de horizontale rijen van een tab terug (de verticale plek doet shell.js met stopScroll). */
export const herstelRijen = (stand, sectie) => { if (stand) zetRijen(stand.rijen, sectie) };
