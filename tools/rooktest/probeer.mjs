// Losse stappen proberen in een verse test-Chrome met de echte backup (zoals rook.mjs, maar met je eigen stappen).
// node tools/rooktest/probeer.mjs <url> <backup> <stappen.mjs> [--taal=en] [--geen-import]
// stappen.mjs: `export default [['naam', 'js-code met return …'], …]`; in de code staan w, $, txt, click, btn klaar (zie rook.mjs).
// Zet stappenbestanden en uitvoer in 'Claude outputs/' of backups/ (niet in git): de uitvoer bevat je eigen gegevens.
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const args = process.argv.slice(2), [url, rel, stappenBestand] = args.filter(a => !a.startsWith('--')),
  taal = (args.find(a => a.startsWith('--taal=')) || '--taal=nl').slice(7), port = 9500 + Math.floor(Math.random() * 400);
const stappen = (await import(pathToFileURL(resolve(stappenBestand)).href)).default;
const dir = (process.env.S || tmpdir()) + '/chrome-probeer-' + port + '-' + Date.now();
const ch = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless=new', '--disable-gpu', '--no-first-run', '--user-data-dir=' + dir, '--remote-debugging-port=' + port, '--window-size=390,844', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
setTimeout(() => { console.log('\nTOTALE TIMEOUT (5 min), gestopt'); ch.kill(); process.exit(1) }, 300000).unref();
let tabs; for (let i = 0; i < 40; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break } catch { await sleep(250) } }
const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const wait = {}, errs = [];
ws.onmessage = e => {
  const m = JSON.parse(e.data); if (m.id && wait[m.id]) { wait[m.id](m.result || m.error); delete wait[m.id] }
  if (m.method === 'Runtime.exceptionThrown') errs.push('FOUT: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).split('\n').slice(0, 3).join(' / '));
  if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) errs.push(m.params.type + ': ' + m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 300));
};
const send = (method, params = {}) => new Promise(r => { const i = ++id; wait[i] = r; ws.send(JSON.stringify({ id: i, method, params })) });
const ev = async expr => { const r = await Promise.race([send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: expr }), sleep(60000).then(() => ({ exceptionDetails: { text: 'TIMEOUT na 60 s' } }))]); if (r.exceptionDetails) return 'EVAL-FOUT: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result?.value };
await send('Runtime.enable'); await send('Page.enable'); await send('DOM.enable');
const ver = await send('Browser.getVersion');
await send('Emulation.setUserAgentOverride', { userAgent: ver.userAgent, acceptLanguage: taal === 'en' ? 'en-US,en' : 'nl-NL,nl' });
await send('Page.navigate', { url }); await sleep(4000);
if (!args.includes('--geen-import')) {
  const doc = await send('DOM.getDocument', {}); const q = await send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '#file' });
  await send('DOM.setFileInputFiles', { nodeId: q.nodeId, files: [resolve(rel)] }); await sleep(3000);
  await send('Page.reload', {}); await sleep(+process.env.WACHT || 6000);
}
await ev(`window.__r={w:ms=>new Promise(r=>setTimeout(r,ms)),$:s=>document.querySelector(s),
  txt:el=>el?el.innerText.replace(/[ \\t]+/g,' ').replace(/\\n\\s*\\n+/g,'\\n').trim():'(geen)',
  click:s=>{const e=typeof s==='string'?document.querySelector(s):s;if(!e)return false;e.click();return true},
  btn:(re,root)=>[...(root||document).querySelectorAll('button')].find(b=>re.test(b.textContent))};1`);
const out = {};
for (const [naam, code] of stappen) out[naam] = await ev(`(async()=>{const {w,$,txt,click,btn}=__r;${code}})()`);
out.fouten = errs;
console.log(JSON.stringify(out, null, 1));
ws.close(); ch.kill(); process.exit(0);
