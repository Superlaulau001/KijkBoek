-- Migratie 34: elke nacht een versleutelde kopie van de server (docs/plan-backup.md).
-- De Edge Function backup maakt de kopie en zet hem bij Cloudflare. De database beslist: of er vannacht nog een kopie nodig is, wanneer er
-- weer geprobeerd mag worden, en wanneer er een mail uitgaat. Wie de functie aanroept, en hoe vaak, maakt dus niet uit.
--
-- Een 'nacht' loopt van 04:00 tot 04:00 UTC, en heet naar de dag waarop hij eindigt. Dus een kopie van 25 december om 05:10 UTC is van de
-- nacht van 25 december, en een kopie die pas die middag lukt ook.
--
-- backup_claim()               Alleen voor de Edge Function. Geeft een poging terug, of niets: er is vannacht al een goede kopie, of er
--                              begon minder dan een half uur geleden al een poging.
-- backup_klaar(id, gegevens)   De kopie staat bij Cloudflare en is teruggelezen: bewaar naam, grootte en controlegetal, om hem later mee
--                              te vergelijken. De aantallen accounts en films telt de database zelf.
-- backup_mislukt(id, code)     Waar het misging, in één woord. Nooit de foutmelding zelf: daar kunnen gegevens van mensen in staan.
-- backup_bericht_claim()       Alleen voor de Edge Function meldingen-mail: wat er te mailen valt (of null), en onthoudt dat het gemaild is.
-- backup_bericht_vrijgeven(s)  De mail mislukte: de volgende aanroep probeert het opnieuw.
-- backup_bel()                 Voor de cron (niemand anders): roept de functie aan als er vannacht nog geen kopie is.

create table intern.backups (
  id          uuid primary key default pg_catalog.gen_random_uuid(),
  nacht       date not null,
  begonnen_at timestamptz not null default pg_catalog.now(),
  klaar_at    timestamptz,               -- leeg: mislukt, gestopt of nog bezig
  fout        text,                      -- één woord: waar het misging
  naam        text,                      -- de bestandsnaam bij Cloudflare
  bytes       bigint,
  sha256      text,                      -- van het versleutelde bestand
  rijen       jsonb,                     -- aantal rijen per tabel
  migratie    text,                      -- de laatste migratie op dat moment
  slot        text,                      -- de laatste tekens van de openbare sleutel
  accounts    int,
  films       int,
  vol         boolean not null default false,   -- bijna te groot om in één keer te maken (de grens staat in de functie)
  constraint backups_fout check (fout ~ '^[a-z]{3,20}$'),
  constraint backups_klaar check (klaar_at is null or (fout is null and naam is not null and bytes > 0 and sha256 ~ '^[0-9a-f]{64}$'
    and pg_catalog.jsonb_typeof(rijen) = 'object' and migratie is not null and slot is not null and accounts is not null and films is not null))
);
create unique index backups_een_per_nacht on intern.backups (nacht) where klaar_at is not null;
alter table intern.backups enable row level security;
revoke all on table intern.backups from public, anon, authenticated, service_role;

alter table intern.mail_stand
  add column backup_nacht date,          -- de laatste nacht waarover een waarschuwing ging
  add column backup_maand date;          -- de laatste maand (de 1e) waarover 'alles gaat goed' ging

-- De nacht waarvoor er nu een kopie gemaakt mag worden.
create function intern.backup_nacht() returns date
language sql stable security definer set search_path = '' as $$
  select (pg_catalog.now() at time zone 'utc' - interval '4 hours')::date
$$;
-- De laatste nacht waarvan de kopie er nu hoort te zijn: de derde poging is om 06:10 UTC.
create function intern.backup_nacht_af() returns date
language sql stable security definer set search_path = '' as $$
  select (pg_catalog.now() at time zone 'utc' - interval '6 hours 30 minutes')::date
$$;

-- ---------- de kopie ----------
create function intern.backup_claim() returns table (id uuid, nacht date)
language plpgsql security definer set search_path = '' as $$
declare
  deze date := intern.backup_nacht();
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('backup', 0));
  if exists (select 1 from intern.backups b where b.nacht = deze and b.klaar_at is not null)
    or exists (select 1 from intern.backups b where b.begonnen_at > pg_catalog.now() - interval '30 minutes') then return; end if;
  delete from intern.backups b where b.begonnen_at < pg_catalog.now() - interval '400 days';
  return query insert into intern.backups as b (nacht) values (deze) returning b.id, b.nacht;
end $$;

create function intern.backup_klaar(claim uuid, gegevens jsonb) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update intern.backups b set klaar_at = pg_catalog.now(),
    naam = gegevens ->> 'naam', bytes = (gegevens ->> 'bytes')::bigint, sha256 = gegevens ->> 'sha256', rijen = gegevens -> 'rijen',
    migratie = gegevens ->> 'migratie', slot = gegevens ->> 'slot', vol = coalesce((gegevens ->> 'vol')::boolean, false),
    accounts = (select pg_catalog.count(*) from auth.users),
    films = (select pg_catalog.count(*) from public.films f where f.deleted_at is null)
  where b.id = claim and b.klaar_at is null and b.fout is null;
  return found;
end $$;

create function intern.backup_mislukt(claim uuid, code text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update intern.backups b set fout = code where b.id = claim and b.klaar_at is null and b.fout is null;
  return found;
end $$;

-- Voor de cron. → het nummer van het verzoek (pg_net), of null: het adres is nog niet bekend, of de kopie van vannacht is er al.
-- x-region: de functie draait dan altijd in Frankfurt, waar de database ook staat.
create function intern.backup_bel() returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  basis text := (select i.waarde from intern.instellingen i where i.sleutel = 'project_url');
begin
  if basis is null or exists (select 1 from intern.backups b where b.nacht = intern.backup_nacht() and b.klaar_at is not null) then return null; end if;
  return net.http_post(url := basis || '/functions/v1/backup', body := '{}'::jsonb,
                       headers := '{"Content-Type": "application/json", "x-region": "eu-central-1"}'::jsonb, timeout_milliseconds := 150000);
end $$;

-- ---------- de mail ----------
-- Wat er nu te mailen valt, of null. Kijkt pas mee vanaf de eerste poging: anders komt er een waarschuwing vóórdat alles is ingesteld.
-- soort 'mis':   met redenen: geen (geen kopie van vannacht), accounts en films (veel minder dan de vorige keer), slot (met een andere
--                sleutel op slot gedaan dan de vorige keer), vol (bijna te groot). Hooguit één per nacht.
-- soort 'maand': alles gaat goed, op de eerste goede ochtend van de maand. Blijft die uit, dan is er iets mis met de nachttaken of de mail.
create function intern.backup_bericht() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  deze     date := intern.backup_nacht_af();
  nu       intern.backups;
  vorige   intern.backups;
  poging   intern.backups;
  stand    intern.mail_stand;
  redenen  text[] := '{}';
  soort    text;
begin
  if not exists (select 1 from intern.backups b where b.nacht <= deze) then return null; end if;
  select * into stand from intern.mail_stand;
  select * into nu from intern.backups b where b.nacht = deze and b.klaar_at is not null;
  select * into vorige from intern.backups b where b.nacht < deze and b.klaar_at is not null order by b.nacht desc limit 1;
  if nu.id is null then
    redenen := array['geen'];
    select * into poging from intern.backups b where b.nacht = deze order by b.begonnen_at desc limit 1;
  else
    if vorige.accounts - nu.accounts >= 3 and nu.accounts < vorige.accounts * 0.8 then redenen := redenen || 'accounts'::text; end if;
    if vorige.films - nu.films >= 20 and nu.films < vorige.films * 0.8 then redenen := redenen || 'films'::text; end if;
    if nu.slot <> vorige.slot then redenen := redenen || 'slot'::text; end if;
    if nu.vol and not coalesce(vorige.vol, false) then redenen := redenen || 'vol'::text; end if;
  end if;

  if redenen <> '{}' then
    if stand.backup_nacht >= deze then return null; end if;   -- hierover ging al een mail
    soort := 'mis';
  elsif stand.backup_maand is null or stand.backup_maand < pg_catalog.date_trunc('month', deze::timestamp)::date then
    soort := 'maand';
  else
    return null;
  end if;
  return pg_catalog.jsonb_build_object('soort', soort, 'nacht', deze, 'redenen', redenen,
    'pogingen', (select pg_catalog.count(*) from intern.backups b where b.nacht = deze), 'fout', poging.fout,
    'nu', case when nu.id is not null then pg_catalog.jsonb_build_object('nacht', nu.nacht, 'bytes', nu.bytes, 'accounts', nu.accounts, 'films', nu.films) end,
    'vorige', case when vorige.id is not null then pg_catalog.jsonb_build_object('nacht', vorige.nacht, 'bytes', vorige.bytes, 'accounts', vorige.accounts, 'films', vorige.films) end,
    -- zoveel van de laatste 28 nachten lukten, of van zoveel als er al zijn: anders lijkt 4 van de 28 in de eerste week op een storing
    'gelukt', (select pg_catalog.count(*) from intern.backups b where b.klaar_at is not null and b.nacht > deze - 28 and b.nacht <= deze),
    'nachten', least(28, deze - (select min(b.nacht) from intern.backups b) + 1));
end $$;

create function intern.backup_bericht_claim() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  bericht jsonb;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('backup-mail', 0));
  bericht := intern.backup_bericht();
  if bericht ->> 'soort' = 'mis' then
    update intern.mail_stand set backup_nacht = (bericht ->> 'nacht')::date;
  elsif bericht ->> 'soort' = 'maand' then
    update intern.mail_stand set backup_maand = pg_catalog.date_trunc('month', (bericht ->> 'nacht')::timestamp)::date;
  end if;
  return bericht;
end $$;

create function intern.backup_bericht_vrijgeven(soort text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if soort = 'mis' then update intern.mail_stand set backup_nacht = null;
  elsif soort = 'maand' then update intern.mail_stand set backup_maand = null;
  else raise exception 'soort' using errcode = 'P0001'; end if;
end $$;

-- De cron van de ochtend (migratie 22) belt nu ook als er over de backup iets te mailen valt.
create or replace function intern.herinner_beheerder() returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  url text := intern.herinnering_url();
begin
  if url is null or not (intern.ligt_er_iets() or intern.backup_bericht() is not null) then return null; end if;
  return net.http_post(url := url, body := '{"herinnering": true}'::jsonb,
                       headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
end $$;

-- ---------- doorgeefluiken (alleen voor de Edge Functions) ----------
create function public.backup_claim() returns table (id uuid, nacht date)
language sql security invoker set search_path = '' as $$ select * from intern.backup_claim() $$;
create function public.backup_klaar(claim uuid, gegevens jsonb) returns boolean
language sql security invoker set search_path = '' as $$ select intern.backup_klaar(claim, gegevens) $$;
create function public.backup_mislukt(claim uuid, code text) returns boolean
language sql security invoker set search_path = '' as $$ select intern.backup_mislukt(claim, code) $$;
create function public.backup_bericht_claim() returns jsonb
language sql security invoker set search_path = '' as $$ select intern.backup_bericht_claim() $$;
create function public.backup_bericht_vrijgeven(soort text) returns void
language sql security invoker set search_path = '' as $$ select intern.backup_bericht_vrijgeven(soort) $$;

-- ---------- rechten ----------
revoke execute on function intern.backup_nacht(), intern.backup_nacht_af(), intern.backup_claim(), intern.backup_klaar(uuid, jsonb),
  intern.backup_mislukt(uuid, text), intern.backup_bel(), intern.backup_bericht(), intern.backup_bericht_claim(),
  intern.backup_bericht_vrijgeven(text) from public, anon, authenticated, service_role;
grant execute on function intern.backup_claim(), intern.backup_klaar(uuid, jsonb), intern.backup_mislukt(uuid, text),
  intern.backup_bericht_claim(), intern.backup_bericht_vrijgeven(text) to service_role;
revoke execute on function public.backup_claim(), public.backup_klaar(uuid, jsonb), public.backup_mislukt(uuid, text),
  public.backup_bericht_claim(), public.backup_bericht_vrijgeven(text) from public, anon, authenticated, service_role;
grant execute on function public.backup_claim(), public.backup_klaar(uuid, jsonb), public.backup_mislukt(uuid, text),
  public.backup_bericht_claim(), public.backup_bericht_vrijgeven(text) to service_role;

-- ---------- geplande taken (UTC) ----------
-- Drie pogingen, na het opruimen van die nacht (de laatste taak daarvan is om 03:52). Is de kopie er al, dan belt de cron niet.
select cron.schedule('kijkboek-backup', '10 4,5,6 * * *', $cron$ select intern.backup_bel() $cron$);
-- De mail van de ochtend krijgt ook drie kansen: ligt de maildienst er om 07:00 uit, dan lukt het een uur later. De database zorgt al dat er
-- nooit twee keer over hetzelfde gemaild wordt (migratie 22 en hierboven).
select cron.schedule('kijkboek-herinnering', '0 7,8,9 * * *', $cron$ select intern.herinner_beheerder() $cron$);
