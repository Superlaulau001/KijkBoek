// De gebouwde website zoals hij straks online staat (docs/plan-website.md, stap 3), op een laptop, een Android-telefoon en een iPhone: snel open,
// goede hoogte, ook zonder internet, en het privacybeleid als gewone pagina.
// npm run build && node tools/rooktest/website.mjs [--alleen=<deel van de naam>]
// Serveert dist/ zelf, net als Cloudflare (tools/rooktest/host.mjs). Nagebootste Supabase en TMDB; er gaat niets naar buiten. Duurt ongeveer 20 seconden.
import { startHost } from './host.mjs';
import { startChrome, sleep } from './tabbladen-chrome.mjs';

const alleen = (process.argv.find(a => a.startsWith('--alleen=')) || '').split('=')[1]?.toLowerCase() || '';
const host = await startHost(), { opstelling, sluit } = await startChrome(host.url);
setTimeout(() => { console.log('\nTOTALE TIMEOUT (110 s), gestopt.'); sluit().then(() => process.exit(1)) }, 110e3).unref();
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

proef('Geïnstalleerd op Android: goede hoogte, liggend draait de pagina gewoon mee, en inzoomen mag', {}, async ({ A }) => {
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

proef('Service worker: zonder internet opent elk adres van de app, en het privacybeleid blijft een gewone pagina', {}, async ({ A }) => {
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

proef('Er komt een andere versie online terwijl de browser deze nog aan het bewaren is: daarna opent de website gewoon', {}, async ({ A }) => {
  const sw = `navigator.serviceWorker.getRegistration()`, open = `return [$('#tabs').children.length>0,!$('#v-zoek').hidden,!!$('#storing')]`;
  await A.ev(`await navigator.serviceWorker.ready;await (await ${sw}).unregister();for(const k of await caches.keys())await caches.delete(k)`);
  host.mist(true); await A.herlaad(); for (let i = 0; i < 200 && !host.gemist(); i++) await sleep(50);
  gelijk('half bewaard telt niet', await A.ev(`return await tot(async()=>{const r=await ${sw};return !r?'niets bewaard':r.active&&'toch bewaard'})`), 'niets bewaard');
  host.mist(false); await A.herlaad(); gelijk('het bezoek daarna', await A.ev(open), [true, true, false]);
  await A.ev(`await navigator.serviceWorker.ready`); host.uit(true); await A.herlaad(); gelijk('en zonder internet', await A.ev(open), [true, true, false]); host.uit(false);
});

proef('Niet ingelogd: de welkomstpagina, en bij het aanmelden staat het privacybeleid erin, ook met de service worker', { uitgelogd: true }, async ({ A }) => {
  await A.ev(`await navigator.serviceWorker.ready`); await A.herlaad(); await A.ev(`await tot(()=>navigator.serviceWorker.controller&&!$('#poort').hidden&&$('#poort .welkom')&&!$('#p-form'))`);
  await A.ev(`click('#poort [data-poort="registreren"]');await tot(()=>$('#poort [data-act="poortPrivacy"]'));click('#poort [data-act="poortPrivacy"]');await tot(()=>$('.poort-privacy iframe'))`);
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

proef('De testversie: is het slot verlopen, dan zie je het slot en daarna de nieuwste versie', {}, async ({ A }) => {
  const test = host.url.replace('localhost', 'test.localhost');
  await A.laad(test); await A.ev(`await navigator.serviceWorker.ready`); await A.herlaad(); await A.ev(`await tot(()=>navigator.serviceWorker.controller)`); gelijk('gewoon open', await A.ev(`return document.title`), 'Fillem');
  host.slot(true); await A.laad(test); for (let i = 0; i < 40 && await A.ev(`return document.title`).catch(() => '') !== 'Het slot'; i++) await sleep(100); gelijk('het slot', await A.ev(`return document.title`), 'Het slot');
  host.slot(false); await A.laad(test); gelijk('weer open', await A.ev(`return [document.title,!!$('#tabs')]`), ['Fillem', true]);
});

proef('De noodknop: de website gaat dicht, ook in een tabblad dat open stond, en daarna gewoon weer open', { account: true }, async ({ A, wereld }) => {
  const aan = zet => { wereld.vlaggen = wereld.vlaggen.filter(v => v.naam !== 'websiteDicht').concat({ naam: 'websiteDicht', aan: zet, waarde: null }) };
  const dicht = `await tot(()=>!$('#poort').hidden&&$('#poort .welkom')&&!$('#intro'))`, terugKomen = `for(const s of ['hidden','visible']){Object.defineProperty(document,'visibilityState',{value:s,configurable:true});document.dispatchEvent(new Event('visibilitychange'))}`;
  aan(true); await A.ev(`const t=Date.now;Date.now=()=>t()+11*60e3;${terugKomen}`); await sleep(500); await A.klaar(); await A.ev(dicht);
  gelijk('het blad', await A.ev(`return [$('#poort h1').textContent,!!$('#poort .btn'),$('#tabs').inert,location.pathname]`), ['Fillem is closed for a moment', false, true, '/']);
  // de app is echt niet opgestart: er gaat alleen een vraag naar de vlaggen uit
  await A.ev(`window.__net=[];const f=window.fetch;window.fetch=(...a)=>{window.__net.push(String(a[0]?.url||a[0]).replace(/^.*\\/v1\\//,''));return f(...a)}`); await A.ev(terugKomen); await sleep(400); gelijk('verzoeken', await A.ev(`return window.__net.map(x=>x.split('?')[0])`), ['app_vlaggen']);
  await A.ev(`click('#poort [data-act="poortVoorwaarden"]')`); gelijk('de voorwaarden zijn te lezen', await A.ev(`return await tot(()=>{const d=$('.poort-privacy iframe')?.contentDocument;return d&&d.readyState==='complete'&&d.title},4000)`), 'Terms of Use – Fillem'); await A.ev(`click('.poort-privacy [data-act="poortPrivacyDicht"]')`);
  await A.herlaad(); await A.ev(dicht); aan(false); await A.ev(terugKomen); await sleep(500); await A.klaar(); gelijk('weer open', await A.ev(`await tot(()=>$('#poort').hidden&&!$('#v-zoek').hidden);return $('#tabs').inert`), false);
});

proef('Installeren kan: het manifest klopt', {}, async ({ A }) => {
  const m = await A.doe('Page.getAppManifest'); gelijk('fouten in het manifest', m.errors, []); const j = JSON.parse(m.data); gelijk('manifest', [j.start_url, j.scope, j.display, j.orientation], ['/', '/', 'standalone', undefined]);
  await A.ev(`await navigator.serviceWorker.ready`); const fouten = (await A.doe('Page.getInstallabilityErrors')).installabilityErrors.map(e => e.errorId).filter(e => e !== 'in-incognito'); gelijk('installeren', fouten, []);
});

proef('Uitnodigen zonder deelmenu: de tekst staat op het klembord', {}, async ({ A }) => {
  await A.ev(`Object.defineProperty(navigator,'share',{value:undefined,configurable:true});Object.defineProperty(navigator,'clipboard',{value:{writeText:async x=>{window.__kopie=x}},configurable:true});document.body.insertAdjacentHTML('beforeend','<button id="proef" data-act="invite"></button>');click('#proef');await tot(()=>window.__kopie)`);
  gelijk('gekopieerd', await A.ev(`return [window.__kopie,$('#toast').textContent]`), ['Keep track of your films with me in Fillem', 'Invitation copied. Paste it in a message']);
});

const t0 = Date.now(), rij = proeven.filter(p => p.naam.toLowerCase().includes(alleen)); let mis = 0;
// Eén voor één: het uitzetten van de server en het meten van het openen mogen elkaar niet storen.
for (const p of rij) {
  let o = null; const begin = Date.now();
  try {
    o = await opstelling({ een: true, gebouwd: true, ...p.opties }); await p.fn(o);
    const f = o.tabs.flatMap(t => t.fouten.filter(x => !/Failed to fetch|ERR_|offline|vibrate/i.test(x))); if (f.length) throw new Error('fouten in de console: ' + f.slice(0, 3).join(' | '));
    console.log(`goed    ${p.naam} (${((Date.now() - begin) / 1000).toFixed(1)} s)`);
  } catch (e) { mis++; console.log(`MIS     ${p.naam}\n        ${e.message}`); if (o) for (const t of o.tabs) if (t.fouten.length) console.log('        ' + t.fouten.slice(0, 3).join(' | ')) }
  host.uit(false); host.slot(false); host.mist(false); if (o) await o.weg();
}
console.log(`\n${mis ? mis + ' proef/proeven mis.' : 'alles goed'} (${Math.round((Date.now() - t0) / 1000)} s)`);
await sluit(); host.stop(); process.exit(mis ? 1 : 0);
