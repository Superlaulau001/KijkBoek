// Een rem per account, tegen misbruik met een gestolen sessie (docs/plan-drukte.md, stap 9). Puur, getest in test/tmdb-functie.test.js.
// Een emmertje: er zitten 600 aanroepen in, en er komen er 2 per seconde bij. Een aanroep is een bundel van hooguit 20 films, dus wie 12.000 films tegelijk
// overzet, merkt er nog niets van. Is het emmertje leeg, dan antwoordt de functie 429 met Retry-After, en dan wacht de app vanzelf even (core/tmdb/rem.js).
// Dit telt per instantie van de functie, alleen in het geheugen: er wordt nergens bewaard wie hoeveel vraagt. Het is dus geen harde grens, wel genoeg om
// de database en TMDB te sparen.
export const RUIMTE = 600, PER_SECONDE = 2, WACHT_S = 3;

/** → mag(wie): true, of false als dit account even moet wachten. */
export function maakGebruikersrem({ nu = Date.now, ruimte = RUIMTE, perSeconde = PER_SECONDE, max = 5000 } = {}) {
  const emmers = new Map();   // account → {over, op}
  const stand = e => Math.min(ruimte, e.over + Math.max(0, nu() - e.op) / 1000 * perSeconde);
  return function mag(wie) {
    const e = emmers.get(wie), over = e ? stand(e) : ruimte;
    if (!e && emmers.size >= max) for (const [k, x] of emmers) if (stand(x) >= ruimte || emmers.size >= max) emmers.delete(k);   // eerst wie weer vol is; anders de oudste
    emmers.set(wie, { over: over >= 1 ? over - 1 : over, op: nu() });
    return over >= 1;
  };
}
