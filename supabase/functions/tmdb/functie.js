// Edge Function tmdb: de app vraagt TMDB-gegevens via de server, zodat de TMDB-sleutel nooit in de app staat.
// Los van Deno, zodat hij in Node te testen is (test/tmdb-functie.test.js); index.ts maakt de database-koppeling.
//
// - Alleen POST en alleen ingelogd (Authorization: Bearer <access token>). verify_jwt staat uit (config.jsonc): met de
//   nieuwe API-sleutels controleren we de sessie zelf (wie()).
// - Body {verzoeken: [{pad, params}, …]}, hooguit 20 (een bundel = één aanroep). Antwoord {antwoorden: [...]} in dezelfde
//   volgorde, per verzoek {status: 200, data, at} of {status, fout}. at = wanneer de server het bij TMDB ophaalde (ms).
// - Eerst tmdb_cache, de rest bij TMDB met de token als Authorization-header (niet in de URL, dus niet in logboeken).
//   Naar TMDB toe dezelfde rem als in de app (rem.js: hooguit 8 tegelijk per instantie, 429 respecteren).
// - Noodknop: staat app_vlaggen.tmdbUit aan, dan 503 {fout: 'tmdb-uit'} en geen enkel verzoek naar TMDB.
import { controleer, sleutelVan, geldigheid, bewaarbaar, isFilm, MAX_VERZOEKEN } from './regels.js';
import { compactFilm } from './compact.js';
import { maakRem } from './rem.js';

export const TMDB_API = 'https://api.themoviedb.org/3';

// De iOS-app, de dev-server (ook op de iPhone via <naam>.local) en de testversie op GitHub Pages.
const HERKOMST = [/^capacitor:\/\/localhost$/, /^https?:\/\/localhost(:[0-9]+)?$/, /^http:\/\/[a-z0-9-]+\.local(:[0-9]+)?$/i, /^https:\/\/superlaulau001\.github\.io$/];
export function cors(origin) {
  const h = { 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', Vary: 'Origin' };
  if (origin && HERKOMST.some(r => r.test(origin))) h['Access-Control-Allow-Origin'] = origin;
  return h;
}

/**
 * token: TMDB API Read Access Token (secret TMDB_TOKEN). db: {lees(sleutels, nu) → Map(sleutel → {data, at}),
 * schrijf(rijen), tel({verzoeken, uitCache, naarTmdb}), tmdbUit() → boolean}. wie(jwt) → user-id of null.
 * naAfloop(promise): werk na het antwoord (cache schrijven, tellen), in Deno via EdgeRuntime.waitUntil.
 */
export function maakTmdbFunctie({ token, db, wie, haal = fetch, nu = () => Date.now(), naAfloop = () => {}, rem = maakRem({ max: 8 }), log = console }) {
  let noodknop = { tot: 0, uit: false };
  async function tmdbUit() {   // hooguit eens per minuut per instantie navragen
    if (nu() < noodknop.tot) return noodknop.uit;
    let uit = noodknop.uit;
    try { uit = await db.tmdbUit() } catch (e) { log.error('app_vlaggen lezen mislukt:', e && e.message) }
    noodknop = { tot: nu() + 60e3, uit };
    return uit;
  }

  async function vraagTmdb(v) {
    let r;
    try { r = await rem(() => haal(TMDB_API + sleutelVan(v), { headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' } })) }
    catch (e) { return { status: 502, fout: 'netwerk' } }
    if (r.status === 401) { log.error('TMDB weigert de token (401): controleer het secret TMDB_TOKEN'); return { status: 502, fout: 'sleutel' } }
    if (r.status === 404) return { status: 404, fout: 'niet-gevonden' };
    if (r.status === 429) return { status: 429, fout: 'druk' };
    if (!r.ok) return { status: 502, fout: 'tmdb-' + r.status };
    let data;
    try { data = await r.json() } catch (e) { return { status: 502, fout: 'antwoord' } }
    return { status: 200, data: isFilm(v.pad) ? compactFilm(data) : data };
  }

  return async function verwerk(req) {
    const h = cors(req.headers.get('Origin'));
    const antwoord = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...h, 'Content-Type': 'application/json' } });
    if (req.method === 'OPTIONS') return new Response('ok', { headers: h });
    if (req.method !== 'POST') return antwoord(405, { fout: 'methode' });
    const m = /^Bearer\s+(\S+)$/i.exec(req.headers.get('Authorization') || '');
    if (!m) return antwoord(401, { fout: 'niet-ingelogd' });
    let id;
    try { id = await wie(m[1]) } catch (e) { return antwoord(503, { fout: 'auth' }) }
    if (!id) return antwoord(401, { fout: 'niet-ingelogd' });
    if (await tmdbUit()) return antwoord(503, { fout: 'tmdb-uit' });

    let body;
    try { body = await req.json() } catch (e) { return antwoord(400, { fout: 'verzoek' }) }
    const lijst = body && body.verzoeken;
    if (!Array.isArray(lijst) || !lijst.length || lijst.length > MAX_VERZOEKEN) return antwoord(400, { fout: 'verzoek' });
    const goed = lijst.map(controleer);
    const sleutels = goed.map(v => (v ? sleutelVan(v) : null));
    const uniek = [...new Set(sleutels.filter(Boolean))];

    let gevonden = new Map();
    if (uniek.length) try { gevonden = await db.lees(uniek, nu()) } catch (e) { log.error('tmdb_cache lezen mislukt:', e && e.message) }
    const vers = new Map(), nieuw = [];
    await Promise.all(uniek.filter(k => !gevonden.has(k)).map(async k => {
      const v = goed[sleutels.indexOf(k)];
      const a = { ...(await vraagTmdb(v)), at: nu() };
      vers.set(k, a);
      if (bewaarbaar(a.status, a.status === 200 ? JSON.stringify(a.data) : '')) nieuw.push({ sleutel: k, data: a.data, at: a.at, geldig_tot: a.at + geldigheid(v) });
    }));

    let uitCache = 0;
    const antwoorden = sleutels.map(k => {
      if (!k) return { status: 400, fout: 'niet-toegestaan' };
      const c = gevonden.get(k);
      if (c) { uitCache++; return { status: 200, data: c.data, at: c.at } }
      const a = vers.get(k);
      return a.status === 200 ? { status: 200, data: a.data, at: a.at } : { status: a.status, fout: a.fout };
    });
    const klus = (p, wat) => Promise.resolve().then(p).catch(e => log.error(wat + ' mislukt:', e && e.message));
    naAfloop(Promise.all([
      nieuw.length ? klus(() => db.schrijf(nieuw), 'tmdb_cache schrijven') : null,
      klus(() => db.tel({ verzoeken: lijst.length, uitCache, naarTmdb: vers.size }), 'tellen')
    ]));
    return antwoord(200, { antwoorden });
  };
}
