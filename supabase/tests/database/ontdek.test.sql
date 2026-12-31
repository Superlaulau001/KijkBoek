-- pgTAP-tests voor migratie 25 (fase 3, stap 3): makers, films, filmhuizen, programma en maker van de week.
-- Accounts: A = gewone gebruiker, F = beheerder. De dagen worden geprobeerd met intern.ontdek_op(dag).
-- Draaien: npm run db:test (op het testproject). Eén transactie met rollback: er blijft niets achter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(70);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@test.invalid'),
  ('ffffffff-0000-4000-8000-000000000006', 'f@test.invalid');
insert into intern.beheerders (user_id) values ('ffffffff-0000-4000-8000-000000000006');
-- wat er al op de server staat, telt in deze test niet mee (wordt teruggedraaid)
delete from public.makers; delete from public.filmhuizen;

-- ---------- structuur en rechten ----------
select ok((select bool_and(c.relrowsecurity) and count(*) = 6 from pg_class c where c.oid in ('public.makers'::regclass, 'public.maker_vragen'::regclass,
  'public.makers_items'::regclass, 'public.filmhuizen'::regclass, 'public.vertoningen'::regclass, 'public.maker_weken'::regclass)), 'RLS staat aan op alle zes de tabellen');
select ok((select not bool_or(has_table_privilege('anon', t, p)) from unnest(array['public.makers', 'public.maker_vragen', 'public.makers_items',
  'public.filmhuizen', 'public.vertoningen', 'public.maker_weken']) t, unnest(array['select', 'insert', 'update', 'delete', 'truncate']) p), 'anon heeft nergens rechten');
select ok((select not bool_or(has_table_privilege('authenticated', t, 'truncate')) from unnest(array['public.makers', 'public.maker_vragen',
  'public.makers_items', 'public.filmhuizen', 'public.vertoningen', 'public.maker_weken']) t), 'leegmaken in één keer kan niemand via de API');
select ok(not has_function_privilege('anon', 'public.ontdek()', 'execute'), 'anon kan Ontdek niet lezen');
select ok(has_function_privilege('authenticated', 'public.ontdek()', 'execute'), 'ingelogd wel');
select ok(not has_function_privilege('authenticated', 'intern.ontdek_op(date)', 'execute')
  and not has_function_privilege('authenticated', 'intern.tweetalig(text, text)', 'execute'), 'een andere dag vragen kan alleen intern');
select ok(not (select prosecdef from pg_proc where oid = 'public.ontdek()'::regprocedure), 'public.ontdek is een doorgeefluik');

-- ---------- leeg ----------
select is(intern.ontdek_op('2027-03-03') - 'dag', '{"week":null,"klas":null,"makers":[],"films":[],"huizen":[],"vertoningen":[]}'::jsonb, 'niets ingevuld: lege lijsten, geen fout');

-- ---------- invoeren (als beheerder, via de API) ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"ffffffff-0000-4000-8000-000000000006","role":"authenticated"}';
select lives_ok($$ insert into public.makers (id, voornaam, achternaam, leeftijd, woonplaats, foto, citaat_nl, citaat_en, over_nl, over_en, link, toestemming_op, gepubliceerd) values
  ('10000000-0000-4000-8000-000000000001', '  Yara ', 'Boumans', 23, 'Heerlen', 'makers/yara.webp', E'Ik mocht\n de  snackbar lenen.', '', 'Over Yara.', 'About Yara.', 'https://yara.example', '2027-01-02', true),
  ('10000000-0000-4000-8000-000000000002', 'Bo', 'Tan', null, null, 'makers/bo.webp', 'Opa wilde niet.', 'Grandpa said no.', null, null, null, '2027-01-02', true),
  ('10000000-0000-4000-8000-000000000003', 'Teun', 'Akkerhuis', 21, 'Assen', 'makers/teun.webp', 'Nog geheim.', null, null, null, null, '2027-01-02', false),
  ('10000000-0000-4000-8000-000000000004', 'Fleur', 'Hoekzema', 22, 'Leeuwarden', 'makers/fleur.webp', 'Zonder film.', null, null, null, null, '2027-01-02', true) $$, 'een beheerder voert makers in');
select lives_ok($$ insert into public.maker_vragen (maker_id, nr, vraag_nl, vraag_en, antwoord_nl, tmdb_id) values
  ('10000000-0000-4000-8000-000000000001', 3, 'Welke film?', 'Which film?', 'The Matrix.', 603),
  ('10000000-0000-4000-8000-000000000001', 1, 'Wat kostte je film?', 'What did it cost?', '340 euro.', null) $$, 'en de vragen');
select lives_ok($$ insert into public.makers_items (id, maker_id, titel, minuten, zin_nl, beeld, toestemming_op, gepubliceerd, created_at) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Frituur', 14, 'Honderd kroketten.', 'films/frituur.webp', '2027-01-02', true, '2027-01-02'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'Geheime film', 9, null, null, '2027-01-02', false, '2027-01-03'),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', 'Opa belt de zee', 11, null, 'films/zee.webp', '2027-01-02', true, '2027-01-02'),
  ('20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000003', 'Wacht op groen', 9, null, 'films/groen.webp', '2027-01-02', true, '2027-01-02') $$, 'en films');
select lives_ok($$ insert into public.filmhuizen (id, naam, plaats, stoelen_nl, stoelen_en, zin_nl, tekening_aan, tekening_uit, plek, toestemming_op, gepubliceerd) values
  ('30000000-0000-4000-8000-000000000001', 'De Wasserette', 'Tilburg', '24 stoelen', '24 seats', 'Tussen de wasmachines.', 'huizen/was-aan.webp', 'huizen/was-uit.webp', 2, '2027-01-02', true),
  ('30000000-0000-4000-8000-000000000002', 'De Fuik', 'Den Helder', '31 plekken', null, 'Een garnalenboot.', 'huizen/boot-aan.webp', 'huizen/boot-uit.webp', 1, '2027-01-02', true),
  ('30000000-0000-4000-8000-000000000003', 'Geheim Huis', 'Venlo', null, null, null, null, null, 3, '2027-01-02', false) $$, 'en filmhuizen');
select lives_ok($$ insert into public.vertoningen (filmhuis_id, item_id, datum, tijd, link, erbij_nl) values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '2027-03-04', '20:30', 'https://was.example/kaartjes', 'Yara is erbij'),
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000003', '2027-03-03', '19:00', null, null),
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000003', '2027-03-02', '19:00', null, null),
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000004', '2027-03-05', '19:00', null, null),
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', '2027-03-06', '19:00', null, null),
  ('30000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001', '2027-03-07', '19:00', null, null) $$, 'en het programma');
select lives_ok($$ insert into public.maker_weken (maandag, maker_id) values
  ('2026-12-28', '10000000-0000-4000-8000-000000000002'), ('2027-01-04', '10000000-0000-4000-8000-000000000001'),
  ('2027-03-01', '10000000-0000-4000-8000-000000000002'), ('2027-03-08', '10000000-0000-4000-8000-000000000003'),
  ('2027-03-15', '10000000-0000-4000-8000-000000000001') $$, 'en weken vooruit');
select is((select count(*)::int from public.makers), 4, 'een beheerder ziet ook concepten');
select is((select voornaam || '|' || citaat_nl || '|' || coalesce(citaat_en, 'null') from public.makers where achternaam = 'Boumans'),
  'Yara|Ik mocht de snackbar lenen.|null', 'spaties en regeleinden netjes, leeg veld wordt null');
select is((select leeftijd || ' ' || toestemming_op || ' ' || gepubliceerd from public.makers where achternaam = 'Boumans'), '23 2027-01-02 true', 'getallen, datums en ja/nee blijven gelijk');

-- ---------- een gewone gebruiker ----------
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.makers), 0, 'A ziet niets in makers');
select is((select count(*)::int from public.maker_vragen), 0, 'A ziet niets in maker_vragen');
select is((select count(*)::int from public.makers_items), 0, 'A ziet niets in makers_items');
select is((select count(*)::int from public.filmhuizen), 0, 'A ziet niets in filmhuizen');
select is((select count(*)::int from public.vertoningen), 0, 'A ziet niets in vertoningen');
select is((select count(*)::int from public.maker_weken), 0, 'A ziet niet wie er de komende weken komt');
select throws_ok($$ insert into public.makers (voornaam, achternaam, toestemming_op) values ('A', 'B', '2027-01-01') $$, '42501', null, 'A voert geen maker in');
select throws_ok($$ insert into public.maker_vragen (maker_id, nr, vraag_nl, antwoord_nl) values ('10000000-0000-4000-8000-000000000001', 2, 'x', 'y') $$, '42501', null, 'A voert geen vraag in');
select throws_ok($$ insert into public.makers_items (maker_id, titel, toestemming_op) values ('10000000-0000-4000-8000-000000000001', 'x', '2027-01-01') $$, '42501', null, 'A voert geen film in');
select throws_ok($$ insert into public.filmhuizen (naam, plaats, toestemming_op) values ('x', 'y', '2027-01-01') $$, '42501', null, 'A voert geen filmhuis in');
select throws_ok($$ insert into public.vertoningen (filmhuis_id, item_id, datum, tijd) values ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '2027-04-01', '20:00') $$, '42501', null, 'A voert geen vertoning in');
select throws_ok($$ insert into public.maker_weken (maandag, maker_id) values ('2027-04-05', '10000000-0000-4000-8000-000000000001') $$, '42501', null, 'A kiest geen maker van de week');
update public.makers set gepubliceerd = true, voornaam = 'gehackt'; delete from public.makers; delete from public.filmhuizen; delete from public.maker_weken;
select lives_ok($$ select public.ontdek() $$, 'A leest Ontdek');
select is(public.ontdek() ->> 'dag', ((now() at time zone 'Europe/Amsterdam')::date)::text, 'voor vandaag, in Nederlandse tijd');
set local request.jwt.claims = '';
select throws_ok($$ select public.ontdek() $$, '42501', null, 'zonder account niet');
reset role;
select is((select count(*)::int from public.makers where voornaam <> 'gehackt'), 4, 'wijzigen en wissen door A deed niets (makers)');
select is((select count(*)::int from public.filmhuizen) + (select count(*)::int from public.maker_weken), 8, 'ook niet bij filmhuizen en weken');

-- ---------- wat de pagina krijgt (woensdag 3 maart 2027) ----------
create temp table o on commit drop as select intern.ontdek_op('2027-03-03') as j;
select is((select j -> 'week' from o), '{"maandag":"2027-03-01","maker_id":"10000000-0000-4000-8000-000000000002","loopt":true}'::jsonb, 'de maker van deze week');
select is((select j -> 'klas' from o), '{"jaar":2027,"maker_ids":["10000000-0000-4000-8000-000000000001","10000000-0000-4000-8000-000000000002"]}'::jsonb, 'de klas: dit jaar, op volgorde, niemand dubbel, niemand uit de toekomst');
select is((select jsonb_path_query_array(j, '$.makers[*].voornaam') from o), '["Bo","Yara"]'::jsonb, 'geen concept, en geen maker zonder film');
select is((select jsonb_path_query_array(j, '$.films[*].titel') from o) @> '["Frituur","Opa belt de zee"]'::jsonb
  and (select jsonb_array_length(j -> 'films') from o) = 2, true, 'geen film die nog een concept is, en geen film van een maker die dat is');
select is((select jsonb_path_query_array(j, '$.huizen[*].naam') from o), '["De Fuik","De Wasserette"]'::jsonb, 'de straat op volgorde, zonder concept');
select is((select jsonb_path_query_array(j, '$.vertoningen[*].datum') from o), '["2027-03-03","2027-03-04"]'::jsonb, 'vandaag telt nog mee, gisteren niet; niets van een verborgen maker, film of filmhuis');
select is((select j -> 'vertoningen' -> 1 ->> 'tijd' from o), '20:30', 'de tijd zonder seconden');
select is((select j -> 'vertoningen' -> 1 -> 'erbij' from o), '{"nl":"Yara is erbij","en":"Yara is erbij"}'::jsonb, 'is Engels leeg, dan staat er Nederlands');
select is((select j -> 'vertoningen' -> 0 -> 'erbij' from o), 'null'::jsonb, 'is allebei leeg, dan niets');
select is((select j -> 'huizen' -> 1 -> 'stoelen' from o), '{"nl":"24 stoelen","en":"24 seats"}'::jsonb, 'met Engels: allebei');
select is((select jsonb_path_query_array(j, '$.makers[1].vragen[*].tmdb_id') from o), '[null,603]'::jsonb, 'de vragen op volgorde, van een film alleen het nummer');
select ok((select position('toestemming' in j::text) = 0 and position('Geheim' in j::text) = 0 and position('geheim' in j::text) = 0 from o), 'geen toestemming en geen concepten in het antwoord');

-- ---------- vanzelf wisselen ----------
select is(intern.ontdek_op('2027-03-07') -> 'week' ->> 'maandag', '2027-03-01', 'op zondag nog dezelfde maker');
select is(intern.ontdek_op('2027-03-08') -> 'week', '{"maandag":"2027-03-01","maker_id":"10000000-0000-4000-8000-000000000002","loopt":false}'::jsonb, 'is de nieuwe nog een concept, dan blijft de laatste staan, zonder aftellen');
select is(intern.ontdek_op('2027-03-15') -> 'week' ->> 'maker_id', '10000000-0000-4000-8000-000000000001', 'op maandag de volgende');
select is(intern.ontdek_op('2027-06-01') -> 'week' ->> 'loopt', 'false', 'maanden later: nog steeds de laatste');
select is(intern.ontdek_op('2027-01-02') -> 'klas', '{"jaar":2026,"maker_ids":["10000000-0000-4000-8000-000000000002"]}'::jsonb, 'begin januari: nog de klas van de lopende week');
select is(intern.ontdek_op('2027-01-04') -> 'klas', '{"jaar":2027,"maker_ids":["10000000-0000-4000-8000-000000000001"]}'::jsonb, 'eerste maandag: een nieuwe klas');
select is(intern.ontdek_op('2026-12-01') -> 'week', 'null'::jsonb, 'vóór de eerste maker: geen week');
update public.makers set gepubliceerd = true where achternaam = 'Akkerhuis';
select is(intern.ontdek_op('2027-03-08') -> 'week' ->> 'maker_id', '10000000-0000-4000-8000-000000000003', 'gepubliceerd: dan staat hij er op zijn maandag');
select is(jsonb_array_length(intern.ontdek_op('2027-03-03') -> 'vertoningen'), 3, 'en zijn vertoning ook');

-- ---------- toestemming weg ----------
update public.makers set gepubliceerd = false where achternaam = 'Tan';
select is(intern.ontdek_op('2027-03-03') -> 'week', '{"maandag":"2027-01-04","maker_id":"10000000-0000-4000-8000-000000000001","loopt":false}'::jsonb, 'maker offline: de vorige maker, zonder aftellen');
select ok(position('Opa' in intern.ontdek_op('2027-03-03')::text) = 0, 'en ook zijn citaat, film en vertoningen zijn weg');
delete from public.makers where achternaam = 'Tan';
select is((select count(*)::int from public.makers_items where maker_id = '10000000-0000-4000-8000-000000000002')
  + (select count(*)::int from public.maker_weken where maker_id = '10000000-0000-4000-8000-000000000002')
  + (select count(*)::int from public.vertoningen where item_id = '20000000-0000-4000-8000-000000000003'), 0, 'maker verwijderd: alles wat erbij hoort ook');

-- ---------- wat niet mag ----------
select throws_ok($$ insert into public.makers (voornaam, achternaam) values ('Zonder', 'Toestemming') $$, '23502', null, 'geen maker zonder toestemming');
select throws_ok($$ insert into public.filmhuizen (naam, plaats) values ('x', 'y') $$, '23502', null, 'geen filmhuis zonder toestemming');
select throws_ok($$ insert into public.makers_items (maker_id, titel) values ('10000000-0000-4000-8000-000000000001', 'x') $$, '23502', null, 'geen film zonder toestemming');
select throws_ok($$ update public.makers set citaat_nl = '  ' where achternaam = 'Boumans' $$, '23514', null, 'gepubliceerd zonder citaat kan niet, spaties tellen niet');
select throws_ok($$ update public.filmhuizen set gepubliceerd = true where naam = 'Geheim Huis' $$, '23514', null, 'een filmhuis zonder tekening publiceren kan niet');
select lives_ok($$ insert into public.makers_items (id, maker_id, titel, minuten, beeld, toestemming_op) values ('99999999-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '', 9, 'films/x.jpg', '2027-01-01') $$, 'een film waar de titel nog van moet komen, kan bewaard worden');
select throws_ok($$ insert into public.makers_items (maker_id, titel, minuten, beeld, toestemming_op, gepubliceerd) values ('10000000-0000-4000-8000-000000000001', '', 9, 'films/x.jpg', '2027-01-01', true) $$, '23514', null, 'een film zonder titel publiceren kan niet');
select throws_ok($$ update public.makers_items set gepubliceerd = true where titel = 'Geheime film' $$, '23514', null, 'een film zonder beeld publiceren kan niet');
select throws_ok($$ insert into public.maker_weken values ('2027-04-06', '10000000-0000-4000-8000-000000000001') $$, '23514', null, 'een week begint op maandag');
select throws_ok($$ update public.makers set link = 'http://yara.example' where achternaam = 'Boumans' $$, '23514', null, 'alleen https');
select throws_ok($$ update public.makers set foto = 'https://ergens.example/foto.jpg' where achternaam = 'Boumans' $$, '23514', null, 'een foto is een pad in onze opslag, geen adres van een ander');
select throws_ok($$ insert into public.maker_vragen (maker_id, nr, vraag_nl, antwoord_nl) values ('10000000-0000-4000-8000-000000000001', 4, 'x', 'y') $$, '23514', null, 'hooguit drie vragen');

select * from finish();
rollback;
