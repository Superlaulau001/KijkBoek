-- pgTAP-tests voor migratie 44 en 50: je foto, je naam en een zin bovenaan je eigen profiel, en de kleur van je filmpas. Wat er mag staan, wat niet, en dat een
-- ander er niet bij kan.
-- Draaien: node tools/db-lokaal.mjs <map> profiel_voorkeuren; na akkoord npm run db:test. Eén transactie met rollback.
begin;
create extension if not exists pgtap with schema extensions;
select plan(37);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000044', 'a44@test.invalid'), ('bbbbbbbb-0000-4000-8000-000000000044', 'b44@test.invalid');
-- Sturen zoals de app het doet: als de gebruiker zelf (dus met RLS), via de sync.
create function pg_temp.zet(naam text, waarde jsonb) returns jsonb language sql as $$
  select value from public.sync_voorkeuren(jsonb_build_array(jsonb_build_object('id', gen_random_uuid(), 'name', naam, 'value', waarde))) $$;
-- een foto van precies n tekens
create function pg_temp.foto(n int, soort text default 'jpeg') returns jsonb language sql immutable as $$
  select to_jsonb(rpad('data:image/' || soort || ';base64,', n, 'A')) $$;

-- ---------- wat mag ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000044","role":"authenticated"}';
select is(pg_temp.zet('profielnaam', '"Anna"'), '"Anna"', 'je naam');
select is(pg_temp.zet('profielzin', '"Altijd op rij 7"'), '"Altijd op rij 7"', 'je zin');
select is(pg_temp.zet('profielfoto', pg_temp.foto(60000)), pg_temp.foto(60000), 'je foto, zo groot als hij meestal is');
select is((select count(*)::int from public.voorkeuren), 3, 'elk een eigen rij');
select is(pg_temp.zet('profielzin', to_jsonb(repeat('ë', 40))), to_jsonb(repeat('ë', 40)), 'precies 40 tekens, ook met een teken dat meer ruimte inneemt');
select is(pg_temp.zet('profielnaam', to_jsonb(repeat('🎬', 20))), to_jsonb(repeat('🎬', 20)), '20 emoji: in de app zijn dat er al 40');
select lives_ok($$ select pg_temp.zet('profielfoto', pg_temp.foto(200000)) $$, 'de grootste foto die mag');
select lives_ok($$ select pg_temp.zet('profielfoto', pg_temp.foto(900, 'webp')) $$, 'webp mag');
select lives_ok($$ select pg_temp.zet('profielfoto', pg_temp.foto(900, 'png')) $$, 'png mag');
select is(pg_temp.zet('profielfoto', '""'), '""', 'je foto weghalen');
select is(pg_temp.zet('profielzin', '""'), '""', 'je zin weghalen');
select lives_ok($$ select pg_temp.zet('profielnaam', null) $$, 'niets mag ook');
select is((select count(*)::int from public.voorkeuren), 3, 'nog steeds drie rijen: de laatste telt');

-- ---------- wat niet mag ----------
select throws_ok($$ select pg_temp.zet('profielnaam', to_jsonb(repeat('a', 41))) $$, '23514', null, 'een naam van 41 tekens');
select throws_ok($$ select pg_temp.zet('profielzin', to_jsonb(repeat('a', 41))) $$, '23514', null, 'een zin van 41 tekens');
select throws_ok($$ select pg_temp.zet('profielzin', '{"tekst":"x"}') $$, '23514', null, 'iets anders dan tekst');
select throws_ok($$ select pg_temp.zet('profielnaam', '7') $$, '23514', null, 'een getal');
select throws_ok($$ select pg_temp.zet('profielfoto', pg_temp.foto(200001)) $$, '23514', null, 'een te grote foto');
select throws_ok($$ select pg_temp.zet('profielfoto', '"https://example.com/foto.jpg"') $$, '23514', null, 'een link in plaats van een foto');
select throws_ok($$ select pg_temp.zet('profielfoto', pg_temp.foto(900, 'svg+xml')) $$, '23514', null, 'svg: daar kan code in zitten');
select throws_ok($$ select pg_temp.zet('profielbio', '"x"') $$, '23514', null, 'een naam die de app niet kent');

-- ---------- de kleur van je filmpas ----------
select is(pg_temp.zet('paskleur', '4'), '4', 'de kleur van je pas');
select is(pg_temp.zet('paskleur', '99'), '99', 'een kleur die deze versie nog niet heeft');
select lives_ok($$ select pg_temp.zet('paskleur', null) $$, 'nog geen kleur gekozen');
select throws_ok($$ select pg_temp.zet('paskleur', '0') $$, '23514', null, 'nul is geen kleur');
select throws_ok($$ select pg_temp.zet('paskleur', '100') $$, '23514', null, 'een te hoog nummer');
select throws_ok($$ select pg_temp.zet('paskleur', '-3') $$, '23514', null, 'een nummer onder nul');
select throws_ok($$ select pg_temp.zet('paskleur', '2.5') $$, '23514', null, 'een half nummer');
select throws_ok($$ select pg_temp.zet('paskleur', '"4"') $$, '23514', null, 'tekst in plaats van een nummer');
select throws_ok($$ select pg_temp.zet('paskleur', '[4]') $$, '23514', null, 'een rij');

-- ---------- de andere voorkeuren merken er niets van ----------
select is(pg_temp.zet('mensen', '[{"id": 4, "at": 1}]'), '[{"id": 4, "at": 1}]', 'je favoriete makers zijn geen nummer, en dat mag');
select is(pg_temp.zet('diensten', '[8, 119]'), '[8, 119]', 'je streamingdiensten zijn geen tekst, en dat mag');

-- ---------- een ander ----------
select pg_temp.zet('profielzin', '"Alleen voor mij"');
set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000044","role":"authenticated"}';
select is((select count(*)::int from public.voorkeuren), 0, 'B ziet de foto, de naam en de zin van A niet');
select is_empty($$ update public.voorkeuren set value = '"gekaapt"' where name = 'profielzin' returning id $$, 'en kan ze niet veranderen');
select throws_ok($$ insert into public.voorkeuren (id, user_id, name, value) values (gen_random_uuid(), 'aaaaaaaa-0000-4000-8000-000000000044', 'profielnaam', '"B"') $$,
  '42501', null, 'en er ook geen namens A maken');
reset role;
select ok(not has_table_privilege('anon', 'public.voorkeuren', 'select, insert, update, delete'), 'zonder account kan niemand erbij');

-- ---------- alles wissen ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000044","role":"authenticated"}';
select public.wis_alles();
select is((select count(*)::int from public.voorkeuren), 0, 'wis je alles, dan zijn ze ook weg');

select * from finish();
rollback;
