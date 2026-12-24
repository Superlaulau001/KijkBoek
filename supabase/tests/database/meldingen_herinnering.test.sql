-- pgTAP-tests voor migratie 22 (review ronde 2, punt 19): de dagelijkse herinnering aan de beheerder. Alleen de Edge
-- Function mag claimen en het adres zetten; hooguit één herinnering per 23 uur; een mislukte mail gaat later mee; de
-- cron belt alleen als er iets ligt en het adres bekend is.
-- Draaien: npm run db:test (op het testproject). Eén transactie met rollback: er blijft niets achter (ook geen verzoek
-- van pg_net: dat gaat pas na een commit de deur uit).
begin;
create extension if not exists pgtap with schema extensions;
select plan(26);

-- schone start binnen deze transactie; ook de backups, want de cron belt sinds migratie 34 ook als daar iets over te melden is
delete from intern.meldingen;
delete from intern.instellingen;
delete from intern.backups;
update intern.mail_stand set laatste_herinnering = null, backup_bezig_at = null, backup_nacht = null, backup_maand = null;
insert into auth.users (id, email) values ('cccccccc-0000-4000-8000-000000000003', 'c@test.invalid');

-- ---------- rechten ----------
select ok(not has_function_privilege('authenticated', 'public.meldingen_herinnering_claim()', 'execute')
  and not has_function_privilege('anon', 'public.meldingen_herinnering_claim()', 'execute')
  and not has_function_privilege('authenticated', 'public.meldingen_herinnering_vrijgeven(uuid[])', 'execute')
  and not has_function_privilege('authenticated', 'public.zet_project_url(text)', 'execute')
  and not has_function_privilege('anon', 'public.zet_project_url(text)', 'execute'), 'niet voor gebruikers');
select ok(has_function_privilege('service_role', 'public.meldingen_herinnering_claim()', 'execute')
  and has_function_privilege('service_role', 'public.meldingen_herinnering_vrijgeven(uuid[])', 'execute')
  and has_function_privilege('service_role', 'public.zet_project_url(text)', 'execute'), 'wel voor de Edge Function');
select ok(not has_function_privilege('service_role', 'intern.herinner_beheerder()', 'execute')
  and not has_function_privilege('authenticated', 'intern.herinner_beheerder()', 'execute'), 'bellen doet alleen de cron');
select ok(not has_table_privilege('service_role', 'intern.instellingen', 'select')
  and not has_table_privilege('authenticated', 'intern.mail_stand', 'select'), 'de tabellen zijn niet te lezen');
select is((select schedule from cron.job where jobname = 'kijkboek-herinnering'), '0 7,8,9 * * *', 'cron: elke ochtend vanaf 7 uur (UTC), met twee extra kansen (migratie 34)');

-- ---------- het adres ----------
select is(intern.herinnering_url(), null, 'nog geen adres: de cron weet niet waarheen');
set local role service_role;
select throws_ok($$ select public.zet_project_url('http://niet-veilig.example') $$, 'P0001', 'url', 'alleen https');
select throws_ok($$ select public.zet_project_url('https://x.supabase.co/iets?anders') $$, 'P0001', 'url', 'alleen een kaal adres');
select lives_ok($$ select public.zet_project_url('https://voorbeeld.supabase.co') $$, 'de functie zet zijn eigen adres');
reset role;
select is(intern.herinnering_url(), 'https://voorbeeld.supabase.co/functions/v1/meldingen-mail', 'de cron belt de functie');

-- ---------- niets ligt: geen herinnering, geen verzoek ----------
select is(intern.herinner_beheerder(), null, 'geen meldingen: de cron belt niet');
insert into intern.meldingen (melder, soort, doel, film_id, reden, created_at, gemaild_at) values
  ('cccccccc-0000-4000-8000-000000000003', 'tmdb_review', '000000000000000000000001', 1, 'spam', now() - interval '2 hours', now() - interval '2 hours');
select is(intern.ligt_er_iets(), false, 'net gemaild (2 uur geleden): ligt nog niet');
set local role service_role;
select is((select count(*)::int from public.meldingen_herinnering_claim()), 0, 'dus ook geen herinnering');
reset role;

-- ---------- iets ligt een dag: één herinnering ----------
update intern.meldingen set gemaild_at = now() - interval '2 days', created_at = now() - interval '2 days';
insert into intern.meldingen (melder, soort, doel, film_id, reden, created_at) values
  ('cccccccc-0000-4000-8000-000000000003', 'tmdb_review', '000000000000000000000002', 1, 'haat', now() - interval '10 minutes');
select is(intern.ligt_er_iets(), true, 'gemaild en twee dagen blijven liggen: ligt');
select isnt(intern.herinner_beheerder(), null, 'de cron belt de functie (pg_net)');
set local role service_role;
create temp table eerste on commit drop as select * from public.meldingen_herinnering_claim();
select is((select count(*)::int from eerste), 2, 'de herinnering telt alle open meldingen');
select is((select count(*)::int from eerste where nieuw), 1, 'waarvan één nieuw (nog niet gemaild)');
select is((select count(*)::int from public.meldingen_herinnering_claim()), 0, 'meteen nog eens: niets (hooguit één per 23 uur)');
select is((select count(*)::int from public.meldingen_claim()), 0, 'en de gewone mail ook niet: de nieuwe is meegenomen');
reset role;
select ok((select laatste_herinnering > now() - interval '1 minute' from intern.mail_stand), 'tijd van de herinnering bewaard');

-- ---------- mail mislukt: vrijgeven ----------
set local role service_role;
select is(public.meldingen_herinnering_vrijgeven((select array_agg(id) from eerste where nieuw)), 1, 'mislukt: de nieuwe weer te mailen');
reset role;
select is((select laatste_herinnering from intern.mail_stand), null, 'en de tijd van de herinnering terug');
set local role service_role;
select is((select count(*)::int from public.meldingen_herinnering_claim()), 2, 'dus de volgende aanroep probeert het opnieuw');
reset role;

-- ---------- een dag later weer ----------
update intern.mail_stand set laatste_herinnering = now() - interval '24 hours';
set local role service_role;
select is((select count(*)::int from public.meldingen_herinnering_claim()), 2, 'na een dag: weer een herinnering');
reset role;
update intern.meldingen set status = 'afgehandeld', besluit = 'laten', afgehandeld_at = now();
update intern.mail_stand set laatste_herinnering = now() - interval '24 hours';
select is(intern.herinner_beheerder(), null, 'alles afgehandeld: de cron belt niet');
set local role service_role;
select is((select count(*)::int from public.meldingen_herinnering_claim()), 0, 'en er is niets te herinneren');
reset role;

select * from finish();
rollback;
