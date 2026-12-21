// Mail aan de beheerder bij nieuwe meldingen (blok S6c): de logica van de Edge Function meldingen-mail, los van Deno
// zodat hij in Node te testen is (test/meldingen-mail.test.js). index.ts maakt de admin-client en leest de instellingen.
//
// - De app roept deze functie aan na elke geslaagde melding (alleen POST, met de sessie van de gebruiker). Wie hem
//   aanroept maakt niet uit: de database beslist (meldingen_claim, migratie 19). Hij mailt alleen over meldingen waarover
//   nog geen mail ging, claimt ze in één stap (twee aanroepen tegelijk mailen nooit hetzelfde), en mailt niet zolang er
//   nog open meldingen zijn waarover al gemaild is: hooguit één mail per keer dat de beheerder alles afhandelde.
//   Mislukt de mail, dan geeft hij ze weer vrij (meldingen_vrijgeven) en gaan ze met de volgende aanroep mee.
// - In de mail staat alleen hoeveel meldingen er zijn en van welke soort: nooit de inhoud, de reden-tekst of wie het
//   is. Die ziet de beheerder alleen in de app (Instellingen → Meldingen), waar de server controleert of hij beheerder is.
// - Instellingen (secrets van de functie, nooit in git): BREVO_API_KEY, BEHEER_EMAIL, MAIL_AFZENDER. Ontbreekt er
//   een, dan doet de functie niets (en blijven de meldingen 'nog te mailen').

export const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const BREVO = 'https://api.brevo.com/v3/smtp/email';
const SOORT = { review: 'review', bericht: 'chatbericht', profiel: 'profiel', tmdb_review: 'TMDB-review' };

const antwoord = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

/** Onderwerp en tekst van de mail. meldingen: [{soort, reden}] */
export function maakMail(meldingen, appNaam = 'de app') {
  const per = {};
  for (const m of meldingen) per[m.soort] = (per[m.soort] || 0) + 1;
  const n = meldingen.length;
  const regels = Object.entries(per).sort().map(([s, k]) => `- ${k} × ${SOORT[s] || s}`);
  return {
    onderwerp: `${appNaam}: ${n} nieuwe ${n === 1 ? 'melding' : 'meldingen'}`,
    tekst: [`Er ${n === 1 ? 'is' : 'zijn'} ${n} nieuwe ${n === 1 ? 'melding' : 'meldingen'}:`, ...regels, '',
      `Bekijk en handel ze af in de app: Instellingen → Meldingen.`,
      'Apple verwacht dat meldingen binnen ongeveer een dag worden bekeken. Na 3 meldingen van verschillende mensen is iets al automatisch verborgen.'].join('\n')
  };
}

/** req: Request; admin: Supabase-client met de secret key; cfg: {brevoKey, naar, van, appNaam}; stuur: fetch. */
export async function mailMeldingen(req, { admin, cfg, stuur = fetch }) {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return antwoord(405, { fout: 'methode' });
  const m = /^Bearer\s+(\S+)$/i.exec(req.headers.get('Authorization') || '');
  if (!m) return antwoord(401, { fout: 'niet-ingelogd' });
  try {
    const { data, error } = await admin.auth.getUser(m[1]);
    if (error || !data || !data.user) return antwoord(401, { fout: 'niet-ingelogd' });
  } catch (e) { return antwoord(503, { fout: 'auth' }) }
  if (!cfg || !cfg.brevoKey || !cfg.naar || !cfg.van) return antwoord(200, { ok: true, mail: 'uit' });

  const lijst = await admin.rpc('meldingen_claim');
  if (lijst.error) { console.error('meldingen_claim:', lijst.error.message); return antwoord(500, { fout: 'mislukt' }) }
  const meldingen = lijst.data || [];
  if (!meldingen.length) return antwoord(200, { ok: true, n: 0 });

  const { onderwerp, tekst } = maakMail(meldingen, cfg.appNaam);
  let gelukt = false;
  try {
    const r = await stuur(BREVO, {
      method: 'POST',
      headers: { 'api-key': cfg.brevoKey, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ sender: { email: cfg.van, name: cfg.appNaam || cfg.van }, to: [{ email: cfg.naar }], subject: onderwerp, textContent: tekst })
    });
    if (r.ok) gelukt = true; else console.error('Brevo:', r.status);
  } catch (e) { console.error('Brevo:', e && e.message) }
  if (!gelukt) {
    const terug = await admin.rpc('meldingen_vrijgeven', { ids: meldingen.map(x => x.id) });
    if (terug.error) console.error('meldingen_vrijgeven:', terug.error.message);
    return antwoord(502, { fout: 'mail' });
  }
  return antwoord(200, { ok: true, n: meldingen.length });
}
