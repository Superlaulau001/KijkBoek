-- pgTAP-tests voor migratie 56 (keuring van 29 december 2026, nummer 64, 103, 123 en 125): verborgen TMDB-reviews ook voor wie rondkijkt, geen vals alarm over de mail,
-- een naam die na het terugzetten van een backup weer te zien is, en weten of je een groepsnaam zelf gaf.
-- Accounts: A = anna_a (maakt de groep), B = bob_b (lid), C = cas_c (beheerder van de app).
-- Draaien: npm run db:test (op het testproject). Eén transactie met rollback: er blijft niets achter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

create function pg_temp.id(n int) returns uuid language sql immutable as $$ select ('5e560000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.als(n int) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub', pg_temp.id(n), 'role', 'authenticated')::text, true) $$;
create function pg_temp.review(n int) returns text language sql immutable as $$ select lpad(n::text, 24, 'a') $$;
delete from intern.verborgen where true; delete from intern.meldingen where true; delete from intern.quiz_mails where true;
insert into auth.users (id, email) select pg_temp.id(n), 'k' || n || '@test.invalid' from generate_series(1, 3) n;
insert into public.profielen (user_id, gebruikersnaam, weergavenaam, bio, code) values
  (pg_temp.id(1), 'anna_a', 'Anna', null, 'yyyy2222'), (pg_temp.id(2), 'bob_b', 'Bob', 'Hoi', 'yyyy2223'), (pg_temp.id(3), 'cas_c', 'Cas', null, 'yyyy2224');
insert into public.vriendschappen (a, b, aangevraagd_door, status, geaccepteerd_at) values (pg_temp.id(1), pg_temp.id(2), pg_temp.id(1), 'vrienden', now());

-- ---------- 103: verborgen TMDB-reviews ----------
insert into intern.verborgen (soort, doel, reden) values ('tmdb_review', pg_temp.review(1), 'beheer'), ('review', gen_random_uuid()::text, 'beheer');
set local role anon;
select results_eq('select review from public.tmdb_verborgen', array[pg_temp.review(1)], 'zonder account: je ziet welke reviews van TMDB weg zijn, en niets over andere soorten');
select throws_ok($$ insert into public.tmdb_verborgen (review) values ('x') $$, '42501', null, 'zonder account kun je er niets bij zetten');
select throws_ok($$ delete from public.tmdb_verborgen where true $$, '42501', null, 'en niets weghalen');
set local role authenticated; select pg_temp.als(2);
select is((select count(*)::int from public.tmdb_verborgen where review in (pg_temp.review(1), pg_temp.review(2))), 1, 'met een account ook');
select throws_ok($$ insert into public.tmdb_verborgen (review) values ('x') $$, '42501', null, 'ook dan kun je er niets bij zetten');
reset role;
delete from intern.verborgen where soort = 'tmdb_review';
select is_empty('select 1 from public.tmdb_verborgen', 'zet beheer hem terug, dan staat hij er niet meer in');

-- ---------- 123: geen vals alarm over de mail ----------
create function pg_temp.mail() returns boolean language sql as $$ select 'mail' = any (intern.gezond()) $$;
insert into intern.meldingen (id, melder, soort, doel, reden, created_at) values (pg_temp.id(11), pg_temp.id(1), 'tmdb_review', pg_temp.review(3), 'spam', now() - interval '3 hours');
select ok(pg_temp.mail(), 'een melding wacht drie uur en er ging nog geen mail: dat is een storing');
update intern.meldingen set gemaild_at = now() - interval '3 hours' where id = pg_temp.id(11);
insert into intern.meldingen (id, melder, soort, doel, reden, created_at) values (pg_temp.id(12), pg_temp.id(1), 'tmdb_review', pg_temp.review(4), 'spam', now() - interval '3 hours');
select ok(not pg_temp.mail(), 'er ligt al een gemelde review waar een mail over ging: de volgende wacht met opzet op de ochtendmail');
update intern.meldingen set created_at = now() - interval '27 hours' where id = pg_temp.id(12);
select ok(pg_temp.mail(), 'maar komt die ochtendmail ook niet, dan wel');
update intern.meldingen set created_at = now() - interval '3 hours' where id = pg_temp.id(12);
update intern.meldingen set status = 'afgehandeld', afgehandeld_at = now() - interval '1 hour', gemaild_at = now() - interval '5 hours' where id = pg_temp.id(11);
select ok(not pg_temp.mail(), 'de eerste is intussen afgehandeld: de tweede wacht nog steeds op de ochtendmail');
update intern.meldingen set afgehandeld_at = now() - interval '4 hours' where id = pg_temp.id(11);
select ok(pg_temp.mail(), 'was de eerste al afgehandeld toen de tweede kwam, dan had er meteen een mail moeten gaan');
delete from intern.meldingen where true;

-- ---------- 64: gaf je de naam zelf? ----------
set local role authenticated; select pg_temp.als(1);
select lives_ok($$ select public.maak_groep(pg_temp.id(21), 'Zondagfilm', array['bob_b']) $$, 'een groep');
create function pg_temp.naamgever() returns text language sql as $$ select string_agg(l.gebruikersnaam || '=' || coalesce(l.naam_zelf::text, '-'), ',' order by l.gebruikersnaam) from public.groep_leden(pg_temp.id(21)) l $$;
select is(pg_temp.naamgever(), 'anna_a=true,bob_b=false', 'Anna gaf de naam, en ziet dat bij zichzelf');
select pg_temp.als(2);
select is(pg_temp.naamgever(), 'anna_a=false,bob_b=false', 'Bob hoort niet wie het was');
select throws_ok($$ select public.meld('groep', pg_temp.id(99)::text, 'spam') $$, 'P0001', 'niet-gevonden', 'een groep waar je niet in zit');
select ok(public.meld('groep', pg_temp.id(21)::text, 'spam'), 'Bob meldt de naam');

-- ---------- 125: verborgen, en na een backup weer te zien ----------
reset role;
select pg_temp.als(3);   -- de beheerder doet het, niet Bob zelf
select lives_ok($$ select intern.verberg('groep', pg_temp.id(21)::text, pg_temp.id(1), 'beheer'), intern.verberg('profiel', pg_temp.id(2)::text, pg_temp.id(2), 'beheer') $$, 'verbergen');
create function pg_temp.stand() returns text language sql as $$ select concat_ws('|', g.naam, p.weergavenaam, coalesce(p.bio, '-'), (select string_agg(coalesce(v.oud ->> 'naam', v.oud ->> 'weergavenaam'), ',' order by v.soort) from intern.verborgen v))
  from intern.gesprekken g, public.profielen p where g.id = pg_temp.id(21) and p.user_id = pg_temp.id(2) $$;
select is(pg_temp.stand(), 'Groep|bob_b|-|Zondagfilm,Bob', 'de namen zijn weg, en bewaard voor als je ze terugzet');
-- een backup van vóór het verbergen: de namen staan er weer, en dat ze verborgen zijn heeft het draaiboek overgenomen
update intern.gesprekken set naam = 'Zondagfilm' where id = pg_temp.id(21);
update public.profielen set weergavenaam = 'Bob', bio = 'Hoi' where user_id = pg_temp.id(2);
select lives_ok($$ select intern.verberg('groep', pg_temp.id(21)::text, pg_temp.id(1), 'beheer'), intern.verberg('profiel', pg_temp.id(2)::text, pg_temp.id(2), 'beheer') $$, 'nog eens verbergen');
select is(pg_temp.stand(), 'Groep|bob_b|-|Zondagfilm,Bob', 'dan zijn ze weer weg');
select lives_ok($$ select intern.verberg('groep', pg_temp.id(21)::text, pg_temp.id(1), 'automatisch'), intern.verberg('profiel', pg_temp.id(2)::text, pg_temp.id(2), 'automatisch') $$, 'was het al verborgen, dan verandert er niets');
select is(pg_temp.stand(), 'Groep|bob_b|-|Zondagfilm,Bob', 'ook niet aan de naam die we bewaren');
select is((select string_agg(v.reden, ',') from intern.verborgen v where v.soort in ('groep', 'profiel')), 'beheer,beheer', 'en niet wie het deed');
select lives_ok($$ select intern.zet_terug('groep', pg_temp.id(21)::text), intern.zet_terug('profiel', pg_temp.id(2)::text) $$, 'terugzetten');
select is(pg_temp.stand(), 'Zondagfilm|Bob|Hoi', 'dan staan de echte namen er weer');

select * from finish();
rollback;
