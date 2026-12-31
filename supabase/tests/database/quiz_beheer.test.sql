-- pgTAP-tests voor de filmquiz, het beheer en de geplande taak (migratie 41). Wie erbij mag; de lijst met weken; de quiz aan en uit; genre, films en vragen
-- klaarzetten; een week overslaan, afzeggen en toch door laten gaan; verzetten; het nakijken (de voorlopige stand, een vraag schrappen, iemand
-- uitsluiten); de berichten bij de prijs; de taak van elke 5 minuten; en de bewaartermijnen. De regels staan in docs/plan-quiz.md, de vormen in
-- docs/ontwerp/quiz/techniek.md. Wie wat bij de kaartjes mag, en de mails: quiz_prijs.test.sql.
-- Accounts: 1 anna, 2 bob, 3 cor, 4 dia, 5 eef, 6 fay, 7 gus en 8 hes spelen mee, 9 ivo doet niet mee, 10 lot is de beheerder, en 1000 tot en met 1248
-- om een groep vol te krijgen.
-- now() staat stil binnen een transactie. Daarom verschuift pg_temp.week de tijden van een week, in plaats van dat we wachten.
-- Wat hier niet te testen is (één verbinding): een antwoord dat precies tijdens het verzetten binnenkomt.
-- Draaien: node tools/db-lokaal.mjs <map> quiz_beheer; na akkoord npm run db:test. Eén transactie met rollback.
begin;
create extension if not exists pgtap with schema extensions;
select plan(217);

-- schone start binnen deze transactie: geen weken (met wat eraan hangt) en geen instellingen
delete from intern.quizzen where true;
delete from intern.instellingen where true;

create function pg_temp.nr(n int) returns uuid language sql immutable as $$ select ('be4ee000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;          -- een account
create function pg_temp.w(k int) returns uuid language sql immutable as $$ select ('be4ee000-0000-4000-9000-' || lpad((k + 100)::text, 12, '0'))::uuid $$;   -- de quiz van week k, en zijn groep
create function pg_temp.ma(k int) returns date language sql stable as $$ select date_trunc('week', now() at time zone 'Europe/Amsterdam')::date + 7 * k $$;   -- 0 = de maandag van deze week
create function pg_temp.als(n int) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', pg_temp.nr(n), 'role', 'authenticated')::text, true) $$;
insert into auth.users (id, email) select pg_temp.nr(n), 'quizbeheer' || n || '@test.invalid' from generate_series(1, 10) n;
insert into public.profielen (user_id, gebruikersnaam, weergavenaam, code)
select pg_temp.nr(n::int), naam || '_quizbeheer', initcap(naam), 'beheerq' || substr('abcdefghjk', n::int, 1)
from unnest(array['anna', 'bob', 'cor', 'dia', 'eef', 'fay', 'gus', 'hes', 'ivo', 'lot']) with ordinality x(naam, n);
insert into intern.beheerders (user_id) values (pg_temp.nr(10));

-- ---------- hulpjes: iets klaarzetten ----------
-- Zet de klok van week k: 'dicht' = hij gaat precies nu dicht; 'dicht', '-1 hour' = over een uur. Maakt de week als die er nog niet is. De afstanden zijn
-- die van een gewone week (zondag 13:00 tot donderdag 23:59), in uren, zodat de zomertijd er niets aan verandert.
create function pg_temp.week(k int, moment text, erna interval default '0') returns void language plpgsql security definer as $$
declare
  o timestamptz := now() - erna - case moment when 'open' then interval '0' when 'dicht' then '10:59' when 'films' then '23:00' when 'uur ervoor' then '78:00'
    when 'start' then '79:00' when 'uitslag' then '95:00' when 'sluit' then '106:59' end;
begin
  insert into intern.gesprekken (id, soort) values (pg_temp.w(k), 'quiz') on conflict do nothing;
  insert into intern.quizzen (id, maandag, genre, gesprek_id, open_op, dicht_op, films_op, start_op, uitslag_op, sluit_op)
  values (pg_temp.w(k), pg_temp.ma(k), 'horror', pg_temp.w(k), o, o + interval '10:59', o + interval '23:00', o + interval '79:00', o + interval '95:00', o + interval '106:59')
  on conflict (id) do update set open_op = excluded.open_op, dicht_op = excluded.dicht_op, films_op = excluded.films_op, start_op = excluded.start_op,
    uitslag_op = excluded.uitslag_op, sluit_op = excluded.sluit_op;
end $$;
create function pg_temp.vul(k int, van int, tot int) returns void language sql security definer as $$   -- deelnemers, zonder langs quiz_meedoen
  insert into intern.quiz_deelnemers (quiz_id, user_id) select pg_temp.w(k), pg_temp.nr(n) from generate_series(van, tot) n;
  insert into intern.gesprek_leden (gesprek_id, user_id) select pg_temp.w(k), pg_temp.nr(n) from generate_series(van, tot) n $$;
create function pg_temp.vragen(k int, aantal int) returns void language sql security definer as $$   -- het eerste antwoord is goed
  delete from intern.quiz_vragen where quiz_id = pg_temp.w(k);
  insert into intern.quiz_vragen (quiz_id, nr, vraag, antwoorden, goed) select pg_temp.w(k), n, 'Vraag ' || n, array['a', 'b', 'c', 'd'], 1 from generate_series(1, aantal) n $$;
create function pg_temp.leeg() returns void language sql security definer as $$   -- alles van eerdere weken weg
  delete from intern.gesprekken g using intern.quiz_prijzen p where g.id = p.gesprek_id;
  delete from intern.gesprekken g using intern.quizzen q where g.id = q.gesprek_id;
  delete from intern.quizzen where true $$;
-- Opnieuw beginnen met alleen week 1: zoveel mensen doen mee (anna, bob, …), en zoveel vragen staan er klaar.
create function pg_temp.nieuw(moment text, erna interval default '0', mensen int default 6, vragen int default 15) returns void language sql security definer as $$
  select pg_temp.leeg(); select pg_temp.week(1, moment, erna); select pg_temp.vul(1, 1, mensen); select pg_temp.vragen(1, vragen) $$;
-- Speler n geeft op alle 15 vragen antwoord in zoveel ms: de eerste zijn goed, bij de laatste ging hij uit de app, de rest is fout.
create function pg_temp.speel(n int, goed int, ms int, weg int default 0, k int default 1) returns void language sql security definer as $$
  insert into intern.quiz_antwoorden (quiz_id, user_id, nr, keuze, ms, weg)
  select pg_temp.w(k), pg_temp.nr(n), v, case when v <= goed then 1 when v <= 15 - weg then 2 end, ms, v > goed and v > 15 - weg from generate_series(1, 15) v $$;
create function pg_temp.zet(naam text, wat text) returns void language sql security definer as $$   -- een instelling
  insert into intern.instellingen (sleutel, waarde) values (naam, wat) on conflict (sleutel) do update set waarde = excluded.waarde $$;

-- ---------- hulpjes: de beheerder doet iets ----------
-- Mag dit? → 'ja' of de foutsleutel. Er blijft niets van staan, tenzij je erbij zegt dat het echt is.
create function pg_temp.kan(aanroep text, echt boolean default false) returns text language plpgsql as $$
begin
  execute 'select public.' || aanroep;
  if not echt then raise exception using errcode = 'PROEF', message = 'ongedaan'; end if;
  return 'ja';
exception when sqlstate 'PROEF' then return 'ja'; when raise_exception then return sqlerrm; when others then return sqlstate || ' ' || sqlerrm;
end $$;
-- Van een rij aanroepen: wat er iets anders gaf dan verwacht. null = alles ging zoals verwacht.
create function pg_temp.anders(aanroepen text[], verwacht text) returns text language sql as $$
  select string_agg(a || ' → ' || u.uit, ', ') from unnest(aanroepen) a cross join lateral (select pg_temp.kan(a) as uit) u where u.uit not like verwacht || '%' $$;
-- Doet het echt. → het antwoord. Dat hoort altijd precies quiz_beheer_week te zijn; zo niet, dan zegt hij dat, en valt elke test die ernaar kijkt om.
create function pg_temp.doe(aanroep text, k int default 1) returns jsonb language plpgsql as $$
declare
  uit jsonb;
begin
  execute 'select public.' || aanroep into uit;
  return case when uit = public.quiz_beheer_week(pg_temp.w(k)) then uit else jsonb_build_object('week', 'dit is niet het antwoord van quiz_beheer_week') end;
end $$;
-- Tijden zoals de app ze stuurt, elk zo lang na nu: tijden('start_op', '1 hour') → {"start_op": "2027-01-13T19:00:00.000000Z"}
create function pg_temp.tijden(variadic paren text[]) returns jsonb language sql stable as $$
  select jsonb_object_agg(paren[i], to_char((now() + paren[i + 1]::interval) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')) from generate_series(1, cardinality(paren), 2) i $$;
create function pg_temp.mag_verzet(k int, variadic paren text[]) returns text language sql as $$
  select pg_temp.kan(format('quiz_verzet(%L, %L)', pg_temp.w(k), pg_temp.tijden(variadic paren))) $$;
create function pg_temp.verzet(k int, variadic paren text[]) returns jsonb language sql as $$
  select pg_temp.doe(format('quiz_verzet(%L, %L)', pg_temp.w(k), pg_temp.tijden(variadic paren)), k) $$;
create function pg_temp.sluit(naam text, reden text) returns jsonb language sql as $$
  select pg_temp.doe(format('quiz_sluit_uit(%L, %L, %L)', pg_temp.w(1), naam || '_quizbeheer', reden)) $$;
-- Toch door laten gaan. → 'gaat door', waarom niet, of de fout
create function pg_temp.toch_door(k int default 1) returns text language plpgsql as $$
begin
  return coalesce(public.quiz_zeg_af(pg_temp.w(k), false) #>> '{week,afgezegd}', 'gaat door');
exception when raise_exception then return sqlerrm;
end $$;

-- ---------- hulpjes: kijken ----------
create function pg_temp.rij(k int default 1) returns jsonb language sql security definer as $$ select to_jsonb(q) from intern.quizzen q where q.id = pg_temp.w(k) $$;
create function pg_temp.groep() returns text language sql security definer as $$   -- wie zitten er in de groep van week 1?
  select coalesce(string_agg(right(l.user_id::text, 1), '' order by l.user_id), '') from intern.gesprek_leden l where l.gesprek_id = pg_temp.w(1) $$;
create function pg_temp.antwoorden() returns int language sql security definer as $$ select count(*)::int from intern.quiz_antwoorden a where a.quiz_id = pg_temp.w(1) $$;
create function pg_temp.winnaar() returns text language sql security definer as $$   -- volgens de week zelf: wie slaat de volgende quiz over?
  select coalesce((select initcap(split_part(p.gebruikersnaam, '_', 1)) from intern.quizzen q join public.profielen p on p.user_id = q.winnaar where q.id = pg_temp.w(1)), 'niemand') $$;
create function pg_temp.van(j jsonb, naam text) returns jsonb language sql immutable as $$   -- één speler uit het antwoord
  select s from jsonb_array_elements(j -> 'spelers') s where s ->> 'gebruikersnaam' = naam || '_quizbeheer' $$;
-- Wie er een plek heeft: '1 Anna 2175, 2 Bob 2030'
create function pg_temp.stand(j jsonb default public.quiz_beheer_week(pg_temp.w(1))) returns text language sql immutable as $$
  select coalesce(string_agg(concat_ws(' ', s ->> 'plek', s ->> 'weergavenaam', s ->> 'punten'), ', ' order by n), 'niemand')
  from jsonb_array_elements(j -> 'spelers') with ordinality x(s, n) where s ->> 'plek' is not null $$;
create function pg_temp.kort(j jsonb default public.quiz_beheer_week(pg_temp.w(1))) returns text language sql immutable as $$   -- 'horror [603, 27205] 15'
  select concat_ws(' ', j #>> '{week,genre}', j #>> '{week,films}', j #>> '{week,vragen}') $$;
create function pg_temp.maandagen(j jsonb) returns jsonb language sql immutable as $$ select coalesce(jsonb_agg(w -> 'maandag'), '[]') from jsonb_array_elements(j -> 'weken') w $$;
create function pg_temp.onthoud(wat jsonb) returns void language sql as $$ select set_config('quizbeheer.was', wat::text, true) $$;
create function pg_temp.was() returns jsonb language sql stable as $$ select current_setting('quizbeheer.was')::jsonb $$;
-- Seintjes: zie chat.test.sql. Heeft realtime.messages geen partitie van vandaag, dan geeft pg_temp.seintjes terug wat je verwacht.
create temp table rt (kan boolean) on commit drop;
do $$ begin
  begin
    insert into realtime.messages (id, topic, extension, payload, event, private) values (gen_random_uuid(), 'kb:proef', 'broadcast', '{}', 'proef', true);
    delete from realtime.messages where topic = 'kb:proef';
    insert into rt values (true);
  exception when others then insert into rt values (false);
  end;
end $$;
create function pg_temp.seintjes(verwacht text) returns text language sql security definer as $$   -- wie kreeg er een van week 1?
  select case when (select kan from rt) then (select coalesce(string_agg(right(topic, 1), '' order by topic), '') from realtime.messages
    where event = 'quiz' and payload = jsonb_build_object('g', pg_temp.w(1), 'v', 0)) else verwacht end $$;
create function pg_temp.veeg() returns void language sql security definer as $$ delete from realtime.messages where topic like 'gebruiker:be4ee000%' $$;

-- ---------- wie erbij mag ----------
create function pg_temp.beheer(quiz uuid) returns text[] language sql immutable as $$   -- alle functies van de beheerder; de eerste twee gaan niet over één week
  select array['quiz_beheer()', 'quiz_zet_aan(true)'] || array(select format(f, quiz) from unnest(array['quiz_beheer_week(%L)', 'quiz_zet(%L, ''drama'')', 'quiz_schrap(%L, 1)',
    'quiz_sluit_uit(%L, ''bob_quizbeheer'', ''Speelde vals'')', 'quiz_verzet(%L, ''{}'')', 'quiz_zeg_af(%L)', 'quiz_doorgeven(%L)', 'quiz_stuur(%L, ''Hoi'')', 'quiz_heropen(%L)']) f) $$;
select pg_temp.nieuw('start', '1 minute');
set local role anon;
select is(pg_temp.anders(pg_temp.beheer(pg_temp.w(1)), '42501'), null, 'zonder account doet geen enkele functie van de beheerder iets');
set local role authenticated;
select set_config('request.jwt.claims', '', true);
select is(pg_temp.anders(pg_temp.beheer(pg_temp.w(1)), '42501 Niet ingelogd'), null, 'met een sessie zonder account ook niet');
select pg_temp.als(1);
select is(pg_temp.anders(pg_temp.beheer(pg_temp.w(1)), 'geen-toegang'), null, 'een speler mag ze geen van alle gebruiken');
select is(pg_temp.anders(array['quiz_zet_aan(null)', 'quiz_beheer_week(null)', 'quiz_zet(null, ''onzin'', ''{0}'', ''5'')', 'quiz_schrap(null, 99)', 'quiz_sluit_uit(null, null, repeat(''x'', 201))',
  'quiz_verzet(null, ''{"start_op": "onzin"}'')', 'quiz_zeg_af(null)', 'quiz_doorgeven(null)', 'quiz_stuur(null, null)', 'quiz_heropen(null)'], 'geen-toegang'), null,
  'en hoort bij onzin ook niets anders: eerst komt de controle');
select pg_temp.als(10);
select is(pg_temp.anders((pg_temp.beheer(pg_temp.w(7)))[3:] || (pg_temp.beheer(null))[3:], 'niet-gevonden'), null, 'een week of prijs die niet bestaat: niet-gevonden');

-- ---------- de lijst met weken ----------
select pg_temp.leeg();
select is(public.quiz_beheer() - 'nu' - 'genres', '{"aan": false, "minimum": 5, "films_nodig": 50, "max": 250, "weken": []}', 'er is nog niets: de quiz staat uit, en er zijn geen weken');
select is((public.quiz_beheer() ->> 'nu')::timestamptz, now(), 'nu is de tijd op de server waarop de inhoud is bepaald');
select pg_temp.week(k, 'open', interval '-7 days' * k) from generate_series(-9, 7) k;
select is(pg_temp.maandagen(public.quiz_beheer()), (select jsonb_agg(pg_temp.ma(k)) from generate_series(-8, 7) k), 'de lijst begint acht weken terug, en loopt tot de laatste week die klaarstaat');
select pg_temp.nieuw('dicht', '-1 minute', 5, 2);
select is(pg_temp.kan($$quiz_sluit_uit(pg_temp.w(1), 'eef_quizbeheer', 'Speelt met twee accounts.')$$, true), 'ja', 'een week met vijf mensen, van wie er een is uitgesloten');
select is(pg_temp.kan($$quiz_zet(pg_temp.w(1), null, '{27205,603}')$$, true), 'ja', 'met twee films, en nog maar twee vragen');
select is(public.quiz_beheer() -> 'weken' -> 0, pg_temp.rij() - array['zout', 'gesprek_id', 'besloten_op', 'aanmeldingen', 'afgezegd_op', 'afgezegd_om', 'uitslag_gemaakt_op', 'verstuurd_op', 'winnaar', 'created_at']
  || '{"films": [27205, 603], "vragen": 2, "bezet": 4, "spelers": null, "geteld": false, "afgezegd": null, "uitslag": false, "prijs": null}', 'in de lijst staat van elke week precies wat er is afgesproken');
select is(public.quiz_beheer_week(pg_temp.w(1)) -> 'week', public.quiz_beheer() -> 'weken' -> 0, 'en in de week zelf staat hetzelfde');
select is((select array_agg(k order by k) from jsonb_object_keys(public.quiz_beheer_week(pg_temp.w(1))) k), array['prijzen', 'spelers', 'vragen', 'week'], 'met daarnaast de vragen, de spelers en de prijzen');

select pg_temp.nieuw('dicht', '0', 4);
select is(public.quiz_beheer() #>> '{weken,0,afgezegd}', 'te-weinig', 'is er net iets aan de beurt, dan is dat al gebeurd als de beheerder de lijst ziet');

-- ---------- de quiz aan en uit ----------
-- Op zondag vanaf 13:00 had de groep van morgen al open moeten zijn. Dan zijn het er vier.
create function pg_temp.komend() returns jsonb language sql stable as $$
  select jsonb_agg(pg_temp.ma(k) order by k) from generate_series(1, 5) k where ((pg_temp.ma(k) - 1) + time '13:00') at time zone 'Europe/Amsterdam' > now() $$;
select pg_temp.leeg();
select pg_temp.onthoud(public.quiz_zet_aan(true) - 'nu');
select is(jsonb_build_array(pg_temp.was() -> 'aan', pg_temp.maandagen(pg_temp.was())), jsonb_build_array(true, pg_temp.komend()), 'aan: de komende vijf weken staan meteen klaar');
select is(public.quiz_zet_aan(true) - 'nu', pg_temp.was(), 'nog een keer aan verandert niets');
select is(public.quiz_zet_aan(false) - 'nu', pg_temp.was() || '{"aan": false}', 'uit: de weken die er al staan, blijven staan');
select is(public.quiz_beheer() - 'nu', pg_temp.was() || '{"aan": false}', 'het antwoord is steeds dat van quiz_beheer');
select is(pg_temp.kan('quiz_zet_aan(null)'), 'ongeldig', 'aan of uit moet je wel zeggen');

-- ---------- genre, films en vragen klaarzetten ----------
-- Een lijst met n goede vragen, zoals het scherm van de beheerder hem stuurt. In de laatste zit wat er anders moet.
create function pg_temp.lijst(n int, anders jsonb default '{}') returns jsonb language sql immutable as $$
  select coalesce(jsonb_agg('{"antwoorden": ["Alien", "Alien 3", "Psycho", "Jaws"], "goed": 2, "film_id": 348, "bron": "De aftiteling", "niveau": "moeilijk"}'
    || jsonb_build_object('vraag', 'Vraag ' || i || '?') || case when i = n then anders else '{}' end order by i), '[]') from generate_series(1, n) i $$;
create function pg_temp.mag_zetten(genre text, films text, vragen jsonb) returns text language sql as $$ select pg_temp.kan(format('quiz_zet(%L, %L, %L, %L)', pg_temp.w(1), genre, films, vragen)) $$;
select pg_temp.nieuw('open', '-1 hour', 0, 0);
select is((select jsonb_build_array(count(*) > 5, string_agg(g, ', ') filter (where pg_temp.mag_zetten(g, null, null) <> 'ja')) from jsonb_array_elements_text(public.quiz_beheer() -> 'genres') g), '[true, null]',
  'de beheerder krijgt een rij genres, en elk daarvan is te kiezen');
select is(pg_temp.kort(pg_temp.doe($$quiz_zet(pg_temp.w(1), 'drama', '{27205,603}', pg_temp.lijst(15))$$)), 'drama [27205, 603] 15', 'genre, films en vragen kunnen in één keer');
select is(pg_temp.kort(pg_temp.doe($$quiz_zet(pg_temp.w(1), 'western')$$)), 'western [27205, 603] 15', 'alleen het genre: de rest blijft');
select is(pg_temp.kort(pg_temp.doe($$quiz_zet(pg_temp.w(1), null, '{348}')$$)), 'western [348] 15', 'alleen de films: de rest blijft');
select is(pg_temp.kort(pg_temp.doe($$quiz_zet(pg_temp.w(1), null, null, pg_temp.lijst(3, '{"vraag": "Wie speelt Ripley?", "goed": 1, "film_id": null, "bron": null, "niveau": null}'))$$)), 'western [348] 3',
  'alleen de vragen: de rest blijft, en de nieuwe lijst vervangt de oude helemaal');
select is((select jsonb_agg(v - array['gespeeld', 'goed_door'] order by n) from jsonb_array_elements(public.quiz_beheer_week(pg_temp.w(1)) -> 'vragen') with ordinality x(v, n)),
  (select jsonb_agg(v || jsonb_build_object('nr', n, 'gezien', false, 'geschrapt', false) order by n)
   from jsonb_array_elements(pg_temp.lijst(3, '{"vraag": "Wie speelt Ripley?", "goed": 1, "film_id": null, "bron": null, "niveau": null}')) with ordinality x(v, n)),
  'de vragen staan er precies zo in, genummerd vanaf 1; film, bron en niveau mogen leeg zijn');
select is(pg_temp.kort(pg_temp.doe('quiz_zet(pg_temp.w(1))')), 'western [348] 3', 'niets meegeven verandert niets');
select is(pg_temp.kort(pg_temp.doe($$quiz_zet(pg_temp.w(1), null, '{}', '[]')$$)), 'western [] 0', 'een lege lijst maakt leeg');
select is((select string_agg((v ->> 'nr') || ' = ' || (v ->> 'vraag'), ', ' order by n) from jsonb_array_elements(pg_temp.doe($$quiz_zet(pg_temp.w(1), null, null, pg_temp.lijst(3, '{"nr": 8}'))$$) -> 'vragen')
    with ordinality x(v, n)), '1 = Vraag 1?, 2 = Vraag 2?, 8 = Vraag 3?', 'een vraag houdt het nummer dat de app meestuurt: is er een plek leeg, dan schuift de rest niet op');
select is((select string_agg(v.nr || ' → ' || u.uit, ', ') from (values ('2'), ('0'), ('16'), ('-1'), ('2.5'), ('"zeven"'), ('99999999999')) v(nr)
  cross join lateral (select pg_temp.mag_zetten(null, null, pg_temp.lijst(3, jsonb_build_object('nr', v.nr::jsonb))) as uit) u where u.uit <> 'ongeldig'), null,
  'twee keer hetzelfde nummer, of een nummer dat er niet is: ongeldig');

select is(pg_temp.mag_zetten(null, '{1,2,3,4,5,6,7,8}', pg_temp.lijst(15, jsonb_build_object('vraag', repeat('é', 120), 'bron', repeat('b', 300),
  'antwoorden', jsonb_build_array(repeat('à', 40), repeat('b', 40), repeat('c', 40), repeat('d', 40))))), 'ja', 'precies 8 films, 15 vragen, 120 tekens in een vraag en 40 in een antwoord mag');
select is(array(select pg_temp.mag_zetten(null, null, pg_temp.lijst(1, jsonb_build_object('niveau', n))) from unnest(array['makkelijk', 'gemiddeld', 'moeilijk']) n), array['ja', 'ja', 'ja'],
  'een vraag is makkelijk, gemiddeld of moeilijk');
select is((select string_agg(v.wat || ' → ' || u.uit, ', ') from (values
    ('een genre dat niet bestaat', 'musical', null, null::jsonb), ('negen films', null, '{1,2,3,4,5,6,7,8,9}', null), ('een lege plek tussen de films', null, '{603,null}', null),
    ('film 0', null, '{0}', null), ('zestien vragen', null, null, pg_temp.lijst(16)), ('één vraag, zonder lijst eromheen', null, null, pg_temp.lijst(1) -> 0),
    ('een lijst met losse woorden', null, null, '["Wie speelt Ripley?"]'), ('een lijst met niets erin', null, null, '[null]'), ('een lijst in een lijst', null, null, jsonb_build_array(pg_temp.lijst(1))),
    ('de lijst als tekst', null, null, to_jsonb(pg_temp.lijst(1)::text))
  ) v(wat, genre, films, vragen) cross join lateral (select pg_temp.mag_zetten(v.genre, v.films, v.vragen) as uit) u where u.uit <> 'ongeldig'), null, 'te veel, of iets heel anders: ongeldig');
select is((select string_agg(v.anders || ' → ' || u.uit, ', ') from (values
    ('{"vraag": null}'), ('{"vraag": ""}'), ('{"vraag": "   "}'), (format('{"vraag": "%s"}', repeat('é', 121))), ('{"vraag": "Wie\u0007?"}'),
    ('{"antwoorden": null}'), ('{"antwoorden": []}'), ('{"antwoorden": ["a", "b", "c"]}'), ('{"antwoorden": ["a", "b", "c", "d", "e"]}'), ('{"antwoorden": ["a", "b", "c", null]}'),
    ('{"antwoorden": ["a", "b", "c", ""]}'), ('{"antwoorden": ["a", "b", "c", " "]}'), (format('{"antwoorden": ["a", "b", "c", "%s"]}', repeat('d', 41))),
    ('{"antwoorden": "a, b, c, d"}'), ('{"antwoorden": {"a": 1, "b": 2, "c": 3, "d": 4}}'),
    ('{"goed": null}'), ('{"goed": 0}'), ('{"goed": 5}'), ('{"goed": -1}'), ('{"goed": 2.5}'), ('{"goed": "Alien"}'), ('{"goed": 99999999999}'),
    ('{"film_id": 0}'), ('{"film_id": "Alien"}'), (format('{"bron": "%s"}', repeat('b', 301))), ('{"niveau": "onmogelijk"}')
  ) v(anders) cross join lateral (select pg_temp.mag_zetten(null, null, pg_temp.lijst(15, v.anders::jsonb)) as uit) u where u.uit <> 'ongeldig'), null, 'klopt er iets niet aan één vraag, dan is het ongeldig');
select is((select string_agg(v.a || ' → ' || u.uit, ', ') from (values
    ('["Alien", "Alien", "b", "c"]'), ('["Alien", "b", "c", "ALIEN"]'), ('["É.T.", "é.t.", "b", "c"]'), ('["Alien 3", "Alien   3", "b", "c"]'), ('["Alien", " Alien ", "b", "c"]')) v(a)
  cross join lateral (select pg_temp.mag_zetten(null, null, pg_temp.lijst(1, jsonb_build_object('antwoorden', v.a::jsonb))) as uit) u where u.uit <> 'ongeldig'), null,
  'twee keer hetzelfde antwoord ook, al staan de hoofdletters of de spaties anders');
select is((select string_agg(v.a || ' → ' || u.uit, ', ') from (values ('["Alien", "Alien\n", "b", "c"]'), ('["Alien", "\tAlien", "b", "c"]')) v(a)
  cross join lateral (select pg_temp.mag_zetten(null, null, pg_temp.lijst(1, jsonb_build_object('antwoorden', v.a::jsonb))) as uit) u where u.uit <> 'ongeldig'), null,
  'ook als er een enter of een tab bij staat: op het scherm zijn ze gelijk');
select is((select string_agg(v.anders || ' → ' || u.uit, ', ') from (values ('{"vraag": "\n"}'), ('{"antwoorden": ["a", "b", "c", "\t"]}')) v(anders)
  cross join lateral (select pg_temp.mag_zetten(null, null, pg_temp.lijst(1, v.anders::jsonb)) as uit) u where u.uit <> 'ongeldig'), null, 'een vraag of antwoord van alleen een enter of een tab is leeg');

-- twee toestellen tegelijk: elke wijziging telt, en wie een oudere week zag, zet daar niets overheen. zet_na(1, …) = na gekeken te hebben bij versie 1
create function pg_temp.versie(j jsonb default public.quiz_beheer_week(pg_temp.w(1))) returns int language sql immutable as $$ select (j #>> '{week,versie}')::int $$;
create function pg_temp.zet_na(versie int, films text, vragen jsonb) returns text language sql as $$
  select pg_temp.kan(format('quiz_zet(%L, null, %L, %L, versie => %L)', pg_temp.w(1), films, vragen, versie), true) $$;
select pg_temp.nieuw('open', '-1 hour', 0, 0);
select is(array[pg_temp.versie(), pg_temp.versie(pg_temp.doe($$quiz_zet(pg_temp.w(1), 'drama')$$)), pg_temp.versie(pg_temp.doe($$quiz_zet(pg_temp.w(1), null, '{603}')$$)),
    pg_temp.versie(pg_temp.doe('quiz_zet(pg_temp.w(1), null, null, pg_temp.lijst(15))')), pg_temp.versie(pg_temp.doe('quiz_zet(pg_temp.w(1), kaartjes => false)')),
    pg_temp.versie(pg_temp.verzet(1, 'start_op', '85 hours')), pg_temp.versie(pg_temp.doe('quiz_zet(pg_temp.w(1))'))], array[0, 1, 2, 3, 4, 5, 5],
  'elke wijziging telt: genre, films, vragen, kaartjes en tijden. Niets veranderen telt niet');
select is(array[pg_temp.zet_na(5, '{603,348}', null), pg_temp.zet_na(5, '{27205}', null), pg_temp.zet_na(5, null, pg_temp.lijst(3)), pg_temp.kort()], array['ja', 'tussendoor', 'tussendoor', 'drama [603, 348] 15'],
  'wie als tweede bewaart en de eerste niet zag, hoort dat, en er verandert niets');
select is(array[pg_temp.zet_na(6, null, pg_temp.lijst(3)), pg_temp.zet_na(6, null, pg_temp.lijst(9)), pg_temp.zet_na(7, null, pg_temp.lijst(9)), pg_temp.kort()], array['ja', 'tussendoor', 'ja', 'drama [603, 348] 9'],
  'kijk je opnieuw, dan kan het gewoon');
select is(array[pg_temp.zet_na(9, null, '[]'), pg_temp.zet_na(-1, null, '[]'), pg_temp.zet_na(null, '{348}', null), pg_temp.kort()], array['tussendoor', 'tussendoor', 'ja', 'drama [348] 9'],
  'een versie die niet bestaat telt ook als tussendoor; zonder versie kijkt de server er niet naar');
select is(array[pg_temp.versie(pg_temp.verzet(1, 'start_op', '86 hours'))::text, pg_temp.zet_na(9, null, pg_temp.lijst(15))], array['10', 'tussendoor'],
  'ook verzetten telt: anders gingen er vragen overheen die de spelers al zagen');
select pg_temp.week(1, 'start');
select is(array[pg_temp.zet_na(9, null, pg_temp.lijst(15)), pg_temp.zet_na(10, null, pg_temp.lijst(15))], array['te-laat', 'te-laat'], 'is de quiz begonnen, dan is het te laat, welke versie je ook zag');

select pg_temp.nieuw('open', '-1 microsecond');
select is(pg_temp.mag_zetten('drama', null, null), 'ja', 'het genre kan tot de groep opengaat');
select pg_temp.week(1, 'open');
select is(array[pg_temp.mag_zetten('drama', null, null), pg_temp.mag_zetten(null, '{603}', pg_temp.lijst(3))], array['te-laat', 'ja'], 'vanaf dat moment niet meer; de films en de vragen nog wel');
create function pg_temp.kaartjes(aan boolean) returns text language sql as $$ select pg_temp.kan(format('quiz_zet(%L, kaartjes => %L)', pg_temp.w(1), aan), true) || ' ' || (pg_temp.rij() ->> 'kaartjes') $$;
select pg_temp.nieuw('open', '-1 microsecond');
select is(array[pg_temp.rij() ->> 'kaartjes', pg_temp.kaartjes(false), pg_temp.kaartjes(null)], array['true', 'ja false', 'ja false'], 'een week zonder prijs kan ook; niets meegeven verandert niets');
select pg_temp.week(1, 'open');
select is(array[pg_temp.kaartjes(true), pg_temp.kaartjes(false)], array['te-laat false', 'ja false'], 'is de groep open, dan ligt dat vast, net als het genre; precies hetzelfde meesturen mag');
select pg_temp.week(1, 'uur ervoor', '-1 microsecond');
select is(pg_temp.mag_zetten(null, null, pg_temp.lijst(14)), 'ja', 'tot een uur voor de start mag de lijst nog half zijn');
select pg_temp.week(1, 'uur ervoor');
select is(array[pg_temp.mag_zetten(null, null, pg_temp.lijst(14)), pg_temp.mag_zetten(null, null, '[]'), pg_temp.mag_zetten(null, null, pg_temp.lijst(15)), pg_temp.mag_zetten(null, '{603}', null)],
  array['te-weinig', 'te-weinig', 'ja', 'ja'], 'in het laatste uur moeten het er precies 15 zijn');
select pg_temp.week(1, 'start', '-1 microsecond');
select is(array[pg_temp.mag_zetten(null, null, pg_temp.lijst(15)), pg_temp.mag_zetten(null, '{603}', null)], array['ja', 'ja'], 'tot de start kan er nog iets anders');
select pg_temp.week(1, 'start');
select is(array[pg_temp.mag_zetten(null, null, pg_temp.lijst(15)), pg_temp.mag_zetten(null, '{603}', null), pg_temp.mag_zetten(null, '{}', null), pg_temp.mag_zetten('drama', null, null)],
  array['te-laat', 'te-laat', 'te-laat', 'te-laat'], 'vanaf de start niets meer');

-- ---------- een week overslaan, afzeggen, en toch door ----------
create function pg_temp.zeg_af(k int default 1) returns text language sql as $$ select pg_temp.doe(format('quiz_zeg_af(%L)', pg_temp.w(k)), k) #>> '{week,afgezegd}' $$;
select pg_temp.nieuw('open', '-1 microsecond');
select is(array[pg_temp.zeg_af(), pg_temp.toch_door()], array['overslaan', 'gaat door'], 'vóór het opengaan is afzeggen: deze week overslaan. En dat kan terug.');
select pg_temp.week(1, 'open');
select pg_temp.veeg();
select is(array[pg_temp.zeg_af(), pg_temp.seintjes('123456')], array['zelf', '123456'], 'staat de groep open, dan is het afzeggen, en krijgt iedereen in de groep een seintje');
select pg_temp.week(1, 'uitslag');
select is(array[pg_temp.zeg_af(), public.quiz_beheer_week(pg_temp.w(1)) #>> '{week,uitslag}'], array['zelf', 'false'], 'nog eens afzeggen verandert niets, en er komt ook geen uitslag');
select is(pg_temp.toch_door(), 'te-laat', 'na de start gaat hij niet alsnog door');
select pg_temp.week(1, 'start');
select is(pg_temp.toch_door(), 'te-laat', 'ook niet precies op de start');
select pg_temp.week(1, 'start', '-1 microsecond');
select pg_temp.veeg();
select is(array[pg_temp.toch_door(), pg_temp.seintjes('123456'), pg_temp.groep()], array['gaat door', '123456', '123456'], 'vlak voor de start nog wel, met iedereen die al meedeed; die krijgen weer een seintje');
select is(pg_temp.toch_door(), 'gaat door', 'dat zeggen over een quiz die al doorgaat, verandert niets');

select pg_temp.nieuw('uur ervoor', '10 minutes', 6, 14);
select is(public.quiz_beheer_week(pg_temp.w(1)) #>> '{week,afgezegd}', 'geen-vragen', 'een uur voor de start zijn er 14 vragen: hij gaat niet door');
select is(pg_temp.kan('quiz_zeg_af(pg_temp.w(1), false)'), 'geen-vragen', 'zonder 15 vragen gaat hij ook niet alsnog door');
select is(array[pg_temp.kort(pg_temp.doe('quiz_zet(pg_temp.w(1), null, null, pg_temp.lijst(15))')), pg_temp.toch_door()], array['horror [] 15', 'gaat door'], 'maakt de beheerder de vragen alsnog af, dan wel');
select pg_temp.nieuw('uur ervoor', '-1 microsecond', 6, 0);
select is(array[pg_temp.zeg_af(), pg_temp.toch_door()], array['zelf', 'gaat door'], 'eerder dan een uur voor de start hoeven de vragen er nog niet te zijn');

select pg_temp.nieuw('dicht', '0', 4);
select is(public.quiz_beheer_week(pg_temp.w(1)) #>> '{week,afgezegd}', 'te-weinig', 'vier mensen bij het sluiten: hij gaat niet door');
select is(array[pg_temp.toch_door(), pg_temp.zeg_af()], array['te-weinig', 'te-weinig'], 'dat is definitief: toch door kan niet, en zelf afzeggen verandert de reden niet');
select is(pg_temp.mag_verzet(1, 'dicht_op', '1 hour') like 'te-%', true, 'en het aanmelden weer openzetten kan ook niet');
select pg_temp.nieuw('dicht', '-1 hour', 4);
select is(pg_temp.zeg_af(), 'zelf', 'een uur voor het sluiten zegt de beheerder af, met vier mensen');
select pg_temp.week(1, 'dicht', '1 hour');
select is(pg_temp.toch_door(), 'te-weinig', 'toch door, een uur na het sluiten: dan zijn het er te weinig, en dat is voorgoed');
select pg_temp.nieuw('dicht', '-1 hour', 5);
select pg_temp.zeg_af();
select pg_temp.week(1, 'dicht', '1 hour');
select is(pg_temp.toch_door(), 'gaat door', 'met vijf mensen gaat hij dan gewoon door');
select pg_temp.kan($$quiz_sluit_uit(pg_temp.w(1), 'eef_quizbeheer', 'Speelt met twee accounts.')$$, true);
select is(array[public.quiz_beheer() #>> '{weken,0,bezet}', public.quiz_beheer() #>> '{weken,0,geteld}', pg_temp.zeg_af(), pg_temp.toch_door()], array['4', 'true', 'zelf', 'gaat door'],
  'er is al geteld: valt er daarna iemand weg, dan kan hij nog steeds doorgaan, en de beheerder kan dat zien');

select pg_temp.nieuw('dicht', '0', 0);
select is(public.quiz_beheer_week(pg_temp.w(1)) #>> '{week,afgezegd}', 'overslaan', 'de quiz stond uit en er deed niemand mee: die week was er gewoon niet');
select is(public.quiz_zet_aan(true) -> 'aan', 'true', 'daarna gaat de quiz aan');
select is(pg_temp.toch_door(), 'te-weinig', 'laat de beheerder die week dan toch doorgaan, na het sluiten, dan is het te weinig: niemand kan zich nog opgeven');

select pg_temp.nieuw('uitslag');
select is(public.quiz_beheer_week(pg_temp.w(1)) #>> '{week,uitslag}', 'true', 'de uitslag is er');
select is(array[pg_temp.kan('quiz_zeg_af(pg_temp.w(1))'), pg_temp.toch_door()], array['te-laat', 'te-laat'], 'daarna valt er niets meer af te zeggen');

-- ---------- verzetten ----------
select pg_temp.nieuw('open', '-1 hour');   -- open over 1 uur, dicht over 11:59, films over 24, start over 80, uitslag over 96, sluit over 107:59
select pg_temp.onthoud(pg_temp.rij());
select pg_temp.veeg();
select is((pg_temp.verzet(1, 'start_op', '81 hours') #>> '{week,start_op}')::timestamptz, now() + interval '81 hours', 'de start gaat een uur later');
select is(pg_temp.rij() - array['start_op', 'versie'], pg_temp.was() - array['start_op', 'versie'], 'wat je niet noemt, blijft zoals het was');
select is(pg_temp.seintjes('123456'), '123456', 'iedereen in de groep krijgt een seintje');
select from pg_temp.verzet(1, 'sluit_op', '5 hours', 'uitslag_op', '4 hours', 'start_op', '3 hours', 'films_op', '2 hours', 'dicht_op', '1 hour', 'open_op', '0');
select is((select array_agg((pg_temp.rij() ->> t)::timestamptz - now()) from unnest(array['open_op', 'dicht_op', 'films_op', 'start_op', 'uitslag_op', 'sluit_op']) t),
  array['0', '1 hour', '2 hours', '3 hours', '4 hours', '5 hours']::interval[], 'alle zes tegelijk, en eerder, kan ook: de groep is meteen open');

select pg_temp.nieuw('open', '-1 hour');
select is((select string_agg(v.wat || ' → ' || u.uit, ', ') from (values
    ('dicht vóór open', pg_temp.tijden('dicht_op', '59 minutes')), ('open na dicht', pg_temp.tijden('open_op', '12 hours')), ('dicht tegelijk met open', pg_temp.tijden('dicht_op', '1 hour')),
    ('de films vóór open', pg_temp.tijden('films_op', '59 minutes')), ('de films na de start', pg_temp.tijden('films_op', '80 hours 1 second')),
    ('de start terwijl het aanmelden nog open is', pg_temp.tijden('films_op', '2 hours', 'start_op', '11 hours')),
    ('de start in het verleden', pg_temp.tijden('open_op', '-9 hours', 'dicht_op', '-8 hours', 'films_op', '-8 hours', 'start_op', '-1 second')),
    ('de uitslag vóór de laatste vraag klaar is', pg_temp.tijden('uitslag_op', '80 hours 3 minutes 44 seconds')), ('sluiten vóór de uitslag', pg_temp.tijden('sluit_op', '95 hours')),
    ('geen tijd', '{"start_op": "morgen"}'), ('een dag die niet bestaat', '{"start_op": "2027-02-30T19:00:00.000Z"}'), ('een los getal', '{"start_op": 5}'), ('niets ingevuld', '{"start_op": ""}')
  ) v(wat, tijden) cross join lateral (select pg_temp.kan(format('quiz_verzet(%L, %L)', pg_temp.w(1), v.tijden)) as uit) u where u.uit <> 'ongeldig'), null, 'tijden die niet kunnen, zijn ongeldig');

-- een hele week in twintig minuten, om te testen
select is(pg_temp.verzet(1, 'open_op', '0', 'dicht_op', '3 minutes', 'films_op', '4 minutes', 'start_op', '6 minutes', 'uitslag_op', '10 minutes', 'sluit_op', '20 minutes') #>> '{week,afgezegd}', null,
  'een hele week in twintig minuten kan, als de vragen er zijn');
select pg_temp.nieuw('open', '-1 hour', 6, 14);
select is(pg_temp.verzet(1, 'open_op', '0', 'dicht_op', '3 minutes', 'films_op', '4 minutes', 'start_op', '6 minutes', 'uitslag_op', '10 minutes', 'sluit_op', '20 minutes') #>> '{week,afgezegd}', 'geen-vragen',
  'zijn die er een uur voor de start niet, dan gaat hij meteen niet door');

-- het aanmelden
select pg_temp.zet('quiz_films', '0');
select pg_temp.nieuw('dicht', '1 hour');   -- open tot een uur geleden; start over 67:01
select is(public.quiz_beheer_week(pg_temp.w(1)) #>> '{week,afgezegd}', null, 'zes mensen bij het sluiten: hij gaat door');
select from pg_temp.verzet(1, 'start_op', '70 hours');
select pg_temp.als(7);
select is(pg_temp.kan('quiz_meedoen(pg_temp.w(1), true)'), 'dicht', 'gaat alleen de start later, dan blijft het aanmelden dicht');
select pg_temp.als(10);
select from pg_temp.verzet(1, 'dicht_op', '1 hour');
select is(pg_temp.mag_verzet(1, 'open_op', '30 minutes'), 'te-laat', 'de groep zelf gaat niet weer dicht: die is al open');
select pg_temp.als(7);
select is(pg_temp.kan('quiz_meedoen(pg_temp.w(1), true)', true), 'ja', 'sluit het aanmelden later, dan kan gus er nog bij');
create function pg_temp.weg(n int) returns text language sql as $$ select pg_temp.als(n); select pg_temp.kan('quiz_afmelden(pg_temp.w(1))', true) $$;
select pg_temp.weg(n) from generate_series(1, 3) n;
select pg_temp.als(10);
select pg_temp.week(1, 'dicht');
select is(public.quiz_beheer_week(pg_temp.w(1)) #>> '{week,afgezegd}', 'te-weinig', 'dan telt het nieuwe sluiten: er zijn er nog vier over, dus hij gaat niet door');
select pg_temp.nieuw('dicht', '1 hour', 5);
select is(public.quiz_beheer_week(pg_temp.w(1)) #>> '{week,afgezegd}', null, 'vijf mensen bij het sluiten is genoeg');
select pg_temp.weg(5);
select pg_temp.als(10);
select is(pg_temp.verzet(1, 'start_op', '70 hours') #>> '{week,afgezegd}', null, 'meldt eef zich daarna af, en gaat de start dan later, dan wordt er niet opnieuw geteld');

-- de quiz was al begonnen
select pg_temp.nieuw('start', '5 minutes');
select pg_temp.speel(n, 10, 1000) from generate_series(1, 5) n;
select pg_temp.onthoud(public.quiz_beheer_week(pg_temp.w(1)));
select is(pg_temp.stand(pg_temp.verzet(1, 'uitslag_op', '20 hours')), pg_temp.stand(pg_temp.was()), 'komt alleen de uitslag later, dan blijft iedereen zijn punten houden');
select is(pg_temp.stand(pg_temp.verzet(1, 'uitslag_op', '21 hours', 'sluit_op', '22 hours', 'start_op', '20 hours')), 'niemand', 'de server lag eruit om 20:00: morgen opnieuw. Niemand heeft nog een plek');
select is(array[pg_temp.antwoorden()::text, pg_temp.groep(), pg_temp.kort()], array['0', '123456', 'horror [] 15'], 'alle antwoorden zijn weg; de groep, de deelnemers en de vragen zijn er nog');
select pg_temp.week(1, 'start');
select pg_temp.als(1);
select is(public.quiz_antwoord(pg_temp.w(1), 1, 2), '{"keuze": 2, "weg": false}', 'en bij de nieuwe start antwoordt anna gewoon weer op vraag 1');
select pg_temp.als(10);
select pg_temp.week(1, 'start', '5 minutes');
select is(pg_temp.verzet(1, 'uitslag_op', '0') #>> '{week,uitslag}', 'true', 'zet de beheerder de uitslag op nu, dan is hij er meteen');
select is(pg_temp.mag_verzet(1, 'sluit_op', '30 hours'), 'te-laat', 'is de uitslag er, dan valt er niets meer te verzetten');

create function pg_temp.geschrapt() returns jsonb language sql as $$   -- welke vragen tellen niet mee?
  select coalesce(jsonb_agg(v -> 'nr' order by v -> 'nr') filter (where (v ->> 'geschrapt')::boolean), '[]') from jsonb_array_elements(public.quiz_beheer_week(pg_temp.w(1)) -> 'vragen') v $$;
create function pg_temp.morgen() returns void language sql as $$ select pg_temp.verzet(1, 'uitslag_op', '21 hours', 'sluit_op', '22 hours', 'start_op', '20 hours') $$;
create function pg_temp.ziet(n int, functie text, vraag int, na interval) returns void language plpgsql as $$   -- speler n vraagt iets op, zo lang na het begin van deze vraag
begin
  perform pg_temp.als(n), pg_temp.week(1, 'start', (vraag - 1) * interval '15 seconds' + na);
  execute format('select public.%I(%L, %s)', functie, pg_temp.w(1), vraag);
  perform pg_temp.als(10);
end $$;
reset role;
create function pg_temp.volgordes() returns text language sql security definer as $$   -- hoe de antwoorden bij de zes spelers staan
  select string_agg(intern.quiz_volgorde(q.zout, v, pg_temp.nr(n))::text, ' ' order by n, v)
  from intern.quizzen q, generate_series(1, 6) n, generate_series(1, 5) v where q.id = pg_temp.w(1) $$;
set local role authenticated;
select pg_temp.nieuw('start');
select pg_temp.ziet(1, 'quiz_vraag', 1, '0'), pg_temp.ziet(2, 'quiz_vraag', 2, '9 seconds'), pg_temp.ziet(3, 'quiz_uitkomst', 3, '11 seconds'), pg_temp.ziet(1, 'quiz_vraag', 5, '4 seconds');
select set_config('quizbeheer.volgordes', pg_temp.volgordes(), true);
select from pg_temp.verzet(1, 'uitslag_op', '20 hours');
select is(pg_temp.volgordes(), current_setting('quizbeheer.volgordes'), 'komt alleen de uitslag later, dan blijven de antwoorden staan waar ze stonden');
select is((select jsonb_agg(v -> 'nr' order by v -> 'nr') from jsonb_array_elements(public.quiz_beheer_week(pg_temp.w(1)) -> 'vragen') v where (v ->> 'gezien')::boolean), '[1, 2, 3, 5]',
  'de beheerder kan zien welke vragen er al in beeld waren, dus ook hoeveel er afvallen als hij verzet');
select from pg_temp.doe('quiz_schrap(pg_temp.w(1), 2)');
select from pg_temp.morgen();
select is(pg_temp.geschrapt(), '[1, 2, 3, 5]', 'viel hij uit bij vraag 5, dan telt morgen niet meer mee wat iemand al zag, ook zonder antwoord te geven. Vraag 4 zag niemand');
select isnt(pg_temp.volgordes(), current_setting('quizbeheer.volgordes'), 'en de antwoorden staan in een andere volgorde: weten waar het goede stond helpt niet');
select is(pg_temp.stand(pg_temp.doe($$quiz_zet(pg_temp.w(1), null, null, pg_temp.lijst(15))$$)) || ' ' || pg_temp.geschrapt(), 'niemand []', 'zet de beheerder nieuwe vragen klaar, dan tellen die allemaal');
select pg_temp.nieuw('start', '5 minutes');
select from pg_temp.morgen();
select is(pg_temp.geschrapt(), '[]', 'zag niemand een vraag, omdat alles eruit lag, dan blijft alles tellen');

-- alle vragen gezien, en verzet: zonder nieuwe valt er niets te winnen
reset role;
create function pg_temp.alles_gezien(tot int) returns text language plpgsql security definer as $$   -- de spelers zagen vraag 1 tot en met zoveel, en dan verzet de beheerder hem naar over 20 uur
begin
  perform pg_temp.nieuw('start', '30 minutes');
  update intern.quiz_vragen set gezien_op = now() where quiz_id = pg_temp.w(1) and nr <= tot;
  return coalesce(pg_temp.verzet(1, 'uitslag_op', '21 hours', 'sluit_op', '22 hours', 'start_op', '20 hours') #>> '{week,afgezegd}', 'gaat door');
end $$;
create function pg_temp.haalt(verzet boolean) returns text language plpgsql security definer as $$   -- een speler haalt vraag 7 als eerste op. verzet: net nadat hij keek hoe laat het begint
declare q intern.quizzen; fout text := '';
begin
  select * into q from intern.quizzen where id = pg_temp.w(1);
  if verzet then update intern.quizzen set start_op = start_op + interval '1 day', uitslag_op = uitslag_op + interval '1 day', sluit_op = sluit_op + interval '1 day' where id = q.id; end if;
  begin perform intern.quiz_gezien(q, 7); exception when raise_exception then fout := sqlerrm || ', '; end;
  return fout || case when (select gezien_op from intern.quiz_vragen where quiz_id = q.id and nr = 7) is null then 'nog van niemand' else 'gezien' end;
end $$;
create function pg_temp.hoe_nu() returns text language sql as $$ select coalesce(public.quiz_beheer_week(pg_temp.w(1)) #>> '{week,afgezegd}', 'gaat door') $$;
set local role authenticated;
select is(pg_temp.alles_gezien(15), 'gaat door', 'zagen de spelers alle vragen al, dan is er na het verzetten eerst nog tijd voor nieuwe');
select pg_temp.week(1, 'uur ervoor');
select is(array[pg_temp.hoe_nu(), pg_temp.toch_door()], array['geen-vragen', 'geen-vragen'], 'staan er een uur voor de start geen nieuwe, dan gaat hij niet door');
select is(array[pg_temp.doe('quiz_zet(pg_temp.w(1), null, null, pg_temp.lijst(15))') #>> '{week,afgezegd}', pg_temp.toch_door()], array['geen-vragen', 'gaat door'], 'met nieuwe vragen kan hij alsnog doorgaan');
select is(pg_temp.alles_gezien(14), 'gaat door', 'zag niemand vraag 15');
select pg_temp.week(1, 'uur ervoor');
select is(pg_temp.hoe_nu(), 'gaat door', 'dan gaat hij wel door: er telt nog een vraag mee');
select pg_temp.week(1, 'start', '10 minutes');
select from pg_temp.doe('quiz_schrap(pg_temp.w(1), 15)');
select is(array[pg_temp.hoe_nu(), pg_temp.geschrapt()::text], array['gaat door', '[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]'], 'en schrapt de beheerder na het spelen alles, dan is hij niet alsnog afgezegd');

select pg_temp.nieuw('start', '5 minutes');
select is(array[pg_temp.zeg_af(), pg_temp.toch_door()], array['zelf', 'te-laat'], 'afgezegd om 20:05: zo gaat hij niet meer door');
select from pg_temp.verzet(1, 'uitslag_op', '21 hours', 'sluit_op', '22 hours', 'start_op', '20 hours');
select is(pg_temp.toch_door(), 'gaat door', 'eerst verzetten, dan wel');

-- op hetzelfde moment: een speler haalt een vraag op die nog niemand zag
select pg_temp.nieuw('start', '5 minutes');
select is(pg_temp.haalt(true), 'te-vroeg, nog van niemand', 'verzet de beheerder de quiz net als iemand een vraag als eerste ophaalt, dan krijgt die hem niet: hij telt straks nog mee');
select is(pg_temp.haalt(false), 'gezien', 'daarna gaat ophalen gewoon');

-- nooit over een andere week heen: week 2 gaat over 200 uur open, en is over 306:59 weer dicht
select pg_temp.nieuw('open', '-1 hour');
select pg_temp.week(2, 'open', '-200 hours');
select is(array[pg_temp.mag_verzet(1, 'sluit_op', '200 hours'), pg_temp.mag_verzet(1, 'sluit_op', '200 hours 0.000001 seconds')], array['ja', 'botst'],
  'sluiten mag tot precies het moment dat de volgende week opengaat');
select is(array[pg_temp.mag_verzet(2, 'open_op', '107 hours 59 minutes'), pg_temp.mag_verzet(2, 'open_op', '107 hours 58 minutes 59.999999 seconds')], array['ja', 'botst'],
  'en opengaan vanaf het moment dat de vorige week dicht is');
select is(array[pg_temp.mag_verzet(1, 'open_op', '201 hours', 'dicht_op', '202 hours', 'films_op', '203 hours', 'start_op', '204 hours', 'uitslag_op', '205 hours', 'sluit_op', '206 hours'),
  pg_temp.mag_verzet(1, 'sluit_op', '400 hours')], array['botst', 'botst'], 'binnen een andere week, of eromheen, kan ook niet');
select pg_temp.week(3, 'open', '-500 hours');
select is(array[
    pg_temp.mag_verzet(1, 'open_op', '310 hours', 'dicht_op', '320 hours', 'films_op', '330 hours', 'start_op', '380 hours', 'uitslag_op', '390 hours', 'sluit_op', '400 hours'),
    pg_temp.mag_verzet(3, 'open_op', '110 hours', 'dicht_op', '120 hours', 'films_op', '130 hours', 'start_op', '180 hours', 'uitslag_op', '190 hours', 'sluit_op', '199 hours')],
  array['botst', 'botst'], 'er helemaal overheen springen ook niet, naar achteren of naar voren: dan kan niemand een van de twee nog vinden');
select is(array[pg_temp.zeg_af(2), pg_temp.kan(format('quiz_verzet(%L, %L)', pg_temp.w(1), pg_temp.tijden('start_op', '280 hours', 'uitslag_op', '290 hours', 'sluit_op', '300 hours')), true)],
  array['overslaan', 'ja'], 'slaat de beheerder week 2 over, dan mag week 1 daarheen');
select is(pg_temp.toch_door(2), 'botst', 'week 2 kan dan niet alsnog doorgaan');

-- ---------- nakijken: de voorlopige stand ----------
-- anna had alles goed, bob en cor misten er een (cor was langzamer), dia had er 10, eef 5 en bij 3 vragen ging ze uit de app, fay kwam niet opdagen
select pg_temp.nieuw('start', '10 minutes', 8);
select pg_temp.speel(1, 15, 1000), pg_temp.speel(2, 14, 1000), pg_temp.speel(3, 14, 2000), pg_temp.speel(4, 10, 1000), pg_temp.speel(5, 5, 1000, 3);
select is((select string_agg(concat_ws(' ', v ->> 'nr', v ->> 'gespeeld', v ->> 'goed_door'), ', ' order by n) from jsonb_array_elements(public.quiz_beheer_week(pg_temp.w(1)) -> 'vragen') with ordinality x(v, n)
  where n in (1, 5, 6, 12, 13, 15)), '1 5 5, 5 5 5, 6 5 4, 12 5 3, 13 4 3, 15 4 1', 'per vraag: hoeveel mensen antwoord gaven, en hoeveel het goed hadden');
-- gus en hes hadden alles meteen goed, maar gus is geschorst en hes speelde met twee accounts
select pg_temp.speel(7, 15, 0), pg_temp.speel(8, 15, 0);
reset role;
insert into intern.geschorst (user_id) values (pg_temp.nr(7));
set local role authenticated;
select is(pg_temp.sluit('hes', 'Je speelde met twee accounts.') -> 'spelers', '[
  {"gebruikersnaam": "anna_quizbeheer", "weergavenaam": "Anna", "punten": 2175, "goed": 15, "ms": 15000, "plek": 1, "gespeeld": 15, "weg": 0, "uitgesloten": null, "geschorst": false},
  {"gebruikersnaam": "bob_quizbeheer", "weergavenaam": "Bob", "punten": 2030, "goed": 14, "ms": 14000, "plek": 2, "gespeeld": 15, "weg": 0, "uitgesloten": null, "geschorst": false},
  {"gebruikersnaam": "cor_quizbeheer", "weergavenaam": "Cor", "punten": 1960, "goed": 14, "ms": 28000, "plek": 3, "gespeeld": 15, "weg": 0, "uitgesloten": null, "geschorst": false},
  {"gebruikersnaam": "dia_quizbeheer", "weergavenaam": "Dia", "punten": 1450, "goed": 10, "ms": 10000, "plek": 4, "gespeeld": 15, "weg": 0, "uitgesloten": null, "geschorst": false},
  {"gebruikersnaam": "eef_quizbeheer", "weergavenaam": "Eef", "punten": 725, "goed": 5, "ms": 5000, "plek": 5, "gespeeld": 15, "weg": 3, "uitgesloten": null, "geschorst": false},
  {"gebruikersnaam": "fay_quizbeheer", "weergavenaam": "Fay", "punten": 0, "goed": 0, "ms": 0, "plek": null, "gespeeld": 0, "weg": 0, "uitgesloten": null, "geschorst": false},
  {"gebruikersnaam": "gus_quizbeheer", "weergavenaam": "Gus", "punten": 2250, "goed": 15, "ms": 0, "plek": null, "gespeeld": 15, "weg": 0, "uitgesloten": null, "geschorst": true},
  {"gebruikersnaam": "hes_quizbeheer", "weergavenaam": "Hes", "punten": 2250, "goed": 15, "ms": 0, "plek": null, "gespeeld": 15, "weg": 0, "uitgesloten": "Je speelde met twee accounts.", "geschorst": false}]',
  'voor de uitslag ziet de beheerder de voorlopige stand; wie niet speelde, geschorst is of uitgesloten, heeft geen plek en staat achteraan');
select pg_temp.onthoud(public.quiz_beheer_week(pg_temp.w(1)));
select pg_temp.week(1, 'uitslag');
select is(public.quiz_beheer_week(pg_temp.w(1)) -> 'spelers', pg_temp.was() -> 'spelers', 'doet de beheerder niets, dan wordt dat precies de uitslag');
select is(public.quiz_beheer_week(pg_temp.w(1)) -> 'vragen', pg_temp.was() -> 'vragen', 'en de aantallen per vraag blijven staan');
select is(jsonb_build_array(pg_temp.winnaar(), public.quiz_beheer_week(pg_temp.w(1)) #> '{week,spelers}'), '["Anna", 5]', 'anna wint, en er speelden er vijf mee die tellen');
reset role;
delete from intern.geschorst where user_id = pg_temp.nr(7);
set local role authenticated;

-- ---------- nakijken: een foute vraag ----------
create function pg_temp.schrap(nr int, aan boolean default true) returns jsonb language sql as $$ select pg_temp.doe(format('quiz_schrap(%L, %L, %L)', pg_temp.w(1), nr, aan)) $$;
select pg_temp.nieuw('start', '10 minutes');
select pg_temp.speel(1, 3, 1000), pg_temp.speel(2, 2, 0);
select is(pg_temp.stand(), '1 Anna 435, 2 Bob 300', 'anna had vraag 1 tot en met 3 goed, bob was sneller maar had alleen 1 en 2');
select pg_temp.onthoud(public.quiz_beheer_week(pg_temp.w(1)));
select is(pg_temp.stand(pg_temp.schrap(3)), '1 Bob 300, 2 Anna 290', 'vraag 3 blijkt fout en telt niet meer: alle punten worden opnieuw uitgerekend, en bob staat bovenaan');
select is((select jsonb_agg(v -> 'nr') from jsonb_array_elements(public.quiz_beheer_week(pg_temp.w(1)) -> 'vragen') v where (v ->> 'geschrapt')::boolean), '[3]', 'bij die vraag staat dat hij geschrapt is');
select is(pg_temp.stand(pg_temp.schrap(3)), '1 Bob 300, 2 Anna 290', 'nog een keer schrappen verandert niets');
select is(pg_temp.schrap(3, false), pg_temp.was(), 'toch weer mee: alles is zoals het was');
select is(pg_temp.anders(array(select format('quiz_schrap(pg_temp.w(1), %s)', v) from unnest(array['0', '16', '-1', 'null']) v), 'niet-gevonden'), null, 'een vraag die er niet is, valt niet te schrappen');
select from pg_temp.schrap(3);
select pg_temp.week(1, 'uitslag', '-1 microsecond');
select is(array[pg_temp.kan('quiz_schrap(pg_temp.w(1), 1)'), pg_temp.kan('quiz_schrap(pg_temp.w(1), 3, false)')], array['ja', 'ja'], 'dat kan tot de uitslag');
select pg_temp.week(1, 'uitslag');
select is(array[pg_temp.stand(), pg_temp.winnaar()], array['1 Bob 300, 2 Anna 290', 'Bob'], 'in de uitslag telt vraag 3 niet mee, dus bob wint');
select is(array[pg_temp.kan('quiz_schrap(pg_temp.w(1), 1)'), pg_temp.kan('quiz_schrap(pg_temp.w(1), 3, false)')], array['te-laat', 'te-laat'], 'daarna ligt het vast');
select pg_temp.nieuw('start', '-1 microsecond');
select is(pg_temp.kan('quiz_schrap(pg_temp.w(1), 1)'), 'te-vroeg', 'voor de start valt er niets te schrappen');
select pg_temp.week(1, 'start');
select is(pg_temp.kan('quiz_schrap(pg_temp.w(1), 1)'), 'ja', 'vanaf de start wel, dus ook tijdens het spelen');

-- ---------- nakijken: iemand uitsluiten, voor de uitslag ----------
select pg_temp.nieuw('start', '10 minutes');
select pg_temp.speel(1, 15, 1000), pg_temp.speel(2, 14, 1000), pg_temp.speel(3, 10, 1000), pg_temp.speel(4, 5, 1000);
select pg_temp.onthoud(public.quiz_beheer_week(pg_temp.w(1)));
select is(pg_temp.stand(pg_temp.sluit('anna', 'Een vriend keek mee.')), '1 Bob 2030, 2 Cor 1450, 3 Dia 725', 'anna gaat eruit, en iedereen schuift een plek op');
select is(jsonb_build_array(public.quiz_beheer_week(pg_temp.w(1)) #> '{week,bezet}', pg_temp.groep()), '[5, "23456"]', 'ze telt niet meer mee, en is ook uit de groep');
select pg_temp.als(1);
select is(jsonb_build_array(public.quiz_stand() #> '{quiz,uitgesloten}', public.quiz_stand() #> '{quiz,meedoen}'), '["Een vriend keek mee.", false]', 'anna leest zelf waarom');
select pg_temp.als(10);
select is(pg_temp.sluit('anna', null), pg_temp.was(), 'weer terug: alles is zoals het was');
select is(pg_temp.groep(), '123456', 'en ze zit weer in de groep');
select is(pg_temp.anders(array(select format('quiz_sluit_uit(pg_temp.w(1), %L, ''Vals'')', n) from unnest(array['ivo_quizbeheer', 'lot_quizbeheer', 'niemand_quizbeheer', '', null]) n), 'niet-gevonden'), null,
  'wie niet meedoet, valt niet uit te sluiten');
select is(array[pg_temp.kan($$quiz_sluit_uit(pg_temp.w(1), 'anna_quizbeheer', repeat('é', 200))$$), pg_temp.kan($$quiz_sluit_uit(pg_temp.w(1), 'anna_quizbeheer', repeat('é', 201))$$)], array['ja', 'te-lang'],
  'de reden is hooguit 200 tekens');
select is((select string_agg(to_jsonb(r)::text, ', ') from unnest(array['', '   ', E'\n', E' \t ']) r where pg_temp.kan(format('quiz_sluit_uit(pg_temp.w(1), ''anna_quizbeheer'', %L)', r)) = 'ja'), null,
  'zonder reden gaat het niet door, en dat hoort de beheerder: anders denkt hij dat anna eruit is');
select from pg_temp.sluit('anna', 'Een vriend keek mee.');
select pg_temp.kan($$quiz_sluit_uit(pg_temp.w(1), 'anna_quizbeheer', '  ')$$, true);
select is(pg_temp.van(public.quiz_beheer_week(pg_temp.w(1)), 'anna') ->> 'uitgesloten', 'Een vriend keek mee.', 'en is ze al uitgesloten, dan komt ze er met een lege reden niet ongemerkt weer in');

-- ---------- iemand uitsluiten, na de uitslag ----------
select pg_temp.nieuw('start', '10 minutes');
select pg_temp.speel(1, 15, 1000), pg_temp.speel(2, 14, 1000), pg_temp.speel(3, 10, 1000), pg_temp.speel(4, 5, 1000);
select from pg_temp.sluit('dia', 'Speelde met twee accounts.');
select pg_temp.week(1, 'uitslag');
select pg_temp.onthoud(public.quiz_beheer_week(pg_temp.w(1)));
select is(jsonb_build_array(pg_temp.stand(), pg_temp.winnaar(), pg_temp.was() #> '{week,spelers}'), '["1 Anna 2175, 2 Bob 2030, 3 Cor 1450", "Anna", 3]',
  'dia ging er voor de uitslag uit: anna wint, en er zijn drie spelers');
reset role;
insert into intern.geschorst (user_id) values (pg_temp.nr(3));
set local role authenticated;
select is(array[pg_temp.stand(), pg_temp.van(public.quiz_beheer_week(pg_temp.w(1)), 'cor') ->> 'geschorst'], array[pg_temp.stand(pg_temp.was()), 'true'],
  'wordt cor daarna geschorst, dan verandert de uitslag niet; de beheerder ziet het wel staan');
reset role;
delete from intern.geschorst where user_id = pg_temp.nr(3);
set local role authenticated;
select is(array[pg_temp.stand(pg_temp.sluit('bob', 'Vals.')), pg_temp.winnaar()], array['1 Anna 2175, 2 Cor 1450', 'Anna'], 'na de uitslag gaat bob eruit: cor schuift op, en anna blijft de winnaar');
select is(pg_temp.stand(pg_temp.sluit('bob', null)), pg_temp.stand(pg_temp.was()), 'bob weer terug: hij krijgt zijn oude plek, en cor schuift weer af');
select is(pg_temp.kan('quiz_doorgeven(pg_temp.w(1))'), 'te-vroeg', 'de kaartjes zijn van anna, en die heeft nog zeven dagen');
select is(array[pg_temp.stand(pg_temp.sluit('anna', 'Vals.')), pg_temp.winnaar(), pg_temp.kan('quiz_doorgeven(pg_temp.w(1))')], array['1 Bob 2030, 2 Cor 1450', 'niemand', 'ja'],
  'de winnaar gaat eruit: bob schuift op naar 1, en de kaartjes kunnen meteen door');
select is(public.quiz_beheer_week(pg_temp.w(1)) #>> '{prijzen,0,stand}', 'voorbij', 'haar kaartje is dan voorbij, al is de tijd nog niet om');
select is(pg_temp.sluit('anna', null) #- '{prijzen,0,berichten}', pg_temp.was() #- '{prijzen,0,berichten}', 'anna toch weer terug, voordat ze door zijn: op de berichten na is alles zoals het was');
select is(array[pg_temp.winnaar(), pg_temp.kan('quiz_doorgeven(pg_temp.w(1))'), pg_temp.groep()], array['Anna', 'te-vroeg', '12356'], 'ze is weer de winnaar, ze houdt de kaartjes, en ze zit weer in de groep');
select from pg_temp.sluit('anna', 'Vals.');
select from pg_temp.doe('quiz_doorgeven(pg_temp.w(1))');
select is(jsonb_build_array(pg_temp.stand(pg_temp.sluit('anna', null)), pg_temp.winnaar(), public.quiz_beheer_week(pg_temp.w(1)) #>> '{week,prijs,stand}'),
  '["1 Anna 2175, 2 Bob 2030, 3 Cor 1450", "Bob", "invullen"]', 'zijn de kaartjes al door naar bob, dan blijven ze van bob, ook als anna daarna weer terug mag');
select is(pg_temp.kan($$quiz_sluit_uit(pg_temp.w(1), 'dia_quizbeheer')$$), 'te-laat', 'dia stond niet in de uitslag, en komt er achteraf ook niet meer in');
select is(array[pg_temp.kan($$quiz_sluit_uit(pg_temp.w(1), 'fay_quizbeheer', 'Vervelend in de chat.')$$, true), pg_temp.groep(),
    pg_temp.kan($$quiz_sluit_uit(pg_temp.w(1), 'fay_quizbeheer')$$, true), pg_temp.groep()],
  array['ja', '1235', 'ja', '12356'], 'fay speelde niet, maar zit wel in de groep: ze kan er na de uitslag uit, en ook weer in');

-- ---------- uitsluiten en de plekken ----------
select pg_temp.nieuw('dicht', '30 seconds', 5);
select is(pg_temp.sluit('anna', 'Speelde vorige week vals.') #>> '{week,afgezegd}', null, 'vijf mensen bij het sluiten, en een halve minuut later sluit de beheerder er een uit: de quiz gaat gewoon door');
reset role;
insert into auth.users (id, email) select pg_temp.nr(n), 'quizbeheer' || n || '@test.invalid' from generate_series(1000, 1248) n;
set local role authenticated;
select pg_temp.nieuw('dicht', '-1 hour', 1);
select pg_temp.vul(1, 1000, 1248);
select is(pg_temp.sluit('anna', 'Vergissing.') #> '{week,bezet}', '249', 'de groep is vol, en anna gaat eruit: er is weer een plek');
select pg_temp.als(2);
select is(pg_temp.kan('quiz_meedoen(pg_temp.w(1), true)', true), 'ja', 'die plek is voor bob');
select pg_temp.als(10);
select is(pg_temp.sluit('anna', null) #> '{week,bezet}', '251', 'was het een vergissing, dan krijgt anna haar plek terug, ook al is die intussen vergeven');
select pg_temp.als(3);
select is(pg_temp.kan('quiz_meedoen(pg_temp.w(1), true)'), 'vol', 'verder komt er niemand meer bij');
select pg_temp.als(10);

-- ---------- de prijs, en het gesprek met de winnaar ----------
create function pg_temp.berichten() returns jsonb language sql as $$   -- wat de beheerder leest, zonder id, moment en de vaste tekst van Fillem
  select jsonb_agg(case when b ->> 'kaart' is null then b - array['id', 'created_at'] else b - array['id', 'created_at', 'tekst'] end order by n)
  from jsonb_array_elements(public.quiz_beheer_week(pg_temp.w(1)) #> '{prijzen,0,berichten}') with ordinality x(b, n) $$;
create function pg_temp.schrijf(wat text, film bigint default null) returns uuid language plpgsql as $$   -- anna schrijft Fillem. → het nummer van haar bericht
declare
  nr uuid := gen_random_uuid();
begin
  perform pg_temp.als(1);
  perform public.stuur(nr, (public.quiz_stand() #>> '{prijs,gesprek}')::uuid, wat, film);
  perform pg_temp.als(10);
  return nr;
end $$;
create function pg_temp.prijs() returns jsonb language sql as $$ select public.quiz_beheer_week(pg_temp.w(1)) #> '{week,prijs}' $$;
select pg_temp.nieuw('uitslag');
select is(public.quiz_beheer_week(pg_temp.w(1)) -> 'prijzen', '[]', 'niemand speelde: er is geen winnaar, en dus geen prijs');
select pg_temp.nieuw('uitslag');
select pg_temp.speel(1, 15, 1000), pg_temp.speel(2, 14, 1000);
select is(pg_temp.prijs(), '{"stand": "invullen", "wacht": false}', 'anna wint. Bij de week staat dat ze het kaartje nog moet invullen, en dat er niemand op antwoord wacht');
select pg_temp.onthoud(public.quiz_beheer_week(pg_temp.w(1)) #> '{prijzen,0}');
select is((select array_agg(k order by k collate "C") from jsonb_object_keys(pg_temp.was()) k), array['beelden', 'berichten', 'bioscoop', 'dag', 'dagdeel', 'eerste_dag', 'film2_id', 'film_id',
  'gebruikersnaam', 'genre', 'gesprek', 'gestuurd_op', 'id', 'ingevuld_op', 'laatste_dag', 'maandag', 'plek', 'stand', 'tot', 'vervallen', 'weergavenaam'], 'bij de prijs staat alles wat er is afgesproken');
select is((select array_agg(k order by k collate "C") from jsonb_object_keys(pg_temp.was() #> '{berichten,0}') k), array['created_at', 'film_id', 'id', 'kaart', 'tekst', 'van_fillem'], 'en bij elk bericht ook');
select pg_temp.als(1);
select is(pg_temp.was() - array['gebruikersnaam', 'weergavenaam', 'vervallen', 'gesprek', 'berichten'], public.quiz_prijs((pg_temp.was() ->> 'gesprek')::uuid), 'dat is precies wat anna zelf ziet');
select pg_temp.als(10);
select is(array[pg_temp.was() ->> 'gebruikersnaam', pg_temp.was() ->> 'weergavenaam'], array['anna_quizbeheer', 'Anna'], 'met erbij wie het is');
select is(pg_temp.berichten(), '[{"van_fillem": true, "kaart": "gewonnen", "film_id": null}]', 'en het gesprek, dat begint met een bericht van Fillem');
select pg_temp.schrijf('Kan het ook in Groningen?'), pg_temp.schrijf(null, 27205);
select is(pg_temp.berichten(), '[{"van_fillem": true, "kaart": "gewonnen", "film_id": null}, {"van_fillem": false, "tekst": "Kan het ook in Groningen?", "kaart": null, "film_id": null},
  {"van_fillem": false, "tekst": null, "kaart": null, "film_id": 27205}]', 'anna schrijft iets en stuurt een film: de beheerder leest het');
select is(jsonb_build_array(pg_temp.prijs() -> 'wacht', public.quiz_beheer() #> '{weken,0,prijs,wacht}'), '[true, true]', 'en ziet bij de week, ook in de lijst, dat anna op antwoord wacht');
select pg_temp.doe(format('quiz_stuur(%L, %L)', pg_temp.was() ->> 'id', 'Ja hoor, dat kan.')) is null as gestuurd;
select is(jsonb_build_array(pg_temp.prijs() -> 'wacht', pg_temp.berichten() -> 3), '[false, {"van_fillem": true, "tekst": "Ja hoor, dat kan.", "kaart": null, "film_id": null}]',
  'na het antwoord wacht ze niet meer');
select set_config('quizbeheer.bericht', pg_temp.schrijf('Laat maar.')::text, true);
select is(pg_temp.prijs() -> 'wacht', 'true', 'schrijft ze weer iets, dan wel');
select pg_temp.als(1);
select is(public.verwijder_bericht(current_setting('quizbeheer.bericht')::uuid), true, 'anna haalt dat bericht weer weg');
select pg_temp.als(10);
select is(jsonb_build_array(pg_temp.prijs() -> 'wacht', jsonb_array_length(pg_temp.berichten())), '[false, 4]', 'dan leest de beheerder het niet meer, en is er niets om op te antwoorden');
select is(pg_temp.sluit('anna', 'Vals.') #>> '{prijzen,0,gebruikersnaam}', 'anna_quizbeheer', 'anna gaat er alsnog uit; de prijs staat dan nog op haar naam');
select is(array[pg_temp.doe('quiz_doorgeven(pg_temp.w(1))') #>> '{week,prijs,stand}', (select string_agg(concat_ws(' ', p ->> 'weergavenaam', p ->> 'stand'), ', ' order by p ->> 'weergavenaam')
  from jsonb_array_elements(public.quiz_beheer_week(pg_temp.w(1)) -> 'prijzen') p)], array['invullen', 'Anna voorbij, Bob invullen'],
  'na het doorgeven gaat het bij de week over het kaartje van bob; dat van anna staat er ook nog');
select is((select jsonb_object_agg(p ->> 'weergavenaam', p -> 'vervallen') from jsonb_array_elements(public.quiz_beheer_week(pg_temp.w(1)) -> 'prijzen') p), '{"Anna": true, "Bob": false}',
  'en bij dat van anna staat dat het vervallen is: ook als bob zijn account verwijdert, kan anna ze niet meer krijgen');

-- anna gaat eruit en komt weer terug. Fillem zegt het haar allebei, en nog eens uitsluiten geeft geen tweede bericht.
create function pg_temp.fillem() returns jsonb language sql as $$   -- wat Fillem haar na de felicitatie schreef
  select coalesce(jsonb_agg(b -> 'tekst' order by n) filter (where n > 1), '[]') from jsonb_array_elements(public.quiz_beheer_week(pg_temp.w(1)) #> '{prijzen,0,berichten}') with ordinality x(b, n) $$;
select pg_temp.nieuw('uitslag');
select pg_temp.speel(1, 15, 1000), pg_temp.speel(2, 14, 1000);
select from pg_temp.sluit('anna', E'Speelde met\n twee accounts.');
select from pg_temp.sluit('anna', 'Speelde met twee accounts.');
select is(pg_temp.fillem(), '["Je staat niet meer in de uitslag van de filmquiz. Daarom krijg je de kaartjes niet. De reden: Speelde met twee accounts."]', 'gaat de winnaar eruit, dan leest anna in het gesprek waarom');
reset role;
update intern.quiz_prijzen set tot = now() + interval '1 hour' where quiz_id = pg_temp.w(1);
set local role authenticated;
select from pg_temp.sluit('anna', null);
select is(pg_temp.fillem() -> 1, '"Je staat weer in de uitslag van de filmquiz. De twee bioscoopkaartjes zijn dus toch voor jou."', 'mag ze terug, dan ook dat');
select is((public.quiz_beheer_week(pg_temp.w(1)) #>> '{prijzen,0,tot}')::timestamptz, ((now() at time zone 'Europe/Amsterdam')::date + 3 + time '23:59') at time zone 'Europe/Amsterdam', 'en ze heeft minstens drie dagen om het kaartje in te vullen');
select from pg_temp.sluit('bob', 'Vals.');
select is(jsonb_array_length(pg_temp.fillem()), 2, 'gaat bob eruit, dan merkt anna daar niets van');

-- een week zonder kaartjes: wel een uitslag, geen winnaar en geen prijs, dus wie bovenaan staat hoeft niets over te slaan
select pg_temp.nieuw('uitslag');
select pg_temp.speel(1, 15, 1000), pg_temp.speel(2, 14, 1000);
reset role;
update intern.quizzen set kaartjes = false where id = pg_temp.w(1);
set local role authenticated;
select is(jsonb_build_array(pg_temp.stand(), pg_temp.winnaar(), pg_temp.prijs(), public.quiz_beheer_week(pg_temp.w(1)) -> 'prijzen'), '["1 Anna 2175, 2 Bob 2030", "niemand", null, []]', 'zonder kaartjes is er wel een uitslag, maar geen winnaar en geen prijs');
select is(pg_temp.kan('quiz_doorgeven(pg_temp.w(1))'), 'niemand', 'er valt dan ook niets door te geven');
select pg_temp.als(1);
select is(jsonb_build_array(public.quiz_stand() #> '{quiz,kaartjes}', public.quiz_stand() #> '{quiz,uitslag,plek}', public.quiz_stand() -> 'prijs', public.quiz_stand() #> '{mij,weer_vanaf}'), '[false, 1, null, null]',
  'anna staat bovenaan, ziet dat er geen kaartjes waren, en kan volgende week gewoon weer meedoen');
select pg_temp.als(10);

-- ---------- de taak van elke 5 minuten ----------
reset role;
create function pg_temp.taak() returns void language plpgsql security definer as $$ begin execute (select command from cron.job where jobname = 'fillem-quiz'); end $$;
create function pg_temp.hoe(k int default 1) returns text language sql security definer as $$   -- wat er vastligt over een week, zonder dat het kijken zelf iets in gang zet
  select coalesce(q.afgezegd_om, case when q.uitslag_gemaakt_op is not null then 'uitslag' when q.besloten_op is not null then 'gaat door' else 'nog niets' end) from intern.quizzen q where q.id = pg_temp.w(k) $$;
create function pg_temp.weken() returns jsonb language sql security definer as $$ select jsonb_agg(q.maandag order by q.maandag) from intern.quizzen q $$;
create function pg_temp.verzoeken() returns text language plpgsql security definer as $$   -- wie belde hij sinds de vorige keer dat je dit vroeg?
declare
  vanaf bigint := coalesce(nullif(current_setting('quizbeheer.verzoek', true), ''), '0')::bigint;
  uit text;
begin
  select string_agg(concat_ws(' ', r.method, r.url, convert_from(r.body, 'UTF8')::jsonb), ', ' order by r.id), coalesce(max(r.id), vanaf) into uit, vanaf
  from net.http_request_queue r where r.id > vanaf and r.url like 'https://quizbeheer.test.invalid/%';
  perform set_config('quizbeheer.verzoek', vanaf::text, true);
  return coalesce(uit, 'niemand');
end $$;
select is((select array_agg(schedule || ' ' || btrim(command, ' ;')) from cron.job where jobname = 'fillem-quiz'), array['*/5 * * * * select intern.quiz_werk()'], 'er is één taak, elke 5 minuten');
select is((select string_agg(r || ' ' || f, ', ') from unnest(array['anon', 'authenticated', 'service_role']) r,
    unnest(array['intern.quiz_werk()', 'intern.quiz_ruim_op()', 'intern.quiz_alles_bij()', 'intern.quiz_bij(uuid)']) f
  where has_function_privilege(r, f, 'execute')), null, 'niemand kan hem zelf starten, ook de beheerder niet');

select pg_temp.zet('quiz', 'uit');
select pg_temp.zet('project_url', 'https://quizbeheer.test.invalid');
select pg_temp.nieuw('dicht', '-1 microsecond', 5);
select pg_temp.speel(1, 15, 1000);
select pg_temp.taak();
select is(array[pg_temp.hoe(), pg_temp.verzoeken()], array['nog niets', 'niemand'], 'is er niets aan de beurt, dan doet hij niets, en belt hij de mailfunctie niet');
select pg_temp.week(1, 'dicht');
select pg_temp.taak();
select is(pg_temp.hoe(), 'gaat door', 'het aanmelden is dicht, met precies vijf mensen: hij gaat door, ook als er niemand kijkt');
select pg_temp.week(1, 'uitslag', '-1 microsecond');
select pg_temp.taak();
select is(pg_temp.hoe(), 'gaat door', 'vlak voor de uitslag is die er nog niet');
select pg_temp.week(1, 'uitslag');
select pg_temp.taak();
select is(array[pg_temp.hoe(), pg_temp.winnaar()], array['uitslag', 'Anna'], 'dan maakt hij hem. De quiz staat uit, maar een week die al liep, loopt gewoon af');
select is(pg_temp.verzoeken(), 'POST https://quizbeheer.test.invalid/functions/v1/meldingen-mail {"quiz": true}', 'er is nu een mail voor anna: hij belt de mailfunctie één keer');
select is(pg_temp.weken(), jsonb_build_array(pg_temp.ma(1)), 'en er kwamen geen weken bij');

-- vijf weken tegelijk, en een ervan is stuk: anna heeft er al een prijs terwijl de uitslag er nog niet is, dus het maken van de uitslag mislukt daar steeds
select pg_temp.leeg();
select pg_temp.zet('quiz', 'aan');
select pg_temp.week(k, 'uitslag'), pg_temp.vul(k, 1, 5), pg_temp.vragen(k, 15), pg_temp.speel(1, 15, 1000, 0, k) from generate_series(-1, 0) k;
insert into intern.quiz_prijzen (quiz_id, winnaar, plek, tot) values (pg_temp.w(-1), pg_temp.nr(1), 1, now() + interval '7 days');
select pg_temp.week(1, 'dicht'), pg_temp.vul(1, 1, 4);
select pg_temp.week(2, 'films'), pg_temp.vul(2, 1, 5);   -- zonder films
select pg_temp.week(-6, 'sluit', '31 days'), pg_temp.vul(-6, 1, 5);
select pg_temp.taak();
select is(array[pg_temp.hoe(-1), pg_temp.hoe(0), pg_temp.hoe(1)], array['nog niets', 'uitslag', 'te-weinig'], 'gaat het bij de eerste week mis, dan zijn de andere gewoon aan de beurt');
select is(pg_temp.weken(), (select jsonb_agg(m order by m) from (select to_jsonb(pg_temp.ma(k)) as m from unnest(array[-6, -1, 0, 1, 2]) k union select jsonb_array_elements(pg_temp.komend())) x),
  'de komende weken staan klaar');
select is((select count(*)::int from intern.quiz_deelnemers where quiz_id = pg_temp.w(-6)), 0, 'wat weg mocht, is weg');
select is(pg_temp.verzoeken(), 'POST https://quizbeheer.test.invalid/functions/v1/meldingen-mail {"quiz": true}', 'de mails gaan de deur uit');
select is((select string_agg(m.soort, ',') from intern.quiz_mails m where m.quiz_id = pg_temp.w(2)), 'films', 'en de beheerder krijgt een herinnering voor de week waar nog geen films bij staan');
set local role authenticated;
select is((select jsonb_agg(w -> 'uitslag' order by w -> 'maandag') from jsonb_array_elements(public.quiz_beheer() -> 'weken') w where w ->> 'id' in (pg_temp.w(-1)::text, pg_temp.w(0)::text)), '[false, true]',
  'de lijst van de beheerder gaat ook gewoon open');
reset role;
delete from intern.quiz_prijzen where quiz_id = pg_temp.w(-1);
select pg_temp.taak();
select is(pg_temp.hoe(-1), 'uitslag', 'is het verholpen, dan komt die uitslag er de volgende keer vanzelf');

-- ---------- bewaartermijnen ----------
-- Er gaat tijd voorbij: alles wat er gebeurde, is zo veel langer geleden.
create function pg_temp.later(hoelang interval) returns void language sql security definer as $$
  update intern.quizzen set open_op = open_op - hoelang, dicht_op = dicht_op - hoelang, films_op = films_op - hoelang, start_op = start_op - hoelang, uitslag_op = uitslag_op - hoelang,
    sluit_op = sluit_op - hoelang, besloten_op = besloten_op - hoelang, uitslag_gemaakt_op = uitslag_gemaakt_op - hoelang, afgezegd_op = afgezegd_op - hoelang where true;
  update intern.quiz_prijzen set created_at = created_at - hoelang, tot = tot - hoelang where true;
  update intern.quiz_mails set created_at = created_at - hoelang, gemaild_at = now() - hoelang where true $$;
-- Waar in het schema intern staat deze persoon nog? Kijkt in elke tabel, dus ook in een die er later bij komt. De teller van groepen telt niet mee: die
-- houdt per dag bij hoeveel iemand aan zijn groepen verandert, en niet welke.
create function pg_temp.sporen(n int) returns text language plpgsql security definer as $$
declare
  k record;
  hier boolean;
  uit text[] := '{}';
begin
  for k in select c.table_name as tabel, c.column_name as kolom from information_schema.columns c join information_schema.tables t using (table_schema, table_name)
    where c.table_schema = 'intern' and t.table_type = 'BASE TABLE' and c.data_type = 'uuid' and c.table_name <> 'groep_teller' order by 1, 2 loop
    execute format('select exists (select 1 from intern.%I where %I = $1)', k.tabel, k.kolom) into hier using pg_temp.nr(n);
    if hier then uit := uit || (k.tabel || '.' || k.kolom); end if;
  end loop;
  return array_to_string(uit, ', ');
end $$;
create function pg_temp.sporen(van int, tot int) returns jsonb language sql as $$ select jsonb_agg(pg_temp.sporen(n) order by n) from generate_series(van, tot) n $$;
create function pg_temp.schrijft(n int, wat text) returns uuid language plpgsql as $$   -- een bericht in de quizgroep. → het nummer
declare
  nr uuid := gen_random_uuid();
begin
  perform pg_temp.als(n);
  perform public.stuur(nr, pg_temp.w(1), wat);
  return nr;
end $$;

-- anna wint; bob en cor schrijven in de groep; dia meldt het bericht van bob; cor heeft een gouden stoel; eef en fay speelden niet
select pg_temp.zet('quiz', 'uit');
select pg_temp.nieuw('uitslag');
insert into intern.quiz_akkoord (user_id, regels) select pg_temp.nr(n), 1 from generate_series(1, 6) n on conflict do nothing;
insert into intern.goud (user_id, films) values (pg_temp.nr(3), 50);
select pg_temp.speel(1, 15, 1000), pg_temp.speel(2, 14, 1000), pg_temp.speel(3, 10, 1000), pg_temp.speel(4, 5, 1000);
select pg_temp.taak();
set local role authenticated;
select set_config('quizbeheer.bericht', pg_temp.schrijft(2, 'Wat een rotvragen!')::text, true), pg_temp.schrijft(3, 'Leuk gespeeld.');
select pg_temp.als(4);
select is(public.meld('bericht', current_setting('quizbeheer.bericht'), 'haat'), true, 'dia meldt het bericht van bob');
select pg_temp.als(10);
select pg_temp.onthoud(public.quiz_beheer_week(pg_temp.w(1)) || jsonb_build_object('sporen', pg_temp.sporen(1, 6)));
reset role;
select pg_temp.later('30 days 11 hours 59 minutes');
select pg_temp.taak();
select is(pg_temp.sporen(1, 6), replace((pg_temp.was() -> 'sporen')::text, ', quiz_mails.user_id', '')::jsonb, 'precies 30 dagen na het sluiten is er nog niets weg, op de mail aan anna na: die is al ouder dan 30 dagen');
select pg_temp.later('1 microsecond');
select pg_temp.taak();
select is(pg_temp.sporen(2, 6), '["meldingen.doel_user, quiz_akkoord.user_id", "goud.user_id, quiz_akkoord.user_id", "meldingen.melder, quiz_akkoord.user_id", "quiz_akkoord.user_id", "quiz_akkoord.user_id"]',
  'daarna staat nergens meer wie er meedeed, wat iemand antwoordde of wat iemand in de groep schreef; het vinkje, de gouden stoel en de melding blijven');
select is((select inhoud from intern.meldingen where doel = current_setting('quizbeheer.bericht')), 'Wat een rotvragen!', 'bij de melding staat nog een kopie van het bericht');
select is((select count(*)::int from intern.gesprekken g where g.id = pg_temp.w(1)), 0, 'de groep zelf is weg');
set local role authenticated;
select is(public.quiz_beheer_week(pg_temp.w(1)) -> 'vragen', pg_temp.was() -> 'vragen', 'de vragen blijven, met hoeveel mensen ze goed hadden');
select is(public.quiz_beheer_week(pg_temp.w(1)) -> 'week', (pg_temp.was() -> 'week')
  || (select jsonb_object_agg(t, pg_temp.rij() -> t) from unnest(array['open_op', 'dicht_op', 'films_op', 'start_op', 'uitslag_op', 'sluit_op']) t)
  || '{"bezet": 0, "prijs": {"stand": "voorbij", "wacht": false}}', 'de week zelf ook, met het genre, de films en hoeveel mensen er speelden');
reset role;
select is(pg_temp.winnaar(), 'Anna', 'en wie er won staat er ook nog');

-- anna won, vulde het kaartje in en werd daarna uitgesloten. Dat stond bij de deelnemers, en die zijn na 30 dagen weg: de prijs mag dan niet terugkomen.
select pg_temp.nieuw('uitslag');
select pg_temp.speel(1, 15, 1000), pg_temp.speel(2, 0, 1000);
select pg_temp.taak();
update intern.quiz_prijzen set film_id = 603, bioscoop = 'Filmhuis Bijlmer', dag = (now() at time zone 'Europe/Amsterdam')::date + 1, dagdeel = 'avond', ingevuld_op = now();
set local role authenticated;
select is(pg_temp.sluit('anna', 'Vals.') #>> '{week,prijs,stand}', 'voorbij', 'de winnaar is uitgesloten, en er is niemand om de kaartjes aan te geven');
reset role;
select pg_temp.later('31 days');
update intern.quiz_prijzen set tot = now() + interval '1 day';   -- de prijs zelf staat er nog
select pg_temp.taak();
set local role authenticated;
select is(pg_temp.prijs() ->> 'stand', null, 'een maand later hoeft de beheerder nog steeds niets te kopen');
select is((select jsonb_agg(p -> 'stand') from jsonb_array_elements(public.quiz_beheer_week(pg_temp.w(1)) -> 'prijzen') p), '["voorbij"]', 'en bij de week staat dat de prijs voorbij is');
reset role;
select is((select count(*)::int from intern.quiz_mails where soort = 'kopen'), 0, 'ook niet als mail');

-- wie er won: 8 weken na de maandag van die week. Week -7 is 7 weken en hooguit 6 dagen geleden, week -9 minstens 9 weken, en week -8 is vandaag precies
-- 8 weken geleden als het maandag is.
select pg_temp.leeg();
select pg_temp.week(k, 'sluit', interval '-7 days' * k), pg_temp.vragen(k, 15) from generate_series(-9, -7) k;
update intern.quizzen set besloten_op = dicht_op, uitslag_gemaakt_op = uitslag_op, winnaar = pg_temp.nr(9) where true;
select pg_temp.taak();
select is((select jsonb_agg(maandag order by maandag) from intern.quizzen where winnaar is not null),
  case when extract(isodow from now() at time zone 'Europe/Amsterdam') = 1 then jsonb_build_array(pg_temp.ma(-8), pg_temp.ma(-7)) else jsonb_build_array(pg_temp.ma(-7)) end,
  'wie er won, staat er 8 weken na die maandag nog, en daarna niet meer');

-- de prijs, met het gesprek en de plaatjes. Week -5: precies 90 dagen geleden kreeg de winnaar de kaartjes. Week -6: iets langer geleden. Week -7 en -8:
-- nooit ingevuld, en dat kon tot 30 dagen geleden, en tot iets langer geleden. Week -9 en -4: wel ingevuld, maar er kwamen nooit kaartjes, en de gekozen dag
-- was 90 en 91 dagen geleden.
select pg_temp.leeg();
select pg_temp.week(k, 'sluit', interval '-7 days' * k), pg_temp.vragen(k, 15) from generate_series(-9, -4) k;
update intern.quizzen set besloten_op = dicht_op, uitslag_gemaakt_op = uitslag_op where true;
select intern.quiz_geef_prijs(pg_temp.w(k), pg_temp.nr(-k), 1) from generate_series(-9, -4) k;
update intern.quiz_prijzen p set film_id = 603, bioscoop = 'Filmhuis Bijlmer', dag = (now() at time zone 'Europe/Amsterdam')::date - v.dag, dagdeel = 'avond', ingevuld_op = now() - interval '95 days',
  gestuurd_op = now() - v.geleden, beelden = case when v.geleden is null then '{}' else array[p.id || '/quizbeheer.png'] end
from (values (-5, 92, interval '90 days'), (-6, 60, interval '90 days 1 microsecond'), (-9, 90, null), (-4, 91, null)) v(k, dag, geleden) where p.quiz_id = pg_temp.w(v.k);
update intern.quiz_prijzen p set tot = now() - v.geleden from (values (-7, interval '30 days'), (-8, interval '30 days 1 microsecond'), (-9, interval '94 days'), (-4, interval '94 days')) v(k, geleden)
where p.quiz_id = pg_temp.w(v.k);
insert into storage.objects (bucket_id, name, created_at) select 'kaartjes', unnest(p.beelden), now() - interval '34 days' from intern.quiz_prijzen p;
create temp table oud on commit drop as select (select k from generate_series(-9, -4) k where pg_temp.w(k) = p.quiz_id) as k, p.gesprek_id, p.beelden from intern.quiz_prijzen p;
-- en een gewone groep van hes en ivo, met een bericht van een jaar geleden
insert into intern.gesprekken (id, soort, naam) values (pg_temp.w(99), 'groep', 'Filmclub');
insert into intern.gesprek_leden (gesprek_id, user_id) values (pg_temp.w(99), pg_temp.nr(8)), (pg_temp.w(99), pg_temp.nr(9));
insert into intern.berichten (id, gesprek_id, afzender, tekst, created_at) values (gen_random_uuid(), pg_temp.w(99), pg_temp.nr(8), 'Wie gaat er mee?', now() - interval '1 year');
select pg_temp.taak();
select is((select jsonb_agg(o.k order by o.k) from oud o join intern.quiz_prijzen p on p.gesprek_id = o.gesprek_id), '[-9, -7, -5]',
  'een prijs blijft tot 90 dagen na het versturen. Kwamen er nooit kaartjes, dan tot 90 dagen na de gekozen dag, of tot 30 dagen na de laatste dag om te kiezen');
select is((select jsonb_agg(o.k order by o.k) from oud o where exists (select 1 from intern.gesprekken g where g.id = o.gesprek_id)), '[-9, -7, -5]', 'het gesprek met Fillem gaat tegelijk weg');
select is((select count(*)::int from intern.berichten b where b.gesprek_id in (select o.gesprek_id from oud o where o.k in (-8, -6, -4))), 0, 'met alles wat erin stond');
select is((select jsonb_agg(o.k order by o.k) from oud o join intern.kaartjes_weg_lijst() l on l.pad = any (o.beelden)), '[-6]',
  'en de kaartjes staan dan op de lijst van plaatjes die weg mogen; die van de anderen niet');
select is((select count(*)::int from intern.berichten b where b.gesprek_id = pg_temp.w(99)), 1, 'een gewone groep blijft, hoe oud ook');

-- de mails: ook daarin staat wie er meedeed en wie er won
delete from intern.quiz_akkoord where user_id in (select pg_temp.nr(n) from generate_series(1, 6) n);
delete from intern.meldingen where doel = current_setting('quizbeheer.bericht');
select pg_temp.nieuw('dicht', '0', 4);
select pg_temp.taak();
select is(array[pg_temp.hoe(), pg_temp.sporen(4)], array['te-weinig', 'gesprek_leden.user_id, quiz_deelnemers.user_id, quiz_mails.user_id'], 'te weinig mensen: alle vier krijgen ze een mail');
select pg_temp.later('34 days 1 microsecond');
select pg_temp.taak();
select is(pg_temp.sporen(4), '', '30 dagen na het sluiten staat nergens meer dat dia zich had opgegeven, ook niet bij de mails');
select pg_temp.nieuw('uitslag');
select pg_temp.speel(1, 15, 1000);
select pg_temp.taak();
select is(pg_temp.sporen(1), 'gesprek_leden.user_id, quiz_antwoorden.user_id, quiz_deelnemers.user_id, quiz_mails.user_id, quiz_prijzen.winnaar, quizzen.winnaar', 'anna wint, en krijgt een mail');
select pg_temp.later('64 days');
update intern.quizzen set maandag = pg_temp.ma(-9) where id = pg_temp.w(1);
select pg_temp.taak();
select is(pg_temp.sporen(1), '', 'na 8 weken staat nergens meer dat anna won, ook niet bij de mails');

select * from finish();
rollback;
