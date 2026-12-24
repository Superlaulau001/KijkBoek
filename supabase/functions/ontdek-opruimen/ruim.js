// Plaatjes weghalen die nergens meer bij horen, van Ontdek en van de bioscoopkaartjes (de filmquiz): de logica van de Edge Function
// ontdek-opruimen, los van Deno zodat hij in Node te testen is (test/ontdek-opruimen.test.js). index.ts maakt de admin-client.
//
// - De database belt deze functie elk uur, zonder sessie, en alleen als er iets ligt (migratie 26 en 40, pg_cron + pg_net).
// - Wie hem aanroept maakt niet uit: hij luistert niet naar wat er meegestuurd wordt. De database geeft de paden
//   (ontdek_weg_lijst, kaartjes_weg_lijst), en alleen van plaatjes die niemand meer gebruikt.
// - Mislukt het weghalen, dan blijven ze op de lijst staan en gaan ze het volgende uur mee. De bakken staan los van elkaar: gaat het bij de ene mis,
//   dan gaat de andere gewoon door. Het antwoord is dan wel een fout. In het log staat nooit een pad.
// - Het eigen adres (SUPABASE_URL) zet hij in de database, zodat de cron weet waarheen (net als meldingen-mail).

/** De bakken, elk met de lijst van wat weg mag. klaar vinkt af. De kaartjes hoeven dat niet: wat weg is, staat de volgende keer niet meer op de lijst. */
const BAKKEN = [
  { bak: 'ontdek', lijst: 'ontdek_weg_lijst', klaar: 'ontdek_weg_klaar' },
  { bak: 'kaartjes', lijst: 'kaartjes_weg_lijst' }
];
const antwoord = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** Eén bak. → {n: hoeveel er weg zijn}, of {status, fout}. Gooit nooit een fout. */
async function ruimBak({ bak, lijst, klaar }, admin) {
  try {
    const r = await admin.rpc(lijst);
    if (r.error) { console.error(`${lijst}:`, r.error.message); return { status: 500, fout: 'mislukt' } }
    const paden = (r.data || []).map(x => x.pad);
    if (!paden.length) return { n: 0 };
    // een plaatje dat er al niet meer is, geeft geen fout: dan is het ook klaar
    const weg = await admin.storage.from(bak).remove(paden);
    if (weg.error) { console.error(`Storage, ${bak}:`, weg.error.message); return { status: 502, fout: 'storage' } }
    const af = klaar ? await admin.rpc(klaar, { paden }) : { error: null };
    if (af.error) { console.error(`${klaar}:`, af.error.message); return { status: 500, fout: 'mislukt' } }
    return { n: paden.length };
  } catch (e) { console.error(`${bak}:`, e && e.message); return { status: 500, fout: 'mislukt' } }
}

/** req: Request; admin: Supabase-client met de secret key; projectUrl: het eigen adres. */
export async function ruimOp(req, { admin, projectUrl = '' }) {
  if (req.method !== 'POST') return antwoord(405, { fout: 'methode' });
  if (projectUrl) {
    const r = await admin.rpc('zet_project_url', { url: projectUrl });
    if (r.error) console.error('zet_project_url:', r.error.message);
  }
  const uit = [];
  for (const bak of BAKKEN) uit.push(await ruimBak(bak, admin));
  const n = uit.reduce((som, u) => som + (u.n || 0), 0), mis = uit.find(u => u.fout);
  return mis ? antwoord(mis.status, { fout: mis.fout, n }) : antwoord(200, { ok: true, n });
}
