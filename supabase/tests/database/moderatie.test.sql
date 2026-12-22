-- pgTAP-tests voor migratie 15 (blok S6a, moderatie): melden (één keer, grenzen, alleen wat je mag zien, niet je
-- eigen spullen), automatisch verbergen na 3 verschillende melders, verborgen inhoud overal weg (reviews, activiteit,
-- profiel, chat), beheer alleen voor beheerders (verbergen, terugzetten, laten, schorsen), schorsen = voor anderen
-- onzichtbaar, account weg.
-- Accounts: A = film_fan (schrijft de review, vriend van B), B = bob_kijkt, C = carla_c, D = dirk_d, E = els_e,
-- F = fien_f (beheerder).
-- Draaien: npm run db:test (op het testproject). Eén transactie met rollback: er blijft niets achter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(80);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@test.invalid'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@test.invalid'),
  ('cccccccc-0000-4000-8000-000000000003', 'c@test.invalid'),
  ('dddddddd-0000-4000-8000-000000000004', 'd@test.invalid'),
  ('eeeeeeee-0000-4000-8000-000000000005', 'e@test.invalid'),
  ('ffffffff-0000-4000-8000-000000000006', 'f@test.invalid');
-- profielen van een maand oud: alleen melders met een profiel van minstens 7 dagen tellen mee voor automatisch verbergen
insert into public.profielen (user_id, gebruikersnaam, weergavenaam, bio, openbaar, code, created_at) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'film_fan', 'Anna', 'Ik kijk alles', true, 'aaaa5555', now() - interval '30 days'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bob_kijkt', 'Bob', null, true, 'bbbb5555', now() - interval '30 days'),
  ('cccccccc-0000-4000-8000-000000000003', 'carla_c', 'Carla', null, true, 'cccc5555', now() - interval '30 days'),
  ('dddddddd-0000-4000-8000-000000000004', 'dirk_d', 'Dirk', null, true, 'dddd5555', now() - interval '30 days'),
  ('eeeeeeee-0000-4000-8000-000000000005', 'els_e', 'Els', null, true, 'eeee5555', now() - interval '30 days'),
  ('ffffffff-0000-4000-8000-000000000006', 'fien_f', 'Fien', null, true, 'ffff5555', now() - interval '30 days');
insert into public.vriendschappen (a, b, aangevraagd_door, status, geaccepteerd_at) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000001', 'vrienden', now());
insert into public.films (id, user_id, key, film_id, rating) values
  (gen_random_uuid(), 'aaaaaaaa-0000-4000-8000-000000000001', 'm10', 10, 80);
insert into public.kijkbeurten (id, user_id, film_key, d, r, rev, at, openbaar, created_at) values
  ('a0000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'm10', '2026-12-01', 80, 'Vervelende review', 1, true, now() - interval '1 hour'),
  ('a0000000-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000001', 'm10', '2026-12-02', 60, 'geheim', 2, false, now() - interval '1 hour');
create temp table g (naam text primary key, id uuid) on commit drop;
grant all on g to authenticated, anon;

-- ---------- rechten ----------
select ok(not has_function_privilege('anon', 'public.meld(text, text, text, text, bigint)', 'execute'), 'anon mag niet melden');
select ok(has_function_privilege('authenticated', 'public.meld(text, text, text, text, bigint)', 'execute'), 'ingelogd wel');
select ok(not has_table_privilege('authenticated', 'intern.meldingen', 'select')
  and not has_table_privilege('authenticated', 'intern.verborgen', 'select')
  and not has_table_privilege('authenticated', 'intern.geschorst', 'select')
  and not has_table_privilege('authenticated', 'intern.beheerders', 'select'), 'de tabellen zelf zijn niet te lezen');
select ok(not has_function_privilege('authenticated', 'intern.verberg(text, text, uuid, text)', 'execute')
  and not has_function_privilege('authenticated', 'intern.zet_terug(text, text)', 'execute')
  and not has_function_privilege('authenticated', 'intern.is_verborgen(text, uuid)', 'execute')
  and not has_function_privilege('authenticated', 'intern.is_beheerder()', 'execute'), 'hulpfuncties alleen intern');
select ok(not has_function_privilege('anon', 'public.open_meldingen()', 'execute')
  and not has_function_privilege('anon', 'public.handel_af(text, text, text)', 'execute'), 'anon kan niets beheren');

-- ---------- A en B chatten ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
insert into g values ('ab', public.open_gesprek('bob_kijkt'));
select lives_ok($$ select public.stuur('a1000000-0000-4000-8000-000000000001', (select id from g where naam = 'ab'), 'Onaardig bericht', null) $$, 'A stuurt B een bericht');
select throws_ok($$ select public.meld('review', 'a0000000-0000-4000-8000-0000000000zz', 'spam') $$, 'P0001', 'ongeldig', 'geen geldig id: ongeldig');
select throws_ok($$ select public.meld('profiel', 'film_fan', 'spam') $$, 'P0001', 'jezelf', 'je eigen profiel meld je niet');
select throws_ok($$ select public.meld('bericht', 'a1000000-0000-4000-8000-000000000001', 'spam') $$, 'P0001', 'jezelf', 'je eigen bericht ook niet');

-- ---------- B meldt ----------
set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}';
select lives_ok($$ select public.stuur('b1000000-0000-4000-8000-000000000001', (select id from g where naam = 'ab'), 'Doe normaal', null) $$, 'B antwoordt');
select is(public.meld('review', (select id::text from public.reviews_van_film('m10', true) limit 1), 'haat', '  Scheldt mensen uit  '), true, 'B meldt de review van A');
select is(public.meld('review', (select id::text from public.reviews_van_film('m10', true) limit 1), 'spam'), false, 'nog een keer: telt niet (één keer melden)');
select throws_ok($$ select public.meld('review', 'a0000000-0000-4000-8000-000000000002', 'spam') $$, 'P0001', 'niet-gevonden', 'een review die alleen voor A is: niet te melden');
select throws_ok($$ select public.meld('review', 'a0000000-0000-4000-8000-000000000002', 'boos') $$, 'P0001', 'ongeldig', 'onbekende reden');
select throws_ok($$ select public.meld('review', 'a0000000-0000-4000-8000-000000000002', 'spam', repeat('x', 501)) $$, 'P0001', 'te-lang', 'toelichting hooguit 500 tekens');
select throws_ok($$ select public.meld('stoel', 'a0000000-0000-4000-8000-000000000002', 'spam') $$, 'P0001', 'ongeldig', 'onbekende soort');
select is(public.meld('bericht', 'a1000000-0000-4000-8000-000000000001', 'haat'), true, 'B meldt het bericht van A');
select throws_ok($$ select public.meld('bericht', 'b1000000-0000-4000-8000-000000000001', 'spam') $$, 'P0001', 'jezelf', 'zijn eigen bericht niet');
select is(public.meld('profiel', '@Film_Fan', 'anders', 'Rare bio'), true, 'B meldt het profiel van A (naam als in de app)');
select is(public.meld('tmdb_review', '5f1a2b3c4d5e6f7a8b9c0d1e', 'spam', null, 550), true, 'B meldt een TMDB-review');
select throws_ok($$ select public.meld('tmdb_review', 'niet-een-id', 'spam', null, 550) $$, 'P0001', 'ongeldig', 'TMDB-review: alleen een geldig id');
select throws_ok($$ select public.meld('tmdb_review', '5f1a2b3c4d5e6f7a8b9c0d1f', 'spam') $$, 'P0001', 'ongeldig', 'TMDB-review: alleen met film');
select is((select count(*)::int from public.mijn_meldingen()), 4, 'B ziet zijn 4 meldingen (download)');
select is((select toelichting from public.mijn_meldingen() where soort = 'review'), 'Scheldt mensen uit', 'met de toelichting, zonder spaties eromheen');
select throws_ok($$ select * from public.open_meldingen() $$, 'P0001', 'geen-toegang', 'B is geen beheerder');
select throws_ok($$ select public.handel_af('review', 'x', 'verbergen') $$, 'P0001', 'geen-toegang', 'B kan niets afhandelen');

-- ---------- C meldt een bericht uit een gesprek waar hij niet in zit ----------
set local request.jwt.claims = '{"sub":"cccccccc-0000-4000-8000-000000000003","role":"authenticated"}';
select throws_ok($$ select public.meld('bericht', 'a1000000-0000-4000-8000-000000000001', 'spam') $$, 'P0001', 'niet-gevonden', 'C zit niet in het gesprek');
select is((select count(*)::int from public.mijn_meldingen()), 0, 'C ziet de meldingen van B niet');
select is(public.meld('review', (select id::text from public.reviews_van_film('m10', false) limit 1), 'haat'), true, 'C meldt de review ook');
select is((select count(*)::int from public.reviews_van_film('m10', false)), 1, 'met 2 melders blijft de review staan');
select is(public.meld('profiel', 'film_fan', 'anders'), true, 'C meldt het profiel ook');

-- ---------- D is de derde: automatisch verborgen ----------
set local request.jwt.claims = '{"sub":"dddddddd-0000-4000-8000-000000000004","role":"authenticated"}';
select is(public.meld('review', (select id::text from public.reviews_van_film('m10', false) limit 1), 'geweld'), true, 'D meldt de review als derde');
select is(public.meld('profiel', 'film_fan', 'haat'), true, 'D meldt het profiel als derde');
select is((select count(*)::int from public.reviews_van_film('m10', false)), 0, 'de review is weg onder de film');

set local request.jwt.claims = '{"sub":"eeeeeeee-0000-4000-8000-000000000005","role":"authenticated"}';
select is((select count(*)::int from public.reviews_van_film('m10', false)), 0, 'ook voor iemand die niet meldde');
select is((select kijkbeurten->0->'rev' from public.films_van('film_fan') where key = 'm10'), null, 'niet in het profiel van A (cijfer blijft)');
select is((select (kijkbeurten->0->>'r')::int from public.films_van('film_fan') where key = 'm10'), 80, 'het cijfer staat er nog');
select is((select weergavenaam from public.profiel_van('film_fan')), 'film_fan', 'verborgen profiel: de naam wordt de gebruikersnaam');
select is((select bio from public.profiel_van('film_fan')), null, 'en de bio is leeg');

set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}';
select is((select rev from public.activiteit() where soort = 'kijkbeurt' and id = 'a0000000-0000-4000-8000-000000000001'), null,
  'in de activiteit van vriend B: de kijkbeurt zonder tekst');

set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select is((select rev from public.kijkbeurten where id = 'a0000000-0000-4000-8000-000000000001'), 'Vervelende review', 'A houdt zijn eigen tekst');
select is((select kijkbeurten->0->>'rev' from public.films_van('film_fan') where key = 'm10'), 'Vervelende review', 'en ziet hem in zijn eigen profiel');
select is((select kijkbeurten->0->>'id' from public.films_van('film_fan') where key = 'm10'), 'a0000000-0000-4000-8000-000000000001', 'films_van geeft het id (om te melden)');

-- ---------- grens: 20 per 24 uur ----------
reset role;
insert into intern.meldingen (melder, soort, doel, film_id, reden)
select 'eeeeeeee-0000-4000-8000-000000000005', 'tmdb_review', lpad(to_hex(i), 24, '0'), 1, 'spam' from generate_series(1, 20) i;
set local role authenticated;
set local request.jwt.claims = '{"sub":"eeeeeeee-0000-4000-8000-000000000005","role":"authenticated"}';
select throws_ok($$ select public.meld('profiel', 'film_fan', 'spam') $$, 'P0001', 'te-veel-vandaag', 'hooguit 20 meldingen per 24 uur');

-- ---------- beheer ----------
reset role;
insert into intern.beheerders (user_id) values ('ffffffff-0000-4000-8000-000000000006');
set local role authenticated;
set local request.jwt.claims = '{"sub":"ffffffff-0000-4000-8000-000000000006","role":"authenticated"}';
select is((select aantal from public.open_meldingen() where soort = 'review'), 3, 'de beheerder ziet de review met 3 meldingen');
select is((select inhoud from public.open_meldingen() where soort = 'review'), 'Vervelende review', 'met de gemelde tekst');
select ok((select verborgen and gebruikersnaam = 'film_fan' from public.open_meldingen() where soort = 'review'), 'al automatisch verborgen, van film_fan');
select is((select inhoud from public.open_meldingen() where soort = 'profiel'), 'Anna · Ik kijk alles', 'bij een verborgen profiel de oude naam en bio');
select is((select toelichtingen from public.open_meldingen() where soort = 'review'), array['Scheldt mensen uit'], 'toelichtingen erbij');
select throws_ok($$ select public.handel_af('review', 'a0000000-0000-4000-8000-000000000001', 'weg') $$, 'P0001', 'ongeldig', 'onbekend besluit');
select throws_ok($$ select public.handel_af('review', 'bestaat-niet', 'verbergen') $$, 'P0001', 'niet-gevonden', 'onbekend doel');
select throws_ok($$ select public.handel_af('tmdb_review', '5f1a2b3c4d5e6f7a8b9c0d1e', 'schorsen') $$, 'P0001', 'ongeldig', 'een TMDB-review heeft geen account om te schorsen');

select is(public.handel_af('bericht', 'a1000000-0000-4000-8000-000000000001', 'verbergen'), 1, 'het bericht verbergen');
select is(public.handel_af('tmdb_review', '5f1a2b3c4d5e6f7a8b9c0d1e', 'verbergen'), 1, 'de TMDB-review verbergen');
select is(public.handel_af('profiel', 'aaaaaaaa-0000-4000-8000-000000000001', 'terugzetten'), 3, 'het profiel terugzetten (3 meldingen afgehandeld)');
select is(public.handel_af('review', 'a0000000-0000-4000-8000-000000000001', 'laten'), 3, 'de review laten zoals hij is (verborgen)');
select is((select count(*)::int from public.open_meldingen() where soort <> 'tmdb_review'), 0,
  'review, bericht en profiel zijn afgehandeld');

set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}';
select is((select tekst from public.berichten((select id from g where naam = 'ab')) where id = 'a1000000-0000-4000-8000-000000000001'), '',
  'het verborgen bericht is leeg');
select is((select verborgen from public.berichten((select id from g where naam = 'ab')) where id = 'a1000000-0000-4000-8000-000000000001'), true,
  'en heet verborgen (niet verwijderd)');
select is((select laatste_tekst from public.gesprekken()), 'Doe normaal', 'het laatste bericht in de lijst is dat van B');
select is(public.verborgen_tmdb_reviews(array['5f1a2b3c4d5e6f7a8b9c0d1e', '000000000000000000000000']), '5f1a2b3c4d5e6f7a8b9c0d1e',
  'de app hoort welke TMDB-review verborgen is');
select is((select weergavenaam from public.profiel_van('film_fan')), 'Anna', 'teruggezet profiel: oude naam weer zichtbaar');
select is(public.meld('profiel', 'film_fan', 'spam'), false, 'na afhandelen kan dezelfde persoon niet opnieuw melden');

set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select is((select tekst from public.mijn_berichten() where id = 'a1000000-0000-4000-8000-000000000001'), 'Onaardig bericht',
  'A houdt zijn eigen tekst in de download');

-- ---------- terugzetten van de review, dan schorsen ----------
set local request.jwt.claims = '{"sub":"ffffffff-0000-4000-8000-000000000006","role":"authenticated"}';
select is(public.handel_af('review', 'a0000000-0000-4000-8000-000000000001', 'terugzetten'), 0, 'terugzetten na laten (niets meer open)');
set local request.jwt.claims = '{"sub":"eeeeeeee-0000-4000-8000-000000000005","role":"authenticated"}';
select is((select count(*)::int from public.reviews_van_film('m10', false)), 1, 'de review staat weer onder de film');
set local request.jwt.claims = '{"sub":"ffffffff-0000-4000-8000-000000000006","role":"authenticated"}';
select is(public.meld('review', 'a0000000-0000-4000-8000-000000000001', 'spam'), true, 'een vierde persoon meldt na het terugzetten');
select is((select count(*)::int from public.reviews_van_film('m10', false)), 1, 'oude, afgehandelde meldingen tellen niet meer mee');

set local request.jwt.claims = '{"sub":"ffffffff-0000-4000-8000-000000000006","role":"authenticated"}';
select is(public.handel_af('profiel', 'aaaaaaaa-0000-4000-8000-000000000001', 'schorsen'), 0, 'A schorsen');
set local request.jwt.claims = '{"sub":"eeeeeeee-0000-4000-8000-000000000005","role":"authenticated"}';
select ok((select count(*) from public.profiel_van('film_fan')) = 0 and (select count(*) from public.reviews_van_film('m10', false)) = 0
  and (select count(*) from public.zoek_profiel('film')) = 0, 'geschorst: profiel, reviews en zoeken weg voor anderen');
set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}';
select is((select count(*)::int from public.vrienden()), 0, 'ook voor zijn vriend');
select is(public.ben_ik_geschorst(), false, 'B is niet geschorst');
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select is(public.ben_ik_geschorst(), true, 'A hoort dat hij geschorst is');
select throws_ok($$ select public.stuur(gen_random_uuid(), (select id from g where naam = 'ab'), 'hoi', null) $$, 'P0001', 'kan-niet-sturen', 'A kan niet meer sturen');
select throws_ok($$ select public.meld('profiel', 'bob_kijkt', 'spam') $$, 'P0001', 'geschorst', 'en niet melden');
select is((select count(*)::int from public.kijkbeurten), 2, 'A ziet zijn eigen gegevens nog');

set local request.jwt.claims = '{"sub":"ffffffff-0000-4000-8000-000000000006","role":"authenticated"}';
select is(public.hef_schorsing_op('film_fan'), true, 'schorsing opheffen');
set local request.jwt.claims = '{"sub":"eeeeeeee-0000-4000-8000-000000000005","role":"authenticated"}';
select is((select count(*)::int from public.profiel_van('film_fan')), 1, 'A is weer zichtbaar');

-- ---------- account weg ----------
reset role;
delete from auth.users where id = 'bbbbbbbb-0000-4000-8000-000000000002';
select ok((select count(*) from intern.meldingen where melder is null and soort = 'review') = 1,
  'account van een melder weg: zijn melding blijft zonder naam');
delete from auth.users where id = 'aaaaaaaa-0000-4000-8000-000000000001';
select ok((select count(*) from intern.meldingen where soort in ('review', 'bericht', 'profiel')) = 0
  and (select count(*) from intern.verborgen where soort <> 'tmdb_review') = 0, 'account van A weg: meldingen en verborgen over A ook');

select * from finish();
rollback;
