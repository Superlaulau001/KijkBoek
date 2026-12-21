-- Migratie 17 (fase 2, review ronde 2, stap 1): gaten uit de review van S1–S6 dicht. Alleen functies; geen nieuwe tabellen.
--   1  Verborgen profiel: de eigenaar kan naam, bio en gebruikersnaam niet wijzigen zolang het profiel verborgen is
--      (anders zette hij de verborgen naam en bio gewoon zelf terug). Verbergen en terugzetten door de server werken wel.
--   2  vraag_vriend en accepteer_vriend tellen schorsing mee: een geschorst account vindt niemand (niet-gevonden) en
--      kan zelf geen verzoeken sturen of accepteren (geschorst).
--   5  reviews_van_film: een moment meer dan een dag in de toekomst telt niet mee (zoals activiteit), zodat niemand zijn
--      review met een verzonnen datum voor altijd bovenaan zet.
--   17 reviews_van_film met vrienden = true begint bij je vrienden in plaats van bij alle reviews van de film.
--   14 verberg: twee melders precies tegelijk geven geen unique-fout meer, en de bewaarde oude naam en bio blijven die
--      van vóór het verbergen.
--   15 Automatisch verbergen telt alleen melders met een profiel van minstens 7 dagen oud (melden zelf mag iedereen).

-- ---------- 1. profiel: niet wijzigen zolang het verborgen is ----------
create or replace function intern.profielen_controleer() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.weergavenaam := pg_catalog.btrim(new.weergavenaam);
  new.bio := nullif(pg_catalog.btrim(new.bio), '');
  if tg_op = 'UPDATE' and auth.uid() = new.user_id
     and (new.weergavenaam is distinct from old.weergavenaam or new.bio is distinct from old.bio
          or new.gebruikersnaam is distinct from old.gebruikersnaam)
     and exists (select 1 from intern.verborgen v where v.soort = 'profiel' and v.doel = new.user_id::text) then
    raise exception 'verborgen' using errcode = 'P0001';
  end if;
  if not intern.naam_toegestaan(new.weergavenaam, false) then
    raise exception 'weergavenaam' using errcode = 'P0001';
  end if;
  if new.bio is not null and not intern.naam_toegestaan(new.bio, false) then
    raise exception 'bio' using errcode = 'P0001';
  end if;
  return new;
end $$;

-- ---------- 2. vrienden: schorsing telt mee ----------
create or replace function intern.vraag_vriend(naam text default null, code text default null)
returns table (gebruikersnaam text, weergavenaam text, status text)
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  ander uuid;
  via boolean := code is not null;
  c text := pg_catalog.regexp_replace(pg_catalog.lower(coalesce(code, '')), '[^a-z0-9]', '', 'g');
  rij public.vriendschappen;
  vandaag date := (pg_catalog.now() at time zone 'UTC')::date;
  teller intern.verzoek_teller;
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if (naam is null) = (code is null) then raise exception 'naam-of-code' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.profielen p where p.user_id = wie) then raise exception 'geen-profiel' using errcode = 'P0001'; end if;
  if exists (select 1 from intern.geschorst g where g.user_id = wie) then raise exception 'geschorst' using errcode = 'P0001'; end if;
  if via then
    select p.user_id into ander from public.profielen p where p.code = c;
  else
    ander := intern.id_van(naam);
  end if;
  if ander is null then raise exception 'niet-gevonden' using errcode = 'P0001'; end if;
  if ander = wie then raise exception 'jezelf' using errcode = 'P0001'; end if;
  -- een geschorst account bestaat voor anderen niet (zelfde antwoord als een onbekende naam)
  if exists (select 1 from intern.geschorst g where g.user_id = ander) then raise exception 'niet-gevonden' using errcode = 'P0001'; end if;
  perform intern.slot_paar(wie, ander);
  -- eerst je eigen blokkade (die ken je al), daarna die van de ander als 'niet-gevonden' (die mag je niet merken)
  if exists (select 1 from public.blokkades k where k.blokker = wie and k.geblokkeerd = ander) then
    raise exception 'geblokkeerd' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.blokkades k where k.blokker = ander and k.geblokkeerd = wie) then
    raise exception 'niet-gevonden' using errcode = 'P0001';
  end if;

  select * into rij from public.vriendschappen v where v.a = least(wie, ander) and v.b = greatest(wie, ander) for update;
  if found and (rij.status = 'vrienden' or rij.aangevraagd_door = wie) then
    null;  -- al vrienden of al gevraagd: niets doen, niets tellen
  elsif found then
    -- de ander vroeg jou al: dan zijn jullie nu vrienden
    update public.vriendschappen v set status = 'vrienden', geaccepteerd_at = pg_catalog.now()
    where v.a = rij.a and v.b = rij.b;
  else
    if not via then
      select * into teller from intern.verzoek_teller t where t.user_id = wie for update;
      if found and teller.dag = vandaag and teller.aantal >= 1000 then
        raise exception 'te-veel-vandaag' using errcode = 'P0001';
      end if;
      if (select count(*) from public.vriendschappen v
          where v.aangevraagd_door = wie and v.status = 'verzoek' and not v.via_code) >= 500 then
        raise exception 'te-veel-open' using errcode = 'P0001';
      end if;
      insert into intern.verzoek_teller as t (user_id, dag, aantal) values (wie, vandaag, 1)
      on conflict (user_id) do update
        set aantal = case when t.dag = excluded.dag then t.aantal + 1 else 1 end, dag = excluded.dag;
    end if;
    insert into public.vriendschappen (a, b, aangevraagd_door, via_code)
    values (least(wie, ander), greatest(wie, ander), wie, via);
  end if;

  return query
    select p.gebruikersnaam::text, p.weergavenaam,
           case when v.status = 'vrienden' then 'vrienden' else 'verstuurd' end
    from public.profielen p
    join public.vriendschappen v on v.a = least(wie, ander) and v.b = greatest(wie, ander)
    where p.user_id = ander;
end $$;

create or replace function intern.accepteer_vriend(naam text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  ander uuid := intern.id_van(naam);
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if exists (select 1 from intern.geschorst g where g.user_id = wie) then raise exception 'geschorst' using errcode = 'P0001'; end if;
  if ander is null or ander = wie or exists (select 1 from intern.geschorst g where g.user_id = ander) then
    raise exception 'geen-verzoek' using errcode = 'P0001';
  end if;
  perform intern.slot_paar(wie, ander);
  update public.vriendschappen v set status = 'vrienden', geaccepteerd_at = pg_catalog.now()
  where v.a = least(wie, ander) and v.b = greatest(wie, ander) and v.status = 'verzoek' and v.aangevraagd_door = ander;
  if not found then raise exception 'geen-verzoek' using errcode = 'P0001'; end if;
  return true;
end $$;

-- ---------- 5 + 17. reviews onder een film ----------
create or replace function intern.reviews_van_film(film_key text, vrienden boolean, voor_moment timestamptz default null,
  voor_id uuid default null, aantal int default 20)
returns table (id uuid, gebruikersnaam text, weergavenaam text, r smallint, rev text, d date, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  n int := least(greatest(coalesce(aantal, 20), 1), 50);
  max_id constant uuid := 'ffffffff-ffff-ffff-ffff-ffffffffffff';
  toekomst timestamptz := pg_catalog.now() + interval '1 day';
  g_moment timestamptz := least(coalesce(voor_moment, toekomst), toekomst);
  g_id uuid := case when voor_moment is null or voor_moment > toekomst then max_id else coalesce(voor_id, max_id) end;
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if film_key is null or film_key !~ '^m[0-9]{1,9}$' then return; end if;   -- alleen TMDB-films, geen eigen films
  if vrienden then
    -- begin bij je vrienden (een paar honderd hooguit), niet bij alle reviews van de film
    return query
      select k.id, p.gebruikersnaam::text, p.weergavenaam, k.r, k.rev, k.d, k.created_at
      from public.vriendschappen v
      join public.kijkbeurten k on k.user_id = case when v.a = wie then v.b else v.a end
      join public.profielen p on p.user_id = k.user_id
      where (v.a = wie or v.b = wie) and v.status = 'vrienden'
        and k.film_key = reviews_van_film.film_key
        and k.openbaar and k.rev is not null and k.rev <> '' and k.deleted_at is null
        and not intern.blokkade_tussen(wie, k.user_id)
        and not intern.is_verborgen('review', k.id)
        and (k.created_at, k.id) < (g_moment, g_id)
      order by k.created_at desc, k.id desc
      limit n;
  else
    return query
      select k.id, p.gebruikersnaam::text, p.weergavenaam, k.r, k.rev, k.d, k.created_at
      from public.kijkbeurten k
      join public.profielen p on p.user_id = k.user_id
      where k.film_key = reviews_van_film.film_key
        and k.openbaar and k.rev is not null and k.rev <> '' and k.deleted_at is null
        and k.user_id <> wie
        and not intern.blokkade_tussen(wie, k.user_id)
        and not intern.is_verborgen('review', k.id)
        and not exists (select 1 from public.vriendschappen v
                        where v.a = least(wie, k.user_id) and v.b = greatest(wie, k.user_id) and v.status = 'vrienden')
        and (k.created_at, k.id) < (g_moment, g_id)
      order by k.created_at desc, k.id desc
      limit n;
  end if;
end $$;

-- ---------- 14. verbergen: veilig als twee melders tegelijk komen ----------
create or replace function intern.verberg(soort text, doel text, doel_user uuid, reden text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  oud jsonb;
  b intern.berichten;
begin
  if soort = 'profiel' then
    select pg_catalog.jsonb_build_object('weergavenaam', p.weergavenaam, 'bio', p.bio) into oud
    from public.profielen p where p.user_id = doel::uuid;
  end if;
  -- eerst de rij: komt een tweede melder tegelijk, dan wint de eerste en blijft zijn 'oud' (de echte oude naam en bio)
  insert into intern.verborgen (soort, doel, doel_user, reden, oud) values (soort, doel, doel_user, reden, oud)
  on conflict on constraint verborgen_pkey do nothing;
  if not found then
    if reden = 'beheer' then
      update intern.verborgen v set reden = 'beheer' where v.soort = verberg.soort and v.doel = verberg.doel;
    end if;
    return;
  end if;
  if soort = 'profiel' then
    update public.profielen p set weergavenaam = p.gebruikersnaam, bio = null where p.user_id = doel::uuid;
  end if;
  if soort = 'bericht' then
    -- open schermen halen het bericht opnieuw op (alleen een seintje, nooit tekst)
    select * into b from intern.berichten x where x.id = doel::uuid;
    if found then perform intern.sein(b.gesprek_id, 'verborgen', b.volgnr); end if;
  end if;
end $$;

-- ---------- 15. melden: automatisch verbergen alleen door melders met een profiel van minstens 7 dagen ----------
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

  -- 3 verschillende mensen met een open melding: meteen verbergen (keuze 5). Alleen melders met een profiel van
  -- minstens 7 dagen tellen mee, zodat drie verse accounts niets kunnen laten verdwijnen. Een TMDB-review verbergt
  -- alleen een beheerder.
  if soort <> 'tmdb_review' and (select count(distinct m.melder) from intern.meldingen m
                                 join public.profielen pm on pm.user_id = m.melder
                                 where m.soort = meld.soort and m.doel = sleutel and m.status = 'open'
                                   and pm.created_at <= pg_catalog.now() - interval '7 days') >= 3 then
    perform intern.verberg(soort, sleutel, eigenaar, 'automatisch');
  end if;
  return true;
end $$;
