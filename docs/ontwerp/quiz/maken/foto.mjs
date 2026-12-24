// Foto's van de schetsen, met dubbele scherpte. Gebruik: node foto.mjs <map met html> <map voor de foto's> [deel van een naam …]
// De maat staat in de bestandsnaam: '…-laptop.html' = 1440×900, '…-tablet.html' = 820×1180, anders een telefoon (390 breed, 844 hoog).
// Is de pagina langer dan het scherm, dan komt de hele pagina op de foto (zet data-vast op <body> om op 844 te blijven).
import { spawn } from 'node:child_process';
import { mkdirSync, readdirSync, writeFileSync, rmSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [van, naar, ...namen] = process.argv.slice(2);
const poort = 21000 + process.pid % 20000, dir = mkdtempSync(join(tmpdir(), 'schetsfoto-')), sleep = ms => new Promise(r => setTimeout(r, ms));
const ch = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', '--no-first-run', '--allow-file-access-from-files', '--user-data-dir=' + dir, '--remote-debugging-port=' + poort, 'about:blank'], { stdio: 'ignore' });
const klaar = () => { ch.kill(); setTimeout(() => { try { rmSync(dir, { recursive: true, force: true }) } catch {} process.exit(process.exitCode || 0) }, 400) };
let doel; for (let i = 0; i < 160 && !doel; i++) { try { doel = (await (await fetch(`http://127.0.0.1:${poort}/json`)).json()).find(t => t.type === 'page') } catch { await sleep(250) } }
if (!doel) { console.error('Chrome kwam niet op gang'); process.exitCode = 1; klaar() }
const ws = new WebSocket(doel.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r });
let nr = 0; const wacht = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data), w = wacht.get(m.id); if (w) { wacht.delete(m.id); m.error ? w[1](new Error(m.error.message)) : w[0](m.result) } };
const doe = (method, params = {}) => new Promise((a, b) => { const id = ++nr; wacht.set(id, [a, b]); ws.send(JSON.stringify({ id, method, params })) });
mkdirSync(naar, { recursive: true }); await doe('Page.enable');
for (const b of readdirSync(van).filter(b => b.endsWith('.html') && (!namen.length || namen.some(n => b.includes(n)))).sort()) {
  const [w, h, mobile] = /-laptop\./.test(b) ? [1440, 900, false] : /-tablet\./.test(b) ? [820, 1180, true] : [390, 844, true];
  await doe('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile });
  await doe('Page.navigate', { url: pathToFileURL(resolve(van, b)).href }); await sleep(350);
  const { result } = await doe('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));return {h:document.body.hasAttribute('data-vast')?${h}:Math.max(${h},document.documentElement.scrollHeight),b:document.documentElement.scrollWidth}})()` });
  const hoog = result.value.h; if (result.value.b > w) console.log(`LET OP: ${b} is ${result.value.b} breed, dat past niet in ${w}`);
  await doe('Emulation.setDeviceMetricsOverride', { width: w, height: hoog, deviceScaleFactor: 2, mobile }); await sleep(120);
  const { data } = await doe('Page.captureScreenshot', { format: 'webp', quality: 90, clip: { x: 0, y: 0, width: w, height: hoog, scale: 1 }, captureBeyondViewport: true });
  writeFileSync(join(naar, b.replace('.html', '.webp')), Buffer.from(data, 'base64')); console.log(`${b} → ${w}×${hoog}`);
}
klaar();
