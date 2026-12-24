// De filmquiz door de hele keten: twee mensen in een echte browser (een telefoon en een laptop) en vijf meespelers die niemand ziet, tegen de echte
// database op deze Mac (echtebase.mjs: alle migraties, rechten en regels). Opgeven, spelen, punten, de uitslag en het gesprek met de winnaar.
// Niemand hoeft op woensdag 20:00 te wachten: de proef zet de tijden van de week steeds vlak om nu heen.
// node tools/rooktest/quiz.mjs <url van een dev-server> <map met pglite, zie tools/db-lokaal.mjs> [--foto=<map>]      Duurt ongeveer een minuut. Exit 1 als er iets niet klopt.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { startChrome, LAURA, SAM, sleep } from './tabbladen-chrome.mjs';
import { klaarzetten } from './breed-schermen.mjs';
import { maakBase } from './echtebase.mjs';

const args = process.argv.slice(2), [url, map] = args.filter(a => !a.startsWith('--')), fotos = (args.find(a => a.startsWith('--foto=')) || '').split('=')[1];
if (!url || !map) { console.log('Gebruik: node tools/rooktest/quiz.mjs http://localhost:5173/ <map met pglite>'); process.exit(1) }
if (fotos) mkdirSync(resolve(fotos), { recursive: true });
const mis = [], klopt = (wat, echt, moet) => { const goed = JSON.stringify(echt) === JSON.stringify(moet); console.log(`${goed ? 'ok ' : 'MIS'} ${wat}${goed ? '' : `: ${JSON.stringify(echt)}, verwacht ${JSON.stringify(moet)}`}`); if (!goed) mis.push(wat) };
const VLAGGEN = [...['vrienden', 'chat', 'groepen', 'melden', 'reviews', 'quiz', 'quizBeheer', 'goud'].map(naam => ({ naam, aan: true })), ...['vriendenDemo', 'quizDemo', 'ontdekBekend', 'ontdekDemo'].map(naam => ({ naam, aan: false }))];
const nr = n => '00000000-0000-4000-8000-0000000001' + String(n).padStart(2, '0'), BAAS = { id: nr(0), email: 'baas@example.com' }, BOTS = [1, 2, 3, 4, 5].map(nr);
const VRAGEN = Array.from({ length: 15 }, (_, i) => ({ vraag: `Vraag ${i + 1}: wat is ${i + 1} plus 1?`, antwoorden: [i + 2, i + 12, i + 22, i + 32].map(String), goed: i % 4 + 1, film_id: 603 }));
VRAGEN.forEach(v => { const a = v.antwoorden; [a[0], a[v.goed - 1]] = [a[v.goed - 1], a[0]] });   // het goede antwoord op zijn eigen plek
const goedVan = vraag => String(+/Vraag (\d+)/.exec(vraag)[1] + 1);

const [base, chrome] = await Promise.all([maakBase(map), startChrome(url, {})]);
const stop = async code => { await chrome.sluit(); await base.sluit(); process.exit(code) };
setTimeout(() => { console.log('\nTOTALE TIMEOUT (170 s), gestopt.'); stop(1) }, 170e3).unref();

try {
  // ---- de wereld ----
  await base.mens(LAURA.id, { naam: 'laura', weergavenaam: 'Laura', films: 60 }); await base.mens(SAM.id, { naam: 'sam', weergavenaam: 'Sam', films: 55 }); await base.mens(BAAS.id, { naam: 'debaas', weergavenaam: 'De baas' });
  for (const [i, b] of BOTS.entries()) await base.mens(b, { naam: 'speler' + i, weergavenaam: 'Speler ' + i, films: 50 });
  await base.db.query('insert into intern.beheerders (user_id) values ($1)', [BAAS.id]);
  const beheer = await base.roep(BAAS.id, 'quiz_zet_aan', { aan: true }), week = beheer.weken.find(w => Date.parse(w.open_op) > Date.now());
  await base.roep(BAAS.id, 'quiz_zet', { quiz: week.id, genre: 'sciencefiction', films: [603, 157336], vragen: VRAGEN });
  /** De week zo zetten dat vraag 1 over (of al) zoveel seconden begint; de rest schuift mee. open: aanmelden kan nog. */
  const zet = (sec, { open = false, uitslag = 3600 } = {}) => base.db.query(`update intern.quizzen q set open_op = s.op - interval '2 days', dicht_op = case when $3 then now() + interval '1 hour' else s.op - interval '1 day' end,
    films_op = case when $3 then now() + interval '90 minutes' else s.op - interval '12 hours' end, start_op = s.op, uitslag_op = s.op + $4 * interval '1 second', sluit_op = s.op + interval '2 days' from (select now() + $2 * interval '1 second' as op) s where q.id = $1`, [week.id, sec, open, uitslag]);
  await zet(7200, { open: true, uitslag: 90000 });

  // ---- twee mensen openen de quiz en geven zich op ----
  const [tel, lap] = await Promise.all([chrome.opstelling({ account: LAURA, een: true, films: true, base, vlaggen: VLAGGEN }), chrome.opstelling({ account: SAM, een: true, films: true, base, vlaggen: VLAGGEN })]);
  await Promise.all([klaarzetten(tel, 'telefoon'), klaarzetten(lap, 'laptop')]);
  const beide = fn => Promise.all([fn(tel, 'telefoon'), fn(lap, 'laptop')]);
  const wacht = async (o, wat, c, hooguit = 12e3) => { for (let i = 0; i < hooguit / 50; i++) { if (await o.A.ev(`return !!(${c})`)) return true; await sleep(50) } klopt(wat, 'kwam niet', true); return false };
  const plaat = async (o, naam) => { if (fotos) writeFileSync(resolve(fotos, naam + '.webp'), Buffer.from((await o.A.doe('Page.captureScreenshot', { format: 'webp', quality: 72 })).data, 'base64')) };
  const wie = m => (m === 'telefoon' ? LAURA : SAM).id, meedoen = async m => (await base.roep(wie(m), 'quiz_stand')).quiz.meedoen, tik = (o, act) => o.A.ev(`click('[data-act="${act}"]')`);
  const staatErin = (o, m, wat) => wacht(o, `${m}: '${wat}'`, `document.querySelector('.qstand')?.textContent.includes(${JSON.stringify(wat)})`);
  await beide(async (o, m) => {
    await o.A.ev(`__kb.navigate('quiz')`); if (!await wacht(o, m + ': de knop om mee te doen', `document.querySelector('[data-act="quizDoeMee"]')`)) return; await sleep(600); await plaat(o, m + '-1-pagina');
    await tik(o, 'quizDoeMee'); await wacht(o, m + ': het venster met het vinkje', `document.querySelector('#q-akkoord')`);
    await tik(o, 'quizMeeJa'); await sleep(400); klopt(m + ': zonder vinkje doe je niet mee', await meedoen(m), false);
    await o.A.ev(`click('#q-akkoord')`); await sleep(300); await plaat(o, m + '-1b-vinkje'); await tik(o, 'quizMeeJa');
    await staatErin(o, m, 'Je doet mee'); klopt(m + ': meedoen', await meedoen(m), true);
  });
  await tik(tel, 'quizAfmelden'); await sleep(900); klopt('telefoon: één tik meldt je nog niet af', await meedoen('telefoon'), true); await tik(tel, 'quizAfmelden');
  await wacht(tel, 'telefoon: afgemeld', `document.querySelector('[data-act="quizDoeMee"]')`); klopt('telefoon: afgemeld', await meedoen('telefoon'), false);
  await tik(tel, 'quizDoeMee'); await staatErin(tel, 'telefoon', 'Je doet mee'); klopt('telefoon: de tweede keer is één tik genoeg', await meedoen('telefoon'), true);
  for (const b of BOTS) await base.roep(b, 'quiz_meedoen', { quiz: week.id, akkoord: true });
  klopt('zeven aanmeldingen', (await base.roep(LAURA.id, 'quiz_stand')).quiz.bezet, 7);

  // ---- spelen: de laatste twee vragen, dus ze komen te laat binnen ----
  await zet(-13 * 15 + 7);
  await beide(async o => { await o.A.ev(`(await import('/src/features/quiz/bron.js')).bron().kijk({opnieuw:true});await w(400);__kb.navigate('tab',{id:'sociaal'});await w(200);__kb.navigate('quiz')`) });
  await beide(async (o, m) => { await wacht(o, m + ': de knop om te spelen', `document.querySelector('[data-act="quizSpeel"]')`); await o.A.ev(`click('[data-act="quizSpeel"]')`); await wacht(o, m + ': de laag', `document.querySelector('.qspel')`) });
  for (const v of [14, 15]) {
    await beide(async (o, m) => {
      if (!await wacht(o, `${m}: vraag ${v}`, `document.querySelector('.qvraag')?.textContent.startsWith('Vraag ${v}:')&&document.querySelectorAll('.qantw').length===4`, 20e3)) return;
      const s = await o.A.ev(`return {vraag:document.querySelector('.qvraag').textContent,antw:[...document.querySelectorAll('.qantw')].map(b=>b.querySelector('span').textContent)}`), g = s.antw.indexOf(goedVan(s.vraag)) + 1;
      await sleep(m === 'laptop' ? 300 : 1500); await o.A.ev(`click('[data-quiz-kies="${m === 'telefoon' && v === 15 ? g % 4 + 1 : g}"]')`); if (v === 14) await plaat(o, m + '-2-gekozen');
    });
    for (const [i, b] of BOTS.entries()) { const d = await base.roep(b, 'quiz_vraag', { quiz: week.id, nr: v }); await base.roep(b, 'quiz_antwoord', { quiz: week.id, nr: v, keuze: i < 3 ? d.antwoorden.indexOf(goedVan(d.vraag)) + 1 : 1, weg: false }) }
  }
  await beide(async (o, m) => { await wacht(o, m + ': het einde', `document.querySelector('.qspel')?.dataset.deel==='na'`, 20e3); await sleep(1500); await plaat(o, m + '-3-einde') });
  klopt('laura: een goed', (await base.roep(LAURA.id, 'quiz_stand')).quiz.punten?.goed, 1); klopt('sam: twee goed', (await base.roep(SAM.id, 'quiz_stand')).quiz.punten?.goed, 2);
  klopt('nog geen uitslag', (await base.roep(SAM.id, 'quiz_stand')).quiz.uitslag, null);

  // ---- de uitslag ----
  await base.db.query(`update intern.quizzen q set open_op = q.open_op - s.d, dicht_op = q.dicht_op - s.d, films_op = q.films_op - s.d, start_op = q.start_op - s.d, uitslag_op = q.uitslag_op - s.d, sluit_op = q.sluit_op - s.d
    from (select uitslag_op - now() + interval '1 second' as d from intern.quizzen where id = $1) s where q.id = $1`, [week.id]); await base.db.query('select intern.quiz_werk()');
  const uitslag = (await base.roep(SAM.id, 'quiz_stand')).quiz.uitslag; klopt('sam staat op 1', [uitslag.plek, uitslag.top[0].gebruikersnaam], [1, 'sam']); klopt('zeven speelden', uitslag.van, 7);
  const prijs = (await base.roep(SAM.id, 'quiz_stand')).prijs; klopt('sam heeft de kaartjes', prijs?.stand, 'invullen');
  klopt('de mails', (await base.db.query('select soort from intern.quiz_mails order by soort')).rows.map(r => r.soort), ['gewonnen']);

  for (const [m, o] of [['telefoon', tel], ['laptop', lap]]) klopt(m + ': geen fouten in de browser', o.A.fouten.filter(f => !/preload/.test(f)), []);
  klopt('geen fouten in de database', [...new Set(base.fouten)], []);
  const duur = new Map(); for (const l of base.log) { const d = duur.get(l.pad) || [0, 0, 0]; duur.set(l.pad, [d[0] + 1, d[1] + l.ms, Math.max(d[2], l.ms)]) }
  console.log('\nVerzoeken: ' + [...duur].sort((a, b) => b[1][0] - a[1][0]).slice(0, 14).map(([p, [n, som, top]]) => `${p.replace('rpc/', '')} ${n}× (${(som / n).toFixed(1)} ms, hooguit ${top.toFixed(0)})`).join(', '));
} catch (e) { console.log('MIS ' + (e.stack || e) + '\nDatabase: ' + (base.fouten.join('\n') || 'geen fouten') + '\nLaatste verzoeken: ' + base.log.slice(-12).map(l => l.pad + ' ' + l.status).join(', ')); mis.push(String(e.message)) }
console.log(mis.length ? `\n${mis.length} mis` : '\nAlles goed'); await stop(mis.length ? 1 : 0);
