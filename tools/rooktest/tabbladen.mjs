// Twee tabbladen naast elkaar, en een 'telefoon' op hetzelfde account: raak je nooit iets kwijt? (docs/plan-website.md, stap 1)
// node tools/rooktest/tabbladen.mjs <url> [--alleen=<deel van de naam>] [--samen=<hoeveel proeven tegelijk>] [--zonder]
// --zonder: met de vlag tabbladen uit (de noodrem, zoals op afstand). Dan horen de meeste proeven te mislukken: zo zie je dat ze scherp zijn.
// De url is die van een dev-server (window.__kb). Verse Chrome, nagebootste Supabase en TMDB: er gaat niets naar buiten en er is geen backup
// nodig. Duurt ongeveer een halve minuut. Exit 1 als een proef mislukt. De snelle versies van deze proeven staan in test/tabbladen*.test.js.
import { availableParallelism, loadavg } from 'node:os';
import { startChrome, sleep, LAURA, SAM, NAAR_INLOGGEN } from './tabbladen-chrome.mjs';

const args = process.argv.slice(2), [url] = args.filter(a => !a.startsWith('--')), optie = (n, anders) => (args.find(a => a.startsWith(`--${n}=`)) || '').split('=')[1] || anders;
if (!url) { console.log('Gebruik: node tools/rooktest/tabbladen.mjs http://localhost:5173/'); process.exit(1) }
const { opstelling, sluit } = await startChrome(url, args.includes('--zonder') ? { vlaggen: [{ naam: 'tabbladen', aan: false, waarde: null }] } : {});
const druk = () => (loadavg()[0] > 3 * availableParallelism() ? ` De computer is erg druk (${Math.round(loadavg()[0])} taken voor ${availableParallelism()} kernen): probeer het straks nog eens.` : '');
setTimeout(() => { console.log('\nTOTALE TIMEOUT (100 s), gestopt.' + druk()); sluit().then(() => process.exit(1)) }, 100e3).unref();

const D = '2026-12-01', beurt = (r, extra = {}) => ({ d: D, r, rev: '', at: 1000, ...extra });
const zetFilm = (t, id, velden = {}) => t.ev(`await store.films.put({key:'m${id}',id:${id},t:'Testfilm ${id}',rating:null,watch:false,logs:[],upd:Date.now(),...${JSON.stringify(velden)}})`);
const gelijk = (wat, echt, moet) => { if (JSON.stringify(echt) !== JSON.stringify(moet)) throw new Error(`${wat}: ${JSON.stringify(echt)}, verwacht ${JSON.stringify(moet)}`) };
const PAS = `click('.ftijd [data-kb-pas]');await tot(()=>$('#srow'));`, KLAAR = `await w(350);click('.finvoer [data-act="kbDicht"]');await w(250);`;
const kort = f => f && [f.cijfer, f.kijklijst, f.beurten.length];
const eenFilm = r => A => zetFilm(A, 603, { rating: r, logs: [beurt(r)] }), opLijst = A => zetFilm(A, 603, { watch: true });

const proeven = [];
const proef = (naam, opties, fn) => proeven.push({ naam, opties, fn });

proef('Zelfde film: cijfer in A, kijklijst in B; B laat het cijfer meteen zien', { begin: eenFilm(40) }, async ({ A, B }) => {
  await B.ev(`await open(603);await openMenu()`); gelijk('B begint met', await B.ev(`return scherm()`), { sterren: ['2,0'], kijklijst: 'false', fav: 'false' }); await B.ev(`click('#panel .fmklaar');await w(200)`);
  await A.ev(`await open(603);${PAS}await ster(4.5);${KLAAR}await openMenu()`);
  await B.ev(`await tot(()=>scherm().sterren[0]==='4,5')`);
  await B.ev(`await inMenu('watch')`); await A.ev(`await tot(()=>scherm().kijklijst==='true')`);   // A had het menu al open
  await Promise.all([A.herlaad(), B.herlaad()]);
  for (const t of [A, B]) gelijk(t.naam + ' na verversen', kort(await t.ev(`return film(603)`)), [90, true, 1]);
});

proef('B stond stil terwijl A het cijfer gaf, en tikt meteen bij het wakker worden', { begin: eenFilm(40) }, async ({ A, B }) => {
  await B.ev(`await open(603);await openMenu()`); await B.slaap();
  await A.ev(`await open(603);${PAS}await ster(4.5);${KLAAR}`);
  await B.wakker(); await B.ev(`click('#panel [data-act="watch"]');await tot(()=>$('#panel #sval').textContent.replace('.',',')==='4,5'&&scherm().kijklijst==='true');click('#panel .fmklaar');await tot(()=>scherm().sterren[0]==='4,5')`);
  await A.herlaad(); gelijk('na verversen', kort(await A.ev(`return film(603)`)), [90, true, 1]);
});

proef('Zelfde nieuwe film: kijklijst in A, gezien met cijfer in B', {}, async ({ A, B }) => {
  await Promise.all([A, B].map(t => t.ev(`await open(604)`)));
  await A.ev(`await inMenu('watch')`);
  await B.ev(`await openMenu();click('#panel [data-act="gezien"]');await tot(()=>$('#panel .fmenu.gezien'));await ster(4);await tot(()=>film(604).cijfer===80)`);
  const nu = await B.ev(`await w(300);return film(604)`); gelijk('B', kort(nu), [80, false, 1]);
  await Promise.all([A.herlaad(), B.herlaad()]);
  for (const t of [A, B]) gelijk(t.naam + ' na verversen', await t.ev(`return film(604)`), nu);
});

proef('Je typt een review in B terwijl A het cijfer verandert', { begin: eenFilm(40) }, async ({ A, B }) => {
  await B.voor(true); await B.ev(`await open(603);${PAS}$('#rev').focus()`); await B.doe('Input.insertText', { text: 'Prachtig, ' });
  await A.ev(`await open(603);${PAS}await ster(4.5);${KLAAR}`); await sleep(300);
  gelijk('je tekst en je cursor staan er nog', await B.ev(`return [$('#rev').value,document.activeElement.id]`), ['Prachtig, ', 'rev']);
  await B.doe('Input.insertText', { text: 'maar lang' }); await B.ev(`$('#rev').blur();${KLAAR}await tot(()=>scherm().sterren[0]==='4,5')`);
  await A.ev(`await tot(()=>film(603).beurten[0][2])`);
  for (const t of [A, B]) gelijk(t.naam, (await t.ev(`return film(603)`)).beurten, [[D, 90, 'Prachtig, maar lang']]);
});

proef('Je typte iets in B en ging toen naar A: het scherm werkt bij, je tekst en cursor blijven', { begin: opLijst }, async ({ A, B }) => {
  await B.voor(true); await B.ev(`await open(603);await openMenu();click('#panel [data-act="menuReview"]');await tot(()=>$('#panel #rev'));$('#rev').focus()`); await B.doe('Input.insertText', { text: 'Tweede keer' });
  await B.voor(false); await A.ev(`await open(603);await openMenu();click('#panel [data-act="gezien"]');await tot(()=>$('#panel .fmenu.gezien'));await ster(4.5);await tot(()=>film(603).cijfer===90)`);
  await B.ev(`await tot(()=>scherm().sterren[0]==='4,5')`);
  gelijk('tekst en cursor', await B.ev(`const e=$('#rev');return [e.value,document.activeElement===e,e.selectionStart]`), ['Tweede keer', true, 11]);
  await B.ev(`click('[data-act="save"]');await tot(()=>film(603).beurten.length===2)`); await A.herlaad();
  gelijk('beurten (in de invoer stond 3,5, en dat blijft zo)', (await A.ev(`return film(603)`)).beurten.map(b => [b[1], b[2]]), [[90, ''], [70, 'Tweede keer']]);
});

proef('Een half ingevulde kijkbeurt in A, die je in B afmaakt en opslaat: A zet hem niet terug, en er komt geen tweede', { begin: opLijst }, async ({ A, B }) => {
  const concept = t => t.ev(`return JSON.parse(localStorage.getItem('kb-concept')||'[]').map(x=>x[1].rev)`), weg = t => t.ev(`Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'));delete document.visibilityState;document.dispatchEvent(new Event('visibilitychange'));await w(100)`);
  await A.voor(true); await A.ev(`await open(603);await openMenu();click('#panel [data-act="menuReview"]');await tot(()=>$('#panel #rev'));$('#rev').focus()`);
  for (const text of ['Wat ', 'een ', 'film']) { await A.doe('Input.insertText', { text }); await sleep(450) }   // doortypen, zonder pauze van een seconde
  gelijk('al op het toestel terwijl je typt, zonder de app te verlaten', (await concept(A)).length, 1); await A.voor(false); await weg(A);
  await B.ev(`await open(603);await tot(()=>$('#rev')?.value==='Wat een film');click('#panel [data-act="save"]');await tot(()=>film(603).beurten.length===1);await w(200)`); gelijk('opgeruimd', await concept(B), []);
  await A.ev(`await tot(()=>film(603).beurten.length===1)`); await weg(A); gelijk('A zet hem niet terug', await concept(A), []);
  await A.ev(`$('#rev')?.blur();await w(300);const d=await import('/src/core/sheets.js');d.closeSheet();await w(400);await open(603);await w(200)`);
  gelijk('A toont geen half formulier meer', await A.ev(`return !!$('#panel [data-act="save"]')`), false);
  await B.herlaad(); await B.ev(`await open(603);await w(200)`); gelijk('B ook niet, en er staat er één', await B.ev(`return [!!$('#panel [data-act="save"]'),film(603).beurten.length]`), [false, 1]);
});

proef('Een review aanpassen en meteen verversen, ook als je aan één stuk doortypt: niets kwijt', { begin: eenFilm(40), een: true }, async ({ A }) => {
  await A.voor(true); await A.ev(`await open(603);${PAS}$('#rev').focus()`); await A.doe('Input.insertText', { text: 'Net getypt' }); await A.herlaad();
  gelijk('meteen ververst', await A.ev(`return film(603).beurten[0][2]`), 'Net getypt');
  await A.voor(true); await A.ev(`await open(603);${PAS}$('#rev').focus();$('#rev').value='';`); for (let i = 0; i < 12; i++) { await A.doe('Input.insertText', { text: 'woord ' }); await sleep(320) }
  gelijk('al bewaard terwijl je nog typt', (await A.ev(`return (await toestel()).logs[0].rev.split(' ').length`)) > 6, true);
});

proef('Lijst: in A een film erbij, in B een andere naam', { begin: A => A.ev(`await store.lists.put({id:crypto.randomUUID(),name:'Avond',items:[{id:1,t:'Een',at:1}],at:1,upd:1})`) }, async ({ A, B }) => {
  const lid = await A.ev(`return store.lists.all()[0].id`);
  await B.ev(`await sheet({k:'lijstNaam',lid:'${lid}',over:true});await tot(()=>$('#ln'));$('#ln').value='Zondag';$('#ln').dispatchEvent(new Event('input',{bubbles:true}))`);
  await A.ev(`await sheet({k:'lpick',id:603});click('[data-ltog="${lid}"]')`); await sleep(300);
  gelijk('wat je typte staat er nog', await B.ev(`return $('#ln').value`), 'Zondag');
  await B.ev(`click('[data-act="lnaamKlaar"]')`); await A.ev(`await tot(()=>$('#panel').textContent.includes('Zondag'))`);
  await Promise.all([A.herlaad(), B.herlaad()]);
  for (const t of [A, B]) gelijk(t.naam, await t.ev(`return store.lists.all().map(L=>[L.name,L.items.map(x=>x.id)])`), [['Zondag', [603, 1]]]);
});

proef('Snel raten: ongedaan maken in A laat staan wat B daarna deed', { account: true }, async ({ A, B }) => {
  await A.ev(`document.body.insertAdjacentHTML('beforeend','<button id="proef" data-act="swipe"></button>');click('#proef');await tot(()=>$('#swipe .swc.swf'));await w(100);click('[data-act="swwant"]');await tot(()=>film(900)?.kijklijst)`);
  await B.ev(`await tot(()=>film(900));await open(900);await inMenu('fav');await tot(()=>film(900).fav)`); await A.ev(`await tot(()=>film(900).fav)`);
  await A.ev(`await w(300);click('[data-act="swundo"]');await tot(()=>film(900)&&!film(900).kijklijst)`);
  await B.ev(`await tot(()=>!film(900).kijklijst)`); await B.herlaad(); gelijk('na verversen', await B.ev(`return film(900)`), { cijfer: null, kijklijst: false, fav: true, beurten: [] });
});

proef('Telefoon verandert het cijfer, A haalt het op, B weet van niets', { account: true, telefoon: true, begin: eenFilm(40) }, async ({ A, B, T, server }) => {
  gelijk('telefoon begint gelijk', await T.ev(`await store.syncNu();return film(603)?.cijfer`), 40); await B.slaap();
  await T.ev(`await open(603);${PAS}await ster(4.5);${KLAAR}await store.syncNu()`);
  await A.ev(`await store.syncNu();await tot(()=>film(603).cijfer===90)`);
  server.zetKlok(Date.now() + 600e3);   // iets anders, 10 minuten later: het gedeelde merkteken 'tot hier opgehaald' gaat vooruit
  await zetFilm(A, 700, { rating: 60, logs: [beurt(60)] }); await A.ev(`await store.syncNu()`);
  await B.wakker(); await B.ev(`await open(603);await inMenu('watch');await w(300);await store.syncNu()`); await T.ev(`await store.syncNu()`);
  for (const t of [T, A, B]) gelijk(t.naam, kort(await t.ev(`await tot(()=>film(603).kijklijst);return film(603)`)), [90, true, 1]);
});

proef('A, B en de telefoon veranderen tegelijk van alles: niets kwijt, en overal hetzelfde', { account: true, telefoon: true, begin: async A => { for (let i = 1; i <= 8; i++) await zetFilm(A, i, { rating: 20, logs: [beurt(20)] }) } }, async ({ A, B, T, server }) => {
  await T.ev(`await store.syncNu()`);
  // elk onderdeel heeft één schrijver: A geeft cijfers, B zet op de kijklijst en maakt favoriet; de telefoon voegt eigen films toe
  const door = (t, code) => t.ev(`for(let k=1;k<=6;k++)for(let i=1;i<=8;i++){${code};if(Math.random()<.2)store.syncNu();if(Math.random()<.5)await w(Math.random()*8)}await store.syncNu()`);
  await Promise.all([
    door(A, `const d=store.films.get('m'+i);d.logs[0].r=d.rating=20+k*10+(i%2)*2;await store.films.put(d)`),
    door(B, `const d=store.films.get('m'+i);d.watch=k%2===0;d.watchAt=d.watch?k:undefined;if(i<=4)d.fav=k%3?undefined:k;await store.films.put(d)`),
    door(T, `if(k===1){await store.films.put({key:'m'+(100+i),id:100+i,t:'Telefoon',rating:50,watch:false,logs:[{d:'',r:50,rev:'',at:i}],upd:1})}`)
  ]);
  for (let n = 0; n < 3; n++) for (const t of [A, B, T]) await t.ev(`await store.syncNu();await w(50)`);
  const beeld = t => t.ev(`return store.films.all().map(d=>[d.key,d.rating,d.logs.map(l=>l.r),!!d.watch,!!d.fav]).sort()`), a = await beeld(A);
  const moet = [...Array.from({ length: 8 }, (_, x) => { const i = x + 1, r = 80 + (i % 2) * 2; return ['m' + i, r, [r], true, i <= 4] }), ...Array.from({ length: 8 }, (_, x) => ['m' + (101 + x), 50, [50], false, false])].sort((p, q) => (p[0] < q[0] ? -1 : 1));
  gelijk('A', a, moet); gelijk('B', await beeld(B), moet); gelijk('telefoon', await beeld(T), moet);
  gelijk('op de server', [...server.tabellen.films.values()].map(r => [r.key, r.rating, !!r.watch, !!r.fav]).sort((p, q) => (p[0] < q[0] ? -1 : 1)), moet.map(([k, r, , w, f]) => [k, r, w, f]));
  gelijk('niets meer te versturen', await Promise.all([A, B, T].map(t => t.ev(`return store.status().nietVerstuurd`))), [0, 0, 0]);
  await A.herlaad(); gelijk('A na verversen', await beeld(A), moet);
});

proef('Zonder internet in A en B iets veranderen, daarna weer online: alles gaat één keer mee', { account: true, begin: eenFilm(40) }, async ({ A, B, server, wereld }) => {
  await Promise.all([A.net(false), B.net(false)]);
  await A.ev(`await open(603);${PAS}await ster(4.5);${KLAAR}`); await B.ev(`await tot(()=>film(603).cijfer===90)`); await zetFilm(B, 604, { rating: 70, logs: [beurt(70)] });
  await A.ev(`await tot(()=>film(604))`); wereld.verstuurd.length = 0; await Promise.all([A.net(true), B.net(true)]);
  for (const t of [A, B]) await t.ev(`await tot(()=>store.status().nietVerstuurd===0)`); await sleep(500);
  gelijk('films op de server', [...server.tabellen.films.values()].map(r => [r.key, r.rating]).sort(), [['m603', 90], ['m604', 70]]);
  gelijk('verstuurd', wereld.verstuurd.filter(x => x.startsWith('films')).sort(), ['films:m603', 'films:m604']);
});

proef('De server antwoordt B niet, midden in een sync: A wacht even en gaat dan gewoon door', { account: true }, async ({ A, B, server }) => {
  await zetFilm(B, 1, { rating: 40, logs: [beurt(40)] }); await B.ev(`await store.syncNu()`); B.hangt = true;
  B.ev(`store.syncNu()`); await sleep(200); const begin = Date.now();
  await zetFilm(A, 2, { rating: 60, logs: [beurt(60)] }); await A.ev(`await store.syncNu()`); const duur = Date.now() - begin; B.hangt = false;
  if (!server.tabellen.films.size || ![...server.tabellen.films.values()].some(r => r.key === 'm2')) throw new Error('A heeft niets verstuurd');
  if (duur > 9000) throw new Error(`A wachtte ${duur} ms`);
});

proef('Uitloggen in A: B toont ook de inlogpoort en er staat niets meer op het toestel. Weer inloggen in A: B doet mee', { account: true, begin: eenFilm(90) }, async ({ A, B, server }) => {
  const n = B.geladen;   // waar je zelf uitlogt komt de welkomstpagina, in het andere tabblad meteen het inlogscherm
  await A.uitloggen(); await A.ev(NAAR_INLOGGEN); await B.ev(`await tot(()=>!$('#poort').hidden&&$('#p-form')&&!store.films.all().length)`);
  gelijk('op het toestel', await B.ev(`const o=await toestel();return [o.films.length,o.logs.length,localStorage.getItem('kb-account')]`), [0, 0, null]);
  gelijk('op de server staat alles nog', [...server.tabellen.films.values()].map(r => [r.key, r.rating, r.deleted_at]), [['m603', 90, null]]);
  await A.ev(`$('#p-email').value='${LAURA.email}';$('#p-wachtwoord').value='proef1234';$('#p-knop').click();await tot(()=>$('#poort').hidden&&film(603))`);
  for (let i = 0; i < 100 && B.geladen === n; i++) await sleep(50); if (B.geladen === n) throw new Error('B laadde niet opnieuw');
  await B.klaar(); await B.ev(`await tot(()=>$('#poort').hidden&&film(603)?.cijfer===90)`);
});

proef('B sliep terwijl in A iemand anders inlogde: niets van het ene account bij het andere', { account: true, begin: eenFilm(90) }, async ({ A, B, wereld }) => {
  B.geenNet = true; await zetFilm(B, 604, { rating: 40, logs: [beurt(40)] }); await A.ev(`await tot(()=>film(604))`); await B.slaap(); const n = B.geladen;
  A.geenNet = true; await A.ev(`await sheet({k:'settings'});click('[data-act="uitloggen"]');await tot(()=>$('[data-act="uitloggen"].rood'),12000)`); A.geenNet = false;   // de waarschuwing
  const m = A.geladen; await A.ev(`await w(700);click('[data-act="uitloggen"]')`); await A.opnieuw(m);
  await A.ev(`${NAAR_INLOGGEN}$('#p-email').value='${SAM.email}';$('#p-wachtwoord').value='proef1234';$('#p-knop').click();await tot(()=>$('#poort').hidden)`);
  await zetFilm(A, 5, { rating: 60, logs: [beurt(60)] }); await A.ev(`await store.syncNu()`); B.geenNet = false; await B.wakker();
  for (let i = 0; i < 160 && B.geladen === n; i++) await sleep(50); if (B.geladen === n) throw new Error('B laadde niet opnieuw');
  await B.klaar(); await B.ev(`await tot(()=>film(5));await store.syncNu()`);
  gelijk('films van Sam', [...wereld.servers[SAM.id].tabellen.films.values()].map(r => r.key), ['m5']);
  for (const t of [A, B]) gelijk(t.naam, await t.ev(`return [store.status().gebruiker,store.films.all().map(d=>d.key),$('#poort').hidden]`), [SAM.id, ['m5'], true]);
});

proef('Alles wissen in A: ook weg in B, en B zet niets terug', { account: true, begin: eenFilm(90) }, async ({ A, B, server }) => {
  await B.ev(`await open(603)`); await A.ev(`await sheet({k:'instelling',id:'films'});click('[data-act="opnieuwBeginnen"]');await tot(()=>$('#panel [data-act="wipe"]'));click('[data-act="wipe"]');await w(700);click('[data-act="wipe"]');await tot(()=>!store.films.all().length)`);
  await B.ev(`await tot(()=>!store.films.all().length);await store.syncNu();await w(200)`); await A.ev(`await store.syncNu()`);
  gelijk('server', server.tabellen.films.size, 0); gelijk('toestel', await B.ev(`const o=await toestel();return o.films.length+o.logs.length`), 0);
  await B.ev(`await inMenu('watch');await tot(()=>film(603)?.kijklijst)`); await A.ev(`await tot(()=>film(603)?.kijklijst)`);
  gelijk('daarna werkt alles gewoon', kort(await A.ev(`return film(603)`)), [null, true, 0]);
});

proef('Terug met de vorige-knop: de pagina klopt met wat er intussen gebeurde', { begin: eenFilm(40) }, async ({ A, B }) => {
  await B.ev(`location.href='/privacy.html'`); await sleep(500); await A.ev(`await open(603);${PAS}await ster(4.5);${KLAAR}`);
  await B.ev(`history.back()`).catch(() => {}); await B.klaar(); await B.ev(`await tot(()=>film(603)?.cijfer===90)`);
});

// ---- draaien: een paar tegelijk ----
const alleen = optie('alleen', '').toLowerCase(), rij = proeven.filter(p => p.naam.toLowerCase().includes(alleen)), t0 = Date.now(); let mis = 0;
async function doe(p) {
  let o = null; const begin = Date.now();
  try {
    o = await opstelling(p.opties); await p.fn(o);
    const f = o.tabs.flatMap(t => t.fouten.filter(x => !(p.opties.account && /Sync mislukt|offline|Failed to fetch|AuthRetryable/i.test(x))).map(x => t.naam + ' ' + x));
    if (f.length) throw new Error('fouten in de console: ' + f.slice(0, 3).join(' | '));
    console.log(`goed    ${p.naam} (${((Date.now() - begin) / 1000).toFixed(1)} s)`);
  } catch (e) { mis++; console.log(`MIS     ${p.naam}\n        ${e.message}` + (o ? o.tabs.filter(t => t.fouten.length).map(t => `\n        ${t.naam}: ${t.fouten.slice(0, 3).join(' | ')}`).join('') : '')) }
  if (o) await o.weg();
}
await Promise.all(Array.from({ length: +optie('samen', 4) }, async () => { while (rij.length) await doe(rij.shift()) }));
console.log(`\n${mis ? mis + ' proef/proeven mis.' + druk() : 'alles goed'} (${Math.round((Date.now() - t0) / 1000)} s)`);
await sluit(); process.exit(mis ? 1 : 0);
