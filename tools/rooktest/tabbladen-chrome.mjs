// Hoort bij tabbladen.mjs: een verse Chrome met echte tabbladen, en een nagebootste Supabase en TMDB. Er gaat niets naar buiten.
// Elke proef krijgt een eigen 'opstelling' (eigen profielen en eigen servers), zodat ze naast elkaar kunnen draaien.
import { spawn } from 'node:child_process';
import { sluitMee } from './sluit-mee.mjs';
import { rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { nepServer } from '../../test/hulp/nepserver.js';
import { nepTmdb, nepPlaat, nepLijst } from './nepfilms.mjs';
import { nepBeeld } from './webkit/nepontdek.mjs';
import { nepQuiz } from './nepquiz.mjs';

export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const LAURA = { id: '00000000-0000-4000-8000-000000000001', email: 'laura@example.com' }, SAM = { id: '00000000-0000-4000-8000-000000000002', email: 'sam@example.com' };
export const MENSEN = [LAURA, SAM];
const SESSIE = 'sb-ksqfctahbxokhbykkuwu-auth-token';

// ---- nagebootste Supabase en TMDB ----
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
export const sessieVan = a => ({ access_token: `${b64({ alg: 'none' })}.${b64({ sub: a.id, exp: 4e9 })}.nep`, token_type: 'bearer', expires_in: 3600, expires_at: 4e9, refresh_token: 'nep-' + a.id, user: { ...a, aud: 'authenticated', role: 'authenticated' } });
/** Wie is het? Uit het token van het verzoek: zo valt het op als een tabblad films onder het verkeerde account verstuurt. */
const idUit = kop => { try { return JSON.parse(Buffer.from((kop.Authorization || kop.authorization).split('.')[1], 'base64url')).sub || null } catch (e) { return null } };
const wieIs = kop => { const id = idUit(kop); return MENSEN.find(a => a.id === id) || null };
const film = id => ({ id, title: 'Film ' + id, release_date: '2020-01-01', genres: [], vote_count: 9, poster_path: `/${id}.jpg` });
/** Alles bestaat, behalve id 9999999. */
const tmdb = pad => (/^\/movie\/\d+$/.test(pad) ? film(+pad.split('/')[2]) : /^\/person\/\d+$/.test(pad) ? { id: +pad.split('/')[2], name: 'Maker ' + pad.split('/')[2], profile_path: null } : pad.startsWith('/discover/movie') ? { page: 1, total_pages: 1, results: Array.from({ length: 20 }, (_, i) => film(900 + i)) } : { results: [], cast: [], crew: [] });
/** Eén verzoek → [status, gegevens]. Gegevens met type en body zijn een plaatje. */
export async function antwoordVan(wereld, req) {
  const u = new URL(req.url), pad = u.pathname, van = wereld.makers && u.hostname.endsWith('supabase.co') && wereld.makers.antwoord({ methode: req.method, url: req.url, tekst: pad.startsWith('/rest/') ? req.postData : '' });
  if (van) { wereld.gevraagd.push(req.method + ' ' + pad); return [van.status, van.json === null ? { type: 'application/json', body: Buffer.from('') } : van.json] }
  const body = req.postData && !pad.startsWith('/storage/') ? JSON.parse(req.postData) : {};
  if (wereld.films && u.hostname === 'image.tmdb.org') { const p = nepPlaat(pad.split('/').pop()); return p ? [200, p] : [404, {}] }
  if (wereld.direct && u.hostname === 'api.themoviedb.org') { const p = pad.replace(/^\/3/, ''); return wereld.films ? nepTmdb(p, Object.fromEntries(u.searchParams)) : /\/9999999$/.test(p) ? [404, {}] : [200, tmdb(p)] }
  if (!u.hostname.endsWith('supabase.co')) return [404, {}];
  wereld.gevraagd.push(req.method + ' ' + pad);
  if (wereld.base && /^\/(rest\/v1|storage\/v1\/object\/(?!public\/))/.test(pad)) return wereld.base.antwoord(idUit(req.headers), req);   // de echte database (echtebase.mjs)
  const lid = wereld.leden?.antwoord(idUit(req.headers), req); if (lid) return lid;   // je account en je profiel (nepleden.mjs)
  if (pad.startsWith('/auth/v1/token')) { const a = MENSEN.find(x => x.email === body.email || 'nep-' + x.id === body.refresh_token); return a ? [200, sessieVan(a)] : [400, { error_code: 'invalid_credentials' }] }
  const wie = wieIs(req.headers) || (wereld.base && wereld.mij), server = wie && wereld.servers[wie.id];
  if (pad.startsWith('/auth/v1/user')) return wie ? [200, sessieVan(wie).user] : [401, {}];
  if (pad.startsWith('/auth/')) return [200, {}];
  if (pad === '/functions/v1/tmdb') return [200, { antwoorden: (body.verzoeken || []).map(v => (wereld.films ? { status: 200, at: Date.now(), data: nepTmdb(v.pad, v.params)[1] } : /\/9999999$/.test(v.pad) ? { status: 404, fout: 'tmdb' } : { status: 200, at: Date.now(), data: tmdb(v.pad) })) }];
  if (pad === '/rest/v1/app_vlaggen') { const naam = (u.searchParams.get('naam') || '').replace(/^eq\./, ''); return [200, wereld.vlaggen.filter(v => !naam || v.naam === naam)] }
  if (pad === '/functions/v1/account-verwijderen') return wie ? [200, { ok: true }] : [401, {}];
  if (wereld.ontdek && pad.startsWith('/storage/v1/object/public/ontdek/')) return [200, { type: 'image/webp', body: readFileSync(nepBeeld(pad.split('/ontdek/')[1])) }];
  if (wereld.makers && pad.startsWith('/storage/v1/object/public/ontdek/')) return [200, { type: 'image/webp', body: readFileSync(nepBeeld(pad.includes('/films/') ? 'films/frituur.webp' : 'makers/omslag.webp')) }];
  if (!server) return [401, {}];
  if (wereld.makers && pad === '/rest/v1/rpc/ben_ik_beheerder') return [200, wereld.makers.beheerder];
  if (wereld.makers && pad === '/rest/v1/rpc/ontdek') return [200, wereld.makers.ontdek(new Date().toISOString().slice(0, 10))];
  if (pad === '/rest/v1/rpc/ontdek') return [200, wereld.ontdek || { week: null, makers: [], films: [], huizen: [], vertoningen: [] }];   // zonder makers: leeg, net als de echte server
  if (pad === '/rest/v1/rpc/sync_stand') return [200, await server.overzicht()];
  if (pad.startsWith('/rest/v1/rpc/sync_')) { const tabel = pad.split('sync_')[1], uit = await server.stuur(tabel, body.rijen || []); wereld.verstuurd.push(...uit.map(r => `${tabel}:${r.key || r.name || r.id}`)); return [200, uit] }
  if (pad === '/rest/v1/rpc/wis_alles') return [200, await server.wisAlles()];
  if (pad === '/rest/v1/account_stand') { const rij = { gewist_op: await server.stand() }; return [200, /pgrst\.object/.test(req.headers.Accept || req.headers.accept || '') ? rij : [rij]] }
  const tabel = pad.split('/')[3];
  if (!server.tabellen[tabel]) return [200, []];
  const vanaf = (u.searchParams.get('updated_at') || '').replace(/^gte?\./, '') || null, naId = (/id\.gt\."([^"]+)"/.exec(u.searchParams.get('or') || '') || [])[1] || null;
  return [200, await server.haal(tabel, { vanaf, naId, limiet: +(u.searchParams.get('limit') || 1000) })];
}

// ---- hulpjes in de pagina ----
export const HULP = `window.__r={w:ms=>new Promise(r=>setTimeout(r,ms)),$:s=>document.querySelector(s),click:s=>{const e=document.querySelector(s);if(!e)throw new Error('geen knop: '+s);e.click()},
  tot:async(f,ms=6000)=>{const t0=Date.now();for(;;){const v=await f();if(v)return v;if(Date.now()-t0>ms)throw new Error('duurde te lang: '+f);await __r.w(30)}},
  film:id=>{const d=__kb.store.films.get('m'+id);return d?{cijfer:d.rating,kijklijst:!!d.watch,fav:!!d.fav,beurten:d.logs.map(l=>[l.d,l.r,l.rev||''])}:null},
  open:async id=>{__kb.navigate('film',{id});await __r.tot(()=>document.querySelector('#panel .fkb'));await __r.w(250)},
  sheet:async o=>{(await import('/src/core/sheets.js')).show(o);await __r.w(250)},
  /* het menu van de film die openstaat (features/film/menu.js). inMenu: één ding erin doen, en het weer sluiten */
  openMenu:async()=>{if(!document.querySelector('#panel .fmenu'))__r.click('#panel #fknop button');await __r.tot(()=>document.querySelector('#panel .fmenu'));await __r.w(60)},
  inMenu:async act=>{await __r.openMenu();__r.click('#panel .fmenu [data-act="'+act+'"]');await __r.w(200);__r.click('#panel .fmklaar');await __r.tot(()=>document.querySelector('#panel .fkb'));await __r.w(60)},
  /* wat er op de filmpagina staat, en in haar menu als dat open is (niet wat er in het geheugen zit) */
  scherm:()=>({sterren:[...document.querySelectorAll('.ftijd .fster .vo')].map(e=>e.textContent.split(' ')[0].replace('.',',')),kijklijst:document.querySelector('#panel [data-act="watch"]')?.getAttribute('aria-pressed')??null,fav:document.querySelector('#panel [data-act="fav"]')?.getAttribute('aria-pressed')??null}),
  ster:async v=>{const s=document.querySelector('#panel #srow'),r=s.getBoundingClientRect(),o={bubbles:true,clientX:r.left+r.width*(v/5)-3,clientY:r.top+r.height/2,pointerId:1};s.dispatchEvent(new PointerEvent('pointerdown',o));document.dispatchEvent(new PointerEvent('pointerup',o));await __r.w(500)},
  /* wat er echt op het toestel staat, los van het geheugen van het tabblad */
  toestel:async()=>{const db=await new Promise((g,f)=>{const q=indexedDB.open('kijkboek');q.onsuccess=()=>g(q.result);q.onerror=()=>f(q.error)});const alle=s=>new Promise(g=>{const q=db.transaction(s).objectStore(s).getAll();q.onsuccess=()=>g(q.result)});
    const o={films:await alle('films_v3'),logs:await alle('logs'),lijsten:await alle('lists'),prefs:await alle('prefs')};db.close();return o}};1`;

let gestart = 0;   // elke Chrome een eigen poort, ook als er meer proeven tegelijk lopen
/** Zelf uitgelogd, of nog nooit ingelogd: op de website staat eerst de welkomstpagina er (flags.welkom). Wacht daarop, en ga door naar het inlogscherm. */
export const NAAR_INLOGGEN = `await tot(()=>!$('#poort').hidden&&$('#poort .welkom'),12000);click('#poort [data-poort="inloggen"]');await tot(()=>$('#p-form')&&$('#p-wachtwoord'));`;

/** Chrome starten. vlaggen: zo staan ze op afstand ([{naam, aan}], tabel app_vlaggen). → {opstelling, sluit} */
export async function startChrome(url, { vlaggen = [] } = {}) {
  const poort = 20000 + (process.pid + 997 * gestart++) % 20000, dir = (process.env.S || tmpdir()) + '/chrome-tabbladen-' + poort + '-' + Date.now();
  // de drie met 'disable-back…' en 'disable-render…': anders zet Chrome tabbladen die niet vooraan staan op een laag pitje, en meet je vooral het wachten daarop.
  // host-resolver-rules: Chrome kan alleen bij deze computer. Glipt er een verzoek langs de nabootsing (de service worker, Chrome zelf), dan gaat het niet naar TMDB of Supabase.
  const ch = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', '--no-first-run', '--user-data-dir=' + dir, '--remote-debugging-port=' + poort, '--window-size=390,844',
    '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE *.localhost, EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' }); sluitMee(ch);
  let info; for (let i = 0; i < 240 && !info; i++) { try { info = await (await fetch(`http://127.0.0.1:${poort}/json/version`)).json() } catch { await sleep(250) } }   // tot een minuut: op een drukke computer start Chrome traag
  if (!info) { ch.kill(); throw new Error('Chrome kwam niet op gang') }
  const ws = new WebSocket(info.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r });

  let nr = 0; const wacht = new Map(), sessies = new Map();   // één verbinding, per tabblad een sessie
  const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const id = ++nr; wacht.set(id, { res, rej, method }); ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) })) });
  ws.onmessage = e => {
    const m = JSON.parse(e.data), w = m.id && wacht.get(m.id);
    if (w) { wacht.delete(m.id); return m.error ? w.rej(new Error(w.method + ': ' + m.error.message)) : w.res(m.result) }
    const t = sessies.get(m.sessionId); if (!t) return;
    if (m.method === 'Runtime.exceptionThrown') t.fouten.push('FOUT: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).split('\n').slice(0, 3).join(' / '));
    if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) t.fouten.push(m.params.type + ': ' + m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 300));
    if (m.method === 'Fetch.requestPaused') beantwoord(t, m.params).catch(() => {});
    if (m.method === 'Page.frameNavigated' && !m.params.frame.parentId) t.geladen++;
    if (m.method === 'Page.loadEventFired') t.doe('Runtime.evaluate', { expression: HULP }).catch(() => {});   // ook als de app zichzelf opnieuw laadt
  };
  async function beantwoord(t, { requestId, request }) {
    const lijst = nepLijst(request.url) || nepQuiz(request.url);   // code van de app zelf, dus die komt altijd, ook zonder internet
    if (lijst) return send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/javascript' }], body: Buffer.from(lijst).toString('base64') }, t.sessie);
    if (t.geenNet) return send('Fetch.failRequest', { requestId, errorReason: 'InternetDisconnected' }, t.sessie);
    while (t.hangt) await sleep(50);   // een server die maar niet antwoordt
    let status = 200, data = {};
    if (request.method !== 'OPTIONS') { try { [status, data] = await antwoordVan(t.wereld, request) } catch (e) { status = 500; data = { message: String(e.message) } } }
    const kop = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*, authorization', 'Access-Control-Allow-Methods': '*', 'Content-Type': data.type || 'application/json' };
    await send('Fetch.fulfillRequest', { requestId, responseCode: status, responseHeaders: Object.entries(kop).map(([name, value]) => ({ name, value })), body: (data.type ? data.body : Buffer.from(JSON.stringify(data))).toString('base64') }, t.sessie);
  }

  /** Een tabblad openen. account: al ingelogd (een onthouden sessie). uitgelogd: accounts aan, maar er is nog niemand (dat is ook zo bij bezoeker). ev(code) = code draaien in de pagina, met de hulpjes hierboven. */
  async function tabblad(naam, { context, account, wereld, uitgelogd, pad, gebouwd }) {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank', newWindow: true, browserContextId: context });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const doe = (m, p) => send(m, p, sessionId), t = { naam, sessie: sessionId, fouten: [], wereld, doe, geladen: 0 }; sessies.set(sessionId, t);
    t.ev = async expr => {
      const r = await Promise.race([doe('Runtime.evaluate', { awaitPromise: true, returnByValue: true, userGesture: true, expression: `(async()=>{const {w,$,click,tot,film,open,sheet,openMenu,inMenu,scherm,ster,toestel}=window.__r||{},{store}=window.__kb||{};${expr}})()` }), sleep(30000).then(() => ({ exceptionDetails: { text: 'TIMEOUT na 30 s: ' + expr.slice(0, 80) } }))]);
      if (r.exceptionDetails) throw new Error(`${naam}: ${(r.exceptionDetails.exception?.description || r.exceptionDetails.text).split('\n')[0]}`);
      return r.result.value;
    };
    // gebouwd: daar is geen window.__kb; dan is hij klaar als het openingsscherm weggaat
    const KLAAR = gebouwd ? `!!window.__r&&document.readyState==='complete'&&(!$('#intro')||$('#intro').classList.contains('weg'))` : `!!window.__kb&&store.status().opslag!=='dicht'&&document.readyState==='complete'&&!!window.__r`;
    t.klaar = async () => {
      for (let i = 0; i < 600; i++) { await sleep(50); try { if (await t.ev('return ' + KLAAR)) break } catch (e) {} }   // hooguit een halve minuut: op een drukke computer duurt openen lang
      await sleep(400);
    };
    t.laad = async (pad = '') => { await doe('Page.navigate', { url: new URL(pad, url).href }); await sleep(150); await t.klaar() };
    t.herlaad = async () => { const n = t.geladen; await doe('Page.reload'); await t.opnieuw(n) };   // niet te vroeg: even staat de oude pagina er nog
    /** Wachten tot de pagina vanzelf opnieuw laadt; n = t.geladen van ervoor. Na uitloggen begint de app helemaal opnieuw (core/sessie.js). */
    t.opnieuw = async n => { for (let i = 0; i < 300 && t.geladen === n; i++) await sleep(50); if (t.geladen === n) throw new Error(naam + ' laadde niet opnieuw'); await t.klaar() };
    t.uitloggen = async () => { const n = t.geladen; await t.ev(`await sheet({k:'settings'});click('[data-act="uitloggen"]')`); await t.opnieuw(n) };
    t.dicht = () => send('Target.closeTarget', { targetId });
    /** Zit je in dit tabblad, of in het andere? (Chrome zonder scherm denkt dat elk tabblad vooraan staat.) */
    t.voor = aan => t.ev(`document.hasFocus=()=>${aan}`);
    /** Stilzetten zoals een browser met een tabblad op de achtergrond doet, en weer wakker maken. Eerst gaat het naar de achtergrond (dan verstuurt de
     *  app wat nog wacht) en pas als dat klaar is stil: een browser zet een tabblad dat midden in een IndexedDB-transactie zit of een Web Lock heeft
     *  niet stil, maar dit commando wel. */
    const zicht = code => `${code};document.dispatchEvent(new Event('visibilitychange'))`;
    t.slaap = async () => { await t.ev(zicht(`Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true})`) + `;await Promise.race([store.syncNu(),w(3000)]);await w(150)`); await doe('Page.setWebLifecycleState', { state: 'frozen' }) };
    t.wakker = async () => { await doe('Page.setWebLifecycleState', { state: 'active' }); await t.ev(zicht('delete document.visibilityState')) };
    t.net = aan => { t.geenNet = !aan; return doe('Network.emulateNetworkConditions', { offline: !aan, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }) };
    await doe('Runtime.enable'); await doe('Page.enable'); await doe('Network.enable');
    await doe('Fetch.enable', { patterns: [{ urlPattern: '*supabase.co*' }, { urlPattern: '*themoviedb.org*' }, { urlPattern: '*tmdb.org*' }, { urlPattern: '*ontdek/bekend/lijst.js*' }, { urlPattern: '*quiz/demo/bron.js' }, { urlPattern: '*quiz/demo/bron.js?t=*' }] });
    // zonder account: accounts uit via de vlaggen op afstand, zoals in rook.mjs. Met account: één keer per profiel klaarzetten, daarna is het aan de app
    const klaarzetten = account ? `if(!localStorage.getItem('nep-klaar')){localStorage.setItem('kb-account',${JSON.stringify(JSON.stringify(account))});localStorage.setItem('${SESSIE}',${JSON.stringify(JSON.stringify(sessieVan(account)))});localStorage.setItem('nep-klaar','1')}`
      : '', rijen = [...wereld.vlaggen, ...(account || uitgelogd ? [] : [{ naam: 'accounts', aan: false }])];
    await doe('Page.addScriptToEvaluateOnNewDocument', { source: `try{if(!localStorage.getItem('kb-vlaggen'))localStorage.setItem('kb-vlaggen',${JSON.stringify(JSON.stringify({ at: 0, rijen }))});${klaarzetten}}catch(e){}` });
    await t.laad(pad); return t;
  }

  /** Twee tabbladen in een vers profiel. account: ingelogd als Laura. telefoon: ook een los toestel op dat account. begin(A): wat er al stond voordat B openging.
   *  een: alleen tabblad A. uitgelogd: het inlogscherm staat ervoor en je komt er niet langs, zoals op de website die nu online staat. bezoeker: ook
   *  uitgelogd, maar je mag rondkijken zonder account; TMDB geeft dan rechtstreeks antwoord. pad: het adres waar A op begint ('film/603'). gebouwd: de url is niet van een dev-server.
   *  films: verzonnen films met getekende posters (nepfilms.mjs) in plaats van 'Film 603' zonder poster. bekend: op Ontdek de bekende regisseurs (hier zijn
   *  dat verzonnen makers, BEKENDEN) in plaats van het voorbeeld uit features/ontdek/demo. ontdek: wat de database over de echte makers geeft (nepontdek.mjs).
   *  makers: een nepserver om zelf makers op te zetten (test/hulp/nepmakers.js). leden: een nepserver met profielen, en om een account te maken (nepleden.mjs). base: de echte database op deze Mac (echtebase.mjs), met de vlaggen erin; account
   *  mag dan ook iemand anders dan Laura zijn ({id, email}), en twee opstellingen met dezelfde base zijn twee mensen in dezelfde wereld. */
  async function opstelling({ account = false, telefoon = false, begin, een = false, bezoeker = false, uitgelogd = bezoeker, pad = '', vlaggen: eigen = [], gebouwd = false, films = false, bekend = false, ontdek = null, makers = null, leden = null, base = null } = {}) {
    const start = Date.now() - 3600e3, wereld = { servers: Object.fromEntries(MENSEN.map(a => [a.id, nepServer({ user_id: a.id, start })])), verstuurd: [], gevraagd: [], direct: bezoeker, films, ontdek, makers, leden, base, mij: account === true ? LAURA : account || null,
      vlaggen: [...(bekend ? [] : [{ naam: 'ontdekBekend', aan: false, waarde: null }]), ...(uitgelogd && !bezoeker ? [{ naam: 'zonderAccount', aan: false, waarde: null }] : []), ...vlaggen, ...eigen] };
    const vakken = [], profiel = async () => { const { browserContextId } = await send('Target.createBrowserContext'); vakken.push(browserContextId); return browserContextId };
    if (base) await base.vlaggen(wereld.vlaggen);
    const laptop = await profiel(), wie = wereld.mij, o = { wereld, server: wereld.servers[(wie || LAURA).id], tabs: [] };
    const nieuw = async (naam, context) => { const t = await tabblad(naam, { context, account: wie, wereld, uitgelogd, pad, gebouwd }); o.tabs.push(t); return t };
    o.A = await nieuw('tabblad A', laptop); if (begin) await begin(o.A); if (account && !gebouwd) await o.A.ev(`await store.syncNu()`);
    if (!een) [o.B, o.T] = await Promise.all([nieuw('tabblad B', laptop), telefoon ? profiel().then(c => nieuw('telefoon', c)) : null]);
    o.nog = (naam, plek = pad) => tabblad(naam, { context: laptop, account: wie, wereld, uitgelogd, pad: plek, gebouwd }).then(t => { o.tabs.push(t); return t });
    /** De adressen van alle tabbladen in dit profiel (ook een dat de app zelf opende). */
    o.adressen = async () => (await send('Target.getTargets')).targetInfos.filter(x => x.type === 'page' && x.browserContextId === laptop).map(x => x.url.replace(url, '/'));
    o.weg = async () => { for (const c of vakken) await send('Target.disposeBrowserContext', { browserContextId: c }).catch(() => {}) };
    return o;
  }
  const sluit = async () => { const dood = new Promise(r => ch.on('exit', r)); ws.close(); ch.kill(); await Promise.race([dood, sleep(3000)]); try { rmSync(dir, { recursive: true, force: true }) } catch (e) {} };
  return { opstelling, sluit };
}
