// De belastingstest (docs/plan-drukte.md, stap 10): veel mensen openen tegelijk de app, kijken bij Vrienden en in Groepen, en openen een gesprek. Het
// synchroniseren is de echte code van de app (core/store/sync.js); de andere vragen zijn dezelfde als die van core/gedeeld. Er is geen scherm bij.
//
// 1. Op deze Mac, tegen de echte migraties (echtebase.mjs): klopt het script, en hoeveel werk is één keer openen voor de database? Een halve minuut.
//      node tools/rooktest/drukte.mjs <map met pglite, zie tools/db-lokaal.mjs>
// 2. Tegen het testproject, over het echte internet. Pas na de overstap naar Pro, met het testproject even groot als het echte (docs/naar-pro.md), en alleen met
//    akkoord van Laurens: het telt mee voor het dataverkeer. Hij leest alleen. Met --stuur stuurt één op de vijf ook een bericht, dat meteen weer weggaat.
//      KB_A_EMAIL=… KB_A_WW=… KB_B_EMAIL=… KB_B_WW=… node tools/rooktest/drukte.mjs --test [--stappen=60,300,1000] [--duur=20] [--stuur]
//    stappen: zoveel mensen openen de app per minuut, steeds drukker. duur: tellen per stap. Gaat er te veel mis of wordt het te traag, dan stopt hij vanzelf.
//    Hooguit tien accounts (A t/m J): inloggen mag 30 keer per vijf minuten. Elk account doet zich voor als veel telefoons.
import { createClient } from '@supabase/supabase-js';
import { PROJECTEN } from '../../src/core/auth/project.js';
import { limietVoor } from '../../src/core/auth/supabase.js';
import { maakServer } from '../../src/core/store/server.js';
import { syncEenKeer } from '../../src/core/store/sync.js';
import { nepToestel } from '../../test/hulp/nepserver.js';

const args = process.argv.slice(2), waarde = naam => (args.find(a => a.startsWith(`--${naam}=`)) || '').split('=')[1];
const opTest = args.includes('--test'), stuurt = args.includes('--stuur'), map = args.find(a => !a.startsWith('--'));
if (!opTest && !map) { console.log('Gebruik: node tools/rooktest/drukte.mjs <map met pglite>, of met --test (zie bovenin het bestand)'); process.exit(1) }
const STAPPEN = (waarde('stappen') || '60,300,1000').split(',').map(Number).filter(n => n > 0 && n <= 5000), DUUR = Math.min(60, +(waarde('duur') || 20));
/** Boven een van deze twee heeft doorgaan geen zin: dan weten we genoeg, en het testproject hoeft er niet van om te vallen. */
const TE_VEEL_MIS = 0.02, TE_TRAAG = 5000;
const slaap = ms => new Promise(ok => { setTimeout(ok, ms) }), mis = [], klopt = (wat, goed, uitleg = '') => { console.log(`${goed ? 'ok ' : 'MIS'} ${wat}${uitleg ? `: ${uitleg}` : ''}`); if (!goed) mis.push(wat) };
const bij = (r, d) => { const s = [...r].sort((a, b) => a - b); return Math.round(s[Math.min(s.length - 1, Math.floor(d * s.length))] ?? 0) }, maten = r => `helft ${bij(r, 0.5)}, 95% ${bij(r, 0.95)}, hooguit ${bij(r, 1)} ms`;

// ---------- meten ----------
let tijden = {}, fouten = {}, verzoeken = 0;
const naamVan = url => new URL(url).pathname.split('/').pop(), telFout = w => { fouten[w] = (fouten[w] || 0) + 1 };
/** fetch voor supabase-js, die opschrijft hoe lang elk verzoek duurt en wat er misgaat. */
const meet = haal => async (invoer, opties = {}) => {
  const url = String(invoer?.url || invoer), naam = naamVan(url), van = performance.now(); verzoeken++;
  try { const r = await haal(url, { ...opties, signal: AbortSignal.timeout(limietVoor(url, opties.method)) }); (tijden[naam] ??= []).push(performance.now() - van); if (r.status >= 400) telFout(`${naam} ${r.status}`); return r }
  catch (e) { telFout(`${naam} ${e.name}`); throw e }
};
const of = ({ data, error }) => { if (error) throw error; return data };

// ---------- een bezoeker ----------
/** Eén account. toestel: zijn films staan er al, zoals bij iemand die de app elke dag opent. */
async function maakAccount(client) {
  const t = nepToestel(), ctx = { lokaal: t.lokaal, server: maakServer(client), cursors: t.cursors };
  await syncEenKeer(ctx); for (const [k, c] of t.cursorMap) if (c?.at && c.id) t.cursorMap.set(k, { ...c, rustig: true });
  return { client, st: t.st, cursors: t.cursorMap };
}
/** Weer een telefoon van dit account: de app open, Vrienden en Groepen bekijken, een gesprek openen. → hoe lang het duurde, in ms */
async function bezoek(a) {
  const van = performance.now(), c = a.client, t = nepToestel(Object.fromEntries(Object.entries(a.st).map(([s, m]) => [s, [...m.values()]])));
  for (const [k, v] of a.cursors) t.cursors.set(k, v);
  const [, , , gesprekken] = await Promise.all([
    syncEenKeer({ lokaal: t.lokaal, server: maakServer(c), cursors: t.cursors }),
    c.from('profielen').select('gebruikersnaam,weergavenaam').maybeSingle().then(of), c.rpc('vrienden').then(of), c.rpc('gesprekken').then(of),
    c.rpc('activiteit', { voor_moment: null, voor_id: null, aantal: 30 }).then(of)]);
  const groepen = gesprekken.filter(g => g.soort === 'groep').map(g => g.id); if (groepen.length) of(await c.rpc('groepen_laatste', { wil: groepen }));
  const g = gesprekken[Math.floor(Math.random() * gesprekken.length)];
  if (g) of(await c.rpc('berichten', { gesprek: g.id, voor_volgnr: null, na_volgnr: null, aantal: 50 }));
  if (g?.kan_sturen && stuurt && Math.random() < 0.2) { const id = crypto.randomUUID(); of(await c.rpc('stuur', { id, gesprek: g.id, tekst: 'Belastingstest', film_id: null })); of(await c.rpc('verwijder_bericht', { id })) }
  return performance.now() - van;
}
/** Zoveel mensen per minuut openen de app, op willekeurige momenten. → true als het goed ging */
async function stap(accounts, perMinuut, duur) {
  tijden = {}; fouten = {}; verzoeken = 0; const n = Math.max(1, Math.round(perMinuut * duur / 60)), klaar = [], stuk = [];
  await Promise.all(Array.from({ length: n }, async (_, i) => { await slaap(Math.random() * duur * 1000); try { klaar.push(await bezoek(accounts[i % accounts.length])) } catch (e) { stuk.push(e.message) } }));
  const goed = stuk.length <= TE_VEEL_MIS * n && bij(klaar, 0.95) <= TE_TRAAG;
  klopt(`${perMinuut} mensen per minuut`, goed, `${klaar.length} van ${n} goed, ${verzoeken} verzoeken, alles in beeld na ${maten(klaar)}`);
  for (const [w, k] of Object.entries(fouten)) console.log(`      ${w}: ${k}×`);
  for (const [naam, r] of Object.entries(tijden).sort((x, y) => bij(y[1], 0.5) - bij(x[1], 0.5))) console.log(`    ${naam.padEnd(18)} ${String(r.length).padStart(5)}×  ${maten(r)}`);
  return goed;
}

// ---------- 1. op deze Mac ----------
async function opDezeMac() {
  const MENSEN = 60, FILMS = 300, { maakBase } = await import('./echtebase.mjs'), base = await maakBase(map), id = i => '00000000-0000-4000-8000-' + String(i).padStart(12, '0');
  await base.db.exec(`create function pg_temp.u(i bigint) returns uuid language sql immutable as $$ select ('00000000-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid $$; set session_replication_role = replica;
    insert into auth.users (id, email, email_confirmed_at, created_at) select pg_temp.u(i), 'nep' || i || '@test.invalid', now(), now() from generate_series(1, ${MENSEN}) i;
    insert into public.profielen (user_id, gebruikersnaam, weergavenaam, code) select pg_temp.u(i), 'nep_' || i, 'Nep ' || i, translate(lpad(to_hex(i), 8, '0'), '01', 'yz') from generate_series(1, ${MENSEN}) i;
    insert into public.films (id, user_id, key, film_id, rating, upd, created_at, updated_at) select gen_random_uuid(), pg_temp.u(i), 'm' || f, f, 60, 1, now() - f * interval '1 hour', now() - f * interval '1 hour' from generate_series(1, ${MENSEN}) i, generate_series(1, ${FILMS}) f;
    insert into public.kijkbeurten (id, user_id, film_key, d, r, at, created_at, updated_at) select gen_random_uuid(), pg_temp.u(i), 'm' || f, current_date - f, 60, 1, now() - f * interval '1 hour', now() - f * interval '1 hour' from generate_series(1, ${MENSEN}) i, generate_series(1, ${FILMS}) f;
    insert into public.vriendschappen (a, b, aangevraagd_door, status, geaccepteerd_at) select pg_temp.u(i), pg_temp.u(j), pg_temp.u(i), 'vrienden', now() from generate_series(1, ${MENSEN}) i, generate_series(1, ${MENSEN}) j where i < j and j - i <= 20;
    insert into intern.gesprekken (id, soort, naam) select pg_temp.u(1000 + g), 'groep', 'Groep ' || g from generate_series(1, 6) g;
    insert into intern.gesprek_leden (gesprek_id, user_id, rol) select pg_temp.u(1000 + g), pg_temp.u(i), case when i = 1 then 'beheerder' else 'lid' end from generate_series(1, 6) g, generate_series(1, ${MENSEN}) i;
    insert into intern.berichten (id, gesprek_id, afzender, volgnr, tekst, created_at) overriding system value select gen_random_uuid(), pg_temp.u(1000 + g), pg_temp.u(1 + b % ${MENSEN}), (b * 6 + g), 'Een gewoon bericht van een nepgebruiker', now() - (400 - b) * interval '1 minute' from generate_series(1, 6) g, generate_series(1, 300) b;
    set session_replication_role = origin; analyze`);
  const koppen = h => Object.fromEntries(new Headers(h));
  const nep = wie => createClient('https://nep.supabase.co', 'nep', { auth: { persistSession: false, autoRefreshToken: false }, db: { retry: false }, global: { fetch: meet(async (url, o) => {
    const k = koppen(o.headers), [status, data] = await base.antwoord(wie, { url, method: o.method || 'GET', headers: { ...k, Accept: k.accept }, postData: o.body }); return new Response(data === null && status === 204 ? null : JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
  }) } });
  const accounts = []; for (let i = 1; i <= 10; i++) accounts.push(await maakAccount(nep(id(i))));
  base.log.length = 0; await stap(accounts, 300, 10);
  const vaak = Math.round(300 * 10 / 60), werk = base.log.reduce((som, l) => som + l.ms, 0) / vaak;
  klopt('de films stonden er al: niemand haalt ze opnieuw op', !base.log.some(l => l.pad === 'films' || l.pad === 'kijkbeurten'));
  klopt('geen fouten in de database', !base.fouten.length, [...new Set(base.fouten)].join(' | '));
  console.log(`    één keer openen: ${(verzoeken / vaak).toFixed(1)} verzoeken, ongeveer ${werk.toFixed(0)} ms werk (met wachten op elkaar erbij; hier is één verbinding, dus op de server is het anders)`);
  await base.sluit();
}

// ---------- 2. tegen het testproject ----------
async function opHetTestproject() {
  const { url, key, ref } = PROJECTEN.test; if (ref !== 'ozdkidllkamoddzpiedu') throw new Error('Weigert: alleen op het testproject.');
  const env = process.env, letters = [...'ABCDEFGHIJ'].filter(l => env[`KB_${l}_EMAIL`] && env[`KB_${l}_WW`]); if (!letters.length) throw new Error('Geef KB_A_EMAIL en KB_A_WW mee.');
  const accounts = [];
  for (const l of letters) {
    const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: meet(fetch) }, db: { retry: false } });
    const { error } = await client.auth.signInWithPassword({ email: env[`KB_${l}_EMAIL`], password: env[`KB_${l}_WW`] }); if (error) throw new Error(`Inloggen met account ${l} lukt niet: ${error.message}`);
    accounts.push(await maakAccount(client));
  }
  console.log(`${accounts.length} accounts. Elke stap duurt ${DUUR} tellen.\n`);
  for (const n of STAPPEN) { if (!await stap(accounts, n, DUUR)) { console.log('    Hier houdt het op: drukker proberen heeft geen zin.'); break } await slaap(3000) }
}

setTimeout(() => { console.log('\nDuurt te lang, gestopt.'); process.exit(1) }, opTest ? 10 * 60e3 : 100e3).unref();
try { await (opTest ? opHetTestproject() : opDezeMac()) } catch (e) { console.log('MIS ' + (e.stack || e.message || JSON.stringify(e))); mis.push('fout') }
console.log(mis.length ? `\n${mis.length} mis` : '\nAlles goed'); process.exit(mis.length ? 1 : 0);
