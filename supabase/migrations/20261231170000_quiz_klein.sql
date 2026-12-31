-- Drie kleine punten van de quiz (keuring 29 december 2026, nummer 111, 121 en 122).
--
-- quiz_afmelden: ben je al afgemeld, dan is dat geen fout meer. Tikte je nog eens omdat het antwoord wegviel, dan zei de app 'Meedoen kan nu niet.'.
-- quiz_zet: een vraag houdt het nummer dat de app meestuurt. Eerst nummerde de server door: was vraag 7 nog leeg, dan heette vraag 8 op een ander toestel
--   vraag 7. Een app die geen nummers meestuurt, krijgt ze zoals altijd op volgorde. Twee keer hetzelfde nummer, of een nummer buiten 1 tot en met 15, is
--   'ongeldig': dat bewaken de sleutel en de controle van intern.quiz_vragen.
-- quiz_beheer_week: bij een prijs staat voortaan of hij vervallen is, omdat de kaartjes al naar de volgende gingen. Heeft die daarna geen account meer, dan is
--   de vorige winnaar weer de bovenste, en bood de app aan om die meer tijd te geven. Dat kan niet: quiz_heropen en quiz_stuur weigeren het.
--
-- create or replace laat staan wie deze functies mag gebruiken; de doorgeefluiken in public veranderen niet.

create or replace function intern.quiz_afmelden(quiz uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  q intern.quizzen;
  ik intern.quiz_deelnemers;
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  perform intern.quiz_probeer_bij(quiz);   -- is het aanmelden net dicht, dan eerst tellen: wie zich nu afmeldt, hoorde daar nog bij
  select * into q from intern.quizzen x where x.id = quiz for no key update;
  select * into ik from intern.quiz_deelnemers d where d.quiz_id = quiz and d.user_id = wie;
  if q.id is null then raise exception 'niet-gevonden' using errcode = 'P0001'; end if;
  if ik.user_id is null then return intern.quiz_stand(); end if;   -- al afgemeld: twee keer getikt, het antwoord viel weg, of op een ander toestel
  if ik.uitgesloten_op is not null then raise exception 'uitgesloten' using errcode = 'P0001'; end if;
  if pg_catalog.now() < q.start_op then
    delete from intern.quiz_deelnemers d where d.quiz_id = quiz and d.user_id = wie;
  end if;
  delete from intern.gesprek_leden l where l.gesprek_id = q.gesprek_id and l.user_id = wie;
  return intern.quiz_stand();
end $$;

create or replace function intern.quiz_zet(quiz uuid, genre text default null, films bigint[] default null, vragen jsonb default null, kaartjes boolean default null,
  versie int default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  nu timestamptz := pg_catalog.now();
  q intern.quizzen;
begin
  perform intern.moet_appbeheerder_zijn();
  select * into q from intern.quizzen x where x.id = quiz for no key update;
  if not found then raise exception 'niet-gevonden' using errcode = 'P0001'; end if;
  if ((genre <> q.genre or kaartjes <> q.kaartjes) and nu >= q.open_op) or ((films is not null or vragen is not null) and nu >= q.start_op) then
    raise exception 'te-laat' using errcode = 'P0001';
  end if;
  if versie <> q.versie then raise exception 'tussendoor' using errcode = 'P0001'; end if;
  begin
    if genre is not null or films is not null or vragen is not null or kaartjes is not null then
      update intern.quizzen x set versie = x.versie + 1, genre = coalesce(quiz_zet.genre, x.genre), kaartjes = coalesce(quiz_zet.kaartjes, x.kaartjes), films = case when quiz_zet.films is null then x.films else (
        select coalesce(pg_catalog.array_agg(f.film order by f.nr), '{}')
        from (select u.film, min(u.nr) as nr from pg_catalog.unnest(quiz_zet.films) with ordinality u(film, nr) group by u.film) f) end
      where x.id = quiz;
    end if;
    if vragen is not null then
      if pg_catalog.jsonb_typeof(vragen) <> 'array' or pg_catalog.jsonb_array_length(vragen) > intern.quiz_aantal() then
        raise exception 'ongeldig' using errcode = 'P0001';
      end if;
      -- in het laatste uur zou een halve lijst de quiz meteen afzeggen
      if nu >= q.start_op - interval '1 hour' and pg_catalog.jsonb_array_length(vragen) < intern.quiz_aantal() then
        raise exception 'te-weinig' using errcode = 'P0001';
      end if;
      delete from intern.quiz_vragen v where v.quiz_id = quiz;
      insert into intern.quiz_vragen (quiz_id, nr, vraag, antwoorden, goed, film_id, bron, niveau)
      select quiz, coalesce((e.v ->> 'nr')::int, e.nr), pg_catalog.btrim(pg_catalog.regexp_replace(e.v ->> 'vraag', '\s+', ' ', 'g')),
             (select pg_catalog.array_agg(pg_catalog.btrim(pg_catalog.regexp_replace(a.tekst, '\s+', ' ', 'g')) order by a.nr)
              from pg_catalog.jsonb_array_elements_text(e.v -> 'antwoorden') with ordinality a(tekst, nr)),
             (e.v ->> 'goed')::int, (e.v ->> 'film_id')::bigint, nullif(pg_catalog.btrim(e.v ->> 'bron'), ''), e.v ->> 'niveau'
      from pg_catalog.jsonb_array_elements(vragen) with ordinality e(v, nr);
      if exists (select 1 from intern.quiz_vragen v where v.quiz_id = quiz
                 and (select count(distinct pg_catalog.lower(a)) from pg_catalog.unnest(v.antwoorden) a) < 4) then
        raise exception 'ongeldig' using errcode = 'P0001';   -- twee keer hetzelfde antwoord
      end if;
    end if;
  exception when data_exception or integrity_constraint_violation then raise exception 'ongeldig' using errcode = 'P0001';
  end;
  return intern.quiz_beheer_week(quiz);
end $$;

create or replace function intern.quiz_beheer_week(quiz uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  q intern.quizzen;
begin
  perform intern.moet_appbeheerder_zijn();
  perform intern.quiz_probeer_bij(quiz);
  select * into q from intern.quizzen x where x.id = quiz;
  if not found then raise exception 'niet-gevonden' using errcode = 'P0001'; end if;
  return pg_catalog.jsonb_build_object(
    'week', intern.quiz_week(q),
    'vragen', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('nr', v.nr, 'vraag', v.vraag, 'antwoorden', pg_catalog.to_jsonb(v.antwoorden), 'goed', v.goed,
               'film_id', v.film_id, 'bron', v.bron, 'niveau', v.niveau, 'gezien', v.gezien_op is not null, 'geschrapt', v.geschrapt_op is not null,
               'gespeeld', case when q.uitslag_gemaakt_op is null then p.gespeeld else v.gespeeld end,   -- na 30 dagen zijn de antwoorden weg, deze getallen niet
               'goed_door', case when q.uitslag_gemaakt_op is null then p.goed_door else v.goed_door end) order by v.nr)
      from intern.quiz_vragen v join intern.quiz_per_vraag(quiz) p on p.nr = v.nr where v.quiz_id = quiz), '[]'::jsonb),
    'spelers', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('gebruikersnaam', s.gebruikersnaam, 'weergavenaam', s.weergavenaam, 'punten', s.punten, 'goed', s.goed,
               'ms', s.ms, 'gespeeld', s.gespeeld, 'weg', s.weg, 'plek', s.plek, 'uitgesloten', s.reden, 'geschorst', s.geschorst) order by s.plek nulls last, s.gebruikersnaam)
      from (select p.gebruikersnaam, p.weergavenaam, r.punten, r.goed, r.ms, r.gespeeld, r.weg, d.reden, intern.is_geschorst(r.user_id) as geschorst,
                   case when q.uitslag_gemaakt_op is null then r.plek else u.plek end as plek
            from intern.quiz_rang(quiz) r
            join intern.quiz_deelnemers d on d.quiz_id = quiz and d.user_id = r.user_id
            join public.profielen p on p.user_id = r.user_id
            left join intern.quiz_uitslag(quiz) u on u.user_id = r.user_id) s), '[]'::jsonb),
    'prijzen', coalesce((
      select pg_catalog.jsonb_agg(intern.quiz_prijs_vorm(pr) || pg_catalog.jsonb_build_object('gebruikersnaam', p.gebruikersnaam, 'weergavenaam', p.weergavenaam,
               'vervallen', pr.vervallen_op is not null, 'gesprek', pr.gesprek_id, 'berichten', coalesce((
                 select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id', b.id, 'van_fillem', b.afzender is null, 'tekst', b.tekst, 'kaart', b.kaart,
                          'film_id', b.film_id, 'created_at', b.created_at) order by b.volgnr)
                 from (select * from intern.berichten z where z.gesprek_id = pr.gesprek_id and z.verwijderd_at is null order by z.volgnr desc limit 200) b), '[]'::jsonb))
               order by pr.created_at desc)
      from intern.quiz_prijzen pr left join public.profielen p on p.user_id = pr.winnaar where pr.quiz_id = quiz), '[]'::jsonb));
end $$;
