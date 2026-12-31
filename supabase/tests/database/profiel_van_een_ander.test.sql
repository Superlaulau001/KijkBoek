-- pgTAP-tests voor migratie 10 (blok S3, profiel van een ander): wie ziet wat (keuze 1 en 2), nooit extra of
-- reviewtekst, geen verwijderde records, kijklijst alleen voor vrienden, blokkades in beide richtingen, pagina's.
-- Accounts: A = film_fan (openbaar, met films en lijsten), B = bob_kijkt (vriend van A), C = carla_c (door A geblokkeerd),
-- D = dirk_d (vreemde), E = els_prive (privé), F = fien_f (vriend van E).
-- Draaien: npm run db:test (op het testproject). Eén transactie met rollback: er blijft niets achter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(45);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@test.invalid'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@test.invalid'),
  ('cccccccc-0000-4000-8000-000000000003', 'c@test.invalid'),
  ('dddddddd-0000-4000-8000-000000000004', 'd@test.invalid'),
  ('eeeeeeee-0000-4000-8000-000000000005', 'e@test.invalid'),
  ('ffffffff-0000-4000-8000-000000000006', 'f@test.invalid');
insert into public.profielen (user_id, gebruikersnaam, weergavenaam, bio, openbaar, code) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'film_fan', 'Anna', 'Ik kijk graag', true, 'aaaa2222'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bob_kijkt', 'Bob', null, true, 'bbbb2222'),
  ('cccccccc-0000-4000-8000-000000000003', 'carla_c', 'Carla', null, true, 'cccc2222'),
  ('dddddddd-0000-4000-8000-000000000004', 'dirk_d', 'Dirk', null, true, 'dddd2222'),
  ('eeeeeeee-0000-4000-8000-000000000005', 'els_prive', 'Els', 'Alleen voor vrienden', false, 'eeee2222'),
  ('ffffffff-0000-4000-8000-000000000006', 'fien_f', 'Fien', null, true, 'ffff2222');
insert into public.vriendschappen (a, b, aangevraagd_door, status, geaccepteerd_at) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000001', 'vrienden', now()),
  ('eeeeeeee-0000-4000-8000-000000000005', 'ffffffff-0000-4000-8000-000000000006', 'ffffffff-0000-4000-8000-000000000006', 'vrienden', now()),
  ('aaaaaaaa-0000-4000-8000-000000000001', 'dddddddd-0000-4000-8000-000000000004', 'dddddddd-0000-4000-8000-000000000004', 'verzoek', null);
insert into public.blokkades (blokker, geblokkeerd) values ('aaaaaaaa-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000003');

-- films van A: gewaardeerd (met geheime extra), favoriet, alleen kijklijst, verwijderd, eigen film met titel, niets
insert into public.films (id, user_id, key, film_id, custom, t, rating, fav, watch, watch_at, deleted_at, extra) values
  (gen_random_uuid(), 'aaaaaaaa-0000-4000-8000-000000000001', 'm10', 10, false, null, 80, null, false, null, null, '{"geheim":"extra"}'),
  (gen_random_uuid(), 'aaaaaaaa-0000-4000-8000-000000000001', 'm11', 11, false, null, null, 1765000000000, false, null, null, '{}'),
  (gen_random_uuid(), 'aaaaaaaa-0000-4000-8000-000000000001', 'm12', 12, false, null, null, null, true, 1765000000001, null, '{}'),
  (gen_random_uuid(), 'aaaaaaaa-0000-4000-8000-000000000001', 'm13', 13, false, null, 60, null, false, null, now(), '{}'),
  (gen_random_uuid(), 'aaaaaaaa-0000-4000-8000-000000000001', 'm200000000000', 200000000000, true, 'Mijn eigen film', 90, null, false, null, null, '{}'),
  (gen_random_uuid(), 'aaaaaaaa-0000-4000-8000-000000000001', 'm14', 14, false, null, null, null, false, null, null, '{}'),
  (gen_random_uuid(), 'aaaaaaaa-0000-4000-8000-000000000001', 'm15', 15, false, null, null, null, false, null, null, '{}'),
  (gen_random_uuid(), 'eeeeeeee-0000-4000-8000-000000000005', 'm10', 10, false, null, 70, null, true, 1765000000002, null, '{}');
insert into public.kijkbeurten (id, user_id, film_key, d, r, rev, at, deleted_at, extra) values
  (gen_random_uuid(), 'aaaaaaaa-0000-4000-8000-000000000001', 'm10', '2026-12-01', 80, 'geheime review', 1, null, '{"geheim":"extra"}'),
  (gen_random_uuid(), 'aaaaaaaa-0000-4000-8000-000000000001', 'm10', '2026-11-01', 70, null, 2, null, '{}'),
  (gen_random_uuid(), 'aaaaaaaa-0000-4000-8000-000000000001', 'm10', '2026-10-01', 50, null, 3, now(), '{}'),
  (gen_random_uuid(), 'aaaaaaaa-0000-4000-8000-000000000001', 'm15', '2026-12-05', null, null, 4, null, '{}');
insert into public.lijsten (id, user_id, name, items, at, deleted_at, extra) values
  ('11111111-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'Regenachtige zondag', '[{"id":10,"at":1}]', 1, null, '{"volg":"jaar","geheim":"extra"}'),
  ('11111111-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000001', 'Weggegooid', '[]', 2, now(), '{}'),
  ('11111111-0000-4000-8000-000000000003', 'eeeeeeee-0000-4000-8000-000000000005', 'Lijst van Els', '[]', 1, null, '{}');

-- ---------- rechten ----------
select ok(not has_function_privilege('anon', 'public.profiel_van(text)', 'execute'), 'anon mag geen profiel bekijken');
select ok(not has_function_privilege('anon', 'public.films_van(text, text)', 'execute'), 'anon mag geen films bekijken');
select ok(not has_function_privilege('anon', 'public.lijsten_van(text)', 'execute'), 'anon mag geen lijsten bekijken');
select ok(not has_function_privilege('authenticated', 'intern.kijkrecht(uuid)', 'execute'), 'kijkrecht alleen intern');
select ok(not has_function_privilege('anon', 'intern.lijsten_van(text)', 'execute'), 'en anon mag er ook in het schema intern niet bij');

-- ---------- B, vriend van A ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}';
select is((select relatie from public.profiel_van('@Film_Fan')), 'vrienden', 'B: relatie met A = vrienden (met @ en hoofdletters)');
select is((select array[films_zichtbaar, kijklijst_zichtbaar] from public.profiel_van('film_fan')), array[true, true], 'B: films en kijklijst zichtbaar');
select is((select bio from public.profiel_van('film_fan')), 'Ik kijk graag', 'B: bio van A');
select is((select array_agg(key order by key) from public.films_van('film_fan')), array['m10', 'm11', 'm12', 'm15', 'm200000000000'],
  'B: gewaardeerd, favoriet, kijklijst, gezien en eigen film; niet verwijderd en niet leeg');
select is((select watch from public.films_van('film_fan') where key = 'm12'), true, 'B: kijklijst van A zichtbaar');
select is((select watch_at from public.films_van('film_fan') where key = 'm12'), 1765000000001::bigint, 'B: met datum');
select is((select kijkbeurten from public.films_van('film_fan') where key = 'm10'),
  '[{"d":"2026-11-01","r":70,"at":2},{"d":"2026-12-01","r":80,"at":1}]'::jsonb, 'B: kijkbeurten = datum + cijfer, oud naar nieuw, geen verwijderde');
select ok(not exists (select 1 from public.films_van('film_fan') where kijkbeurten::text like '%geheim%'), 'B: geen reviewtekst en geen extra in de kijkbeurten');
select is((select t from public.films_van('film_fan') where key = 'm200000000000'), 'Mijn eigen film', 'B: titel van een eigen film');
select is((select kijkbeurten from public.films_van('film_fan') where key = 'm12'), '[]'::jsonb, 'B: film zonder kijkbeurten = lege lijst');
select is((select array_agg(name) from public.lijsten_van('film_fan')), array['Regenachtige zondag'], 'B: lijsten van A, niet de verwijderde');
select is((select items from public.lijsten_van('film_fan')), '[{"id":10,"at":1}]'::jsonb, 'B: met de films erin');
select is((select to_jsonb(l) ->> 'volg' from public.lijsten_van('film_fan') l), 'jaar', 'B: en in de volgorde die A koos');
select is((select array_agg(k order by k) from public.lijsten_van('film_fan') l, jsonb_object_keys(to_jsonb(l)) k), array['at', 'id', 'items', 'name', 'upd', 'volg'], 'B: verder niets uit extra');

-- ---------- D, vreemde (A is openbaar; D vroeg A, nog geen antwoord) ----------
set local request.jwt.claims = '{"sub":"dddddddd-0000-4000-8000-000000000004","role":"authenticated"}';
select is((select relatie from public.profiel_van('film_fan')), 'verstuurd', 'D: relatie = verzoek verstuurd');
select is((select array[films_zichtbaar, kijklijst_zichtbaar] from public.profiel_van('film_fan')), array[true, false], 'D: films wel, kijklijst niet');
select is((select array_agg(key order by key) from public.films_van('film_fan')), array['m10', 'm11', 'm15', 'm200000000000'], 'D: film die alleen op de kijklijst staat, ziet D niet');
select ok((select bool_and(not watch and watch_at is null) from public.films_van('film_fan')), 'D: nergens kijklijst-informatie');
select is((select count(*)::int from public.lijsten_van('film_fan')), 1, 'D: lijsten van een openbaar profiel');
select is((select count(*)::int from public.profiel_van('els_prive')), 1, 'D: privé profiel bestaat wel (naam en bio)');
select is((select array[films_zichtbaar, kijklijst_zichtbaar]::text from public.profiel_van('els_prive')), '{f,f}', 'D: bij privé geen films en geen kijklijst');
select is((select bio from public.profiel_van('els_prive')), 'Alleen voor vrienden', 'D: bio van een privé profiel is zichtbaar');
select is((select count(*)::int from public.films_van('els_prive')), 0, 'D: films van een privé profiel: niets');
select is((select count(*)::int from public.lijsten_van('els_prive')), 0, 'D: lijsten van een privé profiel: niets');
select is((select count(*)::int from public.profiel_van('bestaat_niet')), 0, 'D: onbekende naam: niets');

-- ---------- A ziet D's verzoek als binnengekomen ----------
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select is((select relatie from public.profiel_van('dirk_d')), 'binnen', 'A: verzoek van D is binnengekomen');
select is((select relatie from public.profiel_van('film_fan')), 'jezelf', 'A: je eigen profiel');
select is((select count(*)::int from public.films_van('film_fan')), 5, 'A: je eigen films, met kijklijst');
select is((select count(*)::int from public.profiel_van('carla_c')), 0, 'A ziet het profiel van C (geblokkeerd) niet');

-- ---------- C, door A geblokkeerd: A bestaat niet ----------
set local request.jwt.claims = '{"sub":"cccccccc-0000-4000-8000-000000000003","role":"authenticated"}';
select is((select count(*)::int from public.profiel_van('film_fan')), 0, 'C: profiel van A = niets');
select is((select count(*)::int from public.films_van('film_fan')), 0, 'C: films van A = niets');
select is((select count(*)::int from public.lijsten_van('film_fan')), 0, 'C: lijsten van A = niets');

-- ---------- F, vriend van een privé profiel ----------
set local request.jwt.claims = '{"sub":"ffffffff-0000-4000-8000-000000000006","role":"authenticated"}';
select is((select array[films_zichtbaar, kijklijst_zichtbaar] from public.profiel_van('els_prive')), array[true, true], 'F: vriend ziet alles van een privé profiel');
select is((select watch from public.films_van('els_prive')), true, 'F: met kijklijst');
select is((select count(*)::int from public.lijsten_van('els_prive')), 1, 'F: en de lijsten');
select ok((select to_jsonb(l) ? 'volg' and to_jsonb(l) ->> 'volg' is null from public.lijsten_van('els_prive') l), 'F: koos Els geen volgorde, dan is dat leeg');

-- ---------- pagina's: 2.500 films van D, in pagina's van 1.000 ----------
reset role;
insert into public.films (id, user_id, key, film_id, rating)
  select gen_random_uuid(), 'dddddddd-0000-4000-8000-000000000004', 'm' || (100000 + i), 100000 + i, 50 from generate_series(1, 2500) i;
set local role authenticated;
set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}';
select is((select count(*)::int from public.films_van('dirk_d')), 1000, 'pagina 1: 1.000 films');
select is((select count(*)::int from public.films_van('dirk_d', (select max(key) from public.films_van('dirk_d')))), 1000, 'pagina 2: de volgende 1.000');
select is((select count(*)::int from public.films_van('dirk_d', 'm102500')), 0, 'na de laatste: lege pagina');

-- ---------- niet ingelogd ----------
reset role;
set local role anon;
set local request.jwt.claims = '';
select throws_ok($$ select * from public.films_van('film_fan') $$, '42501', null, 'niet ingelogd: geen films');
select * from finish();
rollback;
