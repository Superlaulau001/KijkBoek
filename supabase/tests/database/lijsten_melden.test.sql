-- pgTAP-tests voor migratie 23 (review ronde 2, punt 22): lijsten van anderen melden.
-- Accounts: A = film_fan (openbaar, eigenaar van de lijsten), B = bob_kijkt (privé, met een lijst),
-- C, D, E = melders (profiel 30 dagen oud), F = beheerder.
-- Draaien: npm run db:test (op het testproject). Eén transactie met rollback: er blijft niets achter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@test.invalid'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@test.invalid'),
  ('cccccccc-0000-4000-8000-000000000003', 'c@test.invalid'),
  ('dddddddd-0000-4000-8000-000000000004', 'd@test.invalid'),
  ('eeeeeeee-0000-4000-8000-000000000005', 'e@test.invalid'),
  ('ffffffff-0000-4000-8000-000000000006', 'f@test.invalid');
insert into public.profielen (user_id, gebruikersnaam, weergavenaam, openbaar, code, created_at) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'film_fan', 'Anna', true, 'aaaa5555', now() - interval '30 days'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bob_kijkt', 'Bob', false, 'bbbb5555', now() - interval '30 days'),
  ('cccccccc-0000-4000-8000-000000000003', 'carla_c', 'Carla', true, 'cccc5555', now() - interval '30 days'),
  ('dddddddd-0000-4000-8000-000000000004', 'dirk_d', 'Dirk', true, 'dddd5555', now() - interval '30 days'),
  ('eeeeeeee-0000-4000-8000-000000000005', 'els_e', 'Els', true, 'eeee5555', now() - interval '30 days'),
  ('ffffffff-0000-4000-8000-000000000006', 'fien_f', 'Fien', true, 'ffff5555', now() - interval '30 days');
insert into intern.beheerders (user_id) values ('ffffffff-0000-4000-8000-000000000006');
insert into public.lijsten (id, user_id, name, items) values
  ('a1000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'Gemene lijst',
   '[{"id": 550, "at": 1}, {"id": 100000000001, "at": 2, "t": "Mijn rare film"}]'),
  ('a1000000-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000001', 'Gewone lijst', '[]'),
  ('b1000000-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002', 'Prive lijst', '[]');
-- A en C zijn vrienden (voor de activiteit)
insert into public.vriendschappen (a, b, aangevraagd_door, status, geaccepteerd_at) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-000000000001', 'vrienden', now());

select ok(intern.lijst_tekst('a1000000-0000-4000-8000-000000000001') = 'Gemene lijst · Mijn rare film', 'tekst: naam en eigen titels');
select ok(not has_function_privilege('authenticated', 'intern.lijst_tekst(uuid)', 'execute'), 'lijst_tekst alleen intern');

-- ---------- melden ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"cccccccc-0000-4000-8000-000000000003","role":"authenticated"}';
select ok(public.meld('lijst', 'a1000000-0000-4000-8000-000000000001', 'haat'), 'C meldt de lijst van A (openbaar)');
select is(public.meld('lijst', 'a1000000-0000-4000-8000-000000000001', 'haat'), false, 'nog eens: niet dubbel');
select throws_ok($$ select public.meld('lijst', 'b1000000-0000-4000-8000-000000000001', 'spam') $$, 'P0001', 'niet-gevonden', 'een lijst van een privé profiel (geen vriend): niet te melden');
select throws_ok($$ select public.meld('lijst', 'c1000000-0000-4000-8000-000000000009', 'spam') $$, 'P0001', 'niet-gevonden', 'onbekende lijst');
select throws_ok($$ select public.meld('lijst', 'geen-uuid', 'spam') $$, 'P0001', 'ongeldig', 'geen id');
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select throws_ok($$ select public.meld('lijst', 'a1000000-0000-4000-8000-000000000002', 'spam') $$, 'P0001', 'jezelf', 'je eigen lijst niet');
reset role;
select is((select inhoud from intern.meldingen where soort = 'lijst'), 'Gemene lijst · Mijn rare film', 'de kopie bij de melding');
select is((select doel_user from intern.meldingen where soort = 'lijst'), 'aaaaaaaa-0000-4000-8000-000000000001'::uuid, 'eigenaar bewaard');
update public.lijsten set name = 'Nu netjes' where id = 'a1000000-0000-4000-8000-000000000001';

-- ---------- beheer ziet hem ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"ffffffff-0000-4000-8000-000000000006","role":"authenticated"}';
select is((select gemeld from public.open_meldingen() where soort = 'lijst'), 'Gemene lijst · Mijn rare film', 'beheer: wat er gemeld is');
select is((select inhoud from public.open_meldingen() where soort = 'lijst'), 'Nu netjes · Mijn rare film', 'beheer: wat er nu staat');

-- ---------- 3 melders: verborgen ----------
set local request.jwt.claims = '{"sub":"dddddddd-0000-4000-8000-000000000004","role":"authenticated"}';
select ok(public.meld('lijst', 'a1000000-0000-4000-8000-000000000001', 'spam'), 'D meldt');
set local request.jwt.claims = '{"sub":"eeeeeeee-0000-4000-8000-000000000005","role":"authenticated"}';
select ok(public.meld('lijst', 'a1000000-0000-4000-8000-000000000001', 'spam'), 'E meldt');
reset role;
select is((select reden from intern.verborgen where soort = 'lijst'), 'automatisch', 'na 3 melders automatisch verborgen');
set local role authenticated;
select is((select count(*)::int from public.lijsten_van('film_fan')), 1, 'E ziet alleen nog de gewone lijst');
set local request.jwt.claims = '{"sub":"cccccccc-0000-4000-8000-000000000003","role":"authenticated"}';
select is((select count(*)::int from public.activiteit() where soort = 'lijst'), 1, 'vriend C: de verborgen lijst niet in de activiteit');
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.lijsten_van('film_fan')), 2, 'A ziet zijn eigen lijst nog');

-- ---------- beheer: laten staan of terugzetten ----------
set local request.jwt.claims = '{"sub":"ffffffff-0000-4000-8000-000000000006","role":"authenticated"}';
select ok((select verborgen from public.open_meldingen() where soort = 'lijst'), 'beheer ziet dat hij verborgen is');
select lives_ok($$ select public.handel_af('lijst', 'a1000000-0000-4000-8000-000000000001', 'terugzetten') $$, 'beheer zet hem terug');
set local request.jwt.claims = '{"sub":"eeeeeeee-0000-4000-8000-000000000005","role":"authenticated"}';
select is((select count(*)::int from public.lijsten_van('film_fan')), 2, 'weer zichtbaar');

-- ---------- mijn_moderatie en opruimen ----------
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select is((select count(*)::int from jsonb_array_elements(public.mijn_moderatie()->'meldingen_over_jou') x where x->>'soort' = 'lijst'), 3,
  'A ziet in zijn download de meldingen over zijn lijst');
reset role;
insert into intern.verborgen (soort, doel, doel_user, reden) values
  ('lijst', 'a1000000-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000001', 'beheer');
delete from public.lijsten where id = 'a1000000-0000-4000-8000-000000000002';
delete from intern.verborgen v where v.soort = 'lijst' and not exists (select 1 from public.lijsten l where l.id::text = v.doel);
select is((select count(*)::int from intern.verborgen where soort = 'lijst'), 0, 'opruimen: lijst weg = niet meer verborgen');
select ok((select command from cron.job where jobname = 'kijkboek-meldingen') like '%soort = ''lijst''%', 'de opruimtaak kent lijsten');

select * from finish();
rollback;
