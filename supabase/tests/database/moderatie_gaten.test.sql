-- pgTAP-tests voor migratie 17 (review ronde 2, stap 1): een verborgen profiel blijft verborgen (ook als de eigenaar
-- zelf wijzigt), schorsing telt mee bij vriendschapsverzoeken, geen reviews uit de toekomst bovenaan, reviews van
-- vrienden vanaf je vriendenlijst, twee keer verbergen geeft geen fout, en verse accounts verbergen niets automatisch.
-- Accounts: A = film_fan, B = bob_kijkt (vriend van C), C = carla_c, D = dirk_d, E = els_e (allemaal een maand oud),
-- N1–N3 = nieuw_1..3 (vandaag gemaakt), F = fien_f (beheerder).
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
  ('ffffffff-0000-4000-8000-000000000006', 'f@test.invalid'),
  ('11111111-0000-4000-8000-000000000011', 'n1@test.invalid'),
  ('11111111-0000-4000-8000-000000000012', 'n2@test.invalid'),
  ('11111111-0000-4000-8000-000000000013', 'n3@test.invalid');
insert into public.profielen (user_id, gebruikersnaam, weergavenaam, bio, openbaar, code, created_at) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'film_fan', 'Anna', 'Ik kijk alles', true, 'aaaa5555', now() - interval '30 days'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bob_kijkt', 'Bob', null, true, 'bbbb5555', now() - interval '30 days'),
  ('cccccccc-0000-4000-8000-000000000003', 'carla_c', 'Carla', null, true, 'cccc5555', now() - interval '30 days'),
  ('dddddddd-0000-4000-8000-000000000004', 'dirk_d', 'Dirk', null, true, 'dddd5555', now() - interval '30 days'),
  ('eeeeeeee-0000-4000-8000-000000000005', 'els_e', 'Els', null, true, 'eeee5555', now() - interval '30 days'),
  ('ffffffff-0000-4000-8000-000000000006', 'fien_f', 'Fien', null, true, 'ffff5555', now() - interval '30 days'),
  ('11111111-0000-4000-8000-000000000011', 'nieuw_1', 'Nieuw', null, true, 'nnnn5552', now()),
  ('11111111-0000-4000-8000-000000000012', 'nieuw_2', 'Nieuw', null, true, 'nnnn5553', now()),
  ('11111111-0000-4000-8000-000000000013', 'nieuw_3', 'Nieuw', null, true, 'nnnn5554', now());
insert into intern.beheerders (user_id) values ('ffffffff-0000-4000-8000-000000000006');
insert into public.vriendschappen (a, b, aangevraagd_door, status, geaccepteerd_at) values
  ('bbbbbbbb-0000-4000-8000-000000000002', 'cccccccc-0000-4000-8000-000000000003', 'bbbbbbbb-0000-4000-8000-000000000002', 'vrienden', now());
-- een open verzoek van E aan D en van D aan A (van vóór de schorsing)
insert into public.vriendschappen (a, b, aangevraagd_door) values
  ('dddddddd-0000-4000-8000-000000000004', 'eeeeeeee-0000-4000-8000-000000000005', 'eeeeeeee-0000-4000-8000-000000000005'),
  ('aaaaaaaa-0000-4000-8000-000000000001', 'dddddddd-0000-4000-8000-000000000004', 'dddddddd-0000-4000-8000-000000000004');
insert into public.films (id, user_id, key, film_id, rating) values
  (gen_random_uuid(), 'bbbbbbbb-0000-4000-8000-000000000002', 'm20', 20, 80),
  (gen_random_uuid(), 'dddddddd-0000-4000-8000-000000000004', 'm20', 20, 60),
  (gen_random_uuid(), 'eeeeeeee-0000-4000-8000-000000000005', 'm20', 20, 100);
insert into public.kijkbeurten (id, user_id, film_key, d, r, rev, at, openbaar, created_at) values
  ('b2000000-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002', 'm20', '2026-12-01', 80, 'Van een vriend', 1, true, now() - interval '2 hours'),
  ('d2000000-0000-4000-8000-000000000001', 'dddddddd-0000-4000-8000-000000000004', 'm20', '2026-12-01', 60, 'Gewoon', 1, true, now() - interval '1 hour'),
  ('e2000000-0000-4000-8000-000000000001', 'eeeeeeee-0000-4000-8000-000000000005', 'm20', '2026-12-01', 100, 'Altijd bovenaan', 1, true, '2099-01-01'),
  ('e2000000-0000-4000-8000-000000000002', 'eeeeeeee-0000-4000-8000-000000000005', 'm20', '2026-12-02', 100, 'Morgen al', 2, true, now() + interval '2 hours');

-- ---------- 15: verse accounts verbergen niets automatisch ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-0000-4000-8000-000000000011","role":"authenticated"}';
select ok(public.meld('profiel', 'film_fan', 'spam'), 'een nieuw account mag gewoon melden');
set local request.jwt.claims = '{"sub":"11111111-0000-4000-8000-000000000012","role":"authenticated"}';
select ok(public.meld('profiel', 'film_fan', 'spam'), 'een tweede nieuw account ook');
set local request.jwt.claims = '{"sub":"11111111-0000-4000-8000-000000000013","role":"authenticated"}';
select ok(public.meld('profiel', 'film_fan', 'spam'), 'en een derde');
set local request.jwt.claims = '{"sub":"cccccccc-0000-4000-8000-000000000003","role":"authenticated"}';
select is((select weergavenaam from public.profiel_van('film_fan')), 'Anna', 'drie nieuwe accounts verbergen het profiel niet');
select ok(public.meld('profiel', 'film_fan', 'haat'), 'C (een maand oud) meldt');
set local request.jwt.claims = '{"sub":"dddddddd-0000-4000-8000-000000000004","role":"authenticated"}';
select ok(public.meld('profiel', 'film_fan', 'haat'), 'D ook');
select is((select weergavenaam from public.profiel_van('film_fan')), 'Anna', 'twee oude melders: nog zichtbaar (nieuwe tellen niet mee)');
set local request.jwt.claims = '{"sub":"eeeeeeee-0000-4000-8000-000000000005","role":"authenticated"}';
select ok(public.meld('profiel', 'film_fan', 'haat'), 'E ook');
select is((select weergavenaam from public.profiel_van('film_fan')), 'film_fan', 'drie oude melders: het profiel is verborgen');

-- ---------- 1: de eigenaar kan een verborgen profiel niet zelf terugzetten ----------
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select throws_ok($$ update public.profielen set weergavenaam = 'Anna terug' where user_id = auth.uid() $$, 'P0001', 'verborgen',
  'naam wijzigen kan niet zolang het profiel verborgen is');
select throws_ok($$ update public.profielen set bio = 'Weer mijn bio' where user_id = auth.uid() $$, 'P0001', 'verborgen',
  'bio wijzigen ook niet');
select throws_ok($$ select public.wijzig_gebruikersnaam('anna_nieuw') $$, 'P0001', 'verborgen',
  'gebruikersnaam wijzigen ook niet');
select lives_ok($$ update public.profielen set openbaar = false where user_id = auth.uid() $$, 'openbaar/privé mag wel');
select is((select weergavenaam || '|' || coalesce(bio, '-') from public.profielen where user_id = auth.uid()), 'film_fan|-',
  'naam en bio blijven verborgen');
set local request.jwt.claims = '{"sub":"ffffffff-0000-4000-8000-000000000006","role":"authenticated"}';
select is(public.handel_af('profiel', 'aaaaaaaa-0000-4000-8000-000000000001', 'terugzetten'), 6, 'de beheerder zet het profiel terug');
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select is((select weergavenaam || '|' || bio from public.profielen where user_id = auth.uid()), 'Anna|Ik kijk alles',
  'terugzetten geeft de oude naam en bio');
select lives_ok($$ update public.profielen set weergavenaam = 'Anna B' where user_id = auth.uid() $$, 'daarna mag wijzigen weer');

-- ---------- 14: twee keer verbergen geeft geen fout en houdt de echte oude naam ----------
reset role;
select lives_ok($$ select intern.verberg('profiel', 'bbbbbbbb-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000002', 'automatisch') $$,
  'verbergen');
select lives_ok($$ select intern.verberg('profiel', 'bbbbbbbb-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000002', 'beheer') $$,
  'nog eens verbergen: geen fout');
select is((select oud->>'weergavenaam' || '|' || reden from intern.verborgen where soort = 'profiel' and doel = 'bbbbbbbb-0000-4000-8000-000000000002'),
  'Bob|beheer', 'de bewaarde naam is die van vóór het verbergen; een beheerder maakt er beheer van');
select intern.zet_terug('profiel', 'bbbbbbbb-0000-4000-8000-000000000002');

-- ---------- 2: schorsing telt mee bij vriendschapsverzoeken ----------
insert into intern.geschorst (user_id) values ('dddddddd-0000-4000-8000-000000000004');
set local role authenticated;
set local request.jwt.claims = '{"sub":"cccccccc-0000-4000-8000-000000000003","role":"authenticated"}';
select throws_ok($$ select * from public.vraag_vriend('dirk_d') $$, 'P0001', 'niet-gevonden', 'een geschorst account vind je niet op naam');
select throws_ok($$ select * from public.vraag_vriend(code => 'dddd5555') $$, 'P0001', 'niet-gevonden', 'en ook niet met zijn code');
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select throws_ok($$ select public.accepteer_vriend('dirk_d') $$, 'P0001', 'geen-verzoek', 'een verzoek van een geschorst account accepteer je niet');
set local request.jwt.claims = '{"sub":"dddddddd-0000-4000-8000-000000000004","role":"authenticated"}';
select throws_ok($$ select * from public.vraag_vriend('carla_c') $$, 'P0001', 'geschorst', 'een geschorst account stuurt geen verzoeken');
select throws_ok($$ select public.accepteer_vriend('els_e') $$, 'P0001', 'geschorst', 'en accepteert er ook geen');
reset role;
delete from intern.geschorst where user_id = 'dddddddd-0000-4000-8000-000000000004';
set local role authenticated;
set local request.jwt.claims = '{"sub":"cccccccc-0000-4000-8000-000000000003","role":"authenticated"}';
select is((select status from public.vraag_vriend('dirk_d')), 'verstuurd', 'na opheffen kan het weer');

-- ---------- 5 + 17: reviews onder een film ----------
select is((select array_agg(rev order by created_at desc) from public.reviews_van_film('m20', false)),
  array['Morgen al', 'Gewoon'], 'anderen: niets van meer dan een dag vooruit (2099 telt niet), wel van straks');
select is((select array_agg(rev) from public.reviews_van_film('m20', false, '2100-01-01'::timestamptz)),
  array['Morgen al', 'Gewoon'], 'ook niet bij bladeren met een moment in de toekomst');
select is((select array_agg(rev) from public.reviews_van_film('m20', false, now() - interval '30 minutes')),
  array['Gewoon'], 'gewoon verder bladeren werkt');
select is((select array_agg(rev) from public.reviews_van_film('m20', true)), array['Van een vriend'], 'vrienden: alleen die van je vriend');
reset role;
insert into public.blokkades (blokker, geblokkeerd) values ('cccccccc-0000-4000-8000-000000000003', 'bbbbbbbb-0000-4000-8000-000000000002');
set local role authenticated;
select is((select count(*)::int from public.reviews_van_film('m20', true)), 0, 'vrienden: niet bij een blokkade');
reset role;
delete from public.blokkades;
insert into intern.verborgen (soort, doel, doel_user, reden) values ('review', 'b2000000-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002', 'beheer');
set local role authenticated;
select is((select count(*)::int from public.reviews_van_film('m20', true)), 0, 'vrienden: niet als de review verborgen is');
set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}';
select is((select count(*)::int from public.reviews_van_film('m20', true)), 0, 'je eigen review staat niet bij je vrienden');

select * from finish();
rollback;
