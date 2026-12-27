-- pgTAP-tests voor migratie 42 (ontvangstbewijs: is een brok van de sync aangekomen?) en 43 (je vrienden als je zelf geschorst bent).
-- Draaien: node tools/db-lokaal.mjs <map> ontvangstbewijs; na akkoord npm run db:test. Eén transactie met rollback.
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@test.invalid'), ('bbbbbbbb-0000-4000-8000-000000000002', 'b@test.invalid'),
  ('cccccccc-0000-4000-8000-000000000003', 'c@test.invalid'), ('dddddddd-0000-4000-8000-000000000004', 'd@test.invalid');
create function pg_temp.t(n int) returns uuid language sql as $$ select ('70000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.b(n int) returns uuid language sql as $$ select ('80000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.film(o jsonb) returns jsonb language sql as $$
  select jsonb_build_array('{"id":"10000000-0000-4000-8000-000000000001","key":"m550","film_id":550,"na_wissen":""}'::jsonb || o) $$;

-- ---------- rechten ----------
select ok((select relrowsecurity from pg_class where oid = 'intern.aangekomen'::regclass)
  and not has_table_privilege('authenticated', 'intern.aangekomen', 'select') and not has_table_privilege('authenticated', 'intern.aangekomen', 'insert'), 'niemand kan rechtstreeks bij de tabel');
select ok(has_function_privilege('authenticated', 'public.laatste_bon(uuid)', 'execute') and not has_function_privilege('anon', 'public.laatste_bon(uuid)', 'execute'), 'opvragen: alleen ingelogd');

-- ---------- bewaren en opvragen ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select is(public.laatste_bon(pg_temp.t(1)), null, 'nog niets verstuurd: niets');
select lives_ok($$ select * from public.sync_films(pg_temp.film(jsonb_build_object('toestel', pg_temp.t(1), 'bon', pg_temp.b(1)))) $$, 'een brok met een bonnummer');
select is(public.laatste_bon(pg_temp.t(1)), pg_temp.b(1), 'is aangekomen');
select is((select extra from public.films), '{}'::jsonb, 'het nummer komt niet bij de film te staan');
select lives_ok($$ select * from public.sync_kijkbeurten(jsonb_build_array(jsonb_build_object('id', gen_random_uuid(), 'film_key', 'm550', 'na_wissen', '', 'toestel', pg_temp.t(1), 'bon', pg_temp.b(2)))) $$, 'een kijkbeurt');
select lives_ok($$ select * from public.sync_lijsten(jsonb_build_array(jsonb_build_object('id', gen_random_uuid(), 'name', 'X', 'na_wissen', '', 'toestel', pg_temp.t(2), 'bon', pg_temp.b(3)))) $$, 'een lijst van een ander toestel');
select is(array[public.laatste_bon(pg_temp.t(1)), public.laatste_bon(pg_temp.t(2))], array[pg_temp.b(2), pg_temp.b(3)], 'elk toestel heeft zijn eigen laatste nummer');
select lives_ok($$ select * from public.sync_voorkeuren(jsonb_build_array(jsonb_build_object('id', gen_random_uuid(), 'name', 'diensten', 'value', '[8]'::jsonb, 'na_wissen', '', 'toestel', pg_temp.t(2), 'bon', pg_temp.b(4)))) $$, 'een voorkeur');
select is(public.laatste_bon(pg_temp.t(2)), pg_temp.b(4), 'ook bij voorkeuren');

-- ---------- geweigerd = niet aangekomen ----------
select throws_ok($$ select * from public.sync_films(pg_temp.film(jsonb_build_object('rating', 999, 'toestel', pg_temp.t(1), 'bon', pg_temp.b(5)))) $$, '23514', null, 'een film die niet mag');
select is(public.laatste_bon(pg_temp.t(1)), pg_temp.b(2), 'dan telt zijn nummer ook niet');

-- ---------- een oudere app, en rommel ----------
select lives_ok($$ select * from public.sync_films('[{"id":"10000000-0000-4000-8000-000000000001","key":"m550","film_id":550}]') $$, 'zonder nummer: zoals eerst');
select lives_ok($$ select * from public.sync_films(pg_temp.film('{"toestel":"x","bon":"y"}')) $$, 'geen echt nummer: de film komt gewoon aan');
select lives_ok($$ select * from public.sync_films('[]') $$, 'geen rijen: geen fout');

-- ---------- van wie ----------
set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}';
select is(public.laatste_bon(pg_temp.t(1)), null, 'B ziet de nummers van A niet');

-- ---------- niet eindeloos ----------
do $$ begin
  for i in 1..40 loop perform public.sync_films(pg_temp.film(jsonb_build_object('id', '10000000-0000-4000-8000-0000000000b1', 'toestel', pg_temp.t(100 + i), 'bon', pg_temp.b(i)))); end loop;
end $$;
reset role;
select ok((select count(*) from intern.aangekomen where user_id = 'bbbbbbbb-0000-4000-8000-000000000002') <= 30, 'hooguit dertig toestellen per account');
update intern.aangekomen set at = now() - interval '91 days' where toestel = pg_temp.t(1);
do $$ begin execute (select command from cron.job where jobname = 'kijkboek-aangekomen'); end $$;
select is((select array_agg(toestel) from intern.aangekomen where user_id = 'aaaaaaaa-0000-4000-8000-000000000001'), array[pg_temp.t(2)], 'na 90 dagen weg');
delete from auth.users where id = 'aaaaaaaa-0000-4000-8000-000000000001';
select is((select count(*)::int from intern.aangekomen where user_id = 'aaaaaaaa-0000-4000-8000-000000000001'), 0, 'account weg: dit ook');

-- ---------- migratie 43: zelf geschorst ----------
insert into public.profielen (user_id, gebruikersnaam, weergavenaam, code) values
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bob_b', 'Bob', 'bbbbbbbb'), ('cccccccc-0000-4000-8000-000000000003', 'carla_c', 'Carla', 'cccccccc'), ('dddddddd-0000-4000-8000-000000000004', 'dirk_d', 'Dirk', 'dddddddd');
insert into public.vriendschappen (a, b, status, aangevraagd_door, geaccepteerd_at) values
  ('bbbbbbbb-0000-4000-8000-000000000002', 'cccccccc-0000-4000-8000-000000000003', 'vrienden', 'bbbbbbbb-0000-4000-8000-000000000002', now()),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'dddddddd-0000-4000-8000-000000000004', 'vrienden', 'bbbbbbbb-0000-4000-8000-000000000002', now());
insert into intern.geschorst (user_id) values ('bbbbbbbb-0000-4000-8000-000000000002');
set local role authenticated;
select is((select array_agg(gebruikersnaam order by gebruikersnaam) from public.vrienden()), array['carla_c', 'dirk_d'], 'zelf geschorst: je ziet nog wie je vrienden zijn (ook voor je download)');
set local request.jwt.claims = '{"sub":"cccccccc-0000-4000-8000-000000000003","role":"authenticated"}';
select is((select count(*)::int from public.vrienden()), 0, 'zij zien jou niet');
reset role;
insert into public.blokkades (blokker, geblokkeerd) values ('dddddddd-0000-4000-8000-000000000004', 'bbbbbbbb-0000-4000-8000-000000000002');
insert into intern.geschorst (user_id) values ('cccccccc-0000-4000-8000-000000000003');
set local role authenticated;
set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}';
select is((select count(*)::int from public.vrienden()), 0, 'wie jou blokkeerde, of zelf ook geschorst is, zie je niet');
reset role; delete from intern.geschorst;
set local role authenticated;
select is((select array_agg(gebruikersnaam) from public.vrienden()), array['carla_c'], 'schorsing voorbij: zoals eerst');
select * from finish();
rollback;
