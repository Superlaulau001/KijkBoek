// bouw.mjs [letters]: bouwt de vijf Ontdek-pagina's, meet de hoogte, maakt een foto en controleert de basis.
import { writeFileSync, mkdirSync } from 'node:fs'; import { chrome } from './chrome.mjs'; import { bestand } from './basis.mjs'; import { helmet } from './blokken.mjs'; import { PL } from './plaatjes.mjs';
const S = new URL('..', import.meta.url).pathname, wil = process.argv.slice(2), OM = Object.fromEntries(Object.entries(PL).map(([n, id]) => [id, n])); for (const m of ['maat', 'proef', 'project', 'foto']) mkdirSync(S + m, { recursive: true });
const lokaal = s => s.replace(/\/_blob\/([\w-]+)/g, (_, id) => `../beeld/${OM[id]}.webp`);
export const doc = (P, h) => bestand(P.titel, helmet(P.extra || ''), P.html(), h).replace(/class Component[\s\S]*?\n}\n(?=<\/script>)/, () => P.logica() + '\n');
if (process.argv[1]?.endsWith('bouw.mjs')) {
  await Promise.all((wil.length ? wil : ['a', 'b', 'c', 'd', 'e']).map(async l => {
    const P = Object.values(await import(`./${l}.mjs`))[0], meld = [], c = await chrome({ breed: 390, hoog: 844, schaal: 2, mobiel: false, max: 60000 }); c.luister['Runtime.consoleAPICalled'] = m => { if (['error', 'warning'].includes(m.type)) meld.push(m.type + ': ' + m.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 260)) };
    const p = `${S}proef/${P.naam}.html`; writeFileSync(p, lokaal(doc(P, 844))); await c.ga('file://' + p, 700);
    const [h, b] = JSON.parse(await c.ev('JSON.stringify([document.documentElement.scrollHeight, document.documentElement.scrollWidth])')), H = P.vast || h, d = doc(P, H); writeFileSync(`${S}project/${P.naam}.dc.html`, d); writeFileSync(p, lokaal(d)); writeFileSync(`${S}maat/${P.naam}.txt`, String(H));
    await c.maat(390, H); await c.sleep(400); await c.foto(`${S}foto/${P.naam}.png`); const rest = await c.ev(`(document.body.innerText.match(/.{0,20}(\\{\\{|undefined|NaN|\\[object).{0,20}/)||[''])[0]`), kapot = await c.ev('[...document.images].filter(i=>!i.complete||!i.naturalWidth).length');
    console.log(P.naam, H, b > 390 ? 'TE BREED ' + b : '', rest ? 'RESTTEKST ' + rest : '', kapot ? 'KAPOTTE PLAATJES ' + kapot : '', Math.round(d.length / 1024) + ' KB', [...new Set(meld)].slice(0, 4).join(' | '), c.fouten.slice(0, 3).join(' | ')); c.sluit() })); process.exit(0);
}
