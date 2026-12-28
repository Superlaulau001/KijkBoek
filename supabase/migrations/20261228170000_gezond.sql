-- Een wachter van buiten (docs/plan-drukte.md, stap 2). Onze eigen mails lopen via dezelfde server: ligt die plat, dan komt er ook geen mail. Daarom kijkt een
-- uptime-dienst elke vijf minuten naar de Edge Function `gezond`, en die vraagt het hier. Het antwoord is een lijstje woorden, zonder iets over wie dan ook:
--   backup      de laatste kopie is ouder dan 30 uur (of er is er nog nooit een gemaakt)
--   nachttaak   een taak van de cron mislukte de laatste keer, of er liep al een uur niets
--   mail        een mail wacht langer dan 2 uur
--   vol         de database zit op meer dan 75% van wat mag (instelling database_mb; 500 op het gratis plan)
--   functies    de functie tmdb is deze maand vaker aangeroepen dan 75% van wat mag (instelling functies_maand; 500.000 op het gratis plan)
--   traag       een vraag van de app duurt gemiddeld langer dan een kwart seconde
--   fouten      een foutmelding die er eerst niet was, kwam sinds gisteren minstens 10 keer voor (migratie 48)
-- Na de overstap naar Pro:  insert into intern.instellingen (sleutel, waarde) values ('database_mb', '8000'), ('functies_maand', '2000000');
alter table intern.instellingen drop constraint instellingen_sleutel;
alter table intern.instellingen add constraint instellingen_sleutel check (sleutel in ('project_url', 'quiz', 'quiz_minimum', 'quiz_films', 'database_mb', 'functies_maand'));
alter table intern.instellingen add constraint instellingen_getal check (sleutel not in ('database_mb', 'functies_maand') or waarde ~ '^[1-9][0-9]{0,11}$');

create function intern.gezond() returns text[]
language plpgsql stable security definer set search_path = '' as $$
declare
  uit   text[] := '{}';
  nu    timestamptz := pg_catalog.now();
  traag boolean := false;
begin
  if not exists (select 1 from intern.backups b where b.klaar_at > nu - interval '30 hours') then uit := uit || 'backup'::text; end if;

  if exists (select 1 from cron.job j cross join lateral (
               select d.status from cron.job_run_details d where d.jobid = j.jobid and d.start_time > nu - interval '26 hours' and d.status in ('succeeded', 'failed')
               order by d.start_time desc limit 1) laatst
             where laatst.status = 'failed')
     or not exists (select 1 from cron.job_run_details d where d.start_time > nu - interval '1 hour') then uit := uit || 'nachttaak'::text; end if;

  if exists (select 1 from intern.quiz_mails m where m.gemaild_at is null and m.created_at between nu - interval '3 days' and nu - interval '2 hours')
     or exists (select 1 from intern.meldingen m where m.status = 'open' and m.gemaild_at is null and m.created_at < nu - interval '2 hours') then uit := uit || 'mail'::text; end if;

  if pg_catalog.pg_database_size(pg_catalog.current_database()) > 0.75 * 1048576
     * coalesce((select i.waarde::numeric from intern.instellingen i where i.sleutel = 'database_mb'), 500) then uit := uit || 'vol'::text; end if;

  if (select coalesce(sum(t.aanroepen), 0) from public.tmdb_teller t where t.dag >= pg_catalog.date_trunc('month', nu)::date)
     > 0.75 * coalesce((select i.waarde::numeric from intern.instellingen i where i.sleutel = 'functies_maand'), 500000) then uit := uit || 'functies'::text; end if;

  -- pg_stat_statements staat bij Supabase altijd aan, maar niet in een kale database. Alleen vragen van de app zelf, en pas na 100 keer: eentje zegt niets
  if pg_catalog.to_regclass('extensions.pg_stat_statements') is not null then
    execute $q$ select exists (select 1 from extensions.pg_stat_statements s join pg_catalog.pg_roles r on r.oid = s.userid
      where r.rolname in ('authenticated', 'anon', 'service_role') and s.calls >= 100 and s.mean_exec_time > 250) $q$ into traag;
    if traag then uit := uit || 'traag'::text; end if;
  end if;

  if exists (select 1 from intern.fouten f where f.dag >= current_date - 1
               and not exists (select 1 from intern.fouten o where o.dag < current_date - 1 and o.melding = f.melding)
             group by f.melding having sum(f.aantal) >= 10) then uit := uit || 'fouten'::text; end if;
  return uit;
end $$;
create function public.gezond() returns text[]
language sql stable security invoker set search_path = '' as $$ select intern.gezond() $$;
revoke execute on function intern.gezond(), public.gezond() from public, anon, authenticated, service_role;
grant execute on function intern.gezond(), public.gezond() to service_role;
