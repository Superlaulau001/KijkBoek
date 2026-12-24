// De filmquiz beheren (features/quizbeheer, flags.quizBeheer) in een echte Chrome, met een nagebootste server die op elk moment van de week kan staan.
// node tools/rooktest/quizbeheer.mjs <url van een dev-server> [--alleen=<deel van de naam>] [--foto=<map>] [--deel=1/2] [--maat=telefoon,tablet,laptop] [--taal=en]
// [--letters=130]     Exit 1 als een proef mislukt. --foto zet elk scherm op de foto. Er gaat niets naar Supabase. De mensen en de films zijn verzonnen.
import { mkdtempSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { startChrome, sleep } from './tabbladen-chrome.mjs';
import { foto as maakFoto, zetMaat } from './breed-schermen.mjs';
import { ams } from '../../test/hulp/nepquizbeheer.js';
import { TEKST, quizWereld } from './quizbeheer-wereld.mjs';

const args = process.argv.slice(2), url = args.find(a => !a.startsWith('--')), optie = n => (args.find(a => a.startsWith(`--${n}=`)) || '').slice(n.length + 3);
if (!url) { console.log('Gebruik: node tools/rooktest/quizbeheer.mjs http://localhost:5173/'); process.exit(1) }
const alleen = optie('alleen').toLowerCase(), fotos = optie('foto'), taal = optie('taal') || 'nl', letters = +(optie('letters') || 100), maten = (optie('maat') || 'telefoon').split(',');
if (fotos) mkdirSync(fotos, { recursive: true });
const { opstelling, sluit } = await startChrome(url), map = mkdtempSync(tmpdir() + '/fillem-quizbeheer-');
setTimeout(() => { console.log('\nTOTALE TIMEOUT (150 s), gestopt.'); sluit().then(() => process.exit(1)) }, 150e3).unref();

const gelijk = (wat, echt, moet) => { if (JSON.stringify(echt) !== JSON.stringify(moet)) throw new Error(`${wat}: ${JSON.stringify(echt)}, verwacht ${JSON.stringify(moet)}`) };
async function tot(t, wat, code, moet) { let nu; for (let i = 0; i < 120; i++) { nu = await t.ev(code); if (JSON.stringify(nu) === JSON.stringify(moet)) return; await sleep(50) } gelijk(wat, nu, moet) }
/** Een foto van het scherm, en van het hele scherm als er meer onder staat (heel). Kijkt ook of alles past en of er geen sleutel of 'undefined' in beeld staat. */
async function kijk(o, naam, { heel = false, past = true } = {}) {
  const { A } = o; if (fotos) writeFileSync(`${fotos}/${o.maat}-${naam}.png`, await maakFoto(o, 'png')); else await sleep(300);
  if (past) gelijk(naam + ': past het?', await A.ev(`const p=$('#panel');return [p.scrollWidth-p.clientWidth,(/undefined|null|NaN|quizbeheer\\.|\\[object/.exec(p.innerHTML.replace(/<img[^>]*>/g,''))||[''])[0],
    [...p.querySelectorAll('button,a,input,select,textarea')].filter(e=>{const r=e.getBoundingClientRect(),n=getComputedStyle(e,'::after');return r.width&&(r.height<43.5||r.width<43.5)&&!e.matches('.switch input,.vo')&&!(n.content!=='none'&&n.position==='absolute')&&!e.closest('label,.kopbalk')&&!e.matches('.grab')}).map(e=>e.outerHTML.slice(0,90))]`), [0, '', []]);
  if (!heel || !fotos) return;
  const [y, hoog] = await A.ev(`const p=$('#panel');return [p.clientHeight,p.scrollHeight]`);
  for (let i = 1; (i - 1) * (y - 90) < hoog - y - 4 && i < 7; i++) { await A.ev(`$('#panel').scrollTop=${i * (y - 90)};await w(80)`); writeFileSync(`${fotos}/${o.maat}-${naam}-${i + 1}.png`, await maakFoto(o, 'png')) }
  await A.ev(`$('#panel').scrollTop=0;await w(60)`);
}
const open = async o => { await o.A.ev(`await sheet({k:'settings'});await tot(()=>$('[data-act="qbOpen"]'));click('[data-act="qbOpen"]');await tot(()=>$('.qbkop'));await w(400)`) };

/** De tekst zoals hij uit een chat komt, met een paar fouten erin: een te lang antwoord, een antwoord dat ontbreekt, een film die er niet bij hoort en een regel ertussen. */
const KAPOT = 'Hier zijn de 15 vragen voor deze week:\n\n' + TEKST.replace('C: Bo Hendriks', 'C: Een maker van wie niemand de naam nog precies weet').replace('A: Een maand\n', '').replace('Film: Kamer zonder nummer\nBron', 'Film: Maanpost\nBron').replace(/^([A-D]): /gm, '- $1) ') + '\n\nVeel plezier woensdag!';

const proeven = [], proef = (naam, fn, server) => proeven.push({ naam, fn, server });

proef('Overzicht: in Instellingen, en op elk moment van de week', async o => {
  const { A } = o, s = o.wereld.makers;
  await A.ev(`await sheet({k:'settings'});await tot(()=>$('[data-act="qbOpen"]'));await w(500);$('[data-act="qbOpen"]').scrollIntoView({block:'center'});await w(200)`); await kijk(o, 'blok', { past: false });
  await open(o); await kijk(o, 'overzicht-zaterdag', { heel: true });
  await A.ev(`click('[data-act="qbOverslaan"]');click('[data-act="qbOud"]');await w(200)`); await kijk(o, 'overzicht-open', { heel: true });
  for (const [naam, dag, tijd] of [['open', '2027-01-17', '15:10'], ['maandag', '2027-01-18', '13:00'], ['bezig', '2027-01-20', '20:01'], ['nakijken', '2027-01-20', '21:15'], ['uitslag', '2027-01-21', '12:20']]) {
    if (naam === 'open') s.erbij(s.deze, [['sanne', 'Sanne de Wit'], ['bo', 'Bo Tan'], ['kim', 'Kim']]);
    if (naam === 'maandag') s.erbij(s.deze, [['pim', 'Pim', .9], ['noor', 'Noor', .8], ['daan', 'Daan', .7]]);
    if (naam === 'bezig') s.deze.vragen = (await import('./quizbeheer-wereld.mjs')).VRAGEN.map((v, i) => ({ nr: i + 1, geschrapt: false, ...v }));
    s.klok(dag, tijd); await A.ev(`(await import('/src/core/sheets.js')).closeSheet();await w(400)`); await open(o);
    await kijk(o, 'overzicht-' + naam, { heel: naam === 'uitslag' });
  }
}, () => quizWereld('2027-01-16', '10:00', { films: 3, vragen: 0 }));

/** Een week openen vanuit het overzicht. */
const week = async (o, naam, opties) => { await open(o); await o.A.ev(`click('[data-qb-week="${o.wereld.makers.deze.id}"]');await tot(()=>$('#qb-genre')||$('.kopbalk .konder'));await w(500)`); if (naam) await kijk(o, naam, opties) };
/** Een venster over deze week. */
const naar = (o, k, wacht, meer = '') => o.A.ev(`const w0=(await import('/src/features/quizbeheer/week-actions.js')).openWeek;await w0('${k}','${o.wereld.makers.deze.id}'${meer});await tot(()=>$('${wacht}'));await w(400)`);

proef('Week: van klaarzetten tot nakijken', async o => {
  const { A } = o, s = o.wereld.makers; await week(o, 'week-straks', { heel: true });
  await A.ev(`click('[data-act="qbAf"]');await w(100)`); await kijk(o, 'week-overslaan', { heel: true });
  await A.ev(`await w(600);click('[data-act="qbAf"]');await tot(()=>$('[data-act="qbDoor"]'));await w(300)`); await kijk(o, 'week-overgeslagen');
  await A.ev(`click('[data-act="qbDoor"]');await tot(()=>$('[data-act="qbAf"]'));await w(300)`); gelijk('gaat weer door', s.deze.afgezegd_om, null);
  await A.ev(`$('#qb-genre').value='western';$('#qb-genre').dispatchEvent(new Event('change',{bubbles:true}))`);
  await tot(A, 'het genre', `return $('.kopbalk h1').textContent`, 'Western'); gelijk('het genre op de server', s.deze.genre, 'western');
}, () => quizWereld('2027-01-16', '10:00', { films: 3, vragen: 0 }));

for (const [naam, dag, tijd, meer] of [['open', '2027-01-17', '15:10', { vragen: 13, aantal: 9 }], ['maandag', '2027-01-18', '13:00', { films: 4, vragen: 0 }], ['klaar', '2027-01-20', '18:30', {}], ['bezig', '2027-01-20', '20:01', {}], ['nakijken', '2027-01-20', '21:15', {}], ['geenvragen', '2027-01-20', '19:10', { vragen: 9 }], ['teweinig', '2027-01-18', '09:00', { aantal: 3 }]])
  proef('Week ' + naam, async o => { await week(o, 'week-' + naam, { heel: true }) }, () => quizWereld(dag, tijd, meer));

const zetVeld = (id, waarde) => `{const e=$('#${id}');e.focus();e.value=${JSON.stringify(waarde)};e.dispatchEvent(new Event('input',{bubbles:true}))}`;
proef('Films kiezen', async o => {
  const { A } = o, s = o.wereld.makers; await week(o);
  await A.ev(`click('[data-qb-films]');await tot(()=>document.querySelectorAll('.qbfilms button').length>10);await w(700)`);
  await kijk(o, 'films', { heel: true });
  await A.ev(`${zetVeld('qb-zoek', 'perron')};await tot(()=>[...document.querySelectorAll('.qbzoek .vo')].some(x=>/Perron/.test(x.textContent)));await w(500)`);
  await kijk(o, 'films-zoeken');
  await A.ev(`[...document.querySelectorAll('.qbzoek button')].find(b=>/Perron 5a/.test(b.textContent)).click();await tot(()=>document.querySelectorAll('#qb-vakken [data-film]').length===4);await w(500)`); gelijk('op de server', s.deze.films.length, 4);
  await A.ev(`$('#qb-zoek').value='';$('#qb-zoek').dispatchEvent(new Event('input',{bubbles:true}));await w(300);for(const b of [...document.querySelectorAll('.qbfilms button:not(.on)')].slice(0,5)){b.click();await w(30)}await w(900)`); await kijk(o, 'films-vol'); await tot(A, 'acht films', `return document.querySelectorAll('#qb-vakken [data-film]').length`, 8); gelijk('acht op de server', s.deze.films.length, 8);
  await A.ev(`$('#qb-vakken button').click();await w(500)`); gelijk('een eraf', s.deze.films.length, 7);
  s.stuk = () => 'voor'; await A.ev(`$('#qb-vakken button').click();await tot(()=>$('#qb-filmstand .poort-fout'));await w(200)`); await kijk(o, 'films-fout');
  s.stuk = null; await A.ev(`click('[data-act="qbFilmsNog"]');await w(500)`); gelijk('alsnog', s.deze.films.length, 6);
}, () => quizWereld('2027-01-16', '10:00', { films: 3, vragen: 0 }));

proef('Vragen plakken', async o => {
  const { A } = o, s = o.wereld.makers; await week(o); await A.ev(`click('[data-qb-vragen]');await tot(()=>$('[data-qb-plak]'));await w(500)`);
  await kijk(o, 'vragen-leeg');
  await A.ev(`click('[data-qb-plak]');await tot(()=>$('#qb-tekst'));await w(500)`); await kijk(o, 'plak-leeg');
  await A.ev(`${zetVeld('qb-tekst', 'Hoi Laurens, hier zijn ze!')};await tot(()=>$('#qb-gelezen .poort-fout'));await w(200)`); await kijk(o, 'plak-niets');
  await A.ev(`${zetVeld('qb-tekst', '')};${zetVeld('qb-tekst', KAPOT)};await tot(()=>$('.qbvb'));await w(400)`); await kijk(o, 'plak-gelezen', { heel: true });
  await A.ev(`click('[data-act="qbNeemOver"]');await tot(()=>$('.qblijst'));await w(700)`); await kijk(o, 'vragen-deels', { heel: true });
  gelijk('dertien op de server', s.deze.vragen.length, 13);
}, () => quizWereld('2027-01-16', '10:00', { films: 5, vragen: 0 }));

proef('Vragen bewerken', async o => {
  const { A } = o, s = o.wereld.makers; await week(o);
  await A.ev(`click('[data-qb-vragen]');await tot(()=>$('[data-qb-plak]'));click('[data-qb-plak]');await tot(()=>$('#qb-tekst'));${zetVeld('qb-tekst', KAPOT)};await tot(()=>$('.qbvb'));click('[data-act="qbNeemOver"]');await tot(()=>$('.qblijst'));await w(700)`);
  await A.ev(`click('[data-qb-vraag$="/6"]');await tot(()=>$('#qb-a2'));await w(500)`); await kijk(o, 'vraag-mis', { heel: true });
  await A.ev(`${zetVeld('qb-a2', 'Een hotel met te veel kamers')};await w(2600)`); await kijk(o, 'vraag-goed'); gelijk('veertien', s.deze.vragen.length, 14);
  await A.ev(`click('[data-qb-goed="2"]');click('[data-qb-niveau="moeilijk"]');await w(100)`); await kijk(o, 'vraag-ander');
  await A.ev(`click('[data-qb-goed="1"]');click('[data-qb-niveau="gemiddeld"]');click('.kopbalk [data-act="back"]');await w(500);click('[data-qb-vraag$="/9"]');await tot(()=>$('#qb-a0'));${zetVeld('qb-a0', 'Een maand')};click('.kopbalk [data-act="back"]');await w(3000)`);
  gelijk('vijftien', s.deze.vragen.length, 15); await kijk(o, 'vragen-klaar', { heel: true });
}, () => quizWereld('2027-01-16', '10:00', { films: 5, vragen: 0 }));

proef('Verzetten', async o => {
  const { A } = o, s = o.wereld.makers; await week(o); await A.ev(`$('[data-qb-tijd]').click();await tot(()=>$('#qb-dag'));await w(500)`);
  await kijk(o, 'verzetten');
  await A.ev(`${zetVeld('qb-dag', '2027-01-17')};await w(100)`); await kijk(o, 'verzetten-kan-niet');
  await A.ev(`${zetVeld('qb-dag', '2027-01-21')};${zetVeld('qb-uur', '21:00')};await w(100);click('[data-act="qbVerzet"]');await w(150)`);
  await kijk(o, 'verzetten-zeker');
  await A.ev(`await w(600);click('[data-act="qbVerzet"]');await tot(()=>!$('#qb-dag'));await w(500)`);
  gelijk('verzet', new Date(s.deze.start_op).toISOString(), '2027-01-21T20:00:00.000Z'); await kijk(o, 'verzet', { heel: true });
}, () => quizWereld('2027-01-18', '09:00', { vragen: 0 }));

proef('Nakijken: een speler, een vraag, en uitsluiten', async o => {
  const { A } = o, s = o.wereld.makers; await week(o); await A.ev(`click('[data-qb-spelers]');await w(700)`); await kijk(o, 'spelers', { heel: true });
  await A.ev(`click('.kopbalk [data-act="back"]');await w(400)`);
  await A.ev(`document.querySelectorAll('[data-qb-speler]')[4].click();await w(700)`); await kijk(o, 'speler');
  await A.ev(`click('[data-act="qbUitsluiten"]');await w(300)`); await kijk(o, 'speler-reden');
  await A.ev(`click('[data-act="qbUitsluiten"]');await w(200)`); await kijk(o, 'speler-leeg');
  await A.ev(`${zetVeld('qb-reden', 'Je speelde met twee accounts.')};click('[data-act="qbUitsluiten"]');await tot(()=>$('[data-act="qbTerugzetten"]'));await w(300)`); await kijk(o, 'speler-uit');
  gelijk('uitgesloten', s.deze.deelnemers.filter(d => d.reden).length, 1);
  await A.ev(`click('[data-act="qbTerugzetten"]');await tot(()=>$('[data-act="qbUitsluiten"]'));(await import('/src/core/sheets.js')).back();await w(500)`);
  await A.ev(`document.querySelectorAll('[data-qb-nakijk]')[6].click();await w(700)`); await kijk(o, 'nakijk');
  await A.ev(`click('[data-act="qbSchrap"]');await w(500)`); await kijk(o, 'nakijk-geschrapt'); gelijk('geschrapt', s.deze.vragen[6].geschrapt, true);
  await A.ev(`(await import('/src/core/sheets.js')).back();await w(500);document.querySelectorAll('[data-qb-nakijk]')[6].scrollIntoView({block:'center'});await w(200)`); await kijk(o, 'nakijken-geschrapt');
}, () => quizWereld('2027-01-20', '21:15'));

/** Een verzonnen kaartje als png in de pagina: → een Blob in window.kaart. */
const KAART = `const c=document.createElement('canvas');c.width=1179;c.height=2556;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,1179,2556);x.fillStyle='#7a1f33';x.fillRect(0,0,1179,520);x.fillStyle='#fff';x.font='600 84px sans-serif';x.fillText('Filmhuis De Hoek',90,300);
  x.fillStyle='#111';x.font='600 96px sans-serif';x.fillText('Maanpost',90,720);x.font='56px sans-serif';x.fillText('vrijdag 29 januari, 20.15',90,830);x.fillText('Zaal 2, rij 5, stoel '+(7+n),90,920);let z=11+n;for(let i=0;i<29;i++)for(let j=0;j<29;j++){z=(z*1103515245+12345)%2147483648;const hoek=(i<7&&j<7)||(i<7&&j>21)||(i>21&&j<7);if(hoek?(i%22%6===0||j%22%6===0||(i%22>1&&i%22<5&&j%22>1&&j%22<5)):z>1073741824)x.fillRect(180+j*28,1160+i*28,28,28)}
  const b=await new Promise(r=>c.toBlob(r,'image/png'));`;
const kiesBeelden = n => `const dt=new DataTransfer();for(let n=0;n<${n};n++){${KAART}dt.items.add(new File([b],'kaart'+n+'.png',{type:'image/png'}))}const el=$('#qb-beeld');el.files=dt.files;el.dispatchEvent(new Event('change',{bubbles:true}));await tot(()=>document.querySelectorAll('.qbbeelden img').length>=${n});await w(500)`;
const vorigeWeek = async o => { const s = o.wereld.makers; s.plaat = { type: 'image/png', body: await o.A.ev(`const n=0;${KAART}return btoa([...new Uint8Array(await b.arrayBuffer())].map(x=>String.fromCharCode(x)).join(''))`) }; await open(o); await o.A.ev(`(await import('/src/features/quizbeheer/week-actions.js')).openWeek('quizWeek','${s.vorige.id}');await tot(()=>$('.qbgesprek'));await w(700)`) };

proef('Prijs: de winnaar koos, kaartjes kiezen en sturen', async o => {
  const { A } = o, s = o.wereld.makers; await vorigeWeek(o); await kijk(o, 'prijs-ingevuld', { heel: true });
  await A.ev(`window.klembord='';Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{window.klembord=t}}});click('[data-qb-kopie="film"]');await w(300)`); gelijk('gekopieerd', await A.ev('return window.klembord'), 'Maanpost'); await kijk(o, 'prijs-gekopieerd');
  await A.ev(`click('[data-act="qbKopieAlles"]');await w(100)`);
  gelijk('alles gekopieerd', await A.ev('return window.klembord'), taal === 'nl' ? 'Film: Maanpost\nAls dat niet lukt: De goudvis zwijgt\nBioscoop: Filmhuis De Hoek, Utrecht\nDag: Vrijdag 29 januari\nWanneer: ’s Avonds' : 'Film: Maanpost\nIf that does not work: De goudvis zwijgt\nCinema: Filmhuis De Hoek, Utrecht\nDay: Friday, January 29\nWhen: In the evening');
  await A.ev(`${kiesBeelden(2)};$('.qbbeelden').scrollIntoView({block:'center'});await w(300)`); await kijk(o, 'prijs-gekozen');
  await A.ev(`click('[data-act="qbStuurBeelden"]');await w(200)`); await kijk(o, 'prijs-zeker'); s.stuk = naam => (naam === 'quiz_stuur' ? 'voor' : null);
  await A.ev(`await w(600);click('[data-act="qbStuurBeelden"]');await tot(()=>$('.poort-fout'));await w(200)`); await kijk(o, 'prijs-fout');
  gelijk('de plaatjes staan al in de bak', Object.keys(s.bak).length, 2); s.stuk = null;
  await A.ev(`click('[data-act="qbStuurBeelden"]');await tot(()=>$('[data-act="qbAndere"]'));await w(900);$('#panel').scrollTop=0;await w(200)`);
  await kijk(o, 'prijs-gestuurd', { heel: true });
  gelijk('verstuurd, elk plaatje één keer', [s.huidige(s.vorige).beelden.length, Object.keys(s.bak).length, s.mails.filter(m => m[0] === 'kaartjes').length], [2, 2, 1]);
}, () => quizWereld('2027-01-15', '10:00', { vorige: 'ingevuld' }));

proef('Prijs: praten met de winnaar, en opnieuw laten invullen', async o => {
  const { A } = o, s = o.wereld.makers; await open(o); await kijk(o, 'overzicht-schreef'); await vorigeWeek(o); await kijk(o, 'prijs-schreef', { heel: true });
  await A.ev(`${`{const e=$('[data-qb-antwoord]');e.focus();e.value='Hoi! Ja hoor, zaterdag kan ook.\\nIk zet het kaartje weer open, dan kun je de dag veranderen.';e.dispatchEvent(new Event('input',{bubbles:true}))}`};await w(200);$('.ginvoer').scrollIntoView({block:'center'});await w(200)`); await kijk(o, 'prijs-typen');
  await A.ev(`click('[data-qb-stuur]');await tot(()=>document.querySelectorAll('.gb.jij').length===2);await w(400);$('.ginvoer').scrollIntoView({block:'center'});await w(200)`); await kijk(o, 'prijs-antwoord'); gelijk('het vak is leeg', await A.ev(`return $('[data-qb-antwoord]').value`), '');
  await A.ev(`click('[data-act="qbHeropen"]');await w(200)`); await kijk(o, 'prijs-heropen');
  await A.ev(`await w(600);click('[data-act="qbHeropen"]');await tot(()=>!$('[data-act="qbHeropen"]'));$('#panel').scrollTop=0;await w(400)`);
  await kijk(o, 'prijs-open');
}, () => quizWereld('2027-01-15', '10:00', { vorige: 'schreef' }));

proef('Prijs: niet gereageerd, dus door naar de volgende', async o => {
  const { A } = o, s = o.wereld.makers; await open(o); await kijk(o, 'overzicht-stil'); await vorigeWeek(o); await kijk(o, 'prijs-stil', { heel: true });
  await A.ev(`click('[data-act="qbGeefDoor"]');await w(200)`); await kijk(o, 'prijs-doorgeven');
  await A.ev(`await w(600);click('[data-act="qbGeefDoor"]');await tot(()=>$('[data-qb-eerder]'));$('#panel').scrollTop=0;await w(400)`);
  await kijk(o, 'prijs-doorgegeven', { heel: true });
  gelijk('twee prijzen', s.vorige.prijzen.map(p => p.vervallen), [false, true]);
}, () => quizWereld('2027-01-22', '09:00', { vorige: 'stil' }));

proef('Overzicht: de quiz staat uit, en een fout', async o => {
  const { A } = o, s = o.wereld.makers; await open(o); await kijk(o, 'overzicht-uit');
  await A.ev(`$('#qb-aan').click();await tot(()=>document.querySelectorAll('.qbrij').length>5);await w(300)`); await kijk(o, 'overzicht-aan', { heel: true });
  gelijk('de quiz is aan', [s.aan, s.weken.length], [true, 5]);
  s.stuk = () => 'voor'; await A.ev(`click('.kopbalk [data-act="back"]');await w(500);click('[data-act="qbOpen"]');await tot(()=>$('.poort-fout'));await w(300)`); await kijk(o, 'overzicht-fout');
}, () => quizWereld('2027-01-16', '10:00', { uit: true }));

const [deel, delen] = (optie('deel') || '1/1').split('/').map(Number), t0 = Date.now(); let mis = 0;
const rij = maten.flatMap(maat => proeven.map(p => ({ ...p, maat }))).filter((p, i) => p.naam.toLowerCase().includes(alleen) && i % delen === deel - 1);
async function doe(p) {
  let o = null; const begin = Date.now(), naam = `${p.naam}${maten.length > 1 ? ` (${p.maat})` : ''}`;
  try {
    o = await opstelling({ een: true, account: true, films: true, makers: p.server(), vlaggen: [{ naam: 'quizBeheer', aan: true, waarde: null }] });
    o.maat = p.maat; await zetMaat(o, p.maat);
    await o.A.ev(`(await import('/src/core/settings.js')).setSetting('taal','${taal}')`); await o.A.herlaad();
    if (letters !== 100) await o.A.ev(`document.documentElement.style.fontSize='${letters}%'`);
    await p.fn(o);
    const f = o.A.fouten.filter(x => !/Sync mislukt|offline|Failed to fetch|status of (?:500|404|400)/i.test(x));
    if (f.length) throw new Error('fouten in de console: ' + f.slice(0, 3).join(' | '));
    console.log(`goed    ${naam} (${((Date.now() - begin) / 1000).toFixed(1)} s)`);
  } catch (e) {
    mis++; if (o && fotos) await maakFoto(o, 'png').then(b => writeFileSync(`${fotos}/MIS-${naam.slice(0, 24).replace(/\W/g, '_')}.png`, b)).catch(() => {});
    console.log(`MIS     ${naam}\n        ${e.message}` + (o?.A.fouten.length ? `\n        console: ${o.A.fouten.slice(0, 3).join(' | ')}` : ''));
  }
  if (o) await o.weg();
}
await Promise.all(Array.from({ length: 3 }, async () => { while (rij.length) await doe(rij.shift()) }));
console.log(`\n${mis ? mis + ' proef/proeven mis.' : 'alles goed'} (${Math.round((Date.now() - t0) / 1000)} s)`);
rmSync(map, { recursive: true, force: true }); await sluit(); process.exit(mis ? 1 : 0);
