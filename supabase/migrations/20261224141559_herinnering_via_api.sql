-- Migratie 35: de dagelijkse herinnering over open meldingen (migratie 22) kon op de server nooit aankomen.
-- Voor alles wat via de API komt, laadt Supabase safeupdate: dat weigert elke update en delete zonder where, ook binnen een functie. Deze twee
-- functies roept de Edge Function meldingen-mail via de API aan, en ze deden zo'n update op intern.mail_stand (precies één rij, id = true).
-- Er staat nu een where bij; verder zijn ze gelijk aan die van migratie 22, en de rechten blijven zoals ze waren. De test in
-- supabase/tests/database/rechten.test.sql bewaakt dit voortaan voor elke functie: lokaal, in het dashboard en vanuit de cron merk je het niet.

create or replace function intern.meldingen_herinnering_claim()
returns table (id uuid, soort text, nieuw boolean)
language plpgsql security definer set search_path = '' as $$
declare
  vorige timestamptz;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('meldingen-mail', 0));
  select s.laatste_herinnering into vorige from intern.mail_stand s for update;
  if vorige > pg_catalog.now() - interval '23 hours' or not intern.ligt_er_iets() then return; end if;
  update intern.mail_stand s set laatste_herinnering = pg_catalog.now() where s.id;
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

create or replace function intern.meldingen_herinnering_vrijgeven(ids uuid[]) returns int
language plpgsql security definer set search_path = '' as $$
declare
  n int;
begin
  update intern.mail_stand s set laatste_herinnering = null where s.id;
  update intern.meldingen m set gemaild_at = null where m.id = any (ids) and m.status = 'open';
  get diagnostics n = row_count;
  return n;
end $$;
