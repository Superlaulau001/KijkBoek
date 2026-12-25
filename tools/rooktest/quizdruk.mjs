// De drukteproef van de filmquiz: honderden mensen die zich tegelijk opgeven, tegelijk spelen en tegelijk de uitslag bekijken, met dezelfde code als de app
// (spel.js, serverklok.js en core/gedeeld/quiz.js). Er is geen scherm bij; dat doet quiz.mjs.
//
// 1. Op deze Mac, tegen de echte migraties (echtebase.mjs). Elke speler heeft een klok die niet klopt en een traag internet dat soms hapert. De database heeft
//    hier maar één verbinding, dus alles gaat om de beurt: op een echte server gaat het sneller. Duurt ongeveer een minuut.
//      node tools/rooktest/quizdruk.mjs <map met pglite, zie tools/db-lokaal.mjs> [--spelers=250] [--vragen=2]
// 2. Tegen het testproject, over het echte internet, met alle vragen (bijna 4 minuten). De accounts moeten al meedoen aan een quiz die binnen een kwartier
//    begint. Zijn er minder accounts dan spelers, dan speelt elk account op veel toestellen tegelijk. Het script verandert verder niets.
//      KB_A_EMAIL=… KB_A_WW=… KB_B_EMAIL=… KB_B_WW=… node tools/rooktest/quizdruk.mjs --test [--spelers=250]
//
// Goed = iedereen ziet elke vraag op tijd, wat je op tijd koos telt, je punten kloppen tot op de punt, en iedereen ziet dezelfde uitslag. Exit 1 als dat niet zo is.
import { createClient } from '@supabase/supabase-js';
import { PROJECTEN } from '../../src/core/auth/project.js';
import { foutSoort, limietVoor } from '../../src/core/auth/supabase.js';
import * as Q from '../../src/core/gedeeld/quiz.js';
import { maakServerklok } from '../../src/core/serverklok.js';
import { MARGE, REGELS, TIJD, VRAGEN, beginVan, eindVan, puntenVoor } from '../../src/features/quiz/klok.js';
import { maakSpel } from '../../src/features/quiz/spel.js';

const args = process.argv.slice(2), getal = (naam, anders) => +(args.find(a => a.startsWith(`--${naam}=`)) || '').split('=')[1] || anders;
const opTest = args.includes('--test'), map = args.find(a => !a.startsWith('--')), N = getal('spelers', 250), K = Math.min(VRAGEN, getal('vragen', 2));
if (!opTest && !map) { console.log('Gebruik: node tools/rooktest/quizdruk.mjs <map met pglite> [--spelers=250] [--vragen=2], of met --test (zie bovenin het bestand)'); process.exit(1) }
const slaap = ms => new Promise(ok => { setTimeout(ok, ms) }), tussen = (a, b) => a + Math.random() * (b - a);
const mis = [], klopt = (wat, goed, uitleg = '') => { console.log(`${goed ? 'ok ' : 'MIS'} ${wat}${uitleg ? `: ${uitleg}` : ''}`); if (!goed) mis.push(wat) };
/** Een rij tijden → 'helft 120, 95% 340, hooguit 610 ms'. */
const maten = r => { const s = [...r].sort((a, b) => a - b), bij = d => Math.round(s[Math.min(s.length - 1, Math.floor(d * s.length))] ?? 0); return `helft ${bij(0.5)}, 95% ${bij(0.95)}, hooguit ${bij(1)} ms` };
const goedVan = vraag => String(+/Vraag (\d+)/.exec(vraag)?.[1] + 1);   // de proefvragen: 'Vraag 3: wat is 3 plus 1?'

// ---------- een speler ----------
/** bron: {client, foutSoort} van zijn account. scheef: zoveel ms loopt zijn klok voor of achter. */
function speler(bron, { scheef = 0 } = {}) {
  const klok = maakServerklok(() => Date.now() + scheef), p = { bron, klok, stand: null, log: new Map(), spel: null };
  const eigen = () => Date.now() + scheef;
  p.kijk = async () => { for (let keer = 0; keer < 8; keer++) { const van = eigen(), r = await Q.haalStand(bron); if (r.ok) { klok.meet(r.stand.nu, van, eigen()); return p.stand = r.stand } p.fout = r.fout; await slaap(400) } return null };
  /** Speelt tot de quiz klaar is. Wat hij deed staat in log: nr → {gezien, tik, keuze, weg, vast, mislukt, uitkomst} (tijden na het begin van de vraag). */
  p.speel = quiz => new Promise(klaar => {
    const na = nr => klok.nu() - beginVan(quiz, nr), kan = tussen(0.35, 0.95);
    const bij = s => {
      if (s.stop) return klaar(s.stop);
      if (s.deel === 'na') return klaar(null);
      if (!s.vraag) return;
      const l = p.log.get(s.nr) || {}; p.log.set(s.nr, l);
      if (s.deel === 'vraag' && l.gezien == null) {
        l.gezien = na(s.nr); const nr = s.nr, lot = Math.random(), over = Math.min(tussen(350, 9500), tussen(350, 9500));   // de meesten kiezen in de eerste helft
        setTimeout(() => {
          if (lot < 0.04) { if (p.spel.verborgen()) { l.weg = true; l.tik = na(nr) } return }
          if (lot < 0.08) return;   // weet het niet
          const goed = s.antwoorden?.indexOf(goedVan(s.vraag)) + 1, kies = Math.random() < kan ? goed : goed % 4 + 1;
          if (p.spel.kies(kies)) { l.keuze = kies; l.tik = na(nr) }
        }, over);
      }
      l.vast ||= s.vast; l.mislukt = s.mislukt;
      if (s.uitkomst && !l.uitkomst) { l.uitkomst = { ...s.uitkomst, keuze: s.keuze, weg: s.weg }; l.uitkomstNa = na(s.nr) - TIJD - MARGE }
    };
    p.spel = maakSpel({ quiz, bij, bron: { nu: klok.nu, vraag: nr => Q.haalVraag(quiz.id, nr, bron), antwoord: (nr, wat) => Q.stuurAntwoord(quiz.id, nr, wat, bron), uitkomst: nr => Q.haalUitkomst(quiz.id, nr, bron) } });
    p.spel.begin();
  });
  return p;
}
/** Alle spelers door de vragen, elk op zijn eigen klok. */
async function speelSamen(spelers, vragen) {
  const gestopt = (await Promise.all(spelers.map(async p => (p.stand || await p.kijk() ? p.speel(p.stand.quiz) : 'zag de quiz niet')))).filter(Boolean);
  const alle = f => spelers.flatMap(p => vragen.map(nr => f(p.log.get(nr) || {})));
  klopt('iedereen speelt tot het einde', !gestopt.length, gestopt.join(', '));
  const zag = alle(l => l.gezien), gezien = zag.filter(x => x != null);
  klopt('iedereen ziet elke vraag', gezien.length === zag.length, `${gezien.length} van ${zag.length}`);
  klopt('bijna iedereen ziet hem binnen een seconde', gezien.filter(x => x < 1000).length >= 0.95 * zag.length, 'de vraag stond er na ' + maten(gezien));
  const uit = alle(l => l.uitkomstNa).filter(x => x != null);
  klopt('bijna iedereen ziet elke uitkomst', uit.length >= 0.99 * zag.length, `${uit.length} van ${zag.length}, na ${maten(uit)} (de app spreidt dit zelf over een seconde)`);
}

// ---------- 1. op deze Mac ----------
/** Een eigen internet: heen en terug samen 40 tot 500 ms. Soms gaat een verzoek of het antwoord erop verloren, en heel soms blijft het hangen tot de app het opgeeft. */
function nepinternet(roep) {
  const reis = tussen(20, 250);
  return { foutSoort, client: { rpc: async (naam, a = {}) => {
    const limiet = limietVoor(`/rest/v1/rpc/${naam}`, 'POST'), lot = Math.random(), weg = () => { throw new TypeError('Load failed') };
    await slaap(tussen(0.7, 1.3) * reis);
    if (lot < 0.005) { await slaap(limiet); throw Object.assign(new Error(`Geen antwoord binnen ${limiet} ms`), { name: 'TimeoutError' }) }
    if (lot < 0.02) weg();
    const r = await roep(naam, a).then(data => ({ data, error: null }), e => ({ data: null, error: { code: e.code || 'XX000', message: e.message } }));
    await slaap(tussen(0.7, 1.3) * reis);
    if (lot < 0.035) weg();   // de server deed het wel, maar dat hoor je niet
    return r;
  } } };
}
async function opDezeMac() {
  const { maakBase } = await import('./echtebase.mjs'), begin = Date.now(), base = await maakBase(map), id = n => '00000000-0000-4000-8000-1' + String(n).padStart(11, '0');
  const max = (await base.db.query('select intern.groep_max() as m')).rows[0].m, mensen = Array.from({ length: Math.max(N, max) + 50 }, (_, i) => id(i + 1)), baas = id(0);
  await base.mens(baas, { naam: 'debaas' }); await base.db.query('insert into intern.beheerders (user_id) values ($1)', [baas]);
  // iedereen een account, een profiel en vijftig geziene films
  await base.db.query(`insert into auth.users (id, email, email_confirmed_at, created_at) select w::uuid, w || '@example.com', now(), now() from unnest($1::text[]) w`, [mensen]);
  for (const [i, w] of mensen.entries()) await base.roep(w, 'maak_profiel', { gebruikersnaam: 'speler_' + i, weergavenaam: 'Speler ' + i });
  for (const t of ['films (user_id, id, key, film_id) select w::uuid, gen_random_uuid(), \'m\' || g, g', 'kijkbeurten (user_id, id, film_key) select w::uuid, gen_random_uuid(), \'m\' || g'])
    await base.db.query(`insert into public.${t} from unnest($1::text[]) w, generate_series(603, 652) g`, [mensen]);
  const week = (await base.roep(baas, 'quiz_zet_aan', { aan: true })).weken.find(w => Date.parse(w.open_op) > Date.now());
  const vragen = Array.from({ length: VRAGEN }, (_, i) => ({ vraag: `Vraag ${i + 1}: wat is ${i + 1} plus 1?`, antwoorden: [2, 12, 22, 32].map(x => String(i + x)), goed: 1, film_id: 603 }));
  await base.roep(baas, 'quiz_zet', { quiz: week.id, genre: 'horror', films: [603], vragen });
  const zet = (open, dicht, films, start, uitslag) => base.db.query(`update intern.quizzen set open_op = now() + $2 * interval '1 second', dicht_op = now() + $3 * interval '1 second', films_op = now() + $4 * interval '1 second',
    start_op = now() + $5 * interval '1 second', uitslag_op = now() + $6 * interval '1 second', sluit_op = now() + $6 * interval '1 second' + interval '1 day' where id = $1`, [week.id, open, dicht, films, start, uitslag]);
  await zet(-1, 3600, 5400, 7200, 90000);
  console.log(`${mensen.length} mensen klaar in ${((Date.now() - begin) / 1000).toFixed(1)} s; er passen er ${max} in de groep\n`);
  const roepjes = [], spelers = mensen.map(w => speler(nepinternet((naam, a) => base.roep(w, naam, a, roepjes)), { scheef: tussen(-20e3, 20e3) }));

  // ---- zondag 13:00: iedereen tegelijk ----
  let op = Date.now();
  const mee = await Promise.all(spelers.map(async p => { for (;;) { const r = await Q.doeMee(week.id, true, REGELS, p.bron); if (r.ok || !['onbekend', 'server', 'offline'].includes(r.fout)) return r.fout || 'ok'; await slaap(500) } }));
  const tel = w => mee.filter(x => x === w).length;
  klopt(`precies ${max} mensen erin, en de rest leest dat hij vol is`, tel('ok') === max && tel('vol') === mensen.length - max, `${tel('ok')} erin, ${tel('vol')} te laat, samen in ${Date.now() - op} ms`);
  const erin = spelers.filter((_, i) => mee[i] === 'ok').slice(0, N);
  klopt('zoveel staan er ook in de database', (await base.db.query('select count(*)::int as n from intern.quiz_deelnemers where quiz_id = $1', [week.id])).rows[0].n === max);

  // ---- woensdag 20:00: de laatste vragen ----
  const eerste = VRAGEN - K + 1, nummers = Array.from({ length: K }, (_, i) => eerste + i);
  await zet(-90000, -80000, -70000, 10 - (eerste - 1) * 15, 90000); await speelSamen(erin, nummers);
  const echt = (await base.db.query('select extract(epoch from start_op) * 1000 as s from intern.quizzen where id = $1', [week.id])).rows[0].s;
  klopt('alle klokken lopen gelijk met de server', erin.every(p => Math.abs(p.klok.nu() - Date.now()) < 200), maten(erin.map(p => Math.abs(p.klok.nu() - Date.now()))) + ' ernaast');
  klopt('en iedereen heeft dezelfde start', erin.every(p => Math.abs(p.stand.quiz.startOp - echt) < 1));

  // ---- klopt het met wat er in de database staat? ----
  const rijen = (await base.db.query(`select a.user_id as wie, a.nr, a.ms, a.weg, a.keuze = v.goed as goed from intern.quiz_antwoorden a join intern.quiz_vragen v on v.quiz_id = a.quiz_id and v.nr = a.nr where a.quiz_id = $1`, [week.id])).rows;
  const wie = new Map(spelers.map((p, i) => [p, mensen[i]])), rij = (p, nr) => rijen.find(r => r.wie === wie.get(p) && r.nr === nr), verschil = [], kwijt = [], stil = [], anders = [];
  const totaal = new Map(erin.map(p => [p, { punten: 0, goed: 0, ms: 0 }]));
  for (const p of erin) for (let nr = 1; nr <= VRAGEN; nr++) {   // ook de vraag die al liep toen ze binnenkwamen
    const l = p.log.get(nr) || {}, r = rij(p, nr), som = totaal.get(p);
    if (r?.goed) { som.punten += puntenVoor(r.ms); som.goed++; som.ms += r.ms }
    if (l.tik == null) { if (r) anders.push([nr, 'koos niets']); continue }
    if (!r) { kwijt.push(l.tik); if (!l.mislukt && !l.uitkomst) stil.push(l); continue }
    if (!!l.weg !== r.weg) anders.push([nr, 'weg']);
    if (l.keuze) verschil.push(r.ms - l.tik);
    if (l.uitkomst && l.uitkomst.punten !== (r.goed ? puntenVoor(r.ms) : 0)) anders.push([nr, 'punten', l.uitkomst.punten, r.ms]);
  }
  klopt('wat er in de database staat is wat iemand deed, met de goede punten', !anders.length, anders.slice(0, 5).join(' | '));
  klopt('een antwoord raakt alleen kwijt op het laatste moment', kwijt.every(t => t > TIJD - 4500), `${kwijt.length} kwijt door het haperende internet${kwijt.length ? `, gekozen na ${kwijt.map(Math.round).join(', ')} ms` : ''}`);
  klopt('en dan ziet de speler dat', !stil.length);
  console.log(`    een antwoord is op de server na ${maten(verschil)} (5 punten per seconde)`);
  const standen = await Promise.all(erin.map(p => p.kijk())), punt = p => p.stand.quiz.punten || { punten: 0, goed: 0 };   // null: niets ingestuurd
  klopt('je punten na afloop kloppen', standen.every(Boolean) && erin.every(p => punt(p).punten === totaal.get(p).punten && punt(p).goed === totaal.get(p).goed), erin.filter(p => punt(p).punten !== totaal.get(p).punten).length + ' anders');
  klopt('en ze stonden zo al in beeld', erin.every(p => p.spel.s.totaal === totaal.get(p).punten), erin.filter(p => p.spel.s.totaal !== totaal.get(p).punten).length + ' anders');
  klopt('woensdag ziet niemand een uitslag', erin.every(p => !p.stand.quiz.uitslag));

  // ---- donderdag 12:00: iedereen kijkt op hetzelfde moment ----
  await zet(-180000, -170000, -160000, -60000, -1); op = Date.now(); await Promise.all(erin.map(p => p.kijk())); const duur = Date.now() - op, uitslag = p => p.stand?.quiz.uitslag;
  klopt('iedereen ziet de uitslag', erin.every(p => uitslag(p)?.top.length === 5), `binnen ${duur} ms`);
  const kaal = p => JSON.stringify(uitslag(p).top.map(({ jij, ...x }) => x)); klopt('en allemaal dezelfde top 5', new Set(erin.map(kaal)).size === 1);
  const speelde = erin.filter(p => rijen.some(r => r.wie === wie.get(p))), beter = (a, b) => { const x = totaal.get(a), y = totaal.get(b); return y.punten - x.punten || y.goed - x.goed || x.ms - y.ms };
  klopt('op volgorde van punten, dan goed, dan tijd', speelde.every(p => speelde.every(q => beter(p, q) >= 0 || uitslag(p).plek < uitslag(q).plek)));
  klopt('er is één winnaar, met één prijs', (await base.db.query('select count(*)::int as n from intern.quiz_prijzen')).rows[0].n === 1);
  klopt('geen fouten in de database', !base.fouten.length, [...new Set(base.fouten)].join(' | '));
  const per = new Map(); for (const l of roepjes) per.set(l[0], [...(per.get(l[0]) || []), l[1]]);
  console.log('    in de database: ' + [...per].map(([naam, t]) => `${naam} ${t.length}× (${(t.reduce((a, b) => a + b, 0) / t.length).toFixed(1)} ms)`).join(', '));
  await base.sluit();
}

// ---------- 2. tegen het testproject ----------
async function opHetTestproject() {
  const { url, key, ref } = PROJECTEN.test; if (ref !== 'ozdkidllkamoddzpiedu') throw new Error('Weigert: alleen op het testproject.');
  const env = process.env, accounts = [...'ABCDEFGHIJ'].filter(l => env[`KB_${l}_EMAIL`] && env[`KB_${l}_WW`]); if (!accounts.length) throw new Error('Geef KB_A_EMAIL en KB_A_WW mee.');
  const tijden = {}, fouten = {};
  const haal = async (invoer, opties) => {
    const naam = String(invoer?.url || invoer).split('/').pop().split('?')[0], van = Date.now();
    const stop = AbortSignal.timeout(limietVoor(String(invoer?.url || invoer), opties?.method));
    try { const r = await fetch(invoer, { ...opties, signal: stop }); (tijden[naam] ??= []).push(Date.now() - van); if (r.status >= 500 || r.status === 429) fouten[`${naam} ${r.status}`] = (fouten[`${naam} ${r.status}`] || 0) + 1; return r }
    catch (e) { fouten[`${naam} ${e.name}`] = (fouten[`${naam} ${e.name}`] || 0) + 1; throw e }
  };
  const bronnen = [];
  for (const l of accounts) {
    const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: haal }, db: { retry: false } });
    const { error } = await client.auth.signInWithPassword({ email: env[`KB_${l}_EMAIL`], password: env[`KB_${l}_WW`] }); if (error) throw new Error(`Inloggen met account ${l} lukt niet: ${error.message}`);
    bronnen.push({ client, foutSoort });
  }
  const spelers = Array.from({ length: N }, (_, i) => speler(bronnen[i % bronnen.length], { scheef: tussen(-20e3, 20e3) }));
  await Promise.all(spelers.map(p => p.kijk())); const q = spelers[0].stand?.quiz;
  if (!spelers.every(p => p.stand?.quiz?.meedoen)) throw new Error('Niet elk account doet mee aan de quiz van deze week.');
  const over = q.startOp - spelers[0].klok.nu(); if (over < 0 || over > 15 * 60e3) throw new Error(`De quiz begint niet binnen een kwartier (${Math.round(over / 60e3)} minuten).`);
  console.log(`${N} spelers op ${bronnen.length} accounts. De quiz begint over ${Math.round(over / 1000)} seconden.\n`);
  await speelSamen(spelers, Array.from({ length: VRAGEN }, (_, i) => i + 1));
  await slaap(Math.max(0, eindVan(q) - spelers[0].klok.nu()) + 500); await Promise.all(spelers.map(p => p.kijk()));
  const anders = spelers.filter(p => (p.stand?.quiz.punten?.punten ?? 0) !== p.spel.s.totaal).length; klopt('je punten na afloop zijn wat er in beeld stond', !anders, anders + ' anders');
  klopt('geen storingen bij de server', !Object.keys(fouten).length, Object.entries(fouten).map(([w, n]) => `${w}: ${n}×`).join(', '));
  for (const [naam, t] of Object.entries(tijden)) console.log(`    ${naam} ${t.length}×: ${maten(t)}`);
}

setTimeout(() => { console.log('\nDuurt te lang, gestopt.'); process.exit(1) }, opTest ? 20 * 60e3 : 170e3).unref();
try { await (opTest ? opHetTestproject() : opDezeMac()) } catch (e) { console.log('MIS ' + (e.stack || e)); mis.push(String(e.message)) }
console.log(mis.length ? `\n${mis.length} mis` : '\nAlles goed'); process.exit(mis.length ? 1 : 0);
