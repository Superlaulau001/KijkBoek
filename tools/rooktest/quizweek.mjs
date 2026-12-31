// Een hele week van de filmquiz, met drie mensen in een echte browser en vijf meespelers die niemand ziet, tegen de echte database op deze Mac
// (echtebase.mjs: alle migraties, rechten en regels). Alles wat een mens doet, gaat hier via de schermen: de beheerder (laptop) zet de quiz klaar, kijkt
// hem na en stuurt de kaartjes; Laura (telefoon) wint en vult haar kaartje in; Sam (tablet) speelt mee en mag niets zien wat van Laura is.
// Alleen de klok is nep: de proef zet de tijden van de week steeds vlak om nu heen.
// node tools/rooktest/quizweek.mjs <url van een dev-server> <map met pglite, zie tools/db-lokaal.mjs> [--foto=<map>]     Duurt anderhalve minuut: ze spelen echt mee, op de klok. Exit 1 als er iets niet klopt.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { startChrome, LAURA, SAM, sleep } from './tabbladen-chrome.mjs';
import { foto, klaarzetten } from './breed-schermen.mjs';
import { maakBase } from './echtebase.mjs';
import { idVan } from './nepfilms.mjs';
import { TEKST, VRAGEN, WEEKFILMS, filmNr } from './quizbeheer-wereld.mjs';

const args = process.argv.slice(2), [url, map] = args.filter(a => !a.startsWith('--')), fotos = (args.find(a => a.startsWith('--foto=')) || '').split('=')[1];
if (!url || !map) { console.log('Gebruik: node tools/rooktest/quizweek.mjs http://localhost:5173/ <map met pglite>'); process.exit(1) }
if (fotos) mkdirSync(resolve(fotos), { recursive: true });
const mis = [], klopt = (wat, echt, moet) => { const goed = JSON.stringify(echt) === JSON.stringify(moet); console.log(`${goed ? 'ok ' : 'MIS'} ${wat}${goed ? '' : `: ${JSON.stringify(echt)}, verwacht ${JSON.stringify(moet)}`}`); if (!goed) mis.push(wat) };
const VLAGGEN = [...['vrienden', 'chat', 'groepen', 'melden', 'reviews', 'quiz', 'quizBeheer', 'goud'].map(naam => ({ naam, aan: true })), ...['vriendenDemo', 'quizDemo', 'ontdekBekend', 'ontdekDemo'].map(naam => ({ naam, aan: false }))];
const nr = n => '00000000-0000-4000-8000-0000000001' + String(n).padStart(2, '0'), BAAS = { id: nr(0), email: 'baas@example.com' }, BOTS = [1, 2, 3, 4, 5].map(nr);
/** Het goede antwoord staat in de lijst van de beheerder altijd vooraan. */
const goedVan = vraag => VRAGEN.find(v => v.vraag === vraag).antwoorden[0];

const [base, chrome] = await Promise.all([maakBase(map), startChrome(url, {})]), van = Date.now();
const stop = async code => { await chrome.sluit(); await base.sluit(); process.exit(code) };
setTimeout(() => { console.log('\nTOTALE TIMEOUT (200 s), gestopt.'); stop(1) }, 200e3).unref();
const rij = async (sql, p) => (await base.db.query(sql, p)).rows[0], stap = wat => console.log(`\n${wat} (${((Date.now() - van) / 1000).toFixed(0)} s)`);
let mensen = [];
/** Wat de server weigerde, en bij wie. Een paar horen erbij (Laura die nog een keer wil meedoen), maar een lijst vol is een teken dat de app iets blijft proberen. */
const weigeringen = () => { const wie = new Map([[LAURA.id, 'laura'], [SAM.id, 'sam'], [BAAS.id, 'baas']]), n = new Map(); for (const l of base.log) if (l.status >= 400 && wie.has(l.wie)) { const k = `${wie.get(l.wie)}: ${l.pad} ${l.fout}`; n.set(k, (n.get(k) || 0) + 1) } console.log('\nGeweigerd: ' + ([...n].map(([k, a]) => k + (a > 1 ? ` (${a} keer)` : '')).join('; ') || 'niets')) };

// ---- wat een mens doet ----
const wacht = async (o, wat, c, hooguit = 12e3) => { for (let i = 0; i < hooguit / 50; i++) { if (await o.A.ev(`return !!(${c})`)) return true; await sleep(50) } throw new Error(`${o.wie}: ${wat} kwam niet`) };
const plaat = async (o, naam) => { if (fotos) { await sleep(300); writeFileSync(resolve(fotos, `${naam}-${o.wie}.webp`), await foto(o, 'webp')) } };
/** Tikken of klikken waar het echt staat: ligt er iets overheen, dan is dat een fout. nogEens: 'Tik nogmaals'. Die tweede tik moet op dezelfde plek kunnen. */
async function tik(o, sel, nogEens = false) {
  const waar = () => o.A.ev(`const e=await tot(()=>[...document.querySelectorAll(${JSON.stringify(sel)})].find(e=>e.getClientRects().length));e.scrollIntoView({block:'nearest'});await w(300);
    const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,o=document.elementFromPoint(x,y);if(!(o===e||e.contains(o)||o?.contains(e)))throw new Error('daar ligt iets overheen: '+${JSON.stringify(sel)}+', '+(o?.className||o?.tagName));return [x,y]`);
  const druk = async ([x, y]) => {
    if (o.maat === 'telefoon') { await o.A.doe('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await o.A.doe('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) }
    else for (const type of ['mousePressed', 'mouseReleased']) await o.A.doe('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
  };
  const eerst = await waar(); await druk(eerst); if (!nogEens) return;
  await wacht(o, "'Tik nogmaals'", `[...document.querySelectorAll(${JSON.stringify(sel)})].some(e=>/nogmaals/i.test(e.textContent))`); await sleep(700); const dan = await waar();
  // in het beheer schuift de uitleg eronder in beeld, dus daar mag de knop omhoog
  const uitleg = await o.A.ev(`const e=$('#panel [data-uitleg]'),r=e?.getBoundingClientRect();return r?r.top>0&&r.bottom<=$('#panel').getBoundingClientRect().bottom:null`);
  klopt(`${o.wie}: 'Tik nogmaals' staat waar de knop stond${uitleg === null ? '' : ', of iets hoger, en de uitleg eronder is te zien'}`,
    [Math.abs(dan[0] - eerst[0]) < 12, uitleg === null ? Math.abs(dan[1] - eerst[1]) < 12 : uitleg && dan[1] < eerst[1] + 12], [true, true]); await druk(dan);
}
const typ = async (o, sel, tekst) => { await tik(o, sel); await o.A.doe('Input.insertText', { text: tekst }) };
/** Even weg uit de app en weer terug: dan vraagt hij hoe het nu staat. */
const terug = o => o.A.ev(`const zet=v=>{Object.defineProperty(document,'visibilityState',{value:v,configurable:true});document.dispatchEvent(new Event('visibilitychange'))};zet('hidden');await w(80);zet('visible');delete document.visibilityState;await w(250)`);
const naarGroepen = async o => { await o.A.ev(`(await import('/src/core/sheets.js')).closeSheet();await w(350);__kb.navigate('tab',{id:'sociaal'});await w(300)`); await tik(o, '[data-soc="groepen"]'); await wacht(o, 'de kaart van de quiz', `$('#v-sociaal .qkaart')`) };
const naarQuiz = async o => { await naarGroepen(o); await tik(o, '#v-sociaal .qkaart'); await wacht(o, 'de quizpagina', `$('#panel .qstand,#panel .qdoek')`); await sleep(300); await terug(o) };
const naarChat = async (o, wat) => { await o.A.ev(`(await import('/src/core/sheets.js')).closeSheet();await w(350);__kb.navigate('tab',{id:'sociaal'});await w(300)`); await tik(o, '[data-soc="chat"]'); if (wat) { await wacht(o, wat + ' in de lijst', `[...document.querySelectorAll('.vrij')].some(e=>e.textContent.includes(${JSON.stringify(wat)}))`); await o.A.ev(`[...document.querySelectorAll('.vrij')].find(e=>e.textContent.includes(${JSON.stringify(wat)})).id='hier'`); await tik(o, '#hier'); await wacht(o, 'het gesprek', `$('#ch-berichten')`) } };
const opPaneel = o => o.A.ev(`return $('#panel').innerText`);

try {
  // ---- de wereld ----
  await base.mens(LAURA.id, { naam: 'laura', weergavenaam: 'Laura', films: 60 }); await base.mens(SAM.id, { naam: 'sam', weergavenaam: 'Sam', films: 55 }); await base.mens(BAAS.id, { naam: 'debaas', weergavenaam: 'De baas' });
  for (const [i, b] of BOTS.entries()) await base.mens(b, { naam: 'speler' + i, weergavenaam: ['Noor', 'Milan', 'Bo', 'Pim', 'Valsspeler'][i], films: 50 });
  await base.db.query('insert into intern.beheerders (user_id) values ($1)', [BAAS.id]);
  const open = async (account, wie, maat) => { const o = await chrome.opstelling({ account, een: true, films: true, base, vlaggen: VLAGGEN }); Object.assign(o, { wie, maat }); await klaarzetten(o, maat); return o };
  mensen = await Promise.all([open(BAAS, 'baas', 'laptop'), open(LAURA, 'laura', 'telefoon'), open(SAM, 'sam', 'tablet')]); const [baas, laura, sam] = mensen, spelers = fn => Promise.all([laura, sam].map(fn));

  // ---- zaterdag: de beheerder zet de quiz klaar ----
  stap('Zaterdag: klaarzetten');
  await baas.A.ev(`await sheet({k:'instelling',id:'beheer'})`); await tik(baas, '[data-act="qbOpen"]'); await wacht(baas, 'de schakelaar', `$('#qb-aan')`); await baas.A.ev(`click('#qb-aan')`); await wacht(baas, 'de weken', `$('[data-qb-week]')`);
  const week = await rij('select id from intern.quizzen where open_op > now() order by open_op limit 1'), W = [week.id]; klopt('er staan vijf weken klaar', (await rij('select count(*)::int as n from intern.quizzen')).n, 5);
  await tik(baas, `[data-qb-week="${week.id}"]`); await wacht(baas, 'de week', `$('#qb-genre')`); await sleep(400);
  await baas.A.ev(`$('#qb-genre').value='mysterie';$('#qb-genre').dispatchEvent(new Event('change',{bubbles:true}))`); await wacht(baas, 'het genre', `/Mysterie/i.test($('.kopbalk h1')?.textContent)`);
  await tik(baas, '[data-qb-films]'); await wacht(baas, 'films kiezen', `$('#qb-zoek')`);
  for (const titel of WEEKFILMS) { await baas.A.ev(`const e=$('#qb-zoek');e.focus();e.select()`); await baas.A.doe('Input.insertText', { text: titel }); await baas.A.ev(`const b=await tot(()=>[...document.querySelectorAll('.qbzoek button')].find(b=>b.textContent.includes(${JSON.stringify(titel)})));b.click();await w(80)`) }
  await sleep(900); await plaat(baas, '1-films'); klopt('zes films gekozen', (await rij('select films from intern.quizzen where id = $1', W)).films, WEEKFILMS.map(filmNr));
  await tik(baas, '.kopbalk [data-act="back"]'); await wacht(baas, 'de week', `$('#qb-genre')`); await sleep(400); await tik(baas, '[data-qb-vragen]'); await tik(baas, '[data-qb-plak]'); await wacht(baas, 'het plakvak', `$('#qb-tekst')`);
  await tik(baas, '#qb-tekst'); await baas.A.doe('Input.insertText', { text: TEKST }); await wacht(baas, 'gelezen', `$('[data-act="qbNeemOver"]')`); await sleep(500); await tik(baas, '[data-act="qbNeemOver"]'); await sleep(1200); await plaat(baas, '2-vragen');
  klopt('15 vragen, elk met een film', await rij('select count(*)::int as n, count(film_id)::int as film from intern.quiz_vragen where quiz_id = $1', W), { n: 15, film: 15 });
  /** De week zo zetten dat vraag 1 over (of al) zoveel seconden begint. open: opgeven kan nog. films: ze zijn al bekend. uitslag en sluit: zoveel seconden na de start. */
  const zet = (sec, { open = false, films = !open, uitslag = 57600, sluit = 100800 } = {}) => base.db.query(`update intern.quizzen q set open_op = s.op - interval '3 days', dicht_op = case when $3 then now() + interval '6 hours' else least(now(), s.op) - interval '2 hours' end,
    films_op = case when $4 then least(now(), s.op) - interval '1 hour' else now() + interval '18 hours' end, start_op = s.op, uitslag_op = s.op + $5 * interval '1 second', sluit_op = s.op + $6 * interval '1 second' from (select now() + $2 * interval '1 second' as op) s where q.id = $1`, [week.id, sec, open, films, uitslag, sluit]);

  // ---- zondag: opgeven ----
  stap('Zondag: opgeven'); await zet(2.2 * 86400, { open: true });
  await spelers(async o => { await terug(o); await naarGroepen(o); await plaat(o, '3-kaart'); await tik(o, '#v-sociaal .qkaart'); await wacht(o, 'de knop om mee te doen', `$('[data-act="quizDoeMee"]')`); await sleep(400); await plaat(o, '4-zondag') });
  klopt('de prijs staat op de pagina', await laura.A.ev(`return /twee (?:bioscoop)?kaartjes/i.test($('#panel').innerText)`), true);
  await spelers(async o => { await tik(o, '[data-act="quizDoeMee"]'); await wacht(o, 'het vinkje', `$('#q-akkoord')`); await tik(o, 'label:has(#q-akkoord)'); await tik(o, '[data-act="quizMeeJa"]'); await wacht(o, 'je doet mee', `$('.qstand')?.textContent.includes('Je doet mee')`); await plaat(o, '5-doet-mee') });
  for (const b of BOTS) await base.roep(b, 'quiz_meedoen', { quiz: week.id, akkoord: true });
  await terug(baas); await baas.A.ev(`click('.kopbalk [data-act="back"]');await w(500)`); await wacht(baas, 'zeven aanmeldingen', `/Aanmeldingen[^]{0,60}\\b7\\b/.test($('#panel').innerText)`); klopt('de beheerder ziet zeven aanmeldingen', true, true); await plaat(baas, '6-aanmeldingen');

  // ---- maandag: de films ----
  stap('Maandag: de films'); await zet(2 * 86400);
  await spelers(async o => { await naarQuiz(o); await wacht(o, 'de films', `document.querySelectorAll('#panel .affk[data-open]').length>=6`); await plaat(o, '7-maandag') });
  klopt('de zes films van deze week', await laura.A.ev(`return [...new Set([...document.querySelectorAll('#panel .affk[data-open]')].map(e=>+e.dataset.open))]`), WEEKFILMS.map(filmNr));

  // ---- woensdag: spelen. Ze komen binnen tijdens vraag 13, dus voor hen tellen vraag 14 en 15 ----
  /** De meespelers: Valsspeler heeft alles goed, Noor alleen vraag 14, de rest niets. */
  const meespelers = async v => { for (const [i, b] of BOTS.entries()) { const d = await base.roep(b, 'quiz_vraag', { quiz: week.id, nr: v }), g = d.antwoorden.indexOf(goedVan(d.vraag)) + 1; await base.roep(b, 'quiz_antwoord', { quiz: week.id, nr: v, keuze: i === 4 || (i === 0 && v < 15) ? g : g % 4 + 1, weg: false }) } };
  stap('Woensdag: spelen'); await zet(-12 * 15 - 2);
  await spelers(async o => { await terug(o); await naarGroepen(o); await tik(o, '#v-sociaal .qkaart'); if (!await o.A.ev(`return !!$('.qspel')`)) { await wacht(o, 'de knop om te spelen', `$('.qspel')||$('[data-act="quizSpeel"]')`); if (!await o.A.ev(`return !!$('.qspel')`)) await tik(o, '#panel [data-act="quizSpeel"]') } await wacht(o, 'het spel', `$('.qspel')`) });
  for (const v of [14, 15]) {
    await spelers(o => wacht(o, 'vraag ' + v, `$('.qvraag')&&$('.qnr')?.textContent.includes('${v}')&&document.querySelectorAll('.qantw:not([aria-disabled="true"]):not([disabled])').length===4`, 22e3));
    await Promise.all([meespelers(v), ...[laura, sam].map(async o => {
      const s = await o.A.ev(`return {vraag:$('.qvraag').textContent.trim(),antw:[...document.querySelectorAll('.qantw')].map(b=>b.textContent.trim())}`), g = s.antw.findIndex(a => a.includes(goedVan(s.vraag))) + 1;
      if (!g) throw new Error(`${o.wie}: het goede antwoord staat er niet bij: ${JSON.stringify(s)}`);
      await sleep(o === laura ? 400 : 2500); await tik(o, `[data-quiz-kies="${o === sam && v === 14 ? g % 4 + 1 : g}"]`); if (v === 14) await plaat(o, '8-gekozen');
      if (v === 14) { await wacht(o, 'het antwoord', `$('.qantw.goed,.qantw[data-stand="goed"]')`, 14e3); await sleep(700); await plaat(o, '9-antwoord') }
    })]);
  }
  // zo snel is geen mens: daar komt de beheerder straks op af
  await base.db.query('update intern.quiz_antwoorden set ms = 40 where quiz_id = $1 and user_id = $2', [week.id, BOTS[4]]);
  await spelers(async o => { await wacht(o, 'het einde', `$('.qspel')?.dataset.deel==='na'`, 22e3); await sleep(1500); await plaat(o, '10-einde') });
  klopt('wat ze zelf zien', [(await base.roep(LAURA.id, 'quiz_stand')).quiz.punten?.goed, (await base.roep(SAM.id, 'quiz_stand')).quiz.punten?.goed, (await base.roep(SAM.id, 'quiz_stand')).quiz.uitslag], [2, 1, null]);

  // ---- woensdagavond: de chat is open, en de beheerder kijkt na ----
  stap('Woensdagavond: chatten en nakijken');
  await spelers(async o => { await o.A.ev(`$('.qspel [data-act="quizSluit"]')?.click();await w(500)`); await terug(o); await naarChat(o, 'Filmquiz') }); await typ(laura, '#ch-tekst', 'Wie had de hond goed?'); await tik(laura, '[data-act="stuurBericht"]');
  await wacht(laura, 'je bericht', `$('#ch-berichten').textContent.includes('Wie had de hond goed?')`); await sleep(500); await terug(sam); await wacht(sam, 'het bericht van Laura', `$('#ch-berichten').textContent.includes('Wie had de hond goed?')`, 16e3); await plaat(sam, '11-chat'); klopt('Sam leest wat Laura schreef', true, true);
  await terug(baas); await baas.A.ev(`(await import('/src/features/quizbeheer/week-actions.js')).openWeek('quizWeek','${week.id}');await w(600)`); await wacht(baas, 'de stand', `$('[data-qb-speler]')`); await plaat(baas, '12-nakijken');
  klopt('de voorlopige eerste', await baas.A.ev(`return $('[data-qb-speler]').innerText.includes('Valsspeler')`), true);
  await tik(baas, '[data-qb-speler]'); await tik(baas, '[data-act="qbUitsluiten"]'); await wacht(baas, 'waarom', `$('#qb-reden')`); await typ(baas, '#qb-reden', 'Drie antwoorden in 0,04 seconde.'); await tik(baas, '[data-act="qbUitsluiten"]'); await wacht(baas, 'uitgesloten', `$('[data-act="qbTerugzetten"]')`); await plaat(baas, '13-uitgesloten');
  await baas.A.ev(`(await import('/src/core/sheets.js')).back();await w(500)`); await tik(baas, `[data-qb-nakijk="${week.id}/14"]`); await tik(baas, '[data-act="qbSchrap"]'); await sleep(900); klopt('vraag 14 telt niet meer', (await rij('select geschrapt_op is not null as weg from intern.quiz_vragen where quiz_id = $1 and nr = 14', W)).weg, true); await plaat(baas, '14-geschrapt');

  // ---- donderdag 12:00: de uitslag ----
  stap('Donderdag: de uitslag'); await zet(-60000); await base.db.query('select intern.quiz_werk()');
  const uitslag = (await base.roep(SAM.id, 'quiz_stand')).quiz.uitslag; klopt('de top 5: alleen wie iets goed had, en vraag 14 telt niet mee', uitslag.top.map(t => t.gebruikersnaam), ['laura', 'sam']); klopt('de valsspeler staat er niet bij', uitslag.top.some(t => t.gebruikersnaam === 'speler4'), false);
  await spelers(async o => { await naarQuiz(o); await wacht(o, 'de uitslag', `/${o === laura ? 'Sam' : 'Laura'}/.test($('#panel').innerText)&&/Jij|Laura.*Sam/s.test($('#panel').innerText)`); await plaat(o, '15-uitslag') });
  klopt('Sam ziet zijn plek', /\b2\b/.test(await opPaneel(sam)), true);
  await naarChat(laura, 'Fillem'); await wacht(laura, 'het kaartje', `$('[data-qp-vul]')`); await plaat(laura, '16-gewonnen'); await tik(laura, '[data-qp-vul]'); await wacht(laura, 'het formulier', `$('#qp-stuur')`);
  await tik(laura, '[data-qp-film="1"]'); await wacht(laura, 'films zoeken', `$('#qp-zoek')`); await typ(laura, '#qp-zoek', 'maan'); await tik(laura, `[data-qp-kies="${idVan(13)}"]`); await wacht(laura, 'terug op het kaartje', `$('#qp-bioscoop')`); await sleep(400);
  await typ(laura, '#qp-bioscoop', 'Filmhuis De Hoek, Utrecht'); const dag = await laura.A.ev(`const i=$('#qp-dag');i.focus();i.value=i.min;i.dispatchEvent(new Event('input',{bubbles:true}));i.blur();return i.min`); await tik(laura, '[data-qp-deel="avond"]'); await sleep(200); await plaat(laura, '17-ingevuld'); await tik(laura, '#qp-stuur'); await wacht(laura, 'verstuurd', `$('#ch-berichten .qpstrook span')`);
  klopt('zo staat het in de database', await rij('select film_id, bioscoop, dag::text as dag, dagdeel from intern.quiz_prijzen where quiz_id = $1', W), { film_id: idVan(13), bioscoop: 'Filmhuis De Hoek, Utrecht', dag, dagdeel: 'avond' });
  klopt('er zijn mails voor de winnaar en de beheerder', (await base.db.query(`select soort from intern.quiz_mails where soort in ('gewonnen', 'ingevuld') order by soort`)).rows.map(r => r.soort), ['gewonnen', 'ingevuld']);

  // ---- de beheerder koopt de kaartjes en stuurt ze ----
  stap('Donderdagmiddag: de kaartjes'); await terug(baas); await baas.A.ev(`(await import('/src/features/quizbeheer/week-actions.js')).openWeek('quizWeek','${week.id}');await w(700)`); await wacht(baas, 'wat Laura koos', `$('#panel').innerText.includes('Filmhuis De Hoek, Utrecht')`); await plaat(baas, '18-gekozen');
  await baas.A.ev(`const dt=new DataTransfer();for(const n of [1,2]){const c=document.createElement('canvas');c.width=1170;c.height=2400;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,1170,2400);x.fillStyle='#7a1f33';x.fillRect(0,0,1170,420);x.fillStyle='#111';x.font='600 92px sans-serif';x.fillText('Maanpost',90,620);x.fillText('Stoel '+(6+n),90,740);
    for(let i=0;i<29;i++)for(let j=0;j<29;j++)if((i*7+j*13+i*j*n)%5<2)x.fillRect(180+j*28,1160+i*28,28,28);const b=await new Promise(r=>c.toBlob(r,'image/png'));dt.items.add(new File([b],'kaart'+n+'.png',{type:'image/png'}))}
    const el=$('#qb-beeld');el.files=dt.files;el.dispatchEvent(new Event('change',{bubbles:true}))`); await wacht(baas, 'de twee plaatjes', `document.querySelectorAll('.qbbeelden img').length===2&&!$('[data-act="qbStuurBeelden"]')?.disabled`, 25e3); await sleep(400);
  await tik(baas, '[data-act="qbStuurBeelden"]', true); for (let i = 0; i < 100 && !(await rij('select gestuurd_op from intern.quiz_prijzen where quiz_id = $1', W))?.gestuurd_op; i++) await sleep(100); await sleep(500); await plaat(baas, '19-gestuurd');
  await terug(laura); await wacht(laura, 'de kaartjes', `$('[data-qp-bekijk]')`); await plaat(laura, '20-kaartjes'); await tik(laura, '[data-qp-bekijk]'); await wacht(laura, 'twee kaartjes', `document.querySelectorAll('.qpzvak img').length===2&&[...document.querySelectorAll('.qpzvak img')].every(i=>i.complete&&i.naturalWidth>0)`); await plaat(laura, '21-kaartje-groot'); klopt('Laura ziet twee kaartjes', true, true);
  await tik(laura, '.qpz [data-act="qpSluit"]'); const beelden = (await base.db.query(`select name from storage.objects where bucket_id = 'kaartjes' order by name`)).rows.map(r => r.name); klopt('twee plaatjes in de bak', beelden.length, 2);
  const haal = (wie, naam) => base.antwoord(wie, { method: 'GET', url: 'https://nep.supabase.co/storage/v1/object/authenticated/kaartjes/' + naam }).then(r => r[0]); klopt('alleen Laura en de beheerder kunnen ze openen', [await haal(LAURA.id, beelden[0]), await haal(BAAS.id, beelden[0]), await haal(SAM.id, beelden[0]), await haal(null, beelden[0])].map(s => s === 200), [true, true, false, false]);

  // ---- donderdag 23:59: dicht ----
  stap('Donderdag 23:59: dicht'); await zet(-110000); await base.db.query('select intern.quiz_werk()');
  await spelers(async o => { await terug(o); await naarChat(o); await sleep(900) }); const inLijst = o => o.A.ev(`return [...document.querySelectorAll('.vrij')].map(e=>e.querySelector('b')?.textContent||'')`);
  klopt('de quizgroep is weg, het gesprek met Fillem blijft', [await inLijst(laura), await inLijst(sam)].map(l => [l.some(n => n.includes('Filmquiz')), l.some(n => n.trim() === 'Fillem')]), [[false, true], [false, false]]);
  // de week erna: Laura slaat hem over, Sam mag weer
  const volgende = await rij('select id from intern.quizzen where open_op > now() order by open_op limit 1');
  await base.db.query(`update intern.quizzen set open_op = now() - interval '1 minute' where id = $1`, [volgende.id]);
  await spelers(async o => { await naarQuiz(o); await sleep(500); await plaat(o, '22-week-erna') });
  klopt('de week erna: Laura niet, Sam wel', [await laura.A.ev(`return !!$('#panel [data-act="quizDoeMee"]')`), await sam.A.ev(`return !!$('#panel [data-act="quizDoeMee"]')`)], [false, true]);
  klopt('en de server zegt hetzelfde', [await base.roep(LAURA.id, 'quiz_meedoen', { quiz: volgende.id, akkoord: true }).then(() => 'mag', e => e.message), await base.roep(SAM.id, 'quiz_meedoen', { quiz: volgende.id, akkoord: true }).then(() => 'mag', e => e.message)], ['gewonnen', 'mag']);

  weigeringen();
  for (const o of mensen) klopt(o.wie + ': geen fouten in de browser', [...new Set(o.A.fouten)].filter(f => !/preload|WebSocket|Failed to load resource/.test(f)), []); klopt('geen fouten in de database', [...new Set(base.fouten)], []);
} catch (e) {
  console.log('MIS ' + (e.stack || e).split('\n').slice(0, 4).join('\n') + '\nDatabase: ' + (base.fouten.join('\n') || 'geen fouten') + '\nLaatste verzoeken: ' + base.log.slice(-10).map(l => l.pad + ' ' + l.status).join(', ')); weigeringen(); mis.push(String(e.message));
  for (const o of mensen) { await plaat(o, 'MIS').catch(() => {}); if (o.A.fouten.length) console.log(o.wie + ': ' + [...new Set(o.A.fouten)].slice(0, 4).join(' | ')) }
}
console.log(mis.length ? `\n${mis.length} mis` : `\nAlles goed (${Math.round((Date.now() - van) / 1000)} s)`); await stop(mis.length ? 1 : 0);
