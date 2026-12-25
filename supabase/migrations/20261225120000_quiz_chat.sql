-- Migratie 39: de filmquiz, deel 2 van 4: de chat van de quizgroep, en het gesprek van de winnaar met Fillem (docs/ontwerp/quiz/techniek.md, 'De chat').
--
-- Twee nieuwe soorten gesprek, naast 'twee' en 'groep':
--   quiz     de groep van één week. Iedereen is gewoon lid; niemand kan er mensen aan toevoegen, hem hernoemen of hem beheren. Sturen kan vanaf het
--            einde van de quiz tot sluit_op, en niet als hij is afgezegd. Na sluit_op bestaat het gesprek voor niemand meer ('niet-gevonden').
--   fillem   de winnaar en Fillem. Alleen de winnaar is lid; wat de beheerder schrijft, komt van Fillem (migratie 40).
--
-- Een bericht van Fillem heeft geen afzender (afzender is null). Overal waar 'afzender <> wie' stond, staat daarom nu 'is distinct from': een leeg
-- veld zou anders nooit als ongelezen tellen. kaart zegt wat voor bericht het is, zodat de app er zijn eigen tekst en een knop bij kan zetten:
-- 'uitslag' in de quizgroep, en 'gewonnen', 'doorgegeven' en 'kaartjes' in het gesprek met de winnaar.
--
-- Alles hieronder is de nieuwste versie van een bestaande functie (migratie 13, 24, 30 en 37), met alleen de verschillen voor de twee soorten:
--   ruim_gesprek_op, moet_lid_zijn, mag_sturen, stuur, gelezen, mijn_berichten, groep_leden, gesprekken (+ quiz, laatste_kaart), berichten (+ kaart)
-- En lijkt_op_de_app (migratie 29): een mens kan zich niet voordoen als de quiz of als wie hem maakt, ook niet met letters die er alleen op lijken.
-- moet_groepslid_zijn blijft zoals hij was: alleen soort 'groep'. Die bewaakt toevoegen, weghalen, hernoemen, verlaten, de zaal en de activiteit.

alter table intern.gesprekken drop constraint gesprekken_soort;
alter table intern.gesprekken add constraint gesprekken_soort check (soort in ('twee', 'groep', 'quiz', 'fillem'));

alter table intern.berichten alter column afzender drop not null;
alter table intern.berichten add column kaart text;
alter table intern.berichten add constraint berichten_kaart
  check (kaart is null or (afzender is null and kaart in ('uitslag', 'gewonnen', 'doorgegeven', 'kaartjes')));
comment on column intern.berichten.afzender is 'Leeg = van Fillem. Is een account weg, dan zijn de berichten ook weg: leeg betekent nooit iets anders.';

-- Is de chat van deze quizgroep nu open?
create function intern.quiz_chat_open(gesprek uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from intern.quizzen q where q.gesprek_id = gesprek and q.afgezegd_op is null
                 and pg_catalog.now() >= intern.quiz_eind(q.start_op) and pg_catalog.now() < q.sluit_op)
$$;

-- Een quizgroep zonder deelnemers blijft staan: meldt de enige zich weer af, dan is de groep van die week er nog.
create or replace function intern.ruim_gesprek_op() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform intern.slot_groep(old.gesprek_id);   -- gaan de laatste twee tegelijk weg, dan ziet de tweede dat de eerste al weg is
  delete from intern.gesprekken g
  where g.id = old.gesprek_id and g.soort <> 'quiz' and not exists (select 1 from intern.gesprek_leden l where l.gesprek_id = g.id);
  if old.rol = 'beheerder' and not exists (select 1 from intern.gesprek_leden l
                                           where l.gesprek_id = old.gesprek_id and l.rol = 'beheerder') then
    update intern.gesprek_leden l set rol = 'beheerder'
    where l.gesprek_id = old.gesprek_id and l.user_id = (
      select x.user_id from intern.gesprek_leden x where x.gesprek_id = old.gesprek_id
      order by intern.is_geschorst(x.user_id), x.created_at, x.user_id limit 1);
  end if;
  return null;
end $$;

-- Ben je lid? Zo niet: 'niet-gevonden' (een gesprek van anderen bestaat voor jou niet). Een quizgroep bestaat tot sluit_op.
create or replace function intern.moet_lid_zijn(gesprek uuid, wie uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if not exists (select 1 from intern.gesprek_leden l join intern.gesprekken g on g.id = l.gesprek_id
                 where l.gesprek_id = gesprek and l.user_id = wie
                   and (g.soort <> 'quiz' or exists (select 1 from intern.quizzen q where q.gesprek_id = g.id and pg_catalog.now() < q.sluit_op))) then
    raise exception 'niet-gevonden' using errcode = 'P0001';
  end if;
end $$;

create or replace function intern.mag_sturen(gesprek uuid, wie uuid) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  s text;
  ander uuid;
begin
  select g.soort into s from intern.gesprekken g
  join intern.gesprek_leden l on l.gesprek_id = g.id and l.user_id = wie
  where g.id = gesprek;
  if not found then return false; end if;
  if s in ('groep', 'fillem') then return not intern.is_geschorst(wie); end if;
  if s = 'quiz' then return intern.quiz_chat_open(gesprek) and not intern.is_geschorst(wie); end if;
  if s <> 'twee' then return false; end if;
  ander := intern.ander_in(gesprek, wie);
  return ander is not null
    and not intern.blokkade_tussen(wie, ander)
    and exists (select 1 from public.vriendschappen v
                where v.a = least(wie, ander) and v.b = greatest(wie, ander) and v.status = 'vrienden');
end $$;

-- Een bericht van Fillem: geen afzender, zelfde slot per gesprek als stuur (zo blijven de nummers op volgorde). → het volgnummer
create function intern.fillem_stuurt(gesprek uuid, tekst text, kaart text default null) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  nr bigint;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('gesprek:' || gesprek::text, 0));
  insert into intern.berichten (id, gesprek_id, afzender, tekst, kaart)
  values (pg_catalog.gen_random_uuid(), gesprek, null, fillem_stuurt.tekst, fillem_stuurt.kaart) returning volgnr into nr;
  perform intern.sein(gesprek, 'bericht', nr);
  return nr;
end $$;

-- De winnaar schreef iets: een mail aan de beheerder. Altijd bij het eerste bericht sinds Fillem in dit gesprek iets schreef, en daarna hooguit om het
-- halfuur. Op 'Dank je wel!' hoeft hij niets te antwoorden, en toch moet hij het horen als een kaartje een week later bij de bioscoop niet werkt. Kwam een
-- bericht binnen dat halfuur, dan zet quiz_herinner (migratie 40) de mail erover klaar zodra het om is.
create function intern.quiz_schreef(gesprek uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  quiz uuid := (select p.quiz_id from intern.quiz_prijzen p where p.gesprek_id = gesprek);
begin
  if quiz is null then return; end if;
  if not exists (select 1 from intern.quiz_mails m where m.quiz_id = quiz and m.soort = 'schreef' and m.created_at > pg_catalog.now() - interval '30 minutes')
    or 1 = (select count(*) from intern.berichten b where b.gesprek_id = gesprek and b.afzender is not null
              and b.volgnr > coalesce((select max(f.volgnr) from intern.berichten f where f.gesprek_id = gesprek and f.afzender is null), 0)) then
    perform intern.quiz_mail('schreef', quiz);   -- migratie 40
  end if;
end $$;

-- ---------- een bericht sturen (verder gelijk aan migratie 30) ----------
create or replace function intern.stuur(id uuid, gesprek uuid, tekst text default null, film_id bigint default null)
returns table (volgnr bigint, created_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  t text := nullif(pg_catalog.btrim(coalesce(tekst, ''), E' \t\r\n'), '');
  oud intern.berichten;
  nieuw intern.berichten;
  per_minuut int;
  per_dag int;
begin
  perform intern.moet_lid_zijn(gesprek, wie);
  if id is null then raise exception 'ongeldig' using errcode = 'P0001'; end if;
  -- al eerder aangekomen (opnieuw versturen na slecht bereik): hetzelfde antwoord, geen dubbel bericht
  select * into oud from intern.berichten b where b.id = stuur.id;
  if found then
    if oud.afzender is distinct from wie or oud.gesprek_id <> gesprek then raise exception 'ongeldig' using errcode = 'P0001'; end if;
    return query select oud.volgnr, oud.created_at;
    return;
  end if;
  if t is null and film_id is null then raise exception 'leeg' using errcode = 'P0001'; end if;
  if t is not null and pg_catalog.char_length(t) > 2000 then raise exception 'te-lang' using errcode = 'P0001'; end if;
  if film_id is not null and film_id <= 0 then raise exception 'ongeldig' using errcode = 'P0001'; end if;
  if not intern.mag_sturen(gesprek, wie) then raise exception 'kan-niet-sturen' using errcode = 'P0001'; end if;
  -- grens: 60 per minuut en 2.000 per 24 uur (één slot per afzender, zodat gelijktijdige verzoeken de grens niet samen voorbijgaan)
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('stuur' || wie::text, 0));
  select count(*) filter (where b.created_at > pg_catalog.now() - interval '1 minute'), count(*) into per_minuut, per_dag
  from intern.berichten b where b.afzender = wie and b.created_at > pg_catalog.now() - interval '24 hours';
  if per_dag >= 2000 then raise exception 'te-veel-vandaag' using errcode = 'P0001'; end if;
  if per_minuut >= 60 then raise exception 'te-snel' using errcode = 'P0001'; end if;
  -- in één gesprek één bericht tegelijk: zo is de volgorde van de nummers ook de volgorde waarin ze zichtbaar worden
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('gesprek:' || gesprek::text, 0));
  insert into intern.berichten (id, gesprek_id, afzender, tekst, film_id)
  values (stuur.id, gesprek, wie, t, stuur.film_id)
  on conflict on constraint berichten_pkey do nothing
  returning * into nieuw;
  if nieuw.id is null then   -- precies tegelijk al aangekomen
    select * into oud from intern.berichten b where b.id = stuur.id and b.afzender = wie and b.gesprek_id = gesprek;
    if not found then raise exception 'ongeldig' using errcode = 'P0001'; end if;
    return query select oud.volgnr, oud.created_at;
    return;
  end if;
  -- je eigen bericht heb je gelezen, maar staat er nog iets van een ander dat je niet zag, dan blijft dat ongelezen
  update intern.gesprek_leden l set gelezen_tot = nieuw.volgnr
  where l.gesprek_id = gesprek and l.user_id = wie and l.gelezen_tot < nieuw.volgnr
    and not exists (select 1 from intern.berichten o where o.gesprek_id = gesprek and o.afzender is distinct from wie and o.verwijderd_at is null
                    and o.volgnr > l.gelezen_tot and o.volgnr < nieuw.volgnr);
  perform intern.sein(gesprek, 'bericht', nieuw.volgnr);
  if exists (select 1 from intern.gesprekken g where g.id = gesprek and g.soort = 'fillem') then perform intern.quiz_schreef(gesprek); end if;
  return query select nieuw.volgnr, nieuw.created_at;
end $$;

-- 'Gelezen' gaat alleen in een 1-op-1-gesprek naar de ander. Anders alleen naar je eigen toestellen: bij 250 leden zou elke keer lezen 250 seintjes kosten.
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
  if exists (select 1 from intern.gesprekken g where g.id = gesprek and g.soort = 'twee') then
    perform intern.sein(gesprek, 'gelezen', least(gelezen.volgnr, hoogste));
  else
    perform intern.sein_aan(wie, gesprek, 'gelezen', least(gelezen.volgnr, hoogste));
  end if;
  return true;
end $$;

-- Eén rij per eigen bericht (voor 'Mijn gegevens downloaden'). 'aan' is de ander, de naam van de groep, 'Filmquiz' of 'Fillem'.
create or replace function intern.mijn_berichten(na_volgnr bigint default null, aantal int default 1000)
returns table (id uuid, volgnr bigint, gesprek_id uuid, aan text, tekst text, film_id bigint, created_at timestamptz,
               verwijderd boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  return query
    select b.id, b.volgnr, b.gesprek_id,
           case g.soort when 'groep' then g.naam when 'quiz' then 'Filmquiz' when 'fillem' then 'Fillem'
                        else (select p.gebruikersnaam::text from public.profielen p where p.user_id = intern.ander_in(g.id, wie)) end,
           b.tekst, b.film_id, b.created_at, b.verwijderd_at is not null
    from intern.berichten b
    join intern.gesprekken g on g.id = b.gesprek_id
    where b.afzender = wie and (na_volgnr is null or b.volgnr > na_volgnr)
    order by b.volgnr
    limit greatest(1, least(coalesce(aantal, 1000), 1000));
end $$;

-- De ledenlijst (migratie 37), nu ook van een quizgroep: deelnemers zien elkaar vanaf het aanmelden, ook als ze geen vrienden zijn.
create or replace function intern.groep_leden(gesprek uuid)
returns table (gebruikersnaam text, weergavenaam text, rol text, relatie text, films_zichtbaar boolean, goud boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
begin
  perform intern.moet_lid_zijn(gesprek, wie);
  if not exists (select 1 from intern.gesprekken g where g.id = gesprek and g.soort in ('groep', 'quiz')) then
    raise exception 'niet-gevonden' using errcode = 'P0001';
  end if;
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

-- ---------- gesprekken (migratie 24 en 37): + quiz en laatste_kaart. De uitvoer verandert, dus eerst weg. ----------
-- quiz: bij soort 'quiz' en 'fillem' {id, genre, maandag, open_op, sluit_op}. Bij 'quiz' is open_op het moment waarop de chat opengaat; bij 'fillem'
-- zijn open_op en sluit_op leeg. Een quizgroep staat er alleen in zolang de chat open is.
drop function public.gesprekken();
drop function intern.gesprekken();
create function intern.gesprekken()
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
           (select count(*)::int from intern.berichten o
            where o.gesprek_id = g.id and o.volgnr > ik.gelezen_tot and o.afzender is distinct from wie and o.verwijderd_at is null
              and (z.een or not coalesce(o.afzender = any (weg), false))),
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
create function public.gesprekken()
returns table (id uuid, soort text, gebruikersnaam text, weergavenaam text, kan_sturen boolean,
               laatste_volgnr bigint, laatste_van_mij boolean, laatste_tekst text, laatste_film_id bigint,
               laatste_verwijderd boolean, laatste_moment timestamptz, ongelezen int, gelezen_tot bigint,
               ander_gelezen_tot bigint, laatste_verborgen boolean,
               naam text, leden int, gezichten jsonb, gedempt boolean, laatste_van text, laatste_van_naam text,
               laatste_kaart text, quiz jsonb)
language sql stable security invoker set search_path = '' as $$ select * from intern.gesprekken() $$;

-- ---------- berichten (migratie 24): + kaart. De uitvoer verandert, dus eerst weg. ----------
drop function public.berichten(uuid, bigint, bigint, int);
drop function intern.berichten(uuid, bigint, bigint, int);
create function intern.berichten(gesprek uuid, voor_volgnr bigint default null, na_volgnr bigint default null, aantal int default 50)
returns table (id uuid, volgnr bigint, van_mij boolean, gebruikersnaam text, weergavenaam text, tekst text,
               film_id bigint, created_at timestamptz, verwijderd boolean, verborgen boolean, kaart text)
language plpgsql stable security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  n int := greatest(1, least(coalesce(aantal, 50), 100));
  groep boolean;
  vanaf bigint;
begin
  perform intern.moet_lid_zijn(gesprek, wie);
  if voor_volgnr is not null and na_volgnr is not null then raise exception 'ongeldig' using errcode = 'P0001'; end if;
  select g.soort in ('groep', 'quiz'), l.vanaf into groep, vanaf
  from intern.gesprekken g join intern.gesprek_leden l on l.gesprek_id = g.id and l.user_id = wie where g.id = gesprek;
  return query
    select z.id, z.volgnr, coalesce(z.afzender = wie, false), p.gebruikersnaam::text, p.weergavenaam,
           case when z.weg or z.vreemd then '' else z.tekst end, case when not (z.weg or z.vreemd) then z.film_id end, z.created_at,
           z.verwijderd_at is not null, z.weg or z.vreemd, case when not z.weg then z.kaart end
    from (
      select y.*, intern.is_verborgen('bericht', y.id) as weg,
             groep and y.afzender is not null and y.afzender <> wie and intern.blokkade_tussen(wie, y.afzender) as vreemd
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
    left join public.profielen p on p.user_id = z.afzender and not z.vreemd
    order by z.volgnr;
end $$;
create function public.berichten(gesprek uuid, voor_volgnr bigint default null, na_volgnr bigint default null, aantal int default 50)
returns table (id uuid, volgnr bigint, van_mij boolean, gebruikersnaam text, weergavenaam text, tekst text,
               film_id bigint, created_at timestamptz, verwijderd boolean, verborgen boolean, kaart text)
language sql stable security invoker set search_path = '' as $$ select * from intern.berichten(gesprek, voor_volgnr, na_volgnr, aantal) $$;

-- ---------- namen (migratie 29) ----------
-- In de quizgroep zitten honderden onbekenden bij elkaar, en er is een prijs. Een mens mag zich daar niet voordoen als Fillem of als wie de quiz maakt.

-- Een naam zoals je hem leest, alleen om te vergelijken. 'Fillem' met een Cyrillische letter erin, 'F1llem', 'FiIlem', 'F i l l e m' en 'Fillern' worden
-- hier allemaal 'flllem': een i, een l en een 1 zijn niet uit elkaar te houden, dus alle drie zijn een l.
create function intern.naam_gelezen(tekst text) returns text
language plpgsql immutable set search_path = '' as $$
declare
  rij text;
  -- brede letters, letters in een rondje en letters met een accent worden gewone letters; wat je niet ziet, gaat eruit
  t text := pg_catalog.regexp_replace(pg_catalog.normalize(coalesce(tekst, ''), 'NFKD'),
    '[\u00ad\u0300-\u036f\u061c\u115f\u1160\u17b4\u17b5\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f\u3164\ufe00-\ufe0f\ufeff\uffa0\U000e0000-\U000e0fff]', '', 'g');
begin
  -- eerst de gewone letter, dan de letters die er net zo uitzien: Cyrillisch, Grieks, met een streepje erdoor, en kleine hoofdletters
  foreach rij in array array[U&'a\0430\0410\03B1\0391\0251\1D00', U&'b\0432\0412\03B2\0392\0299', U&'c\0441\0421\03F2\1D04', U&'d\0501\0111\0110\1D05', U&'e\0435\0415\0454\0404\03B5\0395\0259\1D07',
      U&'f\0493\0492\03DD\03DC\0192\0191\A730', U&'g\0261\0262', U&'h\043D\041D\04BB\0397\0127\029C', U&'i\0456\0406\04CF\04C0\03B9\0399\0131\0269\026A\0142\0141\026B\029F\01C0\01C3', U&'j\0458\0408',
      U&'k\043A\041A\03BA\039A\1D0B', U&'m\043C\041C\03BC\039C\1D0D', U&'n\03B7\039D\0274', U&'o\043E\041E\03BF\039F\00F8\00D8\1D0F', U&'p\0440\0420\03C1\03A1\1D18', U&'q\051B\051A', U&'r\0433\0280',
      U&'s\0455\0405\A731', U&'t\0442\0422\03C4\03A4\1D1B', U&'u\03C5\1D1C', U&'v\03BD\1D20', U&'w\051D\051C\03C9\1D21', U&'x\0445\0425\03C7\03A7', U&'y\0443\0423\03A5\028F', U&'z\0396\1D22'] loop
    t := pg_catalog.regexp_replace(t, '[' || pg_catalog.substr(rij, 2) || ']', pg_catalog.left(rij, 1), 'g');
  end loop;
  t := pg_catalog.regexp_replace(pg_catalog.lower(t), '[0-9!|]+(?![[:alnum:]!|@$€])', ' ', 'g');   -- cijfers achteraan horen niet bij het woord: Support24
  t := pg_catalog.replace(pg_catalog.translate(t, 'i1!|03€4@5$7', 'lllloeeaasst'), 'rn', 'm');
  return pg_catalog.regexp_replace(t, '(?<![[:alpha:]])([[:alpha:]])[^[:alpha:]]+(?=[[:alpha:]](?![[:alpha:]]))', '\1', 'g');
end $$;

insert into intern.woordfilter (woord, soort) values ('beheerders', 'gereserveerd'), ('moderators', 'gereserveerd'), ('admins', 'gereserveerd'),
  ('medewerker', 'gereserveerd'), ('medewerkers', 'gereserveerd') on conflict (woord) do nothing;

-- Zoals in migratie 29, maar dan met de naam zoals je hem leest, en met de quiz erbij. Niet: 'Filmquiz', 'Filmquizz', 'Film Quiz: horror', 'Quizteam', 'De
-- quizmaster' en 'Beheerder van de quiz'. Wel: 'Filmquizzer', 'Quizkoning' en 'Appie' (dat leest als 'Apple'). Een vriendengroep mag 'Filmquiz' heten, maar geen 'Fillem Quiz'.
create or replace function intern.lijkt_op_de_app(tekst text, groep boolean default false) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  app constant text := 'fl{3,}e+m(?!on)' || case when groep then '' else '|fllm[^[:alpha:]]*qulz+(?![[:alpha:]])' end;
  gereserveerd constant text[] := array(select intern.naam_gelezen(w.woord) from intern.woordfilter w
    where w.soort = 'gereserveerd' and (w.woord <> 'apple' or tekst !~* 'appie'));
  bij_quiz constant text[] := array(select intern.naam_gelezen(x) from pg_catalog.unnest(array['quiz', 'master', 'crew', 'leiding', 'jury', 'redactie', 'organisatie',
    'prijs', 'prijzen', 'prize', 'prizes', 'kaartjes', 'tickets']) x);
  t text := intern.naam_gelezen(tekst);
  vast int;
  gewoon int;
begin
  if groep <> (t ~ app) then return not groep; end if;   -- een mens met de naam van de app erin: ja; een groep zonder: nee
  t := pg_catalog.regexp_replace(pg_catalog.regexp_replace(t, app, ' ', 'g'), '(fllm[^[:alpha:]]*)?qulz(z+(?![[:alpha:]]))?', ' qulz ', 'g');
  select count(*) filter (where d.vast), count(*) filter (where not d.vast) into vast, gewoon
  from (select x.deel = any (gereserveerd) or (t ~ 'qulz' and x.deel = any (bij_quiz)) as vast from pg_catalog.regexp_split_to_table(t, '[^[:alpha:]]+') as x(deel)
        where x.deel not in ('', 'de', 'het', 'een', 'van', 'voor', 'en', 'the', 'of', 'for', 'and')) d;
  if gewoon = 0 then return groep or vast > 0; end if;
  t := pg_catalog.regexp_replace(t, '[^[:alpha:]]', '', 'g');
  return not groep and pg_catalog.char_length(t) >= 5 and t = any (gereserveerd);
end $$;

-- ---------- rechten ----------
revoke execute on function intern.quiz_chat_open(uuid), intern.fillem_stuurt(uuid, text, text), intern.quiz_schreef(uuid), intern.naam_gelezen(text),
  intern.gesprekken(), intern.berichten(uuid, bigint, bigint, int) from public, anon, authenticated, service_role;
grant execute on function intern.gesprekken(), intern.berichten(uuid, bigint, bigint, int) to authenticated;
revoke execute on function public.gesprekken(), public.berichten(uuid, bigint, bigint, int) from public, anon, authenticated, service_role;
grant execute on function public.gesprekken(), public.berichten(uuid, bigint, bigint, int) to authenticated;
