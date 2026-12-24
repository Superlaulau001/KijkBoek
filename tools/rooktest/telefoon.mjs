// De website op een telefoon: alleen een knop naar de App Store (core/telefoon.js). Op een tablet en een laptop de gewone website.
// node tools/rooktest/telefoon.mjs [--foto=<map>]
// Bouwt de website zelf, in een tijdelijke map en met een verzonnen link naar de App Store: zolang de echte leeg is, doet dit scherm niets. dist/ blijft
// zoals hij is. Nagebootste Supabase en TMDB; er gaat niets naar buiten. Duurt ongeveer 20 seconden. Exit 1 als er iets mis is.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { build } from 'vite';
import { startHost } from './host.mjs';
import { startChrome } from './tabbladen-chrome.mjs';

const foto = (process.argv.find(a => a.startsWith('--foto=')) || '').slice(7), WINKEL = 'https://apps.apple.com/nl/app/fillem/id1234567890';
setTimeout(() => { console.log('\nTOTALE TIMEOUT (110 s), gestopt.'); process.exit(1) }, 110e3).unref();   // sluit-mee.mjs ruimt Chrome dan op
const gelijk = (wat, echt, moet) => { if (JSON.stringify(echt) !== JSON.stringify(moet)) throw new Error(`${wat}: ${JSON.stringify(echt)}, verwacht ${JSON.stringify(moet)}`) };

const SAFARI = wat => `Mozilla/5.0 (${wat}) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 `, CHROME = wat => `Mozilla/5.0 (${wat}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 `;
const IPHONE = SAFARI('iPhone; CPU iPhone OS 18_7 like Mac OS X') + 'Mobile/15E148 Safari/604.1', MAC = SAFARI('Macintosh; Intel Mac OS X 10_15_7') + 'Safari/605.1.15';
const ANDROID = CHROME('Linux; Android 10; K') + 'Mobile Safari/537.36', LINUX = CHROME('X11; Linux x86_64') + 'Safari/537.36';
/** [venster], [scherm], wat de browser over zichzelf zegt, hoe scherp het scherm is, en of je met je vinger tikt. */
const toestel = (venster, scherm, ua, scherpte = 2, vinger = true) => ({ venster, scherm, ua, scherpte, vinger });
const TELEFOONS = {
  'iPhone': toestel([402, 714], [402, 874], IPHONE, 3), 'iPhone SE': toestel([320, 454], [320, 568], IPHONE), 'iPhone op zijn kant': toestel([750, 300], [874, 402], IPHONE, 3),
  // zo geeft Safari het door in een privévenster (gemeten op een iPhone 17): een schermmaat die niet klopt
  "iPhone met 'Vraag om desktopsite'": toestel([402, 714], [414, 896], MAC, 3),
  'Android': toestel([412, 785], [412, 915], ANDROID, 2.625), "Android met 'Desktopsite'": toestel([980, 1867], [412, 915], LINUX, 2.625)
};
const GROOT = {
  'iPad': toestel([820, 1106], [820, 1180], MAC), 'iPad mini op zijn kant': toestel([1133, 670], [1133, 744], MAC), 'iPad met de mobiele website': toestel([820, 1106], [820, 1180], SAFARI('iPad; CPU OS 18_7 like Mac OS X') + 'Mobile/15E148 Safari/604.1'),
  'iPad, twee apps naast elkaar': toestel([375, 1106], [820, 1180], MAC), 'iPad, smal privévenster': toestel([375, 1106], [414, 896], MAC), 'Android-tablet': toestel([800, 1216], [800, 1280], CHROME('Linux; Android 10; K') + 'Safari/537.36'),
  "Android-tablet met 'Desktopsite', smal venster": toestel([400, 1216], [800, 1280], LINUX),
  'laptop': toestel([1280, 700], [1440, 900], MAC, 2, false), 'laptop, heel smal venster': toestel([400, 700], [1440, 900], MAC, 2, false), 'laptop, ver ingezoomd': toestel([480, 300], [1440, 900], CHROME('Macintosh; Intel Mac OS X 10_15_7') + 'Safari/537.36', 6, false),
  'laptop met een aanraakscherm': toestel([1366, 640], [1366, 768], CHROME('Windows NT 10.0; Win64; x64') + 'Safari/537.36')
};
async function wordt(t, { venster: [width, height], scherm: [screenWidth, screenHeight], ua, scherpte, vinger }) {
  await t.doe('Emulation.setDeviceMetricsOverride', { width, height, screenWidth, screenHeight, deviceScaleFactor: scherpte, mobile: vinger });
  await t.doe('Emulation.setTouchEmulationEnabled', { enabled: vinger }); await t.doe('Emulation.setUserAgentOverride', { userAgent: ua });
}
const kiek = async (t, naam) => { if (foto) writeFileSync(`${foto}/${naam.replace(/[^a-z]+/gi, '-').toLowerCase()}.png`, Buffer.from((await t.doe('Page.captureScreenshot', { format: 'png' })).data, 'base64')) };
const taal = nl => `localStorage.setItem('kb-instellingen',JSON.stringify({taal:'${nl ? 'nl' : 'en'}'}))`;

/** Wat er te zien is: het scherm van de telefoon of de welkomstpagina, elke knop en link die je kunt gebruiken, en of alles in beeld en in het midden staat. */
const BEELD = `await tot(()=>!$('#intro')&&!$('#poort').hidden&&$('#poort h1'));return [!!$('#poort .wtel'),!!$('#poort .welkom')]`;
const KNOPPEN = `[...document.querySelectorAll('a,button,input')].filter(e=>e.checkVisibility()&&!e.closest('[inert]')).map(e=>[e.textContent.trim(),e.getAttribute('href')])`;
const PAST = `const r=[...$('#poort .wtel').children].map(e=>e.getBoundingClientRect()),b=$('#poort .btn')?.getBoundingClientRect();return [r[0].top>=0&&r.at(-1).bottom<=innerHeight,r.every(x=>x.left>=0&&Math.abs((x.left+x.right)/2-innerWidth/2)<=1),!b||b.height>=44,$('.wtel img').naturalWidth>0]`;
/** Wat de website op dit toestel achterlaat. */
const SPOREN = `return [(await navigator.serviceWorker.getRegistrations()).length,(await indexedDB.databases()).length,(await caches.keys()).length]`;

const proeven = [], proef = (naam, opties, fn) => proeven.push({ naam, opties, fn });

for (const [naam, maat] of Object.entries(TELEFOONS)) proef(naam + ': alleen de knop naar de App Store', {}, async ({ A, wereld }) => {
  const iphone = naam.startsWith('iPhone'); await wordt(A, maat); await A.ev(taal(true));
  for (const pad of ['', 'film/603', 'profiel/films', 'bestaat/niet']) {
    await A.laad(pad); gelijk('op /' + pad, await A.ev(BEELD), [true, false]);
    gelijk('knoppen op /' + pad, await A.ev('return ' + KNOPPEN), iphone ? [['Download in de App Store', WINKEL]] : []);
  }
  gelijk('past het', await A.ev(PAST), [true, true, true, true]); await kiek(A, naam);
  gelijk('tekst', await A.ev(`return $('.wtel p').textContent`), iphone ? 'Op je telefoon gebruik je de Fillem-app.' : 'De Fillem-app is er alleen voor de iPhone. Op een tablet of laptop werkt deze website wel.');
  await A.ev(taal(false)); await A.laad(); gelijk('Engels', await A.ev(`return [$('.wtel h1').textContent,$('.wtel .btn')?.textContent??null]`), ['Never forget a film again', iphone ? 'Download on the App Store' : null]);
  gelijk('niets bewaard', await A.ev(SPOREN), [0, 0, 0]); gelijk('verzoeken', [...new Set(wereld.gevraagd)].filter(x => !x.startsWith('OPTIONS')), ['GET /rest/v1/app_vlaggen']);
  for (const [pad, titel] of [['privacy', 'Privacy Policy'], ['voorwaarden', 'Terms of Use']]) { await A.laad(pad); gelijk('/' + pad, await A.ev(`return [document.title,document.body.innerText.length>2000]`), [titel + ' – Fillem', true]) }
});

for (const [naam, maat] of Object.entries(GROOT)) proef(naam + ': gewoon de website', {}, async ({ A }) => {
  await wordt(A, maat); await A.ev(taal(true)); await A.laad(); gelijk('welkomstpagina', await A.ev(BEELD), [false, true]); await kiek(A, naam);
  await A.ev(`click('#poort [data-poort="inloggen"]');await tot(()=>$('#p-form'))`);
});

proef('Wie op zijn telefoon was ingelogd ziet ook alleen de knop, en wat er op dat toestel stond blijft staan', { account: true, pad: '' }, async ({ A }) => {
  const stand = `return [Object.keys(localStorage).filter(k=>/auth-token|kb-account/.test(k)).sort(),(await indexedDB.databases()).map(d=>d.name)]`, was = await A.ev(stand); gelijk('ingelogd op een laptop', was[0].length, 2);
  await wordt(A, TELEFOONS.iPhone); await A.laad(); gelijk('op de telefoon', await A.ev(BEELD), [true, false]); gelijk('zelfde gegevens', await A.ev(stand), was);
  await wordt(A, GROOT.laptop); await A.laad(); gelijk('weer op de laptop', await A.ev(`return [!!$('#poort .wtel'),$('#poort').hidden]`), [false, true]);
});

proef('De vlag gaat op afstand uit: dan komt de website vanzelf, en later de knop weer', {}, async ({ A, wereld }) => {
  const zet = aan => { wereld.vlaggen = wereld.vlaggen.filter(v => v.naam !== 'telefoonApp').concat({ naam: 'telefoonApp', aan, waarde: null }) };
  await wordt(A, TELEFOONS.iPhone); await A.laad(); gelijk('eerst de knop', await A.ev(BEELD), [true, false]);
  zet(false); const n = A.geladen; await A.laad(); if (A.geladen < n + 2) await A.opnieuw(n + 1); gelijk('de website', await A.ev(BEELD), [false, true]);
  await A.laad(); gelijk('en dat blijft zo', await A.ev(BEELD), [false, true]);
  zet(true); await A.laad(); await A.ev(`await tot(()=>JSON.parse(localStorage.getItem('kb-vlaggen')).rijen.some(r=>r.naam==='telefoonApp'&&r.aan))`); await A.laad(); gelijk('weer de knop', await A.ev(BEELD), [true, false]);
});

const map = mkdtempSync((process.env.S || tmpdir()) + '/website-telefoon-'); let mis = 0, host, chrome;
if (foto) mkdirSync(foto, { recursive: true });
try {
  let gezet = false; const link = { name: 'nep-winkel', enforce: 'pre', transform(code, id) { if (id.endsWith('/src/app.config.js')) return { code: code.replace(/APP_STORE = '[^']*'/, () => { gezet = true; return `APP_STORE = '${WINKEL}'` }), map: null } } };
  await build({ root: new URL('../..', import.meta.url).pathname, logLevel: 'error', build: { outDir: map, emptyOutDir: true }, plugins: [link] }); if (!gezet) throw new Error('APP_STORE niet gevonden in src/app.config.js');
  host = await startHost(map); chrome = await startChrome(host.url);
  const doe = async ({ naam, opties, fn }) => {
    let o;
    try {
      o = await chrome.opstelling({ een: true, gebouwd: true, uitgelogd: !opties.account, pad: 'privacy', ...opties }); await fn(o);   // eerst een losse pagina: die laat niets achter op het toestel
      if (o.A.fouten.length) throw new Error('fouten in de console: ' + o.A.fouten[0]);
      console.log('goed    ' + naam);
    } catch (e) { mis++; console.log(`MIS     ${naam}: ${e.message}`) } finally { await o?.weg() }
  };
  await Promise.all(Array.from({ length: 4 }, async () => { while (proeven.length) await doe(proeven.shift()) }));   // een paar tegelijk
} catch (e) { mis++; console.log('MIS     ' + e.message) }
finally { await chrome?.sluit(); host?.stop(); rmSync(map, { recursive: true, force: true }) }
console.log(mis ? `\n${mis} mis` : '\nalles goed'); process.exit(mis ? 1 : 0);
