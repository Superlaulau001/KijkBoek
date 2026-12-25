// De bioscoopkaartjes van wie de filmquiz won, door de hele keten: een telefoon met een echte vinger, tegen de echte database op deze Mac (echtebase.mjs: alle
// migraties, rechten en regels). Het kaartje invullen en versturen, te laat zijn, opnieuw mogen invullen, en de echte kaartjes bekijken: ook zonder internet, als er
// andere komen, en als er een ander scherm overheen gaat of je in een ander tabblad uitlogt.
// node tools/rooktest/quizprijs.mjs <url van een dev-server> <map met pglite, zie tools/db-lokaal.mjs> [--foto=<map>]     Duurt ongeveer drie kwart minuut. Exit 1 als er iets niet klopt.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { startChrome, LAURA, sleep } from './tabbladen-chrome.mjs';
import { foto, klaarzetten } from './breed-schermen.mjs';
import { maakBase } from './echtebase.mjs';
import { idVan } from './nepfilms.mjs';

const args = process.argv.slice(2), [url, map] = args.filter(a => !a.startsWith('--')), fotos = (args.find(a => a.startsWith('--foto=')) || '').split('=')[1];
if (!url || !map) { console.log('Gebruik: node tools/rooktest/quizprijs.mjs http://localhost:5173/ <map met pglite>'); process.exit(1) }
if (fotos) mkdirSync(resolve(fotos), { recursive: true });
const mis = [], klopt = (wat, echt, moet) => { const goed = JSON.stringify(echt) === JSON.stringify(moet); console.log(`${goed ? 'ok ' : 'MIS'} ${wat}${goed ? '' : `: ${JSON.stringify(echt)}, verwacht ${JSON.stringify(moet)}`}`); if (!goed) mis.push(wat) };
const VLAGGEN = [...['vrienden', 'chat', 'groepen', 'melden', 'reviews', 'quiz'].map(naam => ({ naam, aan: true })), ...['vriendenDemo', 'quizDemo', 'ontdekBekend', 'ontdekDemo'].map(naam => ({ naam, aan: false }))];
const BAAS = { id: '00000000-0000-4000-8000-000000000100', email: 'baas@example.com' };

const [base, chrome] = await Promise.all([maakBase(map), startChrome(url, {})]);
const stop = async code => { await chrome.sluit(); await base.sluit(); process.exit(code) };
setTimeout(() => { console.log('\nTOTALE TIMEOUT (110 s), gestopt.'); stop(1) }, 110e3).unref();

try {
  await base.mens(LAURA.id, { naam: 'laura', weergavenaam: 'Laura' }); await base.mens(BAAS.id, { naam: 'debaas', weergavenaam: 'De baas' });
  await base.db.query('insert into intern.beheerders (user_id) values ($1)', [BAAS.id]);
  const week = (await base.roep(BAAS.id, 'quiz_zet_aan', { aan: true })).weken[0]; await base.db.query('select intern.quiz_geef_prijs($1, $2, 1)', [week.id, LAURA.id]);
  const rij = async () => (await base.db.query('select id, film_id, film2_id, bioscoop, dag::text as dag, dagdeel, ingevuld_op is not null as ingevuld from intern.quiz_prijzen')).rows[0], prijs = (await rij()).id;
  const zetTijd = sql => base.db.query(`update intern.quiz_prijzen set tot = ${sql}`), keer = pad => base.log.filter(l => l.pad === 'rpc/' + pad).length;

  const o = await chrome.opstelling({ account: LAURA, een: true, films: true, base, vlaggen: VLAGGEN }), { A } = o; await klaarzetten(o, 'telefoon');
  // ---- een echte vinger ----
  const vinger = (type, punten = []) => A.doe('Input.dispatchTouchEvent', { type, touchPoints: punten });
  const wacht = async (wat, code, ms = 6000) => { for (let i = 0; i < ms / 50; i++) { if (await A.ev(`return !!(${code})`)) return true; await sleep(50) } throw new Error('kwam niet: ' + wat) };
  const plek = sel => A.ev(`const e=await tot(()=>$(${JSON.stringify(sel)}));e.scrollIntoView({block:'nearest'});await w(${sel === '#qp-stuur' ? 650 : 350});const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,o=document.elementFromPoint(x,y);
    if(!(o===e||e.contains(o)||o?.contains(e)))throw new Error('niet aan te raken: '+${JSON.stringify(sel)}+', daar ligt '+(o?.className||o?.tagName));return [x,y,r.width,r.height]`);
  const tik = async sel => { const [x, y, b, h] = await plek(sel); if (Math.min(b, h) < 44) klopt('minstens 44 bij 44: ' + sel, [b, h], '44'); await vinger('touchStart', [{ x, y }]); await vinger('touchEnd') };
  const veeg = async (van, naar) => { await vinger('touchStart', van); for (let i = 1; i <= 12; i++) { await vinger('touchMove', van.map((p, n) => ({ x: p.x + (naar[n].x - p.x) * i / 12, y: p.y + (naar[n].y - p.y) * i / 12 }))); await sleep(16) } await vinger('touchEnd') };
  const plaat = async naam => { if (fotos) writeFileSync(resolve(fotos, naam + '.webp'), await foto(o, 'webp')) };
  // een tik telt pas als iets er al even staat (BEDENKTIJD bij 'Verstuur', TE_VROEG bij de rest): vandaar het wachten in plek()
  const KAART = `[...document.querySelectorAll('#ch-berichten .qpkaart')]`, strook = `return (e=>e&&[...e.children].map(x=>x.textContent).join(' | '))(document.querySelector('#ch-berichten .qpstrook'))`;
  /** Even weg uit de app en weer terug: dan vraagt hij hoe het nu staat. */
  const GEKOCHT = 'We kopen je kaartjes. | Je krijgt ze hier.', terug = () => A.ev(`const zet=v=>{Object.defineProperty(document,'visibilityState',{value:v,configurable:true});document.dispatchEvent(new Event('visibilitychange'))};zet('hidden');await w(60);zet('visible');delete document.visibilityState`);

  // ---- het bericht ----
  await A.ev(`__kb.navigate('tab',{id:'sociaal'});await w(300);click('[data-soc="chat"]')`); await wacht('het gesprek in de lijst', `document.querySelector('.vrij')`);
  klopt('in de lijst', await A.ev(`return $('.vrij .vrl').textContent.trim()`), 'Gefeliciteerd, je hebt gewonnen!1 ongelezen1'.replace('1 ongelezen1', await A.ev(`return $('.vrij .vteller')?.textContent||''`)));
  await tik('.vrij'); await wacht('het kaartje', `document.querySelector('#ch-berichten [data-qp-vul]')`); await plaat('1-gesprek'); klopt('de strook', (await A.ev(strook)).startsWith('Vul in | Kan tot en met '), true);

  // ---- invullen, met een tik op het grote plusje ----
  await tik('#ch-berichten .qpboven .qpleeg'); await wacht('het formulier', `document.querySelector('#qp-stuur')`); await tik('#qp-stuur'); await sleep(200); klopt('er mist nog iets', [await A.ev(`return $('#qp-stuur small').textContent`), keer('quiz_kaartje')], ['Kies nog een film', 0]);
  const film = async (welke, zoek, id) => {
    await tik(`[data-qp-film="${welke}"]`); await wacht('de films', `document.querySelector('#qp-zoek')`); await tik('#qp-zoek'); await A.doe('Input.insertText', { text: zoek }); await wacht('de film', `document.querySelector('[data-qp-kies="${id}"]')`);
    if (welke === 1) await plaat('2-zoeken'); await tik(`[data-qp-kies="${id}"]`); await wacht('terug op het kaartje', `document.querySelector('#qp-stuur')`);
  };
  await film(1, 'maan', idVan(13)); await film(2, 'nachtbus', idVan(0));
  await tik('#qp-r-bioscoop'); await A.doe('Input.insertText', { text: '  Pathé   Tuschinski, Amsterdam ' }); const dag = await A.ev(`return $('#qp-dag').min`);
  await A.ev(`const i=$('#qp-dag');i.focus();i.value='${dag}';i.dispatchEvent(new Event('input',{bubbles:true}));i.blur()`); await tik('[data-qp-deel="avond"]'); await sleep(150); await plaat('3-vol');

  // ---- net te laat ----
  await zetTijd(`now() - interval '1 minute'`); await tik('#qp-stuur'); await wacht('terug in het gesprek', `document.querySelector('#ch-berichten')`); await sleep(500); await plaat('4-te-laat');
  klopt('te laat', [await A.ev(`return $('#toast').textContent`), (await rij()).ingevuld], ['Dit kaartje kun je niet meer invullen.', false]);
  await terug(); await wacht('de tijd is om', `document.querySelector('.qpuit')`); klopt('de tijd is om', await A.ev(strook), 'De tijd is om.');
  await zetTijd(`now() + interval '3 days'`); await terug(); await wacht('weer invullen', `document.querySelector('[data-qp-vul]')`); klopt('wat je invulde staat er nog', [await A.ev(`return $('#ch-berichten .qpk ul').innerText.split('\\n').filter(Boolean)[0]`), (await A.ev(strook)).split(' | ')[0]], ['Maanpost', 'Ga verder']);

  // ---- versturen, met een ongeduldige vinger ----
  const al = keer('quiz_kaartje'), [vx, vy] = await A.ev(`click('[data-qp-vul]');const e=await tot(()=>$('#qp-stuur'));e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]`);
  await vinger('touchStart', [{ x: vx, y: vy }]); await vinger('touchEnd'); await sleep(400); klopt('een dubbele tik op Ga verder verstuurt niets', [keer('quiz_kaartje') - al, await A.ev(`return !!$('#qp-stuur')`)], [0, true]);
  const [x, y] = await plek('#qp-stuur'); for (let i = 0; i < 3; i++) { await vinger('touchStart', [{ x, y }]); await vinger('touchEnd') }
  await wacht('We kopen je kaartjes', `document.querySelector('#ch-berichten .qpstrook span')`); await sleep(300); await plaat('5-verstuurd'); klopt('één keer verstuurd', keer('quiz_kaartje') - al, 1);
  klopt('zo staat het in de database', await rij(), { id: prijs, film_id: idVan(13), film2_id: idVan(0), bioscoop: 'Pathé Tuschinski, Amsterdam', dag, dagdeel: 'avond', ingevuld: true }); klopt('de strook erna', await A.ev(strook), GEKOCHT);

  // ---- de beheerder vraagt een andere bioscoop ----
  await base.roep(BAAS.id, 'quiz_heropen', { prijs }); await base.roep(BAAS.id, 'quiz_stuur', { prijs, tekst: 'Daar draait de film niet. Kies je een andere bioscoop?' }); await terug();
  await wacht('opnieuw invullen', `document.querySelector('[data-qp-vul]')`); await plaat('6-opnieuw'); await tik('[data-qp-vul]'); klopt('wat je koos staat er al', await A.ev(`await tot(()=>$('#qp-bioscoop'));return [$('#qp-film b').textContent,$('#qp-bioscoop').value,$('#qp-dag').value]`), ['Maanpost', 'Pathé Tuschinski, Amsterdam', dag]);
  await A.ev(`$('#qp-bioscoop').focus();$('#qp-bioscoop').select()`); await A.doe('Input.insertText', { text: 'Lumière, Maastricht' });
  // de server doet er lang over, en je gaat intussen terug
  A.hangt = true; await tik('#qp-stuur'); await tik('.kopbalk [data-act="back"]'); await wacht('het gesprek', `document.querySelector('#ch-berichten .qpstrook')`); klopt('onderweg', await A.ev(strook), 'Versturen…');
  A.hangt = false; await wacht('verstuurd', `!!document.querySelector('#ch-berichten .qpstrook small')`); klopt('de andere bioscoop', [(await rij()).bioscoop, await A.ev(strook)], ['Lumière, Maastricht', GEKOCHT]);

  // ---- uitgesloten, en weer terug ----
  await base.db.query('insert into intern.quiz_deelnemers (quiz_id, user_id, plek) values ($1, $2, 1)', [week.id, LAURA.id]); await base.roep(BAAS.id, 'quiz_sluit_uit', { quiz: week.id, naam: 'laura', reden: 'Twee accounts' });
  await terug(); await wacht('het geldt niet meer', `document.querySelector('.qpuit')`); await sleep(300); await plaat('7-uitgesloten'); klopt('uitgesloten', await A.ev(strook), 'Dit kaartje geldt niet meer.');
  await base.roep(BAAS.id, 'quiz_sluit_uit', { quiz: week.id, naam: 'laura' }); await terug(); await wacht('het geldt weer', `!document.querySelector('.qpuit')`); klopt('teruggedraaid', await A.ev(strook), GEKOCHT);

  // ---- de echte kaartjes ----
  const plaatje = nr => A.ev(`const c=document.createElement('canvas');c.width=1170;c.height=2532;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,1170,2532);x.fillStyle='#1d4d8f';x.fillRect(0,0,1170,300);x.fillStyle='#111';
    x.font='600 92px sans-serif';x.fillText('Maanpost',90,520);x.font='56px sans-serif';x.fillText('Rij 7, stoel ${11 + nr}',90,620);for(let i=0;i<29;i++)for(let j=0;j<29;j++)if((i*7+j*13+i*j*${nr})%5<2||(i<7&&j<7)||(i>21&&j<7)||(i<7&&j>21))x.fillRect(135+i*31,900+j*31,31,31);return c.toDataURL('image/png').split(',')[1]`);
  const beelden = [1, 2, 3].map(n => `${prijs}/${n}.png`); for (const [i, pad] of beelden.entries()) await base.antwoord(BAAS.id, { method: 'POST', url: 'https://nep.supabase.co/storage/v1/object/kaartjes/' + pad, type: 'image/png', bytes: Buffer.from(await plaatje(i + 1), 'base64') });
  await base.roep(BAAS.id, 'quiz_stuur', { prijs, tekst: '', beelden: beelden.slice(0, 2) }); await terug(); await wacht('de knop', `document.querySelector('[data-qp-bekijk]')`); await sleep(300); await plaat('8-kaartjes-in-gesprek');
  klopt('de berichten', await A.ev(`return ${KAART}.map(k=>k.querySelector('.gbub').textContent).pop()`), 'Hier zijn je kaartjes. Veel plezier bij de film!');
  klopt('de tijd van dit bericht kan ook met het toetsenbord, en je blijft op die knop staan', await A.ev(`const knop=()=>[...document.querySelectorAll('.gbkaart .gbtik')].pop();knop().focus();knop().click();await w(250);const uit=[knop().getAttribute('aria-expanded'),document.activeElement===knop(),!!$('.gb.vol .bonder')];knop().click();await w(250);return uit`), ['true', true, true]);
  const kop = () => A.ev(`return $('.qpz h1').textContent`), beeld = (n = 2) => `document.querySelectorAll('.qpzvak img').length===${n}&&[...document.querySelectorAll('.qpzvak img')].every(i=>i.complete&&i.naturalWidth===1170)`;
  const adresNu = () => A.ev(`return $('.qpzvak img').src`), over = adres => A.ev(`return [!!$('.qpz'),await new Promise(r=>{const i=new Image();i.onload=()=>r('er nog');i.onerror=()=>r('weg');i.src='${adres}'}),__aan]`);   // fetch mag hier niet (CSP): dan leek het altijd weg
  await A.ev(`window.__aan=0;Object.defineProperty(navigator,'wakeLock',{configurable:true,value:{request:async()=>{__aan++;return Object.assign(new EventTarget(),{release:async()=>{__aan--}})}}})`);   // houdt iemand het scherm aan?
  await A.net(false); await tik('[data-qp-bekijk]'); await wacht('Opnieuw', `document.querySelector('.qpz [data-act="qpBladWeer"]')`); klopt('nog nooit geopend, en geen internet', await A.ev(`return $('.qpzmis p').textContent`), 'Geen internet.');
  await A.net(true); await tik('.qpz [data-act="qpBladWeer"]'); await wacht('twee kaartjes', beeld()); await plaat('9-kaartjes'); klopt('de kop', await kop(), 'Kaartje 1 van 2');
  await veeg([{ x: 330, y: 500 }], [{ x: 60, y: 500 }]); await sleep(700); klopt('na vegen', await kop(), 'Kaartje 2 van 2');
  const maat = `return Math.round(document.querySelectorAll('.qpzvak img')[1].getBoundingClientRect().width)`, was = await A.ev(maat); await veeg([{ x: 150, y: 420 }, { x: 240, y: 420 }], [{ x: 60, y: 420 }, { x: 330, y: 420 }]); await sleep(200); await plaat('10-ingezoomd');
  klopt('ingezoomd met twee vingers', await A.ev(maat) > was * 2.5, true); let adres = await adresNu(); klopt('open, en het scherm blijft aan', await over(adres), [true, 'er nog', 1]); await tik('.qpz [data-act="qpSluit"]'); await sleep(200);
  klopt('dicht, en het adres is weg', [...await over(adres), await A.ev(`return document.activeElement?.dataset.qpBekijk!=null`)], [false, 'weg', 0, true]);
  await A.net(false); await tik('[data-qp-bekijk]'); await wacht('zonder internet', beeld()); klopt('zonder internet ook', await kop(), 'Kaartje 1 van 2'); await A.net(true);
  const alleenDeLaag = `return [!!$('.qpz'),!!$('#ch-berichten')]`; await A.ev(`history.back()`); await sleep(500); klopt('de terugknop van de browser sluit alleen de kaartjes', await A.ev(alleenDeLaag), [false, true]);
  await tik('[data-qp-bekijk]'); await wacht('nog eens open', beeld()); for (const type of ['keyDown', 'keyUp']) await A.doe('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await sleep(500); klopt('Escape ook', await A.ev(alleenDeLaag), [false, true]);

  // ---- toch een ander kaartje, en dan gaat het scherm op andere manieren dicht ----
  await base.roep(BAAS.id, 'quiz_stuur', { prijs, tekst: 'Dit is een beter kaartje.', beelden: beelden.slice(2) }); await terug(); await wacht('het nieuwe bericht', `${KAART}.length===3`); klopt('alleen onder het nieuwste bericht een knop', await A.ev(`return ${KAART}.map(k=>!!k.querySelector('[data-qp-bekijk]'))`), [false, false, true]);
  await tik('[data-qp-bekijk]'); await wacht('één kaartje', beeld(1)); klopt('het nieuwe kaartje', [await kop(), base.log.filter(l => l.pad.includes('kaartjes/')).at(-1)?.pad.split('/').pop()], ['Je kaartjes', '3.png']);
  adres = await adresNu(); await A.ev(`(await import('/src/core/sheets.js')).show({k:'settings'});await w(300)`); klopt('er komt een ander scherm', await over(adres), [false, 'weg', 0]);
  await A.ev(`(await import('/src/core/sheets.js')).back();await w(700)`); await tik('[data-qp-bekijk]'); await wacht('weer open', beeld(1)); adres = await adresNu();
  const B = await o.nog('tabblad B'); await B.uitloggen(); await wacht('de poort', `!document.querySelector('#poort').hidden`); klopt('uitgelogd in een ander tabblad', await over(adres), [false, 'weg', 0]);

  klopt('geen fouten in de browser', [...new Set(A.fouten)].filter(f => !/preload|Failed to load resource|ERR_INTERNET|WebSocket/.test(f)), []); klopt('geen fouten in de database', [...new Set(base.fouten)], []);
} catch (e) { console.log('MIS ' + (e.stack || e) + '\nDatabase: ' + (base.fouten.join('\n') || 'geen fouten') + '\nLaatste verzoeken: ' + base.log.slice(-12).map(l => l.pad + ' ' + l.status).join(', ')); mis.push(String(e.message)) }
console.log(mis.length ? `\n${mis.length} mis` : '\nAlles goed'); await stop(mis.length ? 1 : 0);
