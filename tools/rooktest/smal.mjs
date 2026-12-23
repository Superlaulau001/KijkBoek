// Een kleine telefoon, lange woorden, grote letters en een echte vinger, in een echte Chrome: past alles, en opent je vinger wat hij aanraakt?
// Hoe het eruitziet staat op de foto's van breed.mjs; hier gaat het om wat er misgaat zonder dat je het op een gewone foto ziet.
// node tools/rooktest/smal.mjs <url van een dev-server> [--alleen=<deel van de naam>] [--samen=<hoeveel proeven tegelijk>]
// Nagebootste Supabase en TMDB met verzonnen films: er gaat niets naar buiten. Duurt ongeveer een halve minuut. Exit 1 als een proef mislukt.
import { startChrome, sleep, NAAR_INLOGGEN } from './tabbladen-chrome.mjs';
import { SCHERMEN, klaarzetten, naarScherm } from './breed-schermen.mjs';
import { gelijk } from './plek.mjs';

const args = process.argv.slice(2), [url] = args.filter(a => !a.startsWith('--')), optie = (n, anders) => (args.find(a => a.startsWith(`--${n}=`)) || '').split('=')[1] || anders;
if (!url) { console.log('Gebruik: node tools/rooktest/smal.mjs http://localhost:5173/'); process.exit(1) }
const { opstelling, sluit } = await startChrome(url);
setTimeout(() => { console.log('\nTOTALE TIMEOUT (150 s), gestopt.'); sluit().then(() => process.exit(1)) }, 150e3).unref();

/** Een iPhone 17, een iPhone SE, en de kleinste die er is (ook een gewone iPhone met 'Grotere weergave'). */
const TELEFOONS = [[390, 844], [375, 667], [320, 568]];
/** Zo groot is het scherm, en zo groot zijn de letters (in procenten). */
async function maat(t, [width, height], letters = 100) {
  await t.doe('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true, screenWidth: width, screenHeight: height });
  await t.doe('Emulation.setTouchEmulationEnabled', { enabled: true }); await t.ev(`document.documentElement.style.fontSize='${letters}%';await w(150)`);
}
const naar = (t, naam) => naarScherm({ A: t }, SCHERMEN.find(s => s[0] === naam));
/** Wacht tot er niets meer beweegt: een venster schuift van opzij binnen, en zolang klopt geen enkele plek. */
const STIL = `await tot(()=>!document.getAnimations().some(a=>a.playState==='running'&&a.effect?.getComputedTiming().endTime!==Infinity));`;

const proeven = [], proef = (naam, fn, opties = {}) => proeven.push({ naam, fn, opties });

// ---- lange woorden ----
/** Zet deze tekst overal waar sel op past, en kijk hoeveel punten hij buiten zijn vak of buiten het scherm valt (een vak dat afknipt telt mee). */
const buiten = (t, sel, tekst) => t.ev(`const l=await tot(()=>{const l=[...document.querySelectorAll(${JSON.stringify(sel)})].filter(e=>e.checkVisibility());return l.length&&l});l.forEach(e=>{e.textContent=${JSON.stringify(tekst)}});await w(60);${STIL}
  const grens=e=>{let g=innerWidth;for(;e;e=e.parentElement)if(getComputedStyle(e).overflowX!=='visible')g=Math.min(g,e.getBoundingClientRect().right);return g};
  const rechts=e=>{const r=document.createRange();r.selectNodeContents(e);return Math.max(...[...r.getClientRects()].map(q=>q.right))};return Math.max(0,...l.map(e=>Math.round(rechts(e)-grens(e))))`);
const WOORD = 'Onderwaterfotografenvereniging', LINK = 'https://www.voorbeeld.example/2026/11/recensie-van-een-heel-lange-titel-zonder-spaties';

proef('Een lang woord in een titel, een naam of een review breekt af', async ({ A }) => {
  for (const m of TELEFOONS) {
    await maat(A, m);
    const past = async (wat, sel, tekst) => gelijk(`${wat} op ${m[0]} breed, punten buiten zijn vak`, await buiten(A, sel, tekst), 0);
    await naar(A, 'zoeken-genre'); await past('titel in het raster van Zoeken', '#v-browse .gcard b', WOORD); await naar(A, '-filters-weg');
    await naar(A, 'zoeken-typen'); await past('titel in de zoekresultaten', '#v-browse .zrij .t b', WOORD); await naar(A, '-zoekveld-leeg');
    await naar(A, 'profiel-dagboek'); await past('titel in het Dagboek', '#v-profiel .dt b', WOORD);
    await naar(A, 'profiel-kijk'); await past('titel op de Kijklijst', '#v-profiel .row .t b', WOORD);
    await naar(A, 'film'); await past('naam van een maker naast het affiche', '#ftekst .flink', WOORD); await past('de regels naast het affiche', '#ftekst p', 'Originele titel: ' + WOORD);
    await A.ev(`click('#panel [data-act="reviews"]')`); await past('link in een review', '#panel .rev .rt', LINK);
  }
});

proef('Een lang e-mailadres past in Instellingen en in de inlogpoort, en staat als het kan in één stuk', async ({ A }) => {
  const adres = 'voornaam.achternaam@bedrijfsnaam.nl';
  for (const m of TELEFOONS) {
    await maat(A, m); await naar(A, 'instellingen'); await A.ev(`[...document.querySelectorAll('#panel .kv b')].find(b=>b.textContent.includes('@')).id='proef'`);
    gelijk(`een adres dat nergens past, op ${m[0]} breed`, await buiten(A, '#proef', 'een.' + 'heel.'.repeat(12) + 'lang.' + adres), 0);
    gelijk(`${adres} op ${m[0]} breed`, await buiten(A, '#proef', adres), 0);
    if (m[0] > 320) gelijk('regels voor de naam, en voor het adres eronder', await A.ev(`const n=e=>{const r=document.createRange();r.selectNodeContents(e);return r.getClientRects().length},b=$('#proef');return [n(b.previousElementSibling),n(b)]`), [1, 1]);
  }
});

proef('Het codescherm van de inlogpoort past, ook met een lang e-mailadres', async ({ A }) => {
  await A.ev(NAAR_INLOGGEN);
  for (const m of TELEFOONS) {
    await maat(A, m); await A.ev(`Object.assign((await import('/src/features/account/logic.js')).P,{scherm:'code',email:'x@y.nl'});(await import('/src/features/account/screen.js')).tekenPoort()`);
    gelijk(`adres in de uitleg op ${m[0]} breed`, await buiten(A, '#poort .poort-uitleg b', 'wilhelmina.vandenheuvel@studentenmail.example.org'), 0);
  }
}, { account: false, uitgelogd: true });

// ---- draaien: een paar tegelijk ----
const alleen = optie('alleen', '').toLowerCase(), rij = proeven.filter(p => p.naam.toLowerCase().includes(alleen)), t0 = Date.now(); let mis = 0;
async function doe(p) {
  let o = null; const begin = Date.now();
  try {
    o = await opstelling({ een: true, account: true, films: true, ...p.opties }); if (!p.opties.uitgelogd) { await klaarzetten(o, 'telefoon'); await o.A.ev(`await tot(()=>!$('#intro'))`) }
    await p.fn(o); const f = o.A.fouten.filter(x => !/Sync mislukt|offline|Failed to fetch|AuthRetryable/i.test(x)); if (f.length) throw new Error('fouten in de console: ' + f.slice(0, 3).join(' | '));
    console.log(`goed    ${p.naam} (${((Date.now() - begin) / 1000).toFixed(1)} s)`);
  } catch (e) { mis++; console.log(`MIS     ${p.naam}\n        ${e.message}` + (o?.A.fouten.length ? `\n        console: ${o.A.fouten.slice(0, 3).join(' | ')}` : '')) }
  if (o) await o.weg();
}
await Promise.all(Array.from({ length: +optie('samen', 4) }, async () => { while (rij.length) await doe(rij.shift()) }));
console.log(`\n${mis ? mis + ' proef/proeven mis.' : 'alles goed'} (${Math.round((Date.now() - t0) / 1000)} s)`);
await sluit(); process.exit(mis ? 1 : 0);
