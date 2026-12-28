// Doet de server het nog? De logica van de Edge Function gezond, los van Deno zodat hij in Node te testen is (test/gezond.test.js). index.ts maakt de admin-client.
// Een uptime-dienst (UptimeRobot) kijkt elke vijf minuten naar twee adressen, en mailt Laurens als er geen 200 uitkomt (docs/plan-drukte.md, stap 2):
//   /functions/v1/gezond        de server en de database antwoorden
//   /functions/v1/gezond/alles  er is niets aan de hand (migratie 49). Zo niet: 503, met wat het is
// Twee adressen, want 'bijna vol' kan weken duren. Stond dat bij het eerste, dan zag je een echte storing in die tijd niet.
// Iedereen mag dit opvragen: er staat niets in over wie dan ook, en geen getallen. Het antwoord wordt een minuut onthouden, dus vaak vragen kost de database niets.

/** Wat er aan de hand is, in gewone taal. De woorden komen van intern.gezond(). */
export const UITLEG = {
  backup: 'De laatste backup is ouder dan 30 uur.',
  nachttaak: 'Een taak die de server vanzelf doet, is mislukt of loopt niet meer.',
  mail: 'Er wacht al meer dan 2 uur een mail.',
  vol: 'De database is voor meer dan driekwart vol.',
  functies: 'Filmgegevens zijn deze maand al vaker opgehaald dan driekwart van wat mag.',
  traag: 'Een vraag aan de database duurt gemiddeld langer dan een kwart seconde.',
  fouten: 'Een nieuwe foutmelding komt vaak voor in de app.'
};
export const ONTHOUD_MS = 60e3, TE_LAAT_MS = 8000;

/** admin: Supabase-client met de secret key. nu(): de klok. → het antwoord op een Request */
export function maakGezond({ admin, nu = Date.now, teLaat = TE_LAAT_MS }) {
  const bekend = new Map();   // adres → {tot, uit}: ook als er veel tegelijk vragen, gaat er één vraag naar de database
  async function vraag(alles) {
    let klok;
    try {
      const laat = new Promise((_, mis) => { klok = setTimeout(() => mis(new Error('te laat')), teLaat) });
      const { data, error } = await Promise.race([alles ? admin.rpc('gezond') : admin.from('app_vlaggen').select('naam').limit(1), laat]);
      if (error) throw error;
      const wat = alles ? (Array.isArray(data) ? data : ['onbekend']) : [];
      return { status: wat.length ? 503 : 200, body: wat.length ? { goed: false, wat: wat.map(w => UITLEG[w] || w) } : { goed: true } };
    } catch (e) { console.error('gezond:', e && e.message); return { status: 503, body: { goed: false, wat: ['De database antwoordt niet.'] } } }
    finally { clearTimeout(klok) }
  }
  return async req => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, { status: 405 });
    const alles = /\/alles\/?$/.test(new URL(req.url).pathname);
    let b = bekend.get(alles); if (!b || b.tot <= nu()) bekend.set(alles, b = { tot: nu() + ONTHOUD_MS, uit: vraag(alles) });
    const { status, body } = await b.uit;
    return new Response(req.method === 'HEAD' ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
  };
}
