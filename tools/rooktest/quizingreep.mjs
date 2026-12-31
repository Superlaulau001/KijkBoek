// De filmquiz spelen terwijl de beheerder ingrijpt: afzeggen, verzetten, iemand uitsluiten of een vraag schrappen, op het moment dat iemand naar die vraag kijkt.
// En als er iets anders tussenkomt: de klok van het toestel verspringt, het internet valt weg, of je gaat zelf weg.
// Een telefoon in een echte browser, met echte tikken, tegen de echte database op deze Mac (echtebase.mjs: alle migraties, rechten en regels).
// Wat er moet gebeuren: je leest wat er aan de hand is, je komt met één tik weg, en begint de quiz opnieuw, dan speel je gewoon weer mee.
// node tools/rooktest/quizingreep.mjs <url van een dev-server> <map met pglite, zie tools/db-lokaal.mjs> [--alleen=verzet] [--foto=<map>]      Duurt een minuut. Exit 1 als er iets niet klopt.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { startChrome, LAURA, sleep } from './tabbladen-chrome.mjs';
import { klaarzetten } from './breed-schermen.mjs';
import { maakBase } from './echtebase.mjs';

const args = process.argv.slice(2), [url, map] = args.filter(a => !a.startsWith('--')), optie = naam => (args.find(a => a.startsWith(`--${naam}=`)) || '').split('=')[1] || '';
if (!url || !map) { console.log('Gebruik: node tools/rooktest/quizingreep.mjs http://localhost:5173/ <map met pglite>'); process.exit(1) }
const fotos = optie('foto'); if (fotos) mkdirSync(resolve(fotos), { recursive: true });
const mis = [], klopt = (wat, echt, moet) => { const goed = JSON.stringify(echt) === JSON.stringify(moet); console.log(`${goed ? 'ok ' : 'MIS'} ${wat}${goed ? '' : `: ${JSON.stringify(echt)}, verwacht ${JSON.stringify(moet)}`}`); if (!goed) mis.push(wat) };
const VLAGGEN = [...['vrienden', 'chat', 'groepen', 'melden', 'reviews', 'quiz', 'quizBeheer', 'goud'].map(naam => ({ naam, aan: true })), ...['vriendenDemo', 'quizDemo', 'ontdekBekend', 'ontdekDemo'].map(naam => ({ naam, aan: false }))];
const nr = n => '00000000-0000-4000-8000-0000000001' + String(n).padStart(2, '0'), BAAS = nr(0), SPELERS = [LAURA.id, ...[1, 2, 3, 4].map(nr)];
const VRAGEN = Array.from({ length: 15 }, (_, i) => ({ vraag: `Vraag ${i + 1}: wat is ${i + 1} plus 1?`, antwoorden: [i + 2, i + 12, i + 22, i + 32].map(String), goed: 1, film_id: 603 })), REDEN = 'Je antwoordde te snel.';

const [base, chrome] = await Promise.all([maakBase(map), startChrome(url, {})]), stop = async code => { await chrome.sluit(); await base.sluit(); process.exit(code) };
setTimeout(() => { console.log('\nTOTALE TIMEOUT (110 s), gestopt.'); stop(1) }, 110e3).unref();

try {
  await base.mens(BAAS, { naam: 'debaas', weergavenaam: 'De baas' }); for (const [i, id] of SPELERS.entries()) await base.mens(id, { naam: i ? 'speler' + i : 'laura', weergavenaam: i ? 'Speler ' + i : 'Laura', films: 60 });
  await base.db.query('insert into intern.beheerders (user_id) values ($1)', [BAAS]);
  const week = (await base.roep(BAAS, 'quiz_zet_aan', { aan: true })).weken.find(w => Date.parse(w.open_op) > Date.now()), beheer = (wat, meer) => base.roep(BAAS, wat, { quiz: week.id, ...meer });
  await beheer('quiz_zet', { genre: 'sciencefiction', films: [603, 157336], vragen: VRAGEN });
  /** Vraag 1 begint over (of begon al) zoveel seconden. open: aanmelden kan nog. */
  const zet = (sec, open = false) => base.db.query(`update intern.quizzen q set open_op = s.op - interval '2 days', dicht_op = case when $3 then now() + interval '1 hour' else s.op - interval '1 day' end,
    films_op = s.op - interval '12 hours', start_op = s.op, uitslag_op = s.op + interval '1 day', sluit_op = s.op + interval '2 days' from (select now() + $2 * interval '1 second' as op) s where q.id = $1`, [week.id, sec, open]);
  await zet(7200, true); for (const id of SPELERS) await base.roep(id, 'quiz_meedoen', { quiz: week.id, akkoord: true });

  const o = await chrome.opstelling({ account: LAURA, een: true, films: true, base, vlaggen: VLAGGEN }), { A } = o;
  // de klok van het toestel, die we kunnen verzetten. Van voor het laden: de app onthoudt welke klok hij gebruikt
  await A.doe('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__verzet=0;{const echt=Date.now.bind(Date);Date.now=()=>echt()+__verzet}' }); await klaarzetten(o, 'telefoon');
  await A.ev(`const {FEEDBACK}=await import('/src/core/feedback/config.js'),{onAnim}=await import('/src/core/feedback/index.js');window.__voel={};
    for(const k of Object.keys(FEEDBACK).filter(k=>k.startsWith('quiz-'))){FEEDBACK[k]={...FEEDBACK[k],anim:'tel-'+k};onAnim('tel-'+k,()=>{__voel[k]=(__voel[k]||0)+1})}`);
  const wacht = async (wat, c, hooguit = 9e3) => { for (let i = 0; i < hooguit / 50; i++) { if (await A.ev(`return !!(${c})`)) return true; await sleep(50) } klopt(wat, 'kwam niet', true); return false };
  const weg = `!document.querySelector('.qspel')`, deel = d => `document.querySelector('.qspel')?.dataset.deel==='${d}'`, zin = () => A.ev(`return document.querySelector('.qspel .qzin')?.innerText`);
  /** De app haalt de stand op: in het echt na een seintje van de server. */
  const ververs = () => A.ev(`await (await import('/src/features/quiz/bron.js')).bron().ververs()`), plaat = async naam => { if (fotos) writeFileSync(resolve(fotos, naam + '.webp'), Buffer.from((await A.doe('Page.captureScreenshot', { format: 'webp', quality: 80 })).data, 'base64')) };
  /** Een vinger op het midden van een knop: hij telt dus alleen als je hem ook echt kunt raken. */
  async function tik(knop) {
    const p = await A.ev(`const r=document.querySelector('${knop}').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}`);
    await A.doe('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] }); await sleep(40); await A.doe('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  /** De week weer zoals hij was, vraag 1 over zoveel seconden, en naar binnen. */
  async function binnen(sec) {
    await base.db.query('delete from intern.quiz_antwoorden where quiz_id = $1', [week.id]); await base.db.query('update intern.quiz_vragen set geschrapt_op = null where quiz_id = $1', [week.id]);
    await base.db.query('update intern.quiz_deelnemers set uitgesloten_op = null, reden = null where quiz_id = $1', [week.id]); await base.db.query('update intern.quizzen set afgezegd_op = null, afgezegd_om = null where id = $1', [week.id]);
    await zet(sec); await A.ev(`(await import('/src/features/quiz/spelen.js')).sluitSpel();for(const k in __voel)delete __voel[k];__kb.navigate('quiz')`); await ververs(); await wacht('de knop om te spelen', `document.querySelector('.btn[data-act="quizSpeel"]')`); await A.ev(`click('.btn[data-act="quizSpeel"]')`);
  }
  const vraagEr = () => wacht('de vraag', `${deel('vraag')}&&document.querySelector('.qspel .qvraag h2')`).then(() => sleep(400)), antwoord = async () => (await base.db.query('select keuze, weg from intern.quiz_antwoorden where quiz_id = $1 and user_id = $2', [week.id, LAURA.id])).rows;
  const over = sec => ({ tijden: { start_op: new Date(Date.now() + sec * 1000).toISOString() } });

  const PROEVEN = {
    async afgezegd() {
      await binnen(1.5); await vraagEr(); await beheer('quiz_zeg_af'); await ververs(); await wacht('afgezegd: de laag zegt het', deel('stop')); await sleep(500); klopt('afgezegd terwijl hij bezig is: de zin op het gordijn', await zin(), 'Er ging iets mis.\nDeze quiz telt niet mee.');
      await plaat('afgezegd'); await tik('.qspel [data-act="quizSluit"].btn'); await sleep(300); klopt('afgezegd, en je koos nog niets: één tik op Sluiten is genoeg', await A.ev(`return ${weg}`), true);
      await binnen(1.5); await vraagEr(); await tik('.qsluit'); await wacht('afgezegd: het kruisje vraagt het eerst', `document.querySelector('.qweg').textContent`); await beheer('quiz_zeg_af'); await ververs(); await wacht('afgezegd met de vraag open', deel('stop')); await sleep(600);
      klopt(`afgezegd terwijl je op 'Blijf' stond: de focus blijft in het spel`, await A.ev(`return document.activeElement===document.querySelector('.qspel')`), true);
      await A.doe('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await sleep(200); klopt(`afgezegd terwijl 'Ga je nu weg' er stond: één keer Escape is genoeg`, await A.ev(`return ${weg}`), true);
      await binnen(60); await wacht('je wacht op de start', deel('voor')); await beheer('quiz_zeg_af'); await ververs(); await wacht('afgezegd voor de start', deel('stop')); await sleep(500);
      klopt('afgezegd voor de start: hij gaat niet door', await zin(), 'Deze week gaat de quiz niet door.'); await A.ev(`click('.qsluit')`); await sleep(200);
    },
    async verzet() {
      await binnen(1.5); await vraagEr(); await beheer('quiz_verzet', over(7200)); await ververs(); await wacht('verzet naar later: de laag zegt het', deel('stop')); await sleep(400); const wanneer = await zin(); klopt('verzet naar later: wanneer het wel is', /^De quiz is verzet naar (vandaag|vanavond|morgen) om \d{1,2}\.\d\d\.$/.test(wanneer) || wanneer, true);
      await plaat('verzet'); await tik('.qspel [data-act="quizSluit"].btn'); await sleep(300); klopt('verzet naar later: één tik op Sluiten is genoeg', await A.ev(`return ${weg}`), true);
      // je kwam precies een kwartier ervoor binnen, en na de volgende meting is het volgens de server nog net geen kwartier ervoor
      await binnen(15 * 60 - 1); await wacht('een kwartier ervoor: je wacht op de start', deel('voor')); await zet(15 * 60 + 4); await ververs(); await sleep(400); klopt('een paar tellen te vroeg: dan is hij niet verzet', await A.ev(`return document.querySelector('.qspel').dataset.deel`), 'voor'); await A.ev(`click('.qsluit')`); await sleep(200);
    },
    /** De quiz is net voorbij, en hij begint over een paar seconden opnieuw. */
    async opnieuw() {
      await binnen(1 - 15 * 15); await wacht('opnieuw: je punten', deel('na')); await beheer('quiz_verzet', over(3.5)); await ververs(); await wacht('opnieuw: je wacht weer op de start', deel('voor')); klopt('opnieuw: het gordijn is weer dicht', await A.ev(`return document.querySelector('.qspel').dataset.doek`), 'wacht');
      await vraagEr(); klopt('opnieuw: vraag 1', await A.ev(`return document.querySelector('.qspel .qvraag').textContent`), VRAGEN[0].vraag); await tik('.qantw:nth-child(2)'); await sleep(500); klopt('opnieuw: je antwoord is er', (await antwoord()).length, 1);
      await beheer('quiz_verzet', over(2.5)); await ververs(); await wacht('nog een keer, midden in vraag 1: je wacht weer', deel('voor')); await vraagEr(); await tik('.qantw:nth-child(3)'); await sleep(500);
      klopt('nog een keer: je kunt weer kiezen', [await A.ev(`return [...document.querySelectorAll('.qantw')].findIndex(b=>b.classList.contains('mijn'))+1`), (await antwoord()).length], [3, 1]); klopt('en je voelt elke keer dat vraag 1 er is', await A.ev(`return __voel['quiz-vraag']`), 2);
      await A.ev(`click('.qsluit')`); await sleep(200);
    },
    /** Het spel hoort het van de server als je antwoordt, eerder dan er een seintje komt. */
    async uitgesloten() {
      await binnen(1.5); await vraagEr(); await beheer('quiz_sluit_uit', { naam: 'laura', reden: REDEN }); const n = base.log.length; await tik('.qantw:nth-child(1)'); await wacht('uitgesloten: de laag zegt het', deel('stop')); await sleep(1200);
      klopt('uitgesloten: en waarom', [await zin(), await A.ev(`return document.querySelector('.qreden')?.textContent??null`)], ['Je doet niet meer mee aan deze quiz.', REDEN]); klopt('uitgesloten: de stand is één keer opgehaald', base.log.slice(n).filter(l => l.pad === 'rpc/quiz_stand').length, 1);
      await plaat('uitgesloten'); await beheer('quiz_sluit_uit', { naam: 'laura' }); await ververs(); await wacht('weer toegelaten: de vraag staat er weer', `${deel('vraag')}&&document.querySelector('.qspel .qvraag h2')`);
      klopt('weer toegelaten: je antwoord kwam niet aan, dus je kiest opnieuw', [await A.ev(`return document.querySelectorAll('.qantw.mijn').length`), await antwoord()], [0, []]); await sleep(400); await tik('.qantw:nth-child(2)'); await sleep(500); klopt('en dat komt wel aan', [await A.ev(`return document.querySelectorAll('.qantw.mijn').length`), (await antwoord()).length], [1, 1]);
      await beheer('quiz_sluit_uit', { naam: 'laura', reden: REDEN }); await ververs(); await wacht('uitgesloten: nog een keer', deel('stop')); await sleep(500); await tik('.qspel [data-act="quizSluit"].btn'); await sleep(300); klopt('uitgesloten: één tik op Sluiten is genoeg', await A.ev(`return ${weg}`), true);
    },
    /** Vergissing van de beheerder: hij gaat toch door, of iemand mag weer meedoen. Wie nog binnen zit, doet dan vanzelf weer mee. */
    async terug() {
      const binnenSpel = () => A.ev(`return document.querySelector('.qspel').contains(document.activeElement)`);
      await binnen(12); await beheer('quiz_zeg_af'); await ververs(); await wacht('terug: afgezegd', deel('stop')); await A.ev(`document.querySelector('.qspel [data-act="quizSluit"].btn').focus()`); await beheer('quiz_zeg_af', { af: false }); await ververs();
      await wacht('toch door: je wacht weer op de start', deel('voor')); klopt('toch door: de knop waar je op stond is weg, en je staat nog in het spel', await binnenSpel(), true); await zet(1.5); await ververs(); await vraagEr(); klopt('en vraag 1 komt gewoon', await A.ev(`return document.querySelector('.qspel .qvraag').textContent`), VRAGEN[0].vraag);
      await beheer('quiz_sluit_uit', { naam: 'laura', reden: REDEN }); await ververs(); await wacht('terug: uitgesloten', deel('stop')); await beheer('quiz_sluit_uit', { naam: 'laura' }); await ververs(); await wacht('weer terug: de vraag staat er nog', `${deel('vraag')}&&document.querySelector('.qspel .qvraag h2')`); await sleep(500); await tik('.qantw:nth-child(2)'); await sleep(500);
      klopt('weer terug: je antwoord komt aan', (await antwoord()).map(r => r.weg), [false]); await beheer('quiz_verzet', over(7200)); await ververs(); await wacht('terug: verzet naar later', deel('stop')); await zet(600); await ververs(); await wacht('verzet, en de zaal gaat weer open: je zit er al', deel('voor')); await A.ev(`click('.qsluit')`); await sleep(200);
    },
    /** Het spel hoort van de server dat je niet meer meedoet, maar de stand ophalen lukt niet. Dan blijft het dicht, en vraagt het niet steeds opnieuw. */
    async standStuk() {
      await binnen(1.5); await vraagEr(); await beheer('quiz_sluit_uit', { naam: 'laura', reden: REDEN }); base.stuk.add('rpc/quiz_stand'); await tik('.qantw:nth-child(1)'); await wacht('de stand lukt niet: de laag zegt dat je niet meer meedoet', deel('stop')); const n = base.log.length; await sleep(4000);
      const na = base.log.slice(n).filter(l => l.pad.startsWith('rpc/quiz_')).map(l => l.pad); klopt('de stand lukt niet: het blijft zo, met hooguit een paar verzoeken', [await A.ev(`return document.querySelector('.qspel').dataset.deel`), na.filter(p => p !== 'rpc/quiz_stand').length, na.length <= 4 || na.length], ['stop', 0, true]);
      base.stuk.clear(); await A.ev(`click('.qsluit')`); await sleep(200);
    },
    async geschrapt() {
      await binnen(-7.5); await vraagEr(); await A.ev(`[...document.querySelectorAll('.qantw')].find(b=>b.querySelector('span').textContent==='2').click()`); await beheer('quiz_schrap', { nr: 1 }); await wacht('geschrapt: de laag zegt het', `document.querySelector('.qspel').dataset.doek==='geschrapt'`); await sleep(200);
      klopt('geschrapt: je telefoon doet niet alsof je het fout had', await A.ev(`return [__voel['quiz-gekozen'],__voel['quiz-goed']??0,__voel['quiz-fout']??0]`), [1, 0, 0]); await A.ev(`click('.qsluit')`); await sleep(200);
    },
    /** Het toestel zet zijn eigen klok een minuut terug, midden in een vraag, en daarna weer goed. */
    async klok() {
      const start = Date.now() + 1500; await binnen(1.5); await vraagEr(); await tik('.qantw:nth-child(2)');
      for (const [wat, ms] of [['een minuut terug', -60e3], ['weer goed', 0]]) {
        await A.ev(`__verzet=${ms}`); await sleep(1200);
        const [d, cijfer, mijn] = await A.ev(`const e=document.querySelector('.qspel');return [e.dataset.deel,+e.querySelector('.qtel')?.textContent,e.querySelectorAll('.mijn').length]`), af = (start + 10e3 - Date.now()) / 1000 - cijfer;
        klopt(`de klok van het toestel ${wat}: een tel later klopt alles weer`, [d, Math.abs(af + .5) < 1.2 || af, mijn], ['vraag', true, 1]);
      }
      await A.ev(`click('.qsluit')`); await sleep(200);
    },
    /** Niemand grijpt in, maar je gaat zelf weg: voordat het begint, en zonder te antwoorden. */
    async weg() {
      await binnen(1.5); const n = base.log.length; await tik('.qsluit'); await sleep(2800); klopt('weg voordat het begint: het spel stopt ook echt', [await A.ev(`return ${weg}`), base.log.slice(n).filter(l => l.pad === 'rpc/quiz_vraag').length], [true, 0]);
      await binnen(1.5); await vraagEr(); await tik('.qsluit'); await wacht('weg: hij vraagt het eerst', `document.querySelector('.qweg').textContent`); await sleep(500); await tik('.qweg [data-act="quizSluit"]'); await sleep(500);
      klopt('weg: de laag is dicht, en de server weet dat deze vraag niet telt', [await A.ev(`return ${weg}`), await antwoord()], [true, [{ keuze: null, weg: true }]]);
      await A.ev(`click('.btn[data-act="quizSpeel"]')`); await wacht('weg: weer binnen, en deze vraag telt niet meer', `document.querySelector('.qspel')?.dataset.doek==='weg'`); await A.ev(`click('.qsluit')`); await sleep(200);
    },
    /** Geen internet: je kiest en sluit het spel meteen. Je koos op tijd, dus het telt. */
    async dicht() {
      await binnen(1.5); await vraagEr(); await A.net(false); await tik('.qantw:nth-child(2)'); await sleep(200); await tik('.qsluit'); await sleep(200); const eerst = [await A.ev(`return ${weg}`), (await antwoord()).length];
      await sleep(1500); await A.net(true); await sleep(1200); klopt('gekozen zonder internet, en meteen gesloten: je antwoord komt er toch', [eerst, (await antwoord()).length], [[true, 0], 1]);
    },
    /** Een ander venster, terwijl de vraag nog onderweg is: hij komt pas als je terug bent, en tot dan staat er waarom. */
    async venster() {
      const ander = ja => A.ev(`document.hasFocus=()=>${!ja};dispatchEvent(new Event('${ja ? 'blur' : 'focus'}'))`), staat = () => A.ev(`return [document.querySelector('.qhapert').textContent,document.querySelector('.qvraag').textContent]`), ZIN = 'Kom terug naar deze pagina om de vraag te zien.';
      await binnen(1.5); await wacht('venster: je wacht op de start', deel('voor')); A.hangt = true; await wacht('venster: vraag 1 begint', deel('vraag')); await ander(true); await sleep(1300); klopt('een ander venster terwijl de vraag nog onderweg is: er staat waarom je hem niet ziet', await staat(), [ZIN, '']);
      A.hangt = false; await sleep(400); klopt('en komt hij dan toch binnen: nog steeds', await staat(), [ZIN, '']); await ander(false); await vraagEr(); klopt('terug: daar is hij', await staat(), ['', VRAGEN[0].vraag]); klopt('en hij telt gewoon mee', await antwoord(), []); await A.ev(`click('.qsluit');click('.qweg [data-act="quizSluit"]')`); await sleep(500);
    },
    /** Het internet valt weg na je laatste antwoord. Wat het spel zelf telde is dan te laag, dus dat staat er niet. */
    async einde() {
      const zegt = () => A.ev(`const e=document.querySelector('.qspel');return [e.dataset.doek,e.querySelector('.qervoor').innerText.trim().replace(/\\s+/g,' '),e.querySelector(':scope>.vo').textContent]`), goed = VRAGEN[14].antwoorden[0];
      await binnen(-14 * 15 - 5); await vraagEr(); await A.ev(`[...document.querySelectorAll('.qantw')].find(b=>b.querySelector('span').textContent==='${goed}').click()`); await sleep(500); await A.net(false); await wacht('zonder internet: klaar', deel('na'), 12e3); await sleep(1500);
      klopt('zonder internet klaar: het gordijn blijft dicht, en je punten komen zo', await zegt(), ['laatste', 'Je punten komen zo.', 'Je punten komen zo.']); await plaat('einde');
      await A.net(true); await wacht('weer internet: je punten', `document.querySelector('.qspel').dataset.doek==='punten'`); const { punten } = (await base.roep(LAURA.id, 'quiz_stand')).quiz.punten; klopt('en dat zijn die van de server', [punten > 100, (await zegt())[2]], [true, `${punten} punten. 1 van de 15 vragen goed`]); await A.ev(`click('.qsluit')`); await sleep(200);
    }
  };
  for (const [naam, proef] of Object.entries(PROEVEN)) {
    if (optie('alleen') && !optie('alleen').split(',').includes(naam)) continue;
    try { await proef() } catch (e) { klopt(naam, String(e.message).slice(0, 200), 'ging door') }
  }
  klopt('geen fouten in de browser', A.fouten.filter(f => !/preload/.test(f)), []); klopt('geen fouten in de database', [...new Set(base.fouten)], []);
} catch (e) { console.log('MIS ' + (e.stack || e) + '\nDatabase: ' + (base.fouten.join('\n') || 'geen fouten') + '\nLaatste verzoeken: ' + base.log.slice(-12).map(l => l.pad + ' ' + l.status).join(', ')); mis.push(String(e.message)) }
console.log(mis.length ? `\n${mis.length} mis` : '\nAlles goed'); await stop(mis.length ? 1 : 0);
