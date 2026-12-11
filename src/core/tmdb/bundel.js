// Bundelt TMDB-verzoeken die vlak na elkaar komen (bijv. een rij posters op Start) tot één aanroep van de Edge Function
// tmdb, hooguit `max` per keer. Elke aanroep telt mee voor de limiet van Supabase; zo blijven het er weinig.
// Puur (geen netwerk), getest in test/tmdb-bundel.test.js; client.js geeft `stuur` mee.

/**
 * stuur(verzoeken) → Promise met een lijst antwoorden in dezelfde volgorde.
 * Geeft vraag(verzoek) → Promise met het antwoord voor dat ene verzoek.
 */
export function maakBundel({ stuur, max = 20, wacht = 15, timer = (f, ms) => setTimeout(f, ms) } = {}) {
  let rij = [], klok = false;
  function vertrek() {
    klok = false;
    while (rij.length) {
      const deel = rij.splice(0, max);
      Promise.resolve().then(() => stuur(deel.map(x => x.verzoek))).then(
        // ontbrekend antwoord: tijdelijk (later opnieuw proberen), niet 'deze film bestaat niet'
        antwoorden => deel.forEach((x, i) => (antwoorden && antwoorden[i] ? x.klaar(antwoorden[i]) : x.mis(Object.assign(new Error('geen antwoord'), { tijdelijk: true })))),
        e => deel.forEach(x => x.mis(e)));
    }
  }
  return function vraag(verzoek) {
    return new Promise((klaar, mis) => {
      rij.push({ verzoek, klaar, mis });
      if (rij.length >= max) vertrek();
      else if (!klok) { klok = true; timer(vertrek, wacht) }
    });
  };
}
