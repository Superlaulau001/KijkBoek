// Twee tabbladen naast elkaar in WebKit, de motor van Safari: gaat er niets verloren, en werken ze elkaar bij? (docs/plan-website.md, stap 1)
// node tools/rooktest/webkit/twee.mjs <url van een dev-server>     duurt ongeveer 15 seconden; heeft Xcode nodig (swiftc). Exit 1 als er iets mis is.
// Zonder account en zonder netwerk naar buiten. Alle situaties, ook met een account en een telefoon ernaast, staan in ../tabbladen.mjs (Chrome).
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { HULP } from '../tabbladen-chrome.mjs';

const [url] = process.argv.slice(2); if (!url) { console.log('Gebruik: node tools/rooktest/webkit/twee.mjs http://localhost:5173/'); process.exit(1) }
const map = mkdtempSync((process.env.S || tmpdir()) + '/webkit-twee-'), stappen = [], moet = new Map();
const NAV = ['laad', 'herlaad', 'terug'], pre = 'const {w,$,click,tot,film,open,sheet,scherm,ster,toestel}=window.__r,{store}=window.__kb;';
/** Een stap in tabblad A of B. uitkomst: wat eruit moet komen (weglaten = maakt niet uit). */
const s = (wie, naam, code, uitkomst) => { stappen.push([wie, naam, NAV.includes(code) ? code : pre + code]); if (uitkomst !== undefined) moet.set(naam, uitkomst) };
const D = '2026-12-01', PAS = `click('.ftijd [data-kb-pas]');await tot(()=>$('#srow'));`, KLAAR = `await w(350);click('.finvoer [data-act="kbDicht"]');await w(250);`;
const kort = id => `const f=film(${id});return [f.cijfer,f.kijklijst,f.beurten.length]`, zet = (id, r) => `await store.films.put({key:'m${id}',id:${id},t:'F${id}',rating:${r},watch:false,logs:[{d:'${D}',r:${r},rev:'',at:1}],upd:1});`;

s('A', 'deze WebKit kent het kanaal en de sloten', `return [!!window.BroadcastChannel,!!navigator.locks]`, [true, true]);
s('A', '', zet(603, 40)); s('B', '', 'laad'); s('B', '', `await open(603)`);
s('A', '', `await open(603);${PAS}await ster(4.5);${KLAAR}`);
s('B', 'zelfde film: B laat het nieuwe cijfer vanzelf zien', `await tot(()=>scherm().sterren[0]==='4,5');click('#panel [data-act="watch"]');await w(200);return scherm().kijklijst`, 'true');
s('A', 'en A de kijklijst', `await tot(()=>scherm().kijklijst==='true');${kort(603)}`, [90, true, 1]);
s('A', '', `await open(604)`); s('B', '', `await open(604)`); s('A', '', `click('#panel [data-act="watch"]');await w(200)`);
s('B', 'zelfde nieuwe film', `click('[data-act="seen"]');await tot(()=>$('#srow'));await ster(4);click('[data-act="save"]');await tot(()=>film(604)?.beurten.length);${kort(604)}`, [80, false, 1]);
s('A', '', 'herlaad'); s('B', '', 'herlaad');
for (const t of ['A', 'B']) s(t, 'na verversen in ' + t, `return [603,604].map(id=>{const f=film(id);return [f.cijfer,f.kijklijst,f.beurten.length]})`, [[90, true, 1], [80, false, 1]]);
// allebei op hetzelfde moment beginnen, en pas daarna kijken
const klus = wat => `window.__klus=(async()=>{await w(localStorage.getItem('start')-Date.now());for(let k=1;k<=6;k++)for(let i=1;i<=6;i++){const d=store.films.get('m'+i);${wat};await store.films.put(d)}})();`;
s('A', '', `for(let i=1;i<=6;i++)await store.films.put({key:'m'+i,id:i,t:'F',rating:20,watch:false,logs:[{d:'${D}',r:20,rev:'',at:1}],upd:1});localStorage.setItem('start',Date.now()+900);${klus('d.logs[0].r=d.rating=20+k*10')}`);
s('B', '', `await tot(()=>film(6));${klus('d.watch=k%2===0')}await __klus`);
for (const t of ['A', 'B']) s(t, 'allebei tegelijk aan dezelfde films, gezien in ' + t, `await __klus;await w(300);return store.films.all().filter(d=>d.id<=6&&d.rating===80&&d.logs[0].r===80&&d.watch).length`, 6);
s('A', '', `store.omDeBeurt(()=>w(900)).then(()=>localStorage.setItem('klaar',Date.now()));await w(50)`);
s('B', 'om de beurt synchroniseren', `const v=await store.omDeBeurt(async()=>Date.now());await w(100);return v>=+localStorage.getItem('klaar')-5`, true);
s('B', '', `location.href='privacy.html'`); s('A', '', `await w(700);const d=store.films.get('m603');d.logs[0].r=d.rating=70;await store.films.put(d)`); s('B', '', 'terug');
s('B', 'terug met de vorige-knop', `await tot(()=>film(603)?.cijfer===70);${kort(603)}`, [70, true, 1]);
s('A', '', `await store.wisAlles()`); s('B', 'alles wissen in A: ook weg in B', `await tot(()=>!store.films.all().length);const o=await toestel();return o.films.length+o.logs.length`, 0);
for (const t of ['A', 'B']) s(t, 'geen fouten in ' + t, `return __fout.filter(x=>!/TMDB|Load failed|access control/i.test(x)).slice(0,5)`, []);

const init = `try{if(!localStorage.getItem('kb-vlaggen'))localStorage.setItem('kb-vlaggen',JSON.stringify({at:0,rijen:[{naam:'accounts',aan:false}]}))}catch(e){}
window.__fout=[];addEventListener('error',e=>__fout.push(e.message));addEventListener('unhandledrejection',e=>__fout.push('belofte: '+e.reason));for(const k of ['warn','error']){const was=console[k];console[k]=(...x)=>{__fout.push(k+': '+x.join(' '));was(...x)}}\n${HULP}`;
writeFileSync(map + '/init.js', init); writeFileSync(map + '/stappen.json', JSON.stringify(stappen));
let mis = 0;
try {
  execFileSync('swiftc', ['-O', new URL('twee.swift', import.meta.url).pathname, '-o', map + '/twee'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const r = spawnSync(map + '/twee', [url, map + '/init.js', map + '/stappen.json'], { encoding: 'utf8' }), uit = {};
  for (const regel of r.stdout.split('\n').filter(Boolean)) { const o = JSON.parse(regel); if (typeof o[''] === 'string') { mis++; console.log('MIS     een tussenstap: ' + o['']) } Object.assign(uit, o) }
  if (uit.fout) { mis++; console.log('MIS     ' + uit.fout) }
  for (const [naam, v] of moet) { const goed = JSON.stringify(uit[naam]) === JSON.stringify(v); if (!goed) mis++; console.log(goed ? 'goed    ' + naam : `MIS     ${naam}: ${JSON.stringify(uit[naam])}, verwacht ${JSON.stringify(v)}`) }
} finally { rmSync(map, { recursive: true, force: true }) }
console.log(mis ? `\n${mis} mis` : '\nalles goed'); process.exit(mis ? 1 : 0);
