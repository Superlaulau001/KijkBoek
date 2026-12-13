-- Migratie 15 (fase 2, blok S6a): moderatie. Zie docs/ontwerp-fase2.md (hoofdstuk 2 'meldingen en verborgen', 5 en
-- keuzes 5, 8 en 9). Zoals sinds migratie 8: logica in intern (security definer), in public alleen een doorgeefluik.
--
-- meldingen      Wie wat meldde: een openbare review, een chatbericht, een profiel of een TMDB-review. Iedereen meldt
--                iets hooguit één keer (ook na afhandelen), hooguit 20 meldingen per 24 uur. Je eigen spullen meld je
--                niet. Melden mag ook bij iemand die je blokkeerde (dat telt gewoon mee, keuze 5).
-- verborgen      Wat voor iedereen verborgen is: automatisch zodra 3 verschillende mensen iets melden dat nog open
--                staat, of door een beheerder. Alle leesfuncties slaan verborgen inhoud over:
--                  review   niet onder de film, niet in de activiteit, niet in het profiel (cijfer en datum blijven);
--                  bericht  tekst en film leeg, met 'verborgen' (de afzender ziet in zijn download nog zijn eigen tekst);
--                  profiel  naam wordt de gebruikersnaam, bio leeg (de oude waarden bewaard voor terugzetten).
-- geschorst      Een account dat een beheerder schorste: voor anderen alsof iedereen hem blokkeerde (via
--                blokkade_tussen, die alle leesfuncties en de chat al gebruiken). Hij kan nog inloggen, zijn eigen
--                gegevens downloaden en zijn account verwijderen (AVG).
-- beheerders     Wie meldingen mag afhandelen. Leeg na deze migratie; zie docs/ontwerp-fase2.md (S6c).
--
--   meld(soort, doel, reden, toelichting, film_id)  → true (gemeld) of false (had je al gemeld)
--   mijn_meldingen()                                 → je eigen meldingen, voor 'Mijn gegevens downloaden'
--   ben_ik_geschorst()                               → zodat de app het kan zeggen
--   verborgen_tmdb_reviews(ids)                      → welke van deze TMDB-reviews verborgen zijn
--   open_meldingen() / handel_af(soort, doel, besluit) / hef_schorsing_op(naam)   alleen voor beheerders
--
-- Bewaren: een afgehandelde melding gaat na 180 dagen weg (cron). Account weg: zijn meldingen over anderen blijven
-- zonder naam staan (melder = null) tot ze zijn afgehandeld; meldingen over hem gaan mee weg.

-- ---------- tabellen (schema intern: alleen via de functies) ----------
create table intern.meldingen (
  id             uuid primary key default gen_random_uuid(),
  melder         uuid references auth.users (id) on delete set null,
  soort          text not null check (soort in ('review', 'bericht', 'profiel', 'tmdb_review')),
  doel           text not null,
  doel_user      uuid references auth.users (id) on delete cascade,
  film_id        bigint check (film_id is null or film_id > 0),
  reden          text not null check (reden in ('spam', 'haat', 'seksueel', 'geweld', 'anders')),
  toelichting    text check (toelichting is null or (char_length(toelichting) between 1 and 500
                             and toelichting !~ '[\x01-\x09\x0b-\x1f\x7f]')),
  status         text not null default 'open' check (status in ('open', 'afgehandeld')),
  besluit        text check (besluit in ('verbergen', 'terugzetten', 'laten', 'schorsen')),
  created_at     timestamptz not null default now(),
  afgehandeld_at timestamptz,
  constraint meldingen_afgehandeld check ((status = 'open') = (besluit is null and afgehandeld_at is null))
);
create unique index meldingen_eenmaal on intern.meldingen (melder, soort, doel);
create index meldingen_doel on intern.meldingen (soort, doel) where status = 'open';
create index meldingen_melder_tijd on intern.meldingen (melder, created_at);
create index meldingen_doel_user on intern.meldingen (doel_user);
create index meldingen_afgehandeld on intern.meldingen (afgehandeld_at) where status = 'afgehandeld';

create table intern.verborgen (
  soort      text not null check (soort in ('review', 'bericht', 'profiel', 'tmdb_review')),
  doel       text not null,
  doel_user  uuid references auth.users (id) on delete cascade,
  reden      text not null check (reden in ('automatisch', 'beheer')),
  oud        jsonb,
  created_at timestamptz not null default now(),
  primary key (soort, doel)
);
create index verborgen_doel_user on intern.verborgen (doel_user);

create table intern.geschorst (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  door       uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index geschorst_door on intern.geschorst (door);

create table intern.beheerders (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table intern.meldingen enable row level security;
alter table intern.verborgen enable row level security;
alter table intern.geschorst enable row level security;
alter table intern.beheerders enable row level security;
revoke all on table intern.meldingen, intern.verborgen, intern.geschorst, intern.beheerders from public, anon, authenticated;

-- ---------- hulpfuncties ----------
create function intern.is_verborgen(soort text, doel uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from intern.verborgen v where v.soort = is_verborgen.soort and v.doel = is_verborgen.doel::text)
$$;

create function intern.is_beheerder() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from intern.beheerders b where b.user_id = auth.uid())
$$;

-- Schorsing telt als blokkade in beide richtingen: zo slaan alle bestaande leesfuncties (reviews, activiteit, profiel,
-- zoeken, vrienden) en de chat (mag_sturen) een geschorst account vanzelf over.
create or replace function intern.blokkade_tussen(x uuid, y uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blokkades k
                 where (k.blokker = x and k.geblokkeerd = y) or (k.blokker = y and k.geblokkeerd = x))
      or exists (select 1 from intern.geschorst g where g.user_id = x or g.user_id = y)
$$;

-- Iets verbergen (doet niets als het al verborgen is; een beheerder maakt van 'automatisch' 'beheer').
create function intern.verberg(soort text, doel text, doel_user uuid, reden text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  oud jsonb;
  b intern.berichten;
begin
  if exists (select 1 from intern.verborgen v where v.soort = verberg.soort and v.doel = verberg.doel) then
    if reden = 'beheer' then
      update intern.verborgen v set reden = 'beheer' where v.soort = verberg.soort and v.doel = verberg.doel;
    end if;
    return;
  end if;
  if soort = 'profiel' then
    select pg_catalog.jsonb_build_object('weergavenaam', p.weergavenaam, 'bio', p.bio) into oud
    from public.profielen p where p.user_id = doel::uuid;
    update public.profielen p set weergavenaam = p.gebruikersnaam, bio = null where p.user_id = doel::uuid;
  end if;
  insert into intern.verborgen (soort, doel, doel_user, reden, oud) values (soort, doel, doel_user, reden, oud);
  if soort = 'bericht' then
    -- open schermen halen het bericht opnieuw op (alleen een seintje, nooit tekst)
    select * into b from intern.berichten x where x.id = doel::uuid;
    if found then perform intern.sein(b.gesprek_id, 'verborgen', b.volgnr); end if;
  end if;
end $$;

-- Weer zichtbaar maken. Een profiel krijgt zijn oude naam en bio terug, tenzij de eigenaar ze intussen zelf wijzigde
-- (of de oude naam nu niet meer door het woordfilter komt).
create function intern.zet_terug(soort text, doel text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  oud jsonb;
begin
  delete from intern.verborgen v where v.soort = zet_terug.soort and v.doel = zet_terug.doel returning v.oud into oud;
  if soort = 'profiel' and oud is not null then
    begin
      update public.profielen p set weergavenaam = oud->>'weergavenaam', bio = oud->>'bio'
      where p.user_id = doel::uuid and p.weergavenaam = p.gebruikersnaam and p.bio is null;
    exception when others then null;
    end;
  end if;
end $$;

-- ---------- melden ----------
create function intern.meld(soort text, doel text, reden text, toelichting text default null, film_id bigint default null)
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

  -- 3 verschillende mensen met een open melding: meteen verbergen (keuze 5). Een TMDB-review verbergt alleen een beheerder.
  if soort <> 'tmdb_review' and (select count(distinct m.melder) from intern.meldingen m
                                 where m.soort = meld.soort and m.doel = sleutel and m.status = 'open' and m.melder is not null) >= 3 then
    perform intern.verberg(soort, sleutel, eigenaar, 'automatisch');
  end if;
  return true;
end $$;

create function intern.mijn_meldingen()
returns table (soort text, reden text, toelichting text, status text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  return query
    select m.soort, m.reden, m.toelichting, m.status, m.created_at
    from intern.meldingen m where m.melder = auth.uid()
    order by m.created_at;
end $$;

create function intern.ben_ik_geschorst() returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  return exists (select 1 from intern.geschorst g where g.user_id = auth.uid());
end $$;

create function intern.verborgen_tmdb_reviews(ids text[]) returns setof text
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  return query
    select v.doel from intern.verborgen v
    where v.soort = 'tmdb_review' and v.doel = any (ids[1:100]);
end $$;

-- ---------- beheer ----------
create function intern.open_meldingen()
returns table (soort text, doel text, film_id bigint, gebruikersnaam text, aantal int, redenen text[],
               toelichtingen text[], eerste timestamptz, verborgen boolean, geschorst boolean, inhoud text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if not intern.is_beheerder() then raise exception 'geen-toegang' using errcode = 'P0001'; end if;
  return query
    with open as (
      select m.soort, m.doel, max(m.film_id) as film_id, max(m.doel_user::text)::uuid as doel_user, count(*)::int as aantal,
             pg_catalog.array_agg(distinct m.reden) as redenen,
             pg_catalog.array_agg(m.toelichting order by m.created_at) filter (where m.toelichting is not null) as toelichtingen,
             min(m.created_at) as eerste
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
           end
    from open o
    left join public.profielen p on p.user_id = o.doel_user
    left join intern.verborgen v on v.soort = o.soort and v.doel = o.doel
    order by o.eerste
    limit 200;
end $$;

-- besluit: 'verbergen' | 'terugzetten' | 'laten' (zoals het nu is) | 'schorsen' (verbergen + account schorsen)
-- → het aantal meldingen dat daarmee is afgehandeld
create function intern.handel_af(soort text, doel text, besluit text) returns int
language plpgsql security definer set search_path = '' as $$
declare
  eigenaar uuid;
  n int;
begin
  if auth.uid() is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if not intern.is_beheerder() then raise exception 'geen-toegang' using errcode = 'P0001'; end if;
  if besluit is null or besluit not in ('verbergen', 'terugzetten', 'laten', 'schorsen') then
    raise exception 'ongeldig' using errcode = 'P0001';
  end if;
  if not exists (select 1 from intern.meldingen m where m.soort = handel_af.soort and m.doel = handel_af.doel) then
    raise exception 'niet-gevonden' using errcode = 'P0001';
  end if;
  select max(m.doel_user::text)::uuid into eigenaar from intern.meldingen m where m.soort = handel_af.soort and m.doel = handel_af.doel;
  if besluit = 'schorsen' and (eigenaar is null or eigenaar = auth.uid()) then raise exception 'ongeldig' using errcode = 'P0001'; end if;

  if besluit in ('verbergen', 'schorsen') then perform intern.verberg(soort, doel, eigenaar, 'beheer'); end if;
  if besluit = 'terugzetten' then perform intern.zet_terug(soort, doel); end if;
  if besluit = 'schorsen' then
    insert into intern.geschorst (user_id, door) values (eigenaar, auth.uid()) on conflict do nothing;
  end if;
  update intern.meldingen m set status = 'afgehandeld', besluit = handel_af.besluit, afgehandeld_at = pg_catalog.now()
  where m.soort = handel_af.soort and m.doel = handel_af.doel and m.status = 'open';
  get diagnostics n = row_count;
  return n;
end $$;

create function intern.hef_schorsing_op(naam text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  n int;
begin
  if auth.uid() is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if not intern.is_beheerder() then raise exception 'geen-toegang' using errcode = 'P0001'; end if;
  delete from intern.geschorst g where g.user_id = intern.id_van(naam);
  get diagnostics n = row_count;
  return n > 0;
end $$;

-- ---------- leesfuncties: verborgen overslaan ----------
-- reviews_van_film (migratie 11): + verborgen
create or replace function intern.reviews_van_film(film_key text, vrienden boolean, voor_moment timestamptz default null,
  voor_id uuid default null, aantal int default 20)
returns table (id uuid, gebruikersnaam text, weergavenaam text, r smallint, rev text, d date, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  n int := least(greatest(coalesce(aantal, 20), 1), 50);
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if film_key is null or film_key !~ '^m[0-9]{1,9}$' then return; end if;   -- alleen TMDB-films, geen eigen films
  return query
    select k.id, p.gebruikersnaam::text, p.weergavenaam, k.r, k.rev, k.d, k.created_at
    from public.kijkbeurten k
    join public.profielen p on p.user_id = k.user_id
    where k.film_key = reviews_van_film.film_key
      and k.openbaar and k.rev is not null and k.rev <> '' and k.deleted_at is null
      and k.user_id <> wie
      and not intern.blokkade_tussen(wie, k.user_id)
      and not intern.is_verborgen('review', k.id)
      and exists (select 1 from public.vriendschappen v
                  where v.a = least(wie, k.user_id) and v.b = greatest(wie, k.user_id) and v.status = 'vrienden') = vrienden
      and (voor_moment is null or (k.created_at, k.id) < (voor_moment, coalesce(voor_id, 'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid)))
    order by k.created_at desc, k.id desc
    limit n;
end $$;

-- films_van (migratie 11): de tekst van een openbare review alleen als hij niet verborgen is, nu met zijn id (om hem
-- te kunnen melden vanuit het profiel van een ander)
create or replace function intern.films_van(naam text, na text default null)
returns table (key text, film_id bigint, custom boolean, t text, rating smallint, fav bigint, watch boolean,
               watch_at bigint, kijkbeurten jsonb)
language plpgsql stable security definer set search_path = '' as $$
declare
  doel uuid := intern.id_van(naam);
  recht text;
  kijklijst boolean;
begin
  if auth.uid() is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  recht := intern.kijkrecht(doel);
  if recht not in ('films', 'alles') then return; end if;
  kijklijst := recht = 'alles';
  return query
    select f.key, f.film_id, f.custom, f.t, f.rating, f.fav,
           f.watch and kijklijst, case when kijklijst then f.watch_at end,
           coalesce(k.lijst, '[]'::jsonb)
    from public.films f
    left join lateral (
      select pg_catalog.jsonb_agg(
               pg_catalog.jsonb_build_object('d', kb.d, 'r', kb.r, 'at', kb.at)
                 || case when kb.openbaar and kb.rev <> '' and (doel = auth.uid() or not intern.is_verborgen('review', kb.id))
                         then pg_catalog.jsonb_build_object('rev', kb.rev, 'id', kb.id) else '{}'::jsonb end
               order by kb.d, kb.at) as lijst
      from public.kijkbeurten kb
      where kb.user_id = doel and kb.film_key = f.key and kb.deleted_at is null
    ) k on true
    where f.user_id = doel and f.deleted_at is null
      and (na is null or f.key > na)
      and (f.rating is not null or f.fav is not null or k.lijst is not null or (kijklijst and f.watch))
    order by f.key
    limit 1000;
end $$;

-- activiteit (migratie 12): de tekst van een verborgen review niet (de kijkbeurt zelf blijft)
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
  -- de grens in ms voor watch_at: valt hij precies op een ms, dan telt het id; anders tellen alle rijen in die ms mee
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
      order by li.created_at desc, li.id desc limit n
    ) l
  )
  select a.soort, a.id, a.naam, a.wnaam, a.moment, a.film_key, a.film_id, a.custom, a.t, a.r, a.d, a.rev,
         a.lijst_naam, a.lijst_aantal, a.lijst_items
  from alles a
  order by a.moment desc, a.id desc
  limit n;
end $$;

-- gesprekken en berichten (migratie 13): een verborgen bericht zonder tekst en film, met 'verborgen'. De uitvoer krijgt
-- een kolom erbij, dus eerst weg en opnieuw (de app leest alleen de kolommen die hij kent).
drop function public.gesprekken();
drop function intern.gesprekken();
drop function public.berichten(uuid, bigint, bigint, int);
drop function intern.berichten(uuid, bigint, bigint, int);

create function intern.gesprekken()
returns table (id uuid, soort text, gebruikersnaam text, weergavenaam text, kan_sturen boolean,
               laatste_volgnr bigint, laatste_van_mij boolean, laatste_tekst text, laatste_film_id bigint,
               laatste_verwijderd boolean, laatste_moment timestamptz, ongelezen int, gelezen_tot bigint,
               ander_gelezen_tot bigint, laatste_verborgen boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  return query
    select g.id, g.soort, p.gebruikersnaam::text, p.weergavenaam, intern.mag_sturen(g.id, wie),
           b.volgnr, b.afzender = wie, case when not b.weg then b.tekst end, case when not b.weg then b.film_id end,
           b.verwijderd_at is not null, b.created_at,
           (select count(*)::int from intern.berichten o
            where o.gesprek_id = g.id and o.volgnr > ik.gelezen_tot and o.afzender <> wie and o.verwijderd_at is null),
           ik.gelezen_tot, ander.gelezen_tot, b.weg
    from intern.gesprek_leden ik
    join intern.gesprekken g on g.id = ik.gesprek_id
    join lateral (select x.*, intern.is_verborgen('bericht', x.id) as weg
                  from intern.berichten x where x.gesprek_id = g.id order by x.volgnr desc limit 1) b on true
    left join intern.gesprek_leden ander on ander.gesprek_id = g.id and ander.user_id <> wie
    left join public.profielen p on p.user_id = ander.user_id
    where ik.user_id = wie
    order by b.volgnr desc
    limit 500;
end $$;

create function intern.berichten(gesprek uuid, voor_volgnr bigint default null, na_volgnr bigint default null,
                                 aantal int default 50)
returns table (id uuid, volgnr bigint, van_mij boolean, gebruikersnaam text, weergavenaam text, tekst text,
               film_id bigint, created_at timestamptz, verwijderd boolean, verborgen boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  n int := greatest(1, least(coalesce(aantal, 50), 100));
begin
  perform intern.moet_lid_zijn(gesprek, wie);
  if voor_volgnr is not null and na_volgnr is not null then raise exception 'ongeldig' using errcode = 'P0001'; end if;
  return query
    select y.id, y.volgnr, y.afzender = wie, p.gebruikersnaam::text, p.weergavenaam,
           case when y.weg then '' else y.tekst end, case when not y.weg then y.film_id end, y.created_at,
           y.verwijderd_at is not null, y.weg
    from (
      select x.*, intern.is_verborgen('bericht', x.id) as weg from (
        select * from intern.berichten b
        where b.gesprek_id = gesprek and na_volgnr is null and (voor_volgnr is null or b.volgnr < voor_volgnr)
        order by b.volgnr desc limit n
      ) x
      union all
      select x.*, intern.is_verborgen('bericht', x.id) from (
        select * from intern.berichten b
        where b.gesprek_id = gesprek and na_volgnr is not null and b.volgnr > na_volgnr
        order by b.volgnr limit n
      ) x
    ) y
    left join public.profielen p on p.user_id = y.afzender
    order by y.volgnr;
end $$;

-- ---------- doorgeefluiken in public (security invoker; dit roept de app aan) ----------
create function public.gesprekken()
returns table (id uuid, soort text, gebruikersnaam text, weergavenaam text, kan_sturen boolean,
               laatste_volgnr bigint, laatste_van_mij boolean, laatste_tekst text, laatste_film_id bigint,
               laatste_verwijderd boolean, laatste_moment timestamptz, ongelezen int, gelezen_tot bigint,
               ander_gelezen_tot bigint, laatste_verborgen boolean)
language sql stable security invoker set search_path = '' as $$ select * from intern.gesprekken() $$;
create function public.berichten(gesprek uuid, voor_volgnr bigint default null, na_volgnr bigint default null,
                                 aantal int default 50)
returns table (id uuid, volgnr bigint, van_mij boolean, gebruikersnaam text, weergavenaam text, tekst text,
               film_id bigint, created_at timestamptz, verwijderd boolean, verborgen boolean)
language sql stable security invoker set search_path = '' as $$
  select * from intern.berichten(gesprek, voor_volgnr, na_volgnr, aantal) $$;
create function public.meld(soort text, doel text, reden text, toelichting text default null, film_id bigint default null)
returns boolean
language sql security invoker set search_path = '' as $$ select intern.meld(soort, doel, reden, toelichting, film_id) $$;
create function public.mijn_meldingen()
returns table (soort text, reden text, toelichting text, status text, created_at timestamptz)
language sql stable security invoker set search_path = '' as $$ select * from intern.mijn_meldingen() $$;
create function public.ben_ik_geschorst() returns boolean
language sql stable security invoker set search_path = '' as $$ select intern.ben_ik_geschorst() $$;
create function public.verborgen_tmdb_reviews(ids text[]) returns setof text
language sql stable security invoker set search_path = '' as $$ select * from intern.verborgen_tmdb_reviews(ids) $$;
create function public.open_meldingen()
returns table (soort text, doel text, film_id bigint, gebruikersnaam text, aantal int, redenen text[],
               toelichtingen text[], eerste timestamptz, verborgen boolean, geschorst boolean, inhoud text)
language sql stable security invoker set search_path = '' as $$ select * from intern.open_meldingen() $$;
create function public.handel_af(soort text, doel text, besluit text) returns int
language sql security invoker set search_path = '' as $$ select intern.handel_af(soort, doel, besluit) $$;
create function public.hef_schorsing_op(naam text) returns boolean
language sql security invoker set search_path = '' as $$ select intern.hef_schorsing_op(naam) $$;

-- ---------- rechten ----------
revoke execute on function intern.is_verborgen(text, uuid), intern.is_beheerder(), intern.verberg(text, text, uuid, text),
  intern.zet_terug(text, text), intern.gesprekken(), intern.berichten(uuid, bigint, bigint, int),
  intern.meld(text, text, text, text, bigint), intern.mijn_meldingen(), intern.ben_ik_geschorst(),
  intern.verborgen_tmdb_reviews(text[]), intern.open_meldingen(), intern.handel_af(text, text, text),
  intern.hef_schorsing_op(text)
  from public, anon, authenticated;
grant execute on function intern.gesprekken(), intern.berichten(uuid, bigint, bigint, int),
  intern.meld(text, text, text, text, bigint), intern.mijn_meldingen(), intern.ben_ik_geschorst(),
  intern.verborgen_tmdb_reviews(text[]), intern.open_meldingen(), intern.handel_af(text, text, text),
  intern.hef_schorsing_op(text)
  to authenticated;
revoke execute on function public.gesprekken(), public.berichten(uuid, bigint, bigint, int),
  public.meld(text, text, text, text, bigint), public.mijn_meldingen(), public.ben_ik_geschorst(),
  public.verborgen_tmdb_reviews(text[]), public.open_meldingen(), public.handel_af(text, text, text),
  public.hef_schorsing_op(text)
  from public, anon;
grant execute on function public.gesprekken(), public.berichten(uuid, bigint, bigint, int),
  public.meld(text, text, text, text, bigint), public.mijn_meldingen(), public.ben_ik_geschorst(),
  public.verborgen_tmdb_reviews(text[]), public.open_meldingen(), public.handel_af(text, text, text),
  public.hef_schorsing_op(text)
  to authenticated;

-- ---------- opruimen (dagelijks) ----------
select cron.schedule('kijkboek-meldingen', '37 3 * * *', $cron$
  delete from intern.meldingen where status = 'afgehandeld' and afgehandeld_at < now() - interval '180 days';
  delete from intern.verborgen v where v.soort = 'review'
    and not exists (select 1 from public.kijkbeurten k where k.id::text = v.doel);
  delete from intern.verborgen v where v.soort = 'bericht'
    and not exists (select 1 from intern.berichten b where b.id::text = v.doel);
$cron$);
