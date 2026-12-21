-- pgTAP-tests voor migratie 16 (blok S6c, beheer): ben_ik_beheerder voor de app; meldingen_te_mailen en
-- meldingen_gemaild alleen voor de Edge Function (service_role), nooit voor gebruikers.
-- Accounts: A = film_fan (meldt), B = bob_kijkt (gemeld), F = fien_f (beheerder).
-- Draaien: npm run db:test (op het testproject). Eén transactie met rollback: er blijft niets achter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@test.invalid'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@test.invalid'),
  ('ffffffff-0000-4000-8000-000000000006', 'f@test.invalid');
insert into public.profielen (user_id, gebruikersnaam, weergavenaam, openbaar, code) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'film_fan', 'Anna', true, 'aaaa6666'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bob_kijkt', 'Bob', true, 'bbbb6666'),
  ('ffffffff-0000-4000-8000-000000000006', 'fien_f', 'Fien', true, 'ffff6666');
insert into intern.beheerders (user_id) values ('ffffffff-0000-4000-8000-000000000006');
-- wat er van eerder op de server staat, telt in deze test niet mee (wordt teruggedraaid)
update intern.meldingen set gemaild_at = now() where gemaild_at is null;

-- ---------- rechten ----------
select ok(not has_function_privilege('anon', 'public.ben_ik_beheerder()', 'execute'), 'anon kan niet vragen of hij beheerder is');
select ok(has_function_privilege('authenticated', 'public.ben_ik_beheerder()', 'execute'), 'ingelogd wel');
select ok(not has_function_privilege('authenticated', 'public.meldingen_te_mailen()', 'execute')
  and not has_function_privilege('authenticated', 'public.meldingen_gemaild(uuid[])', 'execute')
  and not has_function_privilege('anon', 'public.meldingen_te_mailen()', 'execute'), 'mailfuncties niet voor gebruikers');
select ok(has_function_privilege('service_role', 'public.meldingen_te_mailen()', 'execute')
  and has_function_privilege('service_role', 'public.meldingen_gemaild(uuid[])', 'execute'), 'wel voor de Edge Function (service_role)');

-- ---------- ben ik beheerder ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select is(public.ben_ik_beheerder(), false, 'A is geen beheerder');
select throws_ok($$ select * from public.meldingen_te_mailen() $$, '42501', null, 'A kan de mailfunctie niet aanroepen');
select is(public.meld('profiel', 'bob_kijkt', 'spam'), true, 'A meldt B');
select is(public.meld('tmdb_review', '5f1a2b3c4d5e6f7a8b9c0d1e', 'anders', 'reclame', 550), true, 'A meldt een TMDB-review');
set local request.jwt.claims = '{"sub":"ffffffff-0000-4000-8000-000000000006","role":"authenticated"}';
select is(public.ben_ik_beheerder(), true, 'F is beheerder');

-- ---------- de Edge Function ----------
set local role service_role;
create temp table m on commit drop as select * from public.meldingen_te_mailen();
select is((select count(*)::int from m), 2, 'twee nieuwe meldingen om over te mailen');
select is((select array_agg(soort order by soort) from m), array['profiel', 'tmdb_review'], 'alleen soort en reden, geen inhoud');
select is(public.meldingen_gemaild((select array_agg(id) from m)), 2, 'als gemaild gemarkeerd');
select is((select count(*)::int from public.meldingen_te_mailen()), 0, 'daarna niets meer te mailen');
select is(public.meldingen_gemaild((select array_agg(id) from m)), 0, 'nog een keer markeren doet niets');

-- een afgehandelde melding hoeft geen mail meer
reset role;
insert into intern.meldingen (melder, soort, doel, doel_user, reden, status, besluit, afgehandeld_at)
values ('ffffffff-0000-4000-8000-000000000006', 'profiel', 'bbbbbbbb-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000002',
        'spam', 'afgehandeld', 'laten', now());
set local role service_role;
select is((select count(*)::int from public.meldingen_te_mailen()), 0, 'afgehandeld: geen mail');

select * from finish();
rollback;
