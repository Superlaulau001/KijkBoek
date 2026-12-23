-- Migratie 28 (grote controle, december 2026): grenzen aan de eigen gegevens, en opruimen dat klopt. De app merkt hier niets van.
--
-- 1. Grens in bytes     Migratie 1 telde alleen rijen, en alleen bij het toevoegen. Met één verzoek op je eigen rijen kon je er toch honderden
--                       MB in zetten. Een volle database gaat op alleen-lezen: dan kan niemand meer iets bewaren. Nu telt ook hoeveel tekst
--                       er in staat, en ook bij wijzigen. Kleiner maken en weghalen mag altijd, ook boven de grens.
-- 2. extra ≤ 2.000      In `extra` zet de app hooguit een paar woorden (openbaarGekozen, kop). Zelfde grens in core/store/servervorm.js.
-- 3. Wissen en sturen   Was een brok films nog onderweg terwijl je op een ander toestel 'Alles wissen' koos, dan kwam het alsnog terug. De app
--                       zegt nu bij elk brok welk wissen hij kent (na_wissen in de eerste rij); is er intussen gewist, dan weigert de server
--                       het met GW001 en wist het toestel eerst zelf. Een oudere app stuurt na_wissen niet: daar verandert niets voor.
-- 4. Opruimen           Zacht verwijderde records gaan weg op servertijd (updated_at) in plaats van deleted_at, want dat is de klok van het
--                       toestel. Loopt die een jaar achter, dan was een verwijdering dezelfde nacht al opgeruimd en hield je iPad de film.
-- 5. Cache van TMDB     Elke 5 minuten (was elk uur) en met een maximum: vol = wat het eerst verloopt gaat het eerst weg. En staat de noodknop
--                       tmdbUit aan, dan ook weg wat een draaiende functie er in de minuut daarna nog bij zette.
-- 6. Logboek van cron   pg_cron ruimt zijn eigen logboek niet op.

-- ---------- 1. grens per account: rijen en bytes ----------
-- argumenten van de trigger: hoeveel rijen, hoeveel bytes, en wat er per rij geteld wordt (vaste tekst hieronder, nooit van een gebruiker)
create or replace function public.controleer_grens() returns trigger
language plpgsql set search_path = '' as $$
declare
  rijen bigint := tg_argv[0]::bigint;
  bytes bigint := tg_argv[1]::bigint;
  maat text := tg_argv[2];
  erbij bigint;
  te_veel uuid;
begin
  if tg_op = 'UPDATE' then
    execute pg_catalog.format(
      'select (select coalesce(pg_catalog.sum(%1$s), 0) from nieuw t) - (select coalesce(pg_catalog.sum(%1$s), 0) from oud t)', maat) into erbij;
    if erbij <= 0 then return null; end if;   -- niets groter geworden (bijna elke wijziging): klaar
  end if;
  execute pg_catalog.format(
    'select n.user_id from (select distinct user_id from nieuw) n
      cross join lateral (select pg_catalog.count(*) as aantal, coalesce(pg_catalog.sum(%s), 0) as omvang
                          from %I.%I t where t.user_id = n.user_id) x
      where x.aantal > $1 or x.omvang > $2 limit 1',
    maat, tg_table_schema, tg_table_name)
  into te_veel using rijen, bytes;
  if te_veel is not null then
    raise exception 'Grens bereikt: maximaal % rijen en % bytes in %', rijen, bytes, tg_table_name using errcode = 'P0001';
  end if;
  return null;
end $$;

-- voorkeuren krijgen geen trigger bij wijzigen: het zijn hooguit vier rijen van 1 MB
drop trigger films_grens on public.films;
drop trigger kijkbeurten_grens on public.kijkbeurten;
drop trigger lijsten_grens on public.lijsten;
drop trigger voorkeuren_grens on public.voorkeuren;

create trigger films_grens after insert on public.films
  referencing new table as nieuw for each statement execute function public.controleer_grens('50000', '5000000',
    'pg_catalog.pg_column_size(t.extra) + coalesce(pg_catalog.pg_column_size(t.t), 0)');
create trigger films_grens_wijzigen after update on public.films
  referencing old table as oud new table as nieuw for each statement execute function public.controleer_grens('50000', '5000000',
    'pg_catalog.pg_column_size(t.extra) + coalesce(pg_catalog.pg_column_size(t.t), 0)');

create trigger kijkbeurten_grens after insert on public.kijkbeurten
  referencing new table as nieuw for each statement execute function public.controleer_grens('200000', '30000000',
    'pg_catalog.pg_column_size(t.extra) + coalesce(pg_catalog.pg_column_size(t.rev), 0)');
create trigger kijkbeurten_grens_wijzigen after update on public.kijkbeurten
  referencing old table as oud new table as nieuw for each statement execute function public.controleer_grens('200000', '30000000',
    'pg_catalog.pg_column_size(t.extra) + coalesce(pg_catalog.pg_column_size(t.rev), 0)');

create trigger lijsten_grens after insert on public.lijsten
  referencing new table as nieuw for each statement execute function public.controleer_grens('500', '20000000',
    'pg_catalog.pg_column_size(t.extra) + pg_catalog.pg_column_size(t.items)');
create trigger lijsten_grens_wijzigen after update on public.lijsten
  referencing old table as oud new table as nieuw for each statement execute function public.controleer_grens('500', '20000000',
    'pg_catalog.pg_column_size(t.extra) + pg_catalog.pg_column_size(t.items)');

create trigger voorkeuren_grens after insert on public.voorkeuren
  referencing new table as nieuw for each statement execute function public.controleer_grens('20', '5000000',
    'pg_catalog.pg_column_size(t.extra) + coalesce(pg_catalog.pg_column_size(t.value), 0)');

-- ---------- 2. extra: hooguit 2.000 bytes ----------
-- Kijk vóór het pushen of er geen grotere staat: select max(pg_column_size(extra)) per tabel. Anders stopt de migratie hier (en verandert er niets).
alter table public.films       drop constraint films_extra,
  add constraint films_extra       check (jsonb_typeof(extra) = 'object' and pg_column_size(extra) <= 2000);
alter table public.kijkbeurten drop constraint kijkbeurten_extra,
  add constraint kijkbeurten_extra check (jsonb_typeof(extra) = 'object' and pg_column_size(extra) <= 2000);
alter table public.lijsten     drop constraint lijsten_extra,
  add constraint lijsten_extra     check (jsonb_typeof(extra) = 'object' and pg_column_size(extra) <= 2000);
alter table public.voorkeuren  drop constraint voorkeuren_extra,
  add constraint voorkeuren_extra  check (jsonb_typeof(extra) = 'object' and pg_column_size(extra) <= 2000);

-- ---------- 3. 'Alles wissen' en wat nog onderweg was ----------
-- Het slot: wie stuurt deelt het, wie wist heeft het alleen. Een brok komt dus helemaal vóór het wissen (en gaat mee weg) of helemaal erna (en
-- wordt geweigerd als het toestel dat wissen nog niet kende). plpgsql: na het slot kijkt hij met een verse blik naar gewist_op.
create function intern.niet_na_wissen(rijen jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  wie uuid := auth.uid();
begin
  if wie is null then return; end if;   -- niet ingelogd: RLS weigert het zelf
  perform pg_catalog.pg_advisory_xact_lock_shared(pg_catalog.hashtextextended('wissen:' || wie::text, 0));
  if (rijen->0 ? 'na_wissen') is not true then return; end if;   -- een oudere app, of geen rijen
  if coalesce(nullif(rijen->0->>'na_wissen', '')::timestamptz, '-infinity')
     < (select s.gewist_op from public.account_stand s where s.user_id = wie) then
    raise exception 'Intussen is alles gewist' using errcode = 'GW001';
  end if;
end $$;
revoke execute on function intern.niet_na_wissen(jsonb) from public, anon, authenticated, service_role;
grant execute on function intern.niet_na_wissen(jsonb) to authenticated;   -- sync_<tabel> draait als de gebruiker zelf (RLS)

create or replace function public.sync_films(rijen jsonb) returns setof public.films
language sql security invoker set search_path = '' as $$
  select intern.niet_na_wissen(rijen);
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
  select intern.niet_na_wissen(rijen);
  with invoer as (
    select r.* from jsonb_to_recordset(rijen) as r(id uuid, created_at timestamptz, deleted_at timestamptz, extra jsonb,
      film_key text, d date, r smallint, rev text, at bigint, openbaar boolean)
  )
  insert into public.kijkbeurten as k (id, created_at, deleted_at, extra, film_key, d, r, rev, at, openbaar)
  select i.id, coalesce(i.created_at, now()), i.deleted_at, coalesce(i.extra, '{}'::jsonb), i.film_key, i.d, i.r, i.rev, i.at,
         coalesce(i.openbaar, false)
    from invoer i
  on conflict (id) do update set
    deleted_at = excluded.deleted_at, extra = excluded.extra, film_key = excluded.film_key, d = excluded.d,
    r = excluded.r, rev = excluded.rev, at = excluded.at,
    openbaar = coalesce((select i2.openbaar from invoer i2 where i2.id = excluded.id), k.openbaar)
  returning k.*;
$$;

create or replace function public.sync_lijsten(rijen jsonb) returns setof public.lijsten
language sql security invoker set search_path = '' as $$
  select intern.niet_na_wissen(rijen);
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
  select intern.niet_na_wissen(rijen);
  insert into public.voorkeuren as v (id, created_at, deleted_at, extra, name, value)
  select r.id, coalesce(r.created_at, now()), r.deleted_at, coalesce(r.extra, '{}'::jsonb), r.name, r.value
    from jsonb_to_recordset(rijen) as r(id uuid, created_at timestamptz, deleted_at timestamptz, extra jsonb, name text, value jsonb)
  on conflict (user_id, name) do update set
    deleted_at = excluded.deleted_at, extra = excluded.extra, value = excluded.value
  returning v.*;
$$;

-- wis_alles (migratie 2): eerst het slot, dan pas het moment bepalen
create or replace function public.wis_alles() returns timestamptz
language plpgsql security invoker set search_path = '' as $$
declare
  wie uuid := auth.uid();
  moment timestamptz;
begin
  if wie is null then
    raise exception 'Niet ingelogd' using errcode = '42501';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('wissen:' || wie::text, 0));
  moment := pg_catalog.clock_timestamp();
  delete from public.kijkbeurten where user_id = wie;
  delete from public.films       where user_id = wie;
  delete from public.lijsten     where user_id = wie;
  delete from public.voorkeuren  where user_id = wie;
  insert into public.account_stand (user_id, gewist_op, updated_at) values (wie, moment, moment)
  on conflict (user_id) do update set gewist_op = excluded.gewist_op, updated_at = excluded.updated_at;
  return moment;
end $$;

-- ---------- 4. zacht verwijderd: 90 dagen op servertijd (de kleine indexen van migratie 6 gaan mee) ----------
drop index public.films_weg, public.kijkbeurten_weg, public.lijsten_weg, public.voorkeuren_weg;
create index films_weg       on public.films       (updated_at) where deleted_at is not null;
create index kijkbeurten_weg on public.kijkbeurten (updated_at) where deleted_at is not null;
create index lijsten_weg     on public.lijsten     (updated_at) where deleted_at is not null;
create index voorkeuren_weg  on public.voorkeuren  (updated_at) where deleted_at is not null;

select cron.schedule('kijkboek-tombstones', '17 3 * * *', $cron$
  delete from public.films       where deleted_at is not null and updated_at < now() - interval '90 days';
  delete from public.kijkbeurten where deleted_at is not null and updated_at < now() - interval '90 days';
  delete from public.lijsten     where deleted_at is not null and updated_at < now() - interval '90 days';
  delete from public.voorkeuren  where deleted_at is not null and updated_at < now() - interval '90 days';
$cron$);

-- ---------- 5. de cache van TMDB: vaker, met een maximum, en leeg zolang de noodknop aan staat ----------
-- hooguit: bytes (gegevens plus ongeveer 200 per rij voor de sleutel en de indexen). 120 MB past ruim in de gratis database van 500 MB.
-- Eerst kijken hoe groot de tabel op schijf is: dat kost niets, en meestal is het daarmee klaar.
create function intern.tmdb_cache_opruimen(hooguit bigint default 120000000) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if exists (select 1 from public.app_vlaggen v where v.naam = 'tmdbUit' and v.aan) then
    delete from public.tmdb_cache;
    return;
  end if;
  delete from public.tmdb_cache where geldig_tot < pg_catalog.now();
  if pg_catalog.pg_total_relation_size('public.tmdb_cache') > hooguit then
    delete from public.tmdb_cache where sleutel in (
      select x.sleutel from (
        select c.sleutel, pg_catalog.sum(200 + pg_catalog.pg_column_size(c.data)) over (order by c.geldig_tot desc, c.sleutel) as omvang
        from public.tmdb_cache c) x
      where x.omvang > hooguit);
  end if;
  delete from public.tmdb_teller where dag < current_date - 400;
end $$;
revoke execute on function intern.tmdb_cache_opruimen(bigint) from public, anon, authenticated, service_role;   -- alleen de cron (postgres)
select cron.schedule('kijkboek-tmdb-cache', '*/5 * * * *', 'select intern.tmdb_cache_opruimen()');

-- ---------- 6. het logboek van pg_cron: 14 dagen ----------
select cron.schedule('kijkboek-cron-logboek', '47 3 * * *', $cron$
  delete from cron.job_run_details where coalesce(end_time, start_time) < now() - interval '14 days';
$cron$);
