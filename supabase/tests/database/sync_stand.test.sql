-- pgTAP-tests voor migratie 47 (synchroniseren in één vraag): zegt hetzelfde als de zes losse vragen, en alleen over jezelf.
-- Eén transactie met rollback: er blijft niets achter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@test.invalid'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@test.invalid');
delete from public.app_vlaggen where naam = 'teruggezet';

select ok(has_function_privilege('authenticated', 'public.sync_stand()', 'execute') and not has_function_privilege('anon', 'public.sync_stand()', 'execute'), 'alleen ingelogd');
select ok(not (select prosecdef from pg_proc where oid = 'public.sync_stand()'::regprocedure), 'met je eigen rechten');

set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select is(public.sync_stand(), '{"gewist": null, "teruggezet": null, "laatste": {"films": null, "kijkbeurten": null, "lijsten": null, "voorkeuren": null}}'::jsonb, 'nog niets');
select count(*) from public.sync_films('[{"id":"10000000-0000-4000-8000-000000000001","key":"m550","film_id":550,"rating":80},{"id":"10000000-0000-4000-8000-000000000002","key":"m551","film_id":551,"rating":70}]');
select count(*) from public.sync_kijkbeurten('[{"id":"20000000-0000-4000-8000-000000000001","film_key":"m550","d":"2026-12-01","r":80,"rev":"","at":1}]');
select is(public.sync_stand() -> 'laatste' ->> 'films', (select to_jsonb(max(updated_at)) #>> '{}' from public.films), 'films: precies de tijd die je ook in de rijen ziet');
select is(public.sync_stand() -> 'laatste' ->> 'kijkbeurten', (select to_jsonb(max(updated_at)) #>> '{}' from public.kijkbeurten), 'kijkbeurten ook');
select is(public.sync_stand() -> 'laatste' ->> 'lijsten', null, 'geen lijsten');

set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}';
select is(public.sync_stand() -> 'laatste' ->> 'films', null, 'B ziet niets van A');

set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select lives_ok('select public.wis_alles()', 'A wist alles');
select is(public.sync_stand() ->> 'gewist', (select to_jsonb(gewist_op) #>> '{}' from public.account_stand), 'dat staat er meteen in');
set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}';
select is(public.sync_stand() ->> 'gewist', null, 'en alleen bij A');
reset role;
insert into public.app_vlaggen (naam, aan, waarde) values ('teruggezet', true, '2026-12-10T03:00:00Z');
set local role authenticated;
select is(public.sync_stand() -> 'teruggezet' ->> 'waarde', '2026-12-10T03:00:00Z', 'een database die is teruggezet, hoort iedereen');
reset role;
select * from finish();
rollback;
