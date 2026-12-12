-- Migratie 11 (fase 2, blok S4): openbare reviews. Zie docs/plan-fase2.md ('Reviews') en docs/ontwerp-fase2.md
-- (hoofdstuk 2 'kijkbeurten: twee nieuwe kolommen', 3). Zoals sinds migratie 8: logica in intern (security definer), in
-- public alleen een doorgeefluik (security invoker).
--
-- kijkbeurten.openbaar   Standaard false: alles wat al bestaat blijft privé, en wat een oudere app-versie nieuw
--                        aanmaakt ook. Stuurt een oudere app-versie een bestaande kijkbeurt opnieuw (zonder deze
--                        kolom), dan blijft de waarde op de server staan (sync_kijkbeurten hieronder).
-- reviews_van_film       Openbare reviews onder een film (alleen TMDB-films): eerst die van vrienden (vrienden = true),
--                        dan die van anderen (false), elk nieuwste eerst, per pagina. Alleen gebruikersnaam,
--                        weergavenaam, cijfer, tekst en datum (en het id, voor melden in blok S6). Ook van een privé
--                        profiel (keuze 2). Niet: je eigen reviews, geblokkeerd (in welke richting ook), mensen zonder
--                        profiel, 'Alleen voor mij', verwijderd of leeg.
-- films_van              (migratie 10) geeft nu bij een openbare review ook de tekst; 'Alleen voor mij' nooit.

alter table public.kijkbeurten add column openbaar boolean not null default false;
comment on column public.kijkbeurten.openbaar is 'Openbare review (iedereen ziet hem onder de film) of alleen voor jezelf (standaard).';
create index kijkbeurten_reviews on public.kijkbeurten (film_key, created_at desc, id desc)
  where openbaar and rev is not null and rev <> '' and deleted_at is null;

-- ---------- sync: openbaar erbij; ontbreekt hij, dan blijft de waarde op de server ----------
create or replace function public.sync_kijkbeurten(rijen jsonb) returns setof public.kijkbeurten
language sql security invoker set search_path = '' as $$
  with invoer as (
    select r.* from jsonb_to_recordset(rijen) as r(id uuid, created_at timestamptz, deleted_at timestamptz, extra jsonb,
      film_key text, d date, r smallint, rev text, at bigint, openbaar boolean)
  )
  insert into public.kijkbeurten as k (id, created_at, deleted_at, extra, film_key, d, r, rev, at, openbaar)
  select i.id, coalesce(i.created_at, now()), i.deleted_at, coalesce(i.extra, '{}'::jsonb), i.film_key, i.d, i.r, i.rev, i.at,
         coalesce(i.openbaar, false)
    from invoer i
  on conflict (id) do update set
    deleted_at = excluded.deleted_at, extra = excluded.extra, film_key = excluded.film_key, d = excluded.d,
    r = excluded.r, rev = excluded.rev, at = excluded.at,
    openbaar = coalesce((select i2.openbaar from invoer i2 where i2.id = excluded.id), k.openbaar)
  returning k.*;
$$;

-- ---------- reviews onder een film ----------
create function intern.reviews_van_film(film_key text, vrienden boolean, voor_moment timestamptz default null,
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
      and exists (select 1 from public.vriendschappen v
                  where v.a = least(wie, k.user_id) and v.b = greatest(wie, k.user_id) and v.status = 'vrienden') = vrienden
      and (voor_moment is null or (k.created_at, k.id) < (voor_moment, coalesce(voor_id, 'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid)))
    order by k.created_at desc, k.id desc
    limit n;
end $$;

-- ---------- films_van (migratie 10): nu met de tekst van openbare reviews ----------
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
                 || case when kb.openbaar and kb.rev <> '' then pg_catalog.jsonb_build_object('rev', kb.rev) else '{}'::jsonb end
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

-- ---------- doorgeefluik en rechten ----------
create function public.reviews_van_film(film_key text, vrienden boolean, voor_moment timestamptz default null,
  voor_id uuid default null, aantal int default 20)
returns table (id uuid, gebruikersnaam text, weergavenaam text, r smallint, rev text, d date, created_at timestamptz)
language sql stable security invoker set search_path = '' as $$
  select * from intern.reviews_van_film(film_key, vrienden, voor_moment, voor_id, aantal) $$;

revoke execute on function intern.reviews_van_film(text, boolean, timestamptz, uuid, int) from public, anon, authenticated;
grant execute on function intern.reviews_van_film(text, boolean, timestamptz, uuid, int) to authenticated;
revoke execute on function public.reviews_van_film(text, boolean, timestamptz, uuid, int) from public, anon;
grant execute on function public.reviews_van_film(text, boolean, timestamptz, uuid, int) to authenticated;
