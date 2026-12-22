// Twee tabbladen naast elkaar, en een 'telefoon' op hetzelfde account: raak je nooit iets kwijt? (docs/plan-website.md, stap 1)
// node tools/rooktest/tabbladen.mjs <url> [--alleen=<deel van de naam>] [--uitleg]
// Verse Chrome met echte tabbladen (die delen hun opslag) en een los profiel als telefoon. Supabase en TMDB zijn nagebootst in dit
// script (test/hulp/nepserver.js): er gaat niets naar buiten en er is geen backup nodig. Exit 1 als een proef mislukt.
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { nepServer } from '../../test/hulp/nepserver.js';

const args = process.argv.slice(2), [url] = args.filter(a => !a.startsWith('--')), alleen = (args.find(a => a.startsWith('--alleen=')) || '').slice(9).toLowerCase(), uitleg = args.includes('--uitleg');
const poort = 9500 + Math.floor(Math.random() * 400), dir = (process.env.S || tmpdir()) + '/chrome-tabbladen-' + poort + '-' + Date.now();
const ch = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless=new', '--disable-gpu', '--no-first-run', '--user-data-dir=' + dir, '--remote-debugging-port=' + poort, '--window-size=390,844', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
setTimeout(() => { console.log('\nTOTALE TIMEOUT (6 min), gestopt'); ch.kill(); process.exit(1) }, 360000).unref();
let info; for (let i = 0; i < 60; i++) { try { info = await (await fetch(`http://127.0.0.1:${poort}/json/version`)).json(); break } catch { await sleep(250) } }
const ws = new WebSocket(info.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r });

// ---- Chrome besturen: één verbinding, per tabblad een sessie ----
let nr = 0; const wacht = new Map(), sessies = new Map();
const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const id = ++nr; wacht.set(id, { res, rej, method }); ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) })) });
ws.onmessage = e => {
  const m = JSON.parse(e.data), w = m.id && wacht.get(m.id);
  if (w) { wacht.delete(m.id); return m.error ? w.rej(new Error(w.method + ': ' + m.error.message)) : w.res(m.result) }
  const t = sessies.get(m.sessionId); if (!t) return;
  if (m.method === 'Runtime.exceptionThrown') t.fouten.push('FOUT: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).split('\n').slice(0, 3).join(' / '));
  if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) t.fouten.push(m.params.type + ': ' + m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 300));
  if (m.method === 'Fetch.requestPaused') beantwoord(t, m.params).catch(() => {});
};

// ---- nagebootste Supabase en TMDB ----
const ACCOUNT = { id: '00000000-0000-4000-8000-000000000001', email: 'test@example.com' };
let server = null, geenNet = new Set();   // geenNet: tabbladen zonder internet
const gebruiker = { ...ACCOUNT, aud: 'authenticated', role: 'authenticated' };
const sessie = () => ({ access_token: 'nep.nep.nep', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3e8, refresh_token: 'nep', user: gebruiker });
async function antwoordVan(req) {
  const u = new URL(req.url), pad = u.pathname, body = req.postData ? JSON.parse(req.postData) : {};
  if (!u.hostname.endsWith('supabase.co')) return [404, {}];
  if (pad === '/functions/v1/tmdb') return [200, { antwoorden: (body.verzoeken || []).map(v => ({ status: 200, at: Date.now(), data: /^\/movie\/\d+$/.test(v.pad) ? { id: +v.pad.split('/')[2], title: 'Film ' + v.pad.split('/')[2], release_date: '2020-01-01', genres: [] } : { results: [], cast: [], crew: [] } })) }];
  if (pad.startsWith('/rest/v1/rpc/sync_')) return [200, await server.stuur(pad.split('sync_')[1], body.rijen || [])];
  if (pad === '/rest/v1/rpc/wis_alles') return [200, await server.wisAlles()];
  if (pad === '/rest/v1/account_stand') { const g = await server.stand(), rij = { gewist_op: g }; return [200, /pgrst\.object/.test(req.headers.Accept || req.headers.accept || '') ? rij : [rij]] }
  const tabel = pad.startsWith('/rest/v1/') && pad.split('/')[3];
  if (tabel && server.tabellen[tabel]) {
    const vanaf = (u.searchParams.get('updated_at') || '').replace(/^gte?\./, '') || null, naId = (/id\.gt\."([^"]+)"/.exec(u.searchParams.get('or') || '') || [])[1] || null;
    return [200, await server.haal(tabel, { vanaf, naId, limiet: +(u.searchParams.get('limit') || 1000) })];
  }
  if (pad.startsWith('/auth/v1/user')) return [200, gebruiker];
  if (pad.startsWith('/auth/v1/token')) return [200, sessie()];
  return [200, pad.startsWith('/auth/') ? {} : []];
}
async function beantwoord(t, { requestId, request }) {
  if (geenNet.has(t)) return send('Fetch.failRequest', { requestId, errorReason: 'InternetDisconnected' }, t.sessie);
  let status = 200, data = {};
  if (request.method !== 'OPTIONS') { try { [status, data] = await antwoordVan(request) } catch (e) { status = 500; data = { message: String(e.message) } } }
  const kop = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*, authorization', 'Access-Control-Allow-Methods': '*', 'Content-Type': 'application/json' };
  await send('Fetch.fulfillRequest', { requestId, responseCode: status, responseHeaders: Object.entries(kop).map(([name, value]) => ({ name, value })), body: Buffer.from(JSON.stringify(data)).toString('base64') }, t.sessie);
}

// ---- een tabblad ----
const HULP = `window.__r={w:ms=>new Promise(r=>setTimeout(r,ms)),$:s=>document.querySelector(s),click:s=>{const e=document.querySelector(s);if(!e)throw new Error('geen knop: '+s);e.click()},
  tot:async(f,ms=6000)=>{const t0=Date.now();for(;;){const v=await f();if(v)return v;if(Date.now()-t0>ms)throw new Error('duurde te lang: '+f);await __r.w(40)}},
  film:id=>{const d=__kb.store.films.get('m'+id);return d?{cijfer:d.rating,kijklijst:!!d.watch,fav:!!d.fav,beurten:d.logs.map(l=>[l.d,l.r,l.rev||''])}:null},
  open:async id=>{__kb.navigate('film',{id});await __r.w(500)},
  /* wat er op het filmscherm staat (niet wat er in het geheugen zit) */
  scherm:()=>({sterren:[...document.querySelectorAll('.ftijd .fster b')].map(e=>e.textContent),kijklijst:(document.querySelector('#panel [data-act="watch"]')||{getAttribute(){return null}}).getAttribute('aria-pressed')}),
  ster:async v=>{const s=document.querySelector('#srow'),r=s.getBoundingClientRect(),o={bubbles:true,clientX:r.left+r.width*(v/5)-3,clientY:r.top+r.height/2,pointerId:1};s.dispatchEvent(new PointerEvent('pointerdown',o));document.dispatchEvent(new PointerEvent('pointerup',o));await __r.w(500)},
  /* wat er echt op het toestel staat, los van het geheugen van het tabblad */
  toestel:async()=>{const db=await new Promise((g,f)=>{const q=indexedDB.open('kijkboek');q.onsuccess=()=>g(q.result);q.onerror=()=>f(q.error)});const alle=s=>new Promise(g=>{const q=db.transaction(s).objectStore(s).getAll();q.onsuccess=()=>g(q.result)});
    const o={films:await alle('films_v3'),logs:await alle('logs'),lijsten:await alle('lists'),prefs:await alle('prefs')};db.close();return o}};1`;
async function tabblad(naam, { context, account, vensters = true } = {}) {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank', newWindow: vensters, ...(context ? { browserContextId: context } : {}) });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const t = { naam, targetId, sessie: sessionId, fouten: [], context };
  sessies.set(sessionId, t);
  const doe = (m, p) => send(m, p, sessionId);
  t.doe = doe;
  t.ev = async expr => {
    const r = await Promise.race([doe('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `(async()=>{const {w,$,click,tot,film,open,scherm,ster,toestel}=window.__r||{};${expr}})()` }), sleep(30000).then(() => ({ exceptionDetails: { text: 'TIMEOUT na 30 s' } }))]);
    if (r.exceptionDetails) throw new Error(`${naam}: ${(r.exceptionDetails.exception?.description || r.exceptionDetails.text).split('\n')[0]}`);
    return r.result.value;
  };
  t.laad = async () => { await doe('Page.navigate', { url }); await t.klaar() };
  t.herlaad = async () => { await doe('Page.reload'); await sleep(300); await t.klaar() };
  t.klaar = async () => {
    for (let i = 0; i < 100; i++) { await sleep(100); try { if (await t.ev(`return !!window.__kb&&window.__kb.store.status().opslag!=='dicht'&&document.readyState==='complete'`)) break } catch (e) {} }
    await doe('Runtime.evaluate', { expression: HULP }); await sleep(700);
  };
  t.voor = () => doe('Page.bringToFront');
  t.dicht = () => send('Target.closeTarget', { targetId });
  await doe('Runtime.enable'); await doe('Page.enable');
  await doe('Fetch.enable', { patterns: [{ urlPattern: '*supabase.co*' }, { urlPattern: '*themoviedb.org*' }, { urlPattern: '*tmdb.org*' }] });
  // zonder account: accounts uit via de vlaggen op afstand, zoals in rook.mjs. Met account: ingelogd, met een sessie die lang geldig is.
  const klaarzetten = account
    ? `if(!sessionStorage.getItem('nep-klaar')&&!localStorage.getItem('kb-account')&&!localStorage.getItem('nep-uit')){localStorage.setItem('kb-account',${JSON.stringify(JSON.stringify(ACCOUNT))});localStorage.setItem('sb-ksqfctahbxokhbykkuwu-auth-token',${JSON.stringify(JSON.stringify(sessie()))})}sessionStorage.setItem('nep-klaar','1');`
    : `if(!localStorage.getItem('kb-vlaggen'))localStorage.setItem('kb-vlaggen',JSON.stringify({at:0,rijen:[{naam:'accounts',aan:false}]}));`;
  await doe('Page.addScriptToEvaluateOnNewDocument', { source: `try{${klaarzetten}}catch(e){}` });
  await t.laad();
  return t;
}

// ---- de proeven ----
const D = '2026-12-01', beurt = (r, extra = {}) => ({ d: D, r, rev: '', at: 1000, ...extra });
const zetFilm = (t, id, velden = {}) => t.ev(`await __kb.store.films.put({key:'m${id}',id:${id},t:'Testfilm ${id}',rating:null,watch:false,logs:[],upd:Date.now(),...${JSON.stringify(velden)}});await w(100)`);
const gelijk = (wat, echt, moet) => { if (JSON.stringify(echt) !== JSON.stringify(moet)) throw new Error(`${wat}: ${JSON.stringify(echt)}, verwacht ${JSON.stringify(moet)}`) };
/** Twee tabbladen in een vers profiel. account: ingelogd op de nep-server; telefoon: ook een los toestel op dat account. */
async function opstelling({ account = false, telefoon = false, vensters = true, begin } = {}) {
  server = nepServer({ user_id: ACCOUNT.id, start: Date.now() - 3600e3 }); geenNet = new Set();
  const { browserContextId: laptop } = await send('Target.createBrowserContext');
  const A = await tabblad('tabblad A', { context: laptop, account, vensters });
  if (begin) await begin(A);
  if (account) await A.ev(`await __kb.store.syncNu();await w(100)`);
  const B = await tabblad('tabblad B', { context: laptop, account, vensters });
  let T = null, los = null;
  if (telefoon) { los = (await send('Target.createBrowserContext')).browserContextId; T = await tabblad('telefoon', { context: los, account }) }
  return { A, B, T, weg: async () => { for (const c of [laptop, los]) if (c) await send('Target.disposeBrowserContext', { browserContextId: c }).catch(() => {}) } };
}
const proeven = [];
const proef = (naam, opties, fn) => proeven.push({ naam, opties, fn });

proef('Zelfde film: cijfer in A, kijklijst in B', { begin: A => zetFilm(A, 603, { rating: 40, logs: [beurt(40)] }) }, async ({ A, B }) => {
  await B.ev(`await open(603)`);
  await A.ev(`await open(603);click('.ftijd [data-kb-pas]');await w(300);await ster(4.5);await w(400);click('.finvoer [data-act="kbDicht"]');await w(400)`);
  gelijk('A na het cijfer', (await A.ev(`return film(603).cijfer`)), 90);
  await B.ev(`click('#panel [data-act="watch"]');await w(800)`);
  await A.herlaad();
  const f = await A.ev(`return film(603)`);
  gelijk('na verversen', [f.cijfer, f.kijklijst, f.beurten.length], [90, true, 1]);
});

proef('Zelfde nieuwe film in A en B', {}, async ({ A, B }) => {
  await A.ev(`await open(604)`); await B.ev(`await open(604)`);
  await A.ev(`click('#panel [data-act="watch"]');await w(700)`);
  await B.ev(`click('[data-act="seen"]');await w(300);await ster(4);click('[data-act="save"]');await w(1200)`);
  const nu = await B.ev(`return film(604)`), toast = await B.ev(`return $('#toast').textContent`);
  await B.herlaad(); await A.herlaad();
  const b = await B.ev(`return film(604)`), a = await A.ev(`return film(604)`);
  gelijk('B na verversen (melding: ' + toast + ')', [b?.cijfer, b?.beurten.length], [80, 1]);
  gelijk('B liet vóór het verversen hetzelfde zien', nu?.cijfer, b?.cijfer);
  gelijk('A ziet hetzelfde', a, b);
});

proef('Telefoon verandert het cijfer, A haalt het op, B weet van niets', { account: true, telefoon: true, begin: A => zetFilm(A, 603, { rating: 40, logs: [beurt(40)] }) }, async ({ A, B, T }) => {
  gelijk('telefoon begint gelijk', await T.ev(`return film(603)?.cijfer`), 40);
  await T.ev(`const d=__kb.store.films.get('m603');d.logs[0].r=90;d.rating=90;d.upd=Date.now();await __kb.store.films.put(d);await __kb.store.syncNu()`);
  await A.ev(`await __kb.store.syncNu();await w(200)`);
  gelijk('A haalde het op', await A.ev(`return film(603).cijfer`), 90);
  // iets anders, 10 minuten later: het gedeelde merkteken 'tot hier opgehaald' gaat vooruit
  server.zetKlok(Date.now() + 600e3);
  await zetFilm(A, 700, { rating: 60, logs: [beurt(60)] }); await A.ev(`await __kb.store.syncNu();await w(200)`);
  await B.ev(`await __kb.store.syncNu();await open(603);click('#panel [data-act="watch"]');await w(700);await __kb.store.syncNu();await w(200)`);
  await T.ev(`await __kb.store.syncNu();await w(200)`);
  const f = await T.ev(`return film(603)`);
  gelijk('op de telefoon', [f.cijfer, f.kijklijst], [90, true]);
});

let mis = 0;
for (const p of proeven) {
  if (alleen && !p.naam.toLowerCase().includes(alleen)) continue;
  let o = null;
  try {
    o = await opstelling(p.opties); await p.fn(o);
    const f = [o.A, o.B, o.T].filter(Boolean).flatMap(t => t.fouten.map(x => t.naam + ' ' + x));
    if (f.length && !p.opties.foutenMag) throw new Error('fouten in de console: ' + f.slice(0, 3).join(' | '));
    console.log('goed    ' + p.naam);
  } catch (e) {
    mis++; console.log('MIS     ' + p.naam + '\n        ' + e.message);
    if (uitleg && o) for (const t of [o.A, o.B, o.T].filter(Boolean)) console.log('        ' + t.naam + ': ' + JSON.stringify(t.fouten.slice(0, 6)));
  }
  if (o) await o.weg();
}
console.log(mis ? `\n${mis} proef/proeven mis` : '\nalles goed');
ws.close(); ch.kill(); process.exit(mis ? 1 : 0);
