// Rondkijken op de website zonder account (core/bezoek.js, features/bezoek), in een echte Chrome.
// node tools/rooktest/bezoek.mjs <url> [--alleen=<deel van de naam>] [--samen=<hoeveel proeven tegelijk>]
// De url is die van een dev-server: alleen daar kan het, want online geeft de server zonder account nog geen filmgegevens. Nagebootste Supabase en
// TMDB: er gaat niets naar buiten. Welke knoppen om een account vragen staat in test/bezoek.test.js; hier: doen ze dat ook, en kom je goed terug?
import { startChrome, sleep, LAURA, NAAR_INLOGGEN } from './tabbladen-chrome.mjs';
import { naarStap } from './pasmaken.mjs';
import { gelijk, op, klik, toets } from './plek.mjs';
import { alleKnoppen } from '../../test/hulp/knoppen.js';

const args = process.argv.slice(2), [url] = args.filter(a => !a.startsWith('--')), optie = (n, anders) => (args.find(a => a.startsWith(`--${n}=`)) || '').split('=')[1] || anders;
if (!url) { console.log('Gebruik: node tools/rooktest/bezoek.mjs http://localhost:5173/'); process.exit(1) }
const { opstelling, sluit } = await startChrome(url);
setTimeout(() => { console.log('\nTOTALE TIMEOUT (100 s), gestopt.'); sluit().then(() => process.exit(1)) }, 100e3).unref();

const WELKOM = `await tot(()=>!$('#poort').hidden&&$('#poort .welkom')&&!$('#p-form')&&!$('#intro'),12000)`, POORT = `await tot(()=>!$('#poort').hidden&&$('#p-form')&&$('#p-wachtwoord'),12000)`, BINNEN = `await tot(()=>$('#poort').hidden,12000)`;
const RONDKIJKEN = '#poort [data-act="rondkijken"]';
const terug = t => t.ev(`history.back()`), dicht = t => t.ev(`(await import('/src/core/sheets.js')).back()`), film = (t, id) => t.ev(`await open(${id})`), naarTab = (t, id) => klik(t, `#tabs [data-tab="${id}"]:not(.merk)`);
const inloggen = (t, wie) => t.ev(`$('#p-email').value='${wie.email}';$('#p-wachtwoord').value='proef1234';$('#p-knop').click();${BINNEN}`);
const naarBinnen = async t => { await t.ev(WELKOM); await klik(t, RONDKIJKEN); await t.ev(BINNEN) };
/** Klik op een knop: de vraag om een account staat er, met de weg ernaartoe. Daarna weer weg (met Escape, of met terug). */
async function vraagt(t, adres, vensters, sel, hoe = 'escape') {
  await klik(t, sel); await op(t, adres, (vensters + ' accountNodig').trim());
  gelijk(sel + ' vraagt om een account', await t.ev(`return [...document.querySelectorAll('#panel [data-naar-poort]')].map(e=>e.dataset.naarPoort)`), ['registreren', 'inloggen']);
  if (hoe === 'escape') await toets(t, 'Escape'); else await terug(t);
  await op(t, adres, vensters);
}
/** De knoppen in beeld waar een account voor nodig is, als selector. Van elke soort één: twintig hartjes naast elkaar doen hetzelfde. */
const MET_ACCOUNT = alleKnoppen().filter(k => k.account).map(k => k.naam), streepje = n => n.replace(/[A-Z]/g, l => '-' + l.toLowerCase());
const metAccount = (t, vak) => t.ev(`await tot(()=>!$('#intro'));const uit=[];for(const n of ${JSON.stringify(MET_ACCOUNT.map(n => [n, streepje(n)]))})for(const s of ['[data-act="'+n[0]+'"]','[data-'+n[1]+']']){const e=[...document.querySelectorAll('${vak} '+s)].find(x=>x.checkVisibility()&&!x.closest('[inert]'));if(e)uit.push('${vak} '+s)}return uit`);
/** Alle knoppen in een vak waar een account voor nodig is, één voor één: elke keer de vraag, en daarna weer hetzelfde scherm. → hoeveel het er waren */
async function vraagtOveral(t, adres, vensters, vak) { const rij = await metAccount(t, vak); for (const [i, sel] of rij.entries()) await vraagt(t, adres, vensters, sel, i % 2 ? 'terug' : 'escape'); return rij.length }
/** Zonder account vraagt de app niets aan Supabase, behalve de vlaggen op afstand. */
const stil = o => gelijk('gevraagd aan Supabase', [...new Set(o.wereld.gevraagd)].filter(x => !x.startsWith('OPTIONS')), ['GET /rest/v1/app_vlaggen']);
/** Er mag niets van jou op het toestel staan. */
const LEEG = `const o=await toestel();return [o.films.length,o.logs.length,o.lijsten.length,store.films.all().length,localStorage.getItem('kb-account')]`, NIETS = [0, 0, 0, 0, null];

const proeven = [], proef = (naam, opties, fn) => proeven.push({ naam, opties, fn });

proef('Van de welkomstpagina naar binnen, en dat blijft zo: na verversen en in een nieuw tabblad', { bezoeker: true, films: true }, async o => {
  const { A } = o; await naarBinnen(A); gelijk('tab in beeld', await op(A, '/', '', 'Fillem'), 'v-zoek'); await A.ev(`await tot(()=>$('#v-zoek [data-open]'))`);
  gelijk('de app doet mee', await A.ev(`return [$('#scroller').inert,$('#tabs').inert,!!$('#v-zoek [data-naar-poort="inloggen"]')]`), [false, false, true]);
  for (const [tab, adres] of [['ontdek', '/ontdek'], ['browse', '/zoeken'], ['zoek', '/']]) { await naarTab(A, tab); await op(A, adres) }
  await A.herlaad(); await A.ev(BINNEN); await op(A, '/');
  const B = await o.nog('tabblad B', ''); await B.ev(BINNEN); await op(B, '/');
  stil(o); gelijk('op het toestel', await A.ev(LEEG), NIETS);
});

proef('Een link naar een film, een maker of Ontdek: meteen het scherm, zonder eerst iets te kiezen', { bezoeker: true, pad: 'film/603' }, async o => {
  const { A } = o; await A.ev(BINNEN); await op(A, '/film/603', 'film:603', 'Film 603 – Fillem'); await dicht(A); await op(A, '/'); await A.herlaad(); await A.ev(BINNEN); await op(A, '/');
  for (const [pad, vensters] of [['ontdek', ''], ['zoeken', ''], ['persoon/6384', 'person:6384']]) { const t = await o.nog('tabblad ' + pad, pad); await t.ev(BINNEN); await op(t, '/' + pad, vensters); await t.dicht() }
  const B = await o.nog('tabblad B', ''); await B.ev(WELKOM);   // zelf het adres getypt: dan begint de website bij het begin
});

proef('Op een telefoon staan de drie keuzes meteen in beeld, ook op een kleine en met de balken van Safari erbij', { bezoeker: true }, async ({ A }) => {
  await A.ev(`await tot(()=>$('#poort .welkom')&&!$('#intro'))`);
  for (const [width, height] of [[375, 553], [320, 568], [390, 664], [375, 667], [430, 739], [390, 844]]) {
    await A.doe('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true, screenWidth: width, screenHeight: height }); await A.ev('await w(150)');
    gelijk(`${width} bij ${height}`, await A.ev(`return ['[data-poort="registreren"]','[data-poort="inloggen"]','[data-act="rondkijken"]'].filter(s=>{const r=$('#poort .welkom '+s).getBoundingClientRect();return r.top<0||r.bottom>innerHeight||r.height<44})`), []);
  }
});

const MENU = 'film:603 filmMenu:603', menu = async t => { await klik(t, '#panel #fknop button'); await op(t, '/film/603', MENU); await sleep(350) };
proef('Bij een film: elke knop in het menu die iets van jou bewaart vraagt om een account, en daarna staat de film er nog precies zo', { bezoeker: true, pad: 'film/603' }, async o => {
  const { A } = o; await op(A, '/film/603', 'film:603'); const n = await A.ev(`return history.length`); gelijk('op de pagina zelf niet één', await metAccount(A, '#panel'), []);
  await menu(A); const knoppen = await metAccount(A, '#panel'); gelijk('gezien, kijklijst en favoriet staan erbij', ['gezien', 'watch', 'fav'].filter(k => !knoppen.includes(`#panel [data-act="${k}"]`)), []);
  for (const [i, sel] of knoppen.entries()) {
    if (i) await menu(A); await klik(A, sel); await op(A, '/film/603', MENU + ' accountNodig'); gelijk(sel + ' vraagt om een account', await A.ev(`return [...document.querySelectorAll('#panel [data-naar-poort]')].map(e=>e.dataset.naarPoort)`), ['registreren', 'inloggen']);
    if (i % 2) { await terug(A); await op(A, '/film/603', MENU) } await toets(A, 'Escape'); await op(A, '/film/603', 'film:603');   // terug is één stap, Escape sluit alles boven de film
  }
  gelijk('de geschiedenis groeit niet', await A.ev(`return history.length`) <= n + 2, true); gelijk('niets bewaard', await A.ev(LEEG), NIETS);
  await A.ev(`$('#panel').scrollTop=0;await w(60)`); await menu(A); await klik(A, '#panel [data-act="watch"]'); await op(A, '/film/603', MENU + ' accountNodig');
  gelijk('de film ligt er nog onder', await A.ev(`const a=$('.panel.achter');return [!!a,!!a?.querySelector('.fkb'),Math.abs(a.getBoundingClientRect().bottom-$('#tabs').getBoundingClientRect().top)<2]`), [true, true, true]);
  await klik(A, '#panel [data-act="close"]'); await op(A, '/film/603', 'film:603'); await sleep(450); gelijk('en ligt er weer gewoon', await A.ev(`return [!!$('.panel.achter'),document.querySelectorAll('.panel').length,!!$('#panel .fkb'),$('#tabs').inert]`), [false, 1, true, false]);
  await menu(A); await klik(A, '#panel [data-act="share"]'); await sleep(900); await op(A, '/film/603', MENU); stil(o);   // delen mag, maar niet met 'Naar een vriend'
});

proef('Op andere plekken: een ster op een zegel, een maker, de kijklijst bij de maker van de week, zelf een film toevoegen', { bezoeker: true, films: true }, async o => {
  const { A } = o; await naarBinnen(A); await A.ev(`await tot(()=>$('[data-zegel]'))`); await klik(A, '[data-zegel]'); await A.ev(`await tot(()=>$('.los .sterren,.los [role="slider"],.los .zster'));await w(500)`);
  await A.ev(`const s=$('.los [role="slider"]')||$('.los .sterren'),r=s.getBoundingClientRect(),o={bubbles:true,clientX:r.left+r.width*.7,clientY:r.top+r.height/2,pointerId:1};s.dispatchEvent(new PointerEvent('pointerdown',o));document.dispatchEvent(new PointerEvent('pointerup',o));s.dispatchEvent(new PointerEvent('pointerup',o));await w(700)`);
  await op(A, '/', 'accountNodig'); await toets(A, 'Escape'); await op(A, '/'); gelijk('de app doet weer mee', await A.ev(`await w(400);return [$('#scroller').inert,$('#tabs').inert]`), [false, false]);
  await A.ev(`__kb.navigate('persoon',{id:990000,naam:'Ravi Adan'})`); await op(A, '/persoon/990000', 'person:990000'); await A.ev(`await tot(()=>$('#panel [data-act="plike"]'))`); gelijk('bij een maker', await vraagtOveral(A, '/persoon/990000', 'person:990000', '#panel') > 0, true); await dicht(A);
  await naarTab(A, 'ontdek'); await op(A, '/ontdek'); await klik(A, '#v-ontdek [data-act="makerWeek"]'); await A.ev(`await tot(()=>$('#panel [data-mk-kijk]'))`); gelijk('maker van de week', await vraagtOveral(A, '/maker-van-de-week', 'makerWeek', '#panel') > 0, true); await dicht(A); await op(A, '/ontdek');
  await naarTab(A, 'browse'); await A.ev(`const e=$('#q');e.value='zelfgemaakt';e.dispatchEvent(new Event('input',{bubbles:true}));await tot(()=>$('#v-browse [data-act="zelftoe"]'))`); await vraagt(A, '/zoeken', '', '#v-browse [data-act="zelftoe"]'); stil(o);
  gelijk('niets bewaard', await A.ev(LEEG), NIETS);
});

proef('Vanuit de vraag inloggen: dezelfde film met jouw cijfer, en de terugknop klopt', { bezoeker: true }, async o => {
  const { A, server } = o; await server.stuur('films', [{ id: crypto.randomUUID(), key: 'm603', film_id: 603, custom: false, rating: 90, watch: false, extra: {}, created_at: '2026-12-01T10:00:00Z', deleted_at: null }]);
  await naarBinnen(A); await naarTab(A, 'browse'); await op(A, '/zoeken'); await film(A, 603); await op(A, '/film/603', 'film:603'); await menu(A); await klik(A, '#panel [data-act="watch"]'); await op(A, '/film/603', MENU + ' accountNodig');
  await klik(A, '#panel [data-naar-poort="inloggen"]'); await A.ev(POORT); await op(A, '/film/603', MENU); const uit = `return [$('#scroller').inert,$('#tabs').inert,$('#sheet').inert]`; gelijk('de app eronder staat uit', await A.ev(uit), [true, true, true]);
  await terug(A); await A.ev(BINNEN); await op(A, '/film/603', MENU); gelijk('en weer aan', await A.ev(uit), [true, true, false]);   // wat onder het menu ligt blijft uit
  await klik(A, '#panel [data-act="gezien"]'); await klik(A, '#panel [data-naar-poort="inloggen"]'); await A.ev(POORT); await inloggen(A, LAURA);
  await op(A, '/film/603', 'film:603', 'Film 603 – Fillem'); await A.ev(`await store.syncNu();await tot(()=>film(603)?.cijfer===90&&$('#panel #fknop').textContent.replace(',','.')==='4.5')`);   // de app begint opnieuw: de film staat er, het menu is dicht
  gelijk('geen bezoeker meer', await A.ev(`return [localStorage.getItem('kb-rondkijken'),sessionStorage.getItem('kb-rondkijken'),!!$('#tabs .tinlog')]`), [null, null, false]);
  await terug(A); await op(A, '/zoeken'); await terug(A); await op(A, '/'); gelijk('op Start staat geen Inloggen meer', await A.ev(`return !!$('#v-zoek [data-naar-poort]')`), false); await klik(A, '#tabs [data-tab="profiel"]'); gelijk('je profiel', [await op(A, '/profiel'), await A.ev(`return !!$('#v-profiel .bznodig')`)], ['v-profiel', false]);
  await naarTab(A, 'sociaal'); gelijk('je vrienden', [await op(A, '/vrienden'), await A.ev(`return !!$('#v-sociaal .bznodig')`)], ['v-sociaal', false]);   // een tab die niet in beeld is, tekent zich pas opnieuw als je erheen gaat
});

proef('Profiel en Vrienden: de uitleg staat op de plek zelf, en na het inloggen je eigen profiel', { bezoeker: true }, async ({ A }) => {
  await naarBinnen(A); await naarTab(A, 'sociaal'); await op(A, '/vrienden'); gelijk('Vrienden', await A.ev(`return [!!$('#v-sociaal .bznodig'),!!$('#v-sociaal h1'),$('#v-sociaal').querySelectorAll('[data-naar-poort]').length]`), [true, true, 2]);
  await naarTab(A, 'profiel'); await op(A, '/profiel'); gelijk('Profiel', await A.ev(`return [!!$('#v-profiel .bznodig'),!!$('#v-profiel h1'),$('#v-profiel').querySelectorAll('[data-naar-poort]').length]`), [true, true, 2]);
  await klik(A, '#v-profiel [data-act="settings"]'); await op(A, '/instellingen', 'settings'); gelijk('Instellingen zonder iets van een account', await A.ev(`return [...document.querySelectorAll('#panel :is([data-act],[data-instel])')].map(k=>k.dataset.instel||k.dataset.act).filter(k=>k!=='back'&&k!=='close')`), ['taal', 'over']);
  await klik(A, '#panel [data-instel="taal"]'); await op(A, '/instellingen/taal', 'settings instelling:taal'); await sleep(400); const n = A.geladen; await klik(A, '#panel [data-taal="nl"]'); await A.opnieuw(n); await A.ev(`await tot(()=>document.documentElement.lang==='nl')`); await op(A, '/instellingen/taal', 'settings instelling:taal'); await dicht(A); await op(A, '/instellingen', 'settings'); await dicht(A); await op(A, '/profiel'); gelijk('meteen in het Nederlands', await A.ev(`return $('#v-profiel .bznodig h2').textContent`), 'Voor je profiel heb je een account nodig');
  await A.herlaad(); await A.ev(BINNEN); gelijk('na verversen', [await op(A, '/profiel'), await A.ev(`return !!$('#v-profiel .bznodig')`)], ['v-profiel', true]);
  await klik(A, '#v-profiel [data-naar-poort="registreren"]'); await A.ev(`await tot(()=>$('#p-gebruikersnaam'))`); await klik(A, '#poort [data-poort="inloggen"]'); await A.ev(POORT); await inloggen(A, LAURA); await op(A, '/profiel'); await A.ev(`await tot(()=>!$('.bznodig')&&$('#v-profiel').children.length)`);
});

proef('Een link naar je profiel of een lijst zonder dat je al rondkeek: eerst de poort. Verder zonder account brengt je naar Start', { bezoeker: true, pad: 'profiel/lijsten' }, async o => {
  const { A } = o; await A.ev(WELKOM); await op(A, '/profiel/lijsten'); await klik(A, RONDKIJKEN); await A.ev(BINNEN); gelijk('Start', await op(A, '/'), 'v-zoek');
  await A.laad('lijst/mijn-lijst'); await A.ev(BINNEN); await op(A, '/lijst/mijn-lijst', 'list'); gelijk('uitleg op die plek', await A.ev(`return !!$('#panel .bznodig')`), true); await dicht(A);
  for (const pad of ['logboek/2026', 'jaar/2026', 'gesprek/milan', 'vrienden/chat']) { await A.laad(pad); await A.ev(BINNEN); gelijk(pad, await A.ev(`await tot(()=>$('.bznodig'));return !!$('.bznodig')`), true) }
});

proef('Zonder eerst rond te kijken een link naar je profiel, en dan inloggen: je profiel', { bezoeker: true, pad: 'profiel/lijsten' }, async ({ A }) => { await A.ev(NAAR_INLOGGEN); await inloggen(A, LAURA); await op(A, '/profiel/lijsten') });

proef('Je sessie is weg: verder zonder account, en je films staan er nog als je weer inlogt', { account: true, begin: A => A.ev(`await store.films.put({key:'m603',id:603,t:'Film 603',rating:90,watch:false,logs:[{d:'2026-12-01',r:90,rev:'',at:1}],upd:1})`) }, async ({ A }) => {
  await A.ev(`localStorage.removeItem('sb-ksqfctahbxokhbykkuwu-auth-token');location.reload()`).catch(() => {}); await sleep(300); await A.klaar(); await A.ev(POORT);
  gelijk('de keuze staat er', await A.ev(`return !!$('${RONDKIJKEN}')`), true); await klik(A, RONDKIJKEN); await sleep(300); await A.klaar(); await A.ev(BINNEN);
  gelijk('niets van het account in beeld, wel nog op het toestel', await A.ev(`const o=await toestel();return [store.films.all().length,o.films.length>0]`), [0, true]);
  await klik(A, '#v-zoek [data-naar-poort="inloggen"]'); await A.ev(POORT); await inloggen(A, LAURA); await A.ev(`await tot(()=>film(603)?.cijfer===90)`);
});

proef('Zelf uitgelogd, en daarna rondkijken: je begint op Start, met niets van het vorige account', { account: true, begin: A => A.ev(`await store.films.put({key:'m603',id:603,t:'Film 603',rating:90,watch:false,logs:[{d:'2026-12-01',r:90,rev:'',at:1}],upd:1})`) }, async ({ A }) => {
  await naarTab(A, 'profiel'); await A.ev(`click('.ptabs [data-cv="films"]')`); await op(A, '/profiel/films'); await A.ev(`await store.syncNu()`); await A.uitloggen(); await A.ev(WELKOM); await klik(A, RONDKIJKEN); await A.ev(BINNEN);
  gelijk('Start', await op(A, '/'), 'v-zoek'); gelijk('niets meer', await A.ev(LEEG), NIETS);
  for (let i = 0; i < 6 && (await A.ev(`return history.state?.n`)) > 0; i++) { await terug(A); await sleep(400) } gelijk('ook niet met de terugknop', await A.ev(`return [store.films.all().length,!!document.querySelector('#v-profiel [data-open]')]`), [0, false]);
});

proef('Inloggen in een ander tabblad: dit tabblad doet mee', { bezoeker: true }, async o => {
  const { A } = o; await naarBinnen(A); const B = await o.nog('tabblad B', ''); await B.ev(BINNEN); const n = B.geladen;
  await klik(A, '#v-zoek [data-naar-poort="inloggen"]'); await A.ev(POORT); await inloggen(A, LAURA); await op(A, '/');
  for (let i = 0; i < 100 && B.geladen === n; i++) await sleep(50); await B.klaar(); gelijk('B is ook ingelogd', await B.ev(`return [$('#poort').hidden,!!$('#v-zoek [data-naar-poort]'),!!localStorage.getItem('kb-account')]`), [true, false, true]);
});

proef('Op het inlogscherm toch maar niet: met Escape of met de knop ben je weer waar je was', { bezoeker: true, pad: 'film/603' }, async ({ A }) => {
  const naarMaken = async () => { if (await A.ev(`return !$('#panel .fmenu')`)) await menu(A); await klik(A, '#panel [data-act="gezien"]'); await klik(A, '#panel [data-naar-poort="registreren"]'); await A.ev(`await tot(()=>$('#p-gebruikersnaam'))`) }, stap = async id => { await toets(A, 'Escape'); await A.ev(`await tot(()=>$('${id}'))`) };
  await naarMaken(); await klik(A, '.pmterug'); await A.ev(BINNEN); await naarMaken(); await toets(A, 'Escape'); await A.ev(BINNEN); await naarMaken(); await A.ev(naarStap('gegevens'));
  await klik(A, '#poort [data-act="poortPrivacy"]'); await A.ev(`await tot(()=>$('.poort-privacy iframe'))`); await A.ev(`$('.poort-privacy button').focus()`); await toets(A, 'Escape'); await A.ev(`await tot(()=>!$('.poort-privacy iframe'))`);
  await A.ev(`const e=$('#p-email');e.focus();e.value='half@'`); await toets(A, 'Escape'); gelijk('wat je typte blijft staan', await A.ev(`return [$('#poort').hidden,$('#p-email').value,document.activeElement.id]`), [false, 'half@', '']);
  await stap('#p-dag'); await stap('#p-naam'); await toets(A, 'Escape'); await A.ev(BINNEN); await op(A, '/film/603', MENU);
});

proef('Met de vlag uit, zoals online: geen rondkijken, en een link wacht op het inloggen', { uitgelogd: true, pad: 'film/603' }, async o => {
  const { A } = o; await A.ev(WELKOM); gelijk('geen keuze', await A.ev(`return !!$('${RONDKIJKEN}')`), false); await A.ev(`localStorage.setItem('kb-rondkijken','1');location.reload()`).catch(() => {}); await sleep(300); await A.klaar(); await A.ev(WELKOM);
  gelijk('ook niet met een oude keuze', await A.ev(`return [!!$('${RONDKIJKEN}'),$('#scroller').inert]`), [false, true]);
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
