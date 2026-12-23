-- pgTAP-tests voor migratie 32: een account dat nooit bevestigd is, gaat na 14 dagen weg; elk ander account blijft.
-- Draaien: node tools/db-lokaal.mjs <map> onbevestigd; na akkoord npm run db:test. Eén transactie met rollback: er blijft niets achter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

create function pg_temp.nr(n int) returns uuid language sql immutable as $$ select ('a0000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.over() returns int[] language sql as $$
  select array_agg(n order by n) from generate_series(1, 12) n where exists (select 1 from auth.users u where u.id = pg_temp.nr(n)) $$;
insert into auth.users (id, email, created_at, confirmation_sent_at, email_confirmed_at, phone_confirmed_at, last_sign_in_at, invited_at)
select pg_temp.nr(n), 'o' || n || '@test.invalid', t.gemaakt, t.code, t.mail, t.tel, t.binnen, t.genodigd from (values
  (1, now() - interval '20 days', now() - interval '20 days', null::timestamptz, null::timestamptz, null::timestamptz, null::timestamptz),   -- weg
  (2, now() - interval '13 days', now() - interval '13 days', null, null, null, null),                          -- nog geen 14 dagen
  (3, now() - interval '90 days', now() - interval '2 days', null, null, null, null),                           -- vroeg net een nieuwe code
  (4, now() - interval '90 days', now() - interval '90 days', now() - interval '90 days', null, null, null),    -- bevestigd
  (5, now() - interval '90 days', now() - interval '90 days', null, now() - interval '90 days', null, null),    -- telefoon bevestigd
  (6, now() - interval '90 days', now() - interval '90 days', null, null, now() - interval '90 days', null),    -- ooit ingelogd
  (7, now() - interval '90 days', null, null, null, null, now() - interval '90 days'),                          -- uitgenodigd
  (8, now() - interval '90 days', null, null, null, null, null),                                                -- weg (nooit een code verstuurd)
  (9, now() - interval '90 days', null, null, null, null, null),                                                -- heeft een profiel
  (10, now() - interval '90 days', null, null, null, null, null),                                               -- heeft een film
  (11, now() - interval '90 days', null, null, null, null, null),                                               -- heeft een kijkbeurt
  (12, null, null, null, null, null, null)                                                                      -- geen datum bekend: niets doen
) t(n, gemaakt, code, mail, tel, binnen, genodigd);
insert into public.profielen (user_id, gebruikersnaam, weergavenaam, code) values (pg_temp.nr(9), 'negen_onb', 'Negen', 'nnnn6666');
insert into public.films (id, user_id, key, film_id) values (gen_random_uuid(), pg_temp.nr(10), 'm1', 1);
insert into public.kijkbeurten (id, user_id, film_key) values (gen_random_uuid(), pg_temp.nr(11), 'm1');

select ok(not has_function_privilege('anon', 'intern.onbevestigd_opruimen()', 'execute') and not has_function_privilege('authenticated', 'intern.onbevestigd_opruimen()', 'execute')
  and not has_function_privilege('service_role', 'intern.onbevestigd_opruimen()', 'execute'), 'opruimen doet alleen de cron');
select is((select schedule from cron.job where jobname = 'kijkboek-onbevestigd'), '52 3 * * *', 'elke nacht');
select is(pg_temp.over(), array[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 'vooraf staan ze er allemaal');
select cmp_ok(intern.onbevestigd_opruimen(), '>=', 2, 'er gaan er minstens twee weg');
select is(pg_temp.over(), array[2, 3, 4, 5, 6, 7, 9, 10, 11, 12], 'alleen wat nooit bevestigd is, waar niets bij hoort en wat al 14 dagen stil ligt');
select is(intern.onbevestigd_opruimen(), 0, 'nog een keer: niets meer te doen');

select * from finish();
rollback;
