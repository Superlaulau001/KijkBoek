-- Wat iedereen in een groep deed: van jezelf alleen wat je zag (keuring van 29 december 2026, nummer 17). De app laat je eigen kijklijst en je eigen lijsten daar nooit
-- zien, die ken je al. Maar ze telden wel mee in de 30 die er per keer mee gaan. Zette je op een avond 30 films op je kijklijst, dan bleef er van de groep niets over.
-- Verder verandert er niets: bij Activiteiten (alleen je vrienden) sta je er zelf niet tussen.

-- gelijk aan 20261228140000_groepen_lichter.sql, met vr.ander erbij
create or replace function intern.activiteit_uit(ids uuid[], alles_van uuid[], voor_moment timestamptz, voor_id uuid, aantal int)
returns table (soort text, id uuid, gebruikersnaam text, weergavenaam text, moment timestamptz,
               film_key text, film_id bigint, custom boolean, t text, r smallint, d date, rev text,
               lijst_naam text, lijst_aantal int, lijst_items jsonb)
language plpgsql stable security definer set search_path = '' as $$
declare
  n int := least(greatest(coalesce(aantal, 30), 1), 50);
  max_id constant uuid := 'ffffffff-ffff-ffff-ffff-ffffffffffff';
  toekomst timestamptz := now() + interval '1 day';
  g_moment timestamptz := least(coalesce(voor_moment, toekomst), toekomst);
  g_id uuid := case when voor_moment is null or voor_moment > toekomst then max_id else coalesce(voor_id, max_id) end;
  g_ms_exact numeric := pg_catalog.date_part('epoch', g_moment)::numeric * 1000;
  g_ms bigint := pg_catalog.floor(g_ms_exact)::bigint;
  g_id_ms uuid := case when g_ms_exact = g_ms then g_id else max_id end;
begin
  return query
  with vr as (
    select p.user_id as uid, p.gebruikersnaam::text as naam, p.weergavenaam as wnaam, p.user_id = any (alles_van) as alles, p.user_id is distinct from auth.uid() as ander from public.profielen p where p.user_id = any (ids)
  ),
  kies as (
    select * from (
      select 1 as s, k.id as kid, vr.uid, k.created_at as mom from vr cross join lateral (
        select kb.id, kb.created_at from public.kijkbeurten kb where kb.user_id = vr.uid and kb.deleted_at is null and kb.created_at > 'epoch' and (kb.created_at, kb.id) < (g_moment, g_id)
        order by kb.created_at desc, kb.id desc limit n) k
      union all
      select 2, f.id, vr.uid, pg_catalog.to_timestamp(f.watch_at / 1000.0) from vr cross join lateral (
        select fl.id, fl.watch_at from public.films fl where vr.alles and vr.ander and fl.user_id = vr.uid and fl.watch and fl.watch_at > 0 and fl.deleted_at is null and (fl.watch_at, fl.id) < (g_ms, g_id_ms)
        order by fl.watch_at desc, fl.id desc limit n) f
      union all
      select 3, l.id, vr.uid, l.created_at from vr cross join lateral (
        select li.id, li.created_at from public.lijsten li where vr.ander and li.user_id = vr.uid and li.deleted_at is null and li.created_at > 'epoch' and (li.created_at, li.id) < (g_moment, g_id)
          and not intern.is_verborgen('lijst', li.id)
        order by li.created_at desc, li.id desc limit n) l
    ) x order by x.mom desc, x.kid desc limit n
  )
  select case z.s when 1 then 'kijkbeurt' when 2 then 'kijklijst' else 'lijst' end, z.kid, vr.naam, vr.wnaam, z.mom,
         case z.s when 1 then k.film_key when 2 then w.key end,
         case z.s when 1 then coalesce(fi.film_id, case when length(k.film_key) <= 16 then substring(k.film_key from 2)::bigint end) when 2 then w.film_id end,
         case z.s when 1 then coalesce(fi.custom, false) when 2 then w.custom end,
         case z.s when 1 then case when fi.custom then fi.t end when 2 then case when w.custom then w.t end end,
         k.r, k.d, case when k.openbaar and k.rev <> '' and not intern.is_verborgen('review', k.id) then k.rev end,
         l.name, case when z.s = 3 then pg_catalog.jsonb_array_length(l.items) end, case when z.s = 3 then pg_catalog.jsonb_path_query_array(l.items, '$[0 to 3]') end
  from kies z join vr on vr.uid = z.uid
  left join public.kijkbeurten k on z.s = 1 and k.id = z.kid
  left join public.films fi on z.s = 1 and fi.user_id = z.uid and fi.key = k.film_key and fi.deleted_at is null
  left join public.films w on z.s = 2 and w.id = z.kid
  left join public.lijsten l on z.s = 3 and l.id = z.kid
  order by z.mom desc, z.kid desc;
end $$;
