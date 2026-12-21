-- pgTAP-tests voor migratie 20 (review ronde 2, punt 6): mijn_moderatie() voor 'Mijn gegevens downloaden': je schorsing,
-- wat er van jou verborgen is en meldingen over jouw inhoud, zonder melder en zonder toelichting.
-- Accounts: A = film_fan (schrijft de review), C = carla_c en D = dirk_d (melders).
-- Draaien: npm run db:test (op het testproject). Eén transactie met rollback: er blijft niets achter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@test.invalid'),
  ('cccccccc-0000-4000-8000-000000000003', 'c@test.invalid'),
  ('dddddddd-0000-4000-8000-000000000004', 'd@test.invalid');
insert into public.profielen (user_id, gebruikersnaam, weergavenaam, bio, openbaar, code, created_at) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'film_fan', 'Anna', 'Ik kijk alles', true, 'aaaa5555', now() - interval '30 days'),
  ('cccccccc-0000-4000-8000-000000000003', 'carla_c', 'Carla', null, true, 'cccc5555', now() - interval '30 days'),
  ('dddddddd-0000-4000-8000-000000000004', 'dirk_d', 'Dirk', null, true, 'dddd5555', now() - interval '30 days');
insert into public.kijkbeurten (id, user_id, film_key, d, r, rev, at, openbaar, created_at) values
  ('a0000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'm10', '2026-12-01', 80, 'Vervelende review', 1, true, now() - interval '1 hour');

select ok(not has_function_privilege('anon', 'public.mijn_moderatie()', 'execute'), 'anon niet');
select ok(has_function_privilege('authenticated', 'public.mijn_moderatie()', 'execute'), 'ingelogd wel');

set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select is(public.mijn_moderatie(), '{"geschorst_sinds": null, "verborgen": [], "meldingen_over_jou": []}'::jsonb, 'niets over je: alles leeg');

set local request.jwt.claims = '{"sub":"cccccccc-0000-4000-8000-000000000003","role":"authenticated"}';
select ok(public.meld('review', 'a0000000-0000-4000-8000-000000000001', 'haat', 'Ik ben Carla en vind dit gemeen'), 'C meldt de review');
set local request.jwt.claims = '{"sub":"dddddddd-0000-4000-8000-000000000004","role":"authenticated"}';
select ok(public.meld('profiel', 'film_fan', 'spam'), 'D meldt het profiel');
reset role;
select intern.verberg('profiel', 'aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'beheer');
insert into intern.geschorst (user_id) values ('aaaaaaaa-0000-4000-8000-000000000001');

set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select ok(public.mijn_moderatie()->>'geschorst_sinds' is not null, 'A ziet dat hij geschorst is');
select is(public.mijn_moderatie()->'verborgen'->0->'oud', '{"bio": "Ik kijk alles", "weergavenaam": "Anna"}'::jsonb,
  'en dat zijn profiel verborgen is, met de bewaarde oude naam en bio');
select is((select array_agg((x->>'soort') || ':' || (x->>'reden') || ':' || coalesce(x->>'gemeld', '-') order by x->>'soort')
           from jsonb_array_elements(public.mijn_moderatie()->'meldingen_over_jou') x),
  array['profiel:spam:Anna · Ik kijk alles', 'review:haat:Vervelende review'], 'de meldingen over hem, met wat er gemeld is');
select ok(not exists (select 1 from jsonb_array_elements(public.mijn_moderatie()->'meldingen_over_jou') x
                      where x ? 'melder' or x ? 'toelichting' or x::text like '%carla%' or x::text like '%Carla%'),
  'nooit wie er meldde of de toelichting');

set local request.jwt.claims = '{"sub":"cccccccc-0000-4000-8000-000000000003","role":"authenticated"}';
select is(jsonb_array_length(public.mijn_moderatie()->'meldingen_over_jou'), 0, 'je eigen meldingen over een ander staan er niet in');

select * from finish();
rollback;
