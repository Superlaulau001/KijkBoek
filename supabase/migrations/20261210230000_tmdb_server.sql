-- Migratie 3 (fase 1, stap 7): TMDB via de server. Zie docs/plan-fase1.md ('TMDB via de server', 'Uit de TMDB-check').
--
-- tmdb_cache   De centrale cache van de Edge Function tmdb. Alleen de functie (service role) leest en schrijft: RLS aan,
--              geen policies en geen GRANT voor anon/authenticated. De Security Advisor meldt dat als info; bewust.
--              Elke rij heeft geldig_tot (de functie kiest: filmdetails 120-150 dagen, met streaming 6 dagen, de rest
--              6 uur). Nooit langer dan 180 dagen (6-maandenregel van TMDB): de check en de dagelijkse cron bewaken dat.
-- app_vlaggen  Vlaggen op afstand: iedereen mag lezen (ook vóór het inloggen), schrijven alleen via een migratie of de
--              service role. Met de noodknop tmdbUit (alle TMDB-inhoud weg, ook tmdb_cache) en min_versie.
-- tmdb_teller  Hoeveel aanroepen per dag, om te meten (doel: onder 30 per gebruiker per dag). Alleen totalen per dag,
--              geen user_id of andere persoonsgegevens.

-- ---------- tmdb_cache ----------

create table public.tmdb_cache (
  sleutel    text primary key check (length(sleutel) between 1 and 1000),
  data       jsonb not null,
  at         timestamptz not null default now(),   -- wanneer de functie het bij TMDB ophaalde
  geldig_tot timestamptz not null,
  constraint tmdb_cache_max_180_dagen check (geldig_tot > at and geldig_tot <= at + interval '180 days')
);
create index tmdb_cache_geldig_tot on public.tmdb_cache (geldig_tot);

alter table public.tmdb_cache enable row level security;
revoke all on table public.tmdb_cache from anon, authenticated;
grant select, insert, update, delete on table public.tmdb_cache to service_role;

-- ---------- app_vlaggen ----------

create table public.app_vlaggen (
  naam   text primary key check (naam ~ '^[A-Za-z][A-Za-z0-9_]{0,40}$'),
  aan    boolean not null default false,
  waarde text check (waarde is null or length(waarde) <= 100),   -- bijv. de minimale versie '1.4.0'
  at     timestamptz not null default now()
);

alter table public.app_vlaggen enable row level security;
revoke all on table public.app_vlaggen from anon, authenticated;
grant select on table public.app_vlaggen to anon, authenticated;
grant select, insert, update, delete on table public.app_vlaggen to service_role;
create policy app_vlaggen_lezen on public.app_vlaggen for select to anon, authenticated using (true);

insert into public.app_vlaggen (naam, aan, waarde) values
  ('tmdbUit', false, null),      -- aan = de app doet niets meer met TMDB en wist alle TMDB-gegevens (TMDB-voorwaarden §1.D)
  ('min_versie', false, null);   -- aan = apps ouder dan waarde tonen 'Werk de app bij'

-- at bijwerken bij elke wijziging; gaat tmdbUit aan, dan meteen de hele centrale cache weg.
create or replace function public.app_vlag_gewijzigd() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.at := now();
  if new.naam = 'tmdbUit' and new.aan then
    delete from public.tmdb_cache;
  end if;
  return new;
end;
$$;
revoke execute on function public.app_vlag_gewijzigd() from public, anon, authenticated;
create trigger app_vlaggen_gewijzigd before insert or update on public.app_vlaggen
  for each row execute function public.app_vlag_gewijzigd();

-- ---------- tmdb_teller ----------

create table public.tmdb_teller (
  dag       date primary key default current_date,
  aanroepen bigint not null default 0,   -- aanroepen van de functie
  verzoeken bigint not null default 0,   -- TMDB-verzoeken daarin (een bundel telt er tot 20)
  uit_cache bigint not null default 0,   -- daarvan uit tmdb_cache
  naar_tmdb bigint not null default 0    -- daarvan echt bij TMDB opgehaald
);
alter table public.tmdb_teller enable row level security;
revoke all on table public.tmdb_teller from anon, authenticated;
grant select, insert, update on table public.tmdb_teller to service_role;

create or replace function public.tel_tmdb(p_verzoeken int, p_uit_cache int, p_naar_tmdb int) returns void
language sql security invoker set search_path = '' as $$
  insert into public.tmdb_teller as t (dag, aanroepen, verzoeken, uit_cache, naar_tmdb)
  values (current_date, 1, greatest(p_verzoeken, 0), greatest(p_uit_cache, 0), greatest(p_naar_tmdb, 0))
  on conflict (dag) do update set
    aanroepen = t.aanroepen + 1,
    verzoeken = t.verzoeken + excluded.verzoeken,
    uit_cache = t.uit_cache + excluded.uit_cache,
    naar_tmdb = t.naar_tmdb + excluded.naar_tmdb;
$$;
revoke execute on function public.tel_tmdb(int, int, int) from public, anon, authenticated;
grant execute on function public.tel_tmdb(int, int, int) to service_role;

-- ---------- opruimen: dagelijks om 03:27 (UTC) ----------
-- Verlopen cache weg (en wat ouder is dan 180 dagen, al kan dat door de check niet bestaan), tellers na ruim een jaar.

create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('kijkboek-tmdb-cache', '27 3 * * *', $cron$
  delete from public.tmdb_cache  where geldig_tot < now() or at < now() - interval '180 days';
  delete from public.tmdb_teller where dag < current_date - 400;
$cron$);
