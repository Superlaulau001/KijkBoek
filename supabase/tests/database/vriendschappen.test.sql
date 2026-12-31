-- pgTAP-tests voor migratie 9 (blok S2, vriendschappen en blokkades): verzoek op naam en code, accepteren, weigeren,
-- ontvrienden, blokkeren in beide richtingen (zoeken, verzoeken), de ander merkt niets van een blokkade, vangnet
-- (1.000 per dag, 500 open; code telt niet mee), alleen je eigen rijen lezen, account weg = alles weg.
-- Accounts: A = film_fan, B = bob_kijkt, C = carla_c (door A geblokkeerd), D = dirk_d, E zonder profiel, F = fien_f.
-- Draaien: npm run db:test (op het testproject). Eén transactie met rollback: er blijft niets achter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(69);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@test.invalid'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@test.invalid'),
  ('cccccccc-0000-4000-8000-000000000003', 'c@test.invalid'),
  ('dddddddd-0000-4000-8000-000000000004', 'd@test.invalid'),
  ('eeeeeeee-0000-4000-8000-000000000005', 'e@test.invalid'),
  ('ffffffff-0000-4000-8000-000000000006', 'f@test.invalid');
insert into public.profielen (user_id, gebruikersnaam, weergavenaam, code) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'film_fan', 'Anna', 'aaaa2222'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bob_kijkt', 'Bob', 'bbbb2222'),
  ('cccccccc-0000-4000-8000-000000000003', 'carla_c', 'Carla', 'cccc2222'),
  ('dddddddd-0000-4000-8000-000000000004', 'dirk_d', 'Dirk', 'dddd2222'),
  ('ffffffff-0000-4000-8000-000000000006', 'fien_f', 'Fien', 'ffff2222');

-- ---------- structuur en rechten ----------
select has_table('public', 'vriendschappen', 'tabel vriendschappen');
select has_table('public', 'blokkades', 'tabel blokkades');
select has_table('intern', 'verzoek_teller', 'tabel verzoek_teller (in intern, niet via de API)');
select ok((select bool_and(relrowsecurity) from pg_class where oid in
  ('public.vriendschappen'::regclass, 'public.blokkades'::regclass, 'intern.verzoek_teller'::regclass)), 'RLS staat aan op alle drie');
select ok(not has_table_privilege('anon', 'public.vriendschappen', 'select'), 'anon kan geen vriendschappen lezen');
select ok(not has_table_privilege('anon', 'public.blokkades', 'select'), 'anon kan geen blokkades lezen');
select ok(not has_table_privilege('authenticated', 'public.vriendschappen', 'insert,update,delete'), 'vriendschappen alleen via functies');
select ok(not has_table_privilege('authenticated', 'public.blokkades', 'insert,update,delete'), 'blokkades alleen via functies');
select ok(not has_table_privilege('authenticated', 'intern.verzoek_teller', 'select'), 'teller is niet te lezen');
select ok(not has_function_privilege('anon', 'public.vraag_vriend(text, text)', 'execute'), 'anon mag geen verzoek sturen');
select ok(not has_function_privilege('anon', 'public.vrienden()', 'execute'), 'anon mag geen vriendenlijst');
select ok(not has_function_privilege('anon', 'public.blokkeer(text)', 'execute'), 'anon mag niet blokkeren');
select ok(not has_function_privilege('authenticated', 'intern.blokkade_tussen(uuid, uuid)', 'execute'), 'blokkade_tussen alleen intern');
select ok(not has_function_privilege('authenticated', 'intern.id_van(text)', 'execute'), 'id_van alleen intern');

-- ---------- A blokkeert C ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select is(public.blokkeer('@Carla_C'), true, 'A blokkeert C (met @ en hoofdletters)');
select lives_ok($$ select public.blokkeer('carla_c') $$, 'A: nog eens blokkeren is geen fout');
select is((select count(*)::int from public.blokkades), 1, 'A ziet zijn eigen blokkade');
select is((select array_agg(gebruikersnaam) from public.geblokkeerden()), array['carla_c'], 'A: geblokkeerden() toont C');
select is((select count(*)::int from public.zoek_profiel('carla')), 0, 'A vindt C niet meer');
select throws_ok($$ select * from public.vraag_vriend('carla_c') $$, 'P0001', 'geblokkeerd', 'A: geen verzoek aan wie je blokkeert');
select throws_ok($$ select public.blokkeer('film_fan') $$, 'P0001', 'jezelf', 'A: jezelf blokkeren kan niet');
select throws_ok($$ select public.blokkeer('bestaat_niet') $$, 'P0001', 'niet-gevonden', 'A: onbekende naam blokkeren');

-- ---------- C merkt niets ----------
set local request.jwt.claims = '{"sub":"cccccccc-0000-4000-8000-000000000003","role":"authenticated"}';
select is((select count(*)::int from public.blokkades), 0, 'C ziet niet dat hij geblokkeerd is');
select is((select count(*)::int from public.geblokkeerden()), 0, 'C: geblokkeerden() is leeg');
select is((select count(*)::int from public.zoek_profiel('film')), 0, 'C vindt A niet (andere richting)');
select throws_ok($$ select * from public.vraag_vriend('film_fan') $$, 'P0001', 'niet-gevonden', 'C: verzoek aan A = niet-gevonden (geen hint)');
select throws_ok($$ select * from public.vraag_vriend(code => 'AAAA-2222') $$, 'P0001', 'niet-gevonden', 'C: ook niet via de code van A');
select is(public.deblokkeer('film_fan'), false, 'C kan de blokkade van A niet opheffen');
select throws_ok($$ insert into public.vriendschappen (a, b, aangevraagd_door, status, geaccepteerd_at)
  values ('aaaaaaaa-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000003', 'cccccccc-0000-4000-8000-000000000003', 'vrienden', now()) $$,
  '42501', null, 'C kan zichzelf niet rechtstreeks bevriend maken');

-- ---------- A vraagt B ----------
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select is((select status from public.vraag_vriend('bob_kijkt')), 'verstuurd', 'A stuurt B een verzoek');
select is((select weergavenaam from public.vraag_vriend(naam => 'bob_kijkt')), 'Bob', 'A: nog eens vragen = zelfde verzoek, met naam');
select throws_ok($$ select * from public.vraag_vriend('film_fan') $$, 'P0001', 'jezelf', 'A: jezelf vragen kan niet');
select throws_ok($$ select * from public.vraag_vriend('bestaat_niet') $$, 'P0001', 'niet-gevonden', 'A: onbekende naam');
select throws_ok($$ select * from public.vraag_vriend() $$, 'P0001', 'naam-of-code', 'A: naam of code nodig');
select throws_ok($$ select * from public.vraag_vriend('bob_kijkt', 'bbbb2222') $$, 'P0001', 'naam-of-code', 'A: niet allebei');
select is((select array_agg(gebruikersnaam || ':' || status) from public.vrienden()), array['bob_kijkt:verstuurd'], 'A: vrienden() toont het verzoek als verstuurd');
select throws_ok($$ select public.accepteer_vriend('bob_kijkt') $$, 'P0001', 'geen-verzoek', 'A kan zijn eigen verzoek niet accepteren');

-- ---------- B accepteert ----------
set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}';
select is((select array_agg(gebruikersnaam || ':' || status) from public.vrienden()), array['film_fan:binnen'], 'B: verzoek van A is binnengekomen');
select is((select count(*)::int from public.vriendschappen), 1, 'B ziet de rij van A en B');
select is(public.accepteer_vriend('film_fan'), true, 'B accepteert');
select is((select status from public.vrienden()), 'vrienden', 'B: nu vrienden');
select is((select count(*)::int from public.zoek_profiel('carla')), 1, 'B vindt C gewoon (de blokkade is van A)');

set local request.jwt.claims = '{"sub":"cccccccc-0000-4000-8000-000000000003","role":"authenticated"}';
select is((select count(*)::int from public.vriendschappen), 0, 'C ziet de vriendschap van A en B niet');

-- ---------- verzoek via code, en wederzijds = meteen vrienden ----------
set local request.jwt.claims = '{"sub":"dddddddd-0000-4000-8000-000000000004","role":"authenticated"}';
select is((select gebruikersnaam || ':' || status from public.vraag_vriend(code => ' AAAA 2222 ')), 'film_fan:verstuurd', 'D vraagt A via de code (spaties en hoofdletters mogen)');
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select is((select status from public.vraag_vriend('dirk_d')), 'vrienden', 'A vraagt D terug: meteen vrienden');
select is(public.verwijder_vriend('dirk_d'), true, 'A ontvriendt D');
select is(public.verwijder_vriend('dirk_d'), false, 'A: nog eens ontvrienden doet niets');

-- ---------- E zonder profiel ----------
set local request.jwt.claims = '{"sub":"eeeeeeee-0000-4000-8000-000000000005","role":"authenticated"}';
select throws_ok($$ select * from public.vraag_vriend('film_fan') $$, 'P0001', 'geen-profiel', 'E: zonder profiel geen verzoek');
select is((select count(*)::int from public.vrienden()), 0, 'E: lege vriendenlijst');

-- ---------- blokkeren haalt de vriendschap weg ----------
set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}';
select is(public.blokkeer('film_fan'), true, 'B blokkeert A');
select is((select count(*)::int from public.vrienden()), 0, 'B: vriendschap met A is weg');
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.vriendschappen), 0, 'A: vriendschap met B is ook voor A weg');
select is((select count(*)::int from public.zoek_profiel('bob')), 0, 'A vindt B niet meer');
set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}';
select is(public.deblokkeer('film_fan'), true, 'B deblokkeert A');
select is((select count(*)::int from public.vrienden()), 0, 'B: na deblokkeren geen vrienden meer (opnieuw vragen)');
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.zoek_profiel('bob')), 1, 'A vindt B weer');

-- ---------- vangnet ----------
reset role;
select is((select aantal from intern.verzoek_teller where user_id = 'aaaaaaaa-0000-4000-8000-000000000001'), 1,
  'A: alleen het eerste verzoek telde (dubbel, geblokkeerd en terugvragen niet)');
select is(coalesce((select aantal from intern.verzoek_teller where user_id = 'dddddddd-0000-4000-8000-000000000004'), 0), 0,
  'D: verzoek via code telt niet mee');
insert into intern.verzoek_teller (user_id, dag, aantal) values ('bbbbbbbb-0000-4000-8000-000000000002', (now() at time zone 'UTC')::date, 1000)
  on conflict (user_id) do update set aantal = excluded.aantal;
set local role authenticated;
set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}';
select throws_ok($$ select * from public.vraag_vriend('dirk_d') $$, 'P0001', 'te-veel-vandaag', 'B: na 1.000 verzoeken vandaag niet meer');
select is((select status from public.vraag_vriend(code => 'dddd2222')), 'verstuurd', 'B: via een code kan het nog wel');
reset role;
update intern.verzoek_teller set dag = dag - 1 where user_id = 'bbbbbbbb-0000-4000-8000-000000000002';
set local role authenticated;
select is((select status from public.vraag_vriend('carla_c')), 'verstuurd', 'B: een nieuwe dag, weer verzoeken');
reset role;
select is((select aantal from intern.verzoek_teller where user_id = 'bbbbbbbb-0000-4000-8000-000000000002'), 1, 'B: teller begint opnieuw');
-- 499 open verzoeken van B erbij (samen met carla_c 500; dat via de code van D telt niet mee)
insert into auth.users (id, email) select gen_random_uuid(), 'n' || i || '@test.invalid' from generate_series(1, 499) i;
insert into public.vriendschappen (a, b, aangevraagd_door)
  select least(u.id, 'bbbbbbbb-0000-4000-8000-000000000002'), greatest(u.id, 'bbbbbbbb-0000-4000-8000-000000000002'), 'bbbbbbbb-0000-4000-8000-000000000002'
  from auth.users u where u.email like 'n%@test.invalid';
set local role authenticated;
select throws_ok($$ select * from public.vraag_vriend('fien_f') $$, 'P0001', 'te-veel-open', 'B: bij 500 open verzoeken geen nieuwe');
select is((select status from public.vraag_vriend(code => 'ffff2222')), 'verstuurd', 'B: via een code kan het nog wel');

-- ---------- veiligheid: een blokkade wint altijd ----------
reset role;
insert into public.vriendschappen (a, b, aangevraagd_door, status, geaccepteerd_at)
  values ('aaaaaaaa-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000003', 'cccccccc-0000-4000-8000-000000000003', 'vrienden', now());
set local role authenticated;
set local request.jwt.claims = '{"sub":"cccccccc-0000-4000-8000-000000000003","role":"authenticated"}';
select is((select count(*)::int from public.vrienden() where gebruikersnaam = 'film_fan'), 0,
  'C: ook een (onmogelijke) vriendschap naast een blokkade toont vrienden() niet');

-- ---------- niet ingelogd en account weg ----------
reset role;
set local role anon;
set local request.jwt.claims = '';
select throws_ok($$ select * from public.vrienden() $$, '42501', null, 'niet ingelogd: geen vriendenlijst');
reset role;
delete from auth.users where id = 'bbbbbbbb-0000-4000-8000-000000000002';
select is((select count(*)::int from public.vriendschappen
           where 'bbbbbbbb-0000-4000-8000-000000000002' in (a, b, aangevraagd_door)), 0, 'account weg = vriendschappen en verzoeken weg');
select is((select count(*)::int from intern.verzoek_teller where user_id = 'bbbbbbbb-0000-4000-8000-000000000002'), 0, 'account weg = teller weg');
delete from auth.users where id = 'aaaaaaaa-0000-4000-8000-000000000001';
select is((select count(*)::int from public.blokkades
           where 'aaaaaaaa-0000-4000-8000-000000000001' in (blokker, geblokkeerd)), 0, 'account weg = blokkades weg');
select * from finish();
rollback;
