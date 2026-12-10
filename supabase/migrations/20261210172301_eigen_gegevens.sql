-- Migratie 1 (fase 1): de eigen gegevens van elke gebruiker. Zie docs/plan-fase1.md ('Tabellen', 'RLS per tabel', 'Sync').
-- Vier tabellen, één per lokale store (core/store): films, kijkbeurten, lijsten, voorkeuren.
-- Vertaling lokaal ↔ server: src/core/store/servervorm.js (zelfde kolommen en grenzen als hier).
--
-- Afspraken:
-- - RLS aan, per tabel uitgeschreven; alleen 'authenticated' krijgt rechten, 'anon' niets.
-- - updated_at zet de server (trigger, klok van de server): de klok van een toestel telt niet.
-- - user_id = default auth.uid(); de policies controleren dat het altijd de eigen user_id is.
-- - TMDB-gegevens worden niet bewaard (6-maandenregel): geen titel bij TMDB-films, in lijsten alleen titels van eigen
--   films, bij favoriete makers alleen het id. De checks hieronder dwingen dat af.
-- - Versturen gaat via sync_<tabel>(rijen): een botsing op key/naam werkt de bestaande rij bij (id blijft).
-- - Zacht verwijderd (deleted_at) en ouder dan 90 dagen: dagelijks echt weg (pg_cron).

-- ---------- hulpfuncties ----------

-- Servertijd bij elke insert/update. clock_timestamp: elke rij een eigen moment, ook binnen één transactie.
create or replace function public.zet_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := pg_catalog.clock_timestamp();
  return new;
end $$;

-- Grens per account (misbruik: één account mag de database niet vullen). Eén keer per insert-opdracht.
create or replace function public.controleer_grens() returns trigger
language plpgsql set search_path = '' as $$
declare
  grens bigint := tg_argv[0]::bigint;
  te_veel uuid;
begin
  execute pg_catalog.format(
    'select n.user_id from (select distinct user_id from nieuw) n
      where (select pg_catalog.count(*) from %I.%I t where t.user_id = n.user_id) > $1 limit 1',
    tg_table_schema, tg_table_name)
  into te_veel using grens;
  if te_veel is not null then
    raise exception 'Grens bereikt: maximaal % rijen in %', grens, tg_table_name using errcode = 'P0001';
  end if;
  return null;
end $$;

-- ---------- films ----------

create table public.films (
  id         uuid primary key,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  extra      jsonb not null default '{}'::jsonb,
  key        text not null,
  film_id    bigint not null,
  custom     boolean not null default false,
  t          text,
  rating     smallint,
  watch      boolean not null default false,
  watch_at   bigint,
  upd        bigint,
  fav        bigint,
  constraint films_key_uniek unique (user_id, key),
  constraint films_key_vorm check (key ~ '^m[0-9]+$'),
  constraint films_rating check (rating is null or (rating between 10 and 100 and rating % 2 = 0)),
  constraint films_t_lengte check (t is null or char_length(t) <= 300),
  constraint films_t_alleen_eigen check (custom or t is null),
  constraint films_extra check (jsonb_typeof(extra) = 'object' and pg_column_size(extra) <= 100000)
);
comment on table public.films is 'Eigen films per gebruiker (cijfer, kijklijst, favoriet). Titel alleen bij eigen films (TMDB-regel).';
create index films_sync on public.films (user_id, updated_at, id);

-- ---------- kijkbeurten ----------

create table public.kijkbeurten (
  id         uuid primary key,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  extra      jsonb not null default '{}'::jsonb,
  film_key   text not null,
  d          date,
  r          smallint,
  rev        text,
  at         bigint,
  constraint kijkbeurten_key_vorm check (film_key ~ '^m[0-9]+$'),
  constraint kijkbeurten_r check (r is null or (r between 10 and 100 and r % 2 = 0)),
  constraint kijkbeurten_rev check (rev is null or char_length(rev) <= 20000),
  constraint kijkbeurten_extra check (jsonb_typeof(extra) = 'object' and pg_column_size(extra) <= 100000)
);
comment on table public.kijkbeurten is 'Kijkbeurten (datum, cijfer, korte review); verwijzen naar de film via film_key.';
create index kijkbeurten_sync on public.kijkbeurten (user_id, updated_at, id);
create index kijkbeurten_film on public.kijkbeurten (user_id, film_key);

-- ---------- lijsten ----------

create table public.lijsten (
  id         uuid primary key,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  extra      jsonb not null default '{}'::jsonb,
  name       text not null,
  items      jsonb not null default '[]'::jsonb,
  at         bigint,
  upd        bigint,
  constraint lijsten_name check (char_length(name) between 1 and 200),
  constraint lijsten_items check (jsonb_typeof(items) = 'array' and pg_column_size(items) <= 1000000),
  -- titels alleen bij eigen films (id = tijdstempel in ms, vanaf 1e11); TMDB-titels niet bewaren
  constraint lijsten_geen_tmdb_titels check (not jsonb_path_exists(items, '$[*] ? (exists(@.t) && @.id < 100000000000)')),
  constraint lijsten_extra check (jsonb_typeof(extra) = 'object' and pg_column_size(extra) <= 100000)
);
comment on table public.lijsten is 'Eigen lijsten; items = [{id, at}] (titel alleen bij eigen films).';
create index lijsten_sync on public.lijsten (user_id, updated_at, id);

-- ---------- voorkeuren ----------

create table public.voorkeuren (
  id         uuid primary key,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  extra      jsonb not null default '{}'::jsonb,
  name       text not null,
  value      jsonb,
  constraint voorkeuren_naam_uniek unique (user_id, name),
  constraint voorkeuren_naam check (name in ('diensten', 'mensen', 'swipeNee', 'mascotte')),
  constraint voorkeuren_value check (value is null or pg_column_size(value) <= 1000000),
  -- favoriete makers: alleen id en datum, geen naam of foto (die komen van TMDB)
  constraint voorkeuren_mensen_alleen_id check (name <> 'mensen' or value is null or not jsonb_path_exists(value, '$[*] ? (exists(@.name) || exists(@.ph))')),
  constraint voorkeuren_extra check (jsonb_typeof(extra) = 'object' and pg_column_size(extra) <= 100000)
);
comment on table public.voorkeuren is 'Voorkeuren per gebruiker (diensten, favoriete makers als id, swipe-nee, maatje).';
create index voorkeuren_sync on public.voorkeuren (user_id, updated_at, id);

-- ---------- triggers: servertijd en grenzen ----------

create trigger films_updated_at       before insert or update on public.films       for each row execute function public.zet_updated_at();
create trigger kijkbeurten_updated_at before insert or update on public.kijkbeurten for each row execute function public.zet_updated_at();
create trigger lijsten_updated_at     before insert or update on public.lijsten     for each row execute function public.zet_updated_at();
create trigger voorkeuren_updated_at  before insert or update on public.voorkeuren  for each row execute function public.zet_updated_at();

create trigger films_grens       after insert on public.films       referencing new table as nieuw for each statement execute function public.controleer_grens('50000');
create trigger kijkbeurten_grens after insert on public.kijkbeurten referencing new table as nieuw for each statement execute function public.controleer_grens('200000');
create trigger lijsten_grens     after insert on public.lijsten     referencing new table as nieuw for each statement execute function public.controleer_grens('500');
create trigger voorkeuren_grens  after insert on public.voorkeuren  referencing new table as nieuw for each statement execute function public.controleer_grens('20');

-- ---------- rechten en RLS (per tabel uitgeschreven) ----------

alter table public.films enable row level security;
revoke all on table public.films from anon, authenticated;
grant select, insert, update, delete on table public.films to authenticated;
create policy films_lezen    on public.films for select to authenticated using ((select auth.uid()) = user_id);
create policy films_maken    on public.films for insert to authenticated with check ((select auth.uid()) = user_id);
create policy films_wijzigen on public.films for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy films_wissen   on public.films for delete to authenticated using ((select auth.uid()) = user_id);

alter table public.kijkbeurten enable row level security;
revoke all on table public.kijkbeurten from anon, authenticated;
grant select, insert, update, delete on table public.kijkbeurten to authenticated;
create policy kijkbeurten_lezen    on public.kijkbeurten for select to authenticated using ((select auth.uid()) = user_id);
create policy kijkbeurten_maken    on public.kijkbeurten for insert to authenticated with check ((select auth.uid()) = user_id);
create policy kijkbeurten_wijzigen on public.kijkbeurten for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy kijkbeurten_wissen   on public.kijkbeurten for delete to authenticated using ((select auth.uid()) = user_id);

alter table public.lijsten enable row level security;
revoke all on table public.lijsten from anon, authenticated;
grant select, insert, update, delete on table public.lijsten to authenticated;
create policy lijsten_lezen    on public.lijsten for select to authenticated using ((select auth.uid()) = user_id);
create policy lijsten_maken    on public.lijsten for insert to authenticated with check ((select auth.uid()) = user_id);
create policy lijsten_wijzigen on public.lijsten for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy lijsten_wissen   on public.lijsten for delete to authenticated using ((select auth.uid()) = user_id);

alter table public.voorkeuren enable row level security;
revoke all on table public.voorkeuren from anon, authenticated;
grant select, insert, update, delete on table public.voorkeuren to authenticated;
create policy voorkeuren_lezen    on public.voorkeuren for select to authenticated using ((select auth.uid()) = user_id);
create policy voorkeuren_maken    on public.voorkeuren for insert to authenticated with check ((select auth.uid()) = user_id);
create policy voorkeuren_wijzigen on public.voorkeuren for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy voorkeuren_wissen   on public.voorkeuren for delete to authenticated using ((select auth.uid()) = user_id);

-- ---------- versturen: sync_<tabel>(rijen jsonb) → de rijen zoals ze nu op de server staan ----------
-- security invoker: RLS geldt gewoon. user_id komt van auth.uid() (default), nooit uit de rijen.

create or replace function public.sync_films(rijen jsonb) returns setof public.films
language sql security invoker set search_path = '' as $$
  insert into public.films as f (id, created_at, deleted_at, extra, key, film_id, custom, t, rating, watch, watch_at, upd, fav)
  select r.id, coalesce(r.created_at, now()), r.deleted_at, coalesce(r.extra, '{}'::jsonb), r.key, r.film_id,
         coalesce(r.custom, false), r.t, r.rating, coalesce(r.watch, false), r.watch_at, r.upd, r.fav
    from jsonb_to_recordset(rijen) as r(id uuid, created_at timestamptz, deleted_at timestamptz, extra jsonb, key text,
         film_id bigint, custom boolean, t text, rating smallint, watch boolean, watch_at bigint, upd bigint, fav bigint)
  on conflict (user_id, key) do update set
    deleted_at = excluded.deleted_at, extra = excluded.extra, film_id = excluded.film_id, custom = excluded.custom,
    t = excluded.t, rating = excluded.rating, watch = excluded.watch, watch_at = excluded.watch_at, upd = excluded.upd, fav = excluded.fav
  returning f.*;
$$;

create or replace function public.sync_kijkbeurten(rijen jsonb) returns setof public.kijkbeurten
language sql security invoker set search_path = '' as $$
  insert into public.kijkbeurten as k (id, created_at, deleted_at, extra, film_key, d, r, rev, at)
  select r.id, coalesce(r.created_at, now()), r.deleted_at, coalesce(r.extra, '{}'::jsonb), r.film_key, r.d, r.r, r.rev, r.at
    from jsonb_to_recordset(rijen) as r(id uuid, created_at timestamptz, deleted_at timestamptz, extra jsonb, film_key text,
         d date, r smallint, rev text, at bigint)
  on conflict (id) do update set
    deleted_at = excluded.deleted_at, extra = excluded.extra, film_key = excluded.film_key, d = excluded.d,
    r = excluded.r, rev = excluded.rev, at = excluded.at
  returning k.*;
$$;

create or replace function public.sync_lijsten(rijen jsonb) returns setof public.lijsten
language sql security invoker set search_path = '' as $$
  insert into public.lijsten as l (id, created_at, deleted_at, extra, name, items, at, upd)
  select r.id, coalesce(r.created_at, now()), r.deleted_at, coalesce(r.extra, '{}'::jsonb), r.name, coalesce(r.items, '[]'::jsonb), r.at, r.upd
    from jsonb_to_recordset(rijen) as r(id uuid, created_at timestamptz, deleted_at timestamptz, extra jsonb, name text,
         items jsonb, at bigint, upd bigint)
  on conflict (id) do update set
    deleted_at = excluded.deleted_at, extra = excluded.extra, name = excluded.name, items = excluded.items, at = excluded.at, upd = excluded.upd
  returning l.*;
$$;

create or replace function public.sync_voorkeuren(rijen jsonb) returns setof public.voorkeuren
language sql security invoker set search_path = '' as $$
  insert into public.voorkeuren as v (id, created_at, deleted_at, extra, name, value)
  select r.id, coalesce(r.created_at, now()), r.deleted_at, coalesce(r.extra, '{}'::jsonb), r.name, r.value
    from jsonb_to_recordset(rijen) as r(id uuid, created_at timestamptz, deleted_at timestamptz, extra jsonb, name text, value jsonb)
  on conflict (user_id, name) do update set
    deleted_at = excluded.deleted_at, extra = excluded.extra, value = excluded.value
  returning v.*;
$$;

revoke execute on function public.sync_films(jsonb), public.sync_kijkbeurten(jsonb), public.sync_lijsten(jsonb), public.sync_voorkeuren(jsonb) from public, anon;
grant execute on function public.sync_films(jsonb), public.sync_kijkbeurten(jsonb), public.sync_lijsten(jsonb), public.sync_voorkeuren(jsonb) to authenticated;
-- hulpfuncties alleen voor triggers, niet via de API
revoke execute on function public.zet_updated_at(), public.controleer_grens() from public, anon, authenticated;

-- ---------- opruimen: zacht verwijderd en ouder dan 90 dagen, dagelijks om 03:17 (UTC) ----------

create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('kijkboek-tombstones', '17 3 * * *', $cron$
  delete from public.films       where deleted_at < now() - interval '90 days';
  delete from public.kijkbeurten where deleted_at < now() - interval '90 days';
  delete from public.lijsten     where deleted_at < now() - interval '90 days';
  delete from public.voorkeuren  where deleted_at < now() - interval '90 days';
$cron$);
