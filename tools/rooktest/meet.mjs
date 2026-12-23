// Opstart meten in een verse test-Chrome (zelfde opzet als probeer.mjs), met de echte backup.
// node tools/rooktest/meet.mjs <url> <backup> [--keer=3]
// Meet het best op de gebouwde app: `npm run build && npm run preview` (poort 4173), dan url http://localhost:4173/.
// Per start: tijd tot eerste scherm (FCP en 'tabbalk + inhoud zichtbaar'), JavaScript-tijd (CDP ScriptDuration),
// en wat er geladen is (aantal bestanden, KB over het netwerk of uit de service worker). Eerst een koude start
// (nieuw profiel), daarna --keer warme starts (na import, met service worker en IndexedDB gevuld).
import { spawn } from 'node:child_process';
import { sluitMee } from './sluit-mee.mjs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
const args = process.argv.slice(2), [url, rel] = args.filter(a => !a.startsWith('--')),
  keer = +((args.find(a => a.startsWith('--keer=')) || '--keer=3').slice(7)), port = 20000 + process.pid % 20000;
const dir = (process.env.S || tmpdir()) + '/chrome-meet-' + port + '-' + Date.now();
const ch = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless=new', '--disable-gpu', '--no-first-run', '--user-data-dir=' + dir, '--remote-debugging-port=' + port, '--window-size=390,844', 'about:blank'], { stdio: 'ignore' }); sluitMee(ch);
const sleep = ms => new Promise(r => setTimeout(r, ms));
setTimeout(() => { console.log('\nTOTALE TIMEOUT (5 min), gestopt'); ch.kill(); process.exit(1) }, 300000).unref();
let tabs; for (let i = 0; i < 40; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break } catch { await sleep(250) } }
const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const wait = {}, errs = [];
ws.onmessage = e => {
  const m = JSON.parse(e.data); if (m.id && wait[m.id]) { wait[m.id](m.result || m.error); delete wait[m.id] }
  if (m.method === 'Runtime.exceptionThrown') errs.push('FOUT: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).split('\n')[0]);
};
const send = (method, params = {}) => new Promise(r => { const i = ++id; wait[i] = r; ws.send(JSON.stringify({ id: i, method, params })) });
const ev = async expr => (await send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: expr })).result?.value;
await send('Runtime.enable'); await send('Page.enable'); await send('DOM.enable'); await send('Performance.enable');
const ver = await send('Browser.getVersion');
await send('Emulation.setUserAgentOverride', { userAgent: ver.userAgent, acceptLanguage: 'nl-NL,nl' });

// Zet vóór elke start een waarnemer klaar: tijdstip waarop de tabbalk en de eerste inhoud zichtbaar zijn.
await send('Page.addScriptToEvaluateOnNewDocument', { source: `(()=>{window.__lang=[];try{new PerformanceObserver(l=>l.getEntries().forEach(e=>window.__lang.push([Math.round(e.startTime),Math.round(e.duration)]))).observe({type:'longtask',buffered:true})}catch(e){}const o=new MutationObserver(()=>{const v=document.querySelector('.view:not([hidden]) > *, main > section:not([hidden]) > *');if(document.querySelector('nav, .tabbar')&&v&&v.offsetHeight){window.__eerste=performance.now();o.disconnect()}});document.addEventListener('DOMContentLoaded',()=>o.observe(document.body,{childList:true,subtree:true}))})()` });

const metric = async n => ((await send('Performance.getMetrics')).metrics.find(m => m.name === n) || {}).value || 0;
// CPU vertragen (standaard 4×): een Mac is veel sneller dan een iPhone. --cpu=1 voor de echte snelheid.
const cpu = +((args.find(a => a.startsWith('--cpu=')) || '--cpu=4').slice(6));
await send('Emulation.setCPUThrottlingRate', { rate: cpu });
// De tellers van Performance.getMetrics beginnen bij elke navigatie opnieuw: na de start lezen is genoeg.
async function start(label, nav) {
  await nav(); await sleep(+process.env.WACHT || 6000);
  const s1 = await metric('ScriptDuration'), t1 = await metric('TaskDuration'), s0 = 0, t0 = 0;
  const r = await ev(`(()=>{const nav=performance.getEntriesByType('navigation')[0]||{},fcp=(performance.getEntriesByName('first-contentful-paint')[0]||{}).startTime,res=performance.getEntriesByType('resource');
    const kb=x=>Math.round(x/102.4)/10, groot=res.filter(x=>(x.encodedBodySize||0)>20000).map(x=>x.name.replace(location.origin,'')+' '+kb(x.encodedBodySize)+' KB'+(x.transferSize===0?' (cache/sw)':'')+' @'+Math.round(x.startTime)+'-'+Math.round(x.responseEnd)+' ms');
    const tm=res.filter(x=>/themoviedb\\.org/.test(x.name));
    return {tmdbAanvragen:tm.length+' (waarvan '+tm.filter(x=>x.startTime<2000).length+' in de eerste 2 s)',langeTaken:window.__lang.map(x=>x[1]+' ms @'+x[0]).join(', '),fcp:Math.round(fcp||0),eersteScherm:Math.round(window.__eerste||0),domKlaar:Math.round(nav.domContentLoadedEventEnd||0),load:Math.round(nav.loadEventEnd||0),
      bestanden:res.length,netwerkKB:kb(res.reduce((n,x)=>n+(x.transferSize||0),0)),inhoudKB:kb(res.reduce((n,x)=>n+(x.encodedBodySize||0),0)),groot,
      eigen:res.filter(x=>x.name.startsWith(location.origin)).map(x=>x.name.replace(location.origin,'')).slice(0,40)}})()`);
  return { label, jsMs: Math.round((s1 - s0) * 1000), taakMs: Math.round((t1 - t0) * 1000), ...r };
}
const uit = [];
uit.push(await start('koud (nieuw profiel, leeg)', () => send('Page.navigate', { url })));
const doc = await send('DOM.getDocument', {}); const q = await send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '#file' });
if (q.nodeId) { await send('DOM.setFileInputFiles', { nodeId: q.nodeId, files: [resolve(rel)] }); await sleep(3000) } else errs.push('geen #file: backup niet geïmporteerd');
for (let i = 1; i <= keer; i++) uit.push(await start('warm ' + i + ' (met backup)', () => send('Page.reload', {})));
console.log(JSON.stringify({ cpu, uit, fouten: errs }, null, 1));
ws.close(); ch.kill(); process.exit(0);
