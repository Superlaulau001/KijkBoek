// Adressen en de terugknop van de browser op de website (docs/plan-website.md, stap 2), in een echte Chrome.
// node tools/rooktest/adressen.mjs <url> [--alleen=<deel van de naam>] [--samen=<hoeveel proeven tegelijk>]
// De url is die van een dev-server (window.__kb). Nagebootste Supabase en TMDB: er gaat niets naar buiten en er is geen backup nodig. Duurt
// ongeveer een halve minuut. Exit 1 als een proef mislukt. Het rekenwerk (welk adres, welke stap) staat in test/adressen.test.js.
import { startChrome, sleep, LAURA, SAM } from './tabbladen-chrome.mjs';

const args = process.argv.slice(2), [url] = args.filter(a => !a.startsWith('--')), optie = (n, anders) => (args.find(a => a.startsWith(`--${n}=`)) || '').split('=')[1] || anders;
if (!url) { console.log('Gebruik: node tools/rooktest/adressen.mjs http://localhost:5173/'); process.exit(1) }
const { opstelling, sluit } = await startChrome(url);
setTimeout(() => { console.log('\nTOTALE TIMEOUT (100 s), gestopt.'); sluit().then(() => process.exit(1)) }, 100e3).unref();

const gelijk = (wat, echt, moet) => { if (JSON.stringify(echt) !== JSON.stringify(moet)) throw new Error(`${wat}: ${JSON.stringify(echt)}, verwacht ${JSON.stringify(moet)}`) };
/** Waar is het tabblad? [adres, titel, open vensters]. Wacht tot dat zo is, en controleert dat ook wat je ziet klopt. */
const WAAR = `const m=await import('/src/core/sheets.js'),st=m.stapel().map(d=>d.k+(d.cur?':'+d.cur.f.id:d.id!=null?':'+d.id:d.y?':'+d.y:''));return [location.pathname,document.title,st.join(' ')]`;
async function op(t, adres, vensters = '', titel) {
  let nu; for (let i = 0; i < 60; i++) { nu = await t.ev(WAAR); if (nu[0] === adres && nu[2] === vensters && (titel === undefined || nu[1] === titel)) break; await sleep(50) }
  gelijk('waar', titel === undefined ? [nu[0], nu[2]] : [nu[0], nu[2], nu[1]], titel === undefined ? [adres, vensters] : [adres, vensters, titel]);
  // ook in beeld: een venster dat dicht is, is na het wegglijden echt weg
  let zicht; for (let i = 0; i < 30; i++) { zicht = await t.ev(`return [!$('#sheet').hidden,$('#sheet').classList.contains('open'),[...document.querySelectorAll('#main>section')].filter(x=>!x.hidden).map(x=>x.id).join()]`); if (zicht[0] === !!vensters && zicht[1] === !!vensters) break; await sleep(40) }
  gelijk('venster in beeld', zicht.slice(0, 2), [!!vensters, !!vensters]); return zicht[2];
}
const terug = t => t.ev(`history.back()`), vooruit = t => t.ev(`history.forward()`), regels = t => t.ev(`return history.length`);
const rol = (t, y, el = '#scroller') => t.ev(`$('${el}').scrollTop=${y};await w(120);return $('${el}').scrollTop`);
const hoogte = async (t, y, el = '#scroller') => { for (let i = 0; i < 30 && Math.abs(await t.ev(`return $('${el}').scrollTop`) - y) > 2; i++) await sleep(50); const h = await t.ev(`return $('${el}').scrollTop`); if (Math.abs(h - y) > 2) throw new Error(`hoogte van ${el}: ${h}, verwacht ${y}`) };
/** Klikken zoals een mens, met de muis op die plek: dus pas als het openingsscherm weg is. Tekende de app het scherm intussen opnieuw (er kwamen
 *  filmgegevens binnen), dan de nieuwe knop: de oude staat nergens meer, en dan klikte de proef linksboven in de hoek. */
const klik = (t, sel, extra = {}) => t.ev(`await tot(()=>!$('#intro'));const e=$(${JSON.stringify(sel)});if(!e)throw new Error('geen knop: '+${JSON.stringify(sel)});e.scrollIntoView({block:'center'});await w(60);const r=(e.isConnected?e:$(${JSON.stringify(sel)})).getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]`)
  .then(async ([x, y]) => { for (const type of ['mousePressed', 'mouseReleased']) await t.doe('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, ...extra }) });
/** Een pagina die lang genoeg is om te scrollen. */
const films = n => A => A.ev(`for(let i=1;i<=${n};i++)await store.films.put({key:'m'+i,id:i,t:'Testfilm '+i,rating:80,watch:false,logs:[{d:'2026-01-01',r:80,rev:'',at:i}],upd:i})`);
const naarTab = (t, id) => t.ev(`click('#tabs [data-tab="${id}"]')`), film = (t, id) => t.ev(`await open(${id})`), dicht = t => t.ev(`(await import('/src/core/sheets.js')).back()`);

const proeven = [], proef = (naam, opties, fn) => proeven.push({ naam, opties, fn });

proef('Film, maker, film, en drie keer terug: dezelfde plek op Start; vooruit werkt ook', { account: true, begin: films(3) }, async ({ A }) => {
  await op(A, '/', '', 'Fillem'); await A.ev(`$('#v-zoek').style.minHeight='3000px'`); await rol(A, 700);
  await film(A, 603); await op(A, '/film/603', 'film:603', 'Film 603 – Fillem'); const y1 = await rol(A, 60, '#panel');
  await A.ev(`__kb.navigate('persoon',{id:6384,naam:'Keanu Reeves'})`); await op(A, '/persoon/6384', 'film:603 person:6384', 'Keanu Reeves – Fillem');
  await film(A, 604); await op(A, '/film/604', 'film:603 person:6384 film:604', 'Film 604 – Fillem'); const n = await regels(A);
  await terug(A); await op(A, '/persoon/6384', 'film:603 person:6384'); await terug(A); await op(A, '/film/603', 'film:603'); await hoogte(A, y1, '#panel');
  await terug(A); await op(A, '/', '', 'Fillem'); await hoogte(A, 700);
  await vooruit(A); await op(A, '/film/603', 'film:603'); await vooruit(A); await vooruit(A); await op(A, '/film/604', 'film:603 person:6384 film:604'); gelijk('geschiedenis', await regels(A), n);
});

proef('Verversen: overal terug op dezelfde plek, ook het venster eronder en hoe ver je was', { account: true, begin: films(40) }, async ({ A }) => {
  await naarTab(A, 'profiel'); await A.ev(`click('.ptabs [data-cv="films"]')`); await op(A, '/profiel/films'); const y = await rol(A, 500);
  await film(A, 603); const p = await rol(A, 80, '#panel'); await film(A, 604); await op(A, '/film/604', 'film:603 film:604');
  await A.herlaad(); await op(A, '/film/604', 'film:603 film:604', 'Film 604 – Fillem');
  await terug(A); await op(A, '/film/603', 'film:603'); await hoogte(A, p, '#panel'); await dicht(A); await op(A, '/profiel/films'); await hoogte(A, y);
  await A.herlaad(); gelijk('tab in beeld', await op(A, '/profiel/films', '', 'Films – Fillem'), 'v-profiel'); await hoogte(A, y);
  for (const [tab, adres] of [['ontdek', '/ontdek'], ['browse', '/zoeken'], ['zoek', '/']]) { await naarTab(A, tab); await op(A, adres); await A.herlaad(); gelijk('tab in beeld', await op(A, adres), 'v-' + tab) }
});

proef('In de app sluiten is terug in de geschiedenis: hij groeit niet', {}, async ({ A }) => {
  const n = await regels(A);
  for (let i = 0; i < 4; i++) { await film(A, 603); await op(A, '/film/603', 'film:603'); await dicht(A); await op(A, '/') }
  gelijk('geschiedenis', await regels(A), n + 1);
  await film(A, 603); await film(A, 604); await film(A, 605); await op(A, '/film/605', 'film:603 film:604 film:605');
  await A.ev(`(await import('/src/core/sheets.js')).closeSheet()`); await op(A, '/'); gelijk('na alles dicht', [await regels(A), await A.ev(`return history.state.n`)], [n + 3, 0]);
});

proef('Meteen na sluiten iets anders openen: het nieuwe venster blijft staan', {}, async ({ A }) => {
  await film(A, 603); await A.ev(`(await import('/src/core/sheets.js')).closeSheet();__kb.navigate('film',{id:604})`); await sleep(450); await op(A, '/film/604', 'film:604');
  await terug(A); await A.ev(`await w(30);__kb.navigate('film',{id:605})`); await sleep(450); await op(A, '/film/605', 'film:605'); await terug(A); await op(A, '/');
});

proef('Tabs en onderdelen: elk een adres, terug loopt ze langs, en wat uit staat bestaat niet', {}, async ({ A }) => {
  await naarTab(A, 'profiel'); await op(A, '/profiel'); await A.ev(`click('.ptabs [data-cv="lijsten"]')`); await op(A, '/profiel/lijsten'); await A.ev(`click('.ptabs [data-cv="kijk"]')`); await op(A, '/profiel/kijklijst');
  await A.ev(`click('[data-act="settings"]')`); await op(A, '/instellingen', 'settings'); await terug(A); await op(A, '/profiel/kijklijst'); await terug(A); await op(A, '/profiel/lijsten');
  gelijk('onderdeel in beeld', await A.ev(`return $('.ptabs [aria-selected="true"]').dataset.cv`), 'lijsten'); await terug(A); await terug(A); await op(A, '/');
});

proef('Zoeken: de terugknop haalt je zoekwoord weg, en het staat nooit in het adres', {}, async ({ A }) => {
  await naarTab(A, 'browse'); await op(A, '/zoeken'); const n = await regels(A), typ = q => A.ev(`const e=$('#q');e.value='${q}';e.dispatchEvent(new Event('input',{bubbles:true}));await w(60)`);
  for (const q of ['a', 'al', 'alien']) await typ(q); await op(A, '/zoeken'); gelijk('één regel erbij', await regels(A), n + 1); await sleep(600);
  gelijk('de browser onthoudt het', await A.ev(`return history.state.plek.stand.q`), 'alien');
  await film(A, 603); await op(A, '/film/603', 'film:603'); await terug(A); await op(A, '/zoeken'); gelijk('staat er nog', await A.ev(`return $('#q').value`), 'alien');
  await A.herlaad(); await op(A, '/zoeken'); gelijk('na verversen', await A.ev(`return $('#q').value`), 'alien');
  await terug(A); await A.ev(`await tot(()=>$('#q').value==='')`); await op(A, '/zoeken'); await terug(A); await op(A, '/');
});

proef('Een link: het juiste scherm meteen, en sluiten brengt je op de tab die erbij hoort', { account: true, pad: 'film/603' }, async ({ A }) => {
  gelijk('tab eronder', await op(A, '/film/603', 'film:603', 'Film 603 – Fillem'), 'v-zoek'); await dicht(A); await op(A, '/', '', 'Fillem'); await terug(A); await op(A, '/film/603', 'film:603');
  for (const [pad, vensters, titel, tab] of [['persoon/6384', 'person:6384', 'Maker 6384', 'zoek'], ['logboek/2025', 'ylog:2025', 'Diary 2025', 'profiel'], ['jaar/2025', 'wrapped:2025', 'Your 2025', 'profiel'], ['vellen', 'vellen', 'Previous sheets', 'zoek'], ['instellingen', 'settings', 'Settings', 'profiel'],
    ['maker-van-de-week', 'makerWeek', undefined, 'ontdek'], ['gesprek/c1', 'gesprek:c1', 'Chat', 'sociaal'], ['groep/g1', 'groep:g1', 'Group', 'sociaal'], ['vrienden/chat', '', 'Chat', 'sociaal']]) {
    await A.laad(pad); const nu = await op(A, '/' + pad, vensters); gelijk(pad, [nu, titel && (await A.ev(`return document.title`))], ['v-' + tab, titel && titel + ' – Fillem']);
  }
});

proef('Een adres dat niet bestaat: een nette melding, en van daar naar Start', { pad: 'bestaat/dit/niet' }, async ({ A }) => {
  const melding = `return [$('#panel .empty b')?.textContent,!!$('#panel [data-act="naarStart"]')]`, goed = ["This page doesn't exist", true];
  await op(A, '/bestaat/dit/niet', 'onbekend', "This page doesn't exist – Fillem"); gelijk('melding', await A.ev(melding), goed); const n = await regels(A);
  await klik(A, '#panel [data-act="naarStart"]'); await op(A, '/', '', 'Fillem'); gelijk('geen regel erbij', await regels(A), n);
  for (const pad of ['film', 'film/abc', 'persoon/abc', 'jaar/99', 'vriend/laura']) { await A.laad(pad); await op(A, '/' + pad, 'onbekend'); gelijk(pad, await A.ev(melding), goed) }
});

proef('Een film en een maker die TMDB niet kent (ingelogd)', { account: true, een: true, pad: 'film/9999999' }, async ({ A }) => {
  for (const pad of ['film/9999999', 'persoon/9999999']) {
    await A.laad(pad); await A.ev(`await tot(()=>$('#panel [data-act="naarStart"]'))`); gelijk('titel', await A.ev(`await w(50);return document.title`), "This page doesn't exist – Fillem"); await klik(A, '#panel [data-act="naarStart"]'); await op(A, '/');
  }
  await A.laad('persoon/6384'); await op(A, '/persoon/6384', 'person:6384', 'Maker 6384 – Fillem');
});

const inloggen = (t, wie) => t.ev(`$('#p-email').value='${wie.email}';$('#p-wachtwoord').value='proef1234';$('#p-knop').click();await tot(()=>$('#poort').hidden)`), poort = `await tot(()=>!$('#poort').hidden&&$('#p-form'),12000)`, poortOpen = `await tot(()=>!$('#poort').hidden&&$('#p-wachtwoord')&&!$('[name=leeftijd16]'),12000)`;

proef('Een link terwijl je bent uitgelogd: eerst inloggen, daarna het juiste scherm', { uitgelogd: true, pad: 'film/603' }, async ({ A }) => {
  await A.ev(poort); await op(A, '/film/603', '', 'Fillem'); const n = await regels(A);
  await klik(A, '#poort [data-poort="registreren"]'); await A.ev(`await tot(()=>history.length===${n + 1})`); await op(A, '/film/603');
  await terug(A); await A.ev(`await tot(()=>$('#p-form')&&!$('#p-naam')&&$('#p-wachtwoord'))`); await op(A, '/film/603'); await inloggen(A, LAURA); await op(A, '/film/603', 'film:603', 'Film 603 – Fillem');
});

const WELKOM = [{ naam: 'welkom', aan: true, waarde: null }], opWelkom = `await tot(()=>!$('#poort').hidden&&$('#poort .welkom')&&!$('#p-form'))`;

proef('De welkomstpagina: terug vanaf inloggen of account maken, en daarna het scherm van de link', { uitgelogd: true, een: true, pad: 'film/603', vlaggen: WELKOM }, async ({ A }) => {
  await A.ev(opWelkom); await op(A, '/film/603', '', 'Fillem'); const n = await regels(A);
  gelijk('erachter kom je niet', await A.ev(`return [$('#scroller').inert,$('#tabs').inert]`), [true, true]);
  await klik(A, '#poort [data-poort="registreren"]'); await A.ev(`await tot(()=>$('[name=leeftijd16]'))`); await terug(A); await A.ev(opWelkom);
  await klik(A, '#poort [data-poort="inloggen"]'); await A.ev(poortOpen); await klik(A, '#poort h1 [data-poort="welkom"]'); await A.ev(opWelkom); await A.ev(`await w(200)`); gelijk('geschiedenis', [await regels(A), await A.ev(`return history.state.n`)], [n + 1, 0]);
  for (const [knop, titel] of [['poortPrivacy', 'Privacy Policy'], ['poortVoorwaarden', 'Terms of Use']]) {
    await klik(A, `#poort [data-act="${knop}"]`); gelijk(knop, await A.ev(`return await tot(()=>{const d=$('.poort-privacy iframe')?.contentDocument;return d&&d.readyState==='complete'&&d.title},4000)`), titel + ' – Fillem'); await terug(A); await A.ev(`await tot(()=>!$('.poort-privacy iframe'))`); await A.ev(opWelkom);
  }
  await klik(A, '#poort [data-poort="inloggen"]'); await A.ev(poortOpen); await inloggen(A, LAURA); await op(A, '/film/603', 'film:603', 'Film 603 – Fillem'); await dicht(A); await op(A, '/'); gelijk('de app doet het weer', await A.ev(`return [$('#scroller').inert,$('#tabs').inert]`), [false, false]); await terug(A); await op(A, '/film/603', 'film:603');
  // je sessie is weg terwijl je bezig was: meteen het inlogscherm. Zelf uitgelogd: de welkomstpagina
  await A.ev(`(await import('/src/core/sessie.js')).afgemeld?.()`); if (await A.ev(`return $('#poort').hidden`)) await A.ev(`localStorage.removeItem('sb-ksqfctahbxokhbykkuwu-auth-token');location.reload()`).catch(() => {}); await sleep(300); await A.klaar();
  await A.ev(poortOpen); await sleep(500); gelijk('geen weg terug naar de welkomstpagina, en ook niet naar de app eronder', await A.ev(`return [!!$('#poort [data-poort="welkom"]'),$('#scroller').inert,$('#tabs').inert]`), [false, true, true]); await inloggen(A, LAURA); await op(A, '/film/603', 'film:603');
  await A.ev(`await sheet({k:'settings'});click('[data-act="uitloggen"]')`); await A.ev(opWelkom);
});

proef('Uitgelogd terwijl je bezig was: na het inloggen terug waar je was. Zelf uitgelogd, en iemand anders logt in: niets van de vorige', { account: true, een: true, begin: films(2) }, async ({ A }) => {
  await naarTab(A, 'profiel'); await A.ev(`click('.ptabs [data-cv="films"]')`); await film(A, 603); await op(A, '/film/603', 'film:603');
  await A.ev(`(await import('/src/core/sessie.js')).afgemeld?.()`); if (await A.ev(`return $('#poort').hidden`)) await A.ev(`localStorage.removeItem('sb-ksqfctahbxokhbykkuwu-auth-token');location.reload()`).catch(() => {}); await sleep(300); await A.klaar();
  await A.ev(poort); gelijk('adres blijft', await A.ev(`return location.pathname`), '/film/603'); await inloggen(A, LAURA); await op(A, '/film/603', 'film:603');
  await dicht(A); await naarTab(A, 'browse'); await A.ev(`const e=$('#q');e.value='geheim';e.dispatchEvent(new Event('input',{bubbles:true}));await w(700)`);
  await A.ev(`await sheet({k:'settings'});click('[data-act="uitloggen"]');${poort}`); await inloggen(A, SAM); await A.klaar(); await sleep(300);
  for (let i = 0; i < 6 && (await A.ev(`return history.state?.n`)) > 0; i++) { await terug(A); await sleep(450); gelijk('zoekwoord', await A.ev(`return [$('#q').value,$('#poort').hidden]`), ['', true]) }
});

proef('Cmd-klik en het middelste knopje: een nieuw tabblad, en dit tabblad blijft waar het was', { begin: films(6) }, async o => {
  const { A } = o; await naarTab(A, 'profiel'); await A.ev(`click('.ptabs [data-cv="films"]');await tot(()=>$('#v-profiel [data-open]'))`); const id = await A.ev(`return $('#v-profiel [data-open]').dataset.open`);
  await klik(A, '#v-profiel [data-open]', { modifiers: 4 }); await sleep(900); await op(A, '/profiel/films'); gelijk('cmd-klik', (await o.adressen()).sort(), ['/film/' + id, '/profiel/films']);
  await klik(A, '#tabs [data-tab="browse"]', { button: 'middle' }); await sleep(900); await op(A, '/profiel/films'); gelijk('middelste knopje', (await o.adressen()).sort(), ['/film/' + id, '/profiel/films', '/zoeken']);
  await klik(A, '#v-profiel [data-open]'); await op(A, '/film/' + id, 'film:' + id);
});

proef('Een korte vraag en de losse zegel: terug sluit alleen die, vooruit opent hem niet vanzelf', { account: true }, async ({ A }) => {
  await film(A, 603); await A.ev(`await sheet({k:'lpick',id:603})`); await op(A, '/film/603', 'film:603 lpick:603'); await terug(A); await op(A, '/film/603', 'film:603'); await vooruit(A); await sleep(300); await op(A, '/film/603', 'film:603');
  await terug(A); await op(A, '/'); await A.ev(`await tot(()=>$('[data-zegel]'));click('[data-zegel]')`); const los = `return [(await import('/src/features/start/zegel.js')).losId()!=null,history.state.plek.lagen.join()]`;
  await sleep(400); gelijk('zegel los', await A.ev(los), [true, 'zegel']); const n = await regels(A);
  await terug(A); await sleep(700); gelijk('weer op het vel', await A.ev(los), [false, '']); await vooruit(A); await sleep(700); gelijk('blijft liggen', await A.ev(los), [false, '']);
  await A.ev(`click('[data-zegel]');await w(400);click('.los [data-act="zegelFilm"]')`); await sleep(300); const [adres, , vensters] = await A.ev(WAAR); if (!/^\/film\/\d+$/.test(adres) || !vensters.startsWith('film:')) throw new Error('film van de zegel: ' + adres + ' ' + vensters);
  await terug(A); await op(A, '/'); gelijk('geschiedenis', await regels(A), n);
});

proef('Het privacybeleid in Instellingen: terug (of Escape) sluit alleen dat', { account: true }, async ({ A }) => {
  await naarTab(A, 'profiel'); await A.ev(`await sheet({k:'settings'});await tot(()=>$('[data-act="poortPrivacy"]'))`); await op(A, '/instellingen', 'settings'); const n = await regels(A);
  const open = `return [!!$('.poort-privacy'),$('#sheet').inert,history.state.plek.lagen.at(-1)]`;
  for (const hoe of ['terug', 'knop', 'Escape']) {
    await A.ev(`click('[data-act="poortPrivacy"]')`); await sleep(300); gelijk('open', await A.ev(open), [true, true, 'privacy']);
    if (hoe === 'terug') await terug(A); else await A.ev(hoe === 'knop' ? `click('[data-act="poortPrivacyDicht"]')` : `document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))`);
    await sleep(400); gelijk(hoe, (await A.ev(open)).slice(0, 2), [false, false]); await op(A, '/instellingen', 'settings'); gelijk('geschiedenis groeit niet', await regels(A), n + 1);
  }
});

proef('Noodrem: met de vlag uit werkt de app zoals eerst', { vlaggen: [{ naam: 'adressen', aan: false, waarde: null }] }, async ({ A }) => {
  const n = await regels(A); await film(A, 603); await naarTab(A, 'zoek'); await naarTab(A, 'profiel'); await sleep(300); gelijk('geen adressen', await A.ev(`return [location.pathname,history.length,document.title]`), ['/', n, 'Fillem']);
});

// ---- draaien: een paar tegelijk ----
const alleen = optie('alleen', '').toLowerCase(), rij = proeven.filter(p => p.naam.toLowerCase().includes(alleen)), t0 = Date.now(); let mis = 0;
async function doe(p) {
  let o = null; const begin = Date.now();
  try {
    o = await opstelling({ een: true, ...p.opties }); await p.fn(o);
    const f = o.tabs.flatMap(t => t.fouten.filter(x => !/Sync mislukt|offline|Failed to fetch|AuthRetryable/i.test(x)).map(x => t.naam + ' ' + x)); if (f.length) throw new Error('fouten in de console: ' + f.slice(0, 3).join(' | '));
    console.log(`goed    ${p.naam} (${((Date.now() - begin) / 1000).toFixed(1)} s)`);
  } catch (e) { mis++; console.log(`MIS     ${p.naam}\n        ${e.message}` + (o ? o.tabs.filter(t => t.fouten.length).map(t => `\n        ${t.naam}: ${t.fouten.slice(0, 3).join(' | ')}`).join('') : '')) }
  if (o) await o.weg();
}
await Promise.all(Array.from({ length: +optie('samen', 4) }, async () => { while (rij.length) await doe(rij.shift()) }));
console.log(`\n${mis ? mis + ' proef/proeven mis.' : 'alles goed'} (${Math.round((Date.now() - t0) / 1000)} s)`);
await sluit(); process.exit(mis ? 1 : 0);
