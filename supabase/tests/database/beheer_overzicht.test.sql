-- pgTAP-tests voor migratie 18 (review ronde 2, stap 2): een kopie van wat er gemeld is, het overzicht van geschorste
-- accounts en verborgen dingen voor beheerders, en terugzetten zonder open meldingen.
-- Accounts: A = film_fan (schrijft de review), C = carla_c, D = dirk_d, E = els_e (melders), F = fien_f (beheerder).
-- Draaien: npm run db:test (op het testproject). Eén transactie met rollback: er blijft niets achter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@test.invalid'),
  ('cccccccc-0000-4000-8000-000000000003', 'c@test.invalid'),
  ('dddddddd-0000-4000-8000-000000000004', 'd@test.invalid'),
  ('eeeeeeee-0000-4000-8000-000000000005', 'e@test.invalid'),
  ('ffffffff-0000-4000-8000-000000000006', 'f@test.invalid');
insert into public.profielen (user_id, gebruikersnaam, weergavenaam, bio, openbaar, code, created_at) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'film_fan', 'Anna', 'Ik kijk alles', true, 'aaaa5555', now() - interval '30 days'),
  ('cccccccc-0000-4000-8000-000000000003', 'carla_c', 'Carla', null, true, 'cccc5555', now() - interval '30 days'),
  ('dddddddd-0000-4000-8000-000000000004', 'dirk_d', 'Dirk', null, true, 'dddd5555', now() - interval '30 days'),
  ('eeeeeeee-0000-4000-8000-000000000005', 'els_e', 'Els', null, true, 'eeee5555', now() - interval '30 days'),
  ('ffffffff-0000-4000-8000-000000000006', 'fien_f', 'Fien', null, true, 'ffff5555', now() - interval '30 days');
insert into intern.beheerders (user_id) values ('ffffffff-0000-4000-8000-000000000006');
insert into public.films (id, user_id, key, film_id, rating) values
  (gen_random_uuid(), 'aaaaaaaa-0000-4000-8000-000000000001', 'm10', 10, 80);
insert into public.kijkbeurten (id, user_id, film_key, d, r, rev, at, openbaar, created_at) values
  ('a0000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'm10', '2026-12-01', 80, 'Vervelende review', 1, true, now() - interval '1 hour');

-- ---------- rechten ----------
select ok(not has_function_privilege('anon', 'public.moderatie_overzicht()', 'execute')
  and not has_function_privilege('anon', 'public.maak_zichtbaar(text, text)', 'execute'), 'anon mag het overzicht niet');
select ok(has_function_privilege('authenticated', 'public.moderatie_overzicht()', 'execute')
  and not has_function_privilege('authenticated', 'intern.meldingen_kopie()', 'execute'), 'ingelogd wel (de server controleert beheerder)');
select ok(not has_table_privilege('authenticated', 'intern.meldingen', 'select'), 'de meldingen zelf blijven dicht');

-- ---------- 20: kopie bij het melden ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"cccccccc-0000-4000-8000-000000000003","role":"authenticated"}';
select throws_ok($$ select * from public.moderatie_overzicht() $$, 'P0001', 'geen-toegang', 'geen beheerder: geen overzicht');
select throws_ok($$ select public.maak_zichtbaar('review', 'a0000000-0000-4000-8000-000000000001') $$, 'P0001', 'geen-toegang',
  'en niets terugzetten');
select ok(public.meld('review', 'a0000000-0000-4000-8000-000000000001', 'haat'), 'C meldt de review');
select ok(public.meld('profiel', 'film_fan', 'spam'), 'C meldt het profiel');
select ok(public.meld('tmdb_review', '5f1a2b3c4d5e6f7a8b9c0d1e', 'spam', null, 10), 'C meldt een TMDB-review');
reset role;
update public.kijkbeurten set rev = 'Netjes herschreven' where id = 'a0000000-0000-4000-8000-000000000001';
update public.profielen set bio = 'Andere bio' where user_id = 'aaaaaaaa-0000-4000-8000-000000000001';
set local role authenticated;
set local request.jwt.claims = '{"sub":"ffffffff-0000-4000-8000-000000000006","role":"authenticated"}';
select is((select gemeld || ' → ' || inhoud from public.open_meldingen() where soort = 'review'),
  'Vervelende review → Netjes herschreven', 'de beheerder ziet wat er gemeld is én wat er nu staat');
select is((select gemeld from public.open_meldingen() where soort = 'profiel'), 'Anna · Ik kijk alles', 'ook bij een profiel');
select is((select gemeld from public.open_meldingen() where soort = 'tmdb_review'), null, 'van een TMDB-review geen kopie');

-- ---------- 3: schorsen en weer opheffen ----------
select is(public.handel_af('profiel', 'aaaaaaaa-0000-4000-8000-000000000001', 'schorsen'), 1, 'het profiel schorsen');
select is((select count(*)::int from public.open_meldingen() where soort = 'profiel'), 0, 'weg uit de open meldingen');
select is((select gebruikersnaam from public.moderatie_overzicht() where soort = 'schorsing'), 'film_fan', 'maar in het overzicht: geschorst');
select is((select inhoud from public.moderatie_overzicht() where soort = 'profiel'), 'Anna · Andere bio', 'en het verborgen profiel met de oude naam');
select ok(public.hef_schorsing_op('film_fan'), 'de schorsing opheffen');
select is((select count(*)::int from public.moderatie_overzicht() where soort = 'schorsing'), 0, 'niet meer geschorst');
select ok(public.maak_zichtbaar('profiel', 'aaaaaaaa-0000-4000-8000-000000000001'), 'het profiel weer zichtbaar maken (zonder open meldingen)');
select is((select weergavenaam from public.profiel_van('film_fan')), 'Anna', 'de oude naam is terug');

-- ---------- 3: verbergen en later terugzetten ----------
select is(public.handel_af('review', 'a0000000-0000-4000-8000-000000000001', 'verbergen'), 1, 'de review verbergen');
select is((select reden || ': ' || inhoud from public.moderatie_overzicht() where soort = 'review'), 'beheer: Netjes herschreven',
  'in het overzicht, met de reden');
select ok(public.maak_zichtbaar('review', 'a0000000-0000-4000-8000-000000000001'), 'en later terugzetten');
select is((select count(*)::int from public.reviews_van_film('m10', false)), 1, 'de review staat weer onder de film');
select throws_ok($$ select public.maak_zichtbaar('review', 'a0000000-0000-4000-8000-000000000001') $$, 'P0001', 'niet-gevonden',
  'wat niet verborgen is, kun je niet terugzetten');

select * from finish();
rollback;
