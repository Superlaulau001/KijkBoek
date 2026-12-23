// Account verwijderen (Apple-eis, AVG): de logica van de Edge Function, los van Deno zodat hij in Node te testen is
// (test/account-verwijderen.test.js). index.ts maakt de admin-client en roept dit aan.
//
// - Alleen POST, met de sessie van de gebruiker zelf (Authorization: Bearer <access token>). verify_jwt staat uit
//   (config.jsonc): met de nieuwe API-sleutels controleren we hier zelf, via de Auth-server (getUser), wie het is.
// - Je kunt alleen jezelf verwijderen: het id komt uit de sessie, nooit uit het verzoek.
// - Bestaat het account al niet meer (het antwoord van de vorige keer kwam niet aan), dan is het gelukt. Heeft Supabase Auth een storing, dan
//   503: de app zegt dan niet dat je opnieuw moet inloggen.
// - deleteUser haalt het account weg; door 'on delete cascade' gaan al je records (films, kijkbeurten, lijsten,
//   voorkeuren, account_stand, en later chat en vrienden) mee.

export const CORS = {
  'Access-Control-Allow-Origin': '*',   // geen cookies: alleen wie de sessie (token) heeft, kan iets
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const antwoord = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

/** req: Request; admin: Supabase-client met de secret key. → Response {ok} of {fout} */
export async function verwijderAccount(req, { admin }) {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return antwoord(405, { fout: 'methode' });
  const m = /^Bearer\s+(\S+)$/i.exec(req.headers.get('Authorization') || '');
  if (!m) return antwoord(401, { fout: 'niet-ingelogd' });
  let wie;
  try {
    const { data, error } = await admin.auth.getUser(m[1]);
    if (error?.code === 'user_not_found') return antwoord(200, { ok: true });
    if (error && (error.status === 0 || error.status === 429 || error.status >= 500)) return antwoord(503, { fout: 'auth' });
    if (error || !data || !data.user) return antwoord(401, { fout: 'niet-ingelogd' });
    wie = data.user.id;
  } catch (e) { return antwoord(503, { fout: 'auth' }) }
  try {
    const { error } = await admin.auth.admin.deleteUser(wie);
    if (error && error.code !== 'user_not_found') { console.error('Account verwijderen mislukt:', error.message); return antwoord(500, { fout: 'mislukt' }) }
  } catch (e) { console.error('Account verwijderen mislukt:', e && e.message); return antwoord(500, { fout: 'mislukt' }) }
  return antwoord(200, { ok: true });
}
