// Geduld na een misser: steeds langer wachten voordat iets opnieuw wordt opgehaald. Bij een storing bleef de app anders elke halve minuut vragen zolang hij
// openstond. Dat kost batterij, en met veel gebruikers krijgt een server met storing juist extra werk.

/** Elke telefoon wacht een ander stukje langer: van ms tot anderhalf keer ms. Bij een storing gaat het bij iedereen op hetzelfde moment mis, en zonder dit kwam
 *  iedereen ook op precies hetzelfde moment terug. Dan ligt een server die net weer overeind staat er zo weer uit. */
export const gespreid = (ms, deel = 0.5) => ms * (1 + Math.random() * deel);

/** begin: zoveel ms na de eerste misser; daarna steeds twee keer zo lang, hooguit `hoogste` (en dan nog gespreid, tenzij deel = 0). */
export function maakGeduld(begin = 30e3, hoogste = 5 * 60e3, deel = 0.5) {
  let keer = 0, tot = 0;
  return {
    /** Het ging mis. → na zoveel ms mag het weer */
    mis(nu = Date.now()) { const ms = gespreid(Math.min(hoogste, begin * 2 ** keer++), deel); tot = nu + ms; return ms },
    /** Het lukte, of er is iets veranderd (weer internet): weer bij het begin. */
    goed() { keer = tot = 0 },
    /** Terug in de app: één keer meteen proberen. Gaat dat weer mis, dan duurt het wachten daarna gewoon langer. */
    meteen() { tot = 0 },
    /** Nog zoveel ms wachten; 0 = het mag. */
    nog: (nu = Date.now()) => Math.max(0, tot - nu),
    /** Ging het de laatste keer mis? */
    stuk: () => keer > 0
  };
}
