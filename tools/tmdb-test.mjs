// npm run tmdb:test: de Edge Function tmdb op het TESTPROJECT echt aanroepen, met testaccount A (zoals rls:test).
// Controleert: niet ingelogd geweigerd, een bundel (film met land, lijst, verboden pad), de tweede keer uit de cache, de grens van
// 20, zoeken, een zoekopdracht zoals de import (compact, uit de cache), het verzoek zoals de app het stuurt (text/plain, sessie in de body), gzip, en dat app_vlaggen wel en
// tmdb_cache niet te lezen is. Print alleen statussen, ja/nee en tijden (Server-Timing), geen TMDB-inhoud.
// Gebruik (bash; wachtwoord verborgen):
//   read -p "E-mail A: " KB_A_EMAIL; read -s -p "Wachtwoord A: " KB_A_WW; echo; export KB_A_EMAIL KB_A_WW
//   npm run tmdb:test
import { createClient } from '@supabase/supabase-js';
import { PROJECTEN } from '../src/core/auth/project.js';

const SUPABASE = PROJECTEN.test;
if (SUPABASE.ref !== 'ozdkidllkamoddzpiedu') { console.error('Weigert: alleen op het testproject.'); process.exit(1) }
const { KB_A_EMAIL, KB_A_WW } = process.env;
if (!KB_A_EMAIL || !KB_A_WW) { console.error('Geef KB_A_EMAIL en KB_A_WW mee (zie bovenaan dit bestand).'); process.exit(1) }

const FUNCTIE = SUPABASE.url + '/functions/v1/tmdb';
let fout = 0;
const check = (ok, tekst, extra = '') => { console.log(`${ok ? '✓' : '✗'} ${tekst}${ok || !extra ? '' : '  ' + extra}`); if (!ok) fout++ };
// Accept-Encoding zoals de iPhone; fetch pakt een gzip-antwoord zelf uit
const lees = async r => ({ status: r.status, cors: r.headers.get('access-control-allow-origin'), enc: r.headers.get('content-encoding') || 'geen',
  tijden: r.headers.get('server-timing') || '', body: await r.json().catch(() => null) });
const vraag = async (verzoeken, token) => lees(await fetch(FUNCTIE, { method: 'POST', body: JSON.stringify({ verzoeken }),
  headers: { apikey: SUPABASE.key, 'Content-Type': 'application/json', 'Accept-Encoding': 'gzip, br', Origin: 'capacitor://localhost', ...(token ? { Authorization: 'Bearer ' + token } : {}) } }));
// zoals de app: een 'eenvoudig' verzoek (text/plain, sessie in de body, geen eigen headers)
const zoalsApp = async (verzoeken, token) => lees(await fetch(FUNCTIE, { method: 'POST', body: JSON.stringify({ token, verzoeken }),
  headers: { 'Content-Type': 'text/plain', 'Accept-Encoding': 'gzip, br', Origin: 'capacitor://localhost' } }));

const sb = createClient(SUPABASE.url, SUPABASE.key, { auth: { persistSession: false, autoRefreshToken: false } });

// ---------- zonder inloggen ----------
check((await vraag([{ pad: '/movie/550' }])).status === 401, 'zonder sessie: 401');
check((await vraag([{ pad: '/movie/550' }], SUPABASE.key)).status === 401, 'met alleen de publishable key: 401');
// de twee noodschakelaars horen uit te staan; de andere vlaggen mogen aan (op het testproject staan vrienden, chat en de quiz aan: docs/quiz-live.md)
const vl = await sb.from('app_vlaggen').select('naam,aan'), staatUit = naam => (vl.data || []).some(r => r.naam === naam && r.aan === false);
check(!vl.error && staatUit('tmdbUit') && staatUit('min_versie'), 'app_vlaggen te lezen zonder inloggen, en beide noodschakelaars staan uit', JSON.stringify(vl.error || vl.data));

// ---------- ingelogd ----------
const { data: login, error: loginFout } = await sb.auth.signInWithPassword({ email: KB_A_EMAIL, password: KB_A_WW });
if (loginFout) { console.error('Inloggen als A mislukt:', loginFout.message); process.exit(1) }
const token = login.session.access_token;

const bundel = [
  { pad: '/movie/550', params: { language: 'en-US', append_to_response: 'credits,watch/providers,videos,recommendations,translations' } },
  { pad: '/discover/movie', params: { language: 'en-US', page: '1', sort_by: 'popularity.desc' } },
  { pad: '/account' }
];
const t0 = Date.now(), a = await vraag(bundel, token), ms1 = Date.now() - t0;
check(a.status === 200, 'bundel: 200', JSON.stringify(a.body));
check(a.cors === 'capacitor://localhost', 'CORS voor de iOS-app');
const [film, lijst, verboden] = (a.body && a.body.antwoorden) || [];
check(film && film.status === 200 && film.data && film.data.id === 550 && film.data.budget === undefined && !!film.data.credits, 'filmdetails: 200, compact', film && film.fout);
// ook als de film al in tmdb_cache stond van vóór het land erbij kwam (functie.js, compleet): dan haalt de server hem opnieuw op
check(!!(film && film.data && Array.isArray(film.data.origin_country) && film.data.origin_country.length < 2), 'filmdetails: het land erbij (postzegels op Start)');
check(lijst && lijst.status === 200 && Array.isArray(lijst.data && lijst.data.results), 'lijst: 200', lijst && lijst.fout);
check(verboden && verboden.status === 400, 'verboden pad: 400');
check(film && Number.isFinite(film.at) && film.at > 0, 'ophaaldatum (at) meegegeven');
check(a.enc === 'gzip', 'groot antwoord ingepakt (gzip) en goed uitgepakt', 'content-encoding: ' + a.enc);

const t1 = Date.now(), b = await vraag(bundel.slice(0, 2), token), ms2 = Date.now() - t1;
const [film2, lijst2] = (b.body && b.body.antwoorden) || [];
check(film2 && film && film2.at === film.at && lijst2 && lijst2.at === lijst.at, 'tweede keer uit de cache (zelfde ophaaldatum)');
console.log(`  tijd: eerste keer ${ms1} ms, uit de cache ${ms2} ms`);
console.log(`  op de server: eerste keer ${a.tijden || '?'}; tweede keer ${b.tijden || '?'}`);

const app = await zoalsApp([{ pad: '/movie/550', params: { language: 'en-US' } }, { pad: '/search/movie', params: { query: 'fight', include_adult: 'false', language: 'en-US' } }], token);
const [kort, zoek] = (app.body && app.body.antwoorden) || [];
check(app.status === 200 && kort && kort.status === 200 && kort.data.overview === undefined, 'zoals de app (text/plain, sessie in de body): 200, film zonder extra\'s kort', JSON.stringify(app.body && app.body.fout));
check(zoek && zoek.status === 200 && Array.isArray(zoek.data && zoek.data.results), 'zoeken: 200', zoek && zoek.fout);
console.log(`  op de server: ${app.tijden || '?'}`);

// zoekopdracht zoals de Letterboxd-import (titel + jaar): compact en bewaard (tmdb_cache, 30 dagen), dus de tweede keer dezelfde ophaaldatum
const lbZoek = [{ pad: '/search/movie', params: { query: 'Fight Club', include_adult: 'false', language: 'en-US', primary_release_year: '1999' } }];
const [lb1] = ((await zoalsApp(lbZoek, token)).body || {}).antwoorden || [], [lb2] = ((await zoalsApp(lbZoek, token)).body || {}).antwoorden || [];
check(lb1 && lb1.status === 200 && Array.isArray(lb1.data.results) && lb1.data.results.length > 0 && lb1.data.results.every(r => r.overview === undefined && r.id),
  'import-zoekopdracht: 200, compact', lb1 && lb1.fout);
check(lb1 && lb2 && lb2.at === lb1.at, 'import-zoekopdracht de tweede keer uit de cache (zelfde ophaaldatum)');

check((await vraag(Array.from({ length: 21 }, () => ({ pad: '/movie/550' })), token)).status === 400, 'meer dan 20 in één bundel: 400');
const cache = await sb.from('tmdb_cache').select('sleutel').limit(1);
check(!!cache.error || (cache.data || []).length === 0, 'ingelogd: tmdb_cache niet te lezen');

await sb.auth.signOut({ scope: 'local' });   // alleen deze sessie: A blijft op zijn eigen toestellen ingelogd, en rls:test mag tegelijk draaien
console.log(fout ? `\n${fout} controle(s) mislukt.` : '\nAlles in orde.');
process.exit(fout ? 1 : 0);
