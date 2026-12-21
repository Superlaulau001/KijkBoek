-- pgTAP-tests voor migratie 19 (review ronde 2, punt 4): de rem op de meldingenmail. meldingen_claim en
-- meldingen_vrijgeven alleen voor de Edge Function (service_role); hooguit één mail zolang er al gemailde meldingen open
-- staan; een mislukte mail gaat later alsnog mee.
-- Draaien: npm run db:test (op het testproject). Eén transactie met rollback: er blijft niets achter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@test.invalid'),
  ('cccccccc-0000-4000-8000-000000000003', 'c@test.invalid');
insert into intern.meldingen (melder, soort, doel, film_id, reden, created_at) values
  ('cccccccc-0000-4000-8000-000000000003', 'tmdb_review', '000000000000000000000001', 1, 'spam', now() - interval '3 minutes'),
  ('cccccccc-0000-4000-8000-000000000003', 'tmdb_review', '000000000000000000000002', 1, 'haat', now() - interval '2 minutes'),
  ('cccccccc-0000-4000-8000-000000000003', 'tmdb_review', '000000000000000000000003', 1, 'spam', now() - interval '1 minute');

select ok(not has_function_privilege('authenticated', 'public.meldingen_claim()', 'execute')
  and not has_function_privilege('anon', 'public.meldingen_claim()', 'execute')
  and not has_function_privilege('authenticated', 'public.meldingen_vrijgeven(uuid[])', 'execute'), 'niet voor gebruikers');
select ok(has_function_privilege('service_role', 'public.meldingen_claim()', 'execute')
  and has_function_privilege('service_role', 'public.meldingen_vrijgeven(uuid[])', 'execute'), 'wel voor de Edge Function');

set local role service_role;
create temp table eerste on commit drop as select * from public.meldingen_claim();
select is((select count(*)::int from eerste), 3, 'de eerste keer: alle drie, in één keer gemarkeerd');
select is((select count(*)::int from public.meldingen_claim()), 0, 'meteen nog eens: niets (dus nooit dubbel)');
select is(public.meldingen_vrijgeven((select array_agg(id) from eerste)), 3, 'mail mislukt: weer vrijgeven');
select is((select count(*)::int from public.meldingen_claim()), 3, 'dan gaan ze de volgende keer alsnog mee');

reset role;
insert into intern.meldingen (melder, soort, doel, film_id, reden) values
  ('cccccccc-0000-4000-8000-000000000003', 'tmdb_review', '000000000000000000000004', 1, 'spam');
set local role service_role;
select is((select count(*)::int from public.meldingen_claim()), 0, 'nieuwe melding terwijl de gemailde nog open staan: geen nieuwe mail');

reset role;
update intern.meldingen set status = 'afgehandeld', besluit = 'laten', afgehandeld_at = now() where gemaild_at is not null;
set local role service_role;
select is((select count(*)::int from public.meldingen_claim()), 1, 'alles afgehandeld: de melding die bleef wachten gaat nu mee');
select is((select count(*)::int from public.meldingen_claim()), 0, 'en daarna weer niets');
select is(public.meldingen_vrijgeven(array['00000000-0000-4000-8000-000000000000'::uuid]), 0, 'vrijgeven van iets onbekends doet niets');

reset role;
update intern.meldingen set status = 'afgehandeld', besluit = 'laten', afgehandeld_at = now();
insert into intern.meldingen (melder, soort, doel, film_id, reden) values
  ('cccccccc-0000-4000-8000-000000000003', 'tmdb_review', '000000000000000000000005', 1, 'spam');
set local role service_role;
select is((select count(*)::int from public.meldingen_claim()), 1, 'een nieuwe melding na een lege rij: wel een mail');

select * from finish();
rollback;
