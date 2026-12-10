// Werk dat niet nodig is voor het eerste scherm: pas doen op een rustig moment kort daarna.
// Zo reageert de app bij het openen meteen op tikken. Werkt ook waar requestIdleCallback ontbreekt (Safari).

/**
 * fn uitvoeren als de app even rustig is, maar uiterlijk na `wacht` + 2 s.
 * wacht = minimaal aantal ms na nu (standaard 1500: na het eerste scherm en het openingsscherm).
 */
export function opRustigMoment(fn, wacht = 1500) {
  const doe = () => { try { const r = fn(); if (r && r.catch) r.catch(e => console.warn('Werk op rustig moment mislukt:', e)) } catch (e) { console.warn('Werk op rustig moment mislukt:', e) } };
  setTimeout(() => {
    const ric = globalThis.requestIdleCallback;
    if (typeof ric === 'function') ric(doe, { timeout: 2000 });
    else setTimeout(doe, 0);
  }, wacht);
}

/** Even teruggeven aan de browser (tikken en tekenen gaan voor), daarna verder. Voor lang rekenwerk in brokken. */
export const adem = () => new Promise(r => setTimeout(r, 0));
