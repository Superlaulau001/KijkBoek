// Plaatjes van Ontdek weghalen die nergens meer bij horen: de logica van de Edge Function ontdek-opruimen, los van Deno
// zodat hij in Node te testen is (test/ontdek-opruimen.test.js). index.ts maakt de admin-client.
//
// - De database belt deze functie elk uur, zonder sessie, en alleen als er iets ligt (migratie 26, pg_cron + pg_net).
// - Wie hem aanroept maakt niet uit: hij luistert niet naar wat er meegestuurd wordt. De database geeft de paden
//   (ontdek_weg_lijst), en alleen van plaatjes die niemand meer gebruikt.
// - Mislukt het weghalen, dan blijven ze op de lijst staan en gaan ze het volgende uur mee.
// - Het eigen adres (SUPABASE_URL) zet hij in de database, zodat de cron weet waarheen (net als meldingen-mail).
export const BAK = 'ontdek';
const antwoord = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** req: Request; admin: Supabase-client met de secret key; projectUrl: het eigen adres. */
export async function ruimOp(req, { admin, projectUrl = '' }) {
  if (req.method !== 'POST') return antwoord(405, { fout: 'methode' });
  if (projectUrl) {
    const r = await admin.rpc('zet_project_url', { url: projectUrl });
    if (r.error) console.error('zet_project_url:', r.error.message);
  }
  const lijst = await admin.rpc('ontdek_weg_lijst');
  if (lijst.error) { console.error('ontdek_weg_lijst:', lijst.error.message); return antwoord(500, { fout: 'mislukt' }) }
  const paden = (lijst.data || []).map(r => r.pad);
  if (!paden.length) return antwoord(200, { ok: true, n: 0 });
  // een plaatje dat er al niet meer is, geeft geen fout: dan is het ook klaar
  const weg = await admin.storage.from(BAK).remove(paden);
  if (weg.error) { console.error('Storage:', weg.error.message); return antwoord(502, { fout: 'storage' }) }
  const klaar = await admin.rpc('ontdek_weg_klaar', { paden });
  if (klaar.error) { console.error('ontdek_weg_klaar:', klaar.error.message); return antwoord(500, { fout: 'mislukt' }) }
  return antwoord(200, { ok: true, n: paden.length });
}
