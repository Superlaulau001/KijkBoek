// 'Samen gezien': één film waar jij en je vrienden een cijfer voor gaven, met alle stroken onder elkaar. Puur rekenwerk.

/**
 * Kies de film. items: [{filmId, naam, r}], nieuwste eerst (zonder cijfer telt niet mee); mijn(id) → jouw cijfer of null.
 * Een film die jij ook een cijfer gaf gaat voor, daarna de meeste vrienden, daarna de nieuwste.
 * → {id, mijn, vrienden: [{naam, r}]} (hooguit 3 vrienden) of null.
 */
export function samenFilm(items, mijn) {
  const films = new Map();
  for (const a of items) {
    if (!a.filmId || !a.r) continue;
    const f = films.get(a.filmId) || { id: a.filmId, mijn: mijn(a.filmId) || null, vrienden: [] }; films.set(a.filmId, f);
    if (!f.vrienden.some(v => v.naam === a.naam)) f.vrienden.push({ naam: a.naam, r: a.r });   // alleen de laatste kijkbeurt van iemand
  }
  const punten = f => (f.mijn ? 100 : 0) + f.vrienden.length;
  const beste = [...films.values()].reduce((a, f) => (!a || punten(f) > punten(a) ? f : a), null);
  return beste && { ...beste, vrienden: beste.vrienden.slice(0, 3) };
}
