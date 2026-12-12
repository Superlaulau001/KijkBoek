-- Migratie 10 (fase 2, blok S3): het profiel van een ander. Zie docs/ontwerp-fase2.md (hoofdstuk 1, 3) en
-- docs/plan-fase2.md (keuzes 1 en 2). Zoals sinds migratie 8: logica in intern (security definer), in public alleen een
-- doorgeefluik (security invoker).
--
-- Anderen lezen jouw films nooit rechtstreeks uit je tabellen: alleen via deze functies, die precies de toegestane
-- velden teruggeven. Nooit: extra, reviewtekst (rev; openbare reviews komen in blok S4 met een eigen functie),
-- verwijderde records.
--
-- Wat je ziet (keuze 1 en 2):
--   geblokkeerd (in welke richting ook) of geen profiel   niets: voor jou bestaat dit profiel niet
--   privé, geen vriend                                    naam, weergavenaam, bio en jullie relatie; geen films, geen lijsten
--   openbaar, geen vriend                                 ook films (cijfer, favoriet, kijkbeurten: datum + cijfer) en lijsten
--   vriend of jezelf                                      ook de kijklijst
--
--   profiel_van(naam)          → gebruikersnaam, weergavenaam, bio, openbaar, relatie, films_zichtbaar, kijklijst_zichtbaar
--                                relatie: 'jezelf' | 'vrienden' | 'binnen' | 'verstuurd' | null
--   films_van(naam, na)        → per pagina van hooguit 1.000 films (op key, na = de laatste key van de vorige pagina);
--                                de app vraagt door tot een lege pagina
--   lijsten_van(naam)          → de lijsten (hooguit 500 per account, grens uit migratie 1)

-- Hoe ver mag ik (auth.uid()) kijken bij doel? → 'geen' | 'profiel' | 'films' | 'alles'
create function intern.kijkrecht(doel uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  open boolean;
begin
  if wie is null or doel is null then return 'geen'; end if;
  if doel = wie then return 'alles'; end if;
  select p.openbaar into open from public.profielen p where p.user_id = doel;
  if not found or intern.blokkade_tussen(wie, doel) then return 'geen'; end if;
  if exists (select 1 from public.vriendschappen v
             where v.a = least(wie, doel) and v.b = greatest(wie, doel) and v.status = 'vrienden') then
    return 'alles';
  end if;
  return case when open then 'films' else 'profiel' end;
end $$;

create function intern.profiel_van(naam text)
returns table (gebruikersnaam text, weergavenaam text, bio text, openbaar boolean, relatie text,
               films_zichtbaar boolean, kijklijst_zichtbaar boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  doel uuid := intern.id_van(naam);
  recht text;
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  recht := intern.kijkrecht(doel);
  if recht = 'geen' then return; end if;
  return query
    select p.gebruikersnaam::text, p.weergavenaam, p.bio, p.openbaar,
           case when doel = wie then 'jezelf'
                when v.status = 'vrienden' then 'vrienden'
                when v.aangevraagd_door = wie then 'verstuurd'
                when v.status = 'verzoek' then 'binnen' end,
           recht in ('films', 'alles'), recht = 'alles'
    from public.profielen p
    left join public.vriendschappen v on v.a = least(wie, doel) and v.b = greatest(wie, doel)
    where p.user_id = doel;
end $$;

create function intern.films_van(naam text, na text default null)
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
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('d', kb.d, 'r', kb.r, 'at', kb.at) order by kb.d, kb.at) as lijst
      from public.kijkbeurten kb
      where kb.user_id = doel and kb.film_key = f.key and kb.deleted_at is null
    ) k on true
    where f.user_id = doel and f.deleted_at is null
      and (na is null or f.key > na)
      -- alleen wat er te zien is: gezien, gewaardeerd of favoriet; alleen-kijklijst alleen voor vrienden
      and (f.rating is not null or f.fav is not null or k.lijst is not null or (kijklijst and f.watch))
    order by f.key
    limit 1000;
end $$;

create function intern.lijsten_van(naam text)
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
    order by l.at nulls last, l.id;
end $$;

-- ---------- de doorgeefluiken in public (security invoker; dit roept de app aan) ----------
create function public.profiel_van(naam text)
returns table (gebruikersnaam text, weergavenaam text, bio text, openbaar boolean, relatie text,
               films_zichtbaar boolean, kijklijst_zichtbaar boolean)
language sql stable security invoker set search_path = '' as $$ select * from intern.profiel_van(naam) $$;
create function public.films_van(naam text, na text default null)
returns table (key text, film_id bigint, custom boolean, t text, rating smallint, fav bigint, watch boolean,
               watch_at bigint, kijkbeurten jsonb)
language sql stable security invoker set search_path = '' as $$ select * from intern.films_van(naam, na) $$;
create function public.lijsten_van(naam text)
returns table (id uuid, name text, items jsonb, at bigint, upd bigint)
language sql stable security invoker set search_path = '' as $$ select * from intern.lijsten_van(naam) $$;

-- ---------- rechten ----------
revoke execute on function intern.kijkrecht(uuid), intern.profiel_van(text), intern.films_van(text, text),
  intern.lijsten_van(text) from public, anon, authenticated;
grant execute on function intern.profiel_van(text), intern.films_van(text, text), intern.lijsten_van(text) to authenticated;
revoke execute on function public.profiel_van(text), public.films_van(text, text), public.lijsten_van(text) from public, anon;
grant execute on function public.profiel_van(text), public.films_van(text, text), public.lijsten_van(text) to authenticated;
