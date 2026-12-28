-- Migratie 46 (docs/plan-drukte.md, stap 5): Activiteiten, Groepen en de lijst met gesprekken lichter. De app merkt er alleen van dat het sneller is.
-- 1. intern.activiteit_uit: eerst kiezen welke items op de pagina komen, en pas daarna de film, de review en de lijst erbij zoeken. Zelfde uitkomst.
-- 2. intern.gesprekken: ongelezen berichten tellen tot 100. De app toont daarboven toch '99+', en in een volle quizgroep zijn het er zo duizend.
-- 3. groepen_laatste (nieuw): van al je groepen in één keer de laatst geziene film, voor de kaarten bij Groepen. Dat was één vraag per groep.

-- ---------- 1. activiteit ----------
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
    select p.user_id as uid, p.gebruikersnaam::text as naam, p.weergavenaam as wnaam, p.user_id = any (alles_van) as alles from public.profielen p where p.user_id = any (ids)
  ),
  kies as (
    select * from (
      select 1 as s, k.id as kid, vr.uid, k.created_at as mom from vr cross join lateral (
        select kb.id, kb.created_at from public.kijkbeurten kb where kb.user_id = vr.uid and kb.deleted_at is null and kb.created_at > 'epoch' and (kb.created_at, kb.id) < (g_moment, g_id)
        order by kb.created_at desc, kb.id desc limit n) k
      union all
      select 2, f.id, vr.uid, pg_catalog.to_timestamp(f.watch_at / 1000.0) from vr cross join lateral (
        select fl.id, fl.watch_at from public.films fl where vr.alles and fl.user_id = vr.uid and fl.watch and fl.watch_at > 0 and fl.deleted_at is null and (fl.watch_at, fl.id) < (g_ms, g_id_ms)
        order by fl.watch_at desc, fl.id desc limit n) f
      union all
      select 3, l.id, vr.uid, l.created_at from vr cross join lateral (
        select li.id, li.created_at from public.lijsten li where li.user_id = vr.uid and li.deleted_at is null and li.created_at > 'epoch' and (li.created_at, li.id) < (g_moment, g_id)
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

-- ---------- 2. de lijst met gesprekken: gelijk aan migratie 37, alleen het tellen stopt bij 100 ----------
create or replace function intern.gesprekken()
returns table (id uuid, soort text, gebruikersnaam text, weergavenaam text, kan_sturen boolean,
               laatste_volgnr bigint, laatste_van_mij boolean, laatste_tekst text, laatste_film_id bigint,
               laatste_verwijderd boolean, laatste_moment timestamptz, ongelezen int, gelezen_tot bigint,
               ander_gelezen_tot bigint, laatste_verborgen boolean,
               naam text, leden int, gezichten jsonb, gedempt boolean, laatste_van text, laatste_van_naam text,
               laatste_kaart text, quiz jsonb)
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
           coalesce(b.verwijderd_at is not null, false), coalesce(b.created_at, q.open_op, ik.created_at),
           (select count(*)::int from (select 1 from intern.berichten o
            where o.gesprek_id = g.id and o.volgnr > ik.gelezen_tot and o.afzender is distinct from wie and o.verwijderd_at is null
              and (z.een or not coalesce(o.afzender = any (weg), false)) limit 100) t),
           ik.gelezen_tot, ander.gelezen_tot, coalesce(b.dicht, false),
           g.naam, gr.leden, gr.gezichten, ik.gedempt,
           case when not b.vreemd then pb.gebruikersnaam::text end, case when not b.vreemd then pb.weergavenaam end,
           case when not b.dicht then b.kaart end,
           case when q.id is not null then pg_catalog.jsonb_build_object('id', q.id, 'genre', q.genre, 'maandag', q.maandag, 'open_op', q.open_op, 'sluit_op', q.sluit_op) end
    from intern.gesprek_leden ik
    join intern.gesprekken g on g.id = ik.gesprek_id
    cross join lateral (select g.soort in ('twee', 'fillem') as een) z   -- een gesprek met één ander: daar verbergt een blokkade niets
    left join lateral (
      select y.id, y.genre, y.maandag, y.afgezegd_op, case when g.soort = 'quiz' then intern.quiz_eind(y.start_op) end as open_op,
             case when g.soort = 'quiz' then y.sluit_op end as sluit_op
      from intern.quizzen y
      where y.id = case g.soort when 'quiz' then (select qg.id from intern.quizzen qg where qg.gesprek_id = g.id)
                                when 'fillem' then (select pr.quiz_id from intern.quiz_prijzen pr where pr.gesprek_id = g.id) end) q on true
    left join lateral (
      select x.*, not z.een and coalesce(x.afzender = any (weg), false) as vreemd,
             intern.is_verborgen('bericht', x.id) or (not z.een and coalesce(x.afzender = any (weg), false)) as dicht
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
            where l.gesprek_id = g.id and not (l.user_id = any (weg))) m where not z.een) gr on not z.een   -- twee keer: alleen dan slaat Postgres het tellen over
    where ik.user_id = wie and case g.soort when 'groep' then true
                                            when 'quiz' then q.afgezegd_op is null and pg_catalog.now() >= q.open_op and pg_catalog.now() < q.sluit_op
                                            else b.volgnr is not null end
    order by coalesce(b.created_at, q.open_op, ik.created_at) desc, b.volgnr desc nulls last, g.id
    limit 500;
end $$;

-- ---------- 3. de laatste film van elke groep ----------
-- Hooguit 50 groepen per keer. Een groep waar je niet in zit, of waar je van niemand films mag zien, geeft geen rij. Regels als in groep_zaal.
create function intern.groepen_laatste(wil uuid[])
returns table (gesprek uuid, id uuid, gebruikersnaam text, weergavenaam text, moment timestamptz, film_key text, film_id bigint,
               custom boolean, t text, r smallint, d date, rev text)
language plpgsql stable security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  return query
    select g.id, y.kid, y.naam, y.wnaam, y.mom, y.film_key,
           coalesce(fi.film_id, case when length(y.film_key) <= 16 then substring(y.film_key from 2)::bigint end),
           coalesce(fi.custom, false), case when fi.custom then fi.t end, y.r, y.d,
           case when y.openbaar and y.rev <> '' and not intern.is_verborgen('review', y.kid) then y.rev end
    from intern.gesprekken g
    join intern.gesprek_leden ik on ik.gesprek_id = g.id and ik.user_id = wie
    cross join lateral (
      select k.id as kid, l.user_id as uid, p.gebruikersnaam::text as naam, p.weergavenaam as wnaam, k.created_at as mom, k.film_key, k.r, k.d, k.openbaar, k.rev
      from intern.gesprek_leden l
      join public.profielen p on p.user_id = l.user_id
      cross join lateral (
        select kb.* from public.kijkbeurten kb
        where kb.user_id = l.user_id and kb.deleted_at is null and kb.created_at > 'epoch' and kb.created_at < pg_catalog.now() + interval '1 day'
        order by kb.created_at desc, kb.id desc limit 1
      ) k
      where l.gesprek_id = g.id and intern.kijkrecht(l.user_id) in ('films', 'alles')
      order by k.created_at desc, k.id desc limit 1
    ) y
    left join public.films fi on fi.user_id = y.uid and fi.key = y.film_key and fi.deleted_at is null
    where g.soort = 'groep' and g.id = any (wil[1:50]);
end $$;
create function public.groepen_laatste(wil uuid[])
returns table (gesprek uuid, id uuid, gebruikersnaam text, weergavenaam text, moment timestamptz, film_key text, film_id bigint,
               custom boolean, t text, r smallint, d date, rev text)
language sql stable security invoker set search_path = '' as $$ select * from intern.groepen_laatste(wil) $$;
revoke execute on function intern.groepen_laatste(uuid[]) from public, anon, authenticated, service_role;
grant execute on function intern.groepen_laatste(uuid[]) to authenticated;
revoke execute on function public.groepen_laatste(uuid[]) from public, anon;
grant execute on function public.groepen_laatste(uuid[]) to authenticated;
