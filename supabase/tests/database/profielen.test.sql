-- pgTAP-tests voor migratie 7 en 8 (blok S1, profielen; logica in schema intern): maken, vrij/bezet, woordfilter, alleen je eigen rij, zoeken,
-- gebruikersnaam 1× per 30 dagen, nieuwe code, account weg = profiel weg.
-- Draaien: npm run db:test (op het testproject). Eén transactie met rollback: er blijft niets achter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(50);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@test.invalid'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@test.invalid'),
  ('cccccccc-0000-4000-8000-000000000003', 'c@test.invalid');

-- ---------- structuur en rechten ----------
select has_table('public', 'profielen', 'tabel profielen');
select has_table('intern', 'woordfilter', 'tabel woordfilter (in intern, niet via de API)');
select ok((select relrowsecurity from pg_class where oid = 'public.profielen'::regclass), 'RLS staat aan op profielen');
select ok((select relrowsecurity from pg_class where oid = 'intern.woordfilter'::regclass), 'RLS staat aan op woordfilter');
select ok(not has_table_privilege('anon', 'public.profielen', 'select'), 'anon kan geen profielen lezen');
select ok(not has_table_privilege('authenticated', 'public.profielen', 'insert'), 'profiel maken kan alleen via maak_profiel');
select ok(not has_table_privilege('authenticated', 'public.profielen', 'delete'), 'profiel wissen kan alleen met het account mee');
select ok(not has_column_privilege('authenticated', 'public.profielen', 'gebruikersnaam', 'update'), 'gebruikersnaam niet rechtstreeks wijzigen');
select ok(not has_column_privilege('authenticated', 'public.profielen', 'code', 'update'), 'code niet rechtstreeks wijzigen');
select ok(has_column_privilege('authenticated', 'public.profielen', 'openbaar', 'update'), 'openbaar/privé mag je zelf zetten');
select ok(not has_table_privilege('authenticated', 'intern.woordfilter', 'select'), 'woordfilter is niet te lezen');
select ok(not has_function_privilege('anon', 'public.maak_profiel(text, text)', 'execute'), 'anon mag geen profiel maken');
select ok(not has_function_privilege('anon', 'public.zoek_profiel(text)', 'execute'), 'anon mag niet zoeken');
select ok(not has_function_privilege('authenticated', 'intern.naam_toegestaan(text, boolean)', 'execute'), 'naam_toegestaan alleen intern');
select ok(not has_schema_privilege('anon', 'intern', 'usage'), 'anon kan niet in schema intern');
select is((select count(*)::int from pg_proc where pronamespace = 'public'::regnamespace and prosecdef
            and has_function_privilege('authenticated', oid, 'execute')), 0,
  'geen security definer in public voor ingelogde gebruikers (logica hoort in intern; Advisor lint 0029)');

-- ---------- A maakt een profiel ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select is(public.gebruikersnaam_vrij('Film_Fan'), 'ok', 'vrij: hoofdletters tellen niet');
select is(public.gebruikersnaam_vrij('ab'), 'naam-vorm', 'te kort');
select is(public.gebruikersnaam_vrij('film fan'), 'naam-vorm', 'geen spatie');
select is(public.gebruikersnaam_vrij('admin_2'), 'naam-niet-toegestaan', 'gereserveerd, ook met _ en cijfer');
select is(public.gebruikersnaam_vrij('fillem_1'), 'naam-niet-toegestaan', 'de naam van de app is gereserveerd (migratie 27)');
select is(public.gebruikersnaam_vrij('badminton_fan'), 'ok', 'gereserveerd woord ín een gewone naam mag');
select is(public.gebruikersnaam_vrij('f_u_c_k_it'), 'naam-niet-toegestaan', 'grof, ook met _ ertussen');
select is(public.gebruikersnaam_vrij('catering_jan'), 'ok', 'gewone woorden worden niet geweigerd');
select is((public.maak_profiel('  Film_Fan ', '  Anna  ')).gebruikersnaam::text, 'film_fan', 'A: profiel gemaakt, naam in kleine letters');
select is((select weergavenaam from public.profielen), 'Anna', 'A: spaties om de weergavenaam weg');
select ok((select openbaar from public.profielen), 'A: standaard openbaar (keuze 1)');
select matches((select code::text from public.profielen), '^[a-hjkmnp-z2-9]{8}$', 'A: code van 8 tekens zonder verwarrende tekens');
select throws_ok($$ select public.maak_profiel('ander_naam', 'Anna') $$, 'P0001', 'al-profiel', 'A: geen tweede profiel');
select is(public.gebruikersnaam_vrij('film_fan'), 'ok', 'A: je eigen naam telt als vrij');
select lives_ok($$ update public.profielen set openbaar = false, bio = '  Ik kijk graag  ' $$, 'A: privé zetten en bio schrijven');
select is((select bio from public.profielen), 'Ik kijk graag', 'A: spaties om de bio weg');
select throws_ok($$ update public.profielen set weergavenaam = 'Kanker Anna' $$, 'P0001', 'weergavenaam', 'A: grove weergavenaam geweigerd');
select throws_ok($$ update public.profielen set gebruikersnaam = 'x_y_z' $$, '42501', null, 'A: gebruikersnaam niet rechtstreeks');

-- ---------- B ----------
set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}';
select is((select count(*)::int from public.profielen), 0, 'B ziet het profiel van A niet rechtstreeks');
select is(public.gebruikersnaam_vrij('FILM_FAN'), 'naam-bezet', 'B: naam van A is bezet');
select throws_ok($$ select public.maak_profiel('film_fan', 'Bob') $$, 'P0001', 'naam-bezet', 'B: kan de naam van A niet nemen');
select lives_ok($$ select public.maak_profiel('film_freak', 'Bob') $$, 'B: eigen profiel');
select lives_ok($$ update public.profielen set openbaar = true where user_id = 'aaaaaaaa-0000-4000-8000-000000000001' $$, 'B: update op A doet niets (geen fout)');
select is((select array_agg(gebruikersnaam::text order by gebruikersnaam) from public.zoek_profiel('@Film')), array['film_fan'], 'B: zoeken vindt A (ook privé), niet zichzelf');
select is((select count(*)::int from public.zoek_profiel('f')), 0, 'B: minstens 2 tekens');
select is((select count(*)::int from public.zoek_profiel('fi_m')), 0, 'B: _ is geen jokerteken');
select is((select count(*)::int from public.zoek_profiel('x@y.nl')), 0, 'B: niet op e-mailadres');

-- ---------- gebruikersnaam wijzigen en code ----------
select lives_ok($$ select public.wijzig_gebruikersnaam('bob_kijkt') $$, 'B: gebruikersnaam wijzigen');
select throws_ok($$ select public.wijzig_gebruikersnaam('bob_kijkt_2') $$, 'P0001', 'naam-te-vroeg', 'B: niet nog eens binnen 30 dagen');
select is(public.gebruikersnaam_vrij('film_freak'), 'ok', 'B: de oude naam is weer vrij');
select ok((select code from public.profielen) <> public.nieuwe_code(), 'B: nieuwe code is anders');

-- ---------- C zonder profiel ----------
set local request.jwt.claims = '{"sub":"cccccccc-0000-4000-8000-000000000003","role":"authenticated"}';
select throws_ok($$ select public.nieuwe_code() $$, 'P0001', 'geen-profiel', 'C: zonder profiel geen code');

-- ---------- niet ingelogd en account weg ----------
reset role;
set local role anon;
set local request.jwt.claims = '';
select throws_ok($$ select * from public.zoek_profiel('film') $$, '42501', null, 'niet ingelogd: zoeken mag niet');
reset role;
delete from auth.users where id = 'aaaaaaaa-0000-4000-8000-000000000001';
select is((select count(*)::int from public.profielen where gebruikersnaam = 'film_fan'), 0, 'account weg = profiel weg (cascade)');
select * from finish();
rollback;
