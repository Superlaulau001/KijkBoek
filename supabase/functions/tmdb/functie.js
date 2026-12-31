// Edge Function tmdb: de app vraagt TMDB-gegevens via de server, zodat de TMDB-sleutel nooit in de app staat.
// Los van Deno, zodat hij in Node te testen is (test/tmdb-functie.test.js); index.ts maakt de database-koppeling.
//
// - Alleen POST en alleen ingelogd: de sessie (access token) in de body als {token}, of als Authorization: Bearer.
//   verify_jwt staat uit (config.jsonc): de functie controleert de sessie zelf (wie()). De app stuurt text/plain zonder
//   eigen headers, zodat de browser geen preflight doet (scheelt een rondje per verzoek).
// - Body {token, verzoeken: [{pad, params}, …]}, hooguit 20 (een bundel = één aanroep). Antwoord {antwoorden: [...]} in dezelfde
//   volgorde, per verzoek {status: 200, data, at} of {status, fout}. at = wanneer de server het bij TMDB ophaalde (ms).
// - Eerst het geheugen van deze instantie, dan tmdb_cache (zoekopdrachten alleen die van de import, zie regels.js inDatabase), de rest bij
//   TMDB met de token als Authorization-header (niet in de URL, dus niet in logboeken). Vragen twee aanroepen tegelijk
//   hetzelfde, dan gaat het één keer naar TMDB. Naar TMDB toe dezelfde rem als in de app (rem.js: hooguit 8 tegelijk per
//   instantie, 429 respecteren).
// - Inpakken (gzip) doet Supabase zelf al voor elk antwoord als de app erom vraagt (gemeten op 11 december).
// - Tellen (tmdb_teller) per instantie bij elkaar: hooguit eens per 10 s één databasevraag, niet één per aanroep.
// - Noodknop: staat app_vlaggen.tmdbUit aan, dan 503 {fout: 'tmdb-uit'}, het geheugen leeg en geen verzoek naar TMDB.
import { controleer, sleutelVan, geldigheid, bewaarbaar, isFilm, isVolleFilm, isImportZoek, tenOnrechteLeeg, inDatabase, MAX_VERZOEKEN } from './regels.js';
import { compactFilm, compactZoek, compleet } from './compact.js';
import { maakRem } from './rem.js';
import { maakGebruikersrem, WACHT_S } from './gebruikersrem.js';
import { maakInstantiegeheugen } from './instantiegeheugen.js';

export const TMDB_API = 'https://api.themoviedb.org/3';
/** Zo lang wacht de functie hooguit op één antwoord van TMDB. De app geeft na 25 s op; zonder grens hield één film die blijft hangen de andere
 *  19 van de bundel tegen, en ook een plek in de rem. */
export const TMDB_WACHT = { ms: 8000 };
const slaap = ms => new Promise(r => setTimeout(r, ms));

// De iOS-app, de dev-server (ook op de iPhone via <naam>.local), de website en de testversie van de website.
const HERKOMST = [/^capacitor:\/\/localhost$/, /^https?:\/\/localhost(:[0-9]+)?$/, /^http:\/\/[a-z0-9-]+\.local(:[0-9]+)?$/i, /^https:\/\/(test\.)?fillem\.nl$/];
export function cors(origin) {
  const h = { 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Expose-Headers': 'Retry-After', Vary: 'Origin' };
  if (origin && HERKOMST.some(r => r.test(origin))) h['Access-Control-Allow-Origin'] = origin;
  return h;
}

/**
 * token: TMDB API Read Access Token (secret TMDB_TOKEN). db: {lees(sleutels, nu) → Map(sleutel → {data, at, tot}),
 * schrijf(rijen), tel({aanroepen, verzoeken, uitCache, naarTmdb}), tmdbUit() → boolean}. wie(jwt) → user-id of null.
 * naAfloop(promise): werk na het antwoord (cache schrijven, tellen), in Deno via EdgeRuntime.waitUntil.
 * Geeft verwerk(req) → Response, met verwerk.telNu(): de tellingen nu wegschrijven (als de instantie stopt).
 */
export function maakTmdbFunctie({ token, db, wie, haal = fetch, nu = () => Date.now(), naAfloop = () => {}, rem = maakRem({ max: 8 }), mag = maakGebruikersrem({ nu }),
  geheugen = maakInstantiegeheugen({ nu }), wacht = slaap, telNa = 10e3, log = console }) {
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
    try { r = await rem(() => haal(TMDB_API + sleutelVan(v), { headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' }, signal: AbortSignal.timeout(TMDB_WACHT.ms) })) }
    catch (e) { return { status: 502, fout: 'netwerk' } }
    if (r.status === 401) { log.error('TMDB weigert de token (401): controleer het secret TMDB_TOKEN'); return { status: 502, fout: 'sleutel' } }
    if (r.status === 404) return { status: 404, fout: 'niet-gevonden' };
    if (r.status === 429) return { status: 429, fout: 'druk' };
    if (!r.ok) return { status: 502, fout: 'tmdb-' + r.status };
    let data;
    try { data = await r.json() } catch (e) { return { status: 502, fout: 'antwoord' } }
    if (tenOnrechteLeeg(v.pad, data)) return { status: 502, fout: 'leeg' };
    if (isFilm(v.pad)) data = compactFilm(data, { kort: !v.params.append_to_response });
    else if (isImportZoek(v)) data = compactZoek(data);
    return { status: 200, data, tekst: JSON.stringify(data) };
  }

  // Twee aanroepen tegelijk die hetzelfde nodig hebben: één keer naar TMDB, de tweede wacht op de eerste.
  const onderweg = new Map();
  function vers(k, v) {
    let p = onderweg.get(k);
    if (p) return { p, eigen: false };
    p = vraagTmdb(v).then(a => ({ ...a, at: nu() }));
    onderweg.set(k, p);
    p.then(() => onderweg.delete(k), () => onderweg.delete(k));
    return { p, eigen: true };
  }

  // Tellingen per instantie bij elkaar; na telNa ms (of als de instantie stopt) één databasevraag.
  let tel = null;
  function spoel(t) {
    if (t.weg) return;
    t.weg = true; if (tel === t) tel = null;
    const { aanroepen, verzoeken, uitCache, naarTmdb } = t;
    return Promise.resolve().then(() => db.tel({ aanroepen, verzoeken, uitCache, naarTmdb })).catch(e => log.error('tellen mislukt:', e && e.message));
  }
  function telOp({ verzoeken, uitCache, naarTmdb }) {
    if (!tel) { const t = tel = { aanroepen: 0, verzoeken: 0, uitCache: 0, naarTmdb: 0, weg: false }; t.klaar = wacht(telNa).then(() => spoel(t)) }
    tel.aanroepen++; tel.verzoeken += verzoeken; tel.uitCache += uitCache; tel.naarTmdb += naarTmdb;
    return tel.klaar;
  }

  async function verwerk(req) {
    const h = cors(req.headers.get('Origin')), t0 = Date.now(), tijd = {};
    const koppen = () => ({ ...h, 'Content-Type': 'application/json',
      'Server-Timing': Object.entries(tijd).map(([k, v]) => `${k};dur=${v}`).concat(`totaal;dur=${Date.now() - t0}`).join(', ') });
    const antwoord = (status, body) => new Response(JSON.stringify(body), { status, headers: koppen() });
    if (req.method === 'OPTIONS') return new Response('ok', { headers: { ...h, 'Access-Control-Max-Age': '86400' } });
    if (req.method !== 'POST') return antwoord(405, { fout: 'methode' });

    // De app stuurt een 'eenvoudig' verzoek (text/plain, sessie in de body): dan doet de browser geen extra
    // toestemmingsrondje (preflight) vooraf. Een Authorization-header mag ook (tools/tmdb-test.mjs).
    let body = null;
    try { body = JSON.parse(await req.text()) } catch (e) { body = null }
    const m = /^Bearer\s+(\S+)$/i.exec(req.headers.get('Authorization') || '');
    const jwt = m ? m[1] : body && typeof body.token === 'string' ? body.token : '';
    if (!jwt) return antwoord(401, { fout: 'niet-ingelogd' });
    const lijst = body && body.verzoeken;
    const geldig = Array.isArray(lijst) && lijst.length > 0 && lijst.length <= MAX_VERZOEKEN;
    const goed = geldig ? lijst.map(controleer) : [];
    const sleutels = goed.map(v => (v ? sleutelVan(v) : null));
    const uniek = [...new Set(sleutels.filter(Boolean))];

    // eerst de sessie (lokaal gecontroleerd, 0-2 ms), dan noodknop en cache tegelijk: zonder geldige sessie kost een
    // verzoek de database niets, en de twee databasevragen gaan niet na elkaar
    const meet = (naam, p) => { const t = Date.now(); return p.finally(() => { tijd[naam] = Date.now() - t }) };
    let id;
    try { id = await meet('sessie', Promise.resolve().then(() => wie(jwt))) } catch (e) { return antwoord(503, { fout: 'auth' }) }
    if (!id) return antwoord(401, { fout: 'niet-ingelogd' });
    if (!mag(id)) {   // tellen, want Supabase telt hem ook: zo ziet de wachter (functie gezond) het als het er veel zijn
      naAfloop(telOp({ verzoeken: 0, uitCache: 0, naarTmdb: 0 }));
      return new Response('{"fout":"druk"}', { status: 429, headers: { ...koppen(), 'Retry-After': String(WACHT_S) } });
    }
    if (!geldig) return antwoord(400, { fout: 'verzoek' });

    const klaar = new Map();   // sleutel → {status, tekst, at} of {status, fout}
    for (const k of uniek) { const x = geheugen.haal(k); if (x) klaar.set(k, { status: 200, tekst: x.tekst, at: x.at }) }
    const uitDb = uniek.filter(k => !klaar.has(k) && inDatabase(k));
    const [uit, cacheUit] = await Promise.allSettled([
      tmdbUit(),
      uitDb.length ? meet('cache', Promise.resolve().then(() => db.lees(uitDb, nu()))) : Promise.resolve(new Map())
    ]);
    if (uit.status === 'fulfilled' && uit.value) { geheugen.wis(); return antwoord(503, { fout: 'tmdb-uit' }) }
    if (cacheUit.status === 'fulfilled') {
      for (const [k, r] of cacheUit.value) {
        if (tenOnrechteLeeg(k, r.data) || (isVolleFilm(k) && !compleet(r.data))) continue;   // bewaard toen er nog iets aan ontbrak: opnieuw ophalen
        const tekst = JSON.stringify(r.data);
        klaar.set(k, { status: 200, tekst, at: r.at });
        geheugen.zet(k, tekst, r.at, r.tot);
      }
    } else log.error('tmdb_cache lezen mislukt:', cacheUit.reason && cacheUit.reason.message);

    const missen = uniek.filter(k => !klaar.has(k)), eigen = new Set(), nieuw = [], tTmdb = Date.now();
    await Promise.all(missen.map(async k => {
      const v = goed[sleutels.indexOf(k)], { p, eigen: zelf } = vers(k, v), a = await p;
      klaar.set(k, a);
      if (!zelf) return;
      eigen.add(k);
      if (!bewaarbaar(a.status, a.tekst)) return;
      const tot = a.at + geldigheid(v);
      geheugen.zet(k, a.tekst, a.at, tot);
      if (inDatabase(k)) nieuw.push({ sleutel: k, data: a.data, at: a.at, geldig_tot: tot });
    }));
    if (missen.length) tijd.tmdb = Date.now() - tTmdb;

    // het antwoord in elkaar zetten uit de bewaarde JSON-tekst (niet alles opnieuw omzetten)
    let uitCache = 0;
    const delen = sleutels.map(k => {
      if (!k) return '{"status":400,"fout":"niet-toegestaan"}';
      const a = klaar.get(k);
      if (a.status !== 200) return JSON.stringify({ status: a.status, fout: a.fout });
      if (!eigen.has(k)) uitCache++;
      return '{"status":200,"data":' + a.tekst + ',"at":' + JSON.stringify(a.at) + '}';
    });
    const klus = (p, wat) => Promise.resolve().then(p).catch(e => log.error(wat + ' mislukt:', e && e.message));
    naAfloop(Promise.all([
      nieuw.length ? klus(() => db.schrijf(nieuw), 'tmdb_cache schrijven') : null,
      telOp({ verzoeken: lijst.length, uitCache, naarTmdb: eigen.size })
    ]));
    return new Response('{"antwoorden":[' + delen.join(',') + ']}', { status: 200, headers: koppen() });
  }
  verwerk.telNu = () => (tel ? spoel(tel) : undefined);
  return verwerk;
}
