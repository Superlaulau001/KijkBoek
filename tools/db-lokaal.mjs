// Alle migraties en pgTAP-tests lokaal draaien, zonder Docker en zonder server: Postgres in WASM (PGlite), met de
// onderdelen van Supabase nagebootst die onze migraties gebruiken (auth, cron, net, realtime, storage). Raakt geen enkel project.
//
// De twee pakketten horen niet in dit project. Zet ze eenmalig in een map erbuiten (bijvoorbeeld de kladmap):
//   mkdir -p <map> && cd <map> && npm init -y && npm install --prefer-offline @electric-sql/pglite@0.6.3 @electric-sql/pglite-pgtap@0.1.3
// Gebruik, vanuit de projectmap:
//   node tools/db-lokaal.mjs <map> [deel van een testnaam]
// Zonder testnaam: alle bestanden in supabase/tests/database. Daarna pas (met akkoord) het testproject: npm run db:test.
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const [map, filter = ''] = process.argv.slice(2);
if (!map) { console.error('Gebruik: node tools/db-lokaal.mjs <map met node_modules> [deel van een testnaam]'); process.exit(1) }
const haal = createRequire(join(resolve(map), 'package.json'));
const { PGlite } = haal('@electric-sql/pglite'), { pgtap } = haal('@electric-sql/pglite-pgtap');
const MIGRATIES = 'supabase/migrations', TESTS = 'supabase/tests/database';

const NAGEBOOTST = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
grant usage on schema public to anon, authenticated, service_role;
-- zoals Supabase: nieuwe functies in public zijn vanzelf voor iedereen, dus een vergeten 'revoke … from anon' valt hier ook op
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
create schema auth; create schema extensions; create schema cron;
grant usage on schema auth to anon, authenticated, service_role;
grant usage on schema extensions to anon, authenticated, service_role;
create table auth.users (id uuid primary key, email text, created_at timestamptz, confirmation_sent_at timestamptz, email_confirmed_at timestamptz,
  phone_confirmed_at timestamptz, last_sign_in_at timestamptz, invited_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(nullif(current_setting('request.jwt.claims', true), '')::json->>'sub', '')::uuid $$;
create function auth.role() returns text language sql stable as $$
  select nullif(current_setting('request.jwt.claims', true), '')::json->>'role' $$;
grant execute on function auth.uid(), auth.role() to anon, authenticated, service_role;
create table cron.job (jobid bigserial, jobname text unique, schedule text, command text);
create table cron.job_run_details (runid bigserial, jobid bigint, command text, status text, start_time timestamptz, end_time timestamptz);
create function cron.schedule(a text, b text, c text) returns bigint language sql as $$
  insert into cron.job (jobname, schedule, command) values (a, b, c)
  on conflict (jobname) do update set schedule = excluded.schedule, command = excluded.command returning jobid $$;
create schema net;
create table net.http_request_queue (id bigserial primary key, method text, url text, headers jsonb, body bytea, timeout_milliseconds int);
create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds int default 5000)
  returns bigint language sql as $$
  insert into net.http_request_queue (method, url, headers, body, timeout_milliseconds)
  values ('POST', url, headers, convert_to(body::text, 'UTF8'), timeout_milliseconds) returning id $$;
create schema realtime; grant usage on schema realtime to anon, authenticated, service_role;
create table realtime.messages (topic text not null, extension text not null, payload jsonb, event text, private boolean default false,
  updated_at timestamp not null default now(), inserted_at timestamp not null default now(), id uuid not null default gen_random_uuid());
alter table realtime.messages enable row level security;
grant select, insert on realtime.messages to anon, authenticated;
create function realtime.topic() returns text language sql stable as $$ select nullif(current_setting('realtime.topic', true), '') $$;
grant execute on function realtime.topic() to anon, authenticated;
create function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql as $$
  insert into realtime.messages (payload, event, topic, private, extension) values (payload, event, topic, private, 'broadcast') $$;
create schema storage; grant usage on schema storage to anon, authenticated, service_role;
create table storage.buckets (id text primary key, name text not null unique, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets (id), name text, owner_id text,
  created_at timestamptz default now(), updated_at timestamptz default now(), metadata jsonb, unique (bucket_id, name));
alter table storage.buckets enable row level security; alter table storage.objects enable row level security;
grant all on storage.buckets, storage.objects to anon, authenticated, service_role;
`;

/** Een lege database met alle migraties erin (elke test krijgt zijn eigen). */
async function nieuweDb() {
  const db = new PGlite({ extensions: { pgtap } });
  await db.exec(NAGEBOOTST);
  for (const f of readdirSync(MIGRATIES).filter(f => f.endsWith('.sql')).sort()) {
    const sql = readFileSync(join(MIGRATIES, f), 'utf8').replace(/^create extension if not exists pg_(cron|net).*;$/gim, '');
    try { await db.exec(sql) } catch (e) { throw new Error(`${f}: ${e.message}`) }
  }
  return db;
}

let fout = false, totaal = 0;
for (const f of readdirSync(TESTS).filter(f => f.endsWith('.test.sql') && f.includes(filter)).sort()) {
  const db = await nieuweDb(), regels = [];
  const sql = readFileSync(join(TESTS, f), 'utf8').replace(/ with schema extensions/g, '').replace(/rollback;\s*$/, 'commit;');
  try {
    for (const r of await db.exec(sql)) for (const rij of r.rows ?? []) for (const v of Object.values(rij)) if (typeof v === 'string') regels.push(...v.split('\n'));
  } catch (e) { console.log(`✗ ${f}: fout: ${e.message}`); fout = true; await db.close(); continue }
  await db.close();
  const ok = regels.filter(r => /^ok \d+/.test(r)).length, mis = regels.filter(r => /^not ok \d+/.test(r));
  const plan = regels.find(r => /^1\.\.\d+/.test(r)), uitleg = regels.filter(r => r.startsWith('#'));
  const goed = !mis.length && !uitleg.length && !!plan;
  totaal += ok; if (!goed) fout = true;
  console.log(`${goed ? '✓' : '✗'} ${f}: ${ok} ok, ${mis.length} niet ok, plan ${plan || 'ontbreekt'}`);
  if (!goed) console.log([...mis, ...uitleg].join('\n'));
}
console.log(fout ? 'Er ging iets mis.' : `Alles goed: ${totaal} tests.`);
process.exit(fout ? 1 : 0);
