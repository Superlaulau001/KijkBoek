// Doet de nagebootste server van het quizbeheer (test/hulp/nepquizbeheer.js) precies hetzelfde als de echte database? En zegt het scherm van tevoren goed wat
// er kan (features/quizbeheer/taken.js)? Dit script leeft een half jaar aan quizweken na, met steeds iets willekeurigs: mensen doen mee, bedenken zich, spelen,
// winnen, schrijven en verwijderen hun account, en de beheerder zet klaar, verzet, zegt af, sluit uit, stuurt en geeft door. Alles gebeurt op allebei, door de
// koppeling van de app (core/gedeeld/quizbeheer.js), en elk antwoord wordt vergeleken. De echte is PGlite met alle migraties; de klok zetten we zelf.
//   node tools/rooktest/quizbeheer-gelijk.mjs <map met pglite, zie tools/db-lokaal.mjs> [--stappen=1500] [--begin=1]      Exit 1 bij een verschil.
// Anders beginnen (--begin=2, 3, …) is een ander half jaar. 1500 stappen duren ongeveer een kwart minuut.
import { ams, nepQuizBeheer, voorbeeldVraag } from '../../test/hulp/nepquizbeheer.js';
import { maakBase } from './echtebase.mjs';

const args = process.argv.slice(2), map = args.find(a => !a.startsWith('--'));
const getal = (naam, anders) => +(args.find(a => a.startsWith(`--${naam}=`))?.split('=')[1] ?? anders);
if (!map) { console.log('Gebruik: node tools/rooktest/quizbeheer-gelijk.mjs <map met pglite>'); process.exit(1) }
const STAPPEN = getal('stappen', 1500), UUR = 3_600_000, DAG = 24 * UUR; let zaad = getal('begin', 1);
/** Willekeurig, maar met hetzelfde begin steeds hetzelfde: dan is een verschil na te spelen. */
const gooi = () => ((zaad = (zaad * 1103515245 + 12345) % 2147483648) / 2147483648);
const kies = l => l[Math.floor(gooi() * l.length)], kans = p => gooi() < p, tussen = (a, b) => a + Math.floor(gooi() * (b - a + 1));

// ---------- twee servers met dezelfde klok ----------
const id = n => '00000000-0000-4000-8000-0000000002' + String(n).padStart(2, '0'), BAAS = id(0);
let nu = ams('2027-01-13', '10:00');
const base = await maakBase(map), { db } = base, rij = async (sql, p) => (await db.query(sql, p)).rows[0];
const { mem } = await import('../../test/hulp/browser.js');   // pas nu: met een document erbij denkt PGlite dat het in een browser draait
/** De klok van de echte database: now() en clock_timestamp() kijken eerst of wij een tijd gezet hebben. */
await db.exec('set allow_system_table_mods = on');
for (const [f, anders] of [['now', 'transaction_timestamp'], ['clock_timestamp', 'statement_timestamp']]) {
  await db.exec(`create or replace function pg_catalog.${f}() returns timestamptz language sql stable parallel safe
    as $f$select coalesce(nullif(current_setting('nep.nu', true), '')::timestamptz, ${anders}())$f$`);
}
const zetKlok = ms => { nu = ms; return db.query(`select set_config('nep.nu', $1, false)`, [new Date(ms).toISOString()]) };
await zetKlok(nu);
const { minimum } = await rij('select intern.quiz_minimum() as minimum'), s = nepQuizBeheer({ nu: () => nu, minimum }); s.aan = false;
const echteClient = { rpc: async (naam, a = {}) => {
  try { return { data: await base.roep(BAAS, naam, a), error: null } }
  catch (e) {
    if (e.code !== 'P0001') console.log(`  de database: ${naam}: ${e.code} ${e.message}`);
    return { data: null, error: { code: e.code, message: e.message } };
  }
} };
mem.set('kb-account', JSON.stringify({ id: BAAS, email: 'baas@example.com' }));
const { zetClientVoorTest } = await import('../../src/core/auth/supabase.js'), app = await import('../../src/core/gedeeld/quizbeheer.js');
const K = await import('../../src/features/quizbeheer/taken.js'), { eindVan } = await import('../../src/features/quiz/klok.js');

// ---------- vergelijken ----------
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[0-9a-f]{4}-[0-9a-f]{12}/g;
/** Elke server heeft eigen id's: die krijgen een nummer op volgorde van binnenkomst. */
const nummers = () => { const m = new Map(); return tekst => tekst.replace(UUID, u => m.get(u) || m.set(u, `#${m.size}`).get(u)) };
const naam = { echt: nummers(), nep: nummers() }, client = { echt: echteClient, nep: s.client };
let vorige = '', stap = 0; const telling = new Map();
const tel = (wat, r) => { const k = wat + ' ' + (r.ok ? 'ok' : r.fout); telling.set(k, (telling.get(k) || 0) + 1) };
async function klaar(code) { await base.sluit(); process.exit(code) }
/** Waar twee antwoorden verschillen: ['spelers.0.plek: 1 en 2'] */
function verschil(a, b, pad = '') {
  if (JSON.stringify(a) === JSON.stringify(b)) return [];
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return [`${pad}: ${JSON.stringify(a)} en ${JSON.stringify(b)}`];
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap(k => verschil(a[k], b[k], pad ? pad + '.' + k : k));
}
async function mislukt(wat, regels) {
  console.log(`MIS bij stap ${stap}, ${new Date(nu).toISOString()} (--begin=${getal('begin', 1)})\n  ervoor: ${vorige}\n  nu: ${wat}`);
  console.log('  ' + regels.slice(0, 12).join('\n  ')); await klaar(1);
}
/** fn(kant) op allebei, en vergelijken wat de app ervan maakt. kant: 'echt' of 'nep'. → het antwoord van de echte */
async function allebei(wat, fn) {
  const uit = {}, net = {};
  for (const kant of ['echt', 'nep']) {
    zetClientVoorTest(client[kant]); uit[kant] = await fn(kant); net[kant] = JSON.parse(naam[kant](JSON.stringify(uit[kant])));
  }
  const anders = verschil(net.echt, net.nep); if (anders.length) await mislukt(wat, ['de database en de nagebootste server verschillen:', ...anders]);
  return uit.echt;
}
/** Wat het scherm van tevoren zegt tegenover wat de server deed. */
async function voorspel(wat, zegt, echt) {
  if (zegt !== echt) await mislukt(wat, [`het scherm zegt ${JSON.stringify(zegt)}, de server ${JSON.stringify(echt)}`]);
}

// ---------- mensen ----------
const NAMEN = ['ali', 'bob', 'cas', 'daan', 'eva', 'fien', 'gijs', 'hugo', 'isa', 'job'], hoofd = n => n[0].toUpperCase() + n.slice(1);
const mensen = new Map(); let teller = 0;   // naam → id
async function erbij(n) { const u = id(++teller); await base.mens(u, { naam: n, weergavenaam: hoofd(n), films: 50 }); mensen.set(n, u) }
await base.mens(BAAS, { naam: 'debaas', weergavenaam: 'De baas' }); await db.query('insert into intern.beheerders (user_id) values ($1)', [BAAS]);
for (const n of NAMEN) await erbij(n);

// ---------- de stand, van allebei ----------
let beheer = null, nepWeek = null; const heel = new Map();
const weekEcht = i => beheer.weken[i], idVan = (kant, i) => (kant === 'echt' ? beheer.weken[i].id : nepWeek(i).id);
async function lees() {
  beheer = (await allebei('het overzicht', () => app.haalBeheer())).beheer; heel.clear();
  nepWeek = i => s.weken.find(w => w.maandag === beheer.weken[i].maandag);
  for (const [i, q] of beheer.weken.entries()) {
    if (nu >= q.openOp - DAG) heel.set(i, await allebei('week ' + q.maandag, kant => app.haalWeek(idVan(kant, i))));
  }
}
/** Iets doen aan week i, en de hele stand opnieuw naast elkaar leggen. */
async function doe(wat, i, fn) { const r = await allebei(`${wat}, week ${weekEcht(i)?.maandag}`, kant => fn(idVan(kant, i), kant)); tel(wat, r); return r }
/** De klok vooruit. De taak van elke vijf minuten draait op de server; de nagebootste doet dan hetzelfde. */
async function verder(ms) {
  await zetKlok(ms); await db.query('select intern.quiz_werk()'); if (s.aan) s.zetKlaar(); s.weken.forEach(s.bij);
}

// ---------- wat de spelers doen ----------
/** Een speler roept de echte server aan. → {ok} of {fout} */
const alsSpeler = (u, functie, a) => base.roep(u, functie, a).then(() => ({ ok: true }), e => ({ fout: e.message }));
async function doeMee(i) {
  const w = nepWeek(i), nieuw = [...mensen].filter(([n]) => !w.deelnemers.some(d => d.gebruikersnaam === n));
  for (const [n, u] of nieuw) {
    if (!kans(.75)) continue; await zetKlok(nu + 1000);
    const r = await alsSpeler(u, 'quiz_meedoen', { quiz: weekEcht(i).id, akkoord: true }); tel('meedoen', r);
    if (r.ok) s.erbij(w, [[n, hoofd(n), null]]);
  }
}
/** Iemand bedenkt zich, en soms zoveel mensen dat het er te weinig worden. Tot de start zijn ze dan helemaal weg; daarna alleen uit de groep. */
async function meldAf(i) {
  const w = nepWeek(i), er = w.deelnemers.filter(x => !x.reden), n = kans(.5) ? er.length - minimum + 1 : 1;
  for (const d of er.slice(0, Math.max(1, n))) {
    const r = await alsSpeler(mensen.get(d.gebruikersnaam), 'quiz_afmelden', { quiz: weekEcht(i).id }); tel('afmelden', r);
    if (r.ok && nu < w.start_op) w.deelnemers = w.deelnemers.filter(x => x !== d);
  }
}
/** Iedereen antwoordt tot de vraag die nu loopt; een enkeling is laat, gaat uit de app of komt niet opdagen. Soms ziet iemand ook de vraag erna nog. */
async function speel(i) {
  const w = nepWeek(i), q = weekEcht(i), tot = Math.min(15, Math.floor((nu - q.startOp) / 15000));
  let gezien = 0;
  for (const d of w.deelnemers) {
    if (d.reden || kans(.15)) continue; const goed = .3 + gooi() * .6; gezien = tot;
    for (let nr = d.antwoorden.length + 1; nr <= tot; nr++) {
      const v = w.vragen[nr - 1], weg = kans(.05), keuze = weg ? null : kans(goed) ? v.goed : v.goed % 4 + 1, ms = tussen(300, 10000);
      await db.query('insert into intern.quiz_antwoorden (quiz_id, user_id, nr, keuze, ms, weg) values ($1, $2, $3, $4, $5, $6)',
        [q.id, mensen.get(d.gebruikersnaam), nr, keuze, ms, weg]);
      d.antwoorden.push({ nr, raak: keuze === v.goed, ms, weg, keuze: !weg });
    }
  }
  if (gezien && gezien < 15 && kans(.5)) gezien++;
  await db.query('update intern.quiz_vragen set gezien_op = coalesce(gezien_op, now()) where quiz_id = $1 and nr <= $2', [q.id, gezien]);
  w.vragen.forEach(v => { v.gezien ||= v.nr <= gezien });
}
async function winnaarDoet(i) {
  const d = heel.get(i), w = nepWeek(i), j = kans(.85) ? 0 : tussen(0, d.prijzen.length - 1), p = d.prijzen[j], u = mensen.get(p.gebruikersnaam);
  if (kans(.5)) {
    const tekst = `Berichtje ${stap}`, r = await alsSpeler(u, 'stuur', { id: crypto.randomUUID(), gesprek: p.gesprek, tekst });
    tel('winnaar schrijft', r); if (r.ok) s.schrijf(w, tekst, w.prijzen[j]); return;
  }
  const dag = new Date(nu + tussen(3, 40) * DAG).toISOString().slice(0, 10), film2 = kans(.5) ? 104 : null, bioscoop = 'Filmhuis De Hoek';
  const r = await alsSpeler(u, 'quiz_kaartje', { prijs: p.id, film: 103, bioscoop, dag, dagdeel: 'avond', film2 });
  tel('winnaar vult in', r); if (r.ok) Object.assign(w.prijzen[j], { film_id: 103, film2_id: film2, bioscoop, dag, dagdeel: 'avond', ingevuld_op: nu });
}
async function accountWeg(n) {
  await db.query('delete from auth.users where id = $1', [mensen.get(n)]); mensen.delete(n); s.weken.forEach(w => s.accountWeg(w, n));
  tel('account weg', { ok: true }); await erbij(n + 'x');   // een nieuw iemand, zodat er genoeg mensen blijven
}
async function schors(n, aan) {
  if (aan) await db.query('insert into intern.geschorst (user_id) values ($1) on conflict do nothing', [mensen.get(n)]);
  else await db.query('delete from intern.geschorst where user_id = $1', [mensen.get(n)]);
  for (const x of s.weken.flatMap(w => [...w.deelnemers, ...w.prijzen])) if (x.gebruikersnaam === n || x.wie === n) x.geschorst = aan;
  tel(aan ? 'geschorst' : 'niet meer geschorst', { ok: true });
  await db.query('select intern.quiz_werk()');   // een oude prijs die daardoor niet meer verstuurd hoeft te worden, gaat bij de volgende beurt van de taak weg
}

// ---------- wat de beheerder doet ----------
const lijst = n => Array.from({ length: n }, (_, k) => {
  const v = voorbeeldVraag(k + 1, { vraag: `Vraag ${k + 1} van stap ${stap}?` }); return { ...v, filmId: v.film_id };
});
/** Bij welke versie van de week de app keek, en of dat nog de nieuwste is: meestal wel, soms bewaarde een ander toestel er net iets tussendoor. */
const gekeken = q => { const versie = kies([q.versie, q.versie, q.versie, null, q.versie - 1, q.versie + 1]); return [versie, versie === null || versie === q.versie] };
/** Eén van de prijzen van een week, meestal die van nu, en hoe hij op allebei de servers heet. */
function eenPrijs(i, j) { const p = heel.get(i).prijzen[j]; return [p, kant => (kant === 'echt' ? p.id : nepWeek(i).prijzen[j].id)] }
const BEHEER = {
  async genre(i, q) {
    const genre = kies(beheer.genres), r = await doe('genre', i, x => app.zetWeek(x, { genre }));
    await voorspel('genre', K.magGenre(q, nu) || genre === q.genre, !!r.ok);
  },
  async kaartjes(i, q) {
    const wil = kans(.6), r = await doe('kaartjes', i, x => app.zetWeek(x, { kaartjes: wil }));
    await voorspel('kaartjes', K.magGenre(q, nu) || wil === q.kaartjes, !!r.ok);
  },
  async films(i, q) {
    const films = Array.from({ length: tussen(2, 8) }, (_, k) => 101 + k), [versie, nieuwste] = gekeken(q);
    const r = await doe('films', i, x => app.zetWeek(x, { films, versie })); await voorspel('films', K.magKlaarzetten(q, nu) && nieuwste, !!r.ok);
  },
  async vragen(i, q) {
    const vragen = lijst(kans(.8) ? 15 : tussen(1, 14)), [versie, nieuwste] = gekeken(q), r = await doe('vragen', i, x => app.zetWeek(x, { vragen, versie }));
    await voorspel('vragen', K.magKlaarzetten(q, nu) && nieuwste && !(K.laatsteUur(q, nu) && vragen.length < 15), !!r.ok);
  },
  async schrap(i, q) {
    if (!q.vragen) return; const nr = tussen(1, q.vragen), aan = kans(.7), r = await doe('schrap', i, x => app.schrap(x, nr, aan));
    await voorspel('schrap', K.magSchrappen(q, nu), !!r.ok);
  },
  async sluitUit(i) {
    const d = heel.get(i); if (!d?.spelers.length) return;
    const p = K.huidigePrijs(d), wint = x => x.gebruikersnaam === p?.gebruikersnaam, sp = (p && kans(.5) && d.spelers.find(wint)) || kies(d.spelers);
    const reden = sp.uitgesloten && kans(.8) ? null : kies(['Speelde vals.', 'Twee accounts.', ' ']);
    await doe((reden === null ? 'terugzetten' : 'uitsluiten') + (wint(sp) ? ' van de winnaar' : ''), i, x => app.sluitUit(x, sp.gebruikersnaam, reden));
  },
  async verzet(i, q) {
    const { weken, minimum } = beheer, start = kies([q.startOp + tussen(-2, 5) * DAG + tussen(-3, 2) * UUR, nu + tussen(1, 72) * UUR, nu + UUR / 2]);
    const zegt = K.keurStart(q, start, { nu, weken, d: heel.get(i) }), mag = K.magVerzetten(q, nu) || K.terugWeg(q, nu, minimum, weken) === 'verzet';
    const d = heel.get(i), na = nu >= q.startOp, over = d?.vragen.filter(v => !v.geschrapt && !(na && v.gezien)).length, wat = na ? 'verzetten na de start' : 'verzetten';
    const r = await doe(wat, i, x => app.verzet(x, K.tijdenBij(q, start, weken))); if (zegt === 'zelfde' || zegt === 'leeg') return;
    if (r.ok && K.alGezien(r.week, nu, r)) tel('nieuwe vragen nodig', r);
    if (mag && !zegt) await voorspel('verzetten', true, !!r.ok); if (mag && zegt === 'botst') await voorspel('verzetten', 'botst', r.fout);
    if (mag && !zegt && !q.afgezegd) await voorspel('verzetten, daarna', null, r.week.afgezegd);
    if (r.ok && d) await voorspel('vragen die na het verzetten nog meetellen', over, K.vragenKlaar(r.week, nu, r));
  },
  async zegAf(i, q) { const r = await doe('afzeggen', i, x => app.zegAf(x)); if (K.magAfzeggen(q, nu)) await voorspel('afzeggen', true, !!r.ok) },
  async terug(i, q) {
    if (!q.afgezegd) return; const zegt = K.terugWeg(q, nu, beheer.minimum, beheer.weken, heel.get(i));
    const r = await doe('laten doorgaan' + (q.geteld && q.bezet < beheer.minimum ? ', na afmeldingen' : ''), i, x => app.zegAf(x, false));
    await voorspel(`laten doorgaan (${zegt})`, zegt === 'door', !!r.ok && !r.week.afgezegd);
  },
  async doorgeven(i, q) {
    const d = heel.get(i); if (!q.uitslag || !d) return; const zegt = K.prijsStand(q, nu, d), naar = K.volgendeWinnaar(d);
    const waarom = zegt !== 'door' ? '' : !d.prijzen.length ? ', account weg' : K.winnaarEruit(d) ? ', eruit' : ', stil';
    const r = await doe(`doorgeven (${zegt}${waarom})`, i, x => app.geefDoor(x)); await voorspel(`doorgeven (${zegt})`, zegt === 'door', !!r.ok);
    if (r.ok) await voorspel('naar wie', naar.gebruikersnaam, r.prijzen[0].gebruikersnaam);
  },
  async stuur(i) {
    const d = heel.get(i); if (!d?.prijzen.length) return; const [, prijs] = eenPrijs(i, kans(.8) ? 0 : tussen(0, d.prijzen.length - 1)), beelden = kans(.4);
    const tekst = beelden && kans(.5) ? '' : kans(.3) ? 'Dag' : `Van Fillem ${stap}`, beeld = `00000000-0000-4000-8000-${String(stap).padStart(12, '0')}.png`;
    const pad = kant => `${prijs(kant)}/${beeld}`;
    if (beelden) {
      await db.query(`insert into storage.objects (bucket_id, name, owner_id) values ('kaartjes', $1, $2)`, [pad('echt'), BAAS]); s.bak[pad('nep')] = {};
    }
    await doe(beelden ? 'kaartjes sturen' : 'schrijven', i, (x, kant) => app.stuur(prijs(kant), tekst, beelden ? [pad(kant)] : null));
  },
  async heropen(i, q) {
    const d = heel.get(i); if (!d?.prijzen.length) return;
    const [p, prijs] = eenPrijs(i, 0), r = await doe('heropenen', i, (x, kant) => app.heropen(prijs(kant)));
    if (!K.winnaarEruit(d)) await voorspel('heropenen', p.stand === 'ingevuld' || (p.stand === 'voorbij' && !!q.prijs), !!r.ok);
  }
};

// ---------- een half jaar ----------
/** Wat er in een gewone week gebeurt, zodat er ook echt gespeeld en gewonnen wordt: [wat, hoe], of niets als er nu niets hoort. */
function gewoon(i, q) {
  const d = heel.get(i), dicht = nu >= q.dichtOp && nu < q.startOp;   // dicht: er is geteld, en wie zich nu nog afmeldt verandert daar niets aan
  if (q.afgezegd) return dicht && kans(.2) ? ['laten doorgaan', () => BEHEER.terug(i, q)] : null;
  if (dicht && kans(.2)) return q.bezet < beheer.minimum ? ['afzeggen', () => BEHEER.zegAf(i, q)] : ['afmelden', () => meldAf(i)];
  if (nu >= q.openOp && nu < q.dichtOp && beheer.aan && q.bezet < 7) return ['meedoen', () => doeMee(i)];
  if (nu < q.startOp && nu > q.startOp - 5 * DAG && q.vragen < 15) return ['vragen', () => BEHEER.vragen(i, q)];
  if (nu >= q.startOp + 15_000 && nu < q.uitslagOp && d && !d.spelers.some(x => x.gespeeld)) return ['spelen', () => speel(i)];
  return q.uitslag && d?.prijzen.length && kans(.3) ? ['de winnaar', () => winnaarDoet(i)] : null;
}
/** Het volgende moment: vaak precies op, vlak voor of vlak na een grens, want daar gaat het mis. */
function straks() {
  const grenzen = beheer.weken.flatMap(q => [
    q.openOp, q.dichtOp, q.filmsOp, q.startOp - UUR, q.startOp, q.startOp + 100_000, eindVan(q), q.uitslagOp, q.sluitOp
  ]);
  for (const d of heel.values()) for (const p of d.prijzen) grenzen.push(p.tot);
  const na = grenzen.filter(ms => ms > nu).sort((a, b) => a - b)[0] ?? nu + DAG;
  return kans(.7) ? Math.max(nu + 1000, na + kies([-1000, 0, 1000, 60_000, 90 * 60_000])) : nu + tussen(1, 9 * 60) * 60_000;
}
/** Eén stap: wat er hoort te gebeuren, de klok, iets met de mensen, of iets van de beheerder. → wat het was */
async function eenStap() {
  const inBeeld = q => nu > q.openOp - 9 * DAG && nu < q.sluitOp + 14 * DAG, om = beheer.weken.map((q, i) => i).filter(i => inBeeld(weekEcht(i)));
  const prijs = om.filter(i => heel.get(i)?.prijzen.length), i = prijs.length && kans(.45) ? kies(prijs) : kies(om.length ? om : [0]), q = weekEcht(i);
  const wat = gooi(), hoort = beheer.weken.map((x, j) => gewoon(j, x)).find(Boolean);
  if (hoort && kans(.75)) { await hoort[1](); return hoort[0] }
  if (nu >= q.openOp && nu < q.uitslagOp && !q.afgezegd && kans(.12)) { await meldAf(i); return `iemand meldt zich af, week ${q.maandag}` }
  if (wat < .3) { await verder(straks()); return 'de klok vooruit' }
  if (wat < (beheer.aan ? .31 : .4)) {
    const aan = !beheer.aan || kans(.3); tel(aan ? 'aan' : 'uit', await allebei('aan of uit', () => app.zetAan(aan))); return 'aan: ' + aan;
  }
  if (wat < .32) {
    const n = heel.get(i)?.prijzen[0]?.gebruikersnaam || kies([...mensen.keys()]); if (mensen.has(n)) await accountWeg(n); return `${n} verwijdert het account`;
  }
  if (wat < .34) { const n = kies([...mensen.keys()]), aan = kans(.35); await schors(n, aan); return `${n} geschorst: ${aan}` }
  const f = kies(Object.keys(BEHEER)); await BEHEER[f](i, q); return `${f}, week ${q.maandag}`;
}
const van = Date.now();
await allebei('aanzetten', () => app.zetAan(true)); await lees();
for (stap = 1; stap <= STAPPEN; stap++) { vorige = await eenStap(); await lees() }
const regels = [...telling].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, n]) => `${k} ${n}`), duur = ((Date.now() - van) / 1000).toFixed(0);
console.log(`Gelijk: ${STAPPEN} stappen, tot ${new Date(nu).toISOString().slice(0, 10)}, ${beheer.weken.length} weken in beeld (${duur} s)\n${regels.join(', ')}`);
await klaar(0);
