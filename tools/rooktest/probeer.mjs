// Losse stappen proberen in een verse test-Chrome met de echte backup (zoals rook.mjs, maar met je eigen stappen).
// node tools/rooktest/probeer.mjs <url> <backup> <stappen.mjs> [--taal=en] [--geen-import] [--foto=<map>] [--breed=375] [--letters=130] [--inlogscherm]
// stappen.mjs: `export default [['naam', 'js-code met return …'], …]`; in de code staan w, $, txt, click, btn klaar (zie rook.mjs).
// --foto=<map>: na elke stap een foto van het hele scherm (390 breed, dubbele scherpte, stukken van hooguit 1000 hoog), op dezelfde
// maat als docs/ontwerp/fotos, zodat je ontwerp en app naast elkaar kunt leggen. Een stap met een naam die met '-' begint, krijgt er geen; met '=' alleen wat er in beeld is.
// --breed=<px> en --letters=<procent>: een smaller of breder scherm, of grotere letters. --inlogscherm: accounts aan en niets importeren.
// --echt[=stand]: ingelogd op een nagebootste server (webkit/nepserver.js en nepvrienden.js) met de vlaggen vrienden, reviews, chat en melden aan, alleen
// in deze test-Chrome. stand: geen-profiel, geen-vrienden, geschorst, zonder-chat of ontdek (echte Ontdek, met nagebootste inhoud en plaatjes). Er gaat niets naar een Supabase-project.
// Zet stappenbestanden, foto's en uitvoer in 'Claude outputs/' of backups/ (niet in git): ze bevatten je eigen gegevens.
import { spawn } from 'node:child_process';
import { sluitMee } from './sluit-mee.mjs';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { nepOntdek, nepBeeld } from './webkit/nepontdek.mjs';
const args = process.argv.slice(2), [url, rel, stappenBestand] = args.filter(a => !a.startsWith('--')),
  taal = (args.find(a => a.startsWith('--taal=')) || '--taal=nl').slice(7), fotomap = (args.find(a => a.startsWith('--foto=')) || '').slice(7),
  breed = +(args.find(a => a.startsWith('--breed=')) || '--breed=390').slice(8), letters = +(args.find(a => a.startsWith('--letters=')) || '').slice(10), inlog = args.includes('--inlogscherm'), echtArg = args.find(a => a === '--echt' || a.startsWith('--echt=')), port = 20000 + process.pid % 20000;
const stappen = (await import(pathToFileURL(resolve(stappenBestand)).href)).default;
const dir = (process.env.S || tmpdir()) + '/chrome-probeer-' + port + '-' + Date.now();
const ch = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless=new', '--disable-gpu', '--no-first-run', '--user-data-dir=' + dir, '--remote-debugging-port=' + port, '--window-size=390,844', 'about:blank'], { stdio: 'ignore' }); sluitMee(ch);
const sleep = ms => new Promise(r => setTimeout(r, ms));
setTimeout(() => { console.log('\nTOTALE TIMEOUT (5 min), gestopt'); ch.kill(); process.exit(1) }, 300000).unref();
let tabs; for (let i = 0; i < 40; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break } catch { await sleep(250) } }
const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const wait = {}, errs = [], luister = {};
ws.onmessage = e => {
  const m = JSON.parse(e.data); if (m.id && wait[m.id]) { wait[m.id](m.result || m.error); delete wait[m.id] }
  luister[m.method]?.(m.params);
  if (m.method === 'Runtime.exceptionThrown') errs.push('FOUT: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).split('\n').slice(0, 3).join(' / '));
  if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) errs.push(m.params.type + ': ' + m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 300));
};
const send = (method, params = {}) => new Promise(r => { const i = ++id; wait[i] = r; ws.send(JSON.stringify({ id: i, method, params })) });
const ev = async expr => { const r = await Promise.race([send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: expr }), sleep(60000).then(() => ({ exceptionDetails: { text: 'TIMEOUT na 60 s' } }))]); if (r.exceptionDetails) return 'EVAL-FOUT: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result?.value };
await send('Runtime.enable'); await send('Page.enable'); await send('DOM.enable');
const ver = await send('Browser.getVersion');
await send('Emulation.setUserAgentOverride', { userAgent: ver.userAgent, acceptLanguage: taal === 'en' ? 'en-US,en' : 'nl-NL,nl' });
// zonder account, net als rook.mjs: accounts uit via de vlaggen op afstand, zodat het inlogscherm er niet overheen ligt
if (echtArg) {
  const lees = p => readFileSync(new URL(p, import.meta.url), 'utf8'), stand = echtArg.slice(7), aan = ['accounts', 'vrienden', 'reviews', 'melden', ...(stand === 'zonder-chat' ? [] : ['chat']), ...(['zonder-chat', 'zonder-groepen'].includes(stand) ? [] : ['groepen']), ...(stand === 'ontdek' ? ['ontdekNieuw'] : [])];
  const vlaggen = [...aan.map(naam => ({ naam, aan: true, waarde: null })), { naam: 'tmdbServer', aan: false, waarde: null }, { naam: 'overzetten', aan: false, waarde: null }];
  await send('Network.enable'); // voor het geval de nepserver iets mist: niets naar Supabase. Plaatjes van Ontdek komen hier van de schijf
  luister['Fetch.requestPaused'] = async ({ requestId, request }) => {
    const pad = /\/storage\/v1\/object\/public\/ontdek\/(.+)$/.exec(request.url)?.[1], f = pad && nepBeeld(pad);
    if (!f) return send('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' });
    send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'image/webp' }], body: readFileSync(f).toString('base64') });
  };
  await send('Fetch.enable', { patterns: [{ urlPattern: '*supabase.co*' }] });
  const dag = new Date().toLocaleDateString('sv-SE');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__nep=${JSON.stringify({ stand, vlaggen, ontdek: stand === 'ontdek' ? nepOntdek(dag) : null, demo: JSON.parse(lees('../../docs/ontwerp/demo.json')) })};localStorage.setItem('kb-vlaggen',JSON.stringify({at:Date.now(),rijen:window.__nep.vlaggen}));` });
  for (const p of ['./webkit/nepvrienden.js', './webkit/nepserver.js']) await send('Page.addScriptToEvaluateOnNewDocument', { source: lees(p) });
} else if (!inlog) await send('Page.addScriptToEvaluateOnNewDocument', { source: `try{if(!localStorage.getItem('kb-vlaggen'))localStorage.setItem('kb-vlaggen',JSON.stringify({at:0,rijen:[{naam:'accounts',aan:false}]}))}catch(e){}` });
if (letters) await send('Page.addScriptToEvaluateOnNewDocument', { source: `addEventListener('DOMContentLoaded',()=>{document.documentElement.style.fontSize='${letters}%'})` });
const maat = (height, deviceScaleFactor = 2) => send('Emulation.setDeviceMetricsOverride', { width: breed, height, deviceScaleFactor, mobile: true });
if (fotomap) mkdirSync(fotomap, { recursive: true });
if (fotomap || breed !== 390) await maat(844);
await send('Page.navigate', { url }); await sleep(4000);
if (!args.includes('--geen-import') && !inlog) {
  const doc = await send('DOM.getDocument', {}); const q = await send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '#file' });
  await send('DOM.setFileInputFiles', { nodeId: q.nodeId, files: [resolve(rel)] }); await sleep(3000);
  await send('Page.reload', {}); await sleep(+process.env.WACHT || 6000);
}
await ev(`window.__r={w:ms=>new Promise(r=>setTimeout(r,ms)),$:s=>document.querySelector(s),
  txt:el=>el?el.innerText.replace(/[ \\t]+/g,' ').replace(/\\n\\s*\\n+/g,'\\n').trim():'(geen)',
  click:s=>{const e=typeof s==='string'?document.querySelector(s):s;if(!e)return false;e.click();return true},
  btn:(re,root)=>[...(root||document).querySelectorAll('button')].find(b=>re.test(b.textContent))};1`);
const out = {};
/** Foto van het hele scherm: het venster zo hoog maken als de inhoud (open venster of tab), hooguit 5000. */
async function foto(naam) {
  if (naam.startsWith('=')) {   // precies wat er in beeld is, op de plek waar je gescrold bent
    const r = await send('Page.captureScreenshot', { format: 'webp', quality: 74 });
    return writeFileSync(resolve(fotomap, `${naam.slice(1)}.webp`), Buffer.from(r.data, 'base64'));
  }
  const lees = () => ev(`(()=>{if(!document.querySelector('#swipe').hidden)return 844;const open=!document.querySelector('#sheet').hidden,e=open?document.querySelector('#panel'):document.querySelector('#scroller'),t=document.querySelector('#tabs');return Math.ceil(e.scrollHeight+(open?innerHeight-e.clientHeight:t.offsetHeight))})()`);
  let h = 844; for (let i = 0; i < 2; i++) { h = Math.min(5000, Math.max(844, +(await lees()) || 844)); await maat(h); await sleep(700) }
  const n = Math.ceil(h / 1000), per = Math.ceil(h / n);
  for (let i = 0; i < n; i++) {
    const r = await send('Page.captureScreenshot', { format: 'webp', quality: 74, clip: { x: 0, y: i * per, width: breed, height: Math.min(per, h - i * per), scale: 1 } });
    writeFileSync(resolve(fotomap, `${naam}${n > 1 ? '-' + (i + 1) : ''}.webp`), Buffer.from(r.data, 'base64'));
  }
  await maat(844); await sleep(200);
}
for (const [naam, code] of stappen) { out[naam] = await ev(`(async()=>{const {w,$,txt,click,btn}=__r;${code}})()`); if (fotomap && !naam.startsWith('-')) await foto(naam) }
out.fouten = errs;
console.log(JSON.stringify(out, null, 1));
ws.close(); ch.kill(); process.exit(0);
