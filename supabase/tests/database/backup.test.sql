-- pgTAP-tests voor migratie 34 (docs/plan-backup.md): hooguit één goede kopie per nacht, een half uur tussen pogingen, geen te kleine kopie, en de
-- mail: wanneer wel, wanneer niet, nooit twee keer over hetzelfde, en een waarschuwing over een kopie blijft open tot de mail echt weg is.
-- Draaien: node tools/db-lokaal.mjs <map> backup; na akkoord npm run db:test. Eén transactie met rollback: er blijft niets achter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(89);

-- schone start binnen deze transactie
delete from intern.backups; delete from intern.instellingen; delete from intern.meldingen;
update intern.mail_stand set laatste_herinnering = null, backup_bezig_at = null, backup_nacht = null, backup_maand = null;

-- ---------- rechten ----------
select ok(not has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute')
  and has_function_privilege('service_role', f, 'execute'), f || ': alleen voor de Edge Functions')
from unnest(array['public.backup_claim()', 'public.backup_klaar(uuid, jsonb)', 'public.backup_mislukt(uuid, text)',
  'public.backup_bericht_claim()', 'public.backup_bericht_klaar(text, date)']) f;
select ok(not has_function_privilege('service_role', 'intern.backup_bel()', 'execute')
  and not has_function_privilege('authenticated', 'intern.backup_bel()', 'execute')
  and not has_function_privilege('service_role', 'intern.backup_bericht()', 'execute'), 'bellen doet alleen de cron');
select ok(not has_table_privilege('service_role', 'intern.backups', 'select') and not has_table_privilege('authenticated', 'intern.backups', 'select')
  and not has_table_privilege('service_role', 'intern.backups', 'insert'), 'de tabel zelf is niet te lezen of te vullen');
select is((select schedule from cron.job where jobname = 'kijkboek-backup'), '10 4,5,6 * * *', 'cron: drie pogingen per nacht');
select is((select schedule from cron.job where jobname = 'kijkboek-herinnering'), '0 7,8,9 * * *', 'cron: drie kansen voor de mail');

-- ---------- welke nacht ----------
select is(intern.backup_nacht('2026-12-25 03:59:59+00') || ' ' || intern.backup_nacht('2026-12-25 04:00:00+00'), '2026-12-24 2026-12-25', 'een nacht begint om 04:00 UTC');
select is(intern.backup_nacht_af('2026-12-25 06:29:59+00') || ' ' || intern.backup_nacht_af('2026-12-25 06:30:00+00'), '2026-12-24 2026-12-25', 'en hoort om 06:30 UTC klaar te zijn');
select is(intern.backup_nacht() || ' ' || intern.backup_nacht_af(), intern.backup_nacht(now()) || ' ' || intern.backup_nacht_af(now()), 'zonder tijd erbij gaat het over nu');

-- ---------- veel minder ----------
select is(intern.backup_minder(10, 7, 3), true, 'drie van de tien weg: veel minder');
select is(intern.backup_minder(3, 1, 3), false, 'twee weg: dat kan gewoon');
select is(intern.backup_minder(100, 80, 3), false, 'precies een vijfde weg: nog net niet');
select is(intern.backup_minder(100, 79, 20), true, 'meer dan een vijfde: wel');
select is(intern.backup_minder(100, 101, 3), false, 'meer is nooit minder');
select is(intern.backup_minder(null, 0, 3), false, 'er is niets om mee te vergelijken: nee');

-- ---------- een poging ----------
insert into auth.users (id, email) select ('aaaaaaaa-0000-4000-8000-0000000000' || (10 + i))::uuid, 'backup' || i || '@test.invalid' from generate_series(1, 5) i;
insert into public.films (id, user_id, key, film_id, deleted_at) select gen_random_uuid(), 'aaaaaaaa-0000-4000-8000-000000000011', 'm' || i, i, case when i > 30 then now() end from generate_series(1, 90) i;   -- 30 films, en 60 weggehaald
-- Zoveel staat er nu op de server. Een goede kopie heeft er net zoveel.
create temp table er on commit drop as select (select count(*) from auth.users)::int accounts, (select count(*) from public.films where deleted_at is null)::int films;
create function pg_temp.gegevens(anders jsonb default '{}', a int default null, f int default null) returns jsonb language sql as $$
  select jsonb_build_object('naam', 'fillem-2026-12-25-0123456789ab.sql.gz.age', 'bytes', 12345, 'sha256', repeat('a', 64),
    'rijen', jsonb_build_object('auth.users', coalesce(a, er.accounts), 'public.films', 10 + coalesce(f, er.films)), 'films', coalesce(f, er.films),
    'migratie', '20261224124539', 'slot', 'einde1', 'vol', false) || anders from er $$;
grant select on er to service_role;
grant execute on function pg_temp.gegevens(jsonb, int, int) to service_role;

set local role service_role;
create temp table poging1 on commit drop as select * from public.backup_claim();
select is((select count(*)::int from poging1), 1, 'nog geen kopie: aan de slag');
select is((select nacht from poging1), (now() at time zone 'utc' - interval '4 hours')::date, 'voor de goede nacht');
select is((select count(*)::int from public.backup_claim()), 0, 'tegelijk nog een keer: nee');
select throws_ok($$ select public.backup_mislukt((select id from poging1), 'Fout bij a@test.invalid') $$, '23514', null, 'een foutmelding bewaren kan niet, alleen één woord');
select is(public.backup_mislukt((select id from poging1), 'bewaren'), true, 'mislukt');
select is(public.backup_mislukt((select id from poging1), 'lezen'), false, 'de eerste reden blijft staan');
select is(public.backup_klaar((select id from poging1), pg_temp.gegevens()), false, 'een mislukte poging kan niet alsnog klaar zijn');
reset role;
update intern.backups set begonnen_at = now() - interval '29 minutes';
select is((select count(*)::int from intern.backup_claim()), 0, 'na 29 minuten nog niet opnieuw');
update intern.backups set begonnen_at = now() - interval '31 minutes';

set local role service_role;
create temp table poging2 on commit drop as select * from public.backup_claim();
select is((select count(*)::int from poging2), 1, 'na een half uur: de tweede poging');
select throws_ok($$ select public.backup_klaar((select id from poging2), pg_temp.gegevens('{"sha256": "kort"}')) $$, '23514', null, 'zonder goed controlegetal is hij niet klaar');
select throws_ok($$ select public.backup_klaar((select id from poging2), pg_temp.gegevens() - 'naam') $$, '23514', null, 'zonder naam ook niet');
select throws_ok($$ select public.backup_klaar((select id from poging2), pg_temp.gegevens() - 'films') $$, '23514', null, 'zonder aantallen ook niet');
select throws_ok($$ select public.backup_klaar((select id from poging2), pg_temp.gegevens('{"bytes": 0}')) $$, '23514', null, 'en een leeg bestand ook niet');
select is(public.backup_klaar(gen_random_uuid(), pg_temp.gegevens()), false, 'een poging die niet bestaat: nee');
select is(public.backup_klaar((select id from poging2), pg_temp.gegevens('{}', 1)), false, 'veel minder accounts in de kopie dan op de server: dat is geen goede kopie');
reset role;
select is((select fout from intern.backups where id = (select id from poging2)), 'klein', 'en dan staat er waarom');
update intern.backups set fout = null where id = (select id from poging2);
select is(intern.backup_klaar((select id from poging2), pg_temp.gegevens('{}', null, 1)), false, 'veel minder films: ook niet');
update intern.backups set fout = null where id = (select id from poging2);

set local role service_role;
select is(public.backup_klaar((select id from poging2), pg_temp.gegevens('{}', (select accounts - 1 from er), (select films + 2 from er))), true, 'klaar. Een klein verschil met nu mag: het leven gaat door');
select is(public.backup_klaar((select id from poging2), pg_temp.gegevens()), false, 'klaar is klaar');
select is(public.backup_mislukt((select id from poging2), 'controle'), false, 'en kan niet meer mislukken');
reset role;
select is((select b.accounts - er.accounts || ' ' || b.films - er.films from intern.backups b, er where klaar_at is not null), '-1 2', 'de aantallen zijn die van de kopie, niet die van nu');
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

-- ---------- wat er opvalt aan een kopie ----------
-- De vorige nacht had de kopie zoveel accounts en films; nu komt er een bij met wat er echt op de server staat. → wat opvalt
create function pg_temp.valt_op(a int, f int, anders jsonb default '{}', vol boolean default false) returns text language plpgsql as $$
declare
  deze uuid;
begin
  delete from intern.backups;
  if a is not null then insert into intern.backups (nacht, begonnen_at, klaar_at, naam, bytes, sha256, rijen, migratie, slot, accounts, films, vol)
    values (intern.backup_nacht() - 1, now() - interval '1 day', now(), 'x', 1000, repeat('a', 64), '{}', '1', 'einde1', a, f, vol),
      (intern.backup_nacht() - 2, now() - interval '2 days', now(), 'x', 1000, repeat('a', 64), '{}', '1', 'ouder', a * 9, f * 9, true); end if;   -- een oudere telt niet mee
  select id into deze from intern.backup_claim();
  if not intern.backup_klaar(deze, pg_temp.gegevens(anders)) then return 'niet klaar'; end if;
  return (select redenen::text from intern.backups where id = deze);
end $$;
select is(pg_temp.valt_op(accounts, films), '{}', 'een gewone nacht: niets') from er;
select is(pg_temp.valt_op(null, null), '{}', 'de allereerste kopie: niets') from er;
select is(pg_temp.valt_op(accounts * 2 + 3, films), '{accounts}', 'veel minder accounts dan de vorige keer') from er;
select is(pg_temp.valt_op(accounts, films * 2 + 20), '{films}', 'veel minder films') from er;
select is(pg_temp.valt_op(accounts, films, '{"slot": "einde2"}'), '{slot}', 'met een andere sleutel op slot') from er;
select is(pg_temp.valt_op(accounts, films, '{"vol": true}'), '{vol}', 'bijna te groot') from er;
select is(pg_temp.valt_op(accounts, films, '{"vol": true}', true), '{}', 'dat zeggen we één keer') from er;
select is(pg_temp.valt_op(accounts * 2 + 3, films * 2 + 20, '{"slot": "einde2", "vol": true}'), '{accounts,films,slot,vol}', 'alles tegelijk') from er;

-- ---------- de cron belt ----------
delete from intern.backups;
select is(intern.backup_bel(), null, 'adres nog niet bekend: niet bellen');
insert into intern.instellingen (sleutel, waarde) values ('project_url', 'https://voorbeeld.supabase.co');
create temp table verzoek on commit drop as select intern.backup_bel() id;
select isnt((select id from verzoek), null, 'nog geen kopie: bellen');
select is((select url || ' ' || (headers ->> 'x-region') || ' ' || timeout_milliseconds from net.http_request_queue where id = (select id from verzoek)),
  'https://voorbeeld.supabase.co/functions/v1/backup eu-central-1 150000', 'de goede functie, in Frankfurt, met genoeg tijd');

-- ---------- de mail ----------
-- Een goede kopie, zoveel nachten vóór de nacht die er nu hoort te zijn. r: wat eraan opviel.
create function pg_temp.kopie(geleden int, r text[] default '{}') returns void language sql as $$
  insert into intern.backups (nacht, begonnen_at, klaar_at, naam, bytes, sha256, rijen, migratie, slot, accounts, films, redenen)
  values (intern.backup_nacht_af() - geleden, now() - interval '1 day' * (geleden + 1), now(), 'x', 1000, repeat('a', 64), '{}', '1', 'einde1', 10, 100, r) $$;
-- Wat de Edge Function meldingen-mail doet, een uur na de vorige keer. lukt: neemt de maildienst hem aan? → waarover hij ging
create function pg_temp.mail(lukt boolean default true) returns text language plpgsql as $$
declare
  b jsonb;
begin
  update intern.mail_stand set backup_bezig_at = backup_bezig_at - interval '1 hour';
  if intern.herinner_beheerder() is null then return null; end if;   -- dan belt de cron niet eens
  b := public.backup_bericht_claim();
  if lukt then perform public.backup_bericht_klaar(b ->> 'soort', (b ->> 'nacht')::date); end if;
  return (b ->> 'soort') || case when b -> 'redenen' <> '[]' then ' ' || (b ->> 'redenen') else '' end;
end $$;
-- Er gaat een nacht voorbij: alles is een dag langer geleden.
create function pg_temp.nacht_later() returns void language sql as $$
  update intern.backups set nacht = nacht - 1000; update intern.backups set nacht = nacht + 999;
  update intern.mail_stand set backup_nacht = backup_nacht - 1 $$;

select is(pg_temp.mail(), null, 'nog nooit een poging: geen mail, want alles moet nog worden ingesteld');
insert into intern.backups (nacht) values (intern.backup_nacht_af() + 1);
select is(pg_temp.mail(), null, 'de eerste poging is van een nacht die nog bezig is: ook niet');
delete from intern.backups;

select pg_temp.kopie(0);
set local role service_role;
create temp table mail1 on commit drop as select public.backup_bericht_claim() b;
select is((select (b ->> 'soort') || ' ' || (b -> 'nu' ->> 'accounts') || ' ' || (b -> 'nu' ->> 'films') from mail1), 'maand 10 100', 'de eerste goede kopie: een mail dat het werkt, met de aantallen');
select is((select (b ->> 'gelukt') || ' van ' || (b ->> 'nachten') from mail1), '1 van 1', 'en hoe vaak het lukte, geteld vanaf de eerste nacht');
select is(public.backup_bericht_claim(), null, 'de mail is onderweg: niet nog een');
select throws_ok($$ select public.backup_bericht_klaar('iets', current_date) $$, 'P0001', 'soort', 'alleen een soort die bestaat');
reset role;
select is(pg_temp.mail(), 'maand', 'er kwam geen bericht dat hij weg is: een uur later opnieuw');
select is((select backup_bezig_at from intern.mail_stand), null, 'na een geslaagde mail hoeft de volgende niet te wachten');
select is(pg_temp.mail(), null, 'en dan is het klaar');
update intern.mail_stand set backup_maand = backup_maand - 1;
select is(pg_temp.mail(), 'maand', 'een nieuwe maand: weer een');

-- geen kopie
select pg_temp.nacht_later();
insert into intern.backups (nacht, begonnen_at, fout) values (intern.backup_nacht_af(), now() - interval '3 hours', 'lezen'), (intern.backup_nacht_af(), now() - interval '2 hours', 'bewaren');
create temp table mail2 on commit drop as select intern.backup_bericht() b;
select is((select (b ->> 'soort') || ' ' || (b ->> 'fout') || ' ' || (b ->> 'pogingen') from mail2), 'geen bewaren 2', 'geen kopie van vannacht: een waarschuwing, met waar het misging');
select is((select (b -> 'vorige' ->> 'nacht')::date - (b ->> 'nacht')::date || ' ' || (b -> 'vorige' ->> 'dagen') from mail2), '-1 27', 'van wanneer de laatste goede is, en hoe lang die nog blijft');
select is((select (b ->> 'gelukt') || ' van ' || (b ->> 'nachten') from mail2), '1 van 2', 'een mislukte nacht telt mee, hoe vaak er ook geprobeerd is');
select is(pg_temp.mail(false) || ', ' || pg_temp.mail() || ', ' || coalesce(pg_temp.mail(), 'niets'), 'geen, geen, niets', 'de mail mislukt een keer: opnieuw, en daarna niet meer');

-- een kopie waar iets mee is
select pg_temp.kopie(0, '{films}');
select is(pg_temp.mail(false), 'kijk ["films"]', 'later die dag lukt er toch een, met veel minder films: ook daarover een mail');
select is(pg_temp.mail(false) || ', ' || pg_temp.mail(false), 'kijk ["films"], kijk ["films"]', 'de maildienst ligt eruit: het bericht blijft open');
select pg_temp.nacht_later(); select pg_temp.kopie(0);
select is((select (b ->> 'soort') || ' ' || ((b ->> 'nacht')::date - intern.backup_nacht_af()) from intern.backup_bericht() b), 'kijk -1', 'ook na een nieuwe, gewone nacht');
select is(pg_temp.mail(), 'kijk ["films"]', 'en dan gaat hij alsnog');
select is(pg_temp.mail(), null, 'één keer');
select pg_temp.nacht_later(); select pg_temp.kopie(0, '{slot}'); update intern.mail_stand set backup_maand = null;
select is(pg_temp.mail() || ', ' || coalesce(pg_temp.mail(), 'niets'), 'kijk ["slot"], niets', 'op zo''n dag geen mail dat alles goed gaat');
select pg_temp.nacht_later();
select is(pg_temp.mail() || ', ' || coalesce(pg_temp.mail(), 'niets'), 'geen, niets', 'en zonder kopie ook niet');

delete from intern.backups; update intern.mail_stand set backup_nacht = null, backup_maand = null;
select pg_temp.kopie(n) from generate_series(0, 40) n where n <> 3;
select is((select (b ->> 'gelukt') || ' van ' || (b ->> 'nachten') from intern.backup_bericht() b), '27 van 28', 'later gaat het over de laatste 28 nachten');
delete from intern.backups where nacht > intern.backup_nacht_af() - 30;
select is((select (b ->> 'soort') || ' ' || (b -> 'vorige' ->> 'dagen') from intern.backup_bericht() b), 'geen -2', 'al 30 nachten niets: de laatste goede is bij Cloudflare ook weg');

-- ---------- een extra kopie, vlak voor een migratie (migratie 45) ----------
reset role;
select ok(not has_function_privilege('service_role', 'intern.backup_extra()', 'execute') and not has_function_privilege('authenticated', 'intern.backup_extra()', 'execute'), 'om een extra kopie vragen kan alleen bij de database zelf');
delete from intern.backups; delete from intern.instellingen;
update intern.mail_stand set backup_bezig_at = null, backup_nacht = null, backup_maand = null, backup_extra_at = null;
select is(intern.backup_extra(), null, 'extra: het adres is nog niet bekend');
insert into intern.instellingen (sleutel, waarde) values ('project_url', 'https://proef.supabase.co');
insert into intern.backups (nacht, begonnen_at, klaar_at, naam, bytes, sha256, rijen, migratie, slot, accounts, films)
  select intern.backup_nacht(), now() - interval '6 minutes', now() - interval '6 minutes', 'gewoon', 1, repeat('a', 64), '{}', '1', 'einde1', er.accounts, er.films from er;
select is((select count(*)::int from intern.backup_claim()), 0, 'de kopie van vannacht is er: geen nieuwe');
select isnt(intern.backup_extra(), null, 'extra: de functie wordt gebeld');
create temp table extra1 on commit drop as select * from intern.backup_claim();
select is((select count(*)::int from extra1), 1, 'extra: mag, ook al is er vannacht een kopie gemaakt');
select is((select count(*)::int from intern.backup_claim()), 0, 'extra: één keer vragen is één kopie');
select isnt(intern.backup_extra(), null, 'nog een keer vragen');
select is((select count(*)::int from intern.backup_claim()), 0, 'extra: niet terwijl er een loopt');
select is(intern.backup_klaar((select id from extra1), pg_temp.gegevens()), true, 'extra: gelukt naast de gewone van die nacht');
select is((select count(*)::int from intern.backups where nacht = intern.backup_nacht() and klaar_at is not null), 2, 'er zijn nu twee kopieën van deze nacht');
update intern.backups set nacht = intern.backup_nacht_af();
select is((select (intern.backup_bericht() ->> 'gelukt')::int), 1, 'de mail telt één gelukte nacht, geen twee');
update intern.mail_stand set backup_extra_at = now() - interval '11 minutes'; delete from intern.backups where extra;
update intern.backups set nacht = intern.backup_nacht();
select is((select count(*)::int from intern.backup_claim()), 0, 'een oude vraag telt niet meer');

select * from finish();
rollback;
