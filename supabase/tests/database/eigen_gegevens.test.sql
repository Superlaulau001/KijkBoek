-- pgTAP-tests voor migratie 1 (eigen gegevens): RLS met twee accounts, servertijd, sync-functies, TMDB-regels, grenzen.
-- Draaien: npx supabase test db --remote=<testproject>  (nooit eerst op de echte database). Alles in één transactie
-- met rollback: er blijft niets achter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(32);

-- twee testaccounts
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@test.invalid'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@test.invalid');

-- ---------- structuur ----------
select has_table('public', 'films', 'tabel films');
select has_table('public', 'kijkbeurten', 'tabel kijkbeurten');
select has_table('public', 'lijsten', 'tabel lijsten');
select has_table('public', 'voorkeuren', 'tabel voorkeuren');
select ok((select bool_and(relrowsecurity) from pg_class where oid in ('public.films'::regclass, 'public.kijkbeurten'::regclass, 'public.lijsten'::regclass, 'public.voorkeuren'::regclass)), 'RLS staat aan op alle vier');
select ok(not has_table_privilege('anon', 'public.films', 'select'), 'anon heeft geen rechten op films');
select ok(not has_function_privilege('anon', 'public.sync_films(jsonb)', 'execute'), 'anon mag sync_films niet aanroepen');

-- ---------- account A ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';

select lives_ok($$ select * from public.sync_films('[{"id":"10000000-0000-4000-8000-000000000001","key":"m550","film_id":550,"rating":80,"created_at":"2026-01-01T00:00:00Z","upd":1}]') $$, 'A stuurt een film');
select is((select user_id from public.films where key = 'm550'), 'aaaaaaaa-0000-4000-8000-000000000001'::uuid, 'user_id = A (van de server, niet uit de rij)');
select is((select created_at from public.films where key = 'm550'), '2026-01-01T00:00:00Z'::timestamptz, 'created_at van de app blijft');
select ok((select updated_at > '2026-01-02' from public.films where key = 'm550'), 'updated_at = servertijd');

-- zelfde key met een ander id (tweede toestel): de bestaande rij wordt bijgewerkt, id blijft
select is((select id from public.sync_films('[{"id":"10000000-0000-4000-8000-000000000099","key":"m550","film_id":550,"rating":90}]')),
  '10000000-0000-4000-8000-000000000001'::uuid, 'botsing op key: id van de server komt terug');
select is((select count(*)::int from public.films), 1, 'nog steeds één film');
select is((select rating::int from public.films where key = 'm550'), 90, 'cijfer bijgewerkt');

select lives_ok($$ select * from public.sync_kijkbeurten('[{"id":"20000000-0000-4000-8000-000000000001","film_key":"m550","d":"2026-12-01","r":80,"rev":"","at":1}]') $$, 'A stuurt een kijkbeurt');
select lives_ok($$ select * from public.sync_lijsten('[{"id":"30000000-0000-4000-8000-000000000001","name":"Top","items":[{"id":550,"at":1},{"id":1765000000000,"t":"Eigen film","at":2}]}]') $$, 'A stuurt een lijst (titel alleen bij eigen film)');
select lives_ok($$ select * from public.sync_voorkeuren('[{"id":"40000000-0000-4000-8000-000000000001","name":"mensen","value":[{"id":138,"at":5}]}]') $$, 'A stuurt favoriete makers (alleen id)');

-- TMDB-regels en checks
select throws_ok($$ select * from public.sync_films('[{"id":"10000000-0000-4000-8000-000000000002","key":"m13","film_id":13,"t":"Forrest Gump"}]') $$, '23514', null, 'geen TMDB-titel bij een TMDB-film');
select throws_ok($$ select * from public.sync_lijsten('[{"id":"30000000-0000-4000-8000-000000000002","name":"X","items":[{"id":550,"t":"Fight Club","at":1}]}]') $$, '23514', null, 'geen TMDB-titels in lijsten');
select throws_ok($$ select * from public.sync_voorkeuren('[{"id":"40000000-0000-4000-8000-000000000002","name":"diensten","value":[8]},{"id":"40000000-0000-4000-8000-000000000003","name":"geheim","value":1}]') $$, '23514', null, 'alleen bekende voorkeuren');
select throws_ok($$ select * from public.sync_voorkeuren('[{"id":"40000000-0000-4000-8000-000000000004","name":"mensen","value":[{"id":1,"name":"Iemand"}]}]') $$, '23514', null, 'makers zonder naam (TMDB)');
select throws_ok($$ select * from public.sync_films('[{"id":"10000000-0000-4000-8000-000000000003","key":"m1","film_id":1,"rating":77}]') $$, '23514', null, 'cijfer moet 10–100 en even zijn');

-- ---------- account B ----------
set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}';

select is((select count(*)::int from public.films), 0, 'B ziet de films van A niet');
select is((select count(*)::int from public.kijkbeurten), 0, 'B ziet de kijkbeurten van A niet');
select is((select count(*)::int from public.lijsten), 0, 'B ziet de lijsten van A niet');
select is((select count(*)::int from public.voorkeuren), 0, 'B ziet de voorkeuren van A niet');
select is_empty($$ update public.films set rating = 10 where key = 'm550' returning id $$, 'B kan de film van A niet wijzigen');
select is_empty($$ delete from public.lijsten returning id $$, 'B kan de lijst van A niet wissen');
select throws_ok($$ insert into public.films (id, user_id, key, film_id) values ('10000000-0000-4000-8000-000000000004', 'aaaaaaaa-0000-4000-8000-000000000001', 'm2', 2) $$, '42501', null, 'B kan geen film op naam van A maken');
select throws_ok($$ select * from public.sync_kijkbeurten('[{"id":"20000000-0000-4000-8000-000000000001","film_key":"m550","r":10}]') $$, '42501', null, 'B kan de kijkbeurt van A niet overschrijven (zelfde id)');
-- B mag dezelfde key hebben als A (uniek per account)
select lives_ok($$ select * from public.sync_films('[{"id":"10000000-0000-4000-8000-000000000005","key":"m550","film_id":550,"rating":40}]') $$, 'B heeft zijn eigen m550');

-- ---------- niet ingelogd ----------
reset role;
set local role anon;
select throws_ok($$ select count(*) from public.films $$, '42501', null, 'niet ingelogd: geen toegang');

select * from finish();
rollback;
