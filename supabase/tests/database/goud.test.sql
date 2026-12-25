-- pgTAP-tests voor migratie 37 (de gouden stoel): precies 49, 50 en 51 films, wat telt als een geziene film en wat niet, vreemde waarden in de
-- voorkeur, eerst de voorkeur en dan pas de films, de voorkeur weg, later films weg, alles wissen, account weg, aan het goud van een ander komen, en
-- wie het ziet: de ledenlijst en de gezichten, in een groep en in de quizgroep.
-- Accounts: 1 anna (precies 50 films), 2 bob (eerst 49), 3 carla (60 films, maar importeerde nooit), 4 dirk (60 films, voor de vreemde waarden),
-- 5 els (privé; haar voorkeur kwam vóór haar films), 6 finn (haalt later films weg), 7 gijs (geen films; wil aan het goud van een ander komen),
-- 8 huub (precies 50 films, waarvan twee een beetje anders), 9 tot en met 18: elk 49 films, en daarbij iets wat niet telt.
-- Draaien: node tools/db-lokaal.mjs <map> goud; na akkoord npm run db:test. Eén transactie met rollback.
begin;
create extension if not exists pgtap with schema extensions;
select plan(83);

create function pg_temp.nr(n int) returns uuid language sql immutable as $$ select ('60d00000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.gr(n int) returns uuid language sql immutable as $$ select ('60d10000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.als(n int) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', pg_temp.nr(n), 'role', 'authenticated')::text, true) $$;
create function pg_temp.stoel(n int) returns text language sql security definer as $$
  select case when exists (select 1 from intern.goud g where g.user_id = pg_temp.nr(n)) then 'goud' else 'gewoon' end $$;
insert into auth.users (id, email) select pg_temp.nr(n), 'goud' || n || '@test.invalid' from generate_series(1, 18) n;
insert into public.profielen (user_id, gebruikersnaam, weergavenaam, openbaar, code)
select pg_temp.nr(n::int), naam || '_goud', initcap(naam), naam <> 'els', 'zzzz999' || substr('abcdefgh', n::int, 1)
from unnest(array['anna', 'bob', 'carla', 'dirk', 'els', 'finn', 'gijs', 'huub']) with ordinality x(naam, n);

-- Sturen zoals de app het doet: als de gebruiker zelf (dus met RLS), via de sync. Een kijkbeurt heeft hier geen datum en geen cijfer: ook dan is de
-- film gezien.
create function pg_temp.film(sleutel text, meer jsonb default '{}') returns void language sql as $$
  select from public.sync_films(jsonb_build_array(jsonb_build_object('id', gen_random_uuid(), 'key', sleutel, 'film_id', substr(sleutel, 2)::bigint) || meer)) $$;
create function pg_temp.kijk(sleutel text, weg timestamptz default null) returns void language sql as $$
  select from public.sync_kijkbeurten(jsonb_build_array(jsonb_build_object('id', gen_random_uuid(), 'film_key', sleutel, 'deleted_at', weg))) $$;
create function pg_temp.zie(van int, tot int) returns void language sql as $$
  select from public.sync_films((select jsonb_agg(jsonb_build_object('id', gen_random_uuid(), 'key', 'm' || f, 'film_id', f)) from generate_series(van, tot) f));
  select from public.sync_kijkbeurten((select jsonb_agg(jsonb_build_object('id', gen_random_uuid(), 'film_key', 'm' || f)) from generate_series(van, tot) f)) $$;
create function pg_temp.import(films int, weg timestamptz default null) returns void language sql as $$
  select from public.sync_voorkeuren(jsonb_build_array(jsonb_build_object('id', gen_random_uuid(), 'name', 'import', 'deleted_at', weg,
    'value', jsonb_build_object('films', films, 'op', 1798110000000)))) $$;

-- ---------- niemand komt zelf bij de tabel ----------
set local role authenticated;
select pg_temp.als(7);
select throws_ok($$ select * from intern.goud $$, '42501', null, 'zelf lezen wie er goud heeft kan niet');
select throws_ok($$ insert into intern.goud (user_id, films) values (pg_temp.nr(7), 214) $$, '42501', null, 'jezelf goud geven kan niet');
select throws_ok($$ update intern.goud set films = 214 where user_id = pg_temp.nr(7) $$, '42501', null, 'het aantal veranderen kan niet');
select throws_ok($$ delete from intern.goud where user_id = pg_temp.nr(1) $$, '42501', null, 'het goud van een ander weghalen kan niet');
select throws_ok($$ select intern.geziene_films(pg_temp.nr(1), 50) $$, '42501', null, 'en hoeveel films een ander zag, vraag je zo niet op');
reset role;
select ok(not has_table_privilege('anon', 'intern.goud', 'select, insert, update, delete')
  and not has_table_privilege('service_role', 'intern.goud', 'select, insert, update, delete'), 'zonder account ook niet, en de serverfuncties evenmin');

-- ---------- 49, 50 en 51 ----------
set local role authenticated;
select pg_temp.als(1);
select pg_temp.zie(1, 50);
select is(pg_temp.stoel(1), 'gewoon', '50 films gezien, maar niets geïmporteerd: een gewone stoel');
select pg_temp.import(50);
select is(pg_temp.stoel(1), 'goud', 'precies 50 in het bestand en precies 50 in je account: goud');
select pg_temp.als(2);
select pg_temp.zie(1, 49);
select pg_temp.import(49);
select is(pg_temp.stoel(2), 'gewoon', '49 en 49: niet goud');
select pg_temp.zie(50, 50);
select pg_temp.import(49);
select is(pg_temp.stoel(2), 'gewoon', '50 in je account, maar 49 in het bestand: niet goud');
select pg_temp.zie(51, 51);
select pg_temp.import(51);
select is(pg_temp.stoel(2), 'goud', '51 en 51: goud');
select pg_temp.als(3);
select pg_temp.zie(1, 60);
select count(*) from public.sync_voorkeuren('[{"id": "60d20000-0000-4000-8000-000000000003", "name": "mascotte", "value": {"films": 214}}]');
select is(pg_temp.stoel(3), 'gewoon', 'alleen de voorkeur import telt, niet een andere met hetzelfde erin');
reset role;
select is(intern.geziene_films(pg_temp.nr(1), 1000) || ', ' || intern.geziene_films(pg_temp.nr(3), 1000) || ', ' || intern.geziene_films(pg_temp.nr(4), 1000),
  '50, 60, 0', 'geziene_films telt van ieder alleen de eigen films');
select is(intern.geziene_films(pg_temp.nr(3), 50) || ', ' || intern.geziene_films(pg_temp.nr(3), 61) || ', ' || intern.geziene_films(pg_temp.nr(3), 0),
  '50, 60, 0', 'en nooit verder dan genoeg is');

-- ---------- wat telt als een geziene film ----------
set local role authenticated;
select pg_temp.als(8);
select pg_temp.zie(1, 50);
select pg_temp.kijk('m50', now());
select pg_temp.film('m49', '{"watch": true, "watch_at": 1798110000000}');
select pg_temp.import(50);
select is(pg_temp.stoel(8), 'goud', 'wel: een film waarvan je één van de twee kijkbeurten weghaalde, en een die je nog eens wilt zien');
reset role;
-- Hieronder heeft ieder 49 films, en dan nog iets wat niet telt.
create temp table geval (n int primary key, wat text, doe text) on commit drop;
grant select on geval to authenticated;
insert into geval values
  (9, 'een film die je twee keer zag', $$ select pg_temp.kijk('m1') $$),
  (10, 'een film die je zelf toevoegde', $$ select pg_temp.film('m1765000000000', '{"custom": true, "t": "Vakantie"}'), pg_temp.kijk('m1765000000000') $$),
  (11, 'een eigen film met een nummer als van TMDB', $$ select pg_temp.film('m700', '{"custom": true, "t": "Vakantie"}'), pg_temp.kijk('m700') $$),
  (12, 'een film op je kijklijst', $$ select pg_temp.film('m700', '{"watch": true, "watch_at": 1798110000000}') $$),
  (13, 'een kijkbeurt van een film die alleen een ander heeft', $$ select pg_temp.kijk('m700') $$),
  (14, 'een film waarvan je de kijkbeurt weghaalde', $$ select pg_temp.film('m700'), pg_temp.kijk('m700', now()) $$),
  (15, 'een film die je weghaalde, met nog een kijkbeurt', $$ select pg_temp.film('m700', '{"deleted_at": "2026-12-24T12:00:00Z"}'), pg_temp.kijk('m700') $$),
  (16, 'film 1 nog eens, maar dan als m01', $$ select pg_temp.film('m01'), pg_temp.kijk('m01') $$),
  (17, 'film nummer 0', $$ select pg_temp.film('m0'), pg_temp.kijk('m0') $$),
  (18, 'een nummer dat TMDB niet heeft', $$ select pg_temp.film('m1765000000000'), pg_temp.kijk('m1765000000000') $$);
create function pg_temp.na(n int, doe text) returns text language plpgsql as $$   -- de stoel van iemand die dit doet, en daarna importeert
begin
  perform pg_temp.als(n);
  execute doe;
  perform pg_temp.import(214);
  return pg_temp.stoel(n);
exception when others then return 'fout: ' || sqlerrm;
end $$;
set local role authenticated;
select pg_temp.na(n, 'select pg_temp.zie(1, 49)') from geval order by n;
select is(pg_temp.na(n, doe), 'gewoon', '49 films en ' || wat || ': niet goud') from geval order by n;
select is((select string_agg(wat, ', ' order by n) from geval where pg_temp.na(n, 'select pg_temp.zie(1399000, 1399000)') <> 'goud'), null,
  'met één echte film erbij hebben ze alle tien goud: ze zaten er dus precies één onder');
select pg_temp.als(5);
select throws_ok($$ select * from public.sync_films('[{"id": "60d30000-0000-4000-8000-000000000001", "key": "tv1399", "film_id": 1399}]') $$, '23514', null,
  'een serie kan er niet in, dus die telt ook nooit mee');
select throws_ok($$ select * from public.sync_kijkbeurten('[{"id": "60d30000-0000-4000-8000-000000000002", "film_key": "tv1399"}]') $$, '23514', null,
  'een kijkbeurt van een serie ook niet');

-- ---------- vreemde waarden in de voorkeur ----------
-- Rechtstreeks in de tabel, want ook dat mag (RLS): wie handig is, kan er van alles in zetten. Een fout mag het nooit geven, want dan kwamen ook de
-- andere voorkeuren in hetzelfde brok niet aan. Drie keer kijken: met deze waarde als eerste, daarna met een goede, en als hij weer terugkomt.
create function pg_temp.waarde(n int, w jsonb) returns text language plpgsql as $$
declare
  uit text := '';
  een jsonb;
begin
  perform pg_temp.als(n);
  delete from public.voorkeuren where name = 'import';
  foreach een in array array[w, '{"films": 214}', w] loop
    insert into public.voorkeuren (id, name, value) values (gen_random_uuid(), 'import', een) on conflict (user_id, name) do update set value = excluded.value;
    uit := uit || ' ' || pg_temp.stoel(n);
  end loop;
  return btrim(uit);
exception when others then return 'fout: ' || sqlerrm;
end $$;
select pg_temp.als(4);
select pg_temp.zie(1, 60);
select is(pg_temp.waarde(4, w), 'gewoon goud goud', 'geen goud, geen fout, en het haalt goud ook niet weg: ' || wat) from (values
  (1, '{"films": 49}'::jsonb, '49'),
  (2, '{"films": 49.9}', '49,9 (dat is nog geen 50)'),
  (3, '{"films": 0}', '0'),
  (4, '{"films": -214}', 'een negatief getal'),
  (5, '{"films": "214"}', 'een getal als tekst'),
  (6, '{"films": "heel veel"}', 'tekst'),
  (7, '{"films": null}', 'films is null'),
  (8, '{"films": true}', 'films is waar'),
  (9, '{"films": [214]}', 'films is een lijst'),
  (10, '{"op": 1798110000000}', 'films ontbreekt'),
  (11, '214', 'alleen een getal'),
  (12, '[{"films": 214}]', 'een lijst'),
  (13, 'null', 'de JSON-waarde null'),
  (14, null, 'helemaal geen waarde')) v(n, w, wat) order by v.n;
select is(pg_temp.waarde(4, w), 'goud goud goud', 'wel goud, en geen fout: ' || wat) from (values
  (1, '{"films": 50}'::jsonb, 'precies 50, zonder datum erbij'),
  (2, '{"films": 2147483648}', 'een getal dat niet in een int past'),
  (3, '{"films": 1e300}', 'een enorm getal')) v(n, w, wat) order by v.n;

-- ---------- de voorkeur weg ----------
select pg_temp.import(214);
select pg_temp.import(214, now());
select is(pg_temp.stoel(4), 'gewoon', 'de voorkeur zacht verwijderd, zoals de sync dat doet: geen goud meer');
select pg_temp.import(214);
select is(pg_temp.stoel(4), 'goud', 'en weer terug: goud');
update public.voorkeuren set deleted_at = now() where name = 'import';
select is(pg_temp.stoel(4), 'gewoon', 'zacht verwijderd, rechtstreeks in de tabel: ook geen goud meer');
select pg_temp.import(214);
delete from public.voorkeuren where name = 'import';
select is(pg_temp.stoel(4), 'gewoon', 'de voorkeur echt verwijderd: geen goud meer');
select pg_temp.import(214);
update public.voorkeuren set name = 'mascotte' where name = 'import';
select is(pg_temp.stoel(4), 'gewoon', 'de voorkeur een andere naam gegeven: er is geen import meer, dus ook geen goud');

-- ---------- eerst de voorkeur, dan de films ----------
-- De sync begint met de films. Komt de voorkeur toch eerder, dan is het goed zodra hij nog eens komt, ook al staat er precies hetzelfde in.
select pg_temp.als(5);
select pg_temp.import(214);
select is(pg_temp.stoel(5), 'gewoon', 'de voorkeur is er, de films nog niet: niet goud');
select pg_temp.zie(1, 49);
select pg_temp.import(214);
select is(pg_temp.stoel(5), 'gewoon', '214 in het bestand, maar 49 in je account: niet goud');
select pg_temp.zie(50, 60);
select pg_temp.import(214);
select is(pg_temp.stoel(5), 'goud', 'de films zijn er, en dezelfde voorkeur komt nog eens: goud');

-- ---------- nog eens importeren, en andere voorkeuren ----------
reset role;
update intern.goud set op = '2026-11-01T12:00:00Z' where user_id = pg_temp.nr(1);
set local role authenticated;
select pg_temp.als(1);
select is((select value -> 'films' from public.sync_voorkeuren('[{"id": "60d20000-0000-4000-8000-000000000011", "name": "import", "value": {"films": 10, "op": 1798120000000}}]')), '50',
  'een toestel dat van niets weet, stuurt een kleiner aantal: het hoogste blijft staan');
select is(pg_temp.stoel(1), 'goud', 'en de stoel blijft goud');
select pg_temp.import(300);
select count(*) from public.sync_voorkeuren('[{"id": "60d20000-0000-4000-8000-000000000001", "name": "diensten", "value": [8]}]');
delete from public.voorkeuren where name = 'diensten';
reset role;
select is((select films || ' sinds ' || to_char(op at time zone 'UTC', 'YYYY-MM-DD') from intern.goud where user_id = pg_temp.nr(1)), '300 sinds 2026-11-01',
  'nog eens importeren: het nieuwe aantal, en goud sinds de eerste keer. Een andere voorkeur maken en weghalen verandert niets');

-- ---------- later films weghalen: de stoel blijft goud ----------
set local role authenticated;
select pg_temp.als(6);
select pg_temp.zie(1, 50);
select pg_temp.import(50);
update public.kijkbeurten set deleted_at = now() where film_key <> 'm1';
update public.films set deleted_at = now() where key <> 'm1';
select is(pg_temp.stoel(6), 'goud', '49 van de 50 films weggehaald: nog steeds goud');
select pg_temp.import(50);
select is(pg_temp.stoel(6), 'goud', 'ook als dezelfde voorkeur daarna nog eens komt');
delete from public.kijkbeurten where true;
delete from public.films where true;
select pg_temp.import(214);
select is(pg_temp.stoel(6), 'goud', 'en ook als alle films echt weg zijn');

-- ---------- alles wissen ----------
select public.wis_alles();
select is(pg_temp.stoel(6), 'gewoon', 'alles gewist: het goud ook');
select pg_temp.import(214);
select is(pg_temp.stoel(6), 'gewoon', 'een voorkeur die nog onderweg was, brengt het niet terug: de films zijn weg');
select pg_temp.zie(1, 50);
select pg_temp.import(50);
select is(pg_temp.stoel(6), 'goud', 'opnieuw importeren kan gewoon');
select is(pg_temp.stoel(1), 'goud', 'en anna merkte er niets van');

-- ---------- de voorkeur van een ander ----------
select pg_temp.als(7);
select pg_temp.import(214);
select is(pg_temp.stoel(7), 'gewoon', 'zonder films geen goud, ook al hebben anderen ze wel');
select is((select count(*)::int from public.voorkeuren where user_id <> pg_temp.nr(7)), 0, 'hoeveel een ander importeerde, zie je niet');
select throws_ok($$ insert into public.voorkeuren (id, user_id, name, value) values (gen_random_uuid(), pg_temp.nr(3), 'import', '{"films": 214}') $$, '42501', null,
  'een voorkeur maken voor carla kan niet');
select throws_ok($$ update public.voorkeuren set user_id = pg_temp.nr(3) where name = 'import' $$, '42501', null, 'die van jezelf aan haar geven ook niet');
select count(*) from public.sync_voorkeuren(jsonb_build_array(jsonb_build_object('id', gen_random_uuid(), 'user_id', pg_temp.nr(3), 'name', 'import',
  'value', '{"films": 214}'::jsonb)));
select is(pg_temp.stoel(3), 'gewoon', 'en haar account bij de voorkeur zetten helpt niet');
select is_empty($$ update public.voorkeuren set value = '{"films": 1}' where user_id = pg_temp.nr(1) returning id $$, 'de voorkeur van anna veranderen kan niet');
select is_empty($$ delete from public.voorkeuren where user_id = pg_temp.nr(1) returning id $$, 'weghalen ook niet');
select is(pg_temp.stoel(1), 'goud', 'haar stoel blijft goud');

-- ---------- account weg ----------
reset role;
delete from auth.users where id = pg_temp.nr(6);
select is(pg_temp.stoel(6), 'gewoon', 'account verwijderd: er blijft niets van het goud over');

-- ---------- wie ziet het: iedereen in je groepen ----------
-- 1 de groep, 2 de quizgroep van een week waarvan de quiz net klaar is, 3 een gesprek van anna en bob
insert into intern.gesprekken (id, soort, naam) values (pg_temp.gr(1), 'groep', 'Filmclub'), (pg_temp.gr(2), 'quiz', null);
insert into intern.gesprekken (id, soort, paar_a, paar_b) values (pg_temp.gr(3), 'twee', pg_temp.nr(1), pg_temp.nr(2));
insert into intern.gesprek_leden (gesprek_id, user_id)
select pg_temp.gr(g), pg_temp.nr(n) from (values (1, 1), (1, 2), (1, 3), (1, 5), (2, 1), (2, 3), (3, 1), (3, 2)) v(g, n);
insert into intern.berichten (id, gesprek_id, afzender, tekst) values (gen_random_uuid(), pg_temp.gr(3), pg_temp.nr(2), 'Hoi');
insert into intern.quizzen (maandag, genre, open_op, dicht_op, films_op, start_op, uitslag_op, sluit_op, gesprek_id) values
  ('2001-01-01', 'horror', now() - interval '4 days', now() - interval '3 days', now() - interval '2 days', now() - interval '1 hour', now() + interval '10 hours',
   now() + interval '1 day', pg_temp.gr(2));
create function pg_temp.leden(wie int, groep int) returns text language plpgsql as $$
begin
  perform pg_temp.als(wie);
  return (select string_agg(l.gebruikersnaam || ':' || l.goud, ' ' order by l.gebruikersnaam) from public.groep_leden(pg_temp.gr(groep)) l);
exception when others then return 'fout: ' || sqlerrm;
end $$;
create function pg_temp.gezichten(wie int, groep int) returns jsonb language plpgsql as $$
begin
  perform pg_temp.als(wie);
  return (select g.gezichten from public.gesprekken() g where g.id = pg_temp.gr(groep));
end $$;
set local role authenticated;
select is(pg_temp.leden(n, 1), 'anna_goud:true bob_goud:true carla_goud:false els_goud:true', wat) from (values
  (1, 'de ledenlijst zegt van ieder of de stoel goud is, ook van els met haar privéprofiel'),
  (3, 'wie zelf geen goud heeft, ziet hetzelfde'),
  (5, 'en els ook, al is ze van niemand een vriend')) v(n, wat) order by n;
select is(pg_temp.gezichten(3, 1), '[{"gebruikersnaam": "carla_goud", "weergavenaam": "Carla", "goud": false},
  {"gebruikersnaam": "anna_goud", "weergavenaam": "Anna", "goud": true}, {"gebruikersnaam": "bob_goud", "weergavenaam": "Bob", "goud": true},
  {"gebruikersnaam": "els_goud", "weergavenaam": "Els", "goud": true}]'::jsonb,
  'bij de gezichten ook: alleen of de stoel goud is, niet hoeveel films');
select is(pg_temp.leden(7, 1), 'fout: niet-gevonden', 'wie niet in de groep zit, komt er niet achter');
select is(pg_temp.leden(3, 2), 'anna_goud:true carla_goud:false', 'de ledenlijst van de quizgroep');
select is(pg_temp.leden(2, 2), 'fout: niet-gevonden', 'en ook die is er alleen voor wie erin zit');
select is(pg_temp.gezichten(1, 2), '[{"gebruikersnaam": "anna_goud", "weergavenaam": "Anna", "goud": true},
  {"gebruikersnaam": "carla_goud", "weergavenaam": "Carla", "goud": false}]'::jsonb, 'en de gezichten van de quizgroep');
select ok((select g.gezichten is null from public.gesprekken() g where g.id = pg_temp.gr(3)), 'in een gesprek met één ander staat het nergens');
select pg_temp.als(2);
delete from public.voorkeuren where name = 'import';
select is(pg_temp.leden(1, 1), 'anna_goud:true bob_goud:false carla_goud:false els_goud:true', 'is het goud van bob weg, dan ziet anna dat meteen in de ledenlijst');
select is(pg_temp.gezichten(1, 1) -> 1, '{"gebruikersnaam": "bob_goud", "weergavenaam": "Bob", "goud": false}'::jsonb, 'en bij de gezichten');

reset role;
select * from finish();
rollback;
