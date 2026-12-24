-- Migratie 37: de gouden stoel (docs/plan-quiz.md, 'De gouden stoel'; docs/ontwerp/quiz/techniek.md).
-- Wie in één keer minstens 50 geziene films uit een andere filmapp overzet, heeft in elke groep een gouden stoel.
--
-- De app leest dat bestand zelf, op je eigen toestel. Daarna bewaart hij één voorkeur: import = {"films": 214, "op": …}, met hoeveel geziene films
-- hij herkende. De server telt na: goud is die voorkeur met minstens 50 films, en minstens 50 herkende, geziene films in het account. Dat laatste
-- kan pas als de films er zijn. De sync stuurt ze daarom altijd vóór de voorkeuren (core/store/sync.js).
--
-- intern.goud             wie een gouden stoel heeft. Een trigger op de voorkeuren houdt dat bij, zodat een ledenlijst van 250 mensen het kan
--                         opzoeken en niets hoeft te tellen. Haal je daarna films weg, dan blijft de stoel goud. Wis je alles, dan is hij weg.
-- voorkeuren              van import blijft het hoogste aantal staan. Een toestel dat je vorige import nog niet kent, kan een kleiner getal opsturen; dat
--                         haalt je stoel niet weg.
-- groep_leden             + goud
-- gesprekken              + goud bij elk van de gezichten (dezelfde kolommen als in migratie 24)

-- Een voorkeur erbij. Eerst deze migratie, dan pas een app die hem opstuurt (flags.goud): anders weigert de server hem.
alter table public.voorkeuren drop constraint voorkeuren_naam;
alter table public.voorkeuren add constraint voorkeuren_naam check (name in ('diensten', 'mensen', 'swipeNee', 'mascotte', 'import'));

create table intern.goud (
  user_id uuid primary key references auth.users (id) on delete cascade,
  films   int not null,                                  -- zoveel herkende de app er in het bestand
  op      timestamptz not null default pg_catalog.now()  -- sinds wanneer de stoel goud is
);
comment on table intern.goud is 'Wie een gouden stoel heeft (migratie 37). Bijgehouden door een trigger op public.voorkeuren.';
alter table intern.goud enable row level security;
revoke all on table intern.goud from public, anon, authenticated, service_role;

-- De grens. De app kent hem ook (GOUD_MIN in src/features/import/goud.js; test/goud.test.js bewaakt dat ze gelijk zijn).
create function intern.goud_min() returns int language sql immutable set search_path = '' as $$ select 50 $$;

-- Hoeveel verschillende films heeft iemand gezien? Alleen films van TMDB: een film die je zelf toevoegt, kan iedereen verzinnen. Stopt bij 'genoeg'.
create function intern.geziene_films(wie uuid, genoeg int) returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from (
    select k.film_key from public.kijkbeurten k
    where k.user_id = wie and k.deleted_at is null and k.film_key ~ '^m[1-9][0-9]{0,8}$'
      and exists (select 1 from public.films f where f.user_id = wie and f.key = k.film_key and not f.custom and f.deleted_at is null)
    group by k.film_key limit genoeg) x
$$;

-- Leest iemand later een kleiner bestand in, dan blijft staan wat er stond. De app doet dat ook, maar die weet niet altijd wat er op je andere toestel gebeurde.
create function intern.import_hoogste() returns trigger
language plpgsql set search_path = '' as $$
begin
  if pg_catalog.jsonb_typeof(old.value -> 'films') = 'number'
    and (pg_catalog.jsonb_typeof(new.value -> 'films') is distinct from 'number' or (new.value ->> 'films')::numeric < (old.value ->> 'films')::numeric)
  then new.value := old.value; end if;
  return new;
end $$;
create trigger voorkeuren_import_hoogste before update on public.voorkeuren
  for each row when (old.name = 'import' and new.name = 'import' and old.deleted_at is null and new.deleted_at is null) execute function intern.import_hoogste();

create function intern.goud_bijwerken() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := case when tg_op = 'DELETE' then old.user_id else new.user_id end;
  aantal int := 0;
begin
  if tg_op <> 'DELETE' and new.name = 'import' and new.deleted_at is null and pg_catalog.jsonb_typeof(new.value -> 'films') = 'number' then
    aantal := pg_catalog.floor(greatest(0, least((new.value ->> 'films')::numeric, 1000000)))::int;
  end if;
  if aantal >= intern.goud_min() and intern.geziene_films(wie, intern.goud_min()) >= intern.goud_min() then
    insert into intern.goud as g (user_id, films) values (wie, aantal)
    on conflict (user_id) do update set films = excluded.films where g.films <> excluded.films;
  elsif aantal < intern.goud_min() then
    delete from intern.goud g where g.user_id = wie;
  end if;
  return null;
end $$;
create trigger voorkeuren_goud after insert on public.voorkeuren
  for each row when (new.name = 'import') execute function intern.goud_bijwerken();
create trigger voorkeuren_goud_anders after update on public.voorkeuren
  for each row when (old.name = 'import' or new.name = 'import') execute function intern.goud_bijwerken();
create trigger voorkeuren_goud_weg after delete on public.voorkeuren
  for each row when (old.name = 'import') execute function intern.goud_bijwerken();

-- ---------- groep_leden (migratie 24): + goud. De uitvoer verandert, dus eerst weg. ----------
drop function public.groep_leden(uuid);
drop function intern.groep_leden(uuid);
create function intern.groep_leden(gesprek uuid)
returns table (gebruikersnaam text, weergavenaam text, rol text, relatie text, films_zichtbaar boolean, goud boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
begin
  perform intern.moet_groepslid_zijn(gesprek, wie);
  return query
    select p.gebruikersnaam::text, p.weergavenaam, l.rol,
           case when l.user_id = wie then 'jezelf'
                when v.status = 'vrienden' then 'vrienden'
                when v.aangevraagd_door = wie then 'verstuurd'
                when v.status = 'verzoek' then 'binnen' end,
           r.recht in ('films', 'alles'), gd.user_id is not null
    from intern.gesprek_leden l
    join public.profielen p on p.user_id = l.user_id
    cross join lateral (select intern.kijkrecht(l.user_id) as recht) r
    left join public.vriendschappen v on v.a = least(wie, l.user_id) and v.b = greatest(wie, l.user_id) and l.user_id <> wie
    left join intern.goud gd on gd.user_id = l.user_id
    where l.gesprek_id = gesprek and r.recht <> 'geen'
    order by l.created_at, p.gebruikersnaam;
end $$;
create function public.groep_leden(gesprek uuid)
returns table (gebruikersnaam text, weergavenaam text, rol text, relatie text, films_zichtbaar boolean, goud boolean)
language sql stable security invoker set search_path = '' as $$ select * from intern.groep_leden(gesprek) $$;

-- ---------- gesprekken (migratie 24): alleen 'goud' bij de gezichten is nieuw ----------
create or replace function intern.gesprekken()
returns table (id uuid, soort text, gebruikersnaam text, weergavenaam text, kan_sturen boolean,
               laatste_volgnr bigint, laatste_van_mij boolean, laatste_tekst text, laatste_film_id bigint,
               laatste_verwijderd boolean, laatste_moment timestamptz, ongelezen int, gelezen_tot bigint,
               ander_gelezen_tot bigint, laatste_verborgen boolean,
               naam text, leden int, gezichten jsonb, gedempt boolean, laatste_van text, laatste_van_naam text)
language plpgsql stable security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  weg uuid[];
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  select coalesce(pg_catalog.array_agg(x), '{}') into weg from intern.onzichtbaar_voor(wie) x;
  return query
    select g.id, g.soort, p.gebruikersnaam::text, p.weergavenaam, intern.mag_sturen(g.id, wie),
           b.volgnr, coalesce(b.afzender = wie, false), case when not b.dicht then b.tekst end, case when not b.dicht then b.film_id end,
           coalesce(b.verwijderd_at is not null, false), coalesce(b.created_at, ik.created_at),
           (select count(*)::int from intern.berichten o
            where o.gesprek_id = g.id and o.volgnr > ik.gelezen_tot and o.afzender <> wie and o.verwijderd_at is null
              and (g.soort <> 'groep' or not (o.afzender = any (weg)))),
           ik.gelezen_tot, ander.gelezen_tot, coalesce(b.dicht, false),
           g.naam, gr.leden, gr.gezichten, ik.gedempt,
           case when not b.vreemd then pb.gebruikersnaam::text end, case when not b.vreemd then pb.weergavenaam end
    from intern.gesprek_leden ik
    join intern.gesprekken g on g.id = ik.gesprek_id
    left join lateral (
      select x.*, g.soort = 'groep' and x.afzender = any (weg) as vreemd,
             intern.is_verborgen('bericht', x.id) or (g.soort = 'groep' and x.afzender = any (weg)) as dicht
      from intern.berichten x where x.gesprek_id = g.id and x.volgnr > ik.vanaf order by x.volgnr desc limit 1) b on true
    left join public.profielen pb on pb.user_id = b.afzender
    left join intern.gesprek_leden ander on g.soort = 'twee' and ander.gesprek_id = g.id and ander.user_id <> wie
    left join public.profielen p on p.user_id = ander.user_id
    left join lateral (
      select count(*)::int as leden,
             pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('gebruikersnaam', m.gebruikersnaam, 'weergavenaam', m.weergavenaam,
                                                                'goud', exists (select 1 from intern.goud gd where gd.user_id = m.user_id))
                                  order by m.nr) filter (where m.nr <= 7) as gezichten
      from (select l.user_id, pl.gebruikersnaam, pl.weergavenaam,
                   pg_catalog.row_number() over (order by l.user_id <> wie, l.created_at, pl.gebruikersnaam) as nr
            from intern.gesprek_leden l join public.profielen pl on pl.user_id = l.user_id
            where l.gesprek_id = g.id and not (l.user_id = any (weg))) m
      where g.soort = 'groep') gr on g.soort = 'groep'
    where ik.user_id = wie and (g.soort = 'groep' or b.volgnr is not null)
    order by coalesce(b.created_at, ik.created_at) desc, b.volgnr desc nulls last, g.id
    limit 500;
end $$;

-- ---------- rechten ----------
revoke execute on function intern.goud_min(), intern.geziene_films(uuid, int), intern.import_hoogste(), intern.goud_bijwerken(), intern.groep_leden(uuid)
  from public, anon, authenticated, service_role;
grant execute on function intern.groep_leden(uuid) to authenticated;
revoke execute on function public.groep_leden(uuid) from public, anon, authenticated, service_role;
grant execute on function public.groep_leden(uuid) to authenticated;
