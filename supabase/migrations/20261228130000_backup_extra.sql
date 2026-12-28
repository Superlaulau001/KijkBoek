-- Migratie 45 (docs/plan-drukte.md, stap 4): een extra kopie van de server, vlak voor een migratie.
-- De backup van migratie 34 maakt hooguit één kopie per nacht. Gaat er 's avonds een migratie op, dan is die kopie bijna een dag oud. Nu kan er om een
-- extra kopie gevraagd worden:  select intern.backup_extra();  Dat kan alleen wie bij de database zelf kan (dashboard, migraties), nooit de app.
-- Een halve minuut later staat het resultaat in intern.backups (extra = true): klaar_at gevuld is gelukt, fout gevuld is mislukt.
-- Een extra kopie is verder een gewone kopie: hij gaat ook na 28 dagen weg. Lukte de kopie van die nacht niet, dan telt hij daarvoor mee.

alter table intern.backups add column extra boolean not null default false;
alter table intern.mail_stand add column backup_extra_at timestamptz;   -- er is om een extra kopie gevraagd, en die is nog niet begonnen
drop index intern.backups_een_per_nacht;
create unique index backups_een_per_nacht on intern.backups (nacht) where klaar_at is not null and not extra;

create or replace function intern.backup_claim() returns table (id uuid, nacht date)
language plpgsql security definer set search_path = '' as $$
declare
  deze date := intern.backup_nacht();
  wil  boolean;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('backup', 0));
  -- om een extra kopie gevraagd (backup_extra)? Die mag altijd, behalve als er net een poging loopt
  update intern.mail_stand s set backup_extra_at = null
  where s.backup_extra_at > pg_catalog.now() - interval '10 minutes'
    and not exists (select 1 from intern.backups b where b.begonnen_at > pg_catalog.now() - interval '5 minutes' and b.klaar_at is null and b.fout is null);
  wil := found;
  if wil then return query insert into intern.backups as b (nacht, extra) values (deze, true) returning b.id, b.nacht; return; end if;
  if exists (select 1 from intern.backups b where b.nacht = deze and b.klaar_at is not null)
    or exists (select 1 from intern.backups b where b.begonnen_at > pg_catalog.now() - interval '30 minutes') then return; end if;
  delete from intern.backups b where b.begonnen_at < pg_catalog.now() - interval '400 days';
  return query insert into intern.backups as b (nacht) values (deze) returning b.id, b.nacht;
end $$;

-- Vragen om een extra kopie. → het nummer van het verzoek (pg_net), of null: het adres is nog niet bekend, want de functie draaide nog nooit.
create function intern.backup_extra() returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  basis text := (select i.waarde from intern.instellingen i where i.sleutel = 'project_url');
begin
  if basis is null then return null; end if;
  update intern.mail_stand s set backup_extra_at = pg_catalog.now() where s.id;
  return net.http_post(url := basis || '/functions/v1/backup', body := '{}'::jsonb,
                       headers := '{"Content-Type": "application/json", "x-region": "eu-central-1"}'::jsonb, timeout_milliseconds := 150000);
end $$;
revoke execute on function intern.backup_extra() from public, anon, authenticated, service_role;

-- Gelijk aan migratie 34, op één ding na: 'gelukt' telt nachten, geen kopieën. Anders lukten er met extra kopieën meer nachten dan er waren.
create or replace function intern.backup_bericht() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  deze    date := intern.backup_nacht_af();
  welke   date := deze;                       -- de nacht waar het bericht over gaat
  soort   text;
  stand   intern.mail_stand;
  nu      intern.backups;
  vorige  intern.backups;
begin
  select * into stand from intern.mail_stand;
  select * into nu from intern.backups b where b.redenen <> '{}' and b.gemeld_at is null order by b.nacht limit 1;
  if nu.id is not null then
    soort := 'kijk'; welke := nu.nacht;
  else
    select * into nu from intern.backups b where b.nacht = deze and b.klaar_at is not null;
    if nu.id is null then
      if stand.backup_nacht is distinct from deze and exists (select 1 from intern.backups b where b.nacht <= deze) then soort := 'geen'; end if;
    elsif nu.redenen = '{}' and (stand.backup_maand is null or stand.backup_maand < pg_catalog.date_trunc('month', deze::timestamp)::date) then
      soort := 'maand';
    end if;
  end if;
  if soort is null then return null; end if;

  select * into vorige from intern.backups b where b.nacht < welke and b.klaar_at is not null order by b.nacht desc limit 1;
  return pg_catalog.jsonb_build_object('soort', soort, 'nacht', welke, 'redenen', coalesce(nu.redenen, '{}'),
    'pogingen', (select pg_catalog.count(*) from intern.backups b where b.nacht = welke),
    'fout', (select b.fout from intern.backups b where b.nacht = welke order by b.begonnen_at desc limit 1),
    'nu', case when nu.id is not null then pg_catalog.jsonb_build_object('nacht', nu.nacht, 'bytes', nu.bytes, 'accounts', nu.accounts, 'films', nu.films) end,
    -- dagen: zo lang staat hij nog bij Cloudflare, dat een kopie na 28 dagen weggooit. 0 of minder: hij is al weg
    'vorige', case when vorige.id is not null then pg_catalog.jsonb_build_object('nacht', vorige.nacht, 'bytes', vorige.bytes, 'accounts', vorige.accounts, 'films', vorige.films,
      'dagen', 28 - (deze - vorige.nacht)) end,
    -- zoveel van de laatste 28 nachten lukten, of van zoveel als er al zijn: anders lijkt 4 van de 28 in de eerste week op een storing
    'gelukt', (select pg_catalog.count(distinct b.nacht) from intern.backups b where b.klaar_at is not null and b.nacht > deze - 28 and b.nacht <= deze),
    'nachten', least(28, deze - (select min(b.nacht) from intern.backups b) + 1));
end $$;
