// Een lege Postgres op je eigen Mac met alle migraties van Fillem erin (PGlite: Postgres in WASM), met de onderdelen van Supabase nagebootst die onze
// migraties gebruiken (auth, cron, net, realtime, storage). Raakt geen enkel project. Voor tools/db-lokaal.mjs (de databasetests) en
// tools/backup-proef.mjs (backup maken en terugzetten). Welke pakketten er in de map moeten staan: zie db-lokaal.mjs.
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const MIGRATIES = 'supabase/migrations';
/** De bestanden met migraties, op volgorde. */
export const migraties = () => readdirSync(MIGRATIES).filter(f => f.endsWith('.sql')).sort();

const NAGEBOOTST = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
grant usage on schema public to anon, authenticated, service_role;
-- zoals Supabase: nieuwe functies in public zijn vanzelf voor iedereen, dus een vergeten 'revoke … from anon' valt hier ook op
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
create schema auth; create schema extensions; create schema cron;
grant usage on schema auth to anon, authenticated, service_role;
grant usage on schema extensions to anon, authenticated, service_role;
-- de accounttabellen hebben dezelfde kolommen als op Supabase (nagekeken op het testproject, 24 december 2026): de backup leest en vult ze
create type auth.factor_type as enum ('totp', 'webauthn', 'phone'); create type auth.factor_status as enum ('unverified', 'verified');
create table auth.users (instance_id uuid, id uuid primary key, aud varchar(255), role varchar(255), email varchar(255), encrypted_password varchar(255), email_confirmed_at timestamptz,
  invited_at timestamptz, confirmation_token varchar(255), confirmation_sent_at timestamptz, recovery_token varchar(255), recovery_sent_at timestamptz, email_change_token_new varchar(255),
  email_change varchar(255), email_change_sent_at timestamptz, last_sign_in_at timestamptz, raw_app_meta_data jsonb, raw_user_meta_data jsonb, is_super_admin boolean, created_at timestamptz,
  updated_at timestamptz, phone text unique, phone_confirmed_at timestamptz, phone_change text default '', phone_change_token varchar(255) default '', phone_change_sent_at timestamptz,
  confirmed_at timestamptz generated always as (least(email_confirmed_at, phone_confirmed_at)) stored, email_change_token_current varchar(255) default '', email_change_confirm_status smallint default 0,
  banned_until timestamptz, reauthentication_token varchar(255) default '', reauthentication_sent_at timestamptz, is_sso_user boolean not null default false, deleted_at timestamptz,
  is_anonymous boolean not null default false);
create table auth.identities (provider_id text not null, user_id uuid not null references auth.users (id) on delete cascade, identity_data jsonb not null, provider text not null,
  last_sign_in_at timestamptz, created_at timestamptz, updated_at timestamptz, email text generated always as (lower(identity_data ->> 'email')) stored,
  id uuid primary key default gen_random_uuid(), unique (provider_id, provider));
create table auth.sessions (id uuid primary key, user_id uuid not null references auth.users (id) on delete cascade, created_at timestamptz, updated_at timestamptz);
create table auth.mfa_factors (id uuid primary key, user_id uuid not null references auth.users (id) on delete cascade, friendly_name text, factor_type auth.factor_type not null,
  status auth.factor_status not null, created_at timestamptz not null, updated_at timestamptz not null, secret text, phone text, last_challenged_at timestamptz, web_authn_credential jsonb,
  web_authn_aaguid uuid, last_webauthn_challenge_data jsonb);
create table auth.webauthn_credentials (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users (id) on delete cascade, credential_id bytea not null,
  public_key bytea not null, attestation_type text not null default '', aaguid uuid, sign_count bigint not null default 0, transports jsonb not null default '[]', backup_eligible boolean not null default false,
  backed_up boolean not null default false, friendly_name text not null default '', created_at timestamptz not null default now(), updated_at timestamptz not null default now(), last_used_at timestamptz);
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

// Op Supabase is er pas ruimte voor de live seintjes van vandaag als iemand vandaag de live dienst gebruikte. Zo niet, dan mislukt het invoegen, en realtime.send slikt dat.
const ZONDER_SEINTJES = `
create function realtime.geen_dag() returns trigger language plpgsql as $$ begin
  raise exception 'no partition of relation "messages" found for row' using errcode = '23514'; end $$;
create trigger geen_dag before insert on realtime.messages for each row execute function realtime.geen_dag();
create or replace function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language plpgsql as $$ begin
  insert into realtime.messages (payload, event, topic, private, extension) values (payload, event, topic, private, 'broadcast');
exception when others then raise warning 'ErrorSendingBroadcastMessage: %', sqlerrm; end $$;`;

/** map: de map met node_modules. pgtap: ook het pakket voor de databasetests laden. seintjes: false = een dag waarop de live dienst nog niet gebruikt is.
 *  → een lege database met alle migraties erin */
export async function nieuweDb(map, { pgtap = false, seintjes = true } = {}) {
  const haal = createRequire(join(resolve(map), 'package.json')), { PGlite } = haal('@electric-sql/pglite');
  const db = new PGlite(pgtap ? { extensions: { pgtap: haal('@electric-sql/pglite-pgtap').pgtap } } : {});
  await db.exec(NAGEBOOTST);
  for (const f of migraties()) {
    const sql = readFileSync(join(MIGRATIES, f), 'utf8').replace(/^create extension if not exists pg_(cron|net).*;$/gim, '');
    try { await db.exec(sql) } catch (e) { throw new Error(`${f}: ${e.message}`) }
  }
  if (!seintjes) await db.exec(ZONDER_SEINTJES);
  return db;
}
