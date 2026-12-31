// De gebouwde website zoals hij straks online staat (docs/plan-website.md, stap 3), op een laptop, een Android-telefoon en een iPhone: snel open,
// goede hoogte, ook zonder internet, en het privacybeleid als gewone pagina.
// npm run build && node tools/rooktest/website.mjs [--alleen=<deel van de naam>]
// Serveert dist/ zelf, net als Cloudflare (tools/rooktest/host.mjs). Nagebootste Supabase en TMDB; er gaat niets naar buiten. Duurt ongeveer 30 seconden.
import { existsSync } from 'node:fs';
import { startHost } from './host.mjs';
import { naarStap } from './pasmaken.mjs';
import { startChrome, sleep } from './tabbladen-chrome.mjs';

const alleen = (process.argv.find(a => a.startsWith('--alleen=')) || '').split('=')[1]?.toLowerCase() || '';
setTimeout(() => { console.log('\nTOTALE TIMEOUT (110 s), gestopt.'); process.exit(1) }, 110e3).unref();   // sluit-mee.mjs ruimt Chrome dan op
const gelijk = (wat, echt, moet) => { if (JSON.stringify(echt) !== JSON.stringify(moet)) throw new Error(`${wat}: ${JSON.stringify(echt)}, verwacht ${JSON.stringify(moet)}`) };

// [breed, hoog] van het venster en van het scherm eromheen, en of het een telefoon is
const LAPTOP = { width: 1280, height: 700, screenWidth: 1440, screenHeight: 900, deviceScaleFactor: 1, mobile: false };
const ANDROID = { width: 412, height: 846, screenWidth: 412, screenHeight: 915, deviceScaleFactor: 2, mobile: true, ua: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36' };
const LIGGEND = { ...ANDROID, width: 846, height: 380, screenWidth: 915, screenHeight: 412 };
async function toestel(t, { ua, ...maat }, geinstalleerd = true) {
  await t.doe('Emulation.setDeviceMetricsOverride', maat); await t.doe('Emulation.setTouchEmulationEnabled', { enabled: maat.mobile });
  if (ua) await t.doe('Emulation.setUserAgentOverride', { userAgent: ua, platform: 'Linux armv8l' });
  await t.doe('Emulation.setEmulatedMedia', { features: [{ name: 'display-mode', value: geinstalleerd ? 'standalone' : 'browser' }] });
}
/** Staat de tabbalk onderaan het venster, en vult de app het precies? [onderkant van de tabbalk, hoogte van de app, hoogte van het venster] */
const MAAT = `return [Math.round($('#tabs').getBoundingClientRect().bottom),Math.round(document.body.getBoundingClientRect().height),innerHeight]`;
const past = async (t, wat) => { const [balk, app, venster] = await t.ev(MAAT); gelijk(wat, [balk, app], [venster, venster]) };

/** De service worker van deze versie staat klaar en doet mee. */
const BEWAARD = `await navigator.serviceWorker.ready;await tot(async()=>(await navigator.serviceWorker.getRegistration()).active?.state==='activated');`;
const NIEUW = `!!$('meta[name=proef]')`;   // is dit de nieuwere versie van host.nieuw()?
const zetDicht = (wereld, aan, waarde = null) => { wereld.vlaggen = wereld.vlaggen.filter(v => v.naam !== 'websiteDicht').concat({ naam: 'websiteDicht', aan, waarde }) };
const DICHT = `await tot(()=>!$('#poort').hidden&&$('#poort .welkom')&&!$('#intro'));`, TERUG = `for(const s of ['hidden','visible']){Object.defineProperty(document,'visibilityState',{value:s,configurable:true});document.dispatchEvent(new Event('visibilitychange'))}`;

// vooraf: iets klaarzetten voordat het tabblad opengaat
const proeven = [], proef = (naam, opties, fn) => proeven.push({ naam, opties, fn });

proef('Het openingsscherm gaat weg zodra de app klaar is', {}, async ({ A }) => {
  await A.doe('Page.addScriptToEvaluateOnNewDocument', { source: `new MutationObserver((_,o)=>{const i=document.querySelector('#intro');if(i&&i.classList.contains('weg')){window.__weg=performance.now();o.disconnect()}}).observe(document,{subtree:true,childList:true,attributes:true})` });
  const tijden = []; for (let i = 0; i < 3; i++) { await A.herlaad(); tijden.push(Math.round(await A.ev(`return await tot(()=>window.__weg)`))) }
  console.log('        spoel weg na ' + tijden.join(', ') + ' ms (was altijd 1600)'); if (Math.min(...tijden) > 1000) throw new Error('duurt te lang');
  await A.ev(`await tot(()=>!$('#intro'))`);
});

proef('Geïnstalleerd op een laptop: de tabbalk staat in het venster, ook als je het kleiner maakt', {}, async ({ A }) => {
  await toestel(A, LAPTOP); await A.herlaad(); await past(A, 'laptop'); await toestel(A, { ...LAPTOP, width: 900, height: 500 }); await sleep(400); await past(A, 'kleiner venster');
  // een kleiner venster is geen iOS-fout: de app mag zichzelf niet even verbergen (dan springen rijen terug naar het begin)
  await A.ev(`window.__d=0;const was=Object.getOwnPropertyDescriptor(CSSStyleDeclaration.prototype,'display');Object.defineProperty(document.body.style,'display',{set(v){if(v==='none')window.__d++;was.set.call(this,v)},get(){return was.get.call(this)},configurable:true});click('#tabs [data-tab="browse"]');await w(200);$('#q').focus();$('#q').blur();await w(300)`);
  gelijk('niet verborgen', await A.ev(`return window.__d`), 0);
});

// telefoonApp uit: anders zie je op een telefoon alleen de knop naar de App Store (telefoon.mjs)
proef('Geïnstalleerd op Android: goede hoogte, liggend draait de pagina gewoon mee, en inzoomen mag', { vlaggen: [{ naam: 'telefoonApp', aan: false, waarde: null }] }, async ({ A }) => {
  await toestel(A, ANDROID); await A.herlaad(); await past(A, 'rechtop'); gelijk('inzoomen mag', await A.ev(`return $('meta[name=viewport]').content`), 'width=device-width, initial-scale=1, viewport-fit=cover');
  await A.doe('Input.synthesizePinchGesture', { x: 200, y: 400, scaleFactor: 2, relativeSpeed: 2000, gestureSourceType: 'touch' }); const zoom = await A.ev(`return Math.round(visualViewport.scale*10)/10`); if (!(zoom > 1.5)) throw new Error('inzoomen met twee vingers werkt niet: ' + zoom);
  await A.herlaad();
  await toestel(A, LIGGEND); await sleep(400); await past(A, 'liggend'); gelijk('niet gekanteld', await A.ev(`return [document.body.style.transform,document.documentElement.className.includes('land')]`), ['', false]);
});

proef('Invoervelden zijn groot genoeg: Safari op een iPhone zoomt anders zelf in als je gaat typen', {}, async ({ A }) => {
  const klein = `[...document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=file]),textarea,select')].filter(e=>parseFloat(getComputedStyle(e).fontSize)<16).map(e=>e.id||e.name||e.className)`;
  await A.ev(`click('#tabs [data-tab="browse"]')`); gelijk('zoeken', await A.ev('return ' + klein), []);
  await A.ev(`click('#tabs [data-tab="profiel"]');click('.ptabs [data-cv="lijsten"]');await w(150);click('[data-act="lmake"]');await w(400)`); gelijk('lijst maken', await A.ev(`return [!!$('#ln'),${klein}]`), [true, []]);
});

proef('Service worker: zonder internet opent elk adres van de app, en het privacybeleid blijft een gewone pagina', {}, async ({ A, host }) => {
  await A.ev(`await navigator.serviceWorker.ready;await tot(()=>navigator.serviceWorker.controller||(location.reload(),false),1).catch(()=>{})`).catch(() => {}); await A.herlaad(); await A.ev(`await tot(()=>navigator.serviceWorker.controller)`);
  const wat = `return [document.title,!!$('#tabs')]`;
  await A.laad('privacy.html', true); gelijk('privacybeleid', await A.ev(wat), ['Privacy Policy – Fillem', false]);
  await A.laad('privacy', true); gelijk('privacybeleid zonder .html', await A.ev(wat), ['Privacy Policy – Fillem', false]);
  host.uit(true);
  await A.laad('film/603'); gelijk('zonder internet: een film', await A.ev(`return [location.pathname,!$('#sheet').hidden]`), ['/film/603', true]);
  await A.laad('profiel/films'); gelijk('zonder internet: je films', await A.ev(`return [location.pathname,!$('#v-profiel').hidden]`), ['/profiel/films', true]);
  for (const [p, titel] of [['privacy', 'Privacy Policy'], ['privacy.html', 'Privacy Policy'], ['voorwaarden', 'Terms of Use']]) { await A.laad(p, true); gelijk('zonder internet: de pagina op /' + p, await A.ev(wat), [titel + ' – Fillem', false]) }
  await A.laad('bestaat/niet'); gelijk('zonder internet: een onbekend adres', await A.ev(`return !!$('#panel [data-act="naarStart"]')`), true); host.uit(false);
});

// alleen na `node tools/website.mjs`: de build van de app (npm run build) heeft geen Cinema, en dan ook geen knop. Deze Chrome heeft geen grafische chip,
// dus hier komt de gewone speler; de zaal zelf zit in zaal.mjs
const CINEMA = existsSync(new URL('../../dist/bioscoopavond.html', import.meta.url));
proef(`Fillem's Cinema: ${CINEMA ? 'de knop in het menu opent hem, en de service worker haalt hem niet vooraf op' : 'niet in deze build, dus ook geen knop'}`, {}, async ({ A }) => {
  await toestel(A, LAPTOP, false); await A.ev(BEWAARD); await A.herlaad(); await A.ev(`await tot(()=>navigator.serviceWorker.controller)`);
  gelijk('knop', await A.ev(`return !!$('#tabs a[href="/bioscoopavond"]')`), CINEMA); if (!CINEMA) return;
  gelijk('niet vooraf opgehaald', await A.ev(`let n=0;for(const k of await caches.keys())n+=(await (await caches.open(k)).keys()).filter(r=>r.url.includes('/cinema/')).length;return n`), 0);
  await A.laad('bioscoopavond', true); gelijk('de pagina', await A.ev(`await tot(()=>$('#b-film'));return [document.title,location.pathname,!!$('.bproef')]`), ["Fillem's Cinema", '/bioscoopavond', false]);
});

proef('Er komt een andere versie online terwijl de browser deze nog aan het bewaren is: daarna opent de website gewoon', {}, async ({ A, host }) => {
  const sw = `navigator.serviceWorker.getRegistration()`, open = `return [$('#tabs').children.length>0,!$('#v-zoek').hidden,!!$('#storing')]`;
  await A.ev(`await navigator.serviceWorker.ready;await (await ${sw}).unregister();for(const k of await caches.keys())await caches.delete(k)`);
  host.mist(true); await A.herlaad(); for (let i = 0; i < 200 && !host.gemist(); i++) await sleep(50);
  gelijk('half bewaard telt niet', await A.ev(`return await tot(async()=>{const r=await ${sw};return !r?'niets bewaard':r.active&&'toch bewaard'})`), 'niets bewaard');
  host.mist(false); await A.herlaad(); gelijk('het bezoek daarna', await A.ev(open), [true, true, false]);
  await A.ev(`await navigator.serviceWorker.ready`); host.uit(true); await A.herlaad(); gelijk('en zonder internet', await A.ev(open), [true, true, false]); host.uit(false);
});

proef('Niet ingelogd: de welkomstpagina, en bij het aanmelden staat het privacybeleid erin, ook met de service worker', { uitgelogd: true }, async ({ A }) => {
  await A.ev(`await navigator.serviceWorker.ready`); await A.herlaad(); await A.ev(`await tot(()=>navigator.serviceWorker.controller&&!$('#poort').hidden&&$('#poort .welkom')&&!$('#p-form'))`);
  await A.ev(`click('#poort [data-poort="registreren"]');${naarStap('gegevens')}click('#poort [data-act="poortPrivacy"]');await tot(()=>$('.poort-privacy iframe'))`);
  gelijk('in het kader', await A.ev(`return await tot(()=>{const d=$('.poort-privacy iframe').contentDocument;return d&&d.readyState==='complete'&&d.title},4000)`), 'Privacy Policy – Fillem');
});

proef('Rondkijken zonder account kan online nog niet, ook niet met de vlag aan: eerst moet TMDB dat schriftelijk goedvinden', { uitgelogd: true, vlaggen: [{ naam: 'zonderAccount', aan: true, waarde: null }] }, async ({ A, wereld }) => {
  const poort = `await tot(()=>$('#poort .welkom')&&!$('#intro'));return [!!$('#poort [data-act="rondkijken"]'),$('#tabs').inert,$('#sheet').hidden,performance.getEntriesByType('resource').filter(e=>e.name.includes('themoviedb')).length]`;
  await A.ev(`localStorage.setItem('kb-rondkijken','1');sessionStorage.setItem('kb-rondkijken','1')`);   // alsof je dat hier al eens koos
  for (const p of ['', 'film/603', 'ontdek', 'profiel']) { await A.laad(p); gelijk('op /' + p, await A.ev(poort), [false, true, true, 0]) }
  gelijk('verzoeken', [...new Set(wereld.gevraagd)].filter(x => !x.startsWith('OPTIONS')), ['GET /rest/v1/app_vlaggen']);
  await A.ev(`click('#poort [data-poort="inloggen"]')`); gelijk('inlogscherm', await A.ev(`await tot(()=>$('#p-form'));return !!$('#poort [data-act="rondkijken"]')`), false);
});

proef('Beveiligingsregels van de host: alles werkt er nog mee, en het privacybeleid wisselt van taal', {}, async ({ A }) => {
  const kop = await A.ev(`const h=async p=>{const r=await fetch(p,{method:'HEAD'});return ['content-security-policy','cache-control','x-content-type-options'].map(k=>r.headers.get(k)||'')};return [await h('/'),await h('/film/603'),await h('/privacy'),await h(document.querySelector('script[src]').getAttribute('src'))]`);
  for (const [csp, bewaar, soort] of kop) { if (!csp.endsWith("frame-ancestors 'self'")) throw new Error('beveiligingsregels ontbreken: ' + csp); gelijk('nosniff', soort, 'nosniff'); if (!bewaar.includes('must-revalidate')) throw new Error('cache: ' + bewaar) }
  gelijk('inpakken: de pagina niet, het script wel', kop.map(k => k[1].includes('no-transform')), [true, true, true, false]);
  await A.laad('privacy', true); await A.ev(`click('[data-zet="nl"]')`); gelijk('Nederlands', await A.ev(`return [document.title,document.documentElement.lang]`), ['Privacybeleid – Fillem', 'nl']);
});

proef('De testversie: is het slot verlopen, dan zie je het slot en daarna de nieuwste versie', {}, async ({ A, host }) => {
  const test = host.url.replace('localhost', 'test.localhost');
  await A.laad(test); await A.ev(`await navigator.serviceWorker.ready`); await A.herlaad(); await A.ev(`await tot(()=>navigator.serviceWorker.controller)`); gelijk('gewoon open', await A.ev(`return document.title`), 'Fillem');
  host.slot(true); await A.laad(test); for (let i = 0; i < 40 && await A.ev(`return document.title`).catch(() => '') !== 'Het slot'; i++) await sleep(100); gelijk('het slot', await A.ev(`return document.title`), 'Het slot');
  host.slot(false); await A.laad(test); gelijk('weer open', await A.ev(`return [document.title,!!$('#tabs')]`), ['Fillem', true]);
});

proef('De noodknop: de website gaat dicht, ook in een tabblad dat open stond, en daarna gewoon weer open', { account: true }, async ({ A, wereld }) => {
  zetDicht(wereld, true); await A.ev(`const t=Date.now;Date.now=()=>t()+11*60e3;${TERUG}`); await sleep(500); await A.klaar(); await A.ev(DICHT);
  gelijk('het blad', await A.ev(`return [$('#poort h1').textContent,!!$('#poort .btn'),$('#tabs').inert,location.pathname]`), ['Fillem is closed for a moment', false, true, '/']);
  // de app is echt niet opgestart: er gaat alleen een vraag naar de vlaggen uit
  await A.ev(`window.__net=[];const f=window.fetch;window.fetch=(...a)=>{window.__net.push(String(a[0]?.url||a[0]).replace(/^.*\\/v1\\//,''));return f(...a)}`); await A.ev(TERUG); await sleep(400); gelijk('verzoeken', await A.ev(`return window.__net.map(x=>x.split('?')[0])`), ['app_vlaggen']);
  await A.ev(`click('#poort [data-act="poortVoorwaarden"]')`); gelijk('de voorwaarden zijn te lezen', await A.ev(`return await tot(()=>{const d=$('.poort-privacy iframe')?.contentDocument;return d&&d.readyState==='complete'&&d.title},4000)`), 'Terms of Use – Fillem'); await A.ev(`click('.poort-privacy [data-act="poortPrivacyDicht"]')`);
  await A.herlaad(); await A.ev(DICHT); zetDicht(wereld, false); const n = A.geladen; await A.ev(TERUG); await A.opnieuw(n); gelijk('weer open', await A.ev(`await tot(()=>$('#poort').hidden&&!$('#v-zoek').hidden);return $('#tabs').inert`), false);
});

// De service worker bewaart de kapotte versie, en zonder hulp kreeg je die na het weer opengaan nog één keer. langs: kwam je langs toen de website dicht was?
for (const langs of [true, false]) proef(`Na een reparatie krijg je meteen de goede versie, ${langs ? 'als je de website dicht zag' : 'ook als je pas later terugkomt, en hij blijft niet herladen'}`, { account: true }, async ({ A, wereld, host }) => {
  await A.ev(BEWAARD); await A.herlaad(); if (langs) { zetDicht(wereld, true); await A.herlaad(); await sleep(600); await A.klaar(); await A.ev(DICHT) }
  host.nieuw(true); zetDicht(wereld, false, langs ? null : '999.0'); const n = A.geladen; if (langs) await A.ev(TERUG); else await A.laad('film/603');
  for (let i = 0; i < 60 && !await A.ev(`return ${NIEUW}`).catch(() => false); i++) await sleep(100);
  await A.klaar(); gelijk('de goede versie, en open', await A.ev(`return [${NIEUW},$('#poort').hidden,location.pathname]`), [true, true, langs ? '/' : '/film/603']);
  await sleep(2500); gelijk('zo vaak geladen', A.geladen - n, langs ? 1 : 2); await A.ev(BEWAARD); await A.herlaad(); await sleep(1500); gelijk('daarna gewoon', [await A.ev(`return ${NIEUW}`), A.geladen - n], [true, langs ? 2 : 3]);
});

proef('Er is een nieuwe versie: een balk die je kunt wegklikken, en een ander tabblad gaat vanzelf mee zodra je daar niet meer typt', { account: true, een: false }, async ({ A, B, host }) => {
  await A.ev(BEWAARD); await A.herlaad(); await B.laad('film/603'); await B.ev(`await tot(()=>navigator.serviceWorker.controller)`); host.nieuw(true);
  await A.ev(`await (await navigator.serviceWorker.getRegistration()).update()`); for (const t of [A, B]) await t.ev(`await tot(()=>$('.update'),9000)`);
  const raak = s => `(()=>{const e=$('${s}'),r=e.getBoundingClientRect(),h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return e.contains(h)})()`;
  gelijk('de balk', await A.ev(`return [$('.update span').textContent,${raak('.uknop')},${raak('.usluit')}]`), ['A new version of Fillem is available.', true, true]); gelijk('ook boven een film', await B.ev(`return [${raak('.uknop')},${raak('.usluit')}]`), [true, true]);
  await B.ev(`click('.usluit')`); gelijk('weggeklikt', await B.ev(`return !!$('.update')`), false); await B.ev(`$('#panel').insertAdjacentHTML('beforeend','<textarea id="proef"></textarea>');$('#proef').value='half';$('#proef').focus()`);
  const n = [A.geladen, B.geladen]; await A.ev(`click('.uknop')`); await A.opnieuw(n[0]); gelijk('hier meteen', await A.ev(`return ${NIEUW}`), true);
  await sleep(2500); gelijk('daar nog niet: je typt', B.geladen - n[1], 0); await B.ev(`$('#proef').value=''`); await B.opnieuw(n[1]); gelijk('en dan wel, op hetzelfde scherm', await B.ev(`return [${NIEUW},location.pathname,!$('#sheet').hidden]`), [true, '/film/603', true]);
  await sleep(1500); gelijk('allebei één keer', [A.geladen - n[0], B.geladen - n[1]], [1, 1]);
});

proef('Op Bijwerken klikken werkt ook als er nog iets onderweg is, zoals een poster op traag internet', { account: true }, async ({ A, host }) => {
  await A.ev(BEWAARD); await A.herlaad(); host.nieuw(true); await A.ev(`await (await navigator.serviceWorker.getRegistration()).update();await tot(()=>$('.update'),9000)`);
  host.hangt('/hangt'); await A.ev(`fetch('/hangt').catch(()=>{});await w(300)`); const n = A.geladen; await A.ev(`click('.uknop')`); await A.opnieuw(n); gelijk('de nieuwe versie', await A.ev(`return ${NIEUW}`), true);
});

const INLOGCODE = { vooraf: host => host.kwijt('/assets/supabase') };
proef('Haperend internet, nog geen account: komt de inlogcode niet aan, dan zie je dat, met een knop. Geen lege app', { uitgelogd: true, ...INLOGCODE }, async ({ A, host }) => {
  gelijk('uitleg', await A.ev(`await tot(()=>$('#storing')&&!$('#intro'));return [$('#storing b').textContent,!!$('#storing [data-act="opnieuwladen"]')]`), ["Opening didn't work", true]);
  host.kwijt(''); const n = A.geladen; await A.ev(`click('#storing [data-act="opnieuwladen"]')`); await A.opnieuw(n); gelijk('daarna gewoon de welkomstpagina', await A.ev(`return [await tot(()=>!!$('#poort .welkom')),!!$('#storing')]`), [true, false]);
});
proef('Haperend internet, met een account: de app werkt gewoon, en wat je doet gaat naar je account zodra het weer kan', { account: true, ...INLOGCODE }, async ({ A, wereld, server, host }) => {
  await A.laad('film/603'); await A.ev(`await openMenu();click('#panel [data-act="watch"]');await w(900)`); gelijk('gewoon open, niets verstuurd', [await A.ev(`return [!!$('#storing'),$('#poort').hidden,$('#panel [data-act="watch"]').getAttribute('aria-pressed')]`), wereld.gevraagd.length], [[false, true, 'true'], 0]);
  host.kwijt(''); await A.ev(`for(const s of ['offline','online'])dispatchEvent(new Event(s))`); for (let i = 0; i < 100 && !server.tabellen.films.size; i++) await sleep(50); gelijk('op je account', [...server.tabellen.films.values()].map(f => [f.key, f.watch]), [['m603', true]]);
});

proef('Installeren kan: het manifest klopt', {}, async ({ A }) => {
  const m = await A.doe('Page.getAppManifest'); gelijk('fouten in het manifest', m.errors, []); const j = JSON.parse(m.data); gelijk('manifest', [j.start_url, j.scope, j.display, j.orientation], ['/', '/', 'standalone', undefined]);
  await A.ev(`await navigator.serviceWorker.ready`); const fouten = (await A.doe('Page.getInstallabilityErrors')).installabilityErrors.map(e => e.errorId).filter(e => e !== 'in-incognito'); gelijk('installeren', fouten, []);
});

proef('Uitnodigen zonder deelmenu: de tekst staat op het klembord', {}, async ({ A, host }) => {
  await A.ev(`Object.defineProperty(navigator,'share',{value:undefined,configurable:true});Object.defineProperty(navigator,'clipboard',{value:{writeText:async x=>{window.__kopie=x}},configurable:true});document.body.insertAdjacentHTML('beforeend','<button id="proef" data-act="invite"></button>');click('#proef');await tot(()=>window.__kopie)`);
  gelijk('gekopieerd', await A.ev(`return [window.__kopie,$('#toast').textContent]`), ['Keep track of your films with me in Fillem', 'Invitation copied. Paste it in a message']);
});

const t0 = Date.now(), rij = proeven.filter(p => p.naam.toLowerCase().includes(alleen)), BANEN = Math.min(3, rij.length); let mis = 0;
/** Een eigen Chrome en een eigen host: het uitzetten van de server mag een andere proef niet storen. */
async function baan() {
  const host = await startHost(), { opstelling, sluit } = await startChrome(host.url);
  for (let p; (p = rij.shift());) {
    let o = null; const begin = Date.now();
    try {
      p.opties.vooraf?.(host); o = await opstelling({ een: true, gebouwd: true, ...p.opties }); await p.fn({ ...o, host });
      const f = o.tabs.flatMap(t => t.fouten.filter(x => !/Failed to fetch|ERR_|offline|vibrate|geen WebGL2/i.test(x))); if (f.length) throw new Error('fouten in de console: ' + f.slice(0, 3).join(' | '));
      console.log(`goed    ${p.naam} (${((Date.now() - begin) / 1000).toFixed(1)} s)`);
    } catch (e) { mis++; console.log(`MIS     ${p.naam}\n        ${e.message}`); if (o) for (const t of o.tabs) if (t.fouten.length) console.log('        ' + t.fouten.slice(0, 3).join(' | ')) }
    host.uit(false); host.slot(false); host.mist(false); host.nieuw(false); host.kwijt(''); host.hangt(''); if (o) await o.weg();
  }
  await sluit(); host.stop();
}
await Promise.all(Array.from({ length: BANEN }, baan));
console.log(`\n${mis ? mis + ' proef/proeven mis.' : 'alles goed'} (${Math.round((Date.now() - t0) / 1000)} s)`); process.exit(mis ? 1 : 0);
