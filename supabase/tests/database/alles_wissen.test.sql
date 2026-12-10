-- pgTAP-tests voor migratie 2 (alles wissen): wis_alles() wist alleen je eigen records, zet gewist_op, en account_stand
-- is alleen voor jezelf. Draaien: npm run db:test (op het testproject). Eén transactie met rollback: er blijft niets achter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@test.invalid'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@test.invalid');

-- ---------- structuur ----------
select has_table('public', 'account_stand', 'tabel account_stand');
select ok((select relrowsecurity from pg_class where oid = 'public.account_stand'::regclass), 'RLS staat aan op account_stand');
select ok(not has_table_privilege('anon', 'public.account_stand', 'select'), 'anon heeft geen rechten op account_stand');
select ok(not has_table_privilege('authenticated', 'public.account_stand', 'delete'), 'account_stand wissen kan niet (gaat alleen met het account mee)');
select ok(not has_function_privilege('anon', 'public.wis_alles()', 'execute'), 'anon mag wis_alles niet aanroepen');

-- ---------- A en B hebben allebei gegevens ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select * from public.sync_films('[{"id":"10000000-0000-4000-8000-000000000001","key":"m550","film_id":550,"rating":80}]');
select * from public.sync_kijkbeurten('[{"id":"20000000-0000-4000-8000-000000000001","film_key":"m550","d":"2026-12-01","r":80,"rev":"","at":1}]');
select * from public.sync_lijsten('[{"id":"30000000-0000-4000-8000-000000000001","name":"Top","items":[]}]');
select * from public.sync_voorkeuren('[{"id":"40000000-0000-4000-8000-000000000001","name":"diensten","value":[8]}]');

set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}';
select * from public.sync_films('[{"id":"10000000-0000-4000-8000-000000000002","key":"m13","film_id":13,"rating":70}]');
select * from public.sync_lijsten('[{"id":"30000000-0000-4000-8000-000000000002","name":"Van B","items":[]}]');
select is((select count(*)::int from public.account_stand), 0, 'B ziet geen account_stand van A (en heeft er zelf nog geen)');

-- ---------- A wist alles ----------
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select ok((select public.wis_alles()) is not null, 'A: wis_alles geeft het moment terug');
select is((select count(*)::int from public.films) + (select count(*)::int from public.kijkbeurten)
        + (select count(*)::int from public.lijsten) + (select count(*)::int from public.voorkeuren), 0, 'A: niets meer van A over');
select is((select count(*)::int from public.account_stand where gewist_op is not null), 1, 'A: gewist_op staat');
select lives_ok($$ select public.wis_alles() $$, 'A: nog een keer wissen kan (zelfde rij bijgewerkt)');
select is((select count(*)::int from public.account_stand), 1, 'A: nog steeds één rij in account_stand');
select lives_ok($$ select * from public.sync_films('[{"id":"10000000-0000-4000-8000-000000000003","key":"m680","film_id":680,"rating":90}]') $$, 'A: na het wissen gewoon weer films bewaren');

-- ---------- B merkt er niets van ----------
set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}';
select is((select count(*)::int from public.films), 1, 'B: eigen film staat er nog');
select is((select count(*)::int from public.lijsten), 1, 'B: eigen lijst staat er nog');
select is((select count(*)::int from public.account_stand), 0, 'B: ziet de gewist_op van A niet');
select throws_ok($$ insert into public.account_stand (user_id, gewist_op) values ('aaaaaaaa-0000-4000-8000-000000000001', now()) $$,
  '42501', null, 'B kan geen gewist_op voor A zetten');

-- ---------- niet ingelogd ----------
reset role;
set local role anon;
set local request.jwt.claims = '';
select throws_ok($$ select public.wis_alles() $$, '42501', null, 'niet ingelogd: wis_alles mag niet');
select * from finish();
rollback;
