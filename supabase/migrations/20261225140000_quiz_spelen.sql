-- Migratie 41: de filmquiz, deel 4 van 4: meedoen, spelen, de uitslag, het beheer en de geplande taak (docs/ontwerp/quiz/techniek.md).
--
-- 1. Punten       quiz_telling (één speler) en quiz_rang (iedereen, op volgorde). De regels voor de punten staan alleen daar en in quiz_punten.
-- 2. Bijwerken    quiz_bij doet wat er aan de beurt is: gaat hij door (genoeg aanmeldingen, vragen compleet), en de uitslag. Wie na zo'n moment het
--                 eerst langskomt, doet het; de rest wacht op dat ene slot en ziet daarna het resultaat.
-- 3. De speler    quiz_stand, quiz_meedoen, quiz_afmelden, quiz_vraag, quiz_antwoord, quiz_uitkomst, mijn_quiz
-- 4. Het beheer   quiz_beheer, quiz_beheer_week, quiz_zet_aan, quiz_zet, quiz_schrap, quiz_sluit_uit, quiz_verzet, quiz_zeg_af
-- 5. De taak      fillem-quiz, elke 5 minuten: quiz_werk
--
-- Een vraag komt pas naar buiten als hij begint, en het goede antwoord pas als niemand meer kan antwoorden. quiz_antwoord zegt nooit of het goed was.

-- ---------- 1. punten ----------
-- Wat iemand heeft, tot en met vraag 'tot_nr'. Een geschrapte vraag telt nergens in mee.
create function intern.quiz_telling(quiz uuid, wie uuid, tot_nr int default 15)
returns table (punten int, goed int, ms int, gespeeld int, weg int)
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(intern.quiz_punten(a.ms)) filter (where a.keuze = v.goed and v.geschrapt_op is null), 0)::int,
         (count(*) filter (where a.keuze = v.goed and v.geschrapt_op is null))::int,
         coalesce(sum(a.ms) filter (where a.keuze = v.goed and v.geschrapt_op is null), 0)::int,
         count(*)::int, (count(*) filter (where a.weg))::int
  from intern.quiz_antwoorden a
  join intern.quiz_vragen v on v.quiz_id = a.quiz_id and v.nr = a.nr
  where a.quiz_id = quiz and a.user_id = wie and a.nr <= tot_nr
$$;

-- Iedereen op volgorde: punten, dan de meeste goed, dan de minste tijd over de goede antwoorden, dan wie zich het eerst opgaf. Er wordt nooit geloot.
-- Geen plek: wie niets instuurde, wie uitgesloten is en wie geschorst is.
create function intern.quiz_rang(quiz uuid)
returns table (user_id uuid, punten int, goed int, ms int, gespeeld int, weg int, plek int)
language sql stable security definer set search_path = '' as $$
  select x.user_id, x.punten, x.goed, x.ms, x.gespeeld, x.weg,
         case when x.telt then (pg_catalog.row_number() over (partition by x.telt order by x.punten desc, x.goed desc, x.ms, x.created_at, x.user_id))::int end
  from (
    select d.user_id, d.created_at, t.punten, t.goed, t.ms, t.gespeeld, t.weg,
           d.uitgesloten_op is null and t.gespeeld > 0 and not intern.is_geschorst(d.user_id) as telt
    from intern.quiz_deelnemers d cross join lateral intern.quiz_telling(d.quiz_id, d.user_id) t
    where d.quiz_id = quiz) x
$$;

create function intern.quiz_per_vraag(quiz uuid) returns table (nr int, gespeeld int, goed_door int)
language sql stable security definer set search_path = '' as $$
  select v.nr, count(a.keuze)::int, (count(*) filter (where a.keuze = v.goed))::int
  from intern.quiz_vragen v left join intern.quiz_antwoorden a on a.quiz_id = v.quiz_id and a.nr = v.nr
  where v.quiz_id = quiz group by v.nr
$$;

-- ---------- 2. bijwerken ----------
-- Kan de quiz zo beginnen? Alle vragen staan er, en er telt minstens één van mee: zagen de spelers ze allemaal al (de quiz is verzet), dan valt er niets te
-- winnen. Dat laatste geldt tot de start: wie bij het nakijken alles schrapt, zegt een gespeelde quiz niet alsnog af.
create function intern.quiz_vragen_klaar(q intern.quizzen) returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) >= intern.quiz_aantal() and (count(*) filter (where v.geschrapt_op is null) > 0 or pg_catalog.now() >= q.start_op)
  from intern.quiz_vragen v where v.quiz_id = q.id
$$;
-- Is er iets aan de beurt? Zonder slot, dus goedkoop: elke telefoon vraagt dit steeds.
create function intern.quiz_moet_bij(q intern.quizzen) returns boolean
language sql stable security definer set search_path = '' as $$
  select q.afgezegd_op is null and q.uitslag_gemaakt_op is null and (
    (q.besloten_op is null and pg_catalog.now() >= q.dicht_op)
    or pg_catalog.now() >= q.uitslag_op
    or (pg_catalog.now() >= q.start_op - interval '1 hour' and not intern.quiz_vragen_klaar(q)))
$$;

-- Eerst zonder slot kijken: is er niets aan de beurt, dan hoeft niemand op iemand te wachten.
create function intern.quiz_bij(quiz uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  nu timestamptz := pg_catalog.now();
  q intern.quizzen;
  n int;
  wint uuid;
begin
  select * into q from intern.quizzen x where x.id = quiz;
  if not found or not intern.quiz_moet_bij(q) then return; end if;
  select * into q from intern.quizzen x where x.id = quiz for no key update;
  if not found or not intern.quiz_moet_bij(q) then return; end if;   -- een ander was net eerder

  -- het aanmelden is dicht: zijn er genoeg?
  if q.besloten_op is null and nu >= q.dicht_op then
    select count(*) into n from intern.quiz_deelnemers d where d.quiz_id = q.id and d.uitgesloten_op is null;
    if n = 0 and not intern.quiz_is_aan() then   -- de quiz staat uit en er doet niemand mee: deze week was er gewoon geen
      update intern.quizzen x set besloten_op = nu, aanmeldingen = 0, afgezegd_op = nu, afgezegd_om = 'overslaan' where x.id = q.id;
      return;
    end if;
    if n < intern.quiz_minimum() then
      update intern.quizzen x set besloten_op = nu, aanmeldingen = n, afgezegd_op = nu, afgezegd_om = 'te-weinig' where x.id = q.id;
      perform intern.quiz_mail('gaat-niet-door', q.id, d.user_id) from intern.quiz_deelnemers d where d.quiz_id = q.id and d.uitgesloten_op is null;
      perform intern.quiz_mail('te-weinig', q.id);
      perform intern.sein(q.gesprek_id, 'quiz', 0);
      return;
    end if;
    update intern.quizzen x set besloten_op = nu, aanmeldingen = n where x.id = q.id;
  end if;

  -- een uur voor de start: zijn alle vragen er?
  if nu >= q.start_op - interval '1 hour' and not intern.quiz_vragen_klaar(q) then
    update intern.quizzen x set afgezegd_op = nu, afgezegd_om = 'geen-vragen' where x.id = q.id;
    perform intern.sein(q.gesprek_id, 'quiz', 0);
    return;
  end if;

  if nu < q.uitslag_op then return; end if;
  update intern.quiz_deelnemers d set punten = r.punten, goed = r.goed, ms = r.ms, plek = r.plek
  from intern.quiz_rang(q.id) r where d.quiz_id = q.id and d.user_id = r.user_id and r.gespeeld > 0;
  update intern.quiz_vragen v set gespeeld = p.gespeeld, goed_door = p.goed_door
  from intern.quiz_per_vraag(q.id) p where v.quiz_id = q.id and v.nr = p.nr;
  if q.kaartjes then
    select d.user_id into wint from intern.quiz_deelnemers d where d.quiz_id = q.id and d.plek is not null and d.punten > 0 order by d.plek limit 1;
  end if;
  select count(*) into n from intern.quiz_deelnemers d where d.quiz_id = q.id and d.plek is not null;
  update intern.quizzen x set uitslag_gemaakt_op = nu, spelers = n, winnaar = wint where x.id = q.id;
  if n > 0 and q.gesprek_id is not null then perform intern.fillem_stuurt(q.gesprek_id, 'De uitslag is er.', 'uitslag'); end if;
  if wint is not null then perform intern.quiz_geef_prijs(q.id, wint, 1); end if;
end $$;

-- Hetzelfde, maar een fout houdt de rest niet tegen: de quizpagina en het beheerscherm moeten altijd opengaan. De fout staat dan in het logboek van de
-- database, en de taak van elke 5 minuten probeert het opnieuw.
create function intern.quiz_probeer_bij(quiz uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform intern.quiz_bij(quiz);
exception when others then raise warning 'quiz %, bijwerken: %', quiz, sqlerrm;
end $$;

-- Alle weken die aan de beurt zijn. Gaat er bij één iets mis, dan gaan de andere door.
create function intern.quiz_alles_bij() returns void
language plpgsql security definer set search_path = '' as $$
declare
  een uuid;
begin
  for een in select q.id from intern.quizzen q where intern.quiz_moet_bij(q) order by q.maandag loop
    perform intern.quiz_probeer_bij(een);
  end loop;
end $$;

-- ---------- 3. de speler ----------
create function intern.quiz_week_vorm(q intern.quizzen) returns jsonb
language sql stable set search_path = '' as $$
  select pg_catalog.jsonb_build_object('id', q.id, 'maandag', q.maandag, 'genre', q.genre, 'open_op', q.open_op, 'dicht_op', q.dicht_op,
    'films_op', q.films_op, 'start_op', q.start_op, 'uitslag_op', q.uitslag_op, 'sluit_op', q.sluit_op, 'kaartjes', q.kaartjes)
$$;

-- De week die nu op de quizpagina staat: de laatste waarvan de groep openging, tot de volgende opengaat (en hooguit 30 dagen).
create function intern.quiz_van_nu() returns uuid
language sql stable security definer set search_path = '' as $$
  select q.id from intern.quizzen q
  where q.open_op <= pg_catalog.now() and q.sluit_op > pg_catalog.now() - interval '30 days' and q.afgezegd_om is distinct from 'overslaan'
    and (exists (select 1 from intern.quiz_deelnemers d where d.quiz_id = q.id) or (select intern.quiz_is_aan()))
  order by q.maandag desc limit 1
$$;

-- Wie won, slaat alleen de week erna over. → vanaf wanneer je je weer kunt opgeven (de eerste week daarna die niet is overgeslagen), of null als er
-- niets overgeslagen wordt
create function intern.quiz_weer_vanaf(wie uuid) returns timestamptz
language sql stable security definer set search_path = '' as $$
  select x.op from (
    select coalesce((select min(y.open_op) from intern.quizzen y where y.maandag >= w.maandag + 14 and y.afgezegd_om is distinct from 'overslaan'),
                    (select z.open_op from intern.quiz_tijden(w.maandag + 14) z)) as op
    from (select max(q.maandag) as maandag from intern.quizzen q where q.winnaar = wie) w where w.maandag is not null) x
  where x.op > pg_catalog.now()
$$;

-- De punten van één speler zodra de quiz klaar is. Null: nog niet klaar, of niets ingestuurd.
create function intern.quiz_mijn_punten(q intern.quizzen, wie uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select pg_catalog.jsonb_build_object('punten', t.punten, 'goed', t.goed,
    'van', (select count(*) from intern.quiz_vragen v where v.quiz_id = q.id and v.geschrapt_op is null))
  from intern.quiz_telling(q.id, wie) t
  where pg_catalog.now() >= intern.quiz_eind(q.start_op) and q.afgezegd_op is null and t.gespeeld > 0
$$;
-- De top 5 en je eigen plek. Heb je met iemand een blokkade, dan staat er wel een plek met punten, maar geen naam.
-- gewonnen: heeft de server jou als winnaar? Alleen op plek 1 staan is niet genoeg: valt de winnaar later weg, dan schuift nummer 2 op, maar de kaartjes zijn
-- dan al op. Zonder kaartjes ligt er geen winnaar vast (dan hoeft niemand een week over te slaan), en is het wie bovenaan staat.
create function intern.quiz_mijn_uitslag(q intern.quizzen, wie uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with u as materialized (select * from intern.quiz_uitslag(q.id))
  select pg_catalog.jsonb_build_object(
    'top', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('plek', t.plek, 'gebruikersnaam', p.gebruikersnaam, 'weergavenaam', p.weergavenaam,
               'punten', t.punten, 'goed', t.goed, 'jij', t.user_id = wie) order by t.plek)
      from u t left join public.profielen p on p.user_id = t.user_id and (t.user_id = wie or not intern.blokkade_tussen(wie, t.user_id))
      where t.plek <= 5 and t.punten > 0), '[]'::jsonb),
    'plek', (select t.plek from u t where t.user_id = wie),
    'gewonnen', case when q.kaartjes then q.winnaar is not distinct from wie else exists (select 1 from u t where t.user_id = wie and t.plek = 1 and t.punten > 0) end,
    'van', (select count(*) from u))
$$;

-- 'nu' is de tijd waarop de inhoud is bepaald: het begin van het verzoek, niet het einde. Anders kan er 12.00.01 op een antwoord staan waar de uitslag
-- van 12.00 nog niet in zit, en dan vraagt de app er niet meer om.
create function intern.quiz_stand() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  aan boolean := intern.quiz_is_aan();
  q intern.quizzen;
  ik intern.quiz_deelnemers;
  prijs intern.quiz_prijzen;
  mee boolean;
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  select * into q from intern.quizzen x where x.id = (select intern.quiz_van_nu());
  if found and intern.quiz_moet_bij(q) then
    perform intern.quiz_probeer_bij(q.id);
    select * into q from intern.quizzen x where x.id = (select intern.quiz_van_nu());
  end if;
  select * into ik from intern.quiz_deelnemers d where d.quiz_id = q.id and d.user_id = wie;
  mee := ik.user_id is not null and ik.uitgesloten_op is null;
  -- twee keer iets te goed (gewonnen, en van een andere week doorgekregen): eerst wat nog ingevuld moet worden en het eerst verloopt, en anders de laatste.
  -- Is de dag van de film geweest, dan is het klaar, en staan de kaartjes alleen nog in het gesprek. Maar je ziet minstens een week dat ze verstuurd zijn.
  select * into prijs from intern.quiz_prijzen p
  where p.winnaar = wie and (p.gestuurd_op is null or p.dag >= intern.quiz_vandaag() or p.gestuurd_op > pg_catalog.now() - interval '7 days') order by case when intern.quiz_prijs_stand(p) = 'invullen' then p.tot end, p.created_at desc limit 1;
  return pg_catalog.jsonb_build_object(
    'nu', pg_catalog.now(), 'aan', aan, 'max', intern.groep_max(), 'minimum', intern.quiz_minimum(), 'films_nodig', intern.quiz_films_nodig(),
    'mij', pg_catalog.jsonb_build_object(
      'profiel', exists (select 1 from public.profielen p where p.user_id = wie), 'geschorst', intern.is_geschorst(wie), 'beheerder', intern.is_beheerder(),
      'gezien', case when ik.user_id is null then intern.geziene_films(wie, intern.quiz_films_nodig()) end,
      'akkoord', exists (select 1 from intern.quiz_akkoord k where k.user_id = wie and k.regels >= intern.quiz_regels()),
      'weer_vanaf', intern.quiz_weer_vanaf(wie)),
    'quiz', case when q.id is not null then intern.quiz_week_vorm(q) || pg_catalog.jsonb_build_object(
      'bezet', (select count(*) from intern.quiz_deelnemers d where d.quiz_id = q.id and d.uitgesloten_op is null), 'spelers', q.spelers,
      -- pas na het begin afgezegd: dan is er wel gespeeld, maar telt het niet mee
      'afgezegd', case when q.afgezegd_om = 'zelf' and q.afgezegd_op >= q.start_op then 'ongeldig' else q.afgezegd_om end,
      'meedoen', mee, 'uitgesloten', ik.reden,
      'gesprek', (select l.gesprek_id from intern.gesprek_leden l where l.gesprek_id = q.gesprek_id and l.user_id = wie and pg_catalog.now() < q.sluit_op),
      'films', case when pg_catalog.now() >= q.films_op then pg_catalog.to_jsonb(q.films) end,
      'punten', case when mee then intern.quiz_mijn_punten(q, wie) end,
      'uitslag', case when mee and q.uitslag_gemaakt_op is not null then intern.quiz_mijn_uitslag(q, wie) end) end,
    'volgende', case when aan then coalesce((
      select pg_catalog.jsonb_agg(intern.quiz_week_vorm(v.w) order by (v.w).maandag)
      from (select x as w from intern.quizzen x where x.open_op > pg_catalog.now() and x.afgezegd_op is null order by x.maandag limit 4) v), '[]'::jsonb) else '[]'::jsonb end,
    'prijs', case when prijs.id is not null then pg_catalog.jsonb_build_object('id', prijs.id, 'gesprek', prijs.gesprek_id,
      'stand', intern.quiz_prijs_stand(prijs), 'plek', prijs.plek, 'tot', prijs.tot) end);
end $$;

-- akkoord: het vinkje bij de spelregels en de leeftijd (18 jaar of ouder). Eén keer is genoeg.
-- versie: de spelregels die deze app kent. Zijn er nieuwere, dan moet de app eerst bijgewerkt worden: anders ga je akkoord met regels die je niet zag, en rekent je
-- app misschien met andere tijden dan wij.
create function intern.quiz_meedoen(quiz uuid, akkoord boolean default false, versie int default 1) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  nu timestamptz := pg_catalog.now();
  q intern.quizzen;
  ik intern.quiz_deelnemers;
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  select * into q from intern.quizzen x where x.id = quiz;
  if not found or q.afgezegd_om = 'overslaan' then raise exception 'niet-gevonden' using errcode = 'P0001'; end if;
  select * into ik from intern.quiz_deelnemers d where d.quiz_id = quiz and d.user_id = wie;
  if ik.uitgesloten_op is not null then raise exception 'uitgesloten' using errcode = 'P0001'; end if;
  if ik.user_id is not null then return intern.quiz_stand(); end if;   -- twee keer getikt, of op twee toestellen
  -- eerst alles wat alleen over jou gaat, zonder iemand op te houden
  if intern.is_geschorst(wie) then raise exception 'geschorst' using errcode = 'P0001'; end if;
  if intern.is_beheerder() then raise exception 'beheerder' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.profielen p where p.user_id = wie) then raise exception 'geen-profiel' using errcode = 'P0001'; end if;
  if not intern.quiz_is_aan() or nu < q.open_op or nu >= q.dicht_op or q.afgezegd_op is not null then raise exception 'dicht' using errcode = 'P0001'; end if;
  if exists (select 1 from intern.quizzen x where x.winnaar = wie and x.maandag = q.maandag - 7) then raise exception 'gewonnen' using errcode = 'P0001'; end if;
  if intern.geziene_films(wie, intern.quiz_films_nodig()) < intern.quiz_films_nodig() then raise exception 'te-weinig-films' using errcode = 'P0001'; end if;
  if coalesce(versie, 0) < intern.quiz_regels() then raise exception 'oude-app' using errcode = 'P0001'; end if;
  if coalesce(akkoord, false) then
    insert into intern.quiz_akkoord as k (user_id, regels) values (wie, intern.quiz_regels())
    on conflict (user_id) do update set regels = excluded.regels, op = excluded.op where k.regels < excluded.regels;
  elsif not exists (select 1 from intern.quiz_akkoord k where k.user_id = wie and k.regels >= intern.quiz_regels()) then
    raise exception 'geen-akkoord' using errcode = 'P0001';
  end if;
  perform intern.tel_groepswijziging(wie);
  -- de plekken gaan één voor één: wie dit slot heeft, telt en schrijft zich in
  select * into q from intern.quizzen x where x.id = quiz for no key update;
  if exists (select 1 from intern.quiz_deelnemers d where d.quiz_id = quiz and d.user_id = wie) then return intern.quiz_stand(); end if;   -- je andere verzoek was net eerder
  if nu >= q.dicht_op or q.besloten_op is not null or q.afgezegd_op is not null then raise exception 'dicht' using errcode = 'P0001'; end if;
  if (select count(*) from intern.quiz_deelnemers d where d.quiz_id = quiz and d.uitgesloten_op is null) >= intern.groep_max() then
    raise exception 'vol' using errcode = 'P0001';
  end if;
  insert into intern.quiz_deelnemers (quiz_id, user_id) values (quiz, wie) on conflict do nothing;
  insert into intern.gesprek_leden (gesprek_id, user_id) select q.gesprek_id, wie where q.gesprek_id is not null on conflict do nothing;
  return intern.quiz_stand();
end $$;

-- Vóór de start doe je dan niet meer mee, en komt je plek vrij. Daarna ga je alleen uit de groepschat: je punten blijven staan.
create function intern.quiz_afmelden(quiz uuid) returns jsonb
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
  if ik.user_id is null then raise exception 'niet-gevonden' using errcode = 'P0001'; end if;
  if ik.uitgesloten_op is not null then raise exception 'uitgesloten' using errcode = 'P0001'; end if;
  if pg_catalog.now() < q.start_op then
    delete from intern.quiz_deelnemers d where d.quiz_id = quiz and d.user_id = wie;
  end if;
  delete from intern.gesprek_leden l where l.gesprek_id = q.gesprek_id and l.user_id = wie;
  return intern.quiz_stand();
end $$;

-- De controles die bij elke vraag horen. → de week
create function intern.quiz_speelt(quiz uuid, wie uuid, nr int) returns intern.quizzen
language plpgsql stable security definer set search_path = '' as $$
declare
  q intern.quizzen;
  ik intern.quiz_deelnemers;
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if nr is null or nr not between 1 and intern.quiz_aantal() then raise exception 'ongeldig' using errcode = 'P0001'; end if;
  select * into q from intern.quizzen x where x.id = quiz;
  select * into ik from intern.quiz_deelnemers d where d.quiz_id = quiz and d.user_id = wie;
  if ik.user_id is null then raise exception 'niet-gevonden' using errcode = 'P0001'; end if;
  if ik.uitgesloten_op is not null then raise exception 'uitgesloten' using errcode = 'P0001'; end if;
  if q.afgezegd_op is not null then raise exception 'afgezegd' using errcode = 'P0001'; end if;
  return q;
end $$;
-- De volgorde van de vier antwoorden bij deze speler. Volgt uit het geheim van de week, dus hij is op elk toestel gelijk en hoeft nergens te staan.
-- → op plek 1 staat antwoord v[1] van intern.quiz_vragen, enzovoort
create function intern.quiz_volgorde(zout uuid, nr int, wie uuid) returns int[]
language sql immutable set search_path = '' as $$
  select pg_catalog.array_agg(i order by pg_catalog.md5(zout::text || ':' || nr || ':' || wie::text || ':' || i)) from pg_catalog.generate_series(1, 4) i
$$;
create function intern.quiz_op_volgorde(antwoorden text[], volgorde int[]) returns jsonb
language sql immutable set search_path = '' as $$
  select pg_catalog.jsonb_build_array(antwoorden[volgorde[1]], antwoorden[volgorde[2]], antwoorden[volgorde[3]], antwoorden[volgorde[4]])
$$;

-- Een speler krijgt deze vraag, of het antwoord erop, en niemand zag hem nog. Alleen de eerste schrijft dat op; wie tegelijk komt, wacht daar niet op.
-- Verzette de beheerder de quiz net nadat q gelezen is, dan krijgt niemand hem nog: anders telt een vraag die iemand al zag straks gewoon mee.
create function intern.quiz_gezien(q intern.quizzen, nr int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from intern.quizzen x where x.id = q.id and x.start_op = q.start_op for key share;   -- hetzelfde lichte slot als in quiz_antwoord
  if not found then raise exception 'te-vroeg' using errcode = 'P0001'; end if;
  update intern.quiz_vragen v set gezien_op = pg_catalog.now()
  from (select x.nr from intern.quiz_vragen x where x.quiz_id = q.id and x.nr = quiz_gezien.nr and x.gezien_op is null for no key update skip locked) eerste
  where v.quiz_id = q.id and v.nr = eerste.nr;
end $$;

create function intern.quiz_vraag(quiz uuid, nr int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  q intern.quizzen := intern.quiz_speelt(quiz, wie, nr);
  nog interval := intern.quiz_begin(q.start_op, nr) + intern.quiz_tijd() * interval '1 second' - pg_catalog.now();   -- zo lang kun je nog antwoorden
  volgorde int[] := intern.quiz_volgorde(q.zout, nr, wie);
  v intern.quiz_vragen;
begin
  if nog > intern.quiz_tijd() * interval '1 second' then raise exception 'te-vroeg' using errcode = 'P0001'; end if;
  if nog <= interval '0' then raise exception 'te-laat' using errcode = 'P0001'; end if;
  select * into v from intern.quiz_vragen x where x.quiz_id = quiz and x.nr = quiz_vraag.nr;
  if not found then raise exception 'niet-gevonden' using errcode = 'P0001'; end if;
  if v.gezien_op is null then perform intern.quiz_gezien(q, nr); end if;
  return pg_catalog.jsonb_build_object('nr', nr, 'vraag', v.vraag, 'antwoorden', intern.quiz_op_volgorde(v.antwoorden, volgorde),
    'over_ms', pg_catalog.floor(pg_catalog.date_part('epoch', nog) * 1000)::int,
    'antwoord', (select pg_catalog.jsonb_build_object('keuze', pg_catalog.array_position(volgorde, a.keuze), 'weg', a.weg)
                 from intern.quiz_antwoorden a where a.quiz_id = quiz and a.user_id = wie and a.nr = quiz_vraag.nr));
end $$;

-- keuze: de plek op het scherm. weg: de speler ging uit de app, dan telt de vraag niet. Het eerste wat binnenkomt telt; → wat er nu staat.
create function intern.quiz_antwoord(quiz uuid, nr int, keuze int default null, weg boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  q intern.quizzen;
  na double precision;
  volgorde int[];
  uit jsonb;
begin
  -- een licht slot: verzet de beheerder de quiz op ditzelfde moment, dan komt dit antwoord er of nog helemaal bij, of helemaal niet meer
  perform 1 from intern.quizzen x where x.id = quiz for key share;
  q := intern.quiz_speelt(quiz, wie, nr);
  na := pg_catalog.date_part('epoch', pg_catalog.now() - intern.quiz_begin(q.start_op, nr));
  if na < 0 then raise exception 'te-vroeg' using errcode = 'P0001'; end if;
  if na >= intern.quiz_tijd() + intern.quiz_marge() then raise exception 'te-laat' using errcode = 'P0001'; end if;
  if weg is null or (not weg and (keuze is null or keuze not between 1 and 4)) then raise exception 'ongeldig' using errcode = 'P0001'; end if;
  volgorde := intern.quiz_volgorde(q.zout, nr, wie);
  insert into intern.quiz_antwoorden (quiz_id, user_id, nr, keuze, ms, weg)
  values (quiz, wie, nr, case when not weg then volgorde[keuze] end, least(pg_catalog.floor(na * 1000), intern.quiz_tijd() * 1000)::int, weg)
  on conflict do nothing;
  select pg_catalog.jsonb_build_object('keuze', pg_catalog.array_position(volgorde, a.keuze), 'weg', a.weg) into uit
  from intern.quiz_antwoorden a where a.quiz_id = quiz and a.user_id = wie and a.nr = quiz_antwoord.nr;
  return uit;
end $$;

-- Het goede antwoord en je punten, zodra niemand meer kan antwoorden.
create function intern.quiz_uitkomst(quiz uuid, nr int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  q intern.quizzen := intern.quiz_speelt(quiz, wie, nr);
  volgorde int[] := intern.quiz_volgorde(q.zout, nr, wie);
  v intern.quiz_vragen;
  a intern.quiz_antwoorden;
  t record;
begin
  if pg_catalog.now() < intern.quiz_begin(q.start_op, nr) + (intern.quiz_tijd() + intern.quiz_marge()) * interval '1 second' then
    raise exception 'te-vroeg' using errcode = 'P0001';
  end if;
  select * into v from intern.quiz_vragen x where x.quiz_id = quiz and x.nr = quiz_uitkomst.nr;
  if not found then raise exception 'niet-gevonden' using errcode = 'P0001'; end if;
  if v.gezien_op is null then perform intern.quiz_gezien(q, nr); end if;
  select * into a from intern.quiz_antwoorden x where x.quiz_id = quiz and x.user_id = wie and x.nr = quiz_uitkomst.nr;
  select * into t from intern.quiz_telling(quiz, wie, nr);
  return pg_catalog.jsonb_build_object('nr', nr, 'vraag', v.vraag, 'antwoorden', intern.quiz_op_volgorde(v.antwoorden, volgorde),
    'goed', pg_catalog.array_position(volgorde, v.goed), 'keuze', pg_catalog.array_position(volgorde, a.keuze), 'weg', coalesce(a.weg, false),
    'punten', case when a.keuze = v.goed and v.geschrapt_op is null then intern.quiz_punten(a.ms) else 0 end, 'geschrapt', v.geschrapt_op is not null,
    'totaal', t.punten, 'aantal_goed', t.goed, 'film_id', v.film_id);   -- de film: voor het beeld op het doek. Niet eerder, want dat verklapt het antwoord
end $$;

-- Alles wat er over jou bij de quiz staat, voor 'Mijn gegevens downloaden'. Je antwoorden pas als de quiz klaar is.
create function intern.mijn_quiz() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  return pg_catalog.jsonb_build_object(
    'gouden_stoel', (select pg_catalog.jsonb_build_object('films', g.films, 'sinds', g.op) from intern.goud g where g.user_id = wie),
    'akkoord', (select pg_catalog.jsonb_build_object('spelregels', k.regels, 'op', k.op) from intern.quiz_akkoord k where k.user_id = wie),
    'quizzen', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('week_van', q.maandag, 'genre', q.genre, 'aangemeld_op', d.created_at,
               'uitgesloten_op', d.uitgesloten_op, 'reden', d.reden, 'punten', d.punten, 'goed', d.goed, 'ms', d.ms,
               'plek', (select u.plek from intern.quiz_uitslag(q.id) u where u.user_id = wie),
               'antwoorden', case when pg_catalog.now() >= intern.quiz_eind(q.start_op) then coalesce((
                  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('nr', a.nr, 'vraag', v.vraag, 'antwoord', v.antwoorden[a.keuze],
                           'goed', coalesce(a.keuze = v.goed, false), 'ms', a.ms, 'weg', a.weg) order by a.nr)
                  from intern.quiz_antwoorden a join intern.quiz_vragen v on v.quiz_id = a.quiz_id and v.nr = a.nr
                  where a.quiz_id = q.id and a.user_id = wie), '[]'::jsonb) end) order by q.maandag)
      from intern.quiz_deelnemers d join intern.quizzen q on q.id = d.quiz_id where d.user_id = wie), '[]'::jsonb),
    'gewonnen', coalesce((select pg_catalog.jsonb_agg(q.maandag order by q.maandag) from intern.quizzen q where q.winnaar = wie), '[]'::jsonb),
    'kaartjes', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('week_van', q.maandag, 'gekregen_op', p.created_at, 'film_id', p.film_id, 'film2_id', p.film2_id,
               'bioscoop', p.bioscoop, 'dag', p.dag, 'dagdeel', p.dagdeel, 'ingevuld_op', p.ingevuld_op, 'gestuurd_op', p.gestuurd_op) order by p.created_at)
      from intern.quiz_prijzen p join intern.quizzen q on q.id = p.quiz_id where p.winnaar = wie), '[]'::jsonb));
end $$;

-- ---------- 4. het beheer ----------
create function intern.quiz_week(q intern.quizzen) returns jsonb
language sql stable security definer set search_path = '' as $$
  select intern.quiz_week_vorm(q) || pg_catalog.jsonb_build_object('films', pg_catalog.to_jsonb(q.films), 'versie', q.versie,
    'vragen', (select count(*) from intern.quiz_vragen v where v.quiz_id = q.id),
    'bezet', (select count(*) from intern.quiz_deelnemers d where d.quiz_id = q.id and d.uitgesloten_op is null),
    'spelers', q.spelers, 'geteld', q.besloten_op is not null,   -- er is gekeken of er genoeg waren. Dat gebeurt één keer: wie zich daarna afmeldt, verandert het niet
    'afgezegd', q.afgezegd_om, 'uitslag', q.uitslag_gemaakt_op is not null,
    'prijs', coalesce((select pg_catalog.jsonb_build_object('stand', intern.quiz_prijs_stand(p),
                'wacht', exists (   -- het laatste bericht is van een winnaar, niet van Fillem
                  select 1 from intern.quiz_prijzen x cross join lateral (
                    select b.afzender from intern.berichten b where b.gesprek_id = x.gesprek_id and b.verwijderd_at is null order by b.volgnr desc limit 1) l
                  where x.quiz_id = q.id and l.afzender is not null))
              from intern.quiz_prijzen p where p.quiz_id = q.id and p.vervallen_op is null),
              case when intern.quiz_prijs_vrij(q) then '{"stand": "voorbij", "wacht": false}'::jsonb end))   -- de winnaar heeft geen account meer: doorgeven kan
$$;

create function intern.quiz_beheer() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform intern.moet_appbeheerder_zijn();
  perform intern.quiz_alles_bij();
  return pg_catalog.jsonb_build_object('nu', pg_catalog.now(), 'aan', intern.quiz_is_aan(), 'minimum', intern.quiz_minimum(),
    'films_nodig', intern.quiz_films_nodig(), 'max', intern.groep_max(), 'genres', pg_catalog.to_jsonb(intern.quiz_genres()),
    'weken', coalesce((select pg_catalog.jsonb_agg(intern.quiz_week(q) order by q.maandag) from intern.quizzen q
                       where q.maandag > intern.quiz_vandaag() - 63 or exists (select 1 from intern.quiz_prijzen p where p.quiz_id = q.id)), '[]'::jsonb));
end $$;

create function intern.quiz_beheer_week(quiz uuid) returns jsonb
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
               'gesprek', pr.gesprek_id, 'berichten', coalesce((
                 select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id', b.id, 'van_fillem', b.afzender is null, 'tekst', b.tekst, 'kaart', b.kaart,
                          'film_id', b.film_id, 'created_at', b.created_at) order by b.volgnr)
                 from (select * from intern.berichten z where z.gesprek_id = pr.gesprek_id and z.verwijderd_at is null order by z.volgnr desc limit 200) b), '[]'::jsonb))
               order by pr.created_at desc)
      from intern.quiz_prijzen pr left join public.profielen p on p.user_id = pr.winnaar where pr.quiz_id = quiz), '[]'::jsonb));
end $$;

create function intern.quiz_zet_aan(aan boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform intern.moet_appbeheerder_zijn();
  if aan is null then raise exception 'ongeldig' using errcode = 'P0001'; end if;
  insert into intern.instellingen as i (sleutel, waarde) values ('quiz', case when aan then 'aan' else 'uit' end)
  on conflict (sleutel) do update set waarde = excluded.waarde, updated_at = pg_catalog.now() where i.waarde <> excluded.waarde;
  if aan then perform intern.quiz_zet_klaar(); end if;
  return intern.quiz_beheer();
end $$;

-- Genre, films en vragen klaarzetten. Wat null is, blijft zoals het was. vragen vervangt alle vragen: [{vraag, antwoorden, goed, film_id, bron, niveau}].
-- kaartjes = false: een week zonder prijs. Dat kan alleen tot de groep opengaat, net als het genre: daarna gaven mensen zich ervoor op.
-- versie = die van de week waar dit toestel net naar keek. Bewaarde een ander toestel er daarna nog iets, dan is het 'tussendoor': films en vragen gaan als
-- hele lijst, dus anders verdween dat zonder dat iemand het merkt. Ook een oud verzoek dat veel te laat aankomt, verandert zo niets meer.
create function intern.quiz_zet(quiz uuid, genre text default null, films bigint[] default null, vragen jsonb default null, kaartjes boolean default null,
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
      select quiz, e.nr, pg_catalog.btrim(pg_catalog.regexp_replace(e.v ->> 'vraag', '\s+', ' ', 'g')),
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

-- Een foute vraag telt voor niemand (aan = true), of toch weer wel. Van de start tot de uitslag.
create function intern.quiz_schrap(quiz uuid, nr int, aan boolean default true) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  q intern.quizzen;
begin
  perform intern.moet_appbeheerder_zijn();
  select * into q from intern.quizzen x where x.id = quiz for no key update;
  if not found then raise exception 'niet-gevonden' using errcode = 'P0001'; end if;
  if pg_catalog.now() < q.start_op then raise exception 'te-vroeg' using errcode = 'P0001'; end if;
  if q.uitslag_gemaakt_op is not null then raise exception 'te-laat' using errcode = 'P0001'; end if;
  update intern.quiz_vragen v set geschrapt_op = case when aan then coalesce(v.geschrapt_op, pg_catalog.now()) end where v.quiz_id = quiz and v.nr = quiz_schrap.nr;
  if not found then raise exception 'niet-gevonden' using errcode = 'P0001'; end if;
  return intern.quiz_beheer_week(quiz);
end $$;

-- Iemand uit de uitslag en uit de groep. Kan altijd, ook na de uitslag; was het de winnaar, dan kan de prijs daarna worden doorgegeven. De reden krijgt
-- diegene te lezen: op de quizpagina, en gaat het om de winnaar, dan ook in het gesprek met Fillem. reden null = toch weer mee. Is die plek intussen
-- vergeven, dan is er even één te veel: wie ten onrechte is uitgesloten, krijgt zijn plek altijd terug.
create function intern.quiz_sluit_uit(quiz uuid, naam text, reden text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  doel uuid := intern.id_van(naam);
  r text := nullif(pg_catalog.btrim(pg_catalog.regexp_replace(reden, '\s+', ' ', 'g')), '');
  q intern.quizzen;
  d intern.quiz_deelnemers;
  gid uuid;   -- het gesprek over kaartjes die nog niet verstuurd zijn
begin
  perform intern.moet_appbeheerder_zijn();
  if reden is not null and r is null then raise exception 'leeg' using errcode = 'P0001'; end if;
  -- is het aanmelden net dicht, dan eerst tellen. Later niet meer: anders krijgt een valsspeler om 12:00 net nog de prijs
  if exists (select 1 from intern.quizzen x where x.id = quiz and x.besloten_op is null) then perform intern.quiz_probeer_bij(quiz); end if;
  select * into q from intern.quizzen x where x.id = quiz for no key update;
  select * into d from intern.quiz_deelnemers x where x.quiz_id = quiz and x.user_id = doel for no key update;
  if d.user_id is null then raise exception 'niet-gevonden' using errcode = 'P0001'; end if;
  if pg_catalog.char_length(r) > 200 then raise exception 'te-lang' using errcode = 'P0001'; end if;
  select p.gesprek_id into gid from intern.quiz_prijzen p where p.quiz_id = quiz and p.winnaar = doel and p.vervallen_op is null and p.gestuurd_op is null;
  if r is not null then
    update intern.quiz_deelnemers x set uitgesloten_op = coalesce(x.uitgesloten_op, pg_catalog.now()), reden = r where x.quiz_id = quiz and x.user_id = doel;
    update intern.quizzen x set winnaar = null where x.id = quiz and x.winnaar = doel;
    delete from intern.gesprek_leden l where l.gesprek_id = q.gesprek_id and l.user_id = doel;
    if gid is not null and d.uitgesloten_op is null then
      perform intern.fillem_stuurt(gid, 'Je staat niet meer in de uitslag van de filmquiz. Daarom krijg je de kaartjes niet. De reden: ' || r);
    end if;
  elsif d.uitgesloten_op is not null then
    -- wie speelde, maar bij de uitslag was uitgesloten, heeft geen plek: die kan er achteraf niet meer bij
    if q.uitslag_gemaakt_op is not null and d.plek is null and exists (select 1 from intern.quiz_antwoorden a where a.quiz_id = quiz and a.user_id = doel) then
      raise exception 'te-laat' using errcode = 'P0001';
    end if;
    update intern.quiz_deelnemers x set uitgesloten_op = null, reden = null where x.quiz_id = quiz and x.user_id = doel;
    update intern.quizzen x set winnaar = doel where x.id = quiz and x.winnaar is null
      and exists (select 1 from intern.quiz_prijzen p where p.quiz_id = quiz and p.winnaar = doel and p.vervallen_op is null);
    insert into intern.gesprek_leden (gesprek_id, user_id) select q.gesprek_id, doel where q.gesprek_id is not null on conflict do nothing;
    if gid is not null then   -- met minstens drie dagen om het kaartje in te vullen
      update intern.quiz_prijzen x set tot = greatest(x.tot, intern.quiz_eind_van_dag(intern.quiz_vandaag() + 3)) where x.gesprek_id = gid and x.ingevuld_op is null;
      perform intern.quiz_mail_opnieuw(quiz, doel);
      perform intern.fillem_stuurt(gid, 'Je staat weer in de uitslag van de filmquiz. De twee bioscoopkaartjes zijn dus toch voor jou.');
    end if;
  end if;
  perform intern.sein_aan(doel, q.gesprek_id, 'quiz', 0);
  return intern.quiz_beheer_week(quiz);
end $$;

-- Kan deze week in deze tijd? De quizpagina laat er één tegelijk zien: de laatste die openging. Een week mag dus niet door een andere heen lopen, niet
-- voorbij een andere springen, en niet terugkomen als een latere week al openging.
create function intern.quiz_botst(quiz uuid, van timestamptz, tot timestamptz) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from intern.quizzen ik join intern.quizzen x on x.id <> ik.id
    where ik.id = quiz and (
      (x.afgezegd_op is null and ((x.open_op < tot and van < x.sluit_op) or (x.maandag > ik.maandag) <> (x.open_op > van)))
      or (x.maandag > ik.maandag and x.open_op <= pg_catalog.now() and x.afgezegd_om is distinct from 'overslaan')))
$$;

-- Andere tijden: {"start_op": "…", …}. Wat er niet in staat, blijft. Kan tot de uitslag er is. Was de quiz al begonnen en komt de start weer in de
-- toekomst te liggen, dan begint hij helemaal opnieuw: alle antwoorden gaan weg, en de vragen die iemand al zag tellen niet meer mee tot quiz_zet er
-- nieuwe neerzet. Lag alles eruit en zag niemand iets, dan blijft alles tellen. De antwoorden staan daarna voor iedereen in een andere volgorde:
-- anders wist je bij de nieuwe vragen nog op welke plek het goede antwoord stond.
create function intern.quiz_verzet(quiz uuid, tijden jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  nu timestamptz := pg_catalog.now();
  oud intern.quizzen;
  n intern.quizzen;
begin
  perform intern.moet_appbeheerder_zijn();
  select * into oud from intern.quizzen x where x.id = quiz for update;   -- wacht op antwoorden die nog onderweg zijn
  if not found then raise exception 'niet-gevonden' using errcode = 'P0001'; end if;
  if oud.uitslag_gemaakt_op is not null or oud.afgezegd_om = 'te-weinig' then raise exception 'te-laat' using errcode = 'P0001'; end if;
  n := oud;
  begin
    n.open_op := coalesce((tijden ->> 'open_op')::timestamptz, oud.open_op);
    n.dicht_op := coalesce((tijden ->> 'dicht_op')::timestamptz, oud.dicht_op);
    n.films_op := coalesce((tijden ->> 'films_op')::timestamptz, oud.films_op);
    n.start_op := coalesce((tijden ->> 'start_op')::timestamptz, oud.start_op);
    n.uitslag_op := coalesce((tijden ->> 'uitslag_op')::timestamptz, oud.uitslag_op);
    n.sluit_op := coalesce((tijden ->> 'sluit_op')::timestamptz, oud.sluit_op);
    if n.start_op <> oud.start_op and n.start_op <= nu then raise exception 'ongeldig' using errcode = 'P0001'; end if;
    if oud.open_op <= nu and n.open_op > nu then raise exception 'te-laat' using errcode = 'P0001'; end if;   -- de groep is al open
    if intern.quiz_botst(quiz, n.open_op, n.sluit_op) then raise exception 'botst' using errcode = 'P0001'; end if;
    update intern.quizzen x set versie = x.versie + 1, open_op = n.open_op, dicht_op = n.dicht_op, films_op = n.films_op, start_op = n.start_op, uitslag_op = n.uitslag_op, sluit_op = n.sluit_op,
      besloten_op = case when n.dicht_op <= nu then x.besloten_op end, aanmeldingen = case when n.dicht_op <= nu then x.aanmeldingen end   -- het aanmelden gaat weer open
    where x.id = quiz;
  exception when data_exception or integrity_constraint_violation then raise exception 'ongeldig' using errcode = 'P0001';
  end;
  if oud.start_op <= nu and n.start_op > nu then
    update intern.quiz_vragen v set geschrapt_op = coalesce(v.geschrapt_op, nu) where v.quiz_id = quiz and v.gezien_op is not null;
    delete from intern.quiz_antwoorden a where a.quiz_id = quiz;
    update intern.quizzen x set zout = pg_catalog.gen_random_uuid() where x.id = quiz;
  end if;
  perform intern.sein(oud.gesprek_id, 'quiz', 0);
  return intern.quiz_beheer_week(quiz);
end $$;

-- Afzeggen, of (af = false) toch door laten gaan. Vóór het opengaan is afzeggen: deze week overslaan. Te weinig aanmeldingen is definitief.
create function intern.quiz_zeg_af(quiz uuid, af boolean default true) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  nu timestamptz := pg_catalog.now();
  q intern.quizzen;
begin
  perform intern.moet_appbeheerder_zijn();
  select * into q from intern.quizzen x where x.id = quiz for no key update;
  if not found then raise exception 'niet-gevonden' using errcode = 'P0001'; end if;
  if q.uitslag_gemaakt_op is not null then raise exception 'te-laat' using errcode = 'P0001'; end if;
  if coalesce(af, true) then
    if q.afgezegd_op is null then
      update intern.quizzen x set afgezegd_op = nu, afgezegd_om = case when nu < q.open_op then 'overslaan' else 'zelf' end where x.id = quiz;
    end if;
  elsif q.afgezegd_op is not null then
    if q.afgezegd_om = 'te-weinig' then raise exception 'te-weinig' using errcode = 'P0001'; end if;
    if nu >= q.start_op then raise exception 'te-laat' using errcode = 'P0001'; end if;   -- eerst verzetten
    if nu >= q.start_op - interval '1 hour' and not intern.quiz_vragen_klaar(q) then raise exception 'geen-vragen' using errcode = 'P0001'; end if;
    if intern.quiz_botst(quiz, q.open_op, q.sluit_op) then raise exception 'botst' using errcode = 'P0001'; end if;
    -- een week die vanzelf was overgeslagen, is geteld toen er niemand mee kon doen: dan telt quiz_bij opnieuw
    update intern.quizzen x set afgezegd_op = null, afgezegd_om = null, besloten_op = case when x.afgezegd_om <> 'overslaan' then x.besloten_op end,
      aanmeldingen = case when x.afgezegd_om <> 'overslaan' then x.aanmeldingen end where x.id = quiz;
  end if;
  perform intern.sein(q.gesprek_id, 'quiz', 0);
  return intern.quiz_beheer_week(quiz);
end $$;

-- ---------- 5. de taak van elke 5 minuten ----------
-- Bewaartermijnen: zie 'Nieuwe persoonsgegevens' in docs/plan-quiz.md en public/privacy.html. Vragen en genres blijven, daar staat niets van mensen in.
create function intern.quiz_ruim_op() returns void
language plpgsql security definer set search_path = '' as $$
declare
  nu timestamptz := pg_catalog.now();
begin
  -- was de winnaar uitgesloten, dan stond dat alleen bij de deelnemers. Leg het nu bij de prijs vast, anders krijgt diegene hem straks terug
  update intern.quiz_prijzen p set vervallen_op = nu from intern.quizzen q, intern.quiz_deelnemers d
  where q.id = p.quiz_id and q.sluit_op < nu - interval '30 days' and d.quiz_id = p.quiz_id and d.user_id = p.winnaar and d.uitgesloten_op is not null
    and p.vervallen_op is null and p.gestuurd_op is null;
  delete from intern.quiz_deelnemers d using intern.quizzen q where q.id = d.quiz_id and q.sluit_op < nu - interval '30 days';   -- de antwoorden gaan mee
  delete from intern.gesprekken g using intern.quizzen q where g.id = q.gesprek_id and q.sluit_op < nu - interval '30 days';     -- de groep met zijn berichten
  update intern.quizzen q set winnaar = null where q.winnaar is not null and q.maandag < intern.quiz_vandaag() - 56;
  -- het kaartje en het gesprek: 90 dagen na het versturen. Niet 30 dagen na de gekozen dag, want de winnaar en Fillem kunnen in het gesprek een latere dag
  -- afspreken. Koos hij iets, maar kwamen er nooit kaartjes: 90 dagen na de dag die hij koos. Koos hij niets: 30 dagen na de laatste dag waarop dat kon.
  -- De plaatjes haalt ontdek-opruimen daarna uit de bak
  with weg as (
    delete from intern.quiz_prijzen p
    where case when p.gestuurd_op is not null then p.gestuurd_op < nu - interval '90 days'
               when intern.quiz_prijs_stand(p) = 'ingevuld' then p.dag < intern.quiz_vandaag() - 90
               else p.tot < nu - interval '30 days' end returning p.gesprek_id)
  delete from intern.gesprekken g using weg where g.id = weg.gesprek_id;
  -- een mail aan een speler zegt dat diegene meedeed of won: weg na 30 dagen. Aan de beheerder: daar staat niets van mensen in
  delete from intern.quiz_mails m where m.created_at < nu - interval '90 days' or (m.user_id is not null and m.created_at < nu - interval '30 days');
end $$;

-- Elk deel los van de andere: een fout bij het opruimen mag de uitslag niet tegenhouden. Een fout staat in het logboek van de database.
create function intern.quiz_werk() returns void
language plpgsql security definer set search_path = '' as $$
begin
  begin
    if intern.quiz_is_aan() then perform intern.quiz_zet_klaar(); end if;
  exception when others then raise warning 'quiz, weken klaarzetten: %', sqlerrm;
  end;
  perform intern.quiz_alles_bij();
  begin
    perform intern.quiz_herinner();
  exception when others then raise warning 'quiz, mails klaarzetten: %', sqlerrm;
  end;
  begin
    perform intern.quiz_ruim_op();
  exception when others then raise warning 'quiz, opruimen: %', sqlerrm;
  end;
  begin
    perform intern.quiz_mail_bel();
  exception when others then raise warning 'quiz, mails versturen: %', sqlerrm;
  end;
end $$;
select cron.schedule('fillem-quiz', '*/5 * * * *', $cron$ select intern.quiz_werk() $cron$);

-- ---------- doorgeefluiken ----------
create function public.quiz_stand() returns jsonb
language sql security invoker set search_path = '' as $$ select intern.quiz_stand() $$;
create function public.quiz_meedoen(quiz uuid, akkoord boolean default false, versie int default 1) returns jsonb
language sql security invoker set search_path = '' as $$ select intern.quiz_meedoen(quiz, akkoord, versie) $$;
create function public.quiz_afmelden(quiz uuid) returns jsonb
language sql security invoker set search_path = '' as $$ select intern.quiz_afmelden(quiz) $$;
create function public.quiz_vraag(quiz uuid, nr int) returns jsonb
language sql security invoker set search_path = '' as $$ select intern.quiz_vraag(quiz, nr) $$;
create function public.quiz_antwoord(quiz uuid, nr int, keuze int default null, weg boolean default false) returns jsonb
language sql security invoker set search_path = '' as $$ select intern.quiz_antwoord(quiz, nr, keuze, weg) $$;
create function public.quiz_uitkomst(quiz uuid, nr int) returns jsonb
language sql security invoker set search_path = '' as $$ select intern.quiz_uitkomst(quiz, nr) $$;
create function public.mijn_quiz() returns jsonb
language sql stable security invoker set search_path = '' as $$ select intern.mijn_quiz() $$;
create function public.quiz_beheer() returns jsonb
language sql security invoker set search_path = '' as $$ select intern.quiz_beheer() $$;
create function public.quiz_beheer_week(quiz uuid) returns jsonb
language sql security invoker set search_path = '' as $$ select intern.quiz_beheer_week(quiz) $$;
create function public.quiz_zet_aan(aan boolean) returns jsonb
language sql security invoker set search_path = '' as $$ select intern.quiz_zet_aan(aan) $$;
create function public.quiz_zet(quiz uuid, genre text default null, films bigint[] default null, vragen jsonb default null, kaartjes boolean default null,
  versie int default null) returns jsonb
language sql security invoker set search_path = '' as $$ select intern.quiz_zet(quiz, genre, films, vragen, kaartjes, versie) $$;
create function public.quiz_schrap(quiz uuid, nr int, aan boolean default true) returns jsonb
language sql security invoker set search_path = '' as $$ select intern.quiz_schrap(quiz, nr, aan) $$;
create function public.quiz_sluit_uit(quiz uuid, naam text, reden text default null) returns jsonb
language sql security invoker set search_path = '' as $$ select intern.quiz_sluit_uit(quiz, naam, reden) $$;
create function public.quiz_verzet(quiz uuid, tijden jsonb) returns jsonb
language sql security invoker set search_path = '' as $$ select intern.quiz_verzet(quiz, tijden) $$;
create function public.quiz_zeg_af(quiz uuid, af boolean default true) returns jsonb
language sql security invoker set search_path = '' as $$ select intern.quiz_zeg_af(quiz, af) $$;

-- ---------- rechten ----------
revoke execute on function intern.quiz_telling(uuid, uuid, int), intern.quiz_rang(uuid), intern.quiz_per_vraag(uuid), intern.quiz_vragen_klaar(intern.quizzen),
  intern.quiz_moet_bij(intern.quizzen), intern.quiz_bij(uuid), intern.quiz_probeer_bij(uuid), intern.quiz_alles_bij(), intern.quiz_week_vorm(intern.quizzen), intern.quiz_van_nu(),
  intern.quiz_weer_vanaf(uuid), intern.quiz_mijn_punten(intern.quizzen, uuid), intern.quiz_mijn_uitslag(intern.quizzen, uuid), intern.quiz_stand(), intern.quiz_meedoen(uuid, boolean, int),
  intern.quiz_afmelden(uuid), intern.quiz_speelt(uuid, uuid, int), intern.quiz_volgorde(uuid, int, uuid), intern.quiz_op_volgorde(text[], int[]), intern.quiz_gezien(intern.quizzen, int),
  intern.quiz_vraag(uuid, int), intern.quiz_antwoord(uuid, int, int, boolean), intern.quiz_uitkomst(uuid, int), intern.mijn_quiz(), intern.quiz_week(intern.quizzen), intern.quiz_beheer(),
  intern.quiz_beheer_week(uuid), intern.quiz_zet_aan(boolean), intern.quiz_zet(uuid, text, bigint[], jsonb, boolean, int), intern.quiz_schrap(uuid, int, boolean),
  intern.quiz_sluit_uit(uuid, text, text), intern.quiz_botst(uuid, timestamptz, timestamptz), intern.quiz_verzet(uuid, jsonb), intern.quiz_zeg_af(uuid, boolean),
  intern.quiz_ruim_op(), intern.quiz_werk() from public, anon, authenticated, service_role;
grant execute on function intern.quiz_stand(), intern.quiz_meedoen(uuid, boolean, int), intern.quiz_afmelden(uuid), intern.quiz_vraag(uuid, int),
  intern.quiz_antwoord(uuid, int, int, boolean), intern.quiz_uitkomst(uuid, int), intern.mijn_quiz(), intern.quiz_beheer(), intern.quiz_beheer_week(uuid),
  intern.quiz_zet_aan(boolean), intern.quiz_zet(uuid, text, bigint[], jsonb, boolean, int), intern.quiz_schrap(uuid, int, boolean), intern.quiz_sluit_uit(uuid, text, text),
  intern.quiz_verzet(uuid, jsonb), intern.quiz_zeg_af(uuid, boolean) to authenticated;
revoke execute on function public.quiz_stand(), public.quiz_meedoen(uuid, boolean, int), public.quiz_afmelden(uuid), public.quiz_vraag(uuid, int),
  public.quiz_antwoord(uuid, int, int, boolean), public.quiz_uitkomst(uuid, int), public.mijn_quiz(), public.quiz_beheer(), public.quiz_beheer_week(uuid),
  public.quiz_zet_aan(boolean), public.quiz_zet(uuid, text, bigint[], jsonb, boolean, int), public.quiz_schrap(uuid, int, boolean), public.quiz_sluit_uit(uuid, text, text),
  public.quiz_verzet(uuid, jsonb), public.quiz_zeg_af(uuid, boolean) from public, anon, authenticated, service_role;
grant execute on function public.quiz_stand(), public.quiz_meedoen(uuid, boolean, int), public.quiz_afmelden(uuid), public.quiz_vraag(uuid, int),
  public.quiz_antwoord(uuid, int, int, boolean), public.quiz_uitkomst(uuid, int), public.mijn_quiz(), public.quiz_beheer(), public.quiz_beheer_week(uuid),
  public.quiz_zet_aan(boolean), public.quiz_zet(uuid, text, bigint[], jsonb, boolean, int), public.quiz_schrap(uuid, int, boolean), public.quiz_sluit_uit(uuid, text, text),
  public.quiz_verzet(uuid, jsonb), public.quiz_zeg_af(uuid, boolean) to authenticated;
