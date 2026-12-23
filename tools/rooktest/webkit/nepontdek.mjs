// Nagebootst antwoord van de serverfunctie ontdek() (migratie 25), gemaakt van het voorbeeld in features/ontdek/demo. Voor
// probeer.mjs --echt=ontdek en test/ontdek-echt.test.js. `dag` = vandaag; de datums tellen vanaf die dag.
import { readFileSync } from 'node:fs';
const demo = JSON.parse(readFileSync(new URL('../../../src/features/ontdek/demo/demo.json', import.meta.url), 'utf8'));
const plus = (dag, n) => { const d = new Date(dag + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) };
const tweetalig = x => (!x ? null : typeof x === 'string' ? { nl: x, en: x } : x);

export function nepOntdek(dag) {
  const ids = Object.keys(demo.makers), w = demo.week, maandag = plus(dag, -((new Date(dag + 'T12:00:00Z').getUTCDay() + 6) % 7));
  return {
    dag, week: { maandag, maker_id: w.maker, loopt: true }, klas: { jaar: +dag.slice(0, 4), maker_ids: [...ids].reverse() },   // de klas stuurt de server nog mee; de app gebruikt hem niet meer
    makers: ids.map(id => { const m = demo.makers[id]; return { id, voornaam: m.v, achternaam: m.a, leeftijd: m.oud, woonplaats: m.plaats, foto: id === w.maker ? 'makers/omslag.webp' : `makers/${id}.webp`, foto_klein: `makers/${id}.webp`,
      link: `https://${id}.example`, citaat: tweetalig(m.zegt), over: id === w.maker ? tweetalig(w.over) : null,
      vragen: id === w.maker ? w.vragen.map((q, i) => ({ vraag: tweetalig(q.v), antwoord: tweetalig(q.a), tmdb_id: i === 2 ? 603 : null })) : [] } }),
    films: ids.map(id => { const k = demo.makers[id].film, f = demo.films[k]; return { id: 'film-' + k, maker_id: id, titel: f.t, minuten: f.min, zin: tweetalig(f.zin), beeld: `films/${k}.webp`, link: null } }),
    huizen: demo.huizen.map(h => ({ id: h.id, naam: h.naam, plaats: h.plaats, stoelen: tweetalig(h.stoelen), zin: tweetalig(h.zin), kort: tweetalig(h.kort), aan: `huizen/${h.id}-aan.webp`, uit: `huizen/${h.id}-uit.webp`, link: `https://${h.id}.example` })),
    vertoningen: demo.huizen.map(h => ({ id: 'v-' + h.id, huis_id: h.id, film_id: 'film-' + demo.makers[h.maker].film, datum: plus(dag, h.over), tijd: h.tijd, link: `https://${h.id}.example/kaartjes`, erbij: tweetalig(h.erbij) }))
      .sort((a, b) => (a.datum + a.tijd < b.datum + b.tijd ? -1 : 1))
  };
}
/** Bij welk bestand hoort dit pad in de bak? */
export function nepBeeld(pad) {
  const [, map, naam] = /^(\w+)\/([\w-]+)\.webp$/.exec(pad) || [], D = '../../../src/features/ontdek/demo/beeld/', T = '../../../docs/ontwerp/ontdek/beeld/';
  const p = map === 'films' ? `${D}n-${naam}` : map === 'makers' ? D + (naam === 'omslag' ? 'm-omslag' : 'p-' + naam) : map === 'huizen' ? (naam.endsWith('-aan') ? `${D}s-${naam.slice(0, -4)}` : `${T}uit-${naam.slice(0, -4)}`) : null;
  return p && new URL(p + '.webp', import.meta.url);
}
