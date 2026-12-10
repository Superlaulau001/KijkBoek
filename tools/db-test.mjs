// npm run db:test: de pgTAP-tests (supabase/tests/database/*.test.sql) op het TESTPROJECT draaien, zonder Docker.
// `supabase test db --remote` heeft Docker nodig; daarom: elk testbestand via `supabase db query`, en aan het eind een
// bewuste fout met de tellers van pgTAP. Die fout draait de hele transactie terug: er blijft niets achter.
// Draait nooit op het echte project. Eerst eenmalig: npx supabase login.
import { readFileSync, readdirSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const TESTPROJECT = 'ozdkidllkamoddzpiedu';    // kijkboek-test (Frankfurt, gratis)
const ECHT = ['ksqfctahbxokhbykkuwu'];          // het echte project: hier nooit testen
const ref = process.argv[2] || TESTPROJECT;
if (ECHT.includes(ref)) { console.error('Weigert: dit is het echte project. Tests alleen op het testproject.'); process.exit(1) }

const MAP = 'supabase/tests/database';
const EIND = /select \* from finish\(\);\s*rollback;\s*$/;
const tellers = `reset role;
do $$ declare s text; begin
  select string_agg(label || '=' || value, ', ' order by label) into s from __tcache__;
  raise exception 'TAP-TELLERS %', s;
end $$;`;

const tmp = mkdtempSync(join(tmpdir(), 'kb-dbtest-'));
let fout = false;
try {
  for (const f of readdirSync(MAP).filter(f => f.endsWith('.test.sql')).sort()) {
    const sql = readFileSync(join(MAP, f), 'utf8');
    if (!EIND.test(sql)) { console.error(`${f}: moet eindigen met 'select * from finish(); rollback;'`); fout = true; continue }
    const pad = join(tmp, f); writeFileSync(pad, sql.replace(EIND, () => tellers));
    const r = spawnSync('npx', ['supabase', 'db', 'query', `--remote=${ref}`, '--yes', '-f', pad], { encoding: 'utf8' });
    const m = (r.stdout + r.stderr).match(/TAP-TELLERS curr_test=(\d+), failed=(\d+), plan=(\d+)/);
    if (!m) { console.error(`${f}: geen uitslag (fout vóór het einde?)\n${(r.stdout + r.stderr).slice(-800)}`); fout = true; continue }
    const [, gedaan, mislukt, plan] = m.map(Number);
    const ok = mislukt === 0 && gedaan === plan;
    console.log(`${ok ? '✓' : '✗'} ${f}: ${gedaan - mislukt} van ${plan} geslaagd${gedaan !== plan ? ` (${gedaan} uitgevoerd)` : ''}`);
    if (!ok) fout = true;
  }
} finally { rmSync(tmp, { recursive: true, force: true }) }
if (fout) { console.error('Niet alles geslaagd. Welke test faalt: draai het bestand in PGlite of bekijk de beschrijvingen in het testbestand.'); process.exit(1) }
