// Leest uit de broncode welke knoppen er zijn (registerActions en registerAttrs) en waar een account voor nodig is. Zo kan een test alle knoppen
// nalopen zonder de app te starten.
import { readFileSync, readdirSync } from 'node:fs';

/** Alles vanaf het haakje op plek i: → {eind, delen}: waar dat haakje weer dichtgaat, en de stukken ertussen (gescheiden door een komma op dit niveau). */
function binnen(s, i) {
  const delen = []; let begin = i + 1;
  for (let k = i, diep = 0; k < s.length; k++) {
    const c = s[k];
    if (c === '/' && s[k + 1] === '/') k = s.indexOf('\n', k);
    else if (c === '/' && s[k + 1] === '*') k = s.indexOf('*/', k) + 1;
    else if (c === '/' && /[(,=:[!&|?{};]\s*$/.test(s.slice(Math.max(0, k - 3), k))) { for (k++; s[k] !== '/'; k++) { if (s[k] === '\\') k++; else if (s[k] === '[') while (s[++k] !== ']') if (s[k] === '\\') k++ } }   // een regex
    else if (c === "'" || c === '"' || c === '`') { while (s[++k] !== c) if (s[k] === '\\') k++ }
    else if ('({['.includes(c)) diep++;
    else if (')}]'.includes(c)) { if (--diep === 0) { delen.push(s.slice(begin, k)); return { eind: k, delen: delen.filter(d => d.trim()) } } }
    else if (c === ',' && diep === 1) { delen.push(s.slice(begin, k)); begin = k + 1 }
  }
  throw new Error('Geen sluithaakje gevonden');
}
const zonderUitleg = s => s.replace(/^\s*(\/\*[\s\S]*?\*\/|\/\/[^\n]*\n)\s*/g, '');
const naamVan = deel => { let d = deel, vorig; do { vorig = d; d = zonderUitleg(d) } while (d !== vorig); return d.trim().match(/^(?:async\s+)?([\w$]+)/)[1] };

/** → [{bestand, naam, account, wacht, code}] van elke knop in src/. account = waarvoor, of null; wacht = laat hij zien dat hij op de server wacht; code = wat hij doet. */
export function alleKnoppen(map = new URL('../../src/', import.meta.url)) {
  const uit = [];
  for (const pad of readdirSync(map, { recursive: true }).filter(p => p.endsWith('.js') && p !== 'core/actions.js')) {
    const s = readFileSync(new URL(pad, map), 'utf8');
    for (const m of s.matchAll(/\bregister(?:Actions|Attrs)\((?=\{)/g)) {   // met een {, want anders is het een voorbeeld in een uitleg
      const [knoppen, opties = ''] = binnen(s, m.index + m[0].length - 1).delen, wat = opties.match(/account:\s*(?:'(\w+)'|(\{[^}]*\}))/) || [];
      const per = Object.fromEntries([...(wat[2] || '').matchAll(/(\w+):\s*'(\w+)'/g)].map(x => [x[1], x[2]])), wacht = /\bwacht:\s*\[([^\]]*)\]/.exec(opties)?.[1].match(/\w+/g) || [];
      for (const deel of binnen(knoppen, knoppen.indexOf('{')).delen) { const naam = naamVan(deel); uit.push({ bestand: pad, naam, account: wat[1] || per[naam] || null, wacht: wacht.includes(naam), code: deel }) }
    }
  }
  return uit;
}
