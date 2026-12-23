// Vragen twee schermen om hetzelfde terwijl het al geladen wordt? Dan halen we het één keer op, en horen ze het allebei als het er is. Zonder dit
// bleef het tweede scherm op 'Laden…' staan: de tabs worden bij het openen vlak na elkaar vooraf getekend en vragen allebei je profiel.
export function wachtend() {
  let wie = new Set();
  return {
    /** fn wil het horen als het klaar is. Dezelfde functie hoort het één keer, dus geef een vaste functie mee en niet elke keer een nieuwe. */
    erbij(fn) { if (fn) wie.add(fn) },
    /** Het is er (of het lukte niet): iedereen die wachtte. Gaat er bij één iets mis, dan horen de anderen het toch. */
    klaar() { const nu = wie; wie = new Set(); for (const fn of nu) { try { fn() } catch (e) { console.error('Scherm bijwerken:', e) } } },
    leeg() { wie = new Set() }
  };
}
