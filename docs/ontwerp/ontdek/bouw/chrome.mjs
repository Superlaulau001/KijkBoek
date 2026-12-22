// Kleine hulp: headless Chrome starten, pagina openen, foto's maken (ook doorzichtig en per element).
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const sleep = ms => new Promise(r => setTimeout(r, ms));
export async function chrome({ breed = 390, hoog = 844, schaal = 2, mobiel = true, max = 80000 } = {}) {
  const S = mkdtempSync(join(tmpdir(), 'ontdek-')), port = +process.env.POORT || 9100 + Math.floor(Math.random() * 800);
  const ch = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--allow-file-access-from-files', '--user-data-dir=' + S + '/chrome-foto-' + port, '--remote-debugging-port=' + port, `--window-size=${breed},${hoog}`, 'about:blank'], { stdio: 'ignore' });
  setTimeout(() => { console.log('TIJD OP'); ch.kill(); process.exit(1) }, max).unref();
  let tabs; for (let i = 0; i < 80; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break } catch { await sleep(150) } }
  const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0; const wait = {}, fouten = [], luister = {};
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && wait[m.id]) { wait[m.id](m.result || { fout: m.error }); delete wait[m.id] }
    if (m.method === 'Runtime.exceptionThrown') fouten.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Network.loadingFailed') fouten.push('netwerk: ' + m.params.errorText + ' ' + m.params.requestId); if (luister[m.method]) luister[m.method](m.params) };
  const send = (method, params = {}) => new Promise(r => { const i = ++id; wait[i] = r; ws.send(JSON.stringify({ id: i, method, params })) });
  const ev = async e => { const r = await send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: e }); return r.exceptionDetails ? 'FOUT ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text) : r.result?.value };
  await send('Page.enable'); await send('Runtime.enable');
  const maat = (b, h, s = schaal) => send('Emulation.setDeviceMetricsOverride', { width: b, height: h, deviceScaleFactor: s, mobile: mobiel });
  await maat(breed, hoog);
  return { send, ev, sleep, fouten, luister, maat,
    async ga(url, wacht = 300) { const klaar = new Promise(r => luister['Page.loadEventFired'] = r); await send('Page.navigate', { url }); await Promise.race([klaar, sleep(15000)]); await ev('document.fonts.ready.then(()=>1)'); await sleep(wacht) },
    async foto(pad, { clip, doorzichtig, format = 'png', quality } = {}) {
      if (doorzichtig) await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
      const p = await send('Page.captureScreenshot', { format, quality, clip: clip && { scale: 1, ...clip }, captureBeyondViewport: !!clip });
      if (doorzichtig) await send('Emulation.setDefaultBackgroundColorOverride', {});
      if (!p.data) throw new Error('geen foto: ' + JSON.stringify(p.fout)); writeFileSync(pad, Buffer.from(p.data, 'base64')) },
    sluit() { ws.close(); ch.kill() } };
}
