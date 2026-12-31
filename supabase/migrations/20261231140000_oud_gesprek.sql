-- Migratie 54 (keuring van 29 december 2026, nummer 25, 27 en 66): wat je in een oud gesprek nog van de ander ziet.
-- 1. Blokkeerde iemand jou, dan blijft jullie gesprek staan, maar je ziet niet meer hoe diegene heet: daar staat 'Verwijderd account', zoals het in een groep al ging. De
--    berichten blijven: die had je al. 'Gelezen' zie je allebei niet meer. Ook in je eigen lijst met geblokkeerden en in 'Mijn gegevens downloaden' geen nieuwe naam.
-- 2. Is iemand geschorst, dan zie je in jullie gesprek ook zijn berichten niet meer. Wat je zelf schreef, blijft. Heft beheer de schorsing op, dan is alles terug.
-- 3. Zit je niet meer in een groep, dan staat in 'Mijn gegevens downloaden' bij jouw berichten 'Groep', en niet hoe die groep later is gaan heten (nummer 66).
-- De app toont een ander zonder naam en een verborgen bericht al langer goed: oude versies kunnen hier dus ook mee omgaan.

-- ---------- 1. van wie je de naam niet ziet ----------
-- Wie jou blokkeerde, en wie geschorst is. Blokkeerde je zelf iemand, dan blijft zijn naam staan: zo vind je het gesprek terug.
create function intern.naamloos_voor(wie uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select k.blokker from public.blokkades k where k.geblokkeerd = wie
  union select s.user_id from intern.geschorst s where s.user_id <> wie
$$;
revoke execute on function intern.naamloos_voor(uuid) from public, anon, authenticated, service_role;

-- ---------- 2. je gesprekken: gelijk aan 20261228140000_groepen_lichter.sql, met naamloos en stil erbij ----------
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
  weg uuid[];        -- van wie je in een groep niets ziet
  naamloos uuid[];   -- van wie je ook in jullie eigen gesprek niet ziet hoe hij heet
  stil uuid[];       -- geschorst: ook zijn berichten niet
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  select coalesce(pg_catalog.array_agg(x), '{}') into weg from intern.onzichtbaar_voor(wie) x;
  select coalesce(pg_catalog.array_agg(x), '{}') into naamloos from intern.naamloos_voor(wie) x;
  select coalesce(pg_catalog.array_agg(s.user_id), '{}') into stil from intern.geschorst s where s.user_id <> wie;
  return query
    select g.id, g.soort, p.gebruikersnaam::text, p.weergavenaam, intern.mag_sturen(g.id, wie),
           b.volgnr, coalesce(b.afzender = wie, false), case when not b.dicht then b.tekst end, case when not b.dicht then b.film_id end,
           coalesce(b.verwijderd_at is not null, false), coalesce(b.created_at, q.open_op, ik.created_at),
           (select count(*)::int from (select 1 from intern.berichten o
            where o.gesprek_id = g.id and o.volgnr > ik.gelezen_tot and o.afzender is distinct from wie and o.verwijderd_at is null
              and not coalesce(o.afzender = any (case when z.een then stil else weg end), false) limit 100) t),
           ik.gelezen_tot, case when ander.user_id = any (weg) then 0 else ander.gelezen_tot end, coalesce(b.dicht, false),
           g.naam, gr.leden, gr.gezichten, ik.gedempt,
           pb.gebruikersnaam::text, pb.weergavenaam,
           case when not b.dicht then b.kaart end,
           case when q.id is not null then pg_catalog.jsonb_build_object('id', q.id, 'genre', q.genre, 'maandag', q.maandag, 'open_op', q.open_op, 'sluit_op', q.sluit_op) end
    from intern.gesprek_leden ik
    join intern.gesprekken g on g.id = ik.gesprek_id
    cross join lateral (select g.soort in ('twee', 'fillem') as een) z   -- een gesprek met één ander: na een blokkade blijven de berichten staan
    left join lateral (
      select y.id, y.genre, y.maandag, y.afgezegd_op, case when g.soort = 'quiz' then intern.quiz_eind(y.start_op) end as open_op,
             case when g.soort = 'quiz' then y.sluit_op end as sluit_op
      from intern.quizzen y
      where y.id = case g.soort when 'quiz' then (select qg.id from intern.quizzen qg where qg.gesprek_id = g.id)
                                when 'fillem' then (select pr.quiz_id from intern.quiz_prijzen pr where pr.gesprek_id = g.id) end) q on true
    left join lateral (
      select x.*, v.vreemd, intern.is_verborgen('bericht', x.id) or v.vreemd as dicht
      from intern.berichten x cross join lateral (select coalesce(x.afzender = any (case when z.een then stil else weg end), false) as vreemd) v
      where x.gesprek_id = g.id and x.volgnr > ik.vanaf order by x.volgnr desc limit 1) b on true
    left join public.profielen pb on pb.user_id = b.afzender and not b.vreemd and not (z.een and b.afzender = any (naamloos))
    left join intern.gesprek_leden ander on g.soort = 'twee' and ander.gesprek_id = g.id and ander.user_id <> wie
    left join public.profielen p on p.user_id = ander.user_id and not (ander.user_id = any (naamloos))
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

-- ---------- 3. de berichten: gelijk aan 20261225120000_quiz_chat.sql, met naamloos en stil erbij ----------
create or replace function intern.berichten(gesprek uuid, voor_volgnr bigint default null, na_volgnr bigint default null, aantal int default 50)
returns table (id uuid, volgnr bigint, van_mij boolean, gebruikersnaam text, weergavenaam text, tekst text,
               film_id bigint, created_at timestamptz, verwijderd boolean, verborgen boolean, kaart text)
language plpgsql stable security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  n int := greatest(1, least(coalesce(aantal, 50), 100));
  groep boolean;
  vanaf bigint;
  ander uuid;          -- bij een gesprek met één ander
  naamloos boolean;    -- je ziet niet hoe die heet
  stil boolean;        -- en ook zijn berichten niet: hij is geschorst
begin
  perform intern.moet_lid_zijn(gesprek, wie);
  if voor_volgnr is not null and na_volgnr is not null then raise exception 'ongeldig' using errcode = 'P0001'; end if;
  select g.soort in ('groep', 'quiz'), l.vanaf into groep, vanaf
  from intern.gesprekken g join intern.gesprek_leden l on l.gesprek_id = g.id and l.user_id = wie where g.id = gesprek;
  if not groep then ander := intern.ander_in(gesprek, wie); end if;
  naamloos := ander is not null and exists (select 1 from intern.naamloos_voor(wie) x where x = ander);
  stil := ander is not null and intern.is_geschorst(ander);
  return query
    select z.id, z.volgnr, coalesce(z.afzender = wie, false), p.gebruikersnaam::text, p.weergavenaam,
           case when z.weg or z.vreemd then '' else z.tekst end, case when not (z.weg or z.vreemd) then z.film_id end, z.created_at,
           z.verwijderd_at is not null, z.weg or z.vreemd, case when not z.weg then z.kaart end
    from (
      select y.*, intern.is_verborgen('bericht', y.id) as weg,
             y.afzender is not null and y.afzender <> wie and case when groep then intern.blokkade_tussen(wie, y.afzender) else stil end as vreemd
      from (
        (select * from intern.berichten b
         where b.gesprek_id = gesprek and na_volgnr is null and b.volgnr > vanaf and (voor_volgnr is null or b.volgnr < voor_volgnr)
         order by b.volgnr desc limit n)
        union all
        (select * from intern.berichten b
         where b.gesprek_id = gesprek and na_volgnr is not null and b.volgnr > greatest(na_volgnr, vanaf)
         order by b.volgnr limit n)
      ) y
    ) z
    left join public.profielen p on p.user_id = z.afzender and not z.vreemd and not (naamloos and z.afzender <> wie)
    order by z.volgnr;
end $$;

-- ---------- 4. gelezen: gelijk aan 20261225120000_quiz_chat.sql, maar na een blokkade alleen een seintje naar je eigen toestellen ----------
create or replace function intern.gelezen(gesprek uuid, volgnr bigint) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  hoogste bigint;
begin
  perform intern.moet_lid_zijn(gesprek, wie);
  select max(b.volgnr) into hoogste from intern.berichten b where b.gesprek_id = gesprek;
  update intern.gesprek_leden l set gelezen_tot = least(gelezen.volgnr, coalesce(hoogste, 0))
  where l.gesprek_id = gesprek and l.user_id = wie and l.gelezen_tot < least(gelezen.volgnr, coalesce(hoogste, 0));
  if not found then return false; end if;
  if exists (select 1 from intern.gesprekken g where g.id = gesprek and g.soort = 'twee') and not intern.blokkade_tussen(wie, intern.ander_in(gesprek, wie)) then
    perform intern.sein(gesprek, 'gelezen', least(gelezen.volgnr, hoogste));
  else
    perform intern.sein_aan(wie, gesprek, 'gelezen', least(gelezen.volgnr, hoogste));
  end if;
  return true;
end $$;

-- ---------- 5. 'Mijn gegevens downloaden': gelijk aan 20261225120000_quiz_chat.sql, zonder de naam van wie jou blokkeerde of geschorst is ----------
create or replace function intern.mijn_berichten(na_volgnr bigint default null, aantal int default 1000)
returns table (id uuid, volgnr bigint, gesprek_id uuid, aan text, tekst text, film_id bigint, created_at timestamptz,
               verwijderd boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  naamloos uuid[];
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  select coalesce(pg_catalog.array_agg(x), '{}') into naamloos from intern.naamloos_voor(wie) x;
  return query
    select b.id, b.volgnr, b.gesprek_id,
           case g.soort when 'groep' then case when exists (select 1 from intern.gesprek_leden l where l.gesprek_id = g.id and l.user_id = wie) then g.naam else 'Groep' end
                        when 'quiz' then 'Filmquiz' when 'fillem' then 'Fillem'
                        else (select p.gebruikersnaam::text from public.profielen p where p.user_id = intern.ander_in(g.id, wie) and not (p.user_id = any (naamloos))) end,
           b.tekst, b.film_id, b.created_at, b.verwijderd_at is not null
    from intern.berichten b
    join intern.gesprekken g on g.id = b.gesprek_id
    where b.afzender = wie and (na_volgnr is null or b.volgnr > na_volgnr)
    order by b.volgnr
    limit greatest(1, least(coalesce(aantal, 1000), 1000));
end $$;

-- ---------- 6. je lijst met geblokkeerden ----------
-- Blokkeert de ander jou ook, dan staat hij in je lijst zoals hij heette toen jij hem blokkeerde. Op die naam kun je hem ook weer deblokkeren.
alter table public.blokkades add column naam_toen text collate "C", add column weergavenaam_toen text;
comment on column public.blokkades.naam_toen is 'Hoe de ander heette toen je hem blokkeerde. Staat in je lijst als hij jou ook blokkeert.';
update public.blokkades k set naam_toen = p.gebruikersnaam, weergavenaam_toen = p.weergavenaam from public.profielen p where p.user_id = k.geblokkeerd;

create or replace function intern.geblokkeerden()
returns table (gebruikersnaam text, weergavenaam text, sinds timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  return query
    select case when z.ook then k.naam_toen else p.gebruikersnaam::text end, case when z.ook then k.weergavenaam_toen else p.weergavenaam end, k.created_at
    from public.blokkades k join public.profielen p on p.user_id = k.geblokkeerd
    cross join lateral (select exists (select 1 from public.blokkades t where t.blokker = k.geblokkeerd and t.geblokkeerd = k.blokker) as ook) z
    where k.blokker = auth.uid()
    order by k.created_at desc;
end $$;

-- gelijk aan 20261231110000_vrienden_bij.sql, met de naam van toen erbij
create or replace function intern.blokkeer(naam text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  ander uuid := intern.id_van_bekende(naam);
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if ander is null then raise exception 'niet-gevonden' using errcode = 'P0001'; end if;
  if ander = wie then raise exception 'jezelf' using errcode = 'P0001'; end if;
  perform intern.slot_paar(wie, ander);
  insert into public.blokkades (blokker, geblokkeerd, naam_toen, weergavenaam_toen)
  select wie, p.user_id, p.gebruikersnaam, p.weergavenaam from public.profielen p where p.user_id = ander on conflict do nothing;
  delete from public.vriendschappen v where v.a = least(wie, ander) and v.b = greatest(wie, ander);
  return true;
end $$;

create or replace function intern.deblokkeer(naam text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  ander uuid := intern.id_van_bekende(naam);
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  delete from public.blokkades k where k.blokker = wie and k.geblokkeerd = ander;
  if found then return true; end if;
  delete from public.blokkades k where k.blokker = wie and k.geblokkeerd = (
    select x.geblokkeerd from public.blokkades x
    where x.blokker = wie and x.naam_toen = pg_catalog.lower(pg_catalog.ltrim(pg_catalog.btrim(coalesce(deblokkeer.naam, '')), '@')) order by x.created_at desc limit 1);
  return found;
end $$;
