-- pgTAP-tests voor migratie 26 en 31 (fase 3, stap 4): de bak met plaatjes van Ontdek en het opruimen (na een dag).
-- Accounts: A = gewone gebruiker, F = beheerder.
-- Draaien: npm run db:test (op het testproject). Eén transactie met rollback: er blijft niets achter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(34);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@test.invalid'),
  ('ffffffff-0000-4000-8000-000000000006', 'f@test.invalid');
insert into intern.beheerders (user_id) values ('ffffffff-0000-4000-8000-000000000006');
delete from public.makers; delete from public.filmhuizen; delete from intern.ontdek_weg; delete from intern.instellingen;

-- ---------- de bak ----------
select ok((select public from storage.buckets where id = 'ontdek'), 'plaatjes zijn te bekijken zonder inloggen');
select is((select file_size_limit from storage.buckets where id = 'ontdek'), 2097152::bigint, 'hooguit 2 MB per plaatje');
select is((select allowed_mime_types from storage.buckets where id = 'ontdek'), array['image/webp', 'image/jpeg', 'image/png'], 'alleen plaatjes, geen svg');

set local role authenticated;
set local request.jwt.claims = '{"sub":"ffffffff-0000-4000-8000-000000000006","role":"authenticated"}';
select lives_ok($$ insert into storage.objects (bucket_id, name) values ('ontdek', 'makers/test-yara.webp') $$, 'een beheerder zet er een plaatje in');
select is((select count(*)::int from storage.objects where name = 'makers/test-yara.webp'), 1, 'en ziet het staan');
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('ontdek', 'makers/test-stout.webp') $$, '42501', null, 'een gewone gebruiker kan er niets in zetten');
select is((select count(*)::int from storage.objects where bucket_id = 'ontdek'), 0, 'en niet opvragen wat erin staat');
update storage.objects set name = 'makers/test-stuk.webp' where bucket_id = 'ontdek';
set local role anon;
set local request.jwt.claims = '{}';
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('ontdek', 'makers/test-anon.webp') $$, '42501', null, 'zonder account ook niet');
select is((select count(*)::int from storage.objects where bucket_id = 'ontdek'), 0, 'en ook geen lijst');
reset role;
select is((select count(*)::int from storage.objects where name = 'makers/test-yara.webp'), 1, 'een gewone gebruiker kan niets wijzigen');

-- ---------- rechten ----------
select ok(not (select relrowsecurity is not true from pg_class where oid = 'intern.ontdek_weg'::regclass)
  and not has_table_privilege('authenticated', 'intern.ontdek_weg', 'select')
  and not has_table_privilege('service_role', 'intern.ontdek_weg', 'select'), 'de lijst zelf is niet te lezen');
select ok(not has_function_privilege('authenticated', 'public.ontdek_weg_lijst()', 'execute')
  and not has_function_privilege('anon', 'public.ontdek_weg_lijst()', 'execute')
  and not has_function_privilege('authenticated', 'public.ontdek_weg_klaar(text[])', 'execute')
  and not has_function_privilege('anon', 'public.ontdek_weg_klaar(text[])', 'execute'), 'opruimen is niet voor gebruikers');
select ok(has_function_privilege('service_role', 'public.ontdek_weg_lijst()', 'execute')
  and has_function_privilege('service_role', 'public.ontdek_weg_klaar(text[])', 'execute'), 'wel voor de Edge Function');
select ok(not has_function_privilege('service_role', 'intern.ontdek_ruim_op()', 'execute')
  and not has_function_privilege('authenticated', 'intern.ontdek_ruim_op()', 'execute'), 'bellen doet alleen de cron');
select is((select schedule from cron.job where jobname = 'kijkboek-ontdek-beelden'), '47 * * * *', 'elk uur');

-- ---------- wat weg mag ----------
insert into public.makers (id, voornaam, achternaam, foto, foto_klein, citaat_nl, toestemming_op) values
  ('10000000-0000-4000-8000-000000000001', 'Yara', 'Boumans', 'makers/yara.webp', 'makers/yara-klein.webp', 'Hallo.', '2027-01-02'),
  ('10000000-0000-4000-8000-000000000002', 'Bo', 'Tan', 'makers/bo.webp', null, 'Hoi.', '2027-01-02');
insert into public.makers_items (id, maker_id, titel, beeld, toestemming_op) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Frituur', 'films/frituur.webp', '2027-01-02'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 'Zee', 'films/zee.webp', '2027-01-02');
insert into public.filmhuizen (id, naam, plaats, tekening_aan, tekening_uit, toestemming_op) values
  ('30000000-0000-4000-8000-000000000001', 'De Fuik', 'Den Helder', 'huizen/boot-aan.webp', 'huizen/boot-uit.webp', '2027-01-02');
select is((select count(*)::int from intern.ontdek_weg), 0, 'invoeren: niets hoeft weg');
update public.makers set woonplaats = 'Heerlen' where voornaam = 'Yara';
select is((select count(*)::int from intern.ontdek_weg), 0, 'iets anders wijzigen: de foto blijft');
select is(intern.ontdek_ruim_op(), null, 'niets ligt: de cron belt niet');
update public.makers set foto = 'makers/bo-2.webp' where voornaam = 'Bo';
select is((select array_agg(pad) from intern.ontdek_weg), array['makers/bo.webp'], 'een andere foto: de oude mag weg');
select is(intern.ontdek_ruim_op(), null, 'adres nog niet bekend: de cron belt niet');
insert into intern.instellingen (sleutel, waarde) values ('project_url', 'https://voorbeeld.supabase.co');
select is(intern.ontdek_ruim_op(), null, 'het ligt er nog geen dag: de cron belt nog niet');
select is((select count(*)::int from intern.ontdek_weg_lijst()), 0, 'en er mag ook nog niets weg');
update intern.ontdek_weg set created_at = now() - interval '25 hours';
select isnt(intern.ontdek_ruim_op(), null, 'na een dag: de cron belt');
select is((select url from net.http_request_queue order by id desc limit 1), 'https://voorbeeld.supabase.co/functions/v1/ontdek-opruimen', 'de goede functie');

delete from public.makers where voornaam = 'Yara';
delete from public.filmhuizen;
select is((select array_agg(pad order by pad) from intern.ontdek_weg), array['films/frituur.webp', 'huizen/boot-aan.webp', 'huizen/boot-uit.webp',
  'makers/bo.webp', 'makers/yara-klein.webp', 'makers/yara.webp'], 'maker verwijderd: ook het beeld van zijn film mag weg');

update intern.ontdek_weg set created_at = now() - interval '25 hours';

-- het oude plaatje toch weer gebruikt: dan blijft het
update public.makers set foto_klein = 'makers/bo.webp' where voornaam = 'Bo';
set local role service_role;
select is((select array_agg(pad order by pad) from public.ontdek_weg_lijst()), array['films/frituur.webp', 'huizen/boot-aan.webp', 'huizen/boot-uit.webp',
  'makers/yara-klein.webp', 'makers/yara.webp'], 'wat weer gebruikt wordt, blijft');
select is((select public.ontdek_weg_klaar(array['films/frituur.webp', 'makers/yara.webp', 'films/zee.webp'])), 2, 'afgevinkt wat echt weg is');
select is((select count(*)::int from public.ontdek_weg_lijst()), 3, 'de rest komt de volgende keer');
reset role;
select is((select count(*)::int from intern.ontdek_weg where pad = 'makers/bo.webp'), 0, 'en is van de lijst af');

-- twee makers met hetzelfde plaatje: pas weg als de laatste het niet meer gebruikt
delete from intern.ontdek_weg;
update public.makers_items set beeld = 'makers/bo-2.webp' where titel = 'Zee';
update public.makers set foto = null, foto_klein = null where voornaam = 'Bo';
update intern.ontdek_weg set created_at = now() - interval '25 hours';
select is((select array_agg(pad order by pad) from intern.ontdek_weg_lijst()), array['films/zee.webp', 'makers/bo.webp'], 'gedeeld plaatje: blijft zolang iemand het gebruikt');
delete from public.makers;
update intern.ontdek_weg set created_at = now() - interval '25 hours';
select ok((select array_agg(pad) from intern.ontdek_weg_lijst()) @> array['makers/bo-2.webp'], 'daarna mag het weg');

-- een maker opnieuw invoeren met dezelfde naam: de nieuwe foto staat al klaar vóór de rij er is
delete from intern.ontdek_weg;
insert into public.makers (id, voornaam, achternaam, foto, citaat_nl, toestemming_op) values ('10000000-0000-4000-8000-000000000003', 'Yara', 'Boumans', 'makers/yara.webp', 'Hallo.', '2027-01-02');
insert into intern.ontdek_weg (pad, created_at) values ('makers/yara.webp', now() - interval '3 days');
delete from public.makers;
select is((select count(*)::int from intern.ontdek_weg_lijst()), 0, 'opnieuw los: de dag begint opnieuw, de nieuwe foto blijft');
insert into public.makers (id, voornaam, achternaam, foto, citaat_nl, toestemming_op) values ('10000000-0000-4000-8000-000000000004', 'Yara', 'Boumans', 'makers/yara.webp', 'Hallo.', '2027-01-02');
update intern.ontdek_weg set created_at = now() - interval '25 hours';
select is((select count(*)::int from intern.ontdek_weg_lijst()), 0, 'is de rij er weer, dan mag de foto niet weg');
select is((select count(*)::int from intern.ontdek_weg), 0, 'en gaat hij van de lijst af');

select * from finish();
rollback;
