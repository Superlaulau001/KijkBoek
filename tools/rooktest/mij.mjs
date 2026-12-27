// Over jou, bovenaan je profiel (features/profiel: mij*.js en uitsnede.js) in een echte Chrome: een foto uit een echt bestand kiezen, schuiven en knijpen, je naam en je zin.
// node tools/rooktest/mij.mjs <url van een dev-server> [--alleen=<deel van de naam>] [--foto=<map>]     Exit 1 als een proef mislukt. --foto zet elk scherm op de foto.
// Nagebootste Supabase en TMDB met verzonnen films: er gaat niets naar buiten. De foto's tekent de proef zelf: blauw, met een rood vlak als gezicht.
import { mkdtempSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { startChrome, sleep } from './tabbladen-chrome.mjs';
import { klaarzetten, zetMaat } from './breed-schermen.mjs';
import { gelijk, op, toets } from './plek.mjs';

const args = process.argv.slice(2), url = args.find(a => !a.startsWith('--')), optie = n => (args.find(a => a.startsWith(`--${n}=`)) || '').slice(n.length + 3), alleen = optie('alleen').toLowerCase(), foto = optie('foto');
if (!url) { console.log('Gebruik: node tools/rooktest/mij.mjs http://localhost:5173/'); process.exit(1) }
if (foto) mkdirSync(foto, { recursive: true });
const { opstelling, sluit } = await startChrome(url), map = mkdtempSync(tmpdir() + '/fillem-mij-');
setTimeout(() => { console.log('\nTOTALE TIMEOUT (150 s), gestopt.'); sluit().then(() => process.exit(1)) }, 150e3).unref();

async function tot(t, wat, code, moet) { let nu; for (let i = 0; i < 120; i++) { nu = await t.ev(code); if (JSON.stringify(nu) === JSON.stringify(moet)) return; await sleep(50) } gelijk(wat, nu, moet) }
const klopt = (wat, goed, nu) => { if (!goed) throw new Error(`${wat}: ${JSON.stringify(nu)}`) };
const VENSTER = `return (await import('/src/core/sheets.js')).stapel().map(d=>d.k).join()`, TOAST = `return $('#toast').textContent`, VELD = `return document.activeElement.id`;
const profiel = t => t.ev(`click('#tabs [data-tab="profiel"]:not(.merk)');await tot(()=>$('#v-profiel .mijfoto'))`), typ = (t, text) => t.doe('Input.insertText', { text });
const plaat = async (t, naam) => { if (!foto) return; await sleep(450); const { data } = await t.doe('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${foto}/${naam}.png`, Buffer.from(data, 'base64')) };
/** Een bestand kiezen, zoals iemand dat in de fotolijst van zijn telefoon doet. */
async function kies(t, bestand) {
  const { result } = await t.doe('Runtime.evaluate', { expression: `document.querySelector('#mij-bestand')` }); await t.doe('DOM.setFileInputFiles', { files: [bestand], objectId: result.objectId });
}
/** Een foto van b × h met het gezicht rond (gx, gy). gedraaid = zoals een iPhone hem bewaart: liggend, met 'draai mij rechtop' (EXIF 6) en waar hij is gemaakt. */
async function maakFoto(t, { b, h, gx, gy, r, gedraaid }) {
  const b64 = await t.ev(`const c=document.createElement('canvas'),x=c.getContext('2d');[c.width,c.height]=${gedraaid ? `[${h},${b}]` : `[${b},${h}]`};${gedraaid ? `x.translate(0,${b});x.rotate(-Math.PI/2);` : ''}
    x.fillStyle='rgb(40,90,160)';x.fillRect(0,0,${b},${h});x.fillStyle='rgb(220,30,30)';x.fillRect(${gx - r},${gy - r},${2 * r},${2 * r});return c.toDataURL('image/jpeg',.9).split(',')[1]`);
  let bytes = Buffer.from(b64, 'base64');
  if (gedraaid) bytes = Buffer.concat([bytes.subarray(0, 2), Buffer.from('ffe1002245786966000049492a000800000001001201030001000000060000000000000000', 'hex'), Buffer.from('fffe000e', 'hex'), Buffer.from('Geheime plek'), bytes.subarray(2)]);
  const pad = `${map}/${Math.random().toString(36).slice(2)}.jpg`; writeFileSync(pad, bytes); return pad;
}
const IPHONE = { b: 2400, h: 3200, gx: 1900, gy: 700, r: 260, gedraaid: true };
/** Wat er bewaard is: maat, soort, is het klein genoeg, wat staat er in het midden, en zit er nog iets in van waar de foto is gemaakt? */
const BEWAARD = `const f=store.prefs.get('profielfoto','');if(!f)return null;const i=new Image();i.src=f;await i.decode();const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;const x=c.getContext('2d');x.drawImage(i,0,0);
  const [r,,b]=x.getImageData(c.width/2,c.height/2,1,1).data;return [c.width,c.height,/^data:image\\/(webp|jpeg);/.test(f),f.length<=200000,r>b?'gezicht':'achtergrond',/Geheime plek/.test(atob(f.split(',')[1]))]`;
/** Waar het midden van het rondje is, hoe breed het is, en waar het gezicht nu staat (IPHONE). */
const PLEK = `const k=$('.mijrond').getBoundingClientRect(),i=$('.mijrond img').getBoundingClientRect();return {x:k.left+k.width/2,y:k.top+k.height/2,b:k.width,gx:i.left+i.width*${IPHONE.gx / IPHONE.b},gy:i.top+i.height*${IPHONE.gy / IPHONE.h},ib:i.width}`;
/** Elke tekst die buiten zijn knop of regel valt, of buiten het scherm. Teksten die er alleen voor VoiceOver staan (.vo) en rijen die je opzij schuift tellen niet. */
const BUITEN = `(p=>{const l=[],r=document.createRange(),w=document.createTreeWalker(p,4);for(let n;(n=w.nextNode());){const e=n.parentElement.closest('button,.pnaam b,label,p');if(!e?.offsetWidth||!n.data.trim()||n.parentElement.closest('.vo,.hscroll,.pto10'))continue;
  r.selectNodeContents(n);const a=r.getBoundingClientRect(),b=e.getBoundingClientRect();if(a.width&&(a.left<b.left-1||a.right>b.right+1||a.right>innerWidth||a.left<0)&&getComputedStyle(e).textOverflow!=='ellipsis')l.push(n.data.trim().slice(0,30))}return l})`;
const vingers = (t, type, ...p) => t.doe('Input.dispatchTouchEvent', { type, touchPoints: p.map(([x, y], id) => ({ x, y, id })) });
/** Slepen: van [x, y] over [dx, dy], in stapjes. */
async function sleep1(t, x, y, dx, dy) { await vingers(t, 'touchStart', [x, y]); for (let i = 1; i <= 8; i++) { await sleep(16); await vingers(t, 'touchMove', [x + dx * i / 8, y + dy * i / 8]) } await vingers(t, 'touchEnd'); await sleep(80) }

const proeven = [], proef = (naam, fn, { op = 'telefoon', taal = 'nl', vlaggen = [], tabs = false } = {}) => proeven.push({ naam, fn, op, taal, vlaggen, tabs });

proef('Een foto kiezen, knijpen, slepen en bewaren: hij staat meteen op je profiel', async ({ A, wereld }) => {
  await profiel(A); await plaat(A, 'profiel-leeg'); await A.ev(`window.__kies=0;$('#mij-bestand').addEventListener('click',e=>{e.preventDefault();window.__kies++});click('.mijfoto')`); gelijk('een tik op het lege rondje opent je foto\'s', await A.ev(`return [window.__kies,(await import('/src/core/sheets.js')).stapel().length]`), [1, 0]);
  await kies(A, await maakFoto(A, IPHONE)); await tot(A, 'het venster', VENSTER, 'mijfoto'); await sleep(450); gelijk('de foto staat rechtop', await A.ev(`const i=$('.mijrond img');return [i.naturalWidth,i.naturalHeight]`), [2400, 3200]);
  const p = await A.ev(PLEK); klopt('het rondje is gevuld', Math.abs(p.ib - p.b) < 1, p);
  await sleep1(A, p.x, p.y - 60, 0, 130); gelijk('omlaag slepen veegt het venster niet weg', await A.ev(VENSTER), 'mijfoto'); klopt('de bovenrand van de foto loopt niet het rondje in', Math.abs(await A.ev(`return $('.mijrond img').getBoundingClientRect().top-$('.mijrond').getBoundingClientRect().top`)) < 1);
  await vingers(A, 'touchStart', [p.x - 30, p.y], [p.x + 30, p.y]); for (let i = 1; i <= 10; i++) { await sleep(16); await vingers(A, 'touchMove', [p.x - 30 - 6 * i, p.y], [p.x + 30 + 6 * i, p.y]) } await vingers(A, 'touchEnd'); await sleep(80);
  const q = await A.ev(PLEK); klopt('knijpen: drie keer zo groot', Math.abs(q.ib / p.ib - 3) < .12, q.ib / p.ib); klopt('de schuif loopt mee', await A.ev(`return +$('#mij-grootte').value`) > .3);
  await sleep1(A, q.x, q.y, (q.x - q.gx) / 2, (q.y - q.gy) / 2); const h = await A.ev(PLEK); await sleep1(A, h.x, h.y, h.x - h.gx, h.y - h.gy); const r = await A.ev(PLEK); klopt('het gezicht volgde je vinger naar het midden', Math.hypot(r.gx - r.x, r.gy - r.y) < 3, r); await plaat(A, 'foto-goed');
  await A.ev(`click('[data-act="mijGoed"]')`); await tot(A, 'terug op je profiel', VENSTER, ''); await tot(A, 'meteen in beeld, zonder ergens heen te gaan', `return !!$('#v-profiel .mijfoto img[src^="data:image/"]')`, true); await plaat(A, 'profiel-foto');
  gelijk('bewaard', await A.ev(BEWAARD), [360, 360, true, true, 'gezicht', false]); await A.ev(`await store.syncNu()`); gelijk('de server kent hem nog niet, dus krijgt hem niet', wereld.verstuurd.filter(x => x.includes('profiel')), []);
  await A.herlaad(); await profiel(A); gelijk('na herladen staat hij er nog', await A.ev(BEWAARD), [360, 360, true, true, 'gezicht', false]);
});

proef('Je naam en je zin: de cursor staat klaar, Enter loopt door, en wat je typte blijft staan', async ({ A }) => {
  await profiel(A); gelijk('zonder naam vraagt de app erom', await A.ev(`return $('.pnaam .leeg').textContent`), 'Vul je naam in'); await A.ev(`click('.pnaam .leeg')`); await tot(A, 'cursor bij je naam', VELD, 'mij-naam'); await typ(A, 'Laura'); await toets(A, 'Enter'); await tot(A, 'door naar je zin', VELD, 'mij-zin');
  await typ(A, 'Altijd op rij 7, '.repeat(4)); gelijk('niet meer dan 40 tekens', await A.ev(`return [$('#mij-zin').value.length,$('#mij-tel').textContent]`), [40, '40/40']); await plaat(A, 'venster');
  await kies(A, await maakFoto(A, { b: 900, h: 1200, gx: 450, gy: 500, r: 200 })); await tot(A, 'tussendoor een foto', VENSTER, 'mij,mijfoto'); await A.ev(`click('[data-act="mijGoed"]')`); await tot(A, 'terug bij je zin', VENSTER, 'mij'); gelijk('wat je typte staat er nog', await A.ev(`return [$('#mij-naam').value,$('#mij-zin').value.length,!!$('.mijgroot img')]`), ['Laura', 40, true]);
  await A.ev(`const e=$('#mij-zin');e.focus();e.select()`); await typ(A, 'Altijd op rij 7'); await toets(A, 'Enter'); await tot(A, 'Enter bewaart', VENSTER, ''); const er = `return [$('.pnaam b')?.textContent,$('.mijzin').textContent]`; await tot(A, 'op je profiel', er, ['Laura', 'Altijd op rij 7']); await plaat(A, 'profiel-vol');
  await A.ev(`click('.mijzin')`); await tot(A, 'cursor bij je zin', VELD, 'mij-zin'); await typ(A, ' en 8'); gelijk('achteraan', await A.ev(`return $('#mij-zin').value`), 'Altijd op rij 7 en 8'); await A.ev(`(await import('/src/core/sheets.js')).back()`); await tot(A, 'terug zonder opslaan', VENSTER, ''); gelijk('niets veranderd', await A.ev(er), ['Laura', 'Altijd op rij 7']);
  await A.herlaad(); await profiel(A); gelijk('na herladen', await A.ev(er), ['Laura', 'Altijd op rij 7']); await A.ev(`click('.mijzin');await tot(()=>$('#mij-zin'));const e=$('#mij-zin');e.value='';e.dispatchEvent(new Event('input',{bubbles:true}));click('[data-act="mijOpslaan"]')`); await tot(A, 'leeg maken mag', er, ['Laura', 'Schrijf een zin over jezelf']);
});

// Zoals in de simulator (iPhone 17: 396 hoog, met de balk erboven). Het toetsenbord komt als het venster nog openschuift: ook dan moet het kloppen.
proef('Met het toetsenbord van een iPhone open staat het vak waarin je typt erboven, en er springt niets', async ({ A }) => {
  for (const [breed, hoog, bord] of [[402, 874, 396], [375, 667, 304], [320, 568, 296]]) for (const [knop, id] of [['.mijzin', 'mij-zin'], ['.pnaam .leeg', 'mij-naam']]) {
    await A.doe('Emulation.setDeviceMetricsOverride', { width: breed, height: hoog, deviceScaleFactor: 2, mobile: true }); await profiel(A); const wat = `${id} op ${breed} breed`;
    await A.ev(`Object.defineProperty(visualViewport,'height',{configurable:true,get:()=>innerHeight-(document.activeElement?.closest?.('#panel')&&document.activeElement.matches('input')?${bord}:0)});click('${knop}')`); await tot(A, wat, VELD, id);
    const nu = await A.ev(`await w(120);visualViewport.dispatchEvent(new Event('resize'));await w(700);const p=$('#panel'),stand=()=>[p.getBoundingClientRect().top,p.scrollTop,scrollY].join(),was=stand();let sprongen=0;
      for(let i=0;i<24;i++){await w(20);if(stand()!==was)sprongen++}const r=document.activeElement.getBoundingClientRect(),v=p.getBoundingClientRect();return {sprongen,erboven:Math.round(r.top-v.top),eronder:Math.round(innerHeight-${bord}-r.bottom),kop:Math.round($('#panel h3').getBoundingClientRect().top-v.top)}`);
    klopt(`${wat}: het hele vak is te zien en het venster staat stil`, !nu.sprongen && nu.erboven >= 0 && nu.eronder >= 0, nu); await plaat(A, `toetsenbord-${breed}-${id}`);
    await A.ev(`document.activeElement.blur();await w(200);(await import('/src/core/sheets.js')).closeSheet();delete visualViewport.height;visualViewport.dispatchEvent(new Event('resize'));await w(400)`);
  }
});

proef('Je foto weghalen: de app vraagt het eerst', async ({ A }) => {
  await profiel(A); await kies(A, await maakFoto(A, { b: 900, h: 900, gx: 450, gy: 450, r: 200 })); await tot(A, 'het venster', VENSTER, 'mijfoto'); await A.ev(`click('[data-act="mijGoed"]')`); await tot(A, 'op je profiel', `return !!$('.mijfoto img')`, true); await tot(A, 'dicht', VENSTER, '');
  await A.ev(`click('.mijfoto')`); await tot(A, 'met een foto opent een tik het venster', VENSTER, 'mij'); const knop = `return $('[data-act="mijFotoWeg"]')?.textContent??null`; await A.ev(`click('[data-act="mijFotoWeg"]')`); await tot(A, 'eerst een vraag', knop, 'Ja, haal hem weg'); klopt('nog niet weg', await A.ev(BEWAARD)); await sleep(700);   // een snelle dubbeltik telt niet als ja (core/actions.js)
  await A.ev(`click('[data-act="mijFotoWeg"]')`); await tot(A, 'dan pas weg', knop, null); gelijk('ook echt', await A.ev(`return [store.prefs.get('profielfoto',null),!!$('.mijgroot svg')]`), ['', true]); await A.ev(`(await import('/src/core/sheets.js')).back()`); await tot(A, 'het poppetje staat er weer', `return !!$('.mijfoto svg')&&!$('.mijfoto img')`, true);
});

proef('Een bestand dat geen foto is, en een foto die je toch niet neemt', async ({ A }) => {
  await profiel(A); const geen = map + '/geen.jpg'; writeFileSync(geen, 'dit is tekst'); await kies(A, geen); await tot(A, 'melding', TOAST, 'Die foto kan ik niet openen. Kies een andere.'); gelijk('geen venster', await A.ev(VENSTER), '');
  const goed = await maakFoto(A, { b: 700, h: 500, gx: 350, gy: 250, r: 100 }); for (let i = 0; i < 2; i++) { await kies(A, goed); await tot(A, 'dezelfde foto kan nog eens: ' + i, VENSTER, 'mijfoto'); await A.ev(`(await import('/src/core/sheets.js')).back()`); await tot(A, 'terug', VENSTER, '') } gelijk('niets bewaard', await A.ev(BEWAARD), null);
  await kies(A, await maakFoto(A, { b: 160, h: 120, gx: 80, gy: 60, r: 30 })); await tot(A, 'een heel kleine foto', VENSTER, 'mijfoto'); gelijk('die kan niet groter', await A.ev(`return !!$('#mij-grootte')`), false); await A.ev(`click('[data-act="mijGoed"]')`); await tot(A, 'maar mag wel', BEWAARD, [360, 360, true, true, 'gezicht', false]);
});

proef('Op een laptop: slepen met de muis, de pijltjes en de schuif', async ({ A }) => {
  await profiel(A); await kies(A, await maakFoto(A, { ...IPHONE, gedraaid: false })); await tot(A, 'het venster', VENSTER, 'mijfoto'); await sleep(450); const muis = (type, x, y) => A.doe('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
  await A.ev(`const e=$('#mij-grootte');e.value='.6';e.dispatchEvent(new Event('input',{bubbles:true}))`); const p = await A.ev(PLEK); await muis('mousePressed', p.x, p.y); for (let i = 1; i <= 5; i++) await muis('mouseMoved', p.x - 8 * i, p.y + 6 * i); await muis('mouseReleased', p.x - 40, p.y + 30); await muis('mouseMoved', p.x + 60, p.y);
  const q = await A.ev(PLEK); klopt('de foto ging met de muis mee, en stopt bij loslaten', Math.abs(q.gx - p.gx + 40) < 1.5 && Math.abs(q.gy - p.gy - 30) < 1.5, [p, q]);
  await A.ev(`$('.mijsnij').focus()`); await toets(A, 'ArrowRight', 39); await toets(A, 'ArrowUp', 38); const r = await A.ev(PLEK); klopt('pijltjes: de foto schuift de andere kant op', Math.abs(r.gx - q.gx + .04 * q.b) < 1.5 && Math.abs(r.gy - q.gy - .04 * q.b) < 1.5, [q, r]); await plaat(A, 'laptop-foto');
  await toets(A, 'Escape'); await tot(A, 'Escape: dicht, niets bewaard', VENSTER, ''); gelijk('niets', await A.ev(BEWAARD), null);
}, { op: 'laptop' });

proef('Bovenaan: Instellingen en Profiel aanpassen, elk met een eigen knop', async ({ A }) => {
  await profiel(A); await A.ev(`click('.pnaam #tset')`); await op(A, '/instellingen', 'settings'); await A.ev(`(await import('/src/core/sheets.js')).back()`); await op(A, '/profiel'); await A.ev(`click('.pnaam [data-act="mij"]')`); await tot(A, 'drie puntjes', VENSTER, 'mij');
  await A.ev(`click('#panel [data-act="kopkeuze"]')`); await tot(A, 'een andere filmfoto', VENSTER, 'mij,kopkeuze'); await A.ev(`click('.kkies [data-kop]')`); await tot(A, 'gekozen', VENSTER, 'mij'); klopt('de regel zegt welke', await A.ev(`return !/Automatisch/.test($('#panel [data-act="kopkeuze"] b').textContent)`));
});

proef('Nog niet op je account: uitloggen waarschuwt. Kent de server ze wel, dan staan ze ook op je andere toestel', async ({ A, T, wereld }) => {
  const zet = `const M=await import('/src/features/profiel/mij-logic.js');await M.zetWoorden({naam:'Laura',zin:'Altijd op rij 7'});await store.syncNu();return store.status().alleenHier`; gelijk('twee wachten', await A.ev(zet), 2);
  await A.ev(`await sheet({k:'settings'});click('[data-act="uitloggen"]')`); await tot(A, 'de waarschuwing', `return /je foto, je naam of je zin/.test($('#panel').textContent)`, true); await plaat(A, 'uitloggen'); gelijk('nog ingelogd', await A.ev(`return !!localStorage.getItem('kb-account')`), true);
  for (const t of [A, T]) await t.ev(`(await import('/src/flags.js')).flags.profielSync=true`); await A.ev(`await store.syncNu()`); gelijk('nu gaan ze mee', wereld.verstuurd.filter(x => x.includes('profiel')).sort(), ['voorkeuren:profielnaam', 'voorkeuren:profielzin']); await T.ev(`await store.syncNu()`); await profiel(T); await tot(T, 'op je telefoon', `return [$('.pnaam b')?.textContent,$('.mijzin').textContent]`, ['Laura', 'Altijd op rij 7']);
}, { tabs: true });

for (const [op, taal, breed] of [['telefoon', 'nl', 320], ['telefoon', 'en', 375], ['tablet', 'nl'], ['laptop', 'en']]) proef(`Alles past op het scherm (${op}${breed ? ' van ' + breed : ''}, ${taal})`, async ({ A }) => {
  if (breed) await A.doe('Emulation.setDeviceMetricsOverride', { width: breed, height: breed === 320 ? 568 : 667, deviceScaleFactor: 2, mobile: true });
  const past = async (wat, sel) => { await sleep(400); await plaat(A, `${op}-${breed || ''}${taal}-${wat}`); gelijk(wat, await A.ev(`const p=$('${sel}');return [document.documentElement.scrollWidth-innerWidth,p.scrollWidth-p.clientWidth,/undefined|null|NaN|profiel\\./.test(p.innerHTML.replace(/<img[^>]*>/g,'')),TEKSTEN(p)]`.replace('TEKSTEN', BUITEN)), [0, 0, false, []]) };
  await profiel(A); await past('leeg', '#v-profiel'); await A.ev(`click('.pnaam [data-act="mij"]')`); await past('venster-leeg', '#panel'); await A.ev(`(await import('/src/core/sheets.js')).back()`); await kies(A, await maakFoto(A, { b: 1500, h: 2000, gx: 750, gy: 700, r: 300 })); await tot(A, 'het venster', VENSTER, 'mijfoto'); await past('foto', '#panel');
  if (breed) gelijk('de knop staat meteen in beeld', await A.ev(`return $('[data-act="mijGoed"]').getBoundingClientRect().bottom<=innerHeight`), true);
  await A.ev(`click('[data-act="mijGoed"]')`); await tot(A, 'bewaard', VENSTER, ''); await A.ev(`const M=await import('/src/features/profiel/mij-logic.js');await M.zetWoorden({naam:'Wilhelmina van den Heuvel-Goudsblommen',zin:'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW'})`); await past('vol', '#v-profiel'); await A.ev(`click('.pnaam [data-act="mij"]')`); await past('venster-vol', '#panel');
}, { op, taal });

const rij = proeven.filter(p => p.naam.toLowerCase().includes(alleen)), t0 = Date.now(); let mis = 0;
async function doe(p) {
  let o = null; const begin = Date.now();
  try {
    o = await opstelling({ een: !p.tabs, telefoon: p.tabs, account: true, films: true, vlaggen: p.vlaggen }); await klaarzetten(o, p.op, p.taal); if (o.T) await zetMaat({ A: o.T }, 'telefoon'); await p.fn(o);
    const f = o.A.fouten.filter(x => !/Sync mislukt|offline|Failed to fetch|Foto openen mislukt/i.test(x)); if (f.length) throw new Error('fouten in de console: ' + f.slice(0, 3).join(' | '));
    console.log(`goed    ${p.naam} (${((Date.now() - begin) / 1000).toFixed(1)} s)`);
  } catch (e) { mis++; if (o && foto) await plaat(o.A, 'MIS-' + p.naam.slice(0, 20).replace(/\W/g, '_')).catch(() => {}); console.log(`MIS     ${p.naam}\n        ${e.message}` + (o?.A.fouten.length ? `\n        console: ${o.A.fouten.slice(0, 3).join(' | ')}` : '')) }
  if (o) await o.weg();
}
await Promise.all(Array.from({ length: 3 }, async () => { while (rij.length) await doe(rij.shift()) }));
console.log(`\n${mis ? mis + ' proef/proeven mis.' : 'alles goed'} (${Math.round((Date.now() - t0) / 1000)} s)`);
rmSync(map, { recursive: true, force: true }); await sluit(); process.exit(mis ? 1 : 0);
