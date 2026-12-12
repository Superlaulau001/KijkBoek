// npm run rls:test: RLS controleren met twee ECHTE testaccounts op het testproject, via dezelfde weg als de app
// (supabase-js, publishable key, REST/RPC). Aanvulling op de pgTAP-tests (npm run db:test), die via SQL gaan.
//
// Gebruik (wachtwoorden alleen in de opdracht, nooit in een bestand; gebruik testwachtwoorden):
//   KB_A_EMAIL=… KB_A_WW=… KB_B_EMAIL=… KB_B_WW=… npm run rls:test
//   npm run rls:test -- --anoniem      alleen de controles zonder inloggen (verandert niets)
//
// Wat het doet: A zet een testfilm, -kijkbeurt en -lijst op de server; B probeert die te lezen, te wijzigen, te wissen
// en over te schrijven (moet allemaal mislukken of niets raken); niet ingelogd ziet niemand iets. Daarna ruimt het
// script alles op wat het zelf maakte. Draait nooit op het echte project.
// Profielen (fase 2, S1): A en B krijgen een profiel (rls_test_a / rls_test_b) als ze dat nog niet hebben. Dat blijft
// staan (een profiel gaat alleen met het account weg); B mag van A alleen gebruikersnaam en weergavenaam vinden.
import { createClient } from '@supabase/supabase-js';
import { PROJECTEN } from '../src/core/auth/project.js';

// altijd het testproject, ook als de app (SUPABASE) al naar het echte project wijst
const SUPABASE = PROJECTEN.test;
if (SUPABASE.ref !== 'ozdkidllkamoddzpiedu') { console.error('Weigert: alleen op het testproject.'); process.exit(1) }

const anoniem = process.argv.includes('--anoniem');
const env = process.env;
if (!anoniem && !(env.KB_A_EMAIL && env.KB_A_WW && env.KB_B_EMAIL && env.KB_B_WW)) {
  console.error('Geef KB_A_EMAIL, KB_A_WW, KB_B_EMAIL en KB_B_WW mee (of --anoniem).'); process.exit(1)
}

const nieuweClient = () => createClient(SUPABASE.url, SUPABASE.key, { auth: { persistSession: false, autoRefreshToken: false } });
let fouten = 0;
const check = (ok, tekst, extra = '') => { console.log(`${ok ? '✓' : '✗'} ${tekst}${!ok && extra ? ' — ' + extra : ''}`); if (!ok) fouten++ };
const geenToegang = r => !!r.error || (Array.isArray(r.data) && r.data.length === 0);
const TABELLEN = ['films', 'kijkbeurten', 'lijsten', 'voorkeuren', 'account_stand', 'profielen', 'woordfilter'];
const uuid = () => crypto.randomUUID();
const bestaatNiet = e => e && (e.code === 'PGRST202' || e.code === '42883');   // functie (nog) niet op de server (migratie 2)

// ---------- niet ingelogd ----------
console.log('— niet ingelogd —');
const anon = nieuweClient();
for (const t of TABELLEN) {
  const r = await anon.from(t).select('*').limit(5);
  check(geenToegang(r), `anoniem ziet niets in ${t}`, JSON.stringify(r.data ?? r.error));
}
{
  const r = await anon.rpc('sync_films', { rijen: [{ id: uuid(), key: 'm999999001', film_id: 999999001, rating: 50 }] });
  check(!!r.error, 'anoniem kan sync_films niet gebruiken', JSON.stringify(r.data));
  const w = await anon.rpc('wis_alles');
  check(!!w.error, 'anoniem kan wis_alles niet gebruiken' + (bestaatNiet(w.error) ? ' (migratie 2 staat nog niet op de server)' : ''));
  const f = await anon.functions.invoke('account-verwijderen', { method: 'POST' });
  const status = f.error && f.error.context && f.error.context.status;
  check(!!f.error, `anoniem kan geen account verwijderen (status ${status ?? '?'}${status === 404 ? ': functie nog niet gedeployd' : ''})`);
  const z = await anon.rpc('zoek_profiel', { tekst: 'rl' });
  check(!!z.error, 'anoniem kan niet zoeken naar profielen');
  const m = await anon.rpc('maak_profiel', { gebruikersnaam: 'anon_test', weergavenaam: 'x' });
  check(!!m.error, 'anoniem kan geen profiel maken');
}
if (anoniem) { console.log(fouten ? `\n${fouten} controle(s) mislukt` : '\nAlles goed (alleen anoniem).'); process.exit(fouten ? 1 : 0) }

// ---------- twee accounts ----------
async function login(email, ww, naam) {
  const c = nieuweClient(), { data, error } = await c.auth.signInWithPassword({ email, password: ww });
  if (error) { console.error(`Inloggen als ${naam} mislukt: ${error.message}`); process.exit(1) }
  return { c, id: data.user.id };
}
const A = await login(env.KB_A_EMAIL, env.KB_A_WW, 'A'), B = await login(env.KB_B_EMAIL, env.KB_B_WW, 'B');
if (A.id === B.id) { console.error('A en B zijn hetzelfde account.'); process.exit(1) }

const KEY = 'm999999' + String(Date.now()).slice(-3);   // TMDB-achtige key die geen echte film is
const filmId = uuid(), logId = uuid(), lijstId = uuid();
const opruimen = [];
try {
  console.log('— A zet testgegevens —');
  const f = await A.c.rpc('sync_films', { rijen: [{ id: filmId, key: KEY, film_id: Number(KEY.slice(1)), rating: 80 }] });
  check(!f.error, 'A: film bewaard', f.error?.message); opruimen.push([A, 'films', filmId]);
  const k = await A.c.rpc('sync_kijkbeurten', { rijen: [{ id: logId, film_key: KEY, d: '2026-12-10', r: 80, rev: 'geheime review van A', at: 1 }] });
  check(!k.error, 'A: kijkbeurt bewaard', k.error?.message); opruimen.push([A, 'kijkbeurten', logId]);
  const l = await A.c.rpc('sync_lijsten', { rijen: [{ id: lijstId, name: 'Lijst van A', items: [] }] });
  check(!l.error, 'A: lijst bewaard', l.error?.message); opruimen.push([A, 'lijsten', lijstId]);

  console.log('— B probeert bij A te komen —');
  for (const [t, id] of [['films', filmId], ['kijkbeurten', logId], ['lijsten', lijstId]]) {
    const lees = await B.c.from(t).select('*').eq('id', id);
    check(geenToegang(lees), `B ziet ${t} van A niet`);
    const alles = await B.c.from(t).select('user_id');
    check(!alles.error && alles.data.every(r => r.user_id === B.id), `B ziet in ${t} alleen eigen rijen`);
    const wijzig = await B.c.from(t).update({ deleted_at: new Date().toISOString() }).eq('id', id).select();
    check(geenToegang(wijzig), `B kan ${t} van A niet wijzigen`);
    const wis = await B.c.from(t).delete().eq('id', id).select();
    check(geenToegang(wis), `B kan ${t} van A niet wissen`);
  }
  const vals = await B.c.from('films').insert({ id: uuid(), user_id: A.id, key: 'm999999999', film_id: 999999999 });
  check(!!vals.error, 'B kan geen film maken met de user_id van A');
  const kOver = await B.c.rpc('sync_kijkbeurten', { rijen: [{ id: logId, film_key: KEY, d: '2026-12-10', r: 10, rev: 'overschreven', at: 2 }] });
  check(!!kOver.error, 'B kan de kijkbeurt van A niet overschrijven via sync (zelfde id)');
  const lOver = await B.c.rpc('sync_lijsten', { rijen: [{ id: lijstId, name: 'Gekaapt', items: [] }] });
  check(!!lOver.error, 'B kan de lijst van A niet overschrijven via sync (zelfde id)');
  const zelfdeKey = await B.c.rpc('sync_films', { rijen: [{ id: uuid(), key: KEY, film_id: Number(KEY.slice(1)), rating: 10 }] });
  check(!zelfdeKey.error && zelfdeKey.data[0]?.user_id === B.id, 'B met dezelfde film-key krijgt een eigen rij, niet die van A');
  if (zelfdeKey.data?.[0]) opruimen.push([B, 'films', zelfdeKey.data[0].id]);
  const stand = await B.c.from('account_stand').select('*').eq('user_id', A.id);
  check(geenToegang(stand), 'B ziet de account_stand van A niet' + (stand.error?.code === '42P01' || stand.error?.code === 'PGRST205' ? ' (migratie 2 staat nog niet op de server)' : ''));

  console.log('— profielen (S1) —');
  const profiel = async (wie, naam) => {
    const r = await wie.c.rpc('maak_profiel', { gebruikersnaam: naam, weergavenaam: 'RLS-test' });
    if (r.error && r.error.message !== 'al-profiel') check(false, `${naam}: profiel maken`, r.error.message);
    return (await wie.c.from('profielen').select('gebruikersnaam')).data?.[0]?.gebruikersnaam;
  };
  const pa = await profiel(A, 'rls_test_a'), pb = await profiel(B, 'rls_test_b');
  check(!!pa && !!pb, `A en B hebben een profiel (${pa}, ${pb})`);
  const pAlles = await B.c.from('profielen').select('user_id, code');
  check(!pAlles.error && pAlles.data.length === 1 && pAlles.data[0].user_id === B.id, 'B ziet rechtstreeks alleen zijn eigen profiel');
  const gevonden = await B.c.rpc('zoek_profiel', { tekst: pa });
  const rij = gevonden.data?.find(r => r.gebruikersnaam === pa);
  check(!!rij && Object.keys(rij).sort().join() === 'gebruikersnaam,weergavenaam', 'B vindt A, maar alleen gebruikersnaam en weergavenaam', JSON.stringify(gevonden.data ?? gevonden.error));
  const pWijzig = await B.c.from('profielen').update({ openbaar: false }).eq('user_id', A.id).select();
  check(geenToegang(pWijzig), 'B kan het profiel van A niet wijzigen');
  const naam = await B.c.from('profielen').update({ gebruikersnaam: pa }).eq('user_id', B.id).select();
  check(!!naam.error, 'B kan zijn gebruikersnaam niet rechtstreeks wijzigen (alleen via de functie)');
  const code = await B.c.from('profielen').update({ code: 'aaaaaaaa' }).eq('user_id', B.id).select();
  check(!!code.error, 'B kan zijn code niet zelf kiezen');
  const filter = await B.c.from('woordfilter').select('*').limit(1);
  check(!!filter.error, 'B kan het woordfilter niet lezen');
  const intern = await B.c.rpc('naam_toegestaan', { tekst: 'x' });
  check(!!intern.error, 'B kan interne functies niet aanroepen');

  console.log('— A controleert dat er niets veranderd is —');
  const fa = await A.c.from('films').select('rating, deleted_at').eq('id', filmId).single();
  check(!fa.error && fa.data.rating === 80 && !fa.data.deleted_at, 'film van A onveranderd');
  const ka = await A.c.from('kijkbeurten').select('r, rev, deleted_at').eq('id', logId).single();
  check(!ka.error && ka.data.r === 80 && ka.data.rev === 'geheime review van A' && !ka.data.deleted_at, 'kijkbeurt van A onveranderd');
  const la = await A.c.from('lijsten').select('name, deleted_at').eq('id', lijstId).single();
  check(!la.error && la.data.name === 'Lijst van A' && !la.data.deleted_at, 'lijst van A onveranderd');
} finally {
  console.log('— opruimen —');
  for (const [wie, t, id] of opruimen.reverse()) {
    const r = await wie.c.from(t).delete().eq('id', id).select();
    check(!r.error && r.data.length === 1, `opgeruimd: ${t} van ${wie === A ? 'A' : 'B'}`);
  }
  await A.c.auth.signOut({ scope: 'local' }); await B.c.auth.signOut({ scope: 'local' });
}
console.log(fouten ? `\n${fouten} controle(s) mislukt` : '\nAlles goed: B kan niet bij de gegevens van A, en niet ingelogd ziet niemand iets.');
process.exit(fouten ? 1 : 0);
