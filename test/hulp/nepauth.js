// Een nep-server voor het inloggen, voor de échte supabase-js: hij beantwoordt fetch zoals Supabase Auth dat doet. Zo merken de tests het ook als een
// nieuwe versie van supabase-js iets anders doet. Geen tests hier.
import { mem } from './browser.js';

// supabase-js denkt dat hij in een browser draait: dan bewaart hij de sessie in localStorage. Zonder kanaal tussen tabbladen (dat houdt Node wakker).
globalThis.window = globalThis; globalThis.addEventListener ??= () => {}; globalThis.removeEventListener ??= () => {}; globalThis.BroadcastChannel = undefined;

const deel = o => Buffer.from(JSON.stringify(o)).toString('base64url'); let nr = 0;
export const json = (status, o, koppen = {}) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', ...koppen } });
export const nee = (code, status = 400) => json(status, { code: status, error_code: code, msg: code });
/** Een toegangscode (JWT) van een account; het nummer maakt elke code anders. */
export const jwt = (sub, exp = Date.now() / 1000 + 3600) => [deel({ alg: 'HS256', typ: 'JWT' }), deel({ sub, exp: Math.round(exp), role: 'authenticated', nr: ++nr }), 'aGFuZHQ'].join('.');

/**
 * voorloop: zoveel ms loopt de klok van de server voor op die van het toestel. antwoord(v): iets anders antwoorden (v = {wat, methode, body, auth, blijf}; blijf = gaat door als de pagina weg is);
 * niets teruggeven = gewoon. → {verzoeken, wat() (de lijst als tekst), sessie(), antwoord, wachtwoord}
 */
export function nepAuth({ id = 'acc-1', email = 'anna@x.nl', voorloop = 0 } = {}) {
  const user = { id, email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-12-01T10:00:00Z' };
  const n = {
    verzoeken: [], antwoord: null, wachtwoord: null,
    wat: () => n.verzoeken.map(v => v.wat),
    sessie(geldig = 3600) { const tot = Math.round((Date.now() + voorloop) / 1000) + geldig; return { access_token: jwt(id, tot), refresh_token: 'rt-' + ++nr, token_type: 'bearer', expires_in: geldig, expires_at: tot, user } },
    async fetch(invoer, o = {}) {
      const u = new URL(String(invoer?.url || invoer)), body = o.body ? JSON.parse(o.body) : null, auth = (new Headers(o.headers).get('Authorization') || '').slice(7);
      const wat = u.pathname.replace(/^\/(auth|rest)\/v1\//, '').replace('rpc/', '') + (u.searchParams.get('grant_type') === 'refresh_token' ? ' verversen' : '');
      const v = { wat, methode: o.method || 'GET', body, auth, blijf: !!o.keepalive }; n.verzoeken.push(v);
      const eigen = await n.antwoord?.(v); if (eigen) return eigen;
      if (wat === 'user' && v.methode === 'PUT') { if (body.password === n.wachtwoord) return nee('same_password', 422); n.wachtwoord = body.password; return json(200, user) }
      if (wat === 'user') return json(200, user);
      if (wat === 'logout') return new Response(null, { status: 204 });
      return json(200, wat.startsWith('token') || wat === 'verify' ? n.sessie() : []);
    }
  };
  globalThis.fetch = (...a) => n.fetch(...a); return n;
}
export { mem };
