-- pgTAP-tests voor migratie 11 (blok S4, openbare reviews): kolom openbaar (standaard privé), sync die een ontbrekende
-- openbaar met rust laat, reviews_van_film (vrienden eerst, dan anderen; geblokkeerd, zonder profiel, privé-tekst, leeg,
-- verwijderd, je eigen en eigen films nooit; ook van een privé profiel), pagina's bij gelijke tijden, films_van met tekst.
-- Accounts: A = film_fan, B = bob_kijkt (kijkt; vriend van A; blokkeert C), C = carla_c, D = dirk_d, E = els_prive
-- (privé), G zonder profiel.
-- Draaien: npm run db:test (op het testproject). Eén transactie met rollback: er blijft niets achter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(33);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@test.invalid'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@test.invalid'),
  ('cccccccc-0000-4000-8000-000000000003', 'c@test.invalid'),
  ('dddddddd-0000-4000-8000-000000000004', 'd@test.invalid'),
  ('eeeeeeee-0000-4000-8000-000000000005', 'e@test.invalid'),
  ('99999999-0000-4000-8000-000000000009', 'g@test.invalid');
insert into public.profielen (user_id, gebruikersnaam, weergavenaam, openbaar, code) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'film_fan', 'Anna', true, 'aaaa2222'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bob_kijkt', 'Bob', true, 'bbbb2222'),
  ('cccccccc-0000-4000-8000-000000000003', 'carla_c', 'Carla', true, 'cccc2222'),
  ('dddddddd-0000-4000-8000-000000000004', 'dirk_d', 'Dirk', true, 'dddd2222'),
  ('eeeeeeee-0000-4000-8000-000000000005', 'els_prive', 'Els', false, 'eeee2222');
insert into public.vriendschappen (a, b, aangevraagd_door, status, geaccepteerd_at) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000001', 'vrienden', now());
insert into public.blokkades (blokker, geblokkeerd) values ('bbbbbbbb-0000-4000-8000-000000000002', 'cccccccc-0000-4000-8000-000000000003');
insert into public.films (id, user_id, key, film_id, rating) values
  (gen_random_uuid(), 'aaaaaaaa-0000-4000-8000-000000000001', 'm10', 10, 80);
insert into public.kijkbeurten (id, user_id, film_key, d, r, rev, at, openbaar, deleted_at, created_at) values
  ('a0000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'm10', '2026-12-01', 80, 'Mooi', 1, true, null, '2026-12-01 10:00+00'),
  ('a0000000-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000001', 'm10', '2026-12-02', 60, 'geheim', 2, false, null, '2026-12-02 10:00+00'),
  ('a0000000-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-000000000001', 'm10', '2026-12-03', 70, '', 3, true, null, '2026-12-03 10:00+00'),
  ('a0000000-0000-4000-8000-000000000004', 'aaaaaaaa-0000-4000-8000-000000000001', 'm10', '2026-12-04', 70, 'weg', 4, true, now(), '2026-12-04 10:00+00'),
  ('b0000000-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002', 'm10', '2026-12-05', 90, 'Van Bob', 5, true, null, '2026-12-05 10:00+00'),
  ('c0000000-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000003', 'm10', '2026-12-05', 20, 'Van Carla', 6, true, null, '2026-12-05 11:00+00'),
  ('d0000000-0000-4000-8000-000000000001', 'dddddddd-0000-4000-8000-000000000004', 'm10', '2026-12-06', 50, 'Dirk 1', 7, true, null, '2026-12-06 10:00+00'),
  ('d0000000-0000-4000-8000-000000000002', 'dddddddd-0000-4000-8000-000000000004', 'm10', '2026-12-06', 50, 'Dirk 2', 8, true, null, '2026-12-06 10:00+00'),
  ('d0000000-0000-4000-8000-000000000003', 'dddddddd-0000-4000-8000-000000000004', 'm10', '2026-12-06', 50, 'Dirk 3', 9, true, null, '2026-12-06 10:00+00'),
  ('e0000000-0000-4000-8000-000000000001', 'eeeeeeee-0000-4000-8000-000000000005', 'm10', '2026-12-01', 100, 'Van Els', 10, true, null, '2026-11-30 10:00+00'),
  ('90000000-0000-4000-8000-000000000001', '99999999-0000-4000-8000-000000000009', 'm10', '2026-12-01', 30, 'Zonder profiel', 11, true, null, '2026-12-07 10:00+00'),
  ('d0000000-0000-4000-8000-000000000004', 'dddddddd-0000-4000-8000-000000000004', 'm200000000001', '2026-12-01', 50, 'Eigen film', 12, true, null, now());

-- ---------- structuur en rechten ----------
select has_column('public', 'kijkbeurten', 'openbaar', 'kolom openbaar');
select col_default_is('public', 'kijkbeurten', 'openbaar', 'false', 'standaard privé');
select col_not_null('public', 'kijkbeurten', 'openbaar', 'openbaar is nooit leeg');
select ok(not has_function_privilege('anon', 'public.reviews_van_film(text, boolean, timestamptz, uuid, int)', 'execute'), 'anon mag geen reviews lezen');
select ok(has_function_privilege('authenticated', 'public.reviews_van_film(text, boolean, timestamptz, uuid, int)', 'execute'), 'ingelogd mag reviews lezen');

-- ---------- sync: openbaar ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select is((select openbaar from public.sync_kijkbeurten('[{"id":"a1000000-0000-4000-8000-000000000001","film_key":"m10","d":"2026-12-10","r":80,"rev":"nieuw"}]')),
  false, 'sync zonder openbaar (oudere app): privé');
select is((select openbaar from public.sync_kijkbeurten('[{"id":"a1000000-0000-4000-8000-000000000002","film_key":"m10","rev":"open","openbaar":true}]')),
  true, 'sync met openbaar: openbaar');
select is((select openbaar from public.sync_kijkbeurten('[{"id":"a1000000-0000-4000-8000-000000000002","film_key":"m10","rev":"open, gewijzigd"}]')),
  true, 'opnieuw zonder openbaar (oudere app): de waarde blijft staan');
select is((select openbaar from public.sync_kijkbeurten('[{"id":"a1000000-0000-4000-8000-000000000002","film_key":"m10","rev":"open","openbaar":false}]')),
  false, 'met openbaar false: weer privé');
select is((select array[openbaar::text, r::text] from public.sync_kijkbeurten('[{"id":"a1000000-0000-4000-8000-000000000002","film_key":"m10","rev":"open","r":90,"openbaar":true}]')),
  array['false', '90'], 'een toestel dat nog niet weet dat hij privé is: het cijfer komt aan, de review blijft privé');
select is((select openbaar from public.sync_kijkbeurten('[{"id":"a1000000-0000-4000-8000-000000000002","film_key":"m10","rev":"open","openbaar":true,"openbaar_zelf":true}]')),
  true, 'zelf openbaar gekozen: openbaar');
select is((select openbaar from public.sync_kijkbeurten('[{"id":"a1000000-0000-4000-8000-000000000002","film_key":"m10","rev":"open","openbaar":false}]')),
  false, 'privé telt altijd, ook van een oudere app');
select is((select count(*)::int from public.sync_kijkbeurten('[{"id":"a1000000-0000-4000-8000-000000000003","film_key":"m10","openbaar":true},{"id":"a1000000-0000-4000-8000-000000000004","film_key":"m10"}]')),
  2, 'meer rijen in één keer');
select is((select array_agg(openbaar order by id) from public.kijkbeurten where id in ('a1000000-0000-4000-8000-000000000003', 'a1000000-0000-4000-8000-000000000004')),
  array[true, false], 'elke rij zijn eigen openbaar');
-- de sync-rijen van A weer weg, zodat de reviews hieronder kloppen
reset role;
delete from public.kijkbeurten where id::text like 'a1000000%';

-- ---------- B kijkt onder film m10 ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}';
select is((select array_agg(rev) from public.reviews_van_film('m10', true)), array['Mooi'], 'B, van vrienden: de openbare review van A (niet privé, leeg of verwijderd)');
select is((select array_agg(rev order by created_at desc, id desc) from public.reviews_van_film('m10', false)),
  array['Dirk 3', 'Dirk 2', 'Dirk 1', 'Van Els'], 'B, van anderen: D en E (privé profiel), nieuwste eerst; niet C (geblokkeerd), G (geen profiel) of zichzelf');
select is((select gebruikersnaam || ':' || weergavenaam || ':' || r || ':' || d from public.reviews_van_film('m10', true)), 'film_fan:Anna:80:2026-12-01',
  'B: naam, weergavenaam, cijfer en datum');
select is((select count(*)::int from public.reviews_van_film('m10', false, null, null, 2)), 2, 'pagina 1: 2 reviews');
select is((select array_agg(rev) from public.reviews_van_film('m10', false, '2026-12-06 10:00+00', 'd0000000-0000-4000-8000-000000000002', 2)),
  array['Dirk 1', 'Van Els'], 'pagina 2 na Dirk 2: ook bij precies dezelfde tijd niets dubbel en niets overgeslagen');
select is((select count(*)::int from public.reviews_van_film('m10', false, '2026-11-30 10:00+00', 'e0000000-0000-4000-8000-000000000001')), 0, 'na de laatste: lege pagina');
select is((select count(*)::int from public.reviews_van_film('m10', false, null, null, 0)), 1, 'aantal minstens 1');
select is((select count(*)::int from public.reviews_van_film('m200000000001', false)), 0, 'eigen films: geen reviews onder (het id is per persoon)');
select is((select count(*)::int from public.reviews_van_film('m10; drop', false)), 0, 'rare film_key: niets');
select ok((select bool_and(kb ? 'rev' = (kb->>'rev' = 'Mooi')) from public.films_van('film_fan') f, jsonb_array_elements(f.kijkbeurten) kb),
  'B: films_van toont alleen de tekst van de openbare review');
select ok(not exists (select 1 from public.films_van('film_fan') f where f.kijkbeurten::text like '%geheim%'), 'B: nooit de tekst van een privé review');

-- ---------- C, door B geblokkeerd ----------
set local request.jwt.claims = '{"sub":"cccccccc-0000-4000-8000-000000000003","role":"authenticated"}';
select ok(not exists (select 1 from public.reviews_van_film('m10', false) where gebruikersnaam = 'bob_kijkt'), 'C ziet de review van B niet (blokkade de andere kant op)');
select ok(exists (select 1 from public.reviews_van_film('m10', false) where gebruikersnaam = 'film_fan'), 'C ziet die van A wel');

-- ---------- D, een vreemde ----------
set local request.jwt.claims = '{"sub":"dddddddd-0000-4000-8000-000000000004","role":"authenticated"}';
select is((select count(*)::int from public.reviews_van_film('m10', true)), 0, 'D heeft geen vrienden: niets bij vrienden');
select is((select array_agg(gebruikersnaam order by gebruikersnaam) from public.reviews_van_film('m10', false)),
  array['bob_kijkt', 'carla_c', 'els_prive', 'film_fan'], 'D ziet de reviews van A, B, C en E, niet zijn eigen');

-- ---------- G zonder profiel kan wel lezen ----------
set local request.jwt.claims = '{"sub":"99999999-0000-4000-8000-000000000009","role":"authenticated"}';
select is((select count(*)::int from public.reviews_van_film('m10', false)), 7, 'zonder profiel kun je reviews lezen (alle 7 met profiel)');

-- ---------- niet ingelogd en de index ----------
reset role;
select ok(exists (select 1 from pg_indexes where indexname = 'kijkbeurten_reviews'), 'index voor reviews per film');
set local role anon;
set local request.jwt.claims = '';
select throws_ok($$ select * from public.reviews_van_film('m10', false) $$, '42501', null, 'niet ingelogd: geen reviews');
reset role;
select is((select count(*)::int from public.kijkbeurten where openbaar and user_id = 'aaaaaaaa-0000-4000-8000-000000000001'), 3,
  'controle: de testgegevens van A zijn niet veranderd');
select * from finish();
rollback;
