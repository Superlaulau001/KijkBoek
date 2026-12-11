// Maakt een grote nep-bibliotheek om de app mee te meten (veel films, lange lijsten): een backup (zoals features/dev die
// maakt) en een Letterboxd-export (losse CSV-bestanden, zoals features/import ze leest). Verzonnen kijkbeurten en cijfers;
// film-id's en titels van de populairste films uit het dagelijkse exportbestand van TMDB (openbaar, geen sleutel nodig;
// alleen in het geheugen, er wordt niets van bewaard). Dat zijn TMDB-gegevens: uitvoer alleen in backups/, nooit in git. De namen
// beginnen met 'rooktest-', dus npm run regels haalt ze na 180 dagen vanzelf weg (6-maandenregel).
//
//   node tools/rooktest/groot.mjs [aantal=3000] [map=backups]
//   → <map>/rooktest-groot-<aantal>.json             backup: <aantal> gekeken films (~1,2 kijkbeurt per film), kijklijst, 3 lijsten
//   → <map>/rooktest-groot-<aantal>-letterboxd.json  Letterboxd-export als {bestandsnaam: csv-tekst}: diary, ratings, watched,
//                                                     watchlist en reviews (zoals features/import/logic.js readFiles ze teruggeeft)
import { writeFileSync, mkdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const aantal = +(process.argv[2] || 3000), map = process.argv[3] || 'backups';

/** [[id, originele titel]] van de populairste films (zonder adult/video), uit het exportbestand van de laatste dagen. */
async function populairsteFilms(n) {
  const p = x => String(x).padStart(2, '0');
  for (let terug = 0; terug < 4; terug++) {
    const d = new Date(Date.now() - terug * 864e5), naam = `${p(d.getUTCMonth() + 1)}_${p(d.getUTCDate())}_${d.getUTCFullYear()}`;
    const r = await fetch(`https://files.tmdb.org/p/exports/movie_ids_${naam}.json.gz`); if (!r.ok) continue;
    const films = [];
    for (const regel of gunzipSync(Buffer.from(await r.arrayBuffer())).toString('utf8').split('\n')) {
      let x; try { x = JSON.parse(regel) } catch (e) { continue }
      if (!x.adult && !x.video && Number.isInteger(x.id) && x.original_title) films.push([x.id, String(x.original_title).slice(0, 300), +x.popularity || 0]);
    }
    return films.sort((a, b) => b[2] - a[2] || a[0] - b[0]).slice(0, n).map(([id, t]) => [id, t]);
  }
  throw new Error('geen exportbestand van TMDB gevonden (laatste 4 dagen)');
}
const films = await populairsteFilms(Math.ceil(aantal * 1.3));
if (films.length < aantal * 1.3) throw new Error('te weinig films in het exportbestand voor ' + aantal);

// vaste willekeur: elke keer dezelfde bibliotheek
let zaad = 20261211;
const rnd = () => { zaad = (zaad * 1664525 + 1013904223) >>> 0; return zaad / 2 ** 32 };
const kies = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const datum = () => { const j = kies(2012, 2026), m = kies(1, j === 2026 ? 12 : 12), d = kies(1, 28); return `${j}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` };
const cijfer = () => (rnd() < 0.12 ? null : kies(5, 50) * 2);   // 10–100 in stappen van 2, soms geen cijfer
const t0 = Date.parse('2026-12-01');

const gezien = films.slice(0, aantal), kijklijst = films.slice(aantal, aantal + Math.round(aantal / 6));
const docs = [];
for (const [id, t] of gezien) {
  const logs = [], n = rnd() < 0.15 ? kies(2, 4) : 1;
  for (let i = 0; i < n; i++) logs.push({ d: datum(), r: cijfer(), rev: rnd() < 0.04 ? 'Mooie film, nog eens kijken.' : '', at: t0 - kies(0, 4e9) });
  logs.sort((a, b) => a.d.localeCompare(b.d));
  const r = logs[logs.length - 1].r;
  docs.push({ key: 'm' + id, id, t, custom: false, rating: r, watch: false, logs, upd: t0 - kies(0, 4e9), ...(rnd() < 0.01 ? { fav: t0 - kies(0, 1e9) } : {}) });
}
for (const [id, t] of kijklijst) docs.push({ key: 'm' + id, id, t, custom: false, rating: null, watch: true, watchAt: t0 - kies(0, 4e9), logs: [], upd: t0 - kies(0, 4e9) });
const item = ([id, t]) => ({ id, t, at: t0 - kies(0, 4e9) });
const lijsten = [
  { id: 'groot-1', name: 'Alles van de jaren 90', items: gezien.slice(0, Math.min(1500, aantal)).map(item), at: t0, upd: t0 },
  { id: 'groot-2', name: 'Nog eens kijken', items: gezien.slice(100, 160).map(item), at: t0, upd: t0 },
  { id: 'groot-3', name: 'Top 10', items: gezien.slice(5, 15).map(item), at: t0, upd: t0 }
];
mkdirSync(map, { recursive: true });
writeFileSync(`${map}/rooktest-groot-${aantal}.json`, JSON.stringify({ app: 'KijkBoek', versie: 2, gemaakt: new Date(t0).toISOString(), films: docs, lijsten, diensten: [8, 337], mensen: [] }));

// Letterboxd: zelfde films, met een jaartal (Letterboxd zet 'Name' en 'Year' in elk bestand)
const jaar = id => 1960 + (id % 65);
const csv = (kop, rijen) => [kop.join(','), ...rijen.map(r => r.map(v => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : v).join(','))].join('\n');
const diary = [], ratings = [], watched = [], reviews = [];
for (const d of docs.filter(x => !x.watch)) {
  const naam = d.t, j = jaar(d.id), uri = 'https://boxd.it/' + d.id.toString(36);
  for (const l of d.logs) diary.push([l.d, naam, j, uri, l.r ? l.r / 20 : '', '', '', l.d]);
  if (d.rating) ratings.push([d.logs[0].d, naam, j, uri, d.rating / 20]);
  watched.push([d.logs[0].d, naam, j, uri]);
  const rv = d.logs.find(l => l.rev); if (rv) reviews.push([rv.d, naam, j, uri, rv.r ? rv.r / 20 : '', '', rv.rev, '', rv.d]);
}
const lb = `${map}/rooktest-groot-${aantal}-letterboxd.json`;
writeFileSync(lb, JSON.stringify({
  'diary.csv': csv(['Date', 'Name', 'Year', 'Letterboxd URI', 'Rating', 'Rewatch', 'Tags', 'Watched Date'], diary),
  'ratings.csv': csv(['Date', 'Name', 'Year', 'Letterboxd URI', 'Rating'], ratings),
  'watched.csv': csv(['Date', 'Name', 'Year', 'Letterboxd URI'], watched),
  'reviews.csv': csv(['Date', 'Name', 'Year', 'Letterboxd URI', 'Rating', 'Rewatch', 'Review', 'Tags', 'Watched Date'], reviews),
  'watchlist.csv': csv(['Date', 'Name', 'Year', 'Letterboxd URI'], docs.filter(x => x.watch).map(d => ['2026-01-01', d.t, jaar(d.id), 'https://boxd.it/' + d.id.toString(36)]))
}));
console.log(`${map}/rooktest-groot-${aantal}.json: ${docs.length} films (${aantal} gekeken, ${kijklijst.length} kijklijst), ${docs.reduce((s, d) => s + d.logs.length, 0)} kijkbeurten; Letterboxd: ${lb}`);
