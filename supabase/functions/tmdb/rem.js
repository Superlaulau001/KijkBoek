// Centrale rem voor TMDB-aanvragen (gebruikt door client.js; puur, getest in test/tmdb-rem.test.js).
// - Hooguit `max` aanvragen tegelijk, voor de hele app (import, filmrij, planken samen).
// - Antwoordt TMDB met 429 ('te veel aanvragen'), dan wachten alle aanvragen even (Retry-After, anders
//   1, 2, 4 s) en probeert hij het opnieuw, hooguit `pogingen` keer. TMDB vraagt dat expliciet:
//   "respect the 429" (limiet ±40 per seconde; straks via de Edge Function gedeeld door alle gebruikers).

const slaap = ms => new Promise(r => setTimeout(r, ms));

/** Maak een rem. doe(fn): fn() geeft een Promise met een Response (of iets met status en headers). */
export function maakRem({ max = 6, pogingen = 3, wacht = slaap, nu = () => Date.now() } = {}) {
  let bezig = 0, pauzeTot = 0;
  const rij = [];
  const plek = () => (bezig < max ? (bezig++, Promise.resolve()) : new Promise(r => rij.push(r)));
  const vrij = () => { if (rij.length) rij.shift()(); else bezig-- };   // de plek gaat direct door naar de volgende

  async function doe(fn) {
    for (let poging = 0; ; poging++) {
      await plek();
      let r;
      try {
        const pauze = pauzeTot - nu(); if (pauze > 0) await wacht(pauze);
        r = await fn();
      } finally { vrij() }
      if (!r || r.status !== 429 || poging >= pogingen) return r;
      const na = Number(r.headers && r.headers.get && r.headers.get('Retry-After'));
      pauzeTot = Math.max(pauzeTot, nu() + (na > 0 ? na * 1000 : 1000 * 2 ** poging));
    }
  }
  return Object.assign(doe, { bezig: () => bezig, wachtend: () => rij.length });
}
