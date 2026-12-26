// De filmquiz beheren (features/quizbeheer, flags.quizBeheer) in een echte Chrome, met een nagebootste server die op elk moment van de week kan staan.
// node tools/rooktest/quizbeheer.mjs <url van een dev-server> [--alleen=<deel van een naam, of een paar met een komma>] [--foto=<map>] [--deel=1/2]
//   [--maat=telefoon,telefoon-klein,tablet,laptop] [--taal=en] [--letters=130]
// Exit 1 als een proef mislukt. --foto zet elk scherm op de foto. Alles in één keer past niet in de tijd: gebruik --deel of --alleen.
// De proeven staan in quizbeheer-proeven.mjs, quizbeheer-prijs.mjs en quizbeheer-plek.mjs. Er gaat niets naar Supabase, en de mensen en de films zijn verzonnen.
import { writeFileSync, mkdirSync } from 'node:fs';
import { startChrome, sleep } from './tabbladen-chrome.mjs';
import { foto as maakFoto, zetMaat } from './breed-schermen.mjs';
import { maakProeven } from './quizbeheer-proeven.mjs';
import { maakPrijs } from './quizbeheer-prijs.mjs';
import { maakPlek } from './quizbeheer-plek.mjs';

const args = process.argv.slice(2), url = args.find(a => !a.startsWith('--'));
const optie = (n, anders = '') => (args.find(a => a.startsWith(`--${n}=`)) || '').slice(n.length + 3) || anders;
if (!url) { console.log('Gebruik: node tools/rooktest/quizbeheer.mjs http://localhost:5173/'); process.exit(1) }
const alleen = optie('alleen').toLowerCase().split(','), fotos = optie('foto'), taal = optie('taal', 'nl'), letters = +optie('letters', 100);
const maten = optie('maat', 'telefoon').split(',');
if (fotos) mkdirSync(fotos, { recursive: true });
const { opstelling, sluit } = await startChrome(url);
setTimeout(() => { console.log('\nTOTALE TIMEOUT (150 s), gestopt.'); sluit().then(() => process.exit(1)) }, 150e3).unref();

const zelfde = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function gelijk(wat, echt, moet) { if (!zelfde(echt, moet)) throw new Error(`${wat}: ${JSON.stringify(echt)}, verwacht ${JSON.stringify(moet)}`) }
async function tot(t, wat, code, moet) {
  let nu; for (let i = 0; i < 120; i++) { nu = await t.ev(code); if (zelfde(nu, moet)) return; await sleep(50) } gelijk(wat, nu, moet);
}

/** In de pagina: loopt er iets over de rand, staat er een gat in de tekst, en is elke knop groot genoeg? → [pixels, tekst, knoppen], het liefst [0, '', []]. */
const PAST = `const p=$('#panel'),gat=/undefined|null|NaN|quizbeheer\\.|\\[object|\\{\\w+\\}/.exec(p.innerHTML.replace(/<img[^>]*>/g,''));
  const klein=e=>{const r=e.getBoundingClientRect(),na=getComputedStyle(e,'::after');   // een groter raakvlak zit soms in ::after
    const elders=e.matches('.switch input,.vo,.grab')||e.closest('.kopbalk')||(e.closest('label')&&!e.matches('label'));
    return r.width&&(r.height<43.5||r.width<43.5)&&!(na.content!=='none'&&na.position==='absolute')&&!elders};
  const knoppen=[...p.querySelectorAll('button,a,input,select,textarea,label.switch')];
  return [p.scrollWidth-p.clientWidth,gat?gat[0]:'',knoppen.filter(klein).map(e=>e.outerHTML.slice(0,90))]`;
/** Een foto van het scherm, en met heel van alles wat er nog onder staat. Kijkt ook of alles past. */
async function kijk(o, naam, { heel = false, past = true } = {}) {
  const { A } = o, bewaar = async nr => writeFileSync(`${fotos}/${o.maat}-${naam}${nr}.png`, await maakFoto(o, 'png'));
  if (fotos) await bewaar(''); else await sleep(300); if (past) gelijk(naam + ': past het?', await A.ev(PAST), [0, '', []]);
  if (!heel || !fotos) return;
  const [y, hoog] = await A.ev(`const p=$('#panel');return [p.clientHeight,p.scrollHeight]`), stap = y - 90;
  for (let i = 1; (i - 1) * stap < hoog - y - 4 && i < 7; i++) { await A.ev(`$('#panel').scrollTop=${i * stap};await w(80)`); await bewaar('-' + (i + 1)) }
  await A.ev(`$('#panel').scrollTop=0;await w(60)`);
}

const [deel, delen] = optie('deel', '1/1').split('/').map(Number), t0 = Date.now(); let mis = 0;
const rij = maten.flatMap(maat => [maakProeven, maakPrijs, maakPlek].flatMap(maak => maak({ kijk, gelijk, tot, taal })).map(p => ({ ...p, maat })))
  .filter((p, i) => alleen.some(a => p.naam.toLowerCase().includes(a)) && i % delen === deel - 1);
if (!rij.length) { console.log('Geen proef met die naam.'); await sluit(); process.exit(1) }
/** Eén proef, met een eigen profiel en een eigen server. */
async function doe(p) {
  let o = null; const begin = Date.now(), naam = `${p.naam}${maten.length > 1 ? ` (${p.maat})` : ''}`;
  try {
    o = await opstelling({ een: true, account: true, films: true, makers: p.server(), vlaggen: [{ naam: 'quizBeheer', aan: true, waarde: null }] });
    o.maat = p.maat; await zetMaat(o, p.maat); await o.A.ev(`(await import('/src/core/settings.js')).setSetting('taal','${taal}')`); await o.A.herlaad();
    if (letters !== 100) await o.A.ev(`document.documentElement.style.fontSize='${letters}%'`);
    await p.fn(o); const fouten = o.A.fouten.filter(x => !/Sync mislukt|offline|Failed to fetch|status of (?:500|404|400)/i.test(x));
    if (fouten.length) throw new Error('fouten in de console: ' + fouten.slice(0, 3).join(' | '));
    console.log(`goed    ${naam} (${((Date.now() - begin) / 1000).toFixed(1)} s)`);
  } catch (e) {
    mis++; console.log(`MIS     ${naam}\n        ${e.message}` + (o?.A.fouten.length ? `\n        console: ${o.A.fouten.slice(0, 3).join(' | ')}` : ''));
    if (o && fotos) await maakFoto(o, 'png').then(b => writeFileSync(`${fotos}/MIS-${naam.slice(0, 24).replace(/\W/g, '_')}.png`, b)).catch(() => {});
  }
  if (o) await o.weg();
}
await Promise.all(Array.from({ length: 3 }, async () => { while (rij.length) await doe(rij.shift()) }));
console.log(`\n${mis ? mis + ' proef/proeven mis.' : 'alles goed'} (${Math.round((Date.now() - t0) / 1000)} s)`); await sluit(); process.exit(mis ? 1 : 0);
