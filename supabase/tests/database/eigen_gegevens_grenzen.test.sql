-- pgTAP-tests voor migratie 28: grens in bytes (ook bij wijzigen), 'Alles wissen' en wat nog onderweg was, opruimen op servertijd, en de
-- cache van TMDB met een maximum. Draaien: npm run db:test (op het testproject). Eén transactie met rollback: er blijft niets achter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(44);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@test.invalid'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@test.invalid');

-- ---------- rechten ----------
select ok(not has_function_privilege('anon', 'public.sync_films(jsonb)', 'execute') and not has_function_privilege('anon', 'public.sync_kijkbeurten(jsonb)', 'execute')
  and not has_function_privilege('anon', 'public.sync_lijsten(jsonb)', 'execute') and not has_function_privilege('anon', 'public.sync_voorkeuren(jsonb)', 'execute')
  and not has_function_privilege('anon', 'public.wis_alles()', 'execute'), 'anon mag nog steeds niet sturen of wissen');
select ok(has_function_privilege('authenticated', 'intern.niet_na_wissen(jsonb)', 'execute')
  and not has_function_privilege('anon', 'intern.niet_na_wissen(jsonb)', 'execute'), 'niet_na_wissen: alleen ingelogd (de sync draait als de gebruiker zelf)');
select ok(not has_function_privilege('authenticated', 'intern.tmdb_cache_opruimen(bigint)', 'execute')
  and not has_function_privilege('service_role', 'intern.tmdb_cache_opruimen(bigint)', 'execute'), 'de cache opruimen doet alleen de cron');

-- ---------- grenzen: de echte triggers ----------
select is((select count(*)::int from pg_trigger t where t.tgname in ('films_grens', 'films_grens_wijzigen', 'kijkbeurten_grens', 'kijkbeurten_grens_wijzigen',
  'lijsten_grens', 'lijsten_grens_wijzigen', 'voorkeuren_grens') and t.tgenabled = 'O'), 7, 'elke tabel heeft zijn grens, ook bij wijzigen');
select ok(pg_get_triggerdef((select oid from pg_trigger where tgname = 'films_grens')) like '%''50000'', ''5000000''%', 'films: 50.000 rijen, 5 MB');
select ok(pg_get_triggerdef((select oid from pg_trigger where tgname = 'kijkbeurten_grens')) like '%''200000'', ''30000000''%', 'kijkbeurten: 200.000 rijen, 30 MB');
select ok(pg_get_triggerdef((select oid from pg_trigger where tgname = 'lijsten_grens')) like '%''500'', ''20000000''%', 'lijsten: 500 rijen, 20 MB');

-- ---------- extra: hooguit 2.000 bytes ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select lives_ok($$ select * from public.sync_kijkbeurten('[{"id":"20000000-0000-4000-8000-000000000001","film_key":"m550","rev":"goed","extra":{"openbaarGekozen":true}}]') $$, 'wat de app in extra zet, past ruim');
select throws_ok($$ select * from public.sync_films(jsonb_build_array(jsonb_build_object('id', '10000000-0000-4000-8000-000000000009', 'key', 'm9', 'film_id', 9, 'extra', jsonb_build_object('x', repeat('a', 2100))))) $$, '23514', null, 'films: te veel in extra');
select throws_ok($$ select * from public.sync_kijkbeurten(jsonb_build_array(jsonb_build_object('id', '20000000-0000-4000-8000-000000000009', 'film_key', 'm9', 'extra', jsonb_build_object('x', repeat('a', 2100))))) $$, '23514', null, 'kijkbeurten: te veel in extra');
select throws_ok($$ select * from public.sync_lijsten(jsonb_build_array(jsonb_build_object('id', '30000000-0000-4000-8000-000000000009', 'name', 'X', 'extra', jsonb_build_object('x', repeat('a', 2100))))) $$, '23514', null, 'lijsten: te veel in extra');
select throws_ok($$ select * from public.sync_voorkeuren(jsonb_build_array(jsonb_build_object('id', '40000000-0000-4000-8000-000000000009', 'name', 'diensten', 'extra', jsonb_build_object('x', repeat('a', 2100))))) $$, '23514', null, 'voorkeuren: te veel in extra');
select throws_ok($$ update public.kijkbeurten set extra = jsonb_build_object('x', repeat('a', 2100)) $$, '23514', null, 'ook niet met een losse wijziging');
reset role;

-- ---------- grens in bytes, met een kleine grens nagedaan (zo schrijft de test geen 30 MB) ----------
drop trigger kijkbeurten_grens on public.kijkbeurten;
drop trigger kijkbeurten_grens_wijzigen on public.kijkbeurten;
create trigger kijkbeurten_grens after insert on public.kijkbeurten
  referencing new table as nieuw for each statement execute function public.controleer_grens('4', '3000', 'pg_catalog.pg_column_size(t.extra) + coalesce(pg_catalog.pg_column_size(t.rev), 0)');
create trigger kijkbeurten_grens_wijzigen after update on public.kijkbeurten
  referencing old table as oud new table as nieuw for each statement execute function public.controleer_grens('4', '3000', 'pg_catalog.pg_column_size(t.extra) + coalesce(pg_catalog.pg_column_size(t.rev), 0)');
-- geteld wordt wat er echt op schijf staat; Postgres perst herhaalde tekst in, dus hier tekst die niet kleiner wordt
create function pg_temp.tekst(n int) returns text language sql as $$ select left(string_agg(md5(i::text), ''), n) from generate_series(1, n / 32 + 1) i $$;
create function pg_temp.kb(nr int, tekens int) returns jsonb language sql as $$
  select jsonb_build_array(jsonb_build_object('id', '20000000-0000-4000-8000-' || lpad(nr::text, 12, '0'), 'film_key', 'm' || nr, 'rev', pg_temp.tekst(tekens))) $$;
set local role authenticated;
select lives_ok($$ select * from public.sync_kijkbeurten(pg_temp.kb(2, 1400)) $$, 'onder de grens: gewoon bewaren');
select throws_ok($$ select * from public.sync_kijkbeurten(pg_temp.kb(3, 1800)) $$, 'P0001', null, 'erbij en samen te groot: geweigerd');
select is((select count(*)::int from public.kijkbeurten), 2, 'en dan staat er ook niets half');
select throws_ok($$ select * from public.sync_kijkbeurten(pg_temp.kb(1, 1800)) $$, 'P0001', null, 'een bestaande groter maken: ook geweigerd');
select throws_ok($$ update public.kijkbeurten set rev = pg_temp.tekst(1800) $$, 'P0001', null, 'ook met een losse wijziging op al je rijen');
select is((select rev from public.kijkbeurten where film_key = 'm550'), 'goed', 'de oude tekst staat er nog');
select lives_ok($$ select * from public.sync_kijkbeurten(pg_temp.kb(4, 10) || pg_temp.kb(5, 10)) $$, 'twee kleine erbij: vier rijen');
select throws_ok($$ select * from public.sync_kijkbeurten(pg_temp.kb(6, 1)) $$, 'P0001', null, 'de grens in rijen geldt nog');
reset role;
-- boven de grens gekomen (bijvoorbeeld doordat de grens later lager werd): kleiner maken, weghalen en iets anders wijzigen kan altijd
alter table public.kijkbeurten disable trigger kijkbeurten_grens_wijzigen;
update public.kijkbeurten set rev = pg_temp.tekst(1900) where film_key in ('m2', 'm4', 'm5');
alter table public.kijkbeurten enable trigger kijkbeurten_grens_wijzigen;
set local role authenticated;
select lives_ok($$ select * from public.sync_kijkbeurten(pg_temp.kb(2, 1700)) $$, 'boven de grens: korter maken mag');
select lives_ok($$ update public.kijkbeurten set r = 80 $$, 'boven de grens: een cijfer geven mag');
select lives_ok($$ update public.kijkbeurten set deleted_at = now(), rev = null where film_key = 'm4' $$, 'boven de grens: weghalen mag');
select throws_ok($$ select * from public.sync_kijkbeurten(pg_temp.kb(5, 1950)) $$, 'P0001', null, 'boven de grens: nog langer maken niet');
-- de grens is per account
set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}';
select lives_ok($$ select * from public.sync_kijkbeurten('[{"id":"20000000-0000-4000-8000-0000000000b1","film_key":"m550","rev":"van B"}]') $$, 'B merkt niets van de grens van A');

-- ---------- 'Alles wissen' en wat nog onderweg was ----------
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
create function pg_temp.film(na text) returns jsonb language sql as $$
  select jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('id', '10000000-0000-4000-8000-000000000001', 'key', 'm550', 'film_id', 550, 'na_wissen', na))) $$;
select lives_ok($$ select * from public.sync_films(pg_temp.film('')) $$, 'nog nooit gewist: na_wissen leeg is goed');
create temp table stand (op text); grant all on stand to authenticated;
insert into stand select public.wis_alles()::text;
select is((select gewist_op from public.account_stand), (select op::timestamptz from stand), 'wis_alles geeft precies het moment dat bewaard is');
select throws_ok($$ select * from public.sync_films(pg_temp.film('')) $$, 'GW001', null, 'films: een brok van vóór het wissen komt er niet meer in');
select throws_ok($$ select * from public.sync_kijkbeurten('[{"id":"20000000-0000-4000-8000-000000000001","film_key":"m550","na_wissen":""}]') $$, 'GW001', null, 'kijkbeurten: ook niet');
select throws_ok($$ select * from public.sync_lijsten('[{"id":"30000000-0000-4000-8000-000000000001","name":"X","na_wissen":"2026-01-01T00:00:00+00:00"}]') $$, 'GW001', null, 'lijsten: ook niet, met een ouder wissen');
select throws_ok($$ select * from public.sync_voorkeuren('[{"id":"40000000-0000-4000-8000-000000000001","name":"diensten","value":[8],"na_wissen":""}]') $$, 'GW001', null, 'voorkeuren: ook niet');
select is((select count(*)::int from public.films) + (select count(*)::int from public.kijkbeurten) + (select count(*)::int from public.lijsten)
  + (select count(*)::int from public.voorkeuren), 0, 'alles is en blijft leeg');
select lives_ok($$ select * from public.sync_films(pg_temp.film((select op from stand))) $$, 'kent het toestel dit wissen, dan mag het');
select lives_ok($$ select * from public.sync_films('[{"id":"10000000-0000-4000-8000-000000000002","key":"m13","film_id":13}]') $$, 'een oudere app zonder na_wissen: zoals eerst');
select lives_ok($$ select * from public.sync_films('[]') $$, 'geen rijen: geen fout');

-- ---------- opruimen op servertijd ----------
reset role;
alter table public.films disable trigger films_updated_at;
delete from public.films;
insert into public.films (id, user_id, key, film_id, deleted_at, updated_at) values
  ('10000000-0000-4000-8000-000000000011', 'aaaaaaaa-0000-4000-8000-000000000001', 'm11', 11, now() - interval '400 days', now()),                         -- klok van het toestel liep achter
  ('10000000-0000-4000-8000-000000000012', 'aaaaaaaa-0000-4000-8000-000000000001', 'm12', 12, now() - interval '91 days', now() - interval '91 days'),
  ('10000000-0000-4000-8000-000000000013', 'aaaaaaaa-0000-4000-8000-000000000001', 'm13', 13, null, now() - interval '400 days'),
  ('10000000-0000-4000-8000-000000000014', 'aaaaaaaa-0000-4000-8000-000000000001', 'm14', 14, now() + interval '400 days', now() - interval '91 days');   -- klok liep voor
do $$ begin execute (select command from cron.job where jobname = 'kijkboek-tombstones'); end $$;
select is((select string_agg(key, ' ' order by key) from public.films where user_id = 'aaaaaaaa-0000-4000-8000-000000000001'), 'm11 m13',
  'net binnengekomen verwijdering blijft 90 dagen staan, oude gaat weg, en een gewone film nooit');

-- ---------- de cache van TMDB ----------
select is((select schedule from cron.job where jobname = 'kijkboek-tmdb-cache'), '*/5 * * * *', 'elke 5 minuten');
delete from public.tmdb_cache;
insert into public.tmdb_cache (sleutel, data, at, geldig_tot)
  select '/x/' || i, jsonb_build_object('nr', i, 'tekst', repeat('a', 300)), now() - interval '10 days', now() + i * interval '1 hour' from generate_series(1, 20) i;
insert into public.tmdb_cache (sleutel, data, at, geldig_tot) values ('/oud', '{}', now() - interval '10 days', now() - interval '1 minute');
do $$ begin execute (select command from cron.job where jobname = 'kijkboek-tmdb-cache'); end $$;
select is((select count(*)::int from public.tmdb_cache), 20, 'verlopen gaat weg, de rest blijft');
select intern.tmdb_cache_opruimen(3000);
select ok((select count(*) between 3 and 10 from public.tmdb_cache), 'te vol: terug tot onder het maximum');
select ok((select min(geldig_tot) from public.tmdb_cache) > now() + interval '10 hours', 'en wat het langst geldig is, blijft');
update public.app_vlaggen set aan = true where naam = 'tmdbUit';
insert into public.tmdb_cache (sleutel, data, geldig_tot) values ('/nakomer', '{}', now() + interval '125 days');
do $$ begin execute (select command from cron.job where jobname = 'kijkboek-tmdb-cache'); end $$;
select is((select count(*)::int from public.tmdb_cache), 0, 'noodknop aan: ook een nakomer gaat weg');

-- ---------- het logboek van pg_cron ----------
select ok((select command from cron.job where jobname = 'kijkboek-cron-logboek') like '%cron.job_run_details%14 days%', 'het logboek van pg_cron blijft 14 dagen');
select lives_ok($$ do $do$ begin execute (select command from cron.job where jobname = 'kijkboek-cron-logboek'); end $do$ $$, 'en dat opruimen mag ook echt');
select * from finish();
rollback;
