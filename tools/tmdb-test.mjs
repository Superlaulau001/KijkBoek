// npm run tmdb:test: de Edge Function tmdb op het TESTPROJECT echt aanroepen, met testaccount A (zoals rls:test).
// Controleert: niet ingelogd geweigerd, een bundel (film, lijst, verboden pad), de tweede keer uit de cache, de grens van
// 20, en dat app_vlaggen wel en tmdb_cache niet te lezen is. Print alleen statussen en ja/nee, geen TMDB-inhoud.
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
const vraag = async (verzoeken, token) => {
  const r = await fetch(FUNCTIE, { method: 'POST', body: JSON.stringify({ verzoeken }),
    headers: { apikey: SUPABASE.key, 'Content-Type': 'application/json', Origin: 'capacitor://localhost', ...(token ? { Authorization: 'Bearer ' + token } : {}) } });
  return { status: r.status, cors: r.headers.get('access-control-allow-origin'), body: await r.json().catch(() => null) };
};

const sb = createClient(SUPABASE.url, SUPABASE.key, { auth: { persistSession: false, autoRefreshToken: false } });

// ---------- zonder inloggen ----------
check((await vraag([{ pad: '/movie/550' }])).status === 401, 'zonder sessie: 401');
check((await vraag([{ pad: '/movie/550' }], SUPABASE.key)).status === 401, 'met alleen de publishable key: 401');
const vl = await sb.from('app_vlaggen').select('naam,aan');
check(!vl.error && vl.data.length >= 2 && vl.data.every(r => r.aan === false), 'app_vlaggen te lezen zonder inloggen, alles uit', JSON.stringify(vl.error || vl.data));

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
check(lijst && lijst.status === 200 && Array.isArray(lijst.data && lijst.data.results), 'lijst: 200', lijst && lijst.fout);
check(verboden && verboden.status === 400, 'verboden pad: 400');
check(film && Number.isFinite(film.at) && film.at > 0, 'ophaaldatum (at) meegegeven');

const t1 = Date.now(), b = await vraag(bundel.slice(0, 2), token), ms2 = Date.now() - t1;
const [film2, lijst2] = (b.body && b.body.antwoorden) || [];
check(film2 && film && film2.at === film.at && lijst2 && lijst2.at === lijst.at, 'tweede keer uit tmdb_cache (zelfde ophaaldatum)');
console.log(`  tijd: eerste keer ${ms1} ms, uit de cache ${ms2} ms`);

check((await vraag(Array.from({ length: 21 }, () => ({ pad: '/movie/550' })), token)).status === 400, 'meer dan 20 in één bundel: 400');
const cache = await sb.from('tmdb_cache').select('sleutel').limit(1);
check(!!cache.error || (cache.data || []).length === 0, 'ingelogd: tmdb_cache niet te lezen');

await sb.auth.signOut();
console.log(fout ? `\n${fout} controle(s) mislukt.` : '\nAlles in orde.');
process.exit(fout ? 1 : 0);
