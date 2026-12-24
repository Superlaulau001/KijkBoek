-- pgTAP-tests voor migratie 33: Ontdek geeft elke gepubliceerde maker met een gepubliceerde film, ook wie nog nooit maker van de week was.
-- Draaien: npm run db:test (op het testproject). Eén transactie met rollback: er blijft niets achter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);
delete from public.makers; delete from public.filmhuizen;

insert into public.makers (id, voornaam, achternaam, foto, citaat_nl, toestemming_op, gepubliceerd)
select ('00000000-0000-4000-8000-00000000000' || n)::uuid, 'Proef', 'Maker' || n, 'makers/p' || n || '.webp', 'Hoi', '2026-12-01', n <> 5 from generate_series(1, 6) n;
insert into public.makers_items (maker_id, titel, minuten, beeld, toestemming_op, gepubliceerd)
select id, 'Film van ' || achternaam, 10, 'films/p.webp', '2026-12-01', achternaam <> 'Maker6' from public.makers;

select is(jsonb_array_length(intern.ontdek_op('2026-12-24') -> 'makers'), 4, 'nog geen maker van de week: de vier makers komen toch mee');
select is(intern.ontdek_op('2026-12-24') -> 'week', 'null'::jsonb, 'maar er is dan geen week');

insert into public.maker_weken (maandag, maker_id) values ('2026-12-21', '00000000-0000-4000-8000-000000000001'), ('2027-01-04', '00000000-0000-4000-8000-000000000002');
create temp table o on commit drop as select intern.ontdek_op('2026-12-24') as j;
select is((select jsonb_path_query_array(j, '$.makers[*].achternaam') from o), '["Maker1","Maker2","Maker3","Maker4"]'::jsonb, 'één week ingevuld: alle vier, zonder het concept en zonder wie geen zichtbare film heeft');
select is((select jsonb_array_length(j -> 'films') from o), 4, 'met hun films');
select ok((select position('Maker5' in j::text) = 0 and position('Maker6' in j::text) = 0 from o), 'van een concept komt niets mee');
select is((select j -> 'week' ->> 'maker_id' from o), '00000000-0000-4000-8000-000000000001', 'de maker van de week blijft wie gekozen is');
select is((select j -> 'klas' -> 'maker_ids' from o), '["00000000-0000-4000-8000-000000000001"]'::jsonb, 'de klas blijft: alleen wie al maker van de week was');
select ok((select position('2027-01-04' in j::text) = 0 from o), 'wie er een volgende maandag komt, staat er niet in');
select is(jsonb_array_length(intern.ontdek_op('2027-01-05') -> 'makers'), 4, 'na nieuwjaar staan ze er nog allemaal');

update public.makers set gepubliceerd = false where achternaam = 'Maker3';
select is(jsonb_array_length(intern.ontdek_op('2026-12-24') -> 'makers'), 3, 'van Ontdek gehaald: meteen weg');
select ok(not has_function_privilege('authenticated', 'intern.ontdek_op(date)', 'execute') and not has_function_privilege('anon', 'intern.ontdek_op(date)', 'execute'),
  'een andere dag vragen kan nog steeds alleen intern');
select * from finish();
rollback;
