// Wanneer synchroniseert de app? Nooit twee rondes tegelijk, en na een fout vanzelf opnieuw. Alleen sync.js gebruikt dit.

import { gespreid } from '../geduld.js';

/** Mislukt een ronde (server even weg, slecht netwerk), dan vanzelf opnieuw na zoveel ms; blijft het mislukken, dan steeds de laatste. Elk toestel wacht nog een ander stukje langer (gespreid). */
export const OPNIEUW = [10e3, 30e3, 120e3, 300e3];
/** Blijf je bezig (steeds binnen `wacht` ms iets nieuws), dan gaat er hooguit na zoveel ms toch iets omhoog. */
export const HOOGUIT_MS = 10e3;

/**
 * Planner: voert `doe(heel)` nooit twee keer tegelijk uit. seintje() = binnenkort versturen (samengevoegd, na `wacht` ms);
 * nu() = meteen een hele ronde. Komt er tijdens een ronde iets bij, dan volgt er direct daarna nog één.
 * weg() = de app gaat naar de achtergrond: wat nog wachtte meteen versturen, en wat er dan nog net bij komt ook (iOS geeft maar een paar
 * tellen). Anders stond een film die je net opsloeg pas op de server als je de app weer opende. Tot de volgende nu().
 * Geeft doe() false (mislukt), dan vanzelf nog eens na opnieuw[0] ms, daarna opnieuw[1], enzovoort: anders bleef een wijziging
 * op het toestel tot je weer iets veranderde of de app opnieuw opende.
 */
export function maakPlanner(doe, { wacht = 2000, hooguit = HOOGUIT_MS, opnieuw = OPNIEUW, spreid = gespreid, timer = setTimeout, stopTimer = clearTimeout } = {}) {
  let bezig = null, nogEens = false, heel = false, t = null, mis = 0, gestopt = false, eerste = 0, haast = false;
  function straks(ms) { if (t) stopTimer(t); t = timer(() => { t = null; begin() }, ms); t?.unref?.() }   // unref: alleen Node (tests)
  function begin() {
    if (t) { stopTimer(t); t = null }
    eerste = 0;
    if (bezig) { nogEens = true; return bezig }
    const h = heel; heel = false;
    return bezig = (async () => {
      let gelukt = false;
      try { const uit = await doe(h); gelukt = uit !== false; return uit }
      finally {
        bezig = null; mis = gelukt ? 0 : mis + 1; heel ||= !gelukt && h;
        // staat er al een seintje klaar, dan is dat eerder: niet uitstellen
        if (!gestopt && !t) { if (nogEens) straks(haast ? 0 : wacht); else if (!gelukt) straks(spreid(opnieuw[Math.min(mis, opnieuw.length) - 1])) }
        nogEens = false;
      }
    })();
  }
  return {
    nu() { heel = true; haast = false; return begin() },
    seintje() { const nu = Date.now(); eerste ||= nu; straks(haast ? 0 : Math.max(0, Math.min(wacht, eerste + hooguit - nu))) },
    weg() { haast = true; if (t) begin() },
    stop() { gestopt = true; if (t) { stopTimer(t); t = null } },
    bezig: () => !!bezig, lopend: () => (bezig || Promise.resolve()).catch(() => {})
  };
}
