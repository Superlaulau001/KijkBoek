// Geheugen per instantie van de Edge Function tmdb: antwoorden die net uit de database of van TMDB kwamen. Zo hoeft een
// populaire film of lijst niet bij elke aanroep opnieuw uit de database. Een instantie leeft hooguit een paar minuten
// (Supabase: 150 s gratis, 400 s betaald), dus dit helpt vooral als veel mensen tegelijk hetzelfde vragen.
// - Begrensd: standaard hooguit 16 miljoen tekens samen (de functie mag 256 MB gebruiken); het langst niet gebruikte
//   antwoord gaat eerst weg.
// - Geeft nooit iets dat verlopen is (tot = geldig_tot van het antwoord, net als in tmdb_cache).
// - Bewaart de JSON-tekst, zodat de functie het antwoord niet opnieuw hoeft om te zetten.
// Puur (geen Deno), getest in test/tmdb-functie.test.js.

export function maakInstantiegeheugen({ max = 16e6, nu = () => Date.now() } = {}) {
  const rij = new Map();   // sleutel → {tekst, at, tot}; volgorde: laatst gebruikt achteraan
  let tekens = 0;
  const weg = k => { const x = rij.get(k); if (x) { tekens -= x.tekst.length; rij.delete(k) } };
  return {
    /** → {tekst, at} of null (onbekend of verlopen). */
    haal(k) {
      const x = rij.get(k);
      if (!x) return null;
      if (x.tot <= nu()) { weg(k); return null }
      rij.delete(k); rij.set(k, x);
      return x;
    },
    /** Bewaar de JSON-tekst van een antwoord tot `tot` (ms). Te groot of al verlopen: niet. */
    zet(k, tekst, at, tot) {
      weg(k);
      if (typeof tekst !== 'string' || tekst.length > max / 4 || !(tot > nu())) return;
      rij.set(k, { tekst, at, tot }); tekens += tekst.length;
      for (const oud of rij.keys()) { if (tekens <= max) break; weg(oud) }
    },
    /** Alles weg (noodknop tmdbUit). */
    wis() { rij.clear(); tekens = 0 },
    get tekens() { return tekens },
    get aantal() { return rij.size }
  };
}
