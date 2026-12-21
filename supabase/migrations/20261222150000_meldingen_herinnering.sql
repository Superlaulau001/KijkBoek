-- Migratie 22 (fase 2, review ronde 2, punt 19): een dagelijkse herinnering aan de beheerder.
-- Tot nu toe ging er alleen een mail als iemand meldde. Bleef een melding liggen, of mislukte de mail, dan hoorde de
-- beheerder pas iets bij de volgende melding. Nu kijkt de database elke ochtend (pg_cron) of er iets ligt, en roept dan
-- de Edge Function meldingen-mail aan (pg_net). De functie beslist niets zelf: de database bepaalt of er gemaild wordt,
-- dus vaker aanroepen geeft nooit meer mail.
--
-- Geen geheimen nodig: de functie kent zijn eigen adres (SUPABASE_URL, door Supabase meegegeven) en schrijft het bij
-- zijn eerste aanroep in intern.instellingen (zet_project_url). De cron leest het daar. Zolang de functie nog nooit is
-- aangeroepen (dus nog nooit iemand meldde), doet de cron niets. Per project hoeft niemand iets in te vullen.
--
-- meldingen_herinnering_claim()        Alleen voor de Edge Function (service_role). Geeft alle open meldingen (soort,
--                                      en of hij nieuw is) als er iets ligt (zie ligt_er_iets) en er de afgelopen 23
--                                      uur geen herinnering ging; zet in dezelfde stap de tijd van de herinnering en
--                                      markeert nog niet gemailde meldingen als gemaild. Met hetzelfde slot als
--                                      meldingen_claim: twee aanroepen tegelijk geven één mail.
-- meldingen_herinnering_vrijgeven(ids) Mislukte de mail: tijd van de herinnering terug en de nieuwe weer 'te mailen'.
-- zet_project_url(url)                 Alleen voor de Edge Function: het eigen adres van het project.
-- herinner_beheerder()                 Voor de cron (niemand anders): roept de functie aan als er iets ligt.

create extension if not exists pg_net with schema extensions;

-- ---------- tabellen (alleen voor de server) ----------
create table intern.instellingen (
  sleutel    text primary key,
  waarde     text not null,
  updated_at timestamptz not null default pg_catalog.now(),
  constraint instellingen_sleutel check (sleutel in ('project_url')),
  constraint instellingen_url check (sleutel <> 'project_url' or waarde ~ '^https://[a-z0-9][a-z0-9.-]{0,200}$')
);
create table intern.mail_stand (
  id                  boolean primary key default true check (id),   -- precies één rij
  laatste_herinnering timestamptz
);
insert into intern.mail_stand default values;
alter table intern.instellingen enable row level security;
alter table intern.mail_stand enable row level security;
revoke all on table intern.instellingen, intern.mail_stand from public, anon, authenticated, service_role;

-- Ligt er iets voor de beheerder? Een open melding waarover al een dag geleden gemaild is (bleef liggen), of een open
-- melding van meer dan een uur oud waarover nog niet gemaild is (de mail mislukte, of de app kon de functie niet roepen).
create function intern.ligt_er_iets() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from intern.meldingen m where m.status = 'open'
                   and (m.gemaild_at <= pg_catalog.now() - interval '23 hours'
                        or (m.gemaild_at is null and m.created_at <= pg_catalog.now() - interval '1 hour')))
$$;

create function intern.meldingen_herinnering_claim()
returns table (id uuid, soort text, nieuw boolean)
language plpgsql security definer set search_path = '' as $$
declare
  vorige timestamptz;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('meldingen-mail', 0));
  select s.laatste_herinnering into vorige from intern.mail_stand s for update;
  if vorige > pg_catalog.now() - interval '23 hours' or not intern.ligt_er_iets() then return; end if;
  update intern.mail_stand set laatste_herinnering = pg_catalog.now();
  return query
    with nieuwe as (
      update intern.meldingen m set gemaild_at = pg_catalog.now()
      where m.status = 'open' and m.gemaild_at is null
      returning m.id
    )
    select m.id, m.soort, (m.id in (select n.id from nieuwe n))
    from intern.meldingen m where m.status = 'open'
    order by m.created_at
    limit 1000;
end $$;

create function intern.meldingen_herinnering_vrijgeven(ids uuid[]) returns int
language plpgsql security definer set search_path = '' as $$
declare
  n int;
begin
  update intern.mail_stand set laatste_herinnering = null;
  update intern.meldingen m set gemaild_at = null where m.id = any (ids) and m.status = 'open';
  get diagnostics n = row_count;
  return n;
end $$;

create function intern.zet_project_url(url text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if url is null or url !~ '^https://[a-z0-9][a-z0-9.-]{0,200}$' then raise exception 'url' using errcode = 'P0001'; end if;
  insert into intern.instellingen as i (sleutel, waarde) values ('project_url', url)
  on conflict (sleutel) do update set waarde = excluded.waarde, updated_at = pg_catalog.now()
  where i.waarde is distinct from excluded.waarde;
end $$;

-- Waar de cron naartoe belt (null: het adres is nog niet bekend).
create function intern.herinnering_url() returns text
language sql stable security definer set search_path = '' as $$
  select i.waarde || '/functions/v1/meldingen-mail' from intern.instellingen i where i.sleutel = 'project_url'
$$;

-- Voor de cron: alleen bellen als er iets ligt en het adres bekend is. → het nummer van het verzoek (pg_net), of null.
create function intern.herinner_beheerder() returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  url text := intern.herinnering_url();
begin
  if url is null or not intern.ligt_er_iets() then return null; end if;
  return net.http_post(url := url, body := '{"herinnering": true}'::jsonb,
                       headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
end $$;

-- ---------- doorgeefluiken (alleen wat de Edge Function aanroept) ----------
create function public.meldingen_herinnering_claim() returns table (id uuid, soort text, nieuw boolean)
language sql security invoker set search_path = '' as $$ select * from intern.meldingen_herinnering_claim() $$;
create function public.meldingen_herinnering_vrijgeven(ids uuid[]) returns int
language sql security invoker set search_path = '' as $$ select intern.meldingen_herinnering_vrijgeven(ids) $$;
create function public.zet_project_url(url text) returns void
language sql security invoker set search_path = '' as $$ select intern.zet_project_url(url) $$;

-- ---------- rechten ----------
revoke execute on function intern.ligt_er_iets(), intern.meldingen_herinnering_claim(), intern.meldingen_herinnering_vrijgeven(uuid[]),
  intern.zet_project_url(text), intern.herinnering_url(), intern.herinner_beheerder() from public, anon, authenticated, service_role;
grant execute on function intern.meldingen_herinnering_claim(), intern.meldingen_herinnering_vrijgeven(uuid[]), intern.zet_project_url(text)
  to service_role;
revoke execute on function public.meldingen_herinnering_claim(), public.meldingen_herinnering_vrijgeven(uuid[]), public.zet_project_url(text)
  from public, anon, authenticated, service_role;
grant execute on function public.meldingen_herinnering_claim(), public.meldingen_herinnering_vrijgeven(uuid[]), public.zet_project_url(text)
  to service_role;

-- ---------- elke ochtend om 07:00 UTC (08:00 in de winter, 09:00 in de zomer in Nederland) ----------
select cron.schedule('kijkboek-herinnering', '0 7 * * *', $cron$ select intern.herinner_beheerder() $cron$);
