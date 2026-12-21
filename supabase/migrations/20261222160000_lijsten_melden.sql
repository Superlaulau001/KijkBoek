-- Migratie 23 (fase 2, review ronde 2, punt 22): lijsten van anderen melden. Een lijstnaam en de titels van eigen films
-- in een lijst typt iemand zelf, net als een review; Apple (richtlijn 1.2) wil dat alle gebruikersinhoud te melden is.
--   - meld('lijst', id): alleen een lijst die je mag zien (openbaar profiel of vriend, geen blokkade), niet je eigen.
--   - 3 melders (profiel ≥ 7 dagen) of de beheerder: verborgen. Een verborgen lijst ziet alleen de eigenaar nog
--     (lijsten_van, activiteit); er verandert niets aan de lijst zelf, dus terugzetten is alleen de rij weghalen.
--   - Kopie bij de melding: de naam en de titels van eigen films (hooguit 2000 tekens), zoals bij een review.
--   - Beheer (open_meldingen, moderatie_overzicht) toont wat er nu in de lijst staat.
--   - Opruimen: een verborgen lijst die niet meer bestaat, gaat uit 'verborgen'.

-- ---------- soort 'lijst' ----------
alter table intern.meldingen drop constraint meldingen_soort_check;
alter table intern.meldingen add constraint meldingen_soort_check
  check (soort in ('review', 'bericht', 'profiel', 'tmdb_review', 'lijst'));
alter table intern.verborgen drop constraint verborgen_soort_check;
alter table intern.verborgen add constraint verborgen_soort_check
  check (soort in ('review', 'bericht', 'profiel', 'tmdb_review', 'lijst'));

-- Wat er in een lijst te lezen is: de naam en de titels van eigen films (TMDB-titels staan niet in de lijst).
create function intern.lijst_tekst(id uuid) returns text
language sql stable security definer set search_path = '' as $$
  select pg_catalog.left(l.name || coalesce(' · ' || (
           select pg_catalog.string_agg(it->>'t', ', ' order by o)
           from pg_catalog.jsonb_array_elements(l.items) with ordinality as x(it, o)
           where it->>'t' is not null and it->>'t' <> ''), ''), 2000)
  from public.lijsten l where l.id = lijst_tekst.id
$$;
revoke execute on function intern.lijst_tekst(uuid) from public, anon, authenticated, service_role;

-- ---------- melden ----------
create or replace function intern.meld(soort text, doel text, reden text, toelichting text default null, film_id bigint default null)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  sleutel text := pg_catalog.lower(pg_catalog.btrim(coalesce(doel, '')));
  t text := nullif(pg_catalog.btrim(coalesce(toelichting, '')), '');
  eigenaar uuid;
  rij_id uuid;
  uuid_vorm constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if exists (select 1 from intern.geschorst g where g.user_id = wie) then raise exception 'geschorst' using errcode = 'P0001'; end if;
  if reden is null or reden not in ('spam', 'haat', 'seksueel', 'geweld', 'anders') then
    raise exception 'ongeldig' using errcode = 'P0001';
  end if;
  if t is not null and (char_length(t) > 500 or t ~ '[\x01-\x09\x0b-\x1f\x7f]') then
    raise exception 'te-lang' using errcode = 'P0001';
  end if;

  if soort = 'review' then
    if sleutel !~ uuid_vorm then raise exception 'ongeldig' using errcode = 'P0001'; end if;
    select k.user_id into eigenaar from public.kijkbeurten k
    join public.profielen p on p.user_id = k.user_id
    where k.id = sleutel::uuid and k.openbaar and k.rev is not null and k.rev <> '' and k.deleted_at is null;
  elsif soort = 'bericht' then
    if sleutel !~ uuid_vorm then raise exception 'ongeldig' using errcode = 'P0001'; end if;
    select b.afzender into eigenaar from intern.berichten b
    join intern.gesprek_leden l on l.gesprek_id = b.gesprek_id and l.user_id = wie
    where b.id = sleutel::uuid and b.verwijderd_at is null;
  elsif soort = 'profiel' then
    eigenaar := intern.id_van(sleutel);
    sleutel := eigenaar::text;
  elsif soort = 'lijst' then
    -- alleen een lijst die je kunt zien (zelfde regel als lijsten_van); je eigen geeft 'jezelf'
    if sleutel !~ uuid_vorm then raise exception 'ongeldig' using errcode = 'P0001'; end if;
    select l.user_id into eigenaar from public.lijsten l
    where l.id = sleutel::uuid and l.deleted_at is null and intern.kijkrecht(l.user_id) in ('films', 'alles');
  elsif soort = 'tmdb_review' then
    if sleutel !~ '^[0-9a-f]{24}$' or film_id is null or film_id <= 0 then raise exception 'ongeldig' using errcode = 'P0001'; end if;
  else
    raise exception 'ongeldig' using errcode = 'P0001';
  end if;
  if soort <> 'tmdb_review' then
    if eigenaar is null then raise exception 'niet-gevonden' using errcode = 'P0001'; end if;
    if eigenaar = wie then raise exception 'jezelf' using errcode = 'P0001'; end if;
  end if;

  -- één tegelijk per melder, zodat de grens per 24 uur klopt
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('meld:' || wie::text, 0));
  if exists (select 1 from intern.meldingen m where m.melder = wie and m.soort = meld.soort and m.doel = sleutel) then
    return false;
  end if;
  if (select count(*) from intern.meldingen m where m.melder = wie and m.created_at > pg_catalog.now() - interval '24 hours') >= 20 then
    raise exception 'te-veel-vandaag' using errcode = 'P0001';
  end if;
  insert into intern.meldingen (melder, soort, doel, doel_user, film_id, reden, toelichting)
  values (wie, soort, sleutel, eigenaar, case when soort = 'tmdb_review' then meld.film_id end, reden, t)
  returning id into rij_id;

  -- 3 verschillende mensen (profiel ≥ 7 dagen) met een open melding: meteen verbergen. Een TMDB-review alleen beheer.
  if soort <> 'tmdb_review' and (select count(distinct m.melder) from intern.meldingen m
                                 join public.profielen pm on pm.user_id = m.melder
                                 where m.soort = meld.soort and m.doel = sleutel and m.status = 'open'
                                   and pm.created_at <= pg_catalog.now() - interval '7 days') >= 3 then
    perform intern.verberg(soort, sleutel, eigenaar, 'automatisch');
  end if;
  return true;
end $$;

-- ---------- kopie bij het melden: ook van een lijst ----------
create or replace function intern.meldingen_kopie() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  uuid_vorm constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if new.inhoud is null and new.doel ~ uuid_vorm then
    if new.soort = 'review' then
      select k.rev into new.inhoud from public.kijkbeurten k where k.id = new.doel::uuid;
    elsif new.soort = 'bericht' then
      select coalesce(nullif(b.tekst, ''), case when b.film_id is not null then 'film ' || b.film_id end) into new.inhoud
      from intern.berichten b where b.id = new.doel::uuid;
    elsif new.soort = 'profiel' then
      select coalesce(v.oud->>'weergavenaam', p.weergavenaam) || coalesce(' · ' || coalesce(v.oud->>'bio', p.bio), '')
      into new.inhoud
      from public.profielen p
      left join intern.verborgen v on v.soort = 'profiel' and v.doel = p.user_id::text
      where p.user_id = new.doel::uuid;
    elsif new.soort = 'lijst' then
      new.inhoud := intern.lijst_tekst(new.doel::uuid);
    end if;
    new.inhoud := pg_catalog.left(new.inhoud, 2000);
  end if;
  return new;
end $$;

-- ---------- beheer: wat er nu in de lijst staat ----------
create or replace function intern.open_meldingen()
returns table (soort text, doel text, film_id bigint, gebruikersnaam text, aantal int, redenen text[],
               toelichtingen text[], eerste timestamptz, verborgen boolean, geschorst boolean, inhoud text, gemeld text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if not intern.is_beheerder() then raise exception 'geen-toegang' using errcode = 'P0001'; end if;
  return query
    with open as (
      select m.soort, m.doel, max(m.film_id) as film_id, max(m.doel_user::text)::uuid as doel_user, count(*)::int as aantal,
             pg_catalog.array_agg(distinct m.reden) as redenen,
             pg_catalog.array_agg(m.toelichting order by m.created_at) filter (where m.toelichting is not null) as toelichtingen,
             min(m.created_at) as eerste,
             (pg_catalog.array_agg(m.inhoud order by m.created_at) filter (where m.inhoud is not null))[1] as gemeld
      from intern.meldingen m where m.status = 'open'
      group by m.soort, m.doel
    )
    select o.soort, o.doel, o.film_id, p.gebruikersnaam::text, o.aantal, o.redenen, coalesce(o.toelichtingen, '{}'),
           o.eerste, v.doel is not null, exists (select 1 from intern.geschorst g where g.user_id = o.doel_user),
           case o.soort
             when 'review' then (select k.rev from public.kijkbeurten k where k.id = o.doel::uuid)
             when 'bericht' then (select coalesce(nullif(b.tekst, ''), case when b.film_id is not null then 'film ' || b.film_id end)
                                  from intern.berichten b where b.id = o.doel::uuid)
             when 'profiel' then coalesce(v.oud->>'weergavenaam', p.weergavenaam)
                                 || coalesce(' · ' || coalesce(v.oud->>'bio', p.bio), '')
             when 'lijst' then intern.lijst_tekst(o.doel::uuid)
           end,
           o.gemeld
    from open o
    left join public.profielen p on p.user_id = o.doel_user
    left join intern.verborgen v on v.soort = o.soort and v.doel = o.doel
    order by o.eerste
    limit 200;
end $$;

create or replace function intern.moderatie_overzicht()
returns table (soort text, doel text, gebruikersnaam text, sinds timestamptz, reden text, inhoud text, film_id bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if not intern.is_beheerder() then raise exception 'geen-toegang' using errcode = 'P0001'; end if;
  return query
    select x.soort, x.doel, x.gebruikersnaam, x.sinds, x.reden, x.inhoud, x.film_id
    from (
      select 'schorsing'::text as soort, g.user_id::text as doel, p.gebruikersnaam::text as gebruikersnaam, g.created_at as sinds,
             null::text as reden, p.weergavenaam as inhoud, null::bigint as film_id
      from intern.geschorst g
      left join public.profielen p on p.user_id = g.user_id
      union all
      select v.soort, v.doel, p.gebruikersnaam::text, v.created_at, v.reden,
             case v.soort
               when 'review' then (select k.rev from public.kijkbeurten k where k.id::text = v.doel)
               when 'bericht' then (select coalesce(nullif(b.tekst, ''), case when b.film_id is not null then 'film ' || b.film_id end)
                                    from intern.berichten b where b.id::text = v.doel)
               when 'profiel' then coalesce(v.oud->>'weergavenaam', p.weergavenaam) || coalesce(' · ' || (v.oud->>'bio'), '')
               when 'lijst' then (select intern.lijst_tekst(l.id) from public.lijsten l where l.id::text = v.doel)
             end,
             (select max(m.film_id) from intern.meldingen m where m.soort = v.soort and m.doel = v.doel)
      from intern.verborgen v
      left join public.profielen p on p.user_id = v.doel_user
      where not exists (select 1 from intern.meldingen m where m.soort = v.soort and m.doel = v.doel and m.status = 'open')
    ) x
    order by x.sinds desc
    limit 200;
end $$;

-- ---------- lezen: een verborgen lijst ziet alleen de eigenaar ----------
create or replace function intern.lijsten_van(naam text)
returns table (id uuid, name text, items jsonb, at bigint, upd bigint)
language plpgsql stable security definer set search_path = '' as $$
declare
  doel uuid := intern.id_van(naam);
begin
  if auth.uid() is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if intern.kijkrecht(doel) not in ('films', 'alles') then return; end if;
  return query
    select l.id, l.name, l.items, l.at, l.upd
    from public.lijsten l
    where l.user_id = doel and l.deleted_at is null
      and (doel = auth.uid() or not intern.is_verborgen('lijst', l.id))
    order by l.at nulls last, l.id;
end $$;

-- activiteit (migratie 15): gelijk, behalve dat een verborgen lijst er niet in komt
create or replace function intern.activiteit(voor_moment timestamptz default null, voor_id uuid default null, aantal int default 30)
returns table (soort text, id uuid, gebruikersnaam text, weergavenaam text, moment timestamptz,
               film_key text, film_id bigint, custom boolean, t text, r smallint, d date, rev text,
               lijst_naam text, lijst_aantal int, lijst_items jsonb)
language plpgsql stable security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  n int := least(greatest(coalesce(aantal, 30), 1), 50);
  max_id constant uuid := 'ffffffff-ffff-ffff-ffff-ffffffffffff';
  toekomst timestamptz := now() + interval '1 day';
  g_moment timestamptz := least(coalesce(voor_moment, toekomst), toekomst);
  g_id uuid := case when voor_moment is null or voor_moment > toekomst then max_id else coalesce(voor_id, max_id) end;
  g_ms_exact numeric := pg_catalog.date_part('epoch', g_moment)::numeric * 1000;
  g_ms bigint := pg_catalog.floor(g_ms_exact)::bigint;
  g_id_ms uuid := case when g_ms_exact = g_ms then g_id else max_id end;
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  return query
  with vr as (
    select p.user_id as uid, p.gebruikersnaam::text as naam, p.weergavenaam as wnaam
    from public.vriendschappen v
    join public.profielen p on p.user_id = case when v.a = wie then v.b else v.a end
    where (v.a = wie or v.b = wie) and v.status = 'vrienden'
      and not intern.blokkade_tussen(wie, p.user_id)
  ),
  alles as (
    select 'kijkbeurt'::text as soort, k.id, vr.naam, vr.wnaam, k.created_at as moment,
           k.film_key, coalesce(fi.film_id, case when length(k.film_key) <= 16 then substring(k.film_key from 2)::bigint end) as film_id,
           coalesce(fi.custom, false) as custom, case when fi.custom then fi.t end as t,
           k.r, k.d, case when k.openbaar and k.rev <> '' and not intern.is_verborgen('review', k.id) then k.rev end as rev,
           null::text as lijst_naam, null::int as lijst_aantal, null::jsonb as lijst_items
    from vr
    cross join lateral (
      select kb.* from public.kijkbeurten kb
      where kb.user_id = vr.uid and kb.deleted_at is null and (kb.created_at, kb.id) < (g_moment, g_id)
      order by kb.created_at desc, kb.id desc limit n
    ) k
    left join public.films fi on fi.user_id = vr.uid and fi.key = k.film_key and fi.deleted_at is null
    union all
    select 'kijklijst', f.id, vr.naam, vr.wnaam, pg_catalog.to_timestamp(f.watch_at / 1000.0),
           f.key, f.film_id, f.custom, case when f.custom then f.t end,
           null, null, null, null, null, null
    from vr
    cross join lateral (
      select fl.* from public.films fl
      where fl.user_id = vr.uid and fl.watch and fl.watch_at is not null and fl.deleted_at is null
        and (fl.watch_at, fl.id) < (g_ms, g_id_ms)
      order by fl.watch_at desc, fl.id desc limit n
    ) f
    union all
    select 'lijst', l.id, vr.naam, vr.wnaam, l.created_at,
           null, null, null, null, null, null, null,
           l.name, pg_catalog.jsonb_array_length(l.items), pg_catalog.jsonb_path_query_array(l.items, '$[0 to 3]')
    from vr
    cross join lateral (
      select li.* from public.lijsten li
      where li.user_id = vr.uid and li.deleted_at is null and (li.created_at, li.id) < (g_moment, g_id)
        and not intern.is_verborgen('lijst', li.id)
      order by li.created_at desc, li.id desc limit n
    ) l
  )
  select a.soort, a.id, a.naam, a.wnaam, a.moment, a.film_key, a.film_id, a.custom, a.t, a.r, a.d, a.rev,
         a.lijst_naam, a.lijst_aantal, a.lijst_items
  from alles a
  order by a.moment desc, a.id desc
  limit n;
end $$;

-- ---------- opruimen (dagelijks): ook verborgen lijsten die niet meer bestaan ----------
select cron.schedule('kijkboek-meldingen', '37 3 * * *', $cron$
  delete from intern.meldingen where status = 'afgehandeld' and afgehandeld_at < now() - interval '180 days';
  delete from intern.verborgen v where v.soort = 'review'
    and not exists (select 1 from public.kijkbeurten k where k.id::text = v.doel);
  delete from intern.verborgen v where v.soort = 'bericht'
    and not exists (select 1 from intern.berichten b where b.id::text = v.doel);
  delete from intern.verborgen v where v.soort = 'lijst'
    and not exists (select 1 from public.lijsten l where l.id::text = v.doel);
$cron$);
