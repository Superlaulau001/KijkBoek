-- pgTAP-tests voor migratie 34 (docs/plan-backup.md): hooguit één goede kopie per nacht, een half uur tussen pogingen, en de mail:
-- wanneer wel, wanneer niet, en nooit twee keer over hetzelfde.
-- Draaien: node tools/db-lokaal.mjs <map> backup; na akkoord npm run db:test. Eén transactie met rollback: er blijft niets achter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(63);

-- schone start binnen deze transactie
delete from intern.backups; delete from intern.instellingen; delete from intern.meldingen;
update intern.mail_stand set laatste_herinnering = null, backup_nacht = null, backup_maand = null;

-- ---------- rechten ----------
select ok(not has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute')
  and has_function_privilege('service_role', f, 'execute'), f || ': alleen voor de Edge Functions')
from unnest(array['public.backup_claim()', 'public.backup_klaar(uuid, jsonb)', 'public.backup_mislukt(uuid, text)',
  'public.backup_bericht_claim()', 'public.backup_bericht_vrijgeven(text)']) f;
select ok(not has_function_privilege('service_role', 'intern.backup_bel()', 'execute')
  and not has_function_privilege('authenticated', 'intern.backup_bel()', 'execute')
  and not has_function_privilege('service_role', 'intern.backup_bericht()', 'execute'), 'bellen doet alleen de cron');
select ok(not has_table_privilege('service_role', 'intern.backups', 'select') and not has_table_privilege('authenticated', 'intern.backups', 'select')
  and not has_table_privilege('service_role', 'intern.backups', 'insert'), 'de tabel zelf is niet te lezen of te vullen');
select is((select schedule from cron.job where jobname = 'kijkboek-backup'), '10 4,5,6 * * *', 'cron: drie pogingen per nacht');
select is((select schedule from cron.job where jobname = 'kijkboek-herinnering'), '0 7,8,9 * * *', 'cron: drie kansen voor de mail');

-- ---------- welke nacht ----------
select is(intern.backup_nacht(), (now() at time zone 'utc' - interval '4 hours')::date, 'een nacht begint om 04:00 UTC');
select ok(intern.backup_nacht_af() in (intern.backup_nacht(), intern.backup_nacht() - 1), 'en hoort om 06:30 UTC klaar te zijn');

-- ---------- een poging ----------
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@test.invalid'), ('bbbbbbbb-0000-4000-8000-000000000002', 'b@test.invalid');
insert into public.films (id, user_id, key, film_id, deleted_at) values
  (gen_random_uuid(), 'aaaaaaaa-0000-4000-8000-000000000001', 'm1', 1, null),
  (gen_random_uuid(), 'aaaaaaaa-0000-4000-8000-000000000001', 'm2', 2, null),
  (gen_random_uuid(), 'bbbbbbbb-0000-4000-8000-000000000002', 'm1', 1, now());
create function pg_temp.gegevens(anders jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('naam', 'fillem-2026-12-25-0123456789ab.sql.gz.age', 'bytes', 12345, 'sha256', repeat('a', 64),
    'rijen', '{"public.films": 3}'::jsonb, 'migratie', '20261224124539', 'slot', 'einde1') || anders $$;
grant execute on function pg_temp.gegevens(jsonb) to service_role;

set local role service_role;
create temp table poging1 on commit drop as select * from public.backup_claim();
select is((select count(*)::int from poging1), 1, 'nog geen kopie: aan de slag');
select is((select nacht from poging1), (now() at time zone 'utc' - interval '4 hours')::date, 'voor de goede nacht');
select is((select count(*)::int from public.backup_claim()), 0, 'tegelijk nog een keer: nee');
select throws_ok($$ select public.backup_mislukt((select id from poging1), 'Fout bij a@test.invalid') $$, '23514', null, 'een foutmelding bewaren kan niet, alleen één woord');
select is(public.backup_mislukt((select id from poging1), 'bewaren'), true, 'mislukt');
select is(public.backup_mislukt((select id from poging1), 'lezen'), false, 'de eerste reden blijft staan');
select is(public.backup_klaar((select id from poging1), pg_temp.gegevens()), false, 'een mislukte poging kan niet alsnog klaar zijn');
select is((select count(*)::int from public.backup_claim()), 0, 'meteen opnieuw: nee, eerst een half uur wachten');
reset role;
update intern.backups set begonnen_at = now() - interval '31 minutes';

set local role service_role;
create temp table poging2 on commit drop as select * from public.backup_claim();
select is((select count(*)::int from poging2), 1, 'na een half uur: de tweede poging');
select throws_ok($$ select public.backup_klaar((select id from poging2), pg_temp.gegevens() - 'sha256' || '{"sha256": "kort"}') $$, '23514', null, 'zonder goed controlegetal is hij niet klaar');
select throws_ok($$ select public.backup_klaar((select id from poging2), pg_temp.gegevens() - 'naam') $$, '23514', null, 'zonder naam ook niet');
select throws_ok($$ select public.backup_klaar((select id from poging2), pg_temp.gegevens('{"bytes": 0}')) $$, '23514', null, 'en een leeg bestand ook niet');
select is(public.backup_klaar(gen_random_uuid(), pg_temp.gegevens()), false, 'een poging die niet bestaat: nee');
select is(public.backup_klaar((select id from poging2), pg_temp.gegevens()), true, 'klaar');
select is(public.backup_klaar((select id from poging2), pg_temp.gegevens()), false, 'klaar is klaar');
select is(public.backup_mislukt((select id from poging2), 'controle'), false, 'en kan niet meer mislukken');
reset role;
select is((select accounts from intern.backups where klaar_at is not null) - (select count(*)::int from auth.users), 0, 'de accounts zijn geteld');
select is((select films from intern.backups where klaar_at is not null) - (select count(*)::int from public.films where deleted_at is null), 0, 'de films ook, zonder de verwijderde');
update intern.backups set begonnen_at = now() - interval '2 hours';
set local role service_role;
select is((select count(*)::int from public.backup_claim()), 0, 'de kopie van vannacht is er: niet nog een');
reset role;
select throws_ok($$ insert into intern.backups (nacht, klaar_at, naam, bytes, sha256, rijen, migratie, slot, accounts, films)
  select nacht, klaar_at, naam, bytes, sha256, rijen, migratie, slot, accounts, films from intern.backups where klaar_at is not null $$, '23505', null, 'ook de tabel zelf laat er maar één toe');
update intern.backups set nacht = nacht - 1;
insert into intern.backups (nacht, begonnen_at) values (current_date - 401, now() - interval '401 days');
set local role service_role;
select is((select count(*)::int from public.backup_claim()), 1, 'de volgende nacht mag er weer een');
reset role;
select is((select count(*)::int from intern.backups where begonnen_at < now() - interval '400 days'), 0, 'en heel oude regels gaan dan weg');

-- ---------- de cron belt ----------
delete from intern.backups;
select is(intern.backup_bel(), null, 'adres nog niet bekend: niet bellen');
insert into intern.instellingen (sleutel, waarde) values ('project_url', 'https://voorbeeld.supabase.co');
create temp table verzoek on commit drop as select intern.backup_bel() id;
select isnt((select id from verzoek), null, 'nog geen kopie: bellen');
select is((select url || ' ' || (headers ->> 'x-region') || ' ' || timeout_milliseconds from net.http_request_queue where id = (select id from verzoek)),
  'https://voorbeeld.supabase.co/functions/v1/backup eu-central-1 150000', 'de goede functie, in Frankfurt, met genoeg tijd');

-- ---------- de mail ----------
-- Een goede kopie, zoveel nachten vóór de nacht die er nu hoort te zijn.
create function pg_temp.kopie(geleden int, a int, f int, s text default 'einde1', v boolean default false) returns void language sql as $$
  insert into intern.backups (nacht, begonnen_at, klaar_at, naam, bytes, sha256, rijen, migratie, slot, accounts, films, vol)
  values (intern.backup_nacht_af() - geleden, now() - interval '1 day' * (geleden + 1), now(), 'x', 1000, repeat('a', 64), '{}', '1', s, a, f, v) $$;
-- Wat er te mailen valt met deze twee nachten; de mail van deze maand is al geweest.
create function pg_temp.valt_op(a1 int, f1 int, a2 int, f2 int, s2 text default 'einde1', v1 boolean default false, v2 boolean default false) returns text language plpgsql as $$
begin
  delete from intern.backups; update intern.mail_stand set backup_nacht = null, backup_maand = current_date;
  perform pg_temp.kopie(1, a1, f1, 'einde1', v1); perform pg_temp.kopie(0, a2, f2, s2, v2);
  return intern.backup_bericht() ->> 'redenen';
end $$;

select is(intern.backup_bericht(), null, 'nog nooit een poging: geen mail, want alles moet nog worden ingesteld');
insert into intern.backups (nacht) values (intern.backup_nacht_af() + 1);
select is(intern.backup_bericht(), null, 'de eerste poging is van een nacht die nog bezig is: ook niet');
select is(intern.herinner_beheerder(), null, 'dus de cron van de ochtend belt niet');
delete from intern.backups;

select pg_temp.kopie(0, 10, 100);
set local role service_role;
create temp table mail1 on commit drop as select public.backup_bericht_claim() b;
select is((select b ->> 'soort' from mail1), 'maand', 'de eerste goede kopie: een mail dat het werkt');
select is((select (b -> 'nu' ->> 'accounts') || ' ' || (b -> 'nu' ->> 'films') from mail1), '10 100', 'met de aantallen');
select is((select (b ->> 'gelukt') || ' van ' || (b ->> 'nachten') from mail1), '1 van 1', 'en hoe vaak het lukte, geteld vanaf de eerste nacht');
select is(public.backup_bericht_claim(), null, 'en dan niet nog een keer');
select lives_ok($$ select public.backup_bericht_vrijgeven('maand') $$, 'de mail mislukte');
select is(public.backup_bericht_claim() ->> 'soort', 'maand', 'dan probeert hij het opnieuw');
select throws_ok($$ select public.backup_bericht_vrijgeven('iets') $$, 'P0001', 'soort', 'alleen een soort die bestaat');
reset role;
select is(intern.herinner_beheerder(), null, 'alles goed en al gemaild: de cron belt niet');
update intern.mail_stand set backup_maand = backup_maand - 1;
select isnt(intern.herinner_beheerder(), null, 'een nieuwe maand: de cron belt');

delete from intern.backups where nacht = intern.backup_nacht_af();
select pg_temp.kopie(1, 10, 100);
insert into intern.backups (nacht, begonnen_at, fout) values (intern.backup_nacht_af(), now() - interval '3 hours', 'lezen'), (intern.backup_nacht_af(), now() - interval '2 hours', 'bewaren');
set local role service_role;
create temp table mail2 on commit drop as select public.backup_bericht_claim() b;
select is((select (b ->> 'soort') || ' ' || (b ->> 'redenen') || ' ' || (b ->> 'fout') || ' ' || (b ->> 'pogingen') from mail2), 'mis ["geen"] bewaren 2', 'geen kopie van vannacht: een waarschuwing, met waar het misging');
select is((select (b -> 'vorige' ->> 'nacht')::date - (b ->> 'nacht')::date from mail2), -1, 'en van wanneer de laatste goede is');
select is((select (b ->> 'gelukt') || ' van ' || (b ->> 'nachten') from mail2), '1 van 2', 'een mislukte nacht telt mee, hoe vaak er ook geprobeerd is');
select is(public.backup_bericht_claim(), null, 'één keer per nacht, en dan ook geen mail dat alles goed gaat');
select lives_ok($$ select public.backup_bericht_vrijgeven('mis') $$, 'de mail mislukte');
select is(public.backup_bericht_claim() ->> 'soort', 'mis', 'dan opnieuw');
reset role;

select is(pg_temp.valt_op(10, 100, 10, 101), null, 'gewone nacht: niets');
select is(pg_temp.valt_op(10, 100, 7, 100), '["accounts"]', 'veel minder accounts');
select is(pg_temp.valt_op(3, 0, 1, 0), null, 'twee accounts minder: dat kan gewoon');
select is(pg_temp.valt_op(100, 1000, 85, 850), null, 'een beetje minder ook');
select is(pg_temp.valt_op(10, 100, 10, 79), '["films"]', 'veel minder films');
select is(pg_temp.valt_op(10, 100, 1, 2, 'einde2'), '["accounts", "films", "slot"]', 'alles tegelijk, en een ander slot');
select is(pg_temp.valt_op(10, 100, 10, 100, 'einde1', false, true), '["vol"]', 'bijna te groot');
select is(pg_temp.valt_op(10, 100, 10, 100, 'einde1', true, true), null, 'dat zeggen we één keer');

delete from intern.backups; update intern.mail_stand set backup_nacht = null, backup_maand = null;
select pg_temp.kopie(n, 10, 100) from generate_series(0, 40) n where n <> 3;
select is((select (b ->> 'gelukt') || ' van ' || (b ->> 'nachten') from intern.backup_bericht() b), '27 van 28', 'later gaat het over de laatste 28 nachten');

select * from finish();
rollback;
