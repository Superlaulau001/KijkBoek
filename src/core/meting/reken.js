// Rekenwerk voor de opstartmeting (core/meting/index.js). Los van de app, zodat het te testen is (test/meting.test.js).
// Alle tijden in ms sinds het openen van de app (performance.now()).

const ms = x => Math.round(x);

/**
 * Welk werk liep er tijdens [a, b]? stukken = [[begin, eind, naam]].
 * → {namen: [[naam, ms]] (de `max` grootste), gemeten: ms waarin er iets liep (overlap telt één keer)}.
 * Wat niet gemeten is, deed de browser zelf (opmaak, tekenen, geheugen opruimen) of code zonder meetpunt.
 */
export function toeschrijven(a, b, stukken, max = 3) {
  const per = new Map(), delen = [];
  for (const [s, e, naam] of stukken) {
    const x = Math.max(s, a), y = Math.min(e, b);
    if (y <= x) continue;
    per.set(naam, (per.get(naam) || 0) + y - x); delen.push([x, y]);
  }
  delen.sort((p, q) => p[0] - q[0]);
  let gemeten = 0, tot = -Infinity;
  for (const [x, y] of delen) { if (y <= tot) continue; gemeten += y - Math.max(x, tot); tot = y }
  const namen = [...per].sort((p, q) => q[1] - p[1]).slice(0, max).map(([n, d]) => [n, ms(d)]);
  return { namen, gemeten: ms(gemeten) };
}

/** Haperingen [[begin, duur]] → {n, b100 (langer dan 100 ms), b250, max, totaal}. */
export function haperStat(l) {
  return {
    n: l.length, b100: l.filter(h => h[1] > 100).length, b250: l.filter(h => h[1] > 250).length,
    max: ms(l.reduce((m, h) => Math.max(m, h[1]), 0)), totaal: ms(l.reduce((s, h) => s + h[1], 0))
  };
}

/**
 * De ruwe meting → een kleine samenvatting (die wordt bewaard en gedeeld).
 * r = {punten: Map naam → [naam, ms, keer], per: Map → {soort, naam, totaal, keer, max, eerste, begin},
 *      stukken: [[begin, eind, naam]], haperingen: [[begin, duur]], acties: [[t, soort, doel, wacht, werk, beeld]],
 *      tel: {naam: n}, achtergrond}
 * Haperingen tellen apart vóór en na het openingsscherm ('intro weg'): daarvoor kun je nog niets doen.
 */
export function samenvatten(r, { versie = '', stand = null, loopt = false, duur = 0, at = 0, ergste = 8 } = {}) {
  const punten = [...r.punten.values()].sort((x, y) => x[1] - y[1]);
  const p = new Map(punten.map(x => [x[0], x[1]]));
  const grens = p.get('intro weg') ?? p.get('eerste scherm') ?? 0;
  const per = [...r.per.values()];
  return {
    at, versie, loopt, achtergrond: !!r.achtergrond, duur: ms(duur),
    punten: punten.map(([n, t, k]) => [n, ms(t), k]),
    haper: {
      opening: haperStat(r.haperingen.filter(h => h[0] < grens)),
      daarna: haperStat(r.haperingen.filter(h => h[0] >= grens)),
      // de langste, in de volgorde waarin ze gebeurden: [begin, duur, gemeten werk, [[naam, ms]]]
      ergste: [...r.haperingen].sort((x, y) => y[1] - x[1]).slice(0, ergste).sort((x, y) => x[0] - y[0])
        .map(([t, d]) => { const w = toeschrijven(t, t + d, r.stukken); return [ms(t), ms(d), w.gemeten, w.namen] })
    },
    werk: per.filter(x => x.soort === 'werk').sort((x, y) => y.totaal - x.totaal).slice(0, 20)
      .map(x => [x.naam, ms(x.totaal), x.keer, ms(x.max)]),
    wacht: per.filter(x => x.soort === 'wacht').sort((x, y) => x.begin - y.begin)
      .map(x => [x.naam, ms(x.begin), ms(x.eerste), x.keer, ms(x.max)]),
    acties: r.acties.map(([t, soort, doel, w, werk, beeld]) => [ms(t), soort, doel, ms(w), ms(werk), ms(beeld)]),
    tel: { ...r.tel }, stand
  };
}
