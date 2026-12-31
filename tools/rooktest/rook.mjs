// Rooktest: node tools/rooktest/rook.mjs <url> <backup> <uitvoer.json> [--v2] [--taal=nl|en]  (uitleg: README.md hiernaast)
// --taal: de taal van het 'toestel' (Chrome); standaard nl. De app staat op 'automatisch' en volgt die.
// --v2: de backup niet importeren, maar als oude opslag (IndexedDB v2 + kb-*) klaarzetten; de app zet hem zelf om.
// Verse Chrome, backup importeren, alle tabs + belangrijkste sheets/acties doorlopen, tekst vastleggen.
import { spawn } from 'node:child_process';
import { sluitMee } from './sluit-mee.mjs';
import { writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
const args = process.argv.slice(2), [url, rel, outFile] = args.filter(a => !a.startsWith('--')), v2 = args.includes('--v2'),
  taal = (args.find(a => a.startsWith('--taal=')) || '--taal=nl').slice(7), file = resolve(rel), port = 20000 + process.pid % 20000;
const dir = (process.env.S || tmpdir()) + '/chrome-rook-' + port + '-' + Date.now();
const ch = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless=new', '--disable-gpu', '--no-first-run', '--user-data-dir=' + dir, '--remote-debugging-port=' + port, '--window-size=390,844', 'about:blank'], { stdio: 'ignore' }); sluitMee(ch);
const sleep = ms => new Promise(r => setTimeout(r, ms));
setTimeout(() => { console.log('\nTOTALE TIMEOUT (5 min), gestopt. Wat er tot dan toe misging:\n' + errs.join('\n')); ch.kill(); process.exit(1) }, 300000).unref();
let tabs; for (let i = 0; i < 40; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break } catch { await sleep(250) } }
const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const wait = {}, errs = [];
ws.onmessage = e => {
  const m = JSON.parse(e.data); if (m.id && wait[m.id]) { wait[m.id](m.result || m.error); delete wait[m.id] }
  if (m.method === 'Runtime.exceptionThrown') errs.push('FOUT: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).split('\n').slice(0, 3).join(' / '));
  if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) errs.push(m.params.type + ': ' + m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 300));
};
const send = (method, params = {}) => new Promise(r => { const i = ++id; wait[i] = r; ws.send(JSON.stringify({ id: i, method, params })) });
const ev = async expr => { const r = await Promise.race([send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: expr }), sleep(30000).then(() => ({ exceptionDetails: { text: 'TIMEOUT na 30 s' } }))]); if (r.exceptionDetails) return 'EVAL-FOUT: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result?.value };
await send('Runtime.enable'); await send('Page.enable'); await send('DOM.enable');
// taal van het 'toestel' (navigator.languages); --lang werkt niet in headless Chrome
const ver = await send('Browser.getVersion');
await send('Emulation.setUserAgentOverride', { userAgent: ver.userAgent, acceptLanguage: taal === 'en' ? 'en-US,en' : 'nl-NL,nl' });
// Sinds fase 1 (A4) vraagt de app om in te loggen. De rooktest test de app zonder account: accounts uit via de
// vlaggen op afstand (core/opafstand.js leest kb-vlaggen als eerste), vóór elke pagina. Wist de app alles, dan blijft het zo.
await send('Page.addScriptToEvaluateOnNewDocument', { source: `try{if(!localStorage.getItem('kb-vlaggen'))localStorage.setItem('kb-vlaggen',JSON.stringify({at:0,rijen:[{naam:'accounts',aan:false},{naam:'ontdekBekend',aan:false}]}))}catch(e){}` });   // Ontdek met het verzonnen voorbeeld; de bekende regisseurs: bekend.mjs
const out = {};
if (v2) {
  // eerst een pagina van dezelfde herkomst zonder app-code, daar de oude opslag vullen (zoals op je toestel, met de fix-vlaggen)
  await send('Page.navigate', { url: url + 'icons/tmdb.svg' }); await sleep(1500);
  const B = readFileSync(file, 'utf8');
  out.v2klaar = await ev(`(async()=>{const B=${B};
    await new Promise((res,rej)=>{const r=indexedDB.open('kijkboek',2);r.onupgradeneeded=()=>{r.result.createObjectStore('films',{keyPath:'key'});r.result.createObjectStore('meta',{keyPath:'id'})};
      r.onsuccess=()=>{const db=r.result,t=db.transaction('films','readwrite');B.films.forEach(d=>t.objectStore('films').put(d));t.oncomplete=()=>{db.close();res()}};r.onerror=()=>rej(r.error)});
    localStorage.setItem('kb-lijsten',JSON.stringify(B.lijsten||[]));localStorage.setItem('kb-services',JSON.stringify(B.diensten||[]));localStorage.setItem('kb-mensen',JSON.stringify(B.mensen||[]));
    ['kb-fix-lb1','kb-fix-rw1','kb-fix-sterren1','kb-maatje-welkom'].forEach(k=>localStorage.setItem(k,'1'));return B.films.length})()`);
  await send('Page.navigate', { url }); await sleep(7000);
  out.migratie = await ev(`(async()=>{const db=await new Promise(r=>{const q=indexedDB.open('kijkboek');q.onsuccess=()=>r(q.result)});
    const n=s=>new Promise(r=>{const q=db.transaction(s).objectStore(s).count();q.onsuccess=()=>r(q.result)});
    const o={versie:db.version,archief:await n('films'),films:await n('films_v3'),logs:await n('logs'),lijsten:await n('lists'),prefs:await n('prefs'),snapshot:!!localStorage.getItem('kb-voor-v3'),toast:document.querySelector('#toast').innerText};db.close();return o})()`);
} else {
  await send('Page.navigate', { url }); await sleep(4000);
  const doc = await send('DOM.getDocument', {}); const q = await send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '#file' });
  await send('DOM.setFileInputFiles', { nodeId: q.nodeId, files: [file] }); 
  // de melding staat er maar even: kijken tot hij verschijnt (niet op een vast moment)
  for (let i = 0; i < 100 && !out.importToast; i++) { await sleep(100); out.importToast = await ev(`document.querySelector('#toast').textContent`) }
  if (!out.importToast) errs.push('importToast: geen melding na het importeren');
  await sleep(3000);
}
await send('Page.reload', {}); await sleep(+process.env.WACHT || 9000);   // TMDB-gegevens laten binnenkomen

// hulpfuncties in de pagina
await ev(`window.__attrs=new Set();window.__r={w:ms=>new Promise(r=>setTimeout(r,ms)),$:s=>document.querySelector(s),
  attrs:()=>{document.querySelectorAll('[aria-label],[title],[placeholder],[alt]').forEach(e=>['aria-label','title','placeholder','alt'].forEach(a=>{const v=e.getAttribute(a);if(v&&!((a==='alt'||a==='title')&&/image\\.tmdb\\.org/.test(e.getAttribute('src')||'')))__attrs.add(a+': '+v)}))},
  txt:el=>el?el.innerText.replace(/[ \\t]+/g,' ').replace(/\\n\\s*\\n+/g,'\\n').trim():'(geen)',
  click:s=>{const e=typeof s==='string'?document.querySelector(s):s;if(!e)return false;e.click();return true},
  btn:(re,root)=>[...(root||document).querySelectorAll('button')].find(b=>re.test(b.textContent))};
  // wachten tot TMDB klaar is (wachtrij leeg, niets onderweg; twee keer achter elkaar), maximaal max ms, plus tijd om te tekenen
  __r.rustig=async(max=20000)=>{const t0=Date.now();let n=0;while(Date.now()-t0<max){if(__kb.tmdbRustig()){if(++n>=2)break}else n=0;await __r.w(150)}await __r.w(400);return Date.now()-t0};1`);
// na het herladen: wachten tot alle TMDB-gegevens van het begin binnen zijn (minder toevallige verschillen)
out.tmdbKlaarNa = (await ev(`__r.rustig(25000)`)) > 25000 ? 'niet binnen 25 s' : 'ok';
// na elke stap ook aria-label/title/placeholder/alt verzamelen (staan niet in innerText); niet alt/title van TMDB-plaatjes
// (namen van streamingdiensten: komen van TMDB, niet uit t(), en wisselen soms per run)
const stap = async (naam, expr) => { process.stdout.write(naam + ' '); out[naam] = await ev(`(async()=>{const {w,$,txt,click,btn,rustig}=__r;const u=await (async()=>{${expr}})();__r.attrs();return u})()`); if (/^EVAL-FOUT/.test(String(out[naam]))) errs.push(naam + ': ' + out[naam]) };   // een stap die misgaat telt als fout

for (const t of ['zoek', 'ontdek', 'browse', 'sociaal', 'profiel'])
  await stap('tab-' + t, `__kb.navigate('tab',{id:'${t}'});await w(600);await rustig();return {titel:$('#title').textContent,tabbar:txt($('#tabs')),tekst:txt($('#v-${t}'))}`);
// de nieuwe Ontdek (voorbeeld): de andere makers onder de foto, een film op je kijklijst, de pagina van de maker, en terug op dezelfde plek
await stap('ontdek-makers', `__kb.navigate('tab',{id:'ontdek'});await w(500);if(!$('.mkbanen'))return'(geen inhoud)';if($('.straat'))throw new Error('de filmstraat staat er nog');const uit=[...document.querySelectorAll('.mkbanen>ul>li')].map(l=>txt(l.querySelector('h3'))+': '+txt(l.querySelector('.baanfilm b')));
  if(uit.length<3||uit.some(x=>/Yara/.test(x)))throw new Error('andere makers: '+uit);click('[data-baan="bo"]');await w(400);if($('#baan-bo').hidden)throw new Error('de baan ging niet open');click('#baan-bo [data-gezicht="opa"]');uit.push(txt($('#baan-bo .mkwie')),txt($('#baan-bo .mkook')));click('#baan-bo [data-mk-kijk]');await w(300);if($('#baan-bo').hidden)throw new Error('de baan ging vanzelf dicht');uit.push(txt($('#baan-bo [data-mk-kijk]')),txt($('#toast')));if(__kb.store.exportAll().films.some(f=>/zee/.test(f.id)))throw new Error('voorbeeldfilm in je eigen gegevens');return uit`);
await stap('ontdek-maker', `if(!$('.mkbanen')){__kb.navigate('tab',{id:'profiel'});return'(geen inhoud)'}const y=$('#scroller').scrollTop;click('.foto');await w(700);click('#panel [data-gezicht="noud"]');const wie=txt($('#panel .mkwie'));if($('.mkhuis'))throw new Error('nog een filmhuis bij de maker');$('#panel').scrollTop=800;await w(300);
  if(!$('.mkbalk').classList.contains('aan'))throw new Error('geen balk met de naam');click('.mkbalk button');await w(700);if(!$('#sheet').hidden||$('#scroller').scrollTop!==y)throw new Error('niet terug op dezelfde plek');
  __kb.navigate('tab',{id:'profiel'});await w(600);return wie`);   // de stappen hierna beginnen op Profiel
// de filmstraat staat uit (flags.filmhuizen), maar moet het blijven doen: door de straat lopen, en vanuit het programma naar een huis
await stap('ontdek-straat', `const zet=async aan=>{(await import('/src/flags.js')).flags.filmhuizen=aan;(await import('/src/core/shell.js')).markStale('ontdek')};await zet(true);__kb.navigate('tab',{id:'ontdek'});await w(500);if(!$('.straat')){await zet(false);return'(geen inhoud)'}const huis=()=>txt($('.huis:not([hidden]) h2')),uit=[huis()];click('[data-straat-stap="1"]');await w(1300);uit.push(huis());
  $('#scroller').scrollTop=1500;click('[data-agenda-huis="5"]');await w(1500);uit.push(huis());const r=$('.straat').getBoundingClientRect();if(r.top<-5||r.top>5)throw new Error('niet bij de straat: '+r.top);
  click('.huis:not([hidden]) [data-mk-kijk]');await w(300);uit.push(txt($('.huis:not([hidden]) [data-mk-kijk]')),txt($('#toast')));if(__kb.store.exportAll().films.some(f=>/caravan/.test(f.id+f.t)))throw new Error('voorbeeldfilm in je eigen gegevens');await zet(false);__kb.navigate('tab',{id:'profiel'});await w(600);return uit`);
for (const d of ['dagboek', 'films', 'lijsten'])
  await stap('profiel-' + d, `click('.ptabs [data-cv="${d}"]');await w(600);if($('.ptabs [aria-selected="true"]').dataset.cv!=='${d}')throw new Error('onderdeel ${d} niet open');return txt($('#v-profiel .pdeel')).slice(0,1500)`);
await stap('kijk-route', `__kb.navigate('tab',{id:'zoek'});await w(300);__kb.navigate('tab',{id:'kijk'});await w(500);if(__kb.S.tab!=='profiel'||__kb.S.cv!=='lijsten'||$('#sheet').hidden||!$('#panel .lblad'))throw new Error('tab/kijk gaat niet naar de kijklijst');const t=txt($('#panel #lnaam'));click('#panel [data-act="back"]');await w(500);return t`);
await stap('profiel-titel', `click('.ptabs [data-cv="films"]');await w(300);const ps=$('#psort');ps.value='titel';ps.dispatchEvent(new Event('change',{bubbles:true}));await w(600);return txt($('#v-profiel .pdeel')).slice(0,600)`);
await stap('films-zoeken', `click('#v-profiel .loep-knop');await w(600);const v=$('#v-profiel .loep input'),zet=async x=>{v.value=x;v.dispatchEvent(new Event('input',{bubbles:true}));await w(400)},lijst=()=>txt($('#v-profiel .pfkop + div')).slice(0,300);if(document.activeElement!==v)throw new Error('je kunt niet meteen typen');await zet('the');const the=lijst();await zet('zzzz');const niets=lijst();click('#v-profiel .loep-kruis');await w(700);if($('#v-profiel .loep').className!=='loep'||document.querySelectorAll('#v-profiel .pdeel [data-open]').length<3)throw new Error('de hele lijst staat er niet weer');return {the,niets}`);
await stap('kop-kiezen', `click('.ptabs [data-cv="profiel"]');await w(300);const gek=()=>[...__kb.S.docs.values()].filter(d=>d.kop).map(d=>d.id);click('.pnaam [data-act="mij"]');await w(800);click('[data-act="kopkeuze"]');await w(900);const k=[...document.querySelectorAll('.kkies [data-kop]')];if(k.length<2)return '(te weinig beelden)';
  const id=+k[1].dataset.kop;k[1].click();await w(900);if(gek().join()!==String(id))throw new Error('beeld niet bewaard: '+gek());click('[data-act="kopkeuze"]');await w(700);click('.kauto');await w(800);if(gek().length)throw new Error('automatisch wist de keuze niet');click('.scrim');await w(600);return {keuzes:k.length,dicht:$('#sheet').hidden}`);
await stap('film-550', `__kb.navigate('film',{id:550});await w(3500);return txt($('#panel'))`);
await stap('persoon', `const p=$('#panel [data-person]');if(!p)return'(geen persoon)';p.click();await w(600);await rustig();const t=txt($('#panel'));click('#panel [data-act="back"]');await w(600);return {persoon:t,terug:txt($('#panel')).slice(0,80)}`);
// twee films na elkaar waarvan de app niets weet: elk zijn eigen titel, verhaal en poster (niet die van de vorige)
await stap('film-na-film', `const uit=[];for(const id of [264644,329865]){__kb.META.delete(id);__kb.navigate('film',{id});for(let i=0;i<40&&!(__kb.META.get(id)||{}).full;i++)await w(250);await w(600);const m=__kb.META.get(id)||{},ov=($('#ov')||{}).textContent||'',po=$('#fpo img');
  if(!m.full||$('#ftekst h1').textContent!==m.t||(ov!==m.ovt.nl&&ov!==m.ovt.en)||!po||!po.src.includes(m.p))throw new Error('scherm klopt niet bij film '+id+' ('+m.t+')');uit.push(m.t)}click('.fbalk .kn');await w(600);click('.fbalk .kn');await w(600);return uit`);
// een maker openen tijdens een storing: melding, en daarna laadt 'Opnieuw proberen' de andere films alsnog
await stap('persoon-storing', `const echt=window.fetch;window.fetch=(u,o)=>/movie_credits/.test(u&&u.url||u)?Promise.reject(new TypeError('Failed to fetch')):echt(u,o);try{__kb.navigate('persoon',{id:138,naam:'Quentin Tarantino'});for(let i=0;i<40&&!$('[data-act=popnieuw]');i++)await w(250)}finally{window.fetch=echt}
  if(!$('[data-act=popnieuw]'))throw new Error('geen melding bij een storing');const melding=txt($('#pbody')).split('\\n').slice(-2);click('[data-act=popnieuw]');await rustig();await w(600);if($('#pbody').querySelectorAll('.list').length<1||$('[data-act=popnieuw]'))throw new Error('andere films niet geladen');click('#panel [data-act="back"]');await w(600);return melding`);
await stap('reviews', `click('[data-act="reviews"]');await w(3500);const t=txt($('#panel')).slice(0,400);click('#panel [data-act="back"]');await w(500);return t`);
await stap('film-menu', `click('#panel #fknop button');await w(700);if(!$('#panel .fmenu'))throw new Error('het menu gaat niet open');return {menu:txt($('#panel')),eronder:!!$('.panel.achter .fkb')}`);
await stap('lpick', `click('#panel [data-lpick]');await w(700);return txt($('#panel'))`);
await stap('lijst-maken', `click('[data-act="lnew"]');await w(500);const i=$('#ln');i.value='Rooktest';i.dispatchEvent(new Event('input',{bubbles:true}));click('[data-act="lsave"]');await w(800);return {sheet:txt($('#panel')),toast:txt($('#toast')),lijsten:__kb.store.exportAll().lijsten.map(l=>l.name+':'+l.items.length)}`);
await stap('sluit1', `click('.scrim');await w(600);if(!$('#panel #fknop'))throw new Error('niet terug op de filmpagina');click('.scrim');await w(600);return $('#sheet').hidden`);
// 'Gezien' in het menu (of 'Vandaag weer gezien'): dan staan de sterren er. Daarna een review, op de pagina zelf
await stap('beoordelen', `__kb.navigate('film',{id:603});await w(3000);click('#panel #fknop button');await w(600);click($('#panel [data-act="weer"]')||$('#panel [data-act="gezien"]'));await w(800);
  const st=$('#panel .fmenu.gezien #srow');if(!st)throw new Error('geen sterren na Gezien');const r=st.getBoundingClientRect(),o={bubbles:true,clientX:r.left+r.width*0.78,clientY:r.top+r.height/2,pointerId:1};
  st.dispatchEvent(new PointerEvent('pointerdown',o));document.dispatchEvent(new PointerEvent('pointerup',o));await w(500);const menu=txt($('#panel .fmster'));click('#panel [data-act="menuReview"]');await w(900);
  const rev=$('#panel #rev');rev.value='rooktest review';rev.dispatchEvent(new Event('input',{bubbles:true}));rev.dispatchEvent(new Event('change',{bubbles:true}));await w(700);const toast=txt($('#toast'));click('[data-act="kbDicht"]');await w(500);
  const d=__kb.store.films.get('m603');return {menu,toast,doc:d&&{t:d.t,rating:d.rating,logs:d.logs.map(l=>[l.r,l.rev])},knop:txt($('#panel #fknop')),open:!$('#sheet').hidden}`);
await stap('aanpassen', `const L=()=>__kb.store.films.get('m603').logs.map(l=>[l.d,l.r,l.rev]),voor=L();click('.ftijd [data-kb-pas]');await w(500);const rev=$('#rev');rev.value='rooktest aangepast';rev.dispatchEvent(new Event('input',{bubbles:true}));click('[data-act="kbDicht"]');await w(700);const na=L();
  if(na.length!==voor.length||na.filter(l=>l[2]==='rooktest aangepast').length!==1)throw new Error('aanpassen: '+JSON.stringify([voor,na]));return {na,tijdlijn:txt($('.fkb'))}`);
await stap('kijkbeurt-weg', `const n=()=>__kb.store.films.get('m603').logs.length,voor=n();click('.ftijd [data-kb-pas]');await w(400);click('.finvoer [data-dl]');await w(700);if(n()!==voor)throw new Error('weg na één tik');click('.finvoer [data-dl]');await w(700);if(n()!==voor-1)throw new Error('verwijderen lukt niet');return {logs:__kb.store.films.get('m603').logs.map(l=>[l.r,l.rev]),toast:txt($('#toast'))}`);
await stap('kijklijst-aan', `__kb.navigate('film',{id:680});await w(2500);const stond=()=>!!(__kb.store.films.get('m680')||{}).watch,was=stond();click('#panel #fknop button');await w(600);click('#panel [data-act="watch"]');await w(800);if(stond()===was)throw new Error('kijklijst verandert niet');
  if(was){click('#panel [data-act="watch"]');await w(800)}const uit={watch:stond(),knop:$('#panel [data-act="watch"]').getAttribute('aria-pressed')};click('#panel .fmklaar');await w(600);return uit`);
await stap('sluit2', `click('.scrim');await w(600);return $('#sheet').hidden`);
await stap('instellingen', `__kb.navigate('tab',{id:'profiel'});await w(400);click('#tset');await w(800);return txt($('#panel'))`);
await stap('diensten', `click('[data-instel="diensten"]');await w(2500);return txt($('#panel')).slice(0,300)`);
await stap('sluit3', `click('.scrim');await w(600);return $('#sheet').hidden`);
await stap('zoeken', `__kb.navigate('tab',{id:'browse'});await w(500);const q=$('#q');q.value='matrix';q.dispatchEvent(new Event('input',{bubbles:true}));await w(600);await rustig();return txt($('#res')).slice(0,800)`);
await stap('zoeken-leeg', `click('[data-act="clearq"]');await w(500);return txt($('#res')).slice(0,300)`);
await stap('filter-genre', `click('[data-qg="27"]');await w(3000);return txt($('#v-browse')).slice(0,500)`);
await stap('filter-scroll', `const s=$('#scroller'),n=()=>document.querySelectorAll('#res .gcard:not(.skelet)').length,eerste=$('#res .gcard'),uit=[n()];for(let i=0;i<2;i++){s.scrollTop=s.scrollHeight;await w(300);await rustig();uit.push(n())}
  s.scrollTop=0;if(uit.some((x,i)=>x!==21*(i+1)))throw new Error('steeds 21 films erbij: '+uit);if(!eerste.isConnected)throw new Error('de eerste films zijn opnieuw getekend');return uit`);
await stap('filter-sheet', `click('[data-act="fcats"]');await w(600);const t=txt($('#panel'));click('[data-fcat="decade"]');await w(600);return {cats:t.slice(0,500),decade:txt($('#panel')).slice(0,300)}`);
await stap('filter-decade', `click('[data-fset="decade|1990"]');await w(2500);return txt($('#v-browse')).slice(0,300)`);
await stap('filter-wissen', `click('#tback');await w(800);return txt($('#v-browse')).slice(0,200)`);
await stap('lijst-bekijken', `__kb.navigate('tab',{id:'profiel'});await w(300);click('.ptabs [data-cv="lijsten"]');await w(800);click('#v-profiel [data-list]');await w(1000);return txt($('#panel'))`);
await stap('sluit4', `click('.scrim');await w(600);return $('#sheet').hidden`);
await stap('jaaroverzicht', `__kb.navigate('tab',{id:'profiel'});await w(300);click('.ptabs [data-cv="profiel"]');await w(500);click('#v-profiel [data-wrapped]');await w(1200);return txt($('#panel'))`);
await stap('logboek-jaar', `click('#panel [data-ylog]');await w(1000);return txt($('#panel')).slice(0,600)`);
await stap('sluit5', `click('.scrim');await w(600);return $('#sheet').hidden`);
for (const [naam, deel] of [['activiteiten', 'act'], ['chat', 'chat'], ['groepen', 'groepen'], ['ongelezen', 'nieuw']])
  await stap('vrienden-' + naam, `__kb.navigate('tab',{id:'sociaal'});await w(300);click('[data-soc="${deel}"]');await w(700);if($('[data-soc="${deel}"]').getAttribute('aria-selected')!=='true')throw new Error('deel niet open');return txt($('#v-sociaal .vdeel'))`);
await stap('vrienden-verzoek', `const n=document.querySelectorAll('.vverzoek').length;click('.vverzoek .ja');for(let i=0;i<40&&$('.vverzoek');i++)await w(100);if(n!==1||$('.vverzoek'))throw new Error('verzoek blijft staan');return n`);   // eerst sluit de ring, dan pas gaat de rij weg
await stap('gesprekken-zoeken', `click('[data-soc="chat"]');await w(500);click('#v-sociaal .loep-knop');await w(600);const v=$('#v-sociaal .loep input'),zet=async x=>{v.value=x;v.dispatchEvent(new Event('input',{bubbles:true}));await w(400)},lijst=()=>txt($('#v-sociaal .vdeel')).slice(0,300);if(document.activeElement!==v)throw new Error('je kunt niet meteen typen');await zet('mil');const mil=lijst();await zet('zzzz');const niets=lijst();click('#v-sociaal .loep-kruis');await w(700);if($('#v-sociaal .loep').className!=='loep'||document.querySelectorAll('#v-sociaal [data-gesprek]').length<3)throw new Error('de hele lijst staat er niet weer');return {mil,niets}`);
await stap('gesprek', `__kb.navigate('tab',{id:'sociaal'});await w(300);click('[data-soc="chat"]');await w(500);click('[data-gesprek="milan"]');await w(900);const n=document.querySelectorAll('.gb').length,q=$('#ch-tekst');q.value='Hoi';q.dispatchEvent(new Event('input',{bubbles:true}));click('.gstuur');await w(400);if(document.querySelectorAll('.gb').length!==n+1||q.value)throw new Error('bericht niet erbij');return n`);
await stap('samen', `click('.kopbalk .kmid');await w(1200);if(!$('.cirkels, .cniets'))throw new Error('geen cirkels');const v=$('[data-act=samenVraag]');if(v)v.click();else click('.kopbalk .kn');await w(800);if(!$('#ch-tekst'))throw new Error('niet terug in het gesprek');click('.kopbalk .kn');await w(700);if(!$('#sheet').hidden)throw new Error('vensters stapelen');return !!v`);
await stap('nieuw-gesprek', `click('.vpen');await w(300);click('.penvak [data-act=nieuwGesprek]');await w(500);const q=$('#n-zoek');q.value='bo';q.dispatchEvent(new Event('input',{bubbles:true}));await w(200);click('[data-ch-met="demo-bo"]');await w(600);if(!$('.bleeg'))throw new Error('geen leeg gesprek');click('.kopbalk .kn');await w(600);return $('#sheet').hidden`);
await stap('groep', `__kb.navigate('tab',{id:'sociaal'});await w(300);click('[data-soc="groepen"]');await w(500);click('[data-groep="groep-club"]');await w(900);const z=$('#g-zaal');if(z.scrollHeight<=z.clientHeight)throw new Error('de zaal rolt niet');z.scrollTop=140;await w(300);const v=z.scrollTop,b=[...document.querySelectorAll('[data-stoel]')].pop();b.click();await w(300);if(b.getAttribute('aria-pressed')!=='true'||!$('.gdoek.dicht'))throw new Error('stoel niet gekozen');click('.gchat');await w(900);if(!$('#ch-tekst'))throw new Error('geen groepschat');click('.kopbalk .kn');await w(900);if(Math.abs($('#g-zaal').scrollTop-v)>2)throw new Error('de zaal staat niet waar hij stond');click('.kopbalk .kn');await w(600);return $('#sheet').hidden`);
await stap('nieuwe-groep', `click('[data-act=nieuweGroep]');await w(500);click('.gmaak');await w(300);const q=$('#g-naam');if(!q)throw new Error('kan zonder naam');q.value='Test';q.dispatchEvent(new Event('input',{bubbles:true}));click('[data-lid="demo-bo"]');await w(200);click('.gmaak');await w(900);if(document.querySelectorAll('[data-stoel]').length!==2)throw new Error('geen groep van twee');click('[data-groep-menu]');await w(600);click('[data-act=groepVerlaat]');await w(700);click('[data-act=groepVerlaat]');await w(800);if(!$('#sheet').hidden)throw new Error('de groep is niet verlaten');return $('#sheet').hidden`);
await stap('sluit6', `click('.scrim');await w(600);return $('#sheet').hidden`);
await stap('talent', `__kb.navigate('tab',{id:'ontdek'});await w(500);click('[data-act="talent"]');await w(600);return txt($('#panel'))`);
await stap('sluit7', `click('.scrim');await w(600);return $('#sheet').hidden`);
// een film die TMDB niet kent: zelf toevoegen, een cijfer geven, en weer helemaal weghalen (ook uit een lijst)
await stap('film-toevoegen', `__kb.navigate('tab',{id:'browse'});await w(300);const q=$('#q');q.value='Mijn eigen rookfilm';q.dispatchEvent(new Event('input',{bubbles:true}));await w(600);await rustig();
  if(!click('[data-act="zelftoe"]'))throw new Error('geen knop om hem zelf toe te voegen');await w(600);const veld=$('#nt').value;click('[data-act="addsave"]');await w(1200);if(!click('#panel [data-act="save"]'))throw new Error('geen knop Opslaan');await w(1000);
  const d=__kb.store.exportAll().films.find(f=>f.custom&&f.t==='Mijn eigen rookfilm');if(!d||d.logs.length!==1)throw new Error('niet bewaard: '+JSON.stringify(d));return {veld,cijfer:d.rating,tijdlijn:txt($('.fkb'))}`);
await stap('film-weghalen', `const e=()=>__kb.store.exportAll(),d=e().films.find(f=>f.custom&&f.t==='Mijn eigen rookfilm'),l=e().lijsten[0];if(l){await __kb.store.lists.put({...l,items:[...l.items,{id:d.id,t:d.t}]});await w(300)}
  click('[data-act="rmfilm"]');await w(700);const vraag=txt($('[data-act="rmfilm"]'));click('[data-act="rmfilm"]');await w(1200);const na=e();
  if(na.films.some(f=>f.id===d.id)||na.lijsten.some(x=>x.items.some(i=>i.id===d.id)))throw new Error('de film staat er nog');return {vraag,dicht:$('#sheet').hidden,toast:txt($('#toast'))}`);
await stap('sluit8', `click('.scrim');await w(600);const q=$('#q');q.value='';q.dispatchEvent(new Event('input',{bubbles:true}));return $('#sheet').hidden`);
await stap('snel-raten', `__kb.navigate('tab',{id:'zoek'});await w(500);const b=document.createElement('button');b.dataset.act='swipe';document.body.append(b);b.click();b.remove();await w(3500);const t=txt($('#swipe')).slice(0,200);click('[data-act="swno"]');await w(800);click('[data-act="swundo"]');await w(600);click('[data-act="swclose"]');await w(500);return {t,dicht:$('#swipe').hidden}`);
await stap('aanrader', `__kb.navigate('tab',{id:'browse'});await w(300);click('[data-act="suggest"]');await w(4000);const t=!$('#sheet').hidden&&!!$('#panel .pickhead');click('.scrim');await w(600);return t`);
await stap('kiezen-kijklijst', `__kb.navigate('tab',{id:'kijk'});await w(500);click('#panel [data-act="kijkMenu"]');await w(700);const menu=txt($('#panel .lmenu'));click('#panel [data-act="lijstKies"]');await w(900);const t=txt($('#panel #lnaam')),helder=document.querySelectorAll('#panel .affk.gekozen').length;if(helder!==1)throw new Error('kies er een: '+helder+' films helder');click('.scrim');await w(600);return {menu,helder,knoppen:t.split('\\n').slice(-2)}`);
await stap('eind', `const e=__kb.store.exportAll();return {films:e.films.length,logs:e.films.reduce((n,d)=>n+d.logs.length,0),watch:e.films.filter(d=>d.watch).length,lijsten:e.lijsten.map(l=>l.name+':'+l.items.length),diensten:e.diensten.length,mensen:e.mensen.length}`);
await stap('wissen', `__kb.navigate('tab',{id:'profiel'});await w(400);if(!click('#tset'))throw new Error('geen knop Instellingen');await w(800);click('[data-instel="films"]');await w(700);click('[data-act="opnieuwBeginnen"]');await w(700);click('[data-act="wipe"]');await w(700);const b=txt($('[data-act="wipe"]'));click('[data-act="wipe"]');await w(1200);const e=__kb.store.exportAll();if(e.films.length)throw new Error('wissen: er staan nog '+e.films.length+' films');return {knop:b,toast:txt($('#toast')),films:e.films.length,lijsten:e.lijsten.length,rijen:txt($('#panel')).slice(0,160)}`);
// kb-tabbladen telt niet mee: dat is geen gegeven, maar een los merkteken waaraan andere tabbladen zien dat er iets veranderde (core/store/tabbladen.js)
await stap('wissen-opslag', `const db=await new Promise(r=>{const q=indexedDB.open('kijkboek');q.onsuccess=()=>r(q.result)});
  const n=s=>db.objectStoreNames.contains(s)?new Promise(r=>{const q=db.transaction(s).objectStore(s).count();q.onsuccess=()=>r(q.result)}):'-';
  const o={kb:Object.keys(localStorage).filter(k=>/^kb3?-/.test(k)&&k!=='kb-tabbladen').sort(),archief:await n('films'),films:await n('films_v3'),logs:await n('logs'),lijsten:await n('lists'),prefs:await n('prefs'),meta:(await n('meta'))>0};db.close();return o`);
out.attributen = await ev(`[...__attrs].sort()`);
out.fouten = errs;
writeFileSync(outFile, JSON.stringify(out, null, 1));
console.log('\nklaar:', Object.keys(out).length, 'stappen,', errs.length, 'fouten/waarschuwingen');
errs.slice(0, 15).forEach(e => console.log('  ' + e));
ch.kill(); process.exit(Object.values(out).some(u => /^EVAL-FOUT/.test(String(u))) ? 1 : 0);   // 1: er ging een stap mis
