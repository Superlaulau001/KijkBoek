-- pgTAP-tests voor migratie 3 en 5 (TMDB via de server): tmdb_cache en tmdb_teller zijn alleen voor de service role,
-- app_vlaggen kan iedereen lezen maar niemand wijzigen, tmdbUit wist de cache, en de 180-dagengrens geldt.
-- Draaien: npm run db:test (op het testproject). Eén transactie met rollback: er blijft niets achter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(26);

-- ---------- structuur en rechten ----------
select has_table('public', 'tmdb_cache', 'tabel tmdb_cache');
select has_table('public', 'app_vlaggen', 'tabel app_vlaggen');
select has_table('public', 'tmdb_teller', 'tabel tmdb_teller');
select ok((select bool_and(relrowsecurity) from pg_class where oid in ('public.tmdb_cache'::regclass, 'public.app_vlaggen'::regclass, 'public.tmdb_teller'::regclass)),
  'RLS staat aan op alle drie');
select ok(not has_table_privilege('authenticated', 'public.tmdb_cache', 'select'), 'ingelogd: tmdb_cache niet lezen');
select ok(not has_table_privilege('anon', 'public.tmdb_cache', 'select'), 'anon: tmdb_cache niet lezen');
select ok(has_table_privilege('service_role', 'public.tmdb_cache', 'insert'), 'service role: tmdb_cache schrijven');
select ok(not has_table_privilege('authenticated', 'public.tmdb_teller', 'select'), 'ingelogd: tmdb_teller niet lezen');
select ok(not has_function_privilege('authenticated', 'public.tel_tmdb(int, int, int, int)', 'execute'), 'ingelogd: tel_tmdb niet aanroepen');
select ok(not has_function_privilege('anon', 'public.tel_tmdb(int, int, int, int)', 'execute'), 'anon: tel_tmdb niet aanroepen');
select ok(has_function_privilege('service_role', 'public.tel_tmdb(int, int, int, int)', 'execute'), 'service role: tel_tmdb aanroepen');
select is((select count(*)::int from pg_proc where proname = 'tel_tmdb' and pronamespace = 'public'::regnamespace), 1, 'één tel_tmdb (de oude versie is weg)');
select ok(not has_table_privilege('authenticated', 'public.app_vlaggen', 'update'), 'ingelogd: app_vlaggen niet wijzigen');
select is((select count(*)::int from public.app_vlaggen where naam in ('tmdbUit', 'min_versie') and not aan), 2, 'tmdbUit en min_versie staan klaar (uit)');

-- ---------- 180-dagengrens ----------
select lives_ok($$ insert into public.tmdb_cache (sleutel, data, geldig_tot) values ('/movie/1', '{"id":1}', now() + interval '150 days') $$,
  'cache voor 150 dagen mag');
select throws_ok($$ insert into public.tmdb_cache (sleutel, data, geldig_tot) values ('/movie/2', '{"id":2}', now() + interval '181 days') $$,
  '23514', null, 'cache voor 181 dagen mag niet (6-maandenregel)');
select throws_ok($$ insert into public.tmdb_cache (sleutel, data, at, geldig_tot) values ('/movie/3', '{"id":3}', now(), now() - interval '1 hour') $$,
  '23514', null, 'geldig_tot vóór de ophaaldatum mag niet');

-- ---------- tellen ----------
-- op het testproject kan vandaag al echt geteld zijn (de app gebruikt TMDB daar ook): vanaf nul beginnen (wordt teruggedraaid)
delete from public.tmdb_teller where dag = current_date;
select lives_ok($$ select public.tel_tmdb(5, 3, 2) $$, 'tel_tmdb eerste keer');
select lives_ok($$ select public.tel_tmdb(1, 0, 1) $$, 'tel_tmdb tweede keer');
select lives_ok($$ select public.tel_tmdb(4, 2, 2, 3) $$, 'tel_tmdb gebundeld: drie aanroepen tegelijk (migratie 5)');
select is((select aanroepen || '/' || verzoeken || '/' || uit_cache || '/' || naar_tmdb from public.tmdb_teller where dag = current_date),
  '5/10/5/5', 'teller telt op per dag (zonder p_aanroepen telt een aanroep als 1)');

-- ---------- als gebruiker ----------
-- alleen deze twee tellen: op het testproject staan er ook vlaggen op afstand aan (de quiz)
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.app_vlaggen where naam in ('tmdbUit', 'min_versie')), 2, 'ingelogd: vlaggen lezen');
select throws_ok($$ select count(*) from public.tmdb_cache $$, '42501', null, 'ingelogd: cache lezen geeft geen toegang');
reset role;
set local role anon;
set local request.jwt.claims = '';
select is((select count(*)::int from public.app_vlaggen where naam in ('tmdbUit', 'min_versie')), 2, 'niet ingelogd: vlaggen lezen (voor min_versie vóór de poort)');

-- ---------- noodknop ----------
reset role;
update public.app_vlaggen set aan = true where naam = 'tmdbUit';
select is((select count(*)::int from public.tmdb_cache), 0, 'tmdbUit aan: de hele cache is weg');
select ok((select at > now() - interval '1 minute' from public.app_vlaggen where naam = 'tmdbUit'), 'at bijgewerkt bij wijzigen');
select * from finish();
rollback;
