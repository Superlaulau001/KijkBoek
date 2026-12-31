// npm run rls:test: RLS controleren met twee ECHTE testaccounts op het testproject, via dezelfde weg als de app
// (supabase-js, publishable key, REST/RPC). Aanvulling op de pgTAP-tests (npm run db:test), die via SQL gaan.
//
// Gebruik (wachtwoorden alleen in de opdracht, nooit in een bestand; gebruik testwachtwoorden):
//   KB_A_EMAIL=… KB_A_WW=… KB_B_EMAIL=… KB_B_WW=… npm run rls:test
//   met KB_C_EMAIL=… KB_C_WW=… erbij kijkt hij ook of B een vriendschap van twee anderen (A en C) kan zien
//   npm run rls:test -- --anoniem      alleen de controles zonder inloggen (verandert niets)
//
// Wat het doet: A zet een testfilm, -kijkbeurt en -lijst op de server; B probeert die te lezen, te wijzigen, te wissen
// en over te schrijven (moet allemaal mislukken of niets raken); niet ingelogd ziet niemand iets. Daarna ruimt het
// script alles op wat het zelf maakte. Draait nooit op het echte project.
// Een tabel waar niets in staat om te vinden, bewijst niets. Daarom heeft A er in elke tabel iets staan: had A al voorkeuren,
// dan die, en in account_stand zo nodig een lege rij ('nog nooit alles gewist'), die mag blijven staan.
// Profielen (fase 2, S1): A en B krijgen een profiel (rls_test_a / rls_test_b) als ze dat nog niet hebben. Dat blijft
// staan (een profiel gaat alleen met het account weg); B mag van A alleen gebruikersnaam en weergavenaam vinden.
// Vriendschappen en blokkades (S2): B vraagt A, A accepteert, B blokkeert A en deblokkeert weer; aan het eind zijn A en B
// geen vrienden en is er niets geblokkeerd. A mag niet merken dat B hem blokkeert.
// Profiel van een ander (S3): B ziet de testfilm van A (A wordt openbaar gezet), met cijfer en datum, maar nooit de
// reviewtekst of extra; tijdens de blokkade ziet A het profiel van B niet.
// Reviews (S4): A zet een tweede kijkbeurt met een openbare review; B ziet die onder de film en in films_van, de
// privé review nooit.
// Activiteit (S5): zolang A en B vrienden zijn, ziet B de kijkbeurten van A (de reviewtekst alleen als die openbaar is);
// tijdens de blokkade niets.
// Chat (S7): B opent een gesprek met A en stuurt een bericht; A krijgt live een seintje (zonder tekst) op zijn eigen privé
// kanaal, B kan op dat kanaal niet meeluisteren; tijdens de blokkade kan B niets sturen, maar wel nog lezen. Het gesprek
// blijft staan (één per paar, account weg = gesprek weg); het testbericht wordt aan het eind verwijderd (leeggemaakt).
// Ontdek (migratie 25 en 26): B leest alleen via ontdek(), niet uit de tabellen, en kan geen plaatje in de bak zetten.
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
// alleen een antwoord van de server zelf telt als weigering: geen internet of een project op pauze is geen bewijs
const geweigerd = e => !!(e && (e.code || e.statusCode || e.status || e.context?.status));
const geenToegang = r => geweigerd(r.error) || (!r.error && Array.isArray(r.data) && r.data.length === 0);
// Ontdek (migratie 25): een gewone gebruiker leest alleen via ontdek(), nooit de tabellen zelf
const ONTDEK = ['makers', 'maker_vragen', 'makers_items', 'filmhuizen', 'vertoningen', 'maker_weken'];
const TABELLEN = ['films', 'kijkbeurten', 'lijsten', 'voorkeuren', 'account_stand', 'profielen', 'woordfilter',
  'vriendschappen', 'blokkades', 'verzoek_teller', ...ONTDEK];
const OPENBAAR = ['app_vlaggen', 'tmdb_verborgen'];   // mag iedereen lezen, en niemand schrijven
const uuid = () => crypto.randomUUID();
const bestaatNiet = e => e && (e.code === 'PGRST202' || e.code === '42883');   // functie (nog) niet op de server (migratie 2)

/** De bak met plaatjes van Ontdek (migratie 26) en die met de bioscoopkaartjes van de filmquiz (migratie 40): alleen een beheerder mag erin schrijven of
 *  opvragen wat erin staat. */
async function beelden(c, wie) {
  for (const [naam, map] of [['ontdek', 'makers'], ['kaartjes', uuid()]]) {
    const bak = c.storage.from(naam), pad = `${map}/rls-test-${uuid()}.webp`;
    const op = await bak.upload(pad, new Blob(['x'], { type: 'image/webp' }), { contentType: 'image/webp' });
    check(geweigerd(op.error), `${wie} kan geen plaatje in de bak ${naam} zetten`); if (!op.error) await bak.remove([pad]);
    const l = await bak.list(naam === 'ontdek' ? map : ''); check(geenToegang(l), `${wie} kan niet opvragen wat er in de bak ${naam} staat`, JSON.stringify(l.data));
  }
}

/** Wat iedereen mag lezen (de vlaggen, en welke reviews van TMDB verborgen zijn), kan niemand veranderen. */
async function openbaar(c, wie) {
  for (const t of OPENBAAR) {
    const kolom = t === 'app_vlaggen' ? 'naam' : 'review', proef = 'rls-test-' + uuid(), lees = await c.from(t).select(kolom).limit(1);
    check(!lees.error, `${wie} kan ${t} lezen` + (lees.error?.code === 'PGRST205' ? ' (migratie 56 staat nog niet op de server)' : ''), lees.error?.message);
    const zet = await c.from(t).insert({ [kolom]: proef }); check(geweigerd(zet.error), `${wie} kan niets in ${t} zetten`); if (!zet.error) await c.from(t).delete().eq(kolom, proef);
  }
}

// ---------- niet ingelogd ----------
console.log('— niet ingelogd —');
const anon = nieuweClient();
{   // app_vlaggen mag iedereen lezen: lukt dat niet, dan zegt de rest hieronder niets
  const v = await anon.from('app_vlaggen').select('naam').limit(1);
  if (v.error) { console.error(`Het testproject antwoordt niet (${v.error.message}). Er is niets gecontroleerd. Staat het project op pauze?`); process.exit(1) }
}
for (const t of TABELLEN) {
  const r = await anon.from(t).select('*').limit(5);
  check(geenToegang(r), `anoniem ziet niets in ${t}`, JSON.stringify(r.data ?? r.error));
}
{
  const r = await anon.rpc('sync_films', { rijen: [{ id: uuid(), key: 'm999999001', film_id: 999999001, rating: 50 }] });
  check(geweigerd(r.error), 'anoniem kan sync_films niet gebruiken', JSON.stringify(r.data));
  const w = await anon.rpc('wis_alles');
  check(geweigerd(w.error), 'anoniem kan wis_alles niet gebruiken' + (bestaatNiet(w.error) ? ' (migratie 2 staat nog niet op de server)' : ''));
  const f = await anon.functions.invoke('account-verwijderen', { method: 'POST' });
  const status = f.error && f.error.context && f.error.context.status;
  check(geweigerd(f.error), `anoniem kan geen account verwijderen (status ${status ?? '?'}${status === 404 ? ': functie nog niet gedeployd' : ''})`);
  const z = await anon.rpc('zoek_profiel', { tekst: 'rl' });
  check(geweigerd(z.error), 'anoniem kan niet zoeken naar profielen');
  const m = await anon.rpc('maak_profiel', { gebruikersnaam: 'anon_test', weergavenaam: 'x' });
  check(geweigerd(m.error), 'anoniem kan geen profiel maken');
  for (const [fn, args] of [['vraag_vriend', { naam: 'rls_test_a' }], ['vrienden', {}], ['accepteer_vriend', { naam: 'rls_test_a' }],
    ['verwijder_vriend', { naam: 'rls_test_a' }], ['blokkeer', { naam: 'rls_test_a' }], ['deblokkeer', { naam: 'rls_test_a' }], ['geblokkeerden', {}],
    ['profiel_van', { naam: 'rls_test_a' }], ['films_van', { naam: 'rls_test_a' }], ['lijsten_van', { naam: 'rls_test_a' }],
    ['reviews_van_film', { film_key: 'm550', vrienden: false }], ['activiteit', {}], ['open_gesprek', { naam: 'rls_test_a' }],
    ['gesprekken', {}], ['berichten', { gesprek: uuid() }], ['stuur', { id: uuid(), gesprek: uuid(), tekst: 'x' }],
    ['gelezen', { gesprek: uuid(), volgnr: 1 }], ['verwijder_bericht', { id: uuid() }], ['mijn_berichten', {}],
    ['meld', { soort: 'profiel', doel: 'rls_test_a', reden: 'spam' }], ['mijn_meldingen', {}], ['ben_ik_geschorst', {}],
    ['verborgen_tmdb_reviews', { ids: ['000000000000000000000000'] }], ['open_meldingen', {}],
    ['handel_af', { soort: 'profiel', doel: uuid(), besluit: 'laten' }], ['hef_schorsing_op', { naam: 'rls_test_a' }],
    ['maak_groep', { id: uuid(), naam: 'x', leden: [] }], ['mijn_groepen', {}], ['groep_leden', { gesprek: uuid() }], ['groep_zaal', { gesprek: uuid() }],
    ['groep_activiteit', { gesprek: uuid() }], ['verlaat_groep', { gesprek: uuid() }], ['ontdek', {}], ['ontdek_weg_lijst', {}], ['ontdek_weg_klaar', { paden: ['x'] }],
    ['backup_claim', {}], ['backup_klaar', { claim: uuid(), gegevens: {} }], ['backup_mislukt', { claim: uuid(), code: 'lezen' }],
    ['backup_bericht_claim', {}], ['backup_bericht_klaar', { soort: 'maand', nacht: '2026-12-24' }],
    // de filmquiz: de prijs en de mails (migratie 40), en daarna spelen en het beheer (migratie 41)
    ['quiz_prijs', { gesprek: uuid() }], ['quiz_kaartje', { prijs: uuid(), film: 694, bioscoop: 'x', dag: '2027-01-30', dagdeel: 'avond' }],
    ['quiz_stuur', { prijs: uuid(), tekst: 'x' }], ['quiz_heropen', { prijs: uuid() }], ['quiz_doorgeven', { quiz: uuid() }],
    ['quiz_mail_claim', {}], ['quiz_mail_klaar', { ids: [uuid()] }], ['kaartjes_weg_lijst', {}],
    ['quiz_stand', {}], ['quiz_meedoen', { quiz: uuid(), akkoord: true }], ['quiz_afmelden', { quiz: uuid() }], ['quiz_vraag', { quiz: uuid(), nr: 1 }],
    ['quiz_antwoord', { quiz: uuid(), nr: 1, keuze: 1 }], ['quiz_uitkomst', { quiz: uuid(), nr: 1 }], ['mijn_quiz', {}], ['quiz_beheer', {}],
    ['quiz_beheer_week', { quiz: uuid() }], ['quiz_zet_aan', { aan: false }], ['quiz_zet', { quiz: uuid(), genre: 'horror' }],
    ['quiz_schrap', { quiz: uuid(), nr: 1 }], ['quiz_sluit_uit', { quiz: uuid(), naam: 'rls_test_a', reden: 'x' }],
    ['quiz_verzet', { quiz: uuid(), tijden: {} }], ['quiz_zeg_af', { quiz: uuid() }]]) {
    const r = await anon.rpc(fn, args);
    check(geweigerd(r.error) && !bestaatNiet(r.error), `anoniem kan ${fn} niet gebruiken` + (bestaatNiet(r.error) ? ' (migratie 9–41 staat nog niet op de server)' : ''));
  }
  await beelden(anon, 'anoniem'); await openbaar(anon, 'anoniem');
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
const C = env.KB_C_EMAIL && env.KB_C_WW ? await login(env.KB_C_EMAIL, env.KB_C_WW, 'C') : null;
if (C && [A.id, B.id].includes(C.id)) { console.error('C is hetzelfde account als A of B.'); process.exit(1) }

// Luisteren op een privé kanaal (Realtime Broadcast), zoals de app straks doet. → {status, ontvangen, wacht(ms)}
// Na een stille periode heeft Realtime de partitie van vandaag in realtime.messages nog niet: dan mislukt de eerste
// poging (CHANNEL_ERROR) en maakt Realtime hem aan. Daarom bij een fout één keer opnieuw, zoals de app ook doet.
async function luister(wie, topic, opnieuw = true) {
  const r = await luisterEens(wie, topic);
  if (r.status === 'SUBSCRIBED' || !opnieuw) return r;
  await wie.c.removeChannel(r.kanaal); await new Promise(k => setTimeout(k, 3000));
  return luister(wie, topic, false);
}
async function luisterEens(wie, topic) {
  await wie.c.realtime.setAuth();
  const ontvangen = []; let wachter = null;
  const kanaal = wie.c.channel(topic, { config: { private: true } });
  kanaal.on('broadcast', { event: '*' }, m => { ontvangen.push(m); if (wachter) wachter() });
  const status = await new Promise(klaar => {
    const t = setTimeout(() => klaar('TIMED_OUT'), 10000);
    kanaal.subscribe(st => { if (st !== 'SUBSCRIBING') { clearTimeout(t); klaar(st) } });
  });
  const wacht = ms => ontvangen.length ? Promise.resolve(ontvangen[0]) : new Promise(klaar => {
    const t = setTimeout(() => klaar(null), ms); wachter = () => { clearTimeout(t); klaar(ontvangen[0]) };
  });
  return { kanaal, status, ontvangen, wacht };
}

const KEY = 'm999999' + String(Date.now()).slice(-3);   // TMDB-achtige key die geen echte film is
const filmId = uuid(), logId = uuid(), lijstId = uuid(), openLogId = uuid();
const opruimen = [];
const berichtId = uuid();
try {
  console.log('— A zet testgegevens —');
  const f = await A.c.rpc('sync_films', { rijen: [{ id: filmId, key: KEY, film_id: Number(KEY.slice(1)), rating: 80 }] });
  check(!f.error, 'A: film bewaard', f.error?.message); opruimen.push([A, 'films', filmId]);
  const k = await A.c.rpc('sync_kijkbeurten', { rijen: [{ id: logId, film_key: KEY, d: '2026-12-10', r: 80, rev: 'geheime review van A', at: 1 }] });
  check(!k.error, 'A: kijkbeurt bewaard', k.error?.message); opruimen.push([A, 'kijkbeurten', logId]);
  const l = await A.c.rpc('sync_lijsten', { rijen: [{ id: lijstId, name: 'Lijst van A', items: [] }] });
  check(!l.error, 'A: lijst bewaard', l.error?.message); opruimen.push([A, 'lijsten', lijstId]);
  const heeft = async t => ((await A.c.from(t).select('user_id').eq('user_id', A.id)).data || []).length > 0;
  if (!await heeft('voorkeuren')) {
    const id = uuid(), v = await A.c.rpc('sync_voorkeuren', { rijen: [{ id, name: 'mascotte', value: false }] }); if (!v.error) opruimen.push([A, 'voorkeuren', id]);
  }
  if (!await heeft('account_stand')) await A.c.from('account_stand').insert({ gewist_op: null });
  for (const t of ['voorkeuren', 'account_stand']) check(await heeft(t), `A heeft iets staan in ${t}`);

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
  const vk = await B.c.from('voorkeuren').select('user_id');
  check(!vk.error && vk.data.every(r => r.user_id === B.id), 'B ziet in voorkeuren alleen eigen rijen', vk.error?.message);
  const vals = await B.c.from('films').insert({ id: uuid(), user_id: A.id, key: 'm999999999', film_id: 999999999 });
  check(geweigerd(vals.error), 'B kan geen film maken met de user_id van A');
  const kOver = await B.c.rpc('sync_kijkbeurten', { rijen: [{ id: logId, film_key: KEY, d: '2026-12-10', r: 10, rev: 'overschreven', at: 2 }] });
  check(geweigerd(kOver.error), 'B kan de kijkbeurt van A niet overschrijven via sync (zelfde id)');
  const lOver = await B.c.rpc('sync_lijsten', { rijen: [{ id: lijstId, name: 'Gekaapt', items: [] }] });
  check(geweigerd(lOver.error), 'B kan de lijst van A niet overschrijven via sync (zelfde id)');
  const zelfdeKey = await B.c.rpc('sync_films', { rijen: [{ id: uuid(), key: KEY, film_id: Number(KEY.slice(1)), rating: 10 }] });
  check(!zelfdeKey.error && zelfdeKey.data[0]?.user_id === B.id, 'B met dezelfde film-key krijgt een eigen rij, niet die van A');
  if (zelfdeKey.data?.[0]) opruimen.push([B, 'films', zelfdeKey.data[0].id]);
  const stand = await B.c.from('account_stand').select('*').eq('user_id', A.id);
  check(geenToegang(stand), 'B ziet de account_stand van A niet' + (stand.error?.code === '42P01' || stand.error?.code === 'PGRST205' ? ' (migratie 2 staat nog niet op de server)' : ''));

  console.log('— Ontdek (migratie 25 en 26) —');
  for (const t of ONTDEK) {
    const lees = await B.c.from(t).select('*').limit(5); check(geenToegang(lees), `B kan de tabel ${t} niet lezen`, JSON.stringify(lees.data));
  }
  const schrijf = await B.c.from('makers').insert({ voornaam: 'x', achternaam: 'y', toestemming_op: '2027-01-01' }); check(geweigerd(schrijf.error), 'B kan geen maker toevoegen');
  const od = await B.c.rpc('ontdek'); check(!od.error && Array.isArray(od.data?.huizen), 'B leest Ontdek via de functie', od.error?.message);
  await beelden(B.c, 'B'); await openbaar(B.c, 'B');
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
  check(geweigerd(naam.error), 'B kan zijn gebruikersnaam niet rechtstreeks wijzigen (alleen via de functie)');
  const code = await B.c.from('profielen').update({ code: 'aaaaaaaa' }).eq('user_id', B.id).select();
  check(geweigerd(code.error), 'B kan zijn code niet zelf kiezen');
  const filter = await B.c.from('woordfilter').select('*').limit(1);
  check(geweigerd(filter.error), 'B kan het woordfilter niet lezen');
  const intern = await B.c.rpc('naam_toegestaan', { tekst: 'x' });
  check(geweigerd(intern.error), 'B kan interne functies niet aanroepen');

  console.log('— profiel van een ander (S3) —');
  {
    await A.c.from('profielen').update({ openbaar: true }).eq('user_id', A.id);
    const pv = await B.c.rpc('profiel_van', { naam: pa });
    check(!pv.error && pv.data[0]?.films_zichtbaar === true && pv.data[0]?.kijklijst_zichtbaar === false, 'B ziet het openbare profiel van A, zonder kijklijst', JSON.stringify(pv.data ?? pv.error));
    let films = [], na = null;
    for (;;) {   // per pagina, tot een lege pagina
      const r = await B.c.rpc('films_van', { naam: pa, na });
      if (r.error) { check(false, 'B: films van A ophalen', r.error.message); break }
      if (!r.data.length) break;
      films = films.concat(r.data); na = r.data.at(-1).key;
    }
    const fm = films.find(f => f.key === KEY);
    check(fm?.rating === 80 && fm.kijkbeurten?.[0]?.d === '2026-12-10', 'B ziet de testfilm van A met cijfer en kijkdatum', JSON.stringify(fm));
    check(!JSON.stringify(films).includes('geheime review') && films.every(f => !('extra' in f)), 'B ziet geen reviewtekst en geen extra van A');
    const lv = await B.c.rpc('lijsten_van', { naam: pa });
    check(!lv.error && lv.data.some(l => l.name === 'Lijst van A') && lv.data.every(l => !('extra' in l)), 'B ziet de lijsten van A, zonder extra');
  }

  console.log('— openbare reviews (S4) —');
  {
    const k = await A.c.rpc('sync_kijkbeurten', { rijen: [{ id: openLogId, film_key: KEY, d: '2026-12-11', r: 70, rev: 'openbare review van A', at: 2, openbaar: true }] });
    check(!k.error && k.data?.[0]?.openbaar === true, 'A: openbare review bewaard', k.error?.message); opruimen.push([A, 'kijkbeurten', openLogId]);
    const rv = await B.c.rpc('reviews_van_film', { film_key: KEY, vrienden: false });
    check(!rv.error && rv.data.length === 1 && rv.data[0].rev === 'openbare review van A' && rv.data[0].gebruikersnaam === pa,
      'B ziet onder de film alleen de openbare review van A', JSON.stringify(rv.data ?? rv.error));
    const zelf = await A.c.rpc('reviews_van_film', { film_key: KEY, vrienden: false });
    check(!zelf.error && zelf.data.length === 0, 'A ziet zijn eigen review niet bij die van anderen');
    const fv = await B.c.rpc('films_van', { naam: pa, na: KEY.slice(0, -1) });
    const tekst = JSON.stringify(fv.data ?? fv.error);
    check(!fv.error && tekst.includes('openbare review van A') && !tekst.includes('geheime review'), 'B: films_van toont de openbare review, niet de privé', tekst.slice(0, 300));
  }

  console.log('— vriendschappen en blokkades (S2) —');
  try {
    await A.c.rpc('verwijder_vriend', { naam: pb }); await B.c.rpc('deblokkeer', { naam: pa });   // schone start
    const vraag = await B.c.rpc('vraag_vriend', { naam: pa });
    check(!vraag.error && vraag.data?.[0]?.status === 'verstuurd', 'B stuurt A een verzoek', vraag.error?.message);
    const zelf = await B.c.rpc('accepteer_vriend', { naam: pa });
    check(geweigerd(zelf.error), 'B kan zijn eigen verzoek niet accepteren');
    const binnen = await A.c.rpc('vrienden');
    check(binnen.data?.some(r => r.gebruikersnaam === pb && r.status === 'binnen'), 'A ziet het verzoek van B binnenkomen');
    const ok = await A.c.rpc('accepteer_vriend', { naam: pb });
    check(!ok.error, 'A accepteert', ok.error?.message);
    const vr = await B.c.rpc('vrienden');
    check(vr.data?.some(r => r.gebruikersnaam === pa && r.status === 'vrienden'), 'B en A zijn vrienden');
    const act = await B.c.rpc('activiteit', { aantal: 50 });
    const vanA = (act.data || []).filter(r => r.gebruikersnaam === pa);
    check(!act.error && vanA.some(r => r.id === logId && r.rev === null) && vanA.some(r => r.id === openLogId && r.rev === 'openbare review van A'),
      'B ziet de kijkbeurten van A in de activiteit, de privé review zonder tekst', JSON.stringify(act.error ?? vanA.slice(0, 3)));
    if (C) {   // een vriendschap waar B niets mee te maken heeft
      const pc = await profiel(C, 'rls_test_c'), was = ((await A.c.rpc('vrienden')).data || []).find(r => r.gebruikersnaam === pc)?.status === 'vrienden';
      if (!was) { await C.c.rpc('vraag_vriend', { naam: pa }); await A.c.rpc('accepteer_vriend', { naam: pc }) }
      const vanC = await C.c.from('vriendschappen').select('a, b'); check(!vanC.error && vanC.data.some(r => [r.a, r.b].includes(A.id)), 'A en C zijn vrienden', vanC.error?.message);
      const ziet = await B.c.from('vriendschappen').select('a, b');
      check(!ziet.error && ziet.data.length > 0 && ziet.data.every(r => [r.a, r.b].includes(B.id)), 'B ziet alleen zijn eigen vriendschappen, niet die van A en C', ziet.error?.message);
      if (!was) { const w = await A.c.rpc('verwijder_vriend', { naam: pc }); check(!w.error, 'opgeruimd: vriendschap van A en C', w.error?.message) }
    }
    const vals = await B.c.from('vriendschappen').insert({ a: A.id < B.id ? A.id : B.id, b: A.id < B.id ? B.id : A.id, aangevraagd_door: B.id });
    check(geweigerd(vals.error), 'B kan niet rechtstreeks in vriendschappen schrijven');

    console.log('— chat (S7) —');
    const liveA = await luister(A, 'gebruiker:' + A.id);
    check(liveA.status === 'SUBSCRIBED', 'A luistert op zijn eigen privé kanaal', liveA.status);
    const meeluisteren = await luister(B, 'gebruiker:' + A.id);
    const gs = await B.c.rpc('open_gesprek', { naam: pa });
    check(!gs.error && typeof gs.data === 'string', 'B opent een gesprek met A', gs.error?.message);
    const st = await B.c.rpc('stuur', { id: berichtId, gesprek: gs.data, tekst: 'testbericht van B' });
    check(!st.error && st.data?.[0]?.volgnr > 0, 'B stuurt A een bericht', st.error?.message);
    const nogEens = await B.c.rpc('stuur', { id: berichtId, gesprek: gs.data, tekst: 'testbericht van B' });
    check(!nogEens.error && nogEens.data?.[0]?.volgnr === st.data?.[0]?.volgnr, 'nog een keer versturen: geen dubbel bericht', nogEens.error?.message);
    const sein = await liveA.wacht(8000);
    check(sein?.event === 'bericht' && sein.payload?.g === gs.data && sein.payload?.v === st.data?.[0]?.volgnr && !('tekst' in (sein.payload || {})),
      'A krijgt live een seintje, zonder tekst', JSON.stringify(sein));
    check(meeluisteren.status !== 'SUBSCRIBED' && meeluisteren.ontvangen.length === 0, 'B kan niet meeluisteren op het kanaal van A', meeluisteren.status);
    const lijstA = await A.c.rpc('gesprekken');
    const gA = (lijstA.data || []).find(r => r.id === gs.data);
    check(!lijstA.error && gA?.gebruikersnaam === pb && gA.ongelezen >= 1 && gA.kan_sturen === true, 'A ziet het gesprek met B, met een ongelezen bericht',
      JSON.stringify(lijstA.error ?? gA));
    const leesA = await A.c.rpc('berichten', { gesprek: gs.data, aantal: 5 });
    check(!leesA.error && leesA.data.some(r => r.id === berichtId && r.tekst === 'testbericht van B' && !r.van_mij), 'A leest het bericht', leesA.error?.message);
    const gl = await A.c.rpc('gelezen', { gesprek: gs.data, volgnr: st.data?.[0]?.volgnr });
    check(!gl.error, 'A zet het op gelezen', gl.error?.message);
    const rechtstreeks = await A.c.schema('intern').from('berichten').select('*').limit(1);
    check(geweigerd(rechtstreeks.error), 'de berichtentabel is niet rechtstreeks te lezen');
    // moderatie (migratie 15): alleen weigeringen, zodat er geen testmeldingen in de beheerlijst komen
    const mEigen = await A.c.rpc('meld', { soort: 'profiel', doel: pa, reden: 'spam' });
    check(mEigen.error?.message === 'jezelf', 'A kan zijn eigen profiel niet melden', mEigen.error?.message ?? 'gemeld!');
    const mReden = await A.c.rpc('meld', { soort: 'bericht', doel: berichtId, reden: 'boos' });
    check(mReden.error?.message === 'ongeldig', 'melden met een onbekende reden wordt geweigerd', mReden.error?.message ?? 'gemeld!');
    const beheer = await A.c.rpc('open_meldingen');
    check(beheer.error?.message === 'geen-toegang', 'A kan de meldingen niet inzien (geen beheerder)', beheer.error?.message ?? 'gelukt!');
    const afh = await B.c.rpc('handel_af', { soort: 'bericht', doel: berichtId, besluit: 'verbergen' });
    check(afh.error?.message === 'geen-toegang', 'B kan niets afhandelen', afh.error?.message ?? 'gelukt!');
    const gs2 = await A.c.rpc('ben_ik_geschorst');
    check(!gs2.error && gs2.data === false, 'A is niet geschorst', gs2.error?.message);
    const mTabel = await A.c.schema('intern').from('meldingen').select('*').limit(1);
    check(geweigerd(mTabel.error), 'de meldingentabel is niet rechtstreeks te lezen');
    const blok = await B.c.rpc('blokkeer', { naam: pa });
    check(!blok.error, 'B blokkeert A', blok.error?.message);
    const naBlok = await A.c.from('vriendschappen').select('*');
    check(!naBlok.error && naBlok.data.length === 0, 'A: de vriendschap met B is weg');
    const ziet = await A.c.from('blokkades').select('*');
    check(!ziet.error && ziet.data.every(r => r.blokker === A.id), 'A ziet niet dat B hem blokkeert');
    const zoek = await A.c.rpc('zoek_profiel', { tekst: pb });
    check(!zoek.error && !zoek.data.some(r => r.gebruikersnaam === pb), 'A vindt B niet meer');
    const terug = await A.c.rpc('vraag_vriend', { naam: pb });
    check(terug.error?.message === 'niet-gevonden', 'A krijgt bij een verzoek aan B alleen niet-gevonden', terug.error?.message);
    const lijst = await B.c.rpc('geblokkeerden');
    check(lijst.data?.some(r => r.gebruikersnaam === pa), 'B ziet A in zijn lijst met geblokkeerden');
    const pv = await A.c.rpc('profiel_van', { naam: pb });
    check(!pv.error && pv.data.length === 0, 'A ziet het profiel van B niet tijdens de blokkade', pv.error?.message);
    const actBlok = await B.c.rpc('activiteit', { aantal: 50 });
    check(!actBlok.error && !actBlok.data.some(r => r.gebruikersnaam === pa), 'B ziet tijdens de blokkade geen activiteit van A', actBlok.error?.message);
    const gsB = await B.c.rpc('open_gesprek', { naam: pa });
    const stBlok = await B.c.rpc('stuur', { id: uuid(), gesprek: gsB.data, tekst: 'tijdens de blokkade' });
    check(stBlok.error?.message === 'kan-niet-sturen', 'B kan tijdens de blokkade niets sturen', stBlok.error?.message ?? 'verstuurd!');
    const leesBlok = await A.c.rpc('berichten', { gesprek: gsB.data, aantal: 5 });
    check(!leesBlok.error && leesBlok.data.some(r => r.id === berichtId), 'het oude bericht blijft leesbaar', leesBlok.error?.message);
  } finally {
    await B.c.rpc('verwijder_bericht', { id: berichtId });
    await A.c.removeAllChannels(); await B.c.removeAllChannels();
    const d = await B.c.rpc('deblokkeer', { naam: pa }); await A.c.rpc('verwijder_vriend', { naam: pb });
    check(!d.error, 'opgeruimd: blokkade en vriendschap van A en B');
  }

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
  for (const wie of [A, B, C]) await wie?.c.auth.signOut({ scope: 'local' });
}
const niet = C ? '' : '\nNiet gecontroleerd: of B de vriendschappen van anderen kan zien. Geef daarvoor ook KB_C_EMAIL en KB_C_WW mee (een derde testaccount).';
console.log((fouten ? `\n${fouten} controle(s) mislukt` : '\nAlles goed: B kan niet bij de gegevens van A, en niet ingelogd ziet niemand iets.') + niet);
process.exit(fouten ? 1 : 0);
