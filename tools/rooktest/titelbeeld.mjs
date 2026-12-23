// Is alles op het titelbeeld van Ontdek en van de makerpagina goed te lezen, en past het (docs/ontwerp/website/README.md, 'Ontdek')? Op een breed scherm staat
// daar een naam over de volle breedte met een citaat erboven, over een tekening of een echte foto heen. toegankelijk.mjs slaat zulke tekst over, want er ligt een
// plaatje onder. Daarom hier: het scherm op de foto zonder de letters, en dan per letterblok het beeldpunt eronder dat het minst afsteekt.
// node tools/rooktest/titelbeeld.mjs <url van een dev-server> [--alles] [--maten=1440x900,820x1180]
// De naam moet 3 op 1 halen (heel grote letters), de rest 4,5 op 1. Met het voorbeeld, en met echte inhoud in het moeilijkste geval: een spierwitte foto, met korte,
// lange en staartige namen en een te lang citaat. Duurt ongeveer een halve minuut. Exit 1 als er iets mis is.
import { startChrome } from './tabbladen-chrome.mjs';
import { MATEN, SCHERMEN, klaarzetten, naarScherm } from './breed-schermen.mjs';
import { nepOntdek } from './webkit/nepontdek.mjs';

const args = process.argv.slice(2), [url] = args.filter(a => !a.startsWith('--')), maten = (args.find(a => a.startsWith('--maten='))?.slice(8) || '700x1000,744x1133,820x1180,844x390,1024x700,1100x800,1280x680,1440x900,1920x1080,2560x1300').split(',');
if (!url) { console.log('Gebruik: node tools/rooktest/titelbeeld.mjs http://localhost:5173/'); process.exit(1) }
const LANG = 'Ik mocht de snackbar lenen tot vijf uur ’s ochtends en om half zes stond de eerste klant er alweer, die wilde een kroket en vroeg of wij ook van de televisie waren, dus nu zit hij in de film en vraagt hij elke week wanneer deel twee komt.';
const NAMEN = [['Bo', 'Tan'], ['Emma', 'Wammes'], ['Jip', 'Gijsberts'], ['Sebastiaan', 'van der Meulen'], ['Ayla', 'Demirci']];
const WIT = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1170" height="1755"><rect width="1170" height="1755" fill="#fff"/></svg>');

/** Echte inhoud klaarzetten, zoals de server hem zou geven, met een witte foto van de maker van de week. */
const ECHT = `(await import('/src/flags.js')).flags.ontdekNieuw=true;(await import('/src/core/cache.js')).cacheSet('kb-ontdek',{at:Date.now(),data:${JSON.stringify(nepOntdek(new Date().toLocaleDateString('sv-SE')))}});return 1`;
const naam = (v, a) => `const d=(await import('/src/core/gedeeld/ontdek.js')).bekendOntdek().data,x=d.makers.find(m=>m.id===d.week.maker_id);Object.assign(x,{voornaam:'${v}',achternaam:'${a}',citaat:{nl:${JSON.stringify(LANG)}}});
  if($('#sheet').hidden){const S=await import('/src/core/shell.js');S.markStale('ontdek');S.buildTab('ontdek')}else (await import('/src/core/sheets.js')).keepTop();document.querySelectorAll('.foto img').forEach(i=>{i.src='${WIT}'});await w(150);return 1`;
/** Waar staat wat, en maak daarna de letters onzichtbaar. van/tot = van de bovenkant van de hoogste letter tot de regel waar ze op staan. */
const waar = bak => `const f=$('${bak} .foto'),n=f.querySelector('.fotonaam'),z=f.querySelector('.fotozegt'),k=f.querySelector('.fotokop'),F=parseFloat(getComputedStyle(n).fontSize);
  const vak=e=>{if(!e?.getClientRects().length)return null;const g=document.createRange();g.selectNodeContents(e);const r=g.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom].map(Math.round)};
  const t=n.getBoundingClientRect().top,b=vak(n),stok=/[bdfhklÁÀÄÅÉÈËÖÜ]/.test(n.textContent)?-.04:.0475,r=f.getBoundingClientRect(),uit={foto:[r.left,r.right],wit:!!f.querySelector('.wit'),naam:[b[0],Math.round(t+stok*F),b[2],Math.round(t+.7475*F)],kop:vak(k.firstElementChild),nog:vak(k.lastElementChild),zegt:vak(z)};
  document.head.insertAdjacentHTML('beforeend','<style id="leeg">.fotokop,.fotokop *,.fotonaam,.fotozegt{color:transparent!important}.fotokop svg{opacity:0}</style>');return uit`;
/** Het laagste contrast in elk vak: witte letters, of donkerblauwe (--foto-inkt) op de tekening. */
const meet = (png, vakken) => `$('#leeg').remove();const i=await createImageBitmap(new Blob([Uint8Array.from(atob('${png}'),q=>q.charCodeAt(0))])),c=Object.assign(document.createElement('canvas'),{width:i.width,height:i.height}),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(i,0,0);
  const lin=v=>(v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4,L=(r,g,b)=>.2126*lin(r)+.7152*lin(g)+.0722*lin(b),inkt=L(5,10,46)+.05;
  return ${JSON.stringify(vakken)}.map(([x0,y0,x1,y1,wit])=>{const d=x.getImageData(x0,y0,Math.max(1,x1-x0),Math.max(1,y1-y0)).data;let min=99;for(let p=0;p<d.length;p+=4){const l=L(d[p],d[p+1],d[p+2])+.05,k=wit?1.05/l:l/inkt;if(k<min)min=k}return +min.toFixed(2)})`;

const { opstelling, sluit } = await startChrome(url), regels = [], wachtrij = maten.flatMap(m => [[m, false], [m, true]]), t0 = Date.now(); let mis = 0;
setTimeout(() => { console.log('\nTOTALE TIMEOUT (150 s), gestopt.'); sluit().then(() => process.exit(1)) }, 150e3).unref();
async function eenMaat([m, echt]) {
  const [width, height] = m.split('x').map(Number), o = await opstelling({ account: true, een: true, films: true }), { A } = o; MATEN[m] = [width, height, false];
  await klaarzetten(o, m); await A.doe('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }); if (echt) await A.ev(ECHT);
  for (const [scherm, bak] of [['ontdek', '#v-ontdek'], ['maker', '#panel']]) {
    await naarScherm(o, SCHERMEN.find(s => s[0] === scherm));
    for (const n of echt ? NAMEN : [null]) {
      if (n) await A.ev(naam(...n));
      const r = await A.ev(waar(bak)), { data } = await A.doe('Page.captureScreenshot', { format: 'png' }), vakken = Object.entries({ naam: r.naam, kop: r.kop, nog: r.nog, zegt: r.zegt }).filter(([, v]) => v);
      const c = await A.ev(meet(data, vakken.map(([k, v]) => [...v, k === 'naam' || r.wit]))), fout = vakken.flatMap(([k], i) => (c[i] < (k === 'naam' ? 3 : 4.5) ? [`${k} steekt te weinig af: ${c[i]}`] : []));
      if (r.naam[0] < r.foto[0] || r.naam[2] > r.foto[1] - 8) fout.push('de naam past niet'); if (r.zegt && r.zegt[3] > r.naam[1] - 4) fout.push('het citaat raakt de naam');
      if (fout.length) mis++; if (fout.length || args.includes('--alles')) regels.push(`${fout.length ? 'MIS ' : 'goed'} ${m} ${scherm}, ${n ? n.join(' ') + ' op een witte foto' : 'voorbeeld'}: ${vakken.map(([k], i) => `${k} ${c[i]}`).join(', ')}${fout.length ? '\n      ' + fout.join('; ') : ''}`);
    }
  }
  if (A.fouten.length) { mis++; regels.push(`MIS  ${m}: fouten in de console: ${[...new Set(A.fouten)].slice(0, 3).join(' | ')}`) }
  await o.weg();
}
await Promise.all(Array.from({ length: 5 }, async () => { while (wachtrij.length) { const w = wachtrij.shift(); try { await eenMaat(w) } catch (e) { mis++; regels.push(`MIS  ${w[0]}: ${e.message}`) } } }));
if (regels.length) console.log(regels.sort((a, b) => a.slice(5).localeCompare(b.slice(5), 'nl', { numeric: true })).join('\n'));
console.log(`${mis ? mis + ' mis' : `alles goed: ${maten.length} maten, ${NAMEN.length + 1} namen, twee schermen`} (${Math.round((Date.now() - t0) / 1000)} s)`); await sluit(); process.exit(mis ? 1 : 0);
