-- Kleine dingen rond melden en beheer (keuring van 29 december 2026):
-- 1. Een TMDB-review die beheer verborg, is ook weg voor wie zonder account rondkijkt (nummer 103). Zo iemand kan geen functies aanroepen, dus staat er nu een openbare
--    lijst met alleen de nummers van die reviews. verborgen_tmdb_reviews() blijft voor oudere apps.
-- 2. De wachter (migratie 49) sloeg alarm over een mail die met opzet wacht (nummer 123).
-- 3. Verborg beheer een naam, en kwam daarna een oudere backup terug, dan stond die naam er weer en deed nog eens verbergen niets (nummer 125).
-- 4. groep_leden zegt bij jezelf of jij de groep zijn naam gaf: dan hoef je hem niet te melden (nummer 64).
-- 5. Een film van een maker mag bewaard worden terwijl de titel nog moet komen (nummer 120). Op Ontdek kan hij zo niet.

-- ---------- 1. verborgen TMDB-reviews ----------
create table public.tmdb_verborgen (review text primary key);
comment on table public.tmdb_verborgen is 'De nummers van TMDB-reviews die de beheerder verborg. Iedereen mag ze lezen, ook zonder account. Een trigger op intern.verborgen houdt ze bij.';
alter table public.tmdb_verborgen enable row level security;
revoke all on table public.tmdb_verborgen from anon, authenticated;
grant select on table public.tmdb_verborgen to anon, authenticated;
create policy tmdb_verborgen_lezen on public.tmdb_verborgen for select to anon, authenticated using (true);

create function intern.tmdb_verborgen_bij() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then insert into public.tmdb_verborgen (review) values (new.doel) on conflict do nothing;
  else delete from public.tmdb_verborgen t where t.review = old.doel; end if;
  return null;
end $$;
revoke execute on function intern.tmdb_verborgen_bij() from public, anon, authenticated, service_role;
create trigger verborgen_tmdb_bij after insert on intern.verborgen for each row when (new.soort = 'tmdb_review') execute function intern.tmdb_verborgen_bij();
create trigger verborgen_tmdb_weg after delete on intern.verborgen for each row when (old.soort = 'tmdb_review') execute function intern.tmdb_verborgen_bij();
insert into public.tmdb_verborgen (review) select v.doel from intern.verborgen v where v.soort = 'tmdb_review' on conflict do nothing;

-- ---------- 2. de wachter: gelijk aan 20261228170000_gezond.sql, op het stuk over meldingen na ----------
create or replace function intern.gezond() returns text[]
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

  -- Een melding wacht met opzet op de ochtendmail als er al een open lag waar een mail over ging (meldingen_claim). Komt die ochtendmail ook niet, dan is er wel iets mis.
  if exists (select 1 from intern.quiz_mails m where m.gemaild_at is null and m.created_at between nu - interval '3 days' and nu - interval '2 hours')
     or exists (select 1 from intern.meldingen m where m.status = 'open' and m.gemaild_at is null and m.created_at < nu - interval '2 hours'
                  and (m.created_at < nu - interval '26 hours'
                       or not exists (select 1 from intern.meldingen al where al.gemaild_at < m.created_at + interval '5 minutes'
                                        and (al.status = 'open' or al.afgehandeld_at > m.created_at)))) then uit := uit || 'mail'::text; end if;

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

-- ---------- 3. verbergen: gelijk aan 20261223100000_groepen.sql, maar wat al verborgen hoort te zijn en toch te zien is, gaat alsnog weg ----------
create or replace function intern.verberg(soort text, doel text, doel_user uuid, reden text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  oud jsonb;
  b intern.berichten;
begin
  if soort = 'profiel' then
    select pg_catalog.jsonb_build_object('weergavenaam', p.weergavenaam, 'bio', p.bio) into oud
    from public.profielen p where p.user_id = doel::uuid;
  elsif soort = 'groep' then
    select pg_catalog.jsonb_build_object('naam', g.naam) into oud from intern.gesprekken g where g.id = doel::uuid;
  end if;
  -- eerst de rij: komt een tweede melder tegelijk, dan wint de eerste en blijft zijn 'oud' (de echte oude naam en bio)
  insert into intern.verborgen (soort, doel, doel_user, reden, oud) values (soort, doel, doel_user, reden, oud)
  on conflict on constraint verborgen_pkey do nothing;
  if not found then
    if reden = 'beheer' then
      update intern.verborgen v set reden = 'beheer' where v.soort = verberg.soort and v.doel = verberg.doel;
    end if;
    -- een naam kan na het terugzetten van een backup weer te zien zijn: die gaat hieronder alsnog weg, en 'oud' blijft zoals het was
    if soort not in ('profiel', 'groep') then return; end if;
  end if;
  if soort = 'profiel' then
    update public.profielen p set weergavenaam = p.gebruikersnaam, bio = null
    where p.user_id = doel::uuid and (p.weergavenaam <> p.gebruikersnaam or p.bio is not null);
  end if;
  if soort = 'groep' then
    update intern.gesprekken g set naam = 'Groep' where g.id = doel::uuid and g.soort = 'groep' and g.naam <> 'Groep';
    if found then perform intern.sein(doel::uuid, 'groep', 0); end if;
  end if;
  if soort = 'bericht' then
    -- open schermen halen het bericht opnieuw op (alleen een seintje, nooit tekst)
    select * into b from intern.berichten x where x.id = doel::uuid;
    if found then perform intern.sein(b.gesprek_id, 'verborgen', b.volgnr); end if;
  end if;
end $$;

-- ---------- 4. de ledenlijst: gelijk aan 20261225120000_quiz_chat.sql, + naam_zelf. De uitvoer verandert, dus eerst weg. ----------
-- oude apps: er komt alleen een veld bij, en dat slaan ze over
drop function public.groep_leden(uuid);
drop function intern.groep_leden(uuid);
create function intern.groep_leden(gesprek uuid)
returns table (gebruikersnaam text, weergavenaam text, rol text, relatie text, films_zichtbaar boolean, goud boolean, naam_zelf boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  door uuid;   -- wie de groep zijn naam gaf. Dat hoor je alleen van jezelf: een ander krijgt bij iedereen 'nee'
begin
  perform intern.moet_lid_zijn(gesprek, wie);
  select g.naam_door into door from intern.gesprekken g where g.id = gesprek and g.soort in ('groep', 'quiz');
  if not found then raise exception 'niet-gevonden' using errcode = 'P0001'; end if;
  return query
    select p.gebruikersnaam::text, p.weergavenaam, l.rol,
           case when l.user_id = wie then 'jezelf'
                when v.status = 'vrienden' then 'vrienden'
                when v.aangevraagd_door = wie then 'verstuurd'
                when v.status = 'verzoek' then 'binnen' end,
           r.recht in ('films', 'alles'), gd.user_id is not null, l.user_id = wie and door is not distinct from wie
    from intern.gesprek_leden l
    join public.profielen p on p.user_id = l.user_id
    cross join lateral (select intern.kijkrecht(l.user_id) as recht) r
    left join public.vriendschappen v on v.a = least(wie, l.user_id) and v.b = greatest(wie, l.user_id) and l.user_id <> wie
    left join intern.goud gd on gd.user_id = l.user_id
    where l.gesprek_id = gesprek and r.recht <> 'geen'
    order by l.created_at, p.gebruikersnaam;
end $$;
create function public.groep_leden(gesprek uuid)
returns table (gebruikersnaam text, weergavenaam text, rol text, relatie text, films_zichtbaar boolean, goud boolean, naam_zelf boolean)
language sql stable security invoker set search_path = '' as $$ select * from intern.groep_leden(gesprek) $$;
revoke execute on function intern.groep_leden(uuid), public.groep_leden(uuid) from public, anon, authenticated, service_role;
grant execute on function intern.groep_leden(uuid), public.groep_leden(uuid) to authenticated;

-- ---------- 5. een film zonder titel kan bewaard worden, maar niet op Ontdek ----------
-- oude apps: die stuurden een film pas als hij een titel had
alter table public.makers_items drop constraint makers_items_compleet;
alter table public.makers_items alter column titel drop not null;
alter table public.makers_items add constraint makers_items_compleet check (not gepubliceerd or (titel is not null and beeld is not null and minuten is not null));
