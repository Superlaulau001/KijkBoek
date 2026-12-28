// Wat een app van de server mag verwachten: alle functies en tabellen die hij via de API kan gebruiken, met de namen erbij. Bij elke versie voor de
// App Store bewaren we dat in supabase/contract/<versie>.json. Daarna kijkt dit script of alles van elke bewaarde versie na onze migraties nog bestaat.
// Er mag wel iets bij komen: een kolom, een functie, of een extra gegeven dat je weg mag laten.
//
//   node tools/contract.mjs <map met pglite>             vergelijken (doet db-lokaal.mjs ook, als je alle tests draait)
//   node tools/contract.mjs <map met pglite> --bewaar    deze versie bewaren: één keer, vlak voor hij naar Apple gaat
//
// Gebruikt niemand een oude versie meer (min_versie staat hoger, en er zijn acht weken voorbij), dan mag zijn bestand weg. Zie docs/veilig-wijzigen.md.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { nieuweDb } from './db-nieuw.mjs';

export const PLEK = 'supabase/contract';

const FUNCTIES = `select p.proname as naam, pg_catalog.pg_get_function_result(p.oid) as terug, p.pronargdefaults as mag_weg,
    coalesce((select pg_catalog.json_agg(json_build_object('naam', coalesce(p.proargnames[i], ''), 'soort', pg_catalog.format_type(p.proargtypes[i - 1], null)) order by i)
      from generate_series(1, p.pronargs) i), '[]') as vraagt,
    coalesce((select pg_catalog.json_agg(json_build_object('naam', p.proargnames[i], 'soort', pg_catalog.format_type(p.proallargtypes[i], null)) order by i)
      from generate_series(1, coalesce(pg_catalog.array_length(p.proallargtypes, 1), 0)) i where p.proargmodes[i] in ('t', 'o', 'b')), '[]') as geeft,
    pg_catalog.has_function_privilege('anon', p.oid, 'execute') as anon
  from pg_catalog.pg_proc p where p.pronamespace = 'public'::regnamespace and pg_catalog.has_function_privilege('authenticated', p.oid, 'execute') order by 1, 2`;
const TABELLEN = `select c.relname as tabel, a.attname as naam, pg_catalog.format_type(a.atttypid, null) as soort, a.attnotnull and not a.atthasdef and a.attidentity = '' as verplicht,
    pg_catalog.array_to_string(array(select r from unnest(array['SELECT', 'INSERT', 'UPDATE']) r where pg_catalog.has_column_privilege('authenticated', c.oid, a.attnum, r)), ',') as mag
  from pg_catalog.pg_class c join pg_catalog.pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
  where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v', 'p') and pg_catalog.has_any_column_privilege('authenticated', c.oid, 'SELECT, INSERT, UPDATE') order by 1, 2`;

/** Lezen uit een database met alle migraties. → {functies: {naam: [vorm]}, tabellen: {tabel: {kolom: {soort, mag, verplicht}}}} */
export async function lees(db) {
  const functies = {}, tabellen = {};
  for (const f of (await db.query(FUNCTIES)).rows) {
    (functies[f.naam] ||= []).push({ vraagt: f.vraagt.map((v, i) => ({ ...v, magWeg: i >= f.vraagt.length - f.mag_weg })), geeft: f.geeft.length ? f.geeft : f.terug, anon: f.anon });
  }
  for (const k of (await db.query(TABELLEN)).rows) (tabellen[k.tabel] ||= {})[k.naam] = { soort: k.soort, mag: k.mag ? k.mag.split(',') : [], verplicht: k.verplicht };
  return { functies, tabellen };
}

/** Kan een app die `oud` verwacht deze ene functie nog gebruiken? → null, of wat er mis is */
function functieMis(oud, nieuw) {
  if (oud.anon && !nieuw.anon) return 'mag niet meer zonder account';
  for (const v of oud.vraagt) {
    const x = nieuw.vraagt.find(n => n.naam === v.naam);
    if (!x) return `kent '${v.naam}' niet meer`;
    if (x.soort !== v.soort) return `wil voor '${v.naam}' nu ${x.soort} in plaats van ${v.soort}`;
    if (v.magWeg && !x.magWeg) return `wil '${v.naam}' nu altijd hebben`;
  }
  const extra = nieuw.vraagt.find(n => !n.magWeg && !oud.vraagt.some(v => v.naam === n.naam));
  if (extra) return `wil nu ook '${extra.naam}' hebben`;
  if (typeof oud.geeft === 'string') return oud.geeft === nieuw.geeft ? null : `geeft ${typeof nieuw.geeft === 'string' ? nieuw.geeft : 'rijen'} terug in plaats van ${oud.geeft}`;
  for (const k of oud.geeft) {
    const x = Array.isArray(nieuw.geeft) && nieuw.geeft.find(n => n.naam === k.naam);
    if (!x) return `geeft '${k.naam}' niet meer terug`;
    if (x.soort !== k.soort) return `geeft '${k.naam}' terug als ${x.soort} in plaats van ${k.soort}`;
  }
  return null;
}

/** Wat mist een app die `oud` verwacht, als de server `nieuw` is? → [zinnen] */
export function vergelijk(oud, nieuw) {
  const mis = [];
  for (const [naam, vormen] of Object.entries(oud.functies)) {
    for (const v of vormen) {
      const nu = nieuw.functies[naam] || [], redenen = nu.map(n => functieMis(v, n));
      if (!nu.length) mis.push(`functie ${naam} is weg`); else if (!redenen.includes(null)) mis.push(`functie ${naam} ${redenen[0]}`);
    }
  }
  for (const [tabel, kolommen] of Object.entries(oud.tabellen)) {
    const nu = nieuw.tabellen[tabel];
    if (!nu) { mis.push(`tabel ${tabel} is weg`); continue }
    for (const [k, v] of Object.entries(kolommen)) {
      if (!nu[k]) mis.push(`${tabel}.${k} is weg`);
      else if (nu[k].soort !== v.soort) mis.push(`${tabel}.${k} is nu ${nu[k].soort} in plaats van ${v.soort}`);
      else for (const r of v.mag) if (!nu[k].mag.includes(r)) mis.push(`${tabel}.${k} mag je niet meer ${{ SELECT: 'lezen', INSERT: 'invullen', UPDATE: 'wijzigen' }[r]}`);
    }
    for (const [k, v] of Object.entries(nu)) if (v.verplicht && v.mag.includes('INSERT') && !kolommen[k]?.verplicht) mis.push(`${tabel}.${k} is nu verplicht`);
  }
  return mis;
}

/** Alle bewaarde versies vergelijken. → aantal dat mis is */
export async function controleer(db) {
  const versies = existsSync(PLEK) ? readdirSync(PLEK).filter(f => f.endsWith('.json')).sort() : [], nu = await lees(db);
  let n = 0;
  for (const f of versies) {
    const mis = vergelijk(JSON.parse(readFileSync(`${PLEK}/${f}`, 'utf8')), nu); n += mis.length;
    console.log(mis.length ? `✗ app ${f.slice(0, -5)} breekt:\n${mis.map(m => '    ' + m).join('\n')}` : `✓ app ${f.slice(0, -5)} blijft werken`);
  }
  if (!versies.length) console.log('Nog geen bewaarde app-versies om mee te vergelijken (supabase/contract).');
  return n;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const map = process.argv[2];
  if (!map || map.startsWith('--')) { console.error('Gebruik: node tools/contract.mjs <map met node_modules> [--bewaar]'); process.exit(1) }
  const db = await nieuweDb(map); let n;
  if (process.argv.includes('--bewaar')) {
    const { VERSION } = await import('../src/app.config.js'), pad = `${PLEK}/${VERSION}.json`;
    if (existsSync(pad)) { console.error(`${pad} is er al. Een versie bewaar je één keer.`); process.exit(1) }
    mkdirSync(PLEK, { recursive: true }); writeFileSync(pad, JSON.stringify(await lees(db), null, 1) + '\n'); console.log(`Bewaard: ${pad}`); n = 0;
  } else n = await controleer(db);
  await db.close(); process.exit(n ? 1 : 0);
}
