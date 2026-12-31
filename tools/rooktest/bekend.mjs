// Ontdek met bekende regisseurs (flags.ontdekBekend, features/ontdek/bekend) in een echte Chrome, op een telefoon, een tablet en een laptop. En zoals in de App
// Store, zonder dat voorbeeld: de tab is er pas als er echte makers zijn. En met eigen makers erbij (flags.ontdekNieuw): vanaf vier nemen die het over.
// node tools/rooktest/bekend.mjs <url van een dev-server> [--alleen=<deel van de naam>]     duurt ongeveer 20 seconden. Exit 1 als een proef mislukt.
// Er gaat niets naar TMDB. De regisseurs zijn hier verzonnen, met getekende gezichten (BEKENDEN in nepfilms.mjs): twee van de acht hebben geen foto of
// geen beeld van een film, en die slaat de app over.
import { startChrome, sleep } from './tabbladen-chrome.mjs';
import { zetMaat } from './breed-schermen.mjs';
import { nepOntdek } from './webkit/nepontdek.mjs';

const args = process.argv.slice(2), url = args.find(a => !a.startsWith('--')), alleen = (args.find(a => a.startsWith('--alleen=')) || '').slice(9).toLowerCase();
if (!url) { console.log('Gebruik: node tools/rooktest/bekend.mjs http://localhost:5173/'); process.exit(1) }
const { opstelling, sluit } = await startChrome(url);
setTimeout(() => { console.log('\nTOTALE TIMEOUT (120 s), gestopt.'); sluit().then(() => process.exit(1)) }, 120e3).unref();

const gelijk = (wat, echt, moet) => { if (JSON.stringify(echt) !== JSON.stringify(moet)) throw new Error(`${wat}: ${JSON.stringify(echt)}, verwacht ${JSON.stringify(moet)}`) };
/** Wacht tot de code hetzelfde teruggeeft als verwacht (hooguit 5 s). */
async function tot(t, wat, code, moet) { let nu; for (let i = 0; i < 100; i++) { nu = await t.ev(code); if (JSON.stringify(nu) === JSON.stringify(moet)) return; await sleep(50) } gelijk(wat, nu, moet) }
const ONTDEK = `await tot(()=>!$('#intro'));__kb.navigate('tab',{id:'ontdek'});`, MAKERS = ['Ayla Demir', 'Bo Hendriks', 'Kofi Sluis', 'Ravi Adan', 'Teun Vos', 'Yara Winter'];
/** Alle namen op de pagina: die op de grote foto en die van de banen. */
const NAMEN = `return [...document.querySelectorAll('#v-ontdek .fotonaam,#v-ontdek .baan h3')].map(e=>e.textContent.replace(/\\s+/g,' ').trim()).sort()`;
const naarOntdek = async t => { await t.ev(ONTDEK); await tot(t, 'de makers', NAMEN, MAKERS) };
/** De app opnieuw openen op Ontdek. eerste: er is nog niets bewaard. hangt: de server antwoordt niet. stuk: elk verzoek mislukt. */
async function open(t, { eerste = false, hangt = false, stuk = false }) {
  if (eerste) await t.ev(`localStorage.removeItem('kb-t-ontdek-bekend')`);
  t.hangt = hangt; t.geenNet = stuk; await t.herlaad(); await t.ev(ONTDEK + 'await w(300)');
}
/** Wat er staat zolang er geen makers zijn: [lege vakken, een melding met een knop]. */
const WACHT = `return [!!$('#v-ontdek .mkwacht[role="status"]'),!!$('#v-ontdek .empty [data-act="ontdekWeer"]')]`;
const ZIJWAARTS = `const v=$('#sheet').hidden?$('#scroller'):$('#panel');return Math.max(0,v.scrollWidth-v.clientWidth)`;

const proeven = [], proef = (naam, op, fn, { taal = 'nl', ...stand } = {}) => proeven.push({ naam, op, fn, taal, stand: { bekend: true, ...stand } });

const TEKST = { nl: ['Nog vijf makers', 'Een voorbeeld met bekende regisseurs. Zij doen niet mee met Fillem. Hun foto’s en films komen van TMDB.', 'Meer over'],
  en: ['Five more makers', 'An example with well-known directors. They are not involved with Fillem. Their photos and films come from TMDB.', 'More about'] };
for (const [op, taal] of [['telefoon', 'nl'], ['tablet', 'nl'], ['laptop', 'nl'], ['telefoon', 'en']]) proef(`Er staan makers met een foto en hun films, en dat het een voorbeeld is (${op}, ${taal})`, op, async ({ A }) => {
  await naarOntdek(A); const [kop, regel, meer] = TEKST[taal];
  gelijk('wie geen foto of film heeft, staat er niet bij', await A.ev(`return [$('#v-ontdek .mkbanen h2').textContent,document.querySelectorAll('#v-ontdek .baan').length]`), [kop, 5]);
  gelijk('het staat erbij', await A.ev(`return $('#v-ontdek .mkvoorbeeld').textContent`), regel);
  gelijk('op elke knop de hele naam', await A.ev(`return [...document.querySelectorAll('#v-ontdek .baan')].every(b=>b.querySelector('.baanknop .dicht').textContent==='${meer} '+b.querySelector('h3').textContent.replace(/\\s+/g,' ').trim())`), true);
  // geen woord dat we een echt mens in de mond leggen, geen crewfoto, en geen gaten in de tekst
  gelijk('geen citaat, geen crew, geen undefined', await A.ev(`const v=$('#v-ontdek');return [v.querySelectorAll('.citaat,.fotozegt,.mkmee,[data-mk-kijk]').length,/undefined|null|NaN/.test(v.innerHTML)]`), [0, false]);
  // het vak met de naam (met zijn eigen witruimte) begint pas naast de foto, ook in de even banen: die schoven eerst 3% op, en dan plakte de naam aan de foto
  const gaten = await A.ev(`return [...document.querySelectorAll('#v-ontdek .baan')].map(b=>{const [f,n]=['.baanik','.baantekst'].map(s=>b.querySelector(s).getBoundingClientRect());return Math.round(Math.max(n.left-f.right,f.left-n.right))})`);
  if (gaten.some(g => g < 0)) throw new Error('de naam staat te dicht op de foto: ' + JSON.stringify(gaten));
  gelijk('niets rolt zijwaarts', await A.ev(ZIJWAARTS), 0);
}, { taal });

proef('De staart van een g of j valt niet onder de grote foto af', 'telefoon', async ({ A }) => {
  await naarOntdek(A);
  for (const width of [320, 390, 440]) {
    await A.doe('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 2, mobile: true });
    // hoeveel pixels er onder de letters overblijven tot de rand van de foto (de foto knipt alles af wat eronderuit steekt)
    const over = await A.ev(`await document.fonts.ready;await w(120);const f=$('#v-ontdek .foto'),n=f.querySelector('.fotonaam'),x=document.createElement('canvas').getContext('2d');return [['Bo','Jong'],['Jip','Gijsberg']].map(([v,a])=>{
      n.style.setProperty('--n',a.length);n.innerHTML=v+' <br>'+a+'<i style="display:inline-block"></i>';const s=getComputedStyle(n);x.font=[s.fontWeight,s.fontSize,s.fontFamily].join(' ');
      return Math.round((f.getBoundingClientRect().bottom-n.lastChild.getBoundingClientRect().bottom-x.measureText(a).actualBoundingBoxDescent)*10)/10})`);
    if (over.some(p => !(p >= 1.5))) throw new Error(`op ${width} breed blijft er ${over.join(' en ')} px over`);
  }
});

proef('De films komen pas als een baan opengaat, en een tik opent het gewone filmscherm', 'telefoon', async ({ A }) => {
  await naarOntdek(A); const films = `return ['#baan-990003 template','#baan-990003 [data-open] img','#v-ontdek .baanmeer:not([hidden])'].map(s=>document.querySelectorAll(s).length)`;
  if (await A.ev(`return !$('[data-baan="990003"]')`)) await A.ev(`const b=await import('/src/features/ontdek/bekend/lijst.js');b.BEKEND.reverse();(await import('/src/core/shell.js')).buildTab('ontdek')`);   // deze week staat Kofi zelf op de grote foto
  gelijk('dicht: nog niets opgehaald', await A.ev(films), [1, 0, 0]);
  await A.ev(`click('[data-baan="990003"]');await w(300)`); gelijk('open: twee films', await A.ev(films), [0, 2, 1]); gelijk('de bekendste eerst', await A.ev(`return [...document.querySelectorAll('#baan-990003 [data-open] b')].map(e=>e.textContent)`), ['Walvis op zolder', 'Low Tide Radio']);
  await A.ev(`click('#baan-990003 [data-open]')`); await tot(A, 'het filmscherm', `const m=await import('/src/core/sheets.js');return [m.stapel().map(d=>d.k).join(),!!$('#panel .fkb')]`, ['film', true]);
  await A.ev(`(await import('/src/core/sheets.js')).closeSheet();await w(400)`); gelijk('terug: de baan is nog open', await A.ev(films), [0, 2, 1]);
  await A.ev(`click('#baan-990003 [data-person]')`); await tot(A, 'alle films van', `const m=await import('/src/core/sheets.js');return m.stapel().map(d=>d.k+':'+d.id).join()`, 'person:990003');
});

for (const op of ['telefoon', 'laptop']) proef(`De pagina van de maker van de week (${op})`, op, async ({ A }) => {
  await naarOntdek(A); const naam = await A.ev(`return $('#v-ontdek .fotonaam').textContent.replace(/\\s+/g,' ').trim()`); await A.ev(`click('#v-ontdek .foto');await tot(()=>$('#panel .makerpagina'));await w(500)`);
  gelijk('zelfde naam, met de regel dat het een voorbeeld is', await A.ev(`return [$('#panel .fotonaam').textContent.replace(/\\s+/g,' ').trim(),$('#panel .mkvoorbeeld')?.textContent.includes('niet mee met Fillem')]`), [naam, true]);
  gelijk('geen citaat, geen vragen, geen crew, geen undefined', await A.ev(`const p=$('#panel');return [p.querySelectorAll('.citaat,.fotozegt,.mkvragen,.mkmee,.mkhuis').length,/undefined|null|NaN/.test(p.innerHTML)]`), [0, false]);
  gelijk('niets rolt zijwaarts', await A.ev(ZIJWAARTS), 0);
  await A.ev(`click('#panel .btn.pri[data-open]')`); await tot(A, 'Meer over de film', `const m=await import('/src/core/sheets.js');return m.stapel().map(d=>d.k).join()`, 'makerWeek,film');
});

proef('Zolang ze onderweg zijn, staan er lege vakken; daarna vanzelf de makers', 'telefoon', async ({ A }) => {
  await open(A, { eerste: true, hangt: true }); gelijk('lege vakken', await A.ev(WACHT), [true, false]); gelijk('geen verzonnen makers', await A.ev(NAMEN), []);
  A.hangt = false; await tot(A, 'de makers', NAMEN, MAKERS); gelijk('de vakken zijn weg', await A.ev(WACHT), [false, false]);
});

proef('Lukt het niet, dan een melding met een knop; met internet gaat het vanzelf verder', 'telefoon', async ({ A }) => {
  await open(A, { eerste: true, stuk: true }); await tot(A, 'een storing', WACHT, [false, true]);
  A.geenNet = false; await A.ev(`click('#v-ontdek [data-act="ontdekWeer"]')`); await tot(A, 'met de knop', NAMEN, MAKERS);
  await open(A, { stuk: true }); gelijk('wat er al was, blijft bij een storing staan', await A.ev(NAMEN), MAKERS);
  await open(A, { eerste: true, stuk: true }); await A.net(false); await tot(A, 'zonder internet', WACHT, [false, true]); await A.net(true); await tot(A, 'vanzelf', NAMEN, MAKERS);
});

// ---- zoals in de App Store: geen voorbeeld ----
const uit = naam => ({ naam, aan: false, waarde: null }), WINKEL = { bekend: false, vlaggen: [uit('ontdekDemo')] }, vandaag = new Date().toISOString().slice(0, 10);
const MENU = `return [...document.querySelectorAll('#tabs [data-tab]:not(.merk)')].map(b=>b.dataset.tab)`, BOVENSTE = `return (await import('/src/core/sheets.js')).stapel().map(d=>d.k).join()`;
for (const [op, vlag] of [['telefoon', true], ['laptop', true], ['telefoon', false]]) proef(`App Store zonder makers: Ontdek staat niet in het menu, en heeft geen adres (${op}${vlag ? '' : ', echte makers uit'})`, op, async ({ A, wereld }) => {
  await tot(A, 'het menu', MENU, ['zoek', 'browse', 'sociaal', 'profiel']); await A.ev(`__kb.navigate('tab',{id:'ontdek'});await w(300)`); gelijk('je blijft op Start', await A.ev('return __kb.S.tab'), 'zoek');
  if (vlag) await tot(A, 'het antwoord is bewaard', `return !!localStorage.getItem('kb-ontdek')`, true);   // anders vraagt de volgende pagina het terecht nog eens
  const vragen = () => wereld.gevraagd.filter(x => x.includes('ontdek')).length, al = vragen();   // is de computer druk, dan vroeg de pagina van vóór het herladen (doe) het ook al
  for (const adres of ['ontdek', 'maker-van-de-week']) { await A.laad(adres); await tot(A, adres, BOVENSTE, 'onbekend') }
  await sleep(2500); gelijk('de app vraagt of er makers zijn, en daarna niet nog eens', [al > 0, vragen() - al], [vlag, 0]);
}, { ...WINKEL, vlaggen: [...WINKEL.vlaggen, ...(vlag ? [] : [uit('ontdekNieuw')])] });
for (const op of ['telefoon', 'laptop']) proef(`App Store met makers: de tab staat er vanzelf, en een link werkt ook op een nieuw toestel (${op})`, op, async ({ A }) => {
  gelijk('het menu', await A.ev(MENU), ['zoek', 'ontdek', 'browse', 'sociaal', 'profiel']); await A.ev(ONTDEK); await tot(A, 'de maker van de week', `return $('#v-ontdek .fotonaam')?.textContent.replace(/\\s+/g,' ').trim()`, 'Yara Boumans');
  gelijk('niets over een voorbeeld', await A.ev(`return document.querySelectorAll('#v-ontdek .mkvoorbeeld').length`), 0);
  await A.ev(`localStorage.removeItem('kb-ontdek')`); await A.laad('ontdek'); await tot(A, 'de link naar Ontdek', `return [__kb.S.tab,!!$('#v-ontdek .fotonaam')]`, ['ontdek', true]);
}, { ...WINKEL, ontdek: nepOntdek(vandaag) });

// ---- de testversie, met de vlaggen zoals ze zijn: de regisseurs, tot er vier eigen makers zijn ----
const EIGEN = nepOntdek(vandaag), VAN = [EIGEN.week.maker_id, ...EIGEN.makers.map(m => m.id).filter(id => id !== EIGEN.week.maker_id)], eerste = n => ({ ...EIGEN, huizen: [], vertoningen: [], makers: EIGEN.makers.filter(m => VAN.slice(0, n).includes(m.id)), films: EIGEN.films.filter(f => VAN.slice(0, n).includes(f.maker_id)) });
proef('Testversie met drie eigen makers: de regisseurs staan er nog', 'telefoon', async ({ A, wereld }) => {
  await naarOntdek(A); gelijk('er is wel naar gevraagd', wereld.gevraagd.some(x => x.includes('rpc/ontdek')), true); await sleep(500); gelijk('en ze blijven', await A.ev(NAMEN), MAKERS);
}, { ontdek: eerste(3) });
proef('Testversie met vier eigen makers: alleen die staan er, en niets over een voorbeeld', 'telefoon', async ({ A }) => {
  await A.ev(ONTDEK); await tot(A, 'de eigen makers', NAMEN, eerste(4).makers.map(m => `${m.voornaam} ${m.achternaam}`).sort()); gelijk('geen voorbeeld', await A.ev(`return document.querySelectorAll('#v-ontdek .mkvoorbeeld').length`), 0);
}, { ontdek: eerste(4) });

const rij = proeven.filter(p => p.naam.toLowerCase().includes(alleen)), t0 = Date.now(); let mis = 0;
async function doe(p) {
  let o = null; const begin = Date.now();
  try {
    o = await opstelling({ een: true, account: true, films: true, ...p.stand }); await zetMaat(o, p.op);
    await o.A.ev(`(await import('/src/core/settings.js')).setSetting('taal','${p.taal}')`); await o.A.herlaad(); await p.fn(o);
    const f = o.A.fouten.filter(x => !/Sync mislukt|offline|Failed to fetch|AuthRetryable/i.test(x)); if (f.length) throw new Error('fouten in de console: ' + f.slice(0, 3).join(' | '));
    console.log(`goed    ${p.naam} (${((Date.now() - begin) / 1000).toFixed(1)} s)`);
  } catch (e) { mis++; console.log(`MIS     ${p.naam}\n        ${e.message}` + (o?.A.fouten.length ? `\n        console: ${o.A.fouten.slice(0, 3).join(' | ')}` : '')) }
  if (o) await o.weg();
}
await Promise.all(Array.from({ length: 4 }, async () => { while (rij.length) await doe(rij.shift()) }));
console.log(`\n${mis ? mis + ' proef/proeven mis.' : 'alles goed'} (${Math.round((Date.now() - t0) / 1000)} s)`);
await sluit(); process.exit(mis ? 1 : 0);
