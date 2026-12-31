// De bioscoopzaal van Fillem's Cinema (src/features/bioscoopavond/zaal/) in een echte Chrome mét grafische chip: naar binnen, gaan zitten, de film die
// vanzelf begint, later binnenkomen, het einde, en wat er gebeurt als iets niet lukt. Elke proef zet de klok van de pagina op een eigen moment van de
// avond, dus niemand hoeft een kwartier te wachten. Of het mooi en vloeiend is, zie je zelf: in de browser, met het proefbalkje rechtsboven.
// node tools/rooktest/zaal.mjs <url van een dev-server> [--alleen=<deel van de naam>] [--samen=<hoeveel proeven tegelijk>]
// De testfilm komt van internet (testfilm.js). Duurt ongeveer een halve minuut. Exit 1 als een proef mislukt.
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { FILM, OPEN } from '../../src/features/bioscoopavond/klok.js';
import { TESTFILM } from '../../src/features/bioscoopavond/testfilm.js';
import { sluitMee } from './sluit-mee.mjs';

const args = process.argv.slice(2), url = args.find(a => !a.startsWith('--')), optie = (n, anders) => (args.find(a => a.startsWith(`--${n}=`)) || '').split('=')[1] || anders;
if (!url) { console.log('Gebruik: node tools/rooktest/zaal.mjs http://localhost:5173/'); process.exit(1) }
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---- Chrome: één programma, en voor elke proef een eigen venster. Die liggen op elkaar; zonder 'disable-back…' tekent Chrome alleen het bovenste ----
const poort = 20000 + process.pid % 20000, dir = `${process.env.S || tmpdir()}/chrome-zaal-${poort}-${Date.now()}`;
const ch = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--enable-gpu', '--use-angle=metal', '--mute-audio', '--no-first-run', '--disable-backgrounding-occluded-windows',
  '--user-data-dir=' + dir, '--remote-debugging-port=' + poort, 'about:blank'], { stdio: 'ignore' }); sluitMee(ch);
let info; for (let i = 0; i < 240 && !info; i++) { try { info = await (await fetch(`http://127.0.0.1:${poort}/json/version`)).json() } catch { await sleep(250) } }
if (!info) throw new Error('Chrome kwam niet op gang');
const ws = new WebSocket(info.webSocketDebuggerUrl), wacht = new Map(), paginas = new Map(); let nr = 0; await new Promise(r => { ws.onopen = r });
const send = (method, params = {}, sessionId) => new Promise((ja, nee) => { const id = ++nr; wacht.set(id, { ja, nee, method }); ws.send(JSON.stringify({ id, method, params, sessionId })) });
ws.onmessage = e => {
  const m = JSON.parse(e.data), w = wacht.get(m.id), t = paginas.get(m.sessionId);
  if (w) { wacht.delete(m.id); return m.error ? w.nee(new Error(`${w.method}: ${m.error.message}`)) : w.ja(m.result) }
  if (t && m.method === 'Runtime.exceptionThrown') t.fouten.push((m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).split('\n')[0]);
  if (t && m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) t.fouten.push(m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 300));
};
async function sluit() { const dood = new Promise(r => ch.on('exit', r)); ws.close(); ch.kill(); await Promise.race([dood, sleep(3000)]); try { rmSync(dir, { recursive: true, force: true }) } catch (e) {} }
setTimeout(() => { console.log('\nTOTALE TIMEOUT (120 s), gestopt.'); sluit().then(() => process.exit(1)) }, 120e3).unref();

/** De pagina, op het moment dat het nog tot seconden duurt tot de film begint (negatief = hij is al bezig). t.ev(code) draait code in de pagina. */
async function openPagina(tot, { maat = [1280, 800], telefoon = false, vooraf = '' }) {
  const { browserContextId } = await send('Target.createBrowserContext'), { targetId } = await send('Target.createTarget', { url: 'about:blank', newWindow: true, browserContextId });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true }), t = { fouten: [], browserContextId, doe: (m, p) => send(m, p, sessionId) }; paginas.set(sessionId, t);
  // zonder userGesture: anders denkt Chrome dat er steeds geklikt wordt, en mag er altijd geluid
  t.ev = async code => {
    const r = await t.doe('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `(async()=>{const $=s=>document.querySelector(s),film=$('#b-film'),klok=(Date.now()%18e5)/1000;${code}})()` });
    if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text).split('\n')[0]); return r.result.value;
  };
  t.maat = ([width, height]) => t.doe('Emulation.setDeviceMetricsOverride', { width, height, screenWidth: width, screenHeight: height, deviceScaleFactor: 1, mobile: telefoon });
  await Promise.all(['Runtime.enable', 'Page.enable', 'Network.enable'].map(m => t.doe(m))); await t.maat(maat);
  await t.doe('Page.addScriptToEvaluateOnNewDocument', { source: `{const echt=Date.now.bind(Date),half=18e5,verschil=Math.ceil(echt()/half)*half-(${tot * 1000})-echt();Date.now=()=>echt()+verschil;Object.defineProperty(navigator,'languages',{get:()=>['nl']});${vooraf}}` });
  await t.doe('Page.navigate', { url: new URL('/bioscoopavond', url).href }); return t;
}

// ---- hulpjes ----
const gelijk = (wat, echt, moet) => { if (JSON.stringify(echt) !== JSON.stringify(moet)) throw new Error(`${wat}: ${JSON.stringify(echt)}, verwacht ${JSON.stringify(moet)}`) };
const ongeveer = (wat, echt, moet, speling) => { if (!(Math.abs(echt - moet) <= speling)) throw new Error(`${wat}: ${echt}, verwacht ongeveer ${moet.toFixed(1)}`) };
/** Wacht tot de code iets geeft dat waar is. */
async function totDat(t, wat, code, sec = 6) { for (let i = 0; i < sec * 20; i++) { try { const v = await t.ev('return ' + code); if (v) return v } catch (e) { /* de pagina laadt nog */ } await sleep(50) } throw new Error('kwam niet: ' + wat) }
/** Klikken zoals een mens, met de muis: alleen dan mag er geluid. */
async function klik(t, sel) {
  const [x, y] = await t.ev(`const r=$(${JSON.stringify(sel)}).getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]`);
  for (const [type, clickCount] of [['mouseMoved', 0], ['mousePressed', 1], ['mouseReleased', 1]]) await t.doe('Input.dispatchMouseEvent', { type, x, y, clickCount, button: clickCount ? 'left' : 'none' });
}
async function spatie(t) { for (const type of ['keyDown', 'keyUp']) await t.doe('Input.dispatchKeyEvent', { type, key: ' ', code: 'Space', windowsVirtualKeyCode: 32, text: ' ' }) }
/** De gemiddelde kleur van een stukje van het scherm: [rood, groen, blauw]. */
async function kleur(t, [x, y, width, height]) {
  const { data } = await t.doe('Page.captureScreenshot', { format: 'png', clip: { x, y, width, height, scale: 1 } });
  return t.ev(`const i=new Image();i.src='data:image/png;base64,${data}';await i.decode();const c=document.createElement('canvas').getContext('2d');c.drawImage(i,0,0);const d=c.getImageData(0,0,${width},${height}).data,s=[0,0,0];for(let k=0;k<d.length;k+=4)for(let j=0;j<3;j++)s[j]+=d[k+j];return s.map(v=>Math.round(v/(d.length/4)))`);
}
const deur = t => totDat(t, 'de zaal bij de deur', `$('#b-lader')?.dataset.nu===''`), lees = `$('#b-lees').textContent`;
async function neemPlaats(t) { await deur(t); await klik(t, '#b-neem'); await totDat(t, 'je zit', `$('#b-balie').classList.contains('weg')&&!$('#b-balk').hidden`) }
const speelt = `film.currentTime>0&&!film.paused`, stand = t => t.ev('return {film:film.currentTime,klok,pauze:film.paused,dempt:film.muted}');

const proeven = [], proef = (naam, tot, fn, opties = {}) => proeven.push({ naam, tot, fn, opties });

proef('Een avond: gaan zitten, aftellen, en de film begint vanzelf met geluid', 11, async t => {
  await deur(t); const [r, g, b] = await kleur(t, [650, 330, 200, 120]); if (r < 100 || r < 3 * Math.max(g, b)) throw new Error(`het gordijn is niet rood: ${[r, g, b]}`);
  gelijk('bij de deur', await t.ev(`return [$('h1').textContent,$('#b-stand').textContent,$('#b-menu').inert,film.ariaHidden]`), [TESTFILM.titel, 'De zaal is open. Nog 1 minuut.', false, 'true']);
  await neemPlaats(t); gelijk('je zit', await t.ev(`return [${lees},$('#b-menu').inert,document.activeElement.id]`), ['Je zit. De film begint over 1 minuut.', true, 'b-speler']);
  await totDat(t, 'het licht gaat uit', `${lees}==='Het licht gaat uit en het gordijn gaat open.'`, 14); gelijk('eerst het gordijn, dan de film', await t.ev('return film.paused'), true);
  await totDat(t, 'de film begint', speelt, 12); const s = await stand(t); ongeveer('de film loopt gelijk met de klok', s.film, s.klok - FILM, 1.5); gelijk('met geluid', s.dempt, false);
  await sleep(2500); const donker = await kleur(t, [20, 300, 60, 200]); if (Math.max(...donker) > 40) throw new Error(`de zaal is niet donker: ${donker}`);
  const ZIT = `$('#b-balie').classList.contains('weg')&&!!film.getAttribute('src')`;   // sta je op, dan stopt de film ook: dat is geen pauze
  await spatie(t); await totDat(t, 'spatie is pauze', `film.paused&&${ZIT}`); await spatie(t); await totDat(t, 'en weer verder', `${speelt}&&${ZIT}`);
  await klik(t, '#b-sta'); await totDat(t, 'je staat weer bij de deur', `!$('#b-balie').classList.contains('weg')&&!film.getAttribute('src')&&film.paused`); gelijk('je kunt weer naar binnen', await t.ev(`return [$('#b-neem').hidden,$('#b-menu').inert]`), [false, false]);
});

proef('Een kwartier voor de film gaat de zaal open', OPEN + 4, async t => {
  await deur(t); gelijk('nog dicht', await t.ev(`return [$('#b-neem').hidden,/^De zaal gaat open om \\d+\\.\\d\\d\\.$/.test($('#b-stand').textContent)]`), [true, true]);
  await totDat(t, 'Neem plaats', `!$('#b-neem').hidden`, 6); gelijk('open', await t.ev(`return $('#b-stand').textContent`), 'De zaal is open. Nog 15 minuten.');
});

proef('Later binnen: je valt in waar de film dan is', -200, async t => {
  await deur(t); gelijk('bij de deur', await t.ev(`return $('#b-stand').textContent`), 'De film is 3 minuten bezig. Je kunt nog naar binnen.');
  await neemPlaats(t); await totDat(t, 'de film loopt', `film.currentTime>100&&!film.paused&&film.readyState>2`, 12); const s = await stand(t); ongeveer('waar de film is', s.film, s.klok - FILM, 4);
});

proef('Na de film gaat het gordijn dicht, en zie je van wie hij was', -(FILM + TESTFILM.duur - 12), async t => {
  await neemPlaats(t); await totDat(t, 'de film is klaar', `!$('#b-bron').hidden`, 25); await sleep(500);
  gelijk('na de film', await t.ev(`return [${lees},[...document.querySelectorAll('[data-balk]')].map(e=>e.hidden),$('#b-bron').textContent.includes(${JSON.stringify(TESTFILM.licentie)})]`), [`De film is afgelopen. Dit was ${TESTFILM.titel} van ${TESTFILM.maker}.`, [true, true], true]);
  await sleep(9000); const [r, g] = await kleur(t, [800, 420, 80, 40]); if (r < 100 || r < 3 * g) throw new Error(`het gordijn is niet dicht, of het licht niet aan: ${[r, g]}`);
});

proef('Wacht je in een ander tabblad, dan staat de film toch klaar', 64, async t => {
  await neemPlaats(t); await send('Target.createTarget', { url: 'about:blank', browserContextId: t.browserContextId }); await totDat(t, 'het tabblad is weg', `document.visibilityState==='hidden'`);
  gelijk('nog niets opgehaald', await t.ev(`return film.readyState`), 0); await totDat(t, 'de film staat klaar', 'film.readyState>2&&film.paused', 15);
});

proef('De plaatjes van je stoel komen niet: opnieuw proberen brengt je er alsnog', 300, async t => {
  await deur(t); await klik(t, '#b-neem'); await totDat(t, 'de melding', `$('#b-lader').dataset.nu==='fout'`, 8); gelijk('wat er staat', await t.ev(`return [$('#b-lader p').textContent,$('#b-balie').classList.contains('weg')]`), ['De zaal laadt niet. Kijk of je internet het doet.', false]);
  await t.ev('window.__mag=true'); await klik(t, '#b-lader button'); await totDat(t, 'je zit alsnog', `$('#b-balie').classList.contains('weg')`, 8);
}, { mag: /De zaal laadt niet/, vooraf: `const f=window.fetch;window.fetch=(a,...r)=>!window.__mag&&/loges-zit/.test(a?.url??a)?Promise.resolve(new Response('',{status:503})):f(a,...r);` });

proef('Tablet: rechtop staan de namen boven de hoofden, op zijn kant op de stoelen', 300, async t => {
  const namen = `document.querySelectorAll('.bnamen .aan').length`; await neemPlaats(t); await totDat(t, 'zes namen boven de hoofden', namen + '===6', 8);
  await t.maat([1180, 820]); await totDat(t, 'op de stoelen', namen + '===0', 8); await t.maat([820, 1180]); await totDat(t, 'en weer terug', namen + '===6', 8);
}, { maat: [820, 1180] });

const gewoon = async t => { await totDat(t, 'de gewone speler', `$('#b-midden button')?.textContent==='Neem plaats'`); gelijk('geen zaal', await t.ev(`return [!!$('.bzaal'),!!$('canvas')]`), [false, false]); await klik(t, '#b-midden button'); await totDat(t, 'de film loopt', speelt, 12) };
proef('Zonder grafische chip komt de gewone speler', 300, gewoon, { mag: /De zaal kan hier niet/, vooraf: `const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(s,...a){return s==='webgl2'?null:g.call(this,s,...a)};` });
proef('Op een telefoon blijft de gewone speler', 300, gewoon, { maat: [390, 844], telefoon: true });

// ---- draaien: een paar tegelijk, de langste eerst ----
const alleen = optie('alleen', '').toLowerCase(), LANG = /avond|gordijn dicht/, rij = proeven.filter(p => p.naam.toLowerCase().includes(alleen)).sort((a, b) => LANG.test(b.naam) - LANG.test(a.naam)), t0 = Date.now(); let mis = 0;
async function doe(p) {
  let t = null; const begin = Date.now();
  try {
    t = await openPagina(p.tot, p.opties); await p.fn(t);
    const f = t.fouten.filter(x => !p.opties.mag?.test(x)); if (f.length) throw new Error('fouten in de console: ' + f.slice(0, 3).join(' | '));
    console.log(`goed    ${p.naam} (${((Date.now() - begin) / 1000).toFixed(1)} s)`);
  } catch (e) { mis++; console.log(`MIS     ${p.naam}\n        ${e.message}` + (t?.fouten.length ? `\n        console: ${t.fouten.slice(0, 3).join(' | ')}` : '')) }
  if (t) await send('Target.disposeBrowserContext', { browserContextId: t.browserContextId }).catch(() => {});
}
await Promise.all(Array.from({ length: +optie('samen', 3) }, async () => { while (rij.length) await doe(rij.shift()) }));
console.log(`\n${mis ? mis + ' proef/proeven mis.' : 'alles goed'} (${Math.round((Date.now() - t0) / 1000)} s)`);
await sluit(); process.exit(mis ? 1 : 0);
