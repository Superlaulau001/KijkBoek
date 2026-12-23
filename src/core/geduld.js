// Geduld na een misser: steeds langer wachten voordat iets opnieuw wordt opgehaald. Bij een storing bleef de app anders elke halve minuut vragen zolang hij
// openstond. Dat kost batterij, en met veel gebruikers krijgt een server met storing juist extra werk.

/** begin: zoveel ms na de eerste misser; daarna steeds twee keer zo lang, hooguit `hoogste`. */
export function maakGeduld(begin = 30e3, hoogste = 5 * 60e3) {
  let keer = 0, tot = 0;
  return {
    /** Het ging mis. → na zoveel ms mag het weer */
    mis(nu = Date.now()) { const ms = Math.min(hoogste, begin * 2 ** keer++); tot = nu + ms; return ms },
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
