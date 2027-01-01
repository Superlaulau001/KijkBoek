// Alle migraties en pgTAP-tests lokaal draaien, zonder Docker en zonder server: Postgres in WASM (PGlite), met de
// onderdelen van Supabase nagebootst die onze migraties gebruiken (tools/db-nieuw.mjs). Raakt geen enkel project.
//
// De twee pakketten horen niet in dit project. Zet ze eenmalig in een map erbuiten (bijvoorbeeld de kladmap):
//   mkdir -p <map> && cd <map> && npm init -y && npm install --prefer-offline @electric-sql/pglite@0.6.3 @electric-sql/pglite-pgtap@0.1.3
// Gebruik, vanuit de projectmap:
//   node tools/db-lokaal.mjs <map> [deel van een testnaam]
// Zonder testnaam: alle bestanden in supabase/tests/database. Daarna pas (met akkoord) het testproject: npm run db:test.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { controleer } from './contract.mjs';
import { nieuweDb } from './db-nieuw.mjs';

const [map, filter = ''] = process.argv.slice(2);
if (!map) { console.error('Gebruik: node tools/db-lokaal.mjs <map met node_modules> [deel van een testnaam]'); process.exit(1) }
const TESTS = 'supabase/tests/database';

let fout = false, totaal = 0;
for (const f of readdirSync(TESTS).filter(f => f.endsWith('.test.sql') && f.includes(filter)).sort()) {
  const sql = readFileSync(join(TESTS, f), 'utf8').replace(/ with schema extensions/g, '').replace(/rollback;\s*$/, 'commit;');
  // kijkt een test naar de live seintjes, dan moet hij ook goed gaan op een dag dat er op het testproject nog geen ruimte voor is (db-nieuw.mjs)
  for (const seintjes of sql.includes('realtime.messages') ? [true, false] : [true]) {
    const db = await nieuweDb(map, { pgtap: true, seintjes }), regels = [], naam = seintjes ? f : `${f}, zonder seintjes`;   // elke test krijgt zijn eigen
    try {
      for (const r of await db.exec(sql)) for (const rij of r.rows ?? []) for (const v of Object.values(rij)) if (typeof v === 'string') regels.push(...v.split('\n'));
    } catch (e) { console.log(`✗ ${naam}: fout: ${e.message}`); fout = true; await db.close(); continue }
    await db.close();
    const ok = regels.filter(r => /^ok \d+/.test(r)).length, mis = regels.filter(r => /^not ok \d+/.test(r));
    const plan = regels.find(r => /^1\.\.\d+/.test(r)), uitleg = regels.filter(r => r.startsWith('#'));
    const goed = !mis.length && !uitleg.length && !!plan;
    if (seintjes) totaal += ok; if (!goed) fout = true;
    console.log(`${goed ? '✓' : '✗'} ${naam}: ${ok} ok, ${mis.length} niet ok, plan ${plan || 'ontbreekt'}`);
    if (!goed) console.log([...mis, ...uitleg].join('\n'));
  }
}
if (!filter) { const db = await nieuweDb(map); if (await controleer(db)) fout = true; await db.close() }   // blijven de apps die al bij mensen staan werken?
console.log(fout ? 'Er ging iets mis.' : `Alles goed: ${totaal} tests.`);
process.exit(fout ? 1 : 0);
