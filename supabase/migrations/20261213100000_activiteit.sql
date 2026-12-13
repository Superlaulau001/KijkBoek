-- Migratie 12 (fase 2, blok S5): activiteit van vrienden. Zie docs/ontwerp-fase2.md (keuze 5).
-- Geen aparte activiteitentabel: de activiteit volgt uit wat er al is. Drie soorten:
--   kijkbeurt  een film gekeken (datum, cijfer; de reviewtekst alleen als die openbaar is), moment = created_at
--              (een Letterboxd-import houdt zijn oude momenten, dus verschijnt niet als een stortvloed);
--   kijklijst  een film op de kijklijst gezet, moment = watch_at (ms);
--   lijst      een nieuwe lijst, moment = created_at.
-- Alleen van vrienden (wederzijds), nooit van jezelf, nooit bij een blokkade (welke kant ook op). Vrienden mogen alles
-- zien (ook bij een privé profiel en de kijklijst), dus geen kijkrecht-check nodig naast de vriendschap.
-- Per pagina, nieuwste eerst, op (moment, id), zodat gelijke momenten niets overslaan of dubbel geven. Per vriend en
-- per soort haalt de functie hooguit één pagina op (via de indexen hieronder); zo blijft het snel met veel vrienden en
-- duizenden films. Een moment meer dan een dag in de toekomst telt niet mee (niemand zet zichzelf zo bovenaan).
-- Alleen TMDB-id's; een titel alleen bij een eigen film (zoals in films_van).

create index kijkbeurten_activiteit on public.kijkbeurten (user_id, created_at desc, id desc) where deleted_at is null;
create index films_kijklijst_activiteit on public.films (user_id, watch_at desc, id desc)
  where watch and watch_at is not null and deleted_at is null;
create index lijsten_activiteit on public.lijsten (user_id, created_at desc, id desc) where deleted_at is null;

create function intern.activiteit(voor_moment timestamptz default null, voor_id uuid default null, aantal int default 30)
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
           k.r, k.d, case when k.openbaar and k.rev <> '' then k.rev end as rev,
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

-- ---------- doorgeefluik en rechten (zoals sinds migratie 8: logica in intern, public alleen doorgeven) ----------
create function public.activiteit(voor_moment timestamptz default null, voor_id uuid default null, aantal int default 30)
returns table (soort text, id uuid, gebruikersnaam text, weergavenaam text, moment timestamptz,
               film_key text, film_id bigint, custom boolean, t text, r smallint, d date, rev text,
               lijst_naam text, lijst_aantal int, lijst_items jsonb)
language sql stable security invoker set search_path = '' as $$
  select * from intern.activiteit(voor_moment, voor_id, aantal) $$;

revoke execute on function intern.activiteit(timestamptz, uuid, int) from public, anon, authenticated;
grant execute on function intern.activiteit(timestamptz, uuid, int) to authenticated;
revoke execute on function public.activiteit(timestamptz, uuid, int) from public, anon;
grant execute on function public.activiteit(timestamptz, uuid, int) to authenticated;
