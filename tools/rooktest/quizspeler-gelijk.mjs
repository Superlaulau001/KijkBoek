// Zegt de quizpagina van een speler op elk moment van de week hetzelfde als de server? Dit script leeft een half jaar aan quizweken na op de echte database
// (PGlite met alle migraties), met een stuk of twaalf mensen die allemaal iets anders hebben: te weinig films, geen naam, net gewonnen, geschorst of eruit
// gehaald. Na elke stap kijkt het voor een paar van hen naar de kaart, de pagina en de herinneringen, en probeert het uit wat daar staat: is er een knop
// 'Doe mee', dan moet dat ook lukken, en staat er dat het niet kan, dan moet de server om dezelfde reden weigeren. Uitproberen wordt steeds teruggedraaid.
//   node tools/rooktest/quizspeler-gelijk.mjs <map met pglite, zie tools/db-lokaal.mjs> [--stappen=1200] [--begin=1]      Exit 1 bij een verschil.
// Anders beginnen (--begin=2, 3, …) is een ander half jaar. 1200 stappen duren ongeveer een halve minuut.
import { ams, voorbeeldVraag } from '../../test/hulp/nepquizbeheer.js';
import { maakBase } from './echtebase.mjs';
import { dobbel, eigenKlok } from './halfjaar.mjs';

const args = process.argv.slice(2), map = args.find(a => !a.startsWith('--')), getal = (naam, anders) => +(args.find(a => a.startsWith(`--${naam}=`))?.split('=')[1] ?? anders);
if (!map) { console.log('Gebruik: node tools/rooktest/quizspeler-gelijk.mjs <map met pglite>'); process.exit(1) }
const STAPPEN = getal('stappen', 1200), BEGIN = getal('begin', 1), UUR = 3_600_000, DAG = 24 * UUR, { gooi, kies, kans, tussen } = dobbel(BEGIN);

const base = await maakBase(map), { db } = base, rijen = async (sql, p) => (await db.query(sql, p)).rows, zetKlok = await eigenKlok(db);
await import('../../test/hulp/browser.js');   // pas nu: met een document erbij denkt PGlite dat het in een browser draait
const { addTexts, t } = await import('../../src/core/i18n/index.js'), { setSetting } = await import('../../src/core/settings.js');
for (const taal of ['nl', 'en']) addTexts(taal, (await import(`../../src/features/quiz/${taal}.json`, { with: { type: 'json' } })).default, 'quiz');
const Q = await import('../../src/core/gedeeld/quiz.js'), L = await import('../../src/features/quiz/logic.js'), P = await import('../../src/features/quiz/pagina.js');
const { MARGE, TIJD, beginVan, eindVan, faseVan, momentVan } = await import('../../src/features/quiz/klok.js'), { totKijk } = await import('../../src/features/quiz/ritme.js');
const { herinneringen } = await import('../../src/features/quiz/herinner.js'), { nieuweTijden } = await import('../../src/features/quizbeheer/tijd.js');

let nu = ams('2027-01-13', '10:00'), stap = 0, vorige = '', gedaan = 0;   // gedaan: hoe vaak er iets gebeurde dat niet door de klok kwam
const klokOp = ms => { nu = ms; return zetKlok(ms) }, telling = new Map(), tel = k => telling.set(k, (telling.get(k) || 0) + 1);
await klokOp(nu);
async function mis(wat, ...regels) {
  console.log(`MIS bij stap ${stap}, ${new Date(nu).toISOString()} (--begin=${BEGIN})\n  ervoor: ${vorige}\n  ${wat}\n  ${regels.join('\n  ')}`);
  await base.sluit(); process.exit(1);
}

// ---------- mensen ----------
const id = n => '00000000-0000-4000-8000-0000000003' + String(n).padStart(2, '0'), BAAS = id(0), hoofd = n => n[0].toUpperCase() + n.slice(1);
const mensen = [];   // {id, naam, films, oud: wat zijn app de vorige keer ophaalde}
async function erbij(naam, films = 50, profiel = true) {
  const p = { id: id(mensen.length + 1), naam, films, oud: null }; mensen.push(p);
  await base.mens(p.id, { naam: profiel ? naam : null, weergavenaam: hoofd(naam), films });
}
await base.mens(BAAS, { naam: 'debaas', weergavenaam: 'De baas', films: 60 }); await db.query('insert into intern.beheerders (user_id) values ($1)', [BAAS]);
mensen.push({ id: BAAS, naam: 'debaas', films: 60, oud: null });
for (const n of ['ali', 'bob', 'cas', 'daan', 'eva', 'fien', 'gijs', 'hugo', 'isa']) await erbij(n);
await erbij('weinig', 49); await erbij('naamloos', 55, false);
// een kleine zaal, zodat hij ook eens vol zit
await db.exec(`create or replace function intern.groep_max() returns int language sql immutable set search_path = '' as $$ select 8 $$`);
await db.query('select intern.quiz_zet_aan(true)').catch(() => base.roep(BAAS, 'quiz_zet_aan', { aan: true }));

const TERUG = new Error('teruggedraaid');
/** Iets uitproberen als iemand, en het daarna terugdraaien. wat: de aanroep met $1, $2, … → {uit: 'ok' of de foutsleutel, r} */
async function zou(wie, wat, p = []) {
  let uit = 'ok', r = null;
  try { await base.als(wie, async tx => { try { r = (await tx.query(`select public.${wat} as r`, p)).rows[0]?.r } catch (e) { uit = e.message } throw TERUG }) } catch (e) { if (e !== TERUG) throw e }
  return { uit, r };
}
/** Echt doen, als iemand. → true als het lukte */
const doe = (wie, functie, a) => base.roep(wie, functie, a).then(() => { gedaan++; tel(functie); return true }, e => { if (e.code !== 'P0001') throw e; tel(`${functie}: ${e.message}`); return false });
const TIJDEN = ['open', 'dicht', 'films', 'start', 'uitslag', 'sluit'];
/** Alle weken zoals ze in de database staan, met de tijden in ms. */
const weken = () => rijen(`select id, maandag::text, ${TIJDEN.map(k => `(extract(epoch from ${k}_op) * 1000)::float8 as ${k}`)}, afgezegd_om as afgezegd, winnaar,
  (select count(*)::int from intern.quiz_vragen v where v.quiz_id = q.id) as vragen,
  (select count(*)::int from intern.quiz_deelnemers d where d.quiz_id = q.id and d.uitgesloten_op is null) as bezet from intern.quizzen q order by maandag`);

// ---------- wat er gebeurt ----------
/** De klok vooruit. De taak van elke vijf minuten draait in het echt ook. */
async function verder(ms) { await klokOp(ms); await db.query('select intern.quiz_werk()') }
const lijst = n => Array.from({ length: n }, (_, i) => voorbeeldVraag(i + 1, { vraag: `Vraag ${i + 1} van stap ${stap}?` }));
const SPELERS = {
  async meedoen(w) { for (const p of mensen) if (kans(.6)) await doe(p.id, 'quiz_meedoen', { quiz: w.id, akkoord: true }) },
  async afmelden(w) { await doe(kies(mensen).id, 'quiz_afmelden', { quiz: w.id }) },
  /** Iedereen antwoordt tot de vraag die nu loopt. Een enkeling komt niet opdagen, en een ander heeft alles fout. */
  async spelen(w) {
    const tot = Math.min(15, Math.floor((nu - w.start) / 15_000)); if (nu < w.start || nu >= w.uitslag || !tot) return;
    for (const { user_id: u } of await rijen('select user_id from intern.quiz_deelnemers where quiz_id = $1', [w.id])) {
      if (kans(.2)) continue; const goed = kans(.2) ? 0 : .3 + gooi() * .6;
      await db.query(`insert into intern.quiz_antwoorden (quiz_id, user_id, nr, keuze, ms, weg)
        select $1, $2, v.nr, case when k.weg then null when k.raak < $3 then v.goed else v.goed % 4 + 1 end, 300 + floor(k.ms * 9700), k.weg
        from intern.quiz_vragen v join json_to_recordset($4) as k (nr int, raak float, ms float, weg boolean) on k.nr = v.nr where v.quiz_id = $1 on conflict do nothing`,
      [w.id, u, goed, JSON.stringify(Array.from({ length: tot }, (_, i) => ({ nr: i + 1, raak: gooi(), ms: gooi(), weg: kans(.05) })))]);
    }
    await db.query('update intern.quiz_vragen set gezien_op = now() where quiz_id = $1 and nr <= $2 and gezien_op is null', [w.id, tot]); gedaan++; tel('gespeeld');
  },
  async kaartje() {
    const [p] = await rijen('select id, winnaar from intern.quiz_prijzen where ingevuld_op is null and vervallen_op is null and winnaar is not null order by created_at desc limit 1');
    if (p) await doe(p.winnaar, 'quiz_kaartje', { prijs: p.id, film: 103, bioscoop: 'Filmhuis De Hoek', dag: new Date(nu + 5 * DAG).toISOString().slice(0, 10), dagdeel: 'avond' });
  }
};
const BEHEER = {
  async klaarzetten(w) { await doe(BAAS, 'quiz_zet', { quiz: w.id, films: [101, 102, 103, 104, 105], vragen: lijst(kans(.85) ? 15 : 7) }) },
  async proefronde(w) { await doe(BAAS, 'quiz_zet', { quiz: w.id, kaartjes: kans(.6) }) },
  async schrappen(w) { await doe(BAAS, 'quiz_schrap', { quiz: w.id, nr: tussen(1, 15), aan: kans(.8) }) },
  async uitsluiten(w) { await doe(BAAS, 'quiz_sluit_uit', { quiz: w.id, naam: kies(mensen).naam, reden: kans(.7) ? 'Speelde vals.' : null }) },
  async afzeggen(w) { await doe(BAAS, 'quiz_zeg_af', { quiz: w.id, af: w.afgezegd ? kans(.2) : kans(.5) }) },
  async verzetten(w, alle) {
    const start = kies([w.start + tussen(-2, 4) * DAG, nu + tussen(1, 60) * UUR]), volgende = Math.min(...alle.filter(x => x.open > w.open && !x.afgezegd).map(x => x.open), Infinity);
    const { startOp, uitslagOp, sluitOp } = nieuweTijden(start, volgende), iso = ms => new Date(ms).toISOString();
    await doe(BAAS, 'quiz_verzet', { quiz: w.id, tijden: { start_op: iso(startOp), uitslag_op: iso(uitslagOp), sluit_op: iso(sluitOp) } });
  },
  /** De winnaar van de laatste keer wordt uitgesloten, of zijn tijd is om: de kaartjes gaan naar de volgende. */
  async doorgeven() {
    const [p] = await rijen('select p.quiz_id as quiz, f.gebruikersnaam as naam from intern.quiz_prijzen p left join public.profielen f on f.user_id = p.winnaar where p.gestuurd_op is null order by p.created_at desc limit 1');
    if (!p) return; if (p.naam && kans(.6)) await doe(BAAS, 'quiz_sluit_uit', { quiz: p.quiz, naam: p.naam, reden: 'Speelde vals.' });
    await doe(BAAS, 'quiz_doorgeven', { quiz: p.quiz });
  },
  async schorsen() {
    const p = kies(mensen.slice(1)), aan = kans(.4); gedaan++; tel(aan ? 'geschorst' : 'niet meer geschorst');
    await db.query(aan ? 'insert into intern.geschorst (user_id) values ($1) on conflict do nothing' : 'delete from intern.geschorst where user_id = $1', [p.id]);
  },
  async uitEnAan() { if (kans(.3)) { await doe(BAAS, 'quiz_zet_aan', { aan: false }); if (kans(.8)) return } await doe(BAAS, 'quiz_zet_aan', { aan: true }) }
};
const inBeeld = w => nu > w.open - 2 * DAG && nu < w.sluit + 3 * DAG;
/** Het volgende moment: vaak precies op, vlak voor of vlak na een grens, want daar gaat het mis. */
function straks(alle) {
  const grenzen = alle.filter(inBeeld).flatMap(w => [
    w.open, w.dicht, w.films, w.start - UUR, w.start - UUR / 4, w.start, w.start + TIJD, w.start + TIJD + MARGE, w.start + 100_000, w.start + 225_000, w.uitslag, w.sluit
  ]);
  const na = grenzen.filter(ms => ms > nu).sort((a, b) => a - b)[0] ?? nu + DAG;
  return kans(.75) ? Math.max(nu + 1, na + kies([-1, 0, 1, 1000, 40_000, 20 * 60_000])) : nu + tussen(1, 5 * 60) * 60_000;
}
/** Eén stap. → wat het was */
async function eenStap() {
  const alle = await weken(), om = alle.filter(inBeeld), w = om.length ? kies(om) : alle[0], open = alle.find(x => !x.afgezegd && nu >= x.open && nu < x.dicht);
  if (open && kans(open.bezet < 6 ? .6 : .1)) { await SPELERS.meedoen(open); return 'meedoen' }
  const straksQuiz = alle.find(x => !x.afgezegd && nu < x.start && nu > x.open - DAG && x.vragen < 15);
  if (straksQuiz && kans(.35)) { await BEHEER.klaarzetten(straksQuiz); return 'klaarzetten' }
  const bezig = alle.find(x => !x.afgezegd && nu >= x.start + 15_000 && nu < x.uitslag); if (bezig && kans(.5)) { await SPELERS.spelen(bezig); return 'spelen' }
  if (kans(.75)) { await verder(straks(alle)); return 'de klok vooruit' }
  const vaak = ['schrappen', 'schrappen', 'uitsluiten', 'uitsluiten', 'uitsluiten', 'afzeggen', 'verzetten', 'doorgeven', 'doorgeven', 'schorsen', 'schorsen', 'proefronde'];
  const f = kans(.4) ? kies(Object.keys(SPELERS)) : kies([...vaak, kans(.3) ? 'uitEnAan' : 'klaarzetten']);
  await (SPELERS[f] || BEHEER[f])(w, alle); return `${f}, week ${w.maandag}`;
}

// ---------- kijken of het klopt ----------
/** Alle teksten in wat een scherm laat zien, en wat daar nooit in hoort. */
function keurTeksten(x, pad = '') {
  if (typeof x === 'string') return /undefined|NaN|\bnull\b|\{\w+\}|quiz\.\w|\binvalid\b| {2}|^\s|\s$|\.\.|Infinity/i.test(x) ? [`${pad}: '${x}'`] : [];
  return x && typeof x === 'object' ? Object.entries(x).flatMap(([k, v]) => keurTeksten(v, pad ? pad + '.' + k : k)) : typeof x === 'number' && !Number.isFinite(x) ? [`${pad}: ${x}`] : [];
}
/** Wat de kaart en de pagina laten zien met deze stand, op dit moment. */
function schermen(s, p) {
  const b = L.beeldVan(s, nu, p.films); if (b.stand !== 'ok') return { b, kaart: null, pagina: null };
  return { b, kaart: P.kaartVan(b, nu), pagina: P.paginaVan(b, nu, { web: false }) };
}
async function kijk(p) {
  const client = { rpc: (naam, a) => base.roep(p.id, naam, a).then(data => ({ data, error: null }), error => ({ data: null, error })) }, r = await Q.haalStand({ client });
  if (!r.ok) await mis(`${p.naam}: de stand ophalen lukt niet`, r.fout);
  const s = { ...r.stand, stand: 'ok', fout: null }, { b, kaart, pagina } = schermen(s, p), laat = (...x) => mis(p.naam + ':', ...x, 'stand: ' + JSON.stringify(s), 'pagina: ' + JSON.stringify(pagina));
  const gelijk = async (wat, scherm, server) => { tel(`${wat}: ${scherm}`); if (scherm !== server) await laat(`${wat}: het scherm zegt '${scherm}', de server '${server}'`) };

  // 1. wat de app nog had van de vorige keer: denkt hij dat er niets veranderde, en deed er niemand iets, dan moet dat ook zo zijn. Behalve wat pas na weken
  //    verloopt: de prijs (het gesprek met Fillem haalt hem zelf opnieuw op), en een quiz van een maand geleden
  const eerder = p.oud; p.oud = { s, gedaan };
  if (eerder && eerder.gedaan === gedaan && !eerder.s.quiz === !s.quiz) {
    const { quiz } = eerder.s, plek = quiz && faseVan(quiz, nu) === 'open' ? 'zaal' : 'lijst';   // waar de app niet om de zoveel seconden kijkt
    const stil = totKijk(eerder.s, nu, plek, () => 0) !== 0, was = schermen({ ...eerder.s, prijs: s.prijs }, p); tel('stand van eerder: ' + (stil ? 'nog goed' : 'verlopen'));
    if (stil && JSON.stringify([was.kaart, was.pagina]) !== JSON.stringify([kaart, pagina])) await laat('de app vindt zijn stand nog goed, maar het scherm hoort nu anders te zijn', 'was: ' + JSON.stringify(was.pagina));
  }
  //    En hoe oud zijn stand ook is (geen internet, of hij haalt zo pas op): wat er over jouw quiz staat, moet waar zijn. Weet hij het nog niet, dan zegt hij dat
  if (eerder && eerder.gedaan === gedaan && eerder.s.quiz?.meedoen && eerder.s.quiz.id === s.quiz?.id) {
    const { punten, uitslag } = s.quiz, oud = schermen({ ...eerder.s, prijs: s.prijs }, p), zegt = oud.pagina?.mee && oud.pagina.stand, klopt = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    if (zegt) {
      const fout = zegt.kop === t('quiz.pagina.erNiet') && punten ? 'dat je er niet bij was' : zegt.punten && !klopt(zegt.punten, punten) ? 'hoeveel punten je had'
        : oud.pagina.doek === 'winst' && pagina?.doek !== 'winst' ? 'dat je won' : zegt.kop === t('quiz.pagina.niemand') && uitslag?.top.length ? 'dat niemand punten had' : '';
      if (oud.b.komt) tel('met een stand van vroeger komt dit nog: ' + oud.b.komt);
      if (fout) await laat('met een stand van vroeger zegt hij ten onrechte ' + fout, 'was: ' + JSON.stringify(oud.pagina));
    }
  }
  const alle = await weken(), open = s.aan && alle.find(w => !w.afgezegd && nu >= w.open && nu < w.dicht); tel('scherm: ' + (b.stand === 'ok' ? b.fase : b.stand));
  if (!pagina) { if (open) await laat(`de groep van ${open.maandag} is open, maar er is geen scherm`); return }

  // 2. de teksten
  const raar = keurTeksten({ kaart, pagina: { ...pagina, q: null } }); if (raar.length) await laat('rare tekst', ...raar);
  if (pagina.week && pagina.week.filter(x => x.nu).length > 1) await laat('twee momenten van de week tegelijk');
  if (kaart && kaart.mee !== pagina.mee) await laat('de kaart en de pagina zijn het oneens over of je meedoet');

  // 3. opgeven en afmelden
  const knoppen = pagina.stand.knoppen.map(k => k.act), q = b.q;
  if (b.fase === 'open' && !b.erbij) await gelijk('opgeven', b.kan ?? 'ok', (await zou(p.id, 'quiz_meedoen(quiz := $1, akkoord := true)', [q.id])).uit);
  if (knoppen.includes('quizDoeMee') !== (b.fase === 'open' && !b.erbij && !b.kan)) await laat(`de knop 'Doe mee' klopt niet`);
  if (open && open.id !== q?.id) await laat(`de groep van ${open.maandag} is open, maar het scherm gaat over ${q?.maandag}`);
  if (pagina.stand.stil?.act === 'quizAfmelden') { const a = await zou(p.id, 'quiz_afmelden(quiz := $1)', [q.id]); await gelijk('afmelden', 'ok', a.uit); if (a.r.quiz.meedoen) await laat('na het afmelden doe je nog mee') }
  // de weken die nog komen: zegt de app nu al goed voor welke je je straks kunt opgeven?
  if (s.aan && kans(.25)) for (const v of s.volgende.slice(0, 2)) {
    const zegt = L.waaromNiet(s, { bezet: 0, uitgesloten: null, ...v }, p.films) ?? 'ok', toen = nu; await zetKlok(v.openOp);
    const { uit } = await zou(p.id, 'quiz_meedoen(quiz := $1, akkoord := true)', [v.id]); await zetKlok(toen); await gelijk('straks opgeven', zegt, uit);
  }

  // 4. spelen: de zaal gaat open en dicht wanneer de server dat ook vindt
  const m = q && momentVan(q, nu), loopt = q && b.mee && !q.afgezegd && nu >= q.startOp - UUR / 4 && nu < eindVan(q);
  if (b.zaal !== !!loopt || knoppen.includes('quizSpeel') !== !!loopt) await laat('de zaal hoort ' + (loopt ? 'open' : 'dicht') + ' te zijn');
  if (loopt) {
    await gelijk('vraag', { voor: 'te-vroeg', vraag: 'ok', uitkomst: 'te-laat' }[m.deel], (await zou(p.id, 'quiz_vraag(quiz := $1, nr := $2)', [q.id, m.nr])).uit);
    if (m.deel !== 'voor') await gelijk('antwoord', nu < beginVan(q, m.nr) + TIJD + MARGE ? 'ok' : 'te-laat', (await zou(p.id, 'quiz_antwoord(quiz := $1, nr := $2, keuze := 2)', [q.id, m.nr])).uit);
    if (m.deel !== 'voor') await gelijk('uitkomst', nu >= beginVan(q, m.nr) + TIJD + MARGE ? 'ok' : 'te-vroeg', (await zou(p.id, 'quiz_uitkomst(quiz := $1, nr := $2)', [q.id, m.nr])).uit);
  }

  // 5. je punten, je plek en wie er won
  if (b.mee && q.punten) {
    const { r: na } = await zou(p.id, 'quiz_uitkomst(quiz := $1, nr := 15)', [q.id]); tel('punten');
    if (na && (na.totaal !== q.punten.punten || na.aantal_goed !== q.punten.goed)) await laat(`na de laatste vraag had je ${na.totaal} punten`);
  }
  const u = b.mee && q.uitslag, w = q && alle.find(x => x.id === q.id);
  if (u) {
    if (u.top.some((x, i) => x.punten <= 0 || (i && x.punten > u.top[i - 1].punten) || x.plek !== i + 1)) await laat('de top 5 klopt niet');
    if (u.top.some(x => x.jij) !== (!!u.plek && u.plek <= 5 && q.punten.punten > 0)) await laat('jij staat niet goed in de top 5');
    tel(u.plek ? 'uitslag' : 'uitslag, er niet bij');
  }
  // Wie won, staat in de database bij de week; valt er niets te winnen, dan is het wie bovenaan staat. Op plek 1 staan zonder te winnen kan ook: dan viel de winnaar later weg
  const won = !!u?.plek && (q.kaartjes ? w.winnaar === p.id : u.plek === 1 && q.punten.punten > 0);
  if (pagina.mee && b.fase === 'uitslag' && !q.uitgesloten && (pagina.doek === 'winst') !== won) await laat(won ? 'je won, maar dat staat er niet' : 'het scherm zegt dat je won');
  if (pagina.doek === 'winst') tel('gewonnen'); else if (u?.plek === 1) tel(u.top.length ? 'op plek 1, maar niet gewonnen' : 'niemand had punten');

  // 6. de chat: open als je hem ziet
  if (knoppen.includes('quizChat')) {
    if ((await zou(p.id, 'berichten(gesprek := $1)', [q.gesprek])).uit !== 'ok') await laat('de chat gaat niet open');
    await gelijk('schrijven', s.mij.geschorst ? 'kan-niet-sturen' : 'ok', (await zou(p.id, 'stuur(id := gen_random_uuid(), gesprek := $1, tekst := $2)', [q.gesprek, 'Hoi'])).uit);
  }

  // 7. de kaartjes
  // Wie twee keer kaartjes heeft, ziet eerst wat nog ingevuld moet worden (en daarvan wat het eerst verloopt), en anders de laatste
  const { rows: prijzen } = await db.query(`select p.id, p.gesprek_id as gesprek, intern.quiz_prijs_stand(p) as stand, p.plek, p.tot from intern.quiz_prijzen p
    where winnaar = $1 order by created_at desc`, [p.id]);
  const prijs = prijzen.filter(x => x.stand === 'invullen').sort((a, b) => a.tot - b.tot)[0] || prijzen[0]; if (prijzen[1]) tel('twee prijzen');
  if (prijs) {
    await gelijk('kaartjes', s.prijs?.stand, prijs.stand); const dag = new Date(nu + 5 * DAG).toISOString().slice(0, 10);
    const { uit } = await zou(p.id, `quiz_kaartje(prijs := $1, film := 103, bioscoop := 'De Hoek', dag := $2, dagdeel := 'avond')`, [prijs.id, dag]);
    if ((pagina.prijs?.knop.label === t('quiz.pagina.knop.invullen')) !== (uit === 'ok')) await laat(`het kaartje invullen: de server zegt '${uit}'`);
    if (uit === 'ok' && (pagina.prijs.kop === t('quiz.pagina.prijs.invullen.kop')) !== (prijs.plek === 1)) await laat(`met plek ${prijs.plek} staat er '${pagina.prijs.kop}'`);
    if (uit === 'ok' && prijs.plek > 1) tel('kaartjes doorgekregen');
  } else if (pagina.prijs) await laat('er staat een prijs, maar je won niets');

  // 8. de herinneringen
  const klaar = herinneringen(s, nu, { opgeven: true, meedoen: true }) || [], magNiet = v => ['geschorst', 'beheerder', 'gewonnen'].includes(L.waaromNiet(s, { bezet: 0, uitgesloten: null, ...v }, p.films));
  if (new Set(klaar.map(x => x.id)).size !== klaar.length || klaar.some(x => x.op <= nu || keurTeksten(x).length)) await laat('de herinneringen kloppen niet', JSON.stringify(klaar));
  const kwartier = klaar.filter(x => s.volgende.some(v => v.openOp - UUR / 4 === x.op)).length, kan = s.volgende.filter(v => !magNiet(v) && v.openOp - UUR / 4 > nu).length;
  if (kwartier !== kan) await laat(`${kan} weken om je voor op te geven, maar ${kwartier} herinneringen een kwartier ervoor`, JSON.stringify(klaar));
  if (b.mee && !q.afgezegd && klaar.some(x => x.op === q.startOp - UUR / 4) !== (nu < q.startOp - UUR / 4)) await laat('de herinnering aan de quiz zelf klopt niet', JSON.stringify(klaar));
}

const van = Date.now(); await verder(nu);
for (stap = 1; stap <= STAPPEN; stap++) {
  vorige = await eenStap(); setSetting('taal', stap % 2 ? 'nl' : 'en');
  for (const p of new Set([kies(mensen), kies(mensen), kies(mensen)])) await kijk(p);
}
console.log(`Goed: ${STAPPEN} stappen, tot ${new Date(nu).toISOString().slice(0, 10)} (${((Date.now() - van) / 1000).toFixed(0)} s)\n${[...telling].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, n]) => `${k} ${n}`).join(', ')}`);
await base.sluit(); process.exit(0);
