// Kort geheugen voor TMDB-antwoorden (lijsten, zoeken, aanraders): hetzelfde verzoek binnen DUUR komt
// meteen uit het geheugen, en twee gelijke verzoeken tegelijk worden één verzoek.
// Alleen in het geheugen (weg bij afsluiten van de app), dus de 6-maandenregel speelt niet. Fouten worden niet bewaard.
export const DUUR = 15 * 60e3;
export const MAX = 150;

export function maakGeheugen({ duur = DUUR, max = MAX, nu = () => Date.now() } = {}) {
  const klaar = new Map(), bezig = new Map();
  const kopie = v => structuredClone(v);   // aanroepers mogen het antwoord aanpassen zonder het geheugen te raken
  return {
    async haal(sleutel, laad) {
      const h = klaar.get(sleutel);
      if (h && nu() - h.at < duur) { klaar.delete(sleutel); klaar.set(sleutel, h); return kopie(h.v) }
      if (bezig.has(sleutel)) return kopie(await bezig.get(sleutel));
      const p = Promise.resolve().then(laad);
      bezig.set(sleutel, p);
      try {
        const v = await p;
        klaar.delete(sleutel); klaar.set(sleutel, { at: nu(), v });
        while (klaar.size > max) klaar.delete(klaar.keys().next().value);   // oudste eerst weg
        return kopie(v);
      } finally { bezig.delete(sleutel) }
    },
    get grootte() { return klaar.size }
  };
}
