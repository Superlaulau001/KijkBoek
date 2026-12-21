-- pgTAP-tests voor migratie 21 (review ronde 2, punt 11): het woordfilter voor weergavenaam en bio volgt de regels van
-- de app (src/core/moderatie/woordfilter.js). Gewone teksten mogen weer; echte scheldwoorden niet; de gebruikersnaam
-- blijft streng. Account A = film_fan.
-- Draaien: npm run db:test (op het testproject). Eén transactie met rollback: er blijft niets achter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(36);

insert into auth.users (id, email) values ('aaaaaaaa-0000-4000-8000-000000000001', 'a@test.invalid');
insert into public.profielen (user_id, gebruikersnaam, weergavenaam, openbaar, code) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'film_fan', 'Anna', true, 'aaaa5555');

-- ---------- rechten ----------
select ok(not has_function_privilege('authenticated', 'intern.tekst_toegestaan(text, boolean)', 'execute'), 'tekst_toegestaan alleen intern');
select ok(not has_function_privilege('anon', 'intern.tekst_toegestaan(text, boolean)', 'execute'), 'ook niet voor anon');

-- ---------- gewone teksten: toegestaan (stonden eerst geweigerd) ----------
select ok(intern.tekst_toegestaan('Hoera, weekend!'), 'Hoera, weekend! (hoer in hoera)');
select ok(intern.tekst_toegestaan('Kankeronderzoek is mijn werk'), 'Kankeronderzoek is mijn werk');
select ok(intern.tekst_toegestaan('Lichtjes flikkeren'), 'Lichtjes flikkeren (uitzondering)');
select ok(intern.tekst_toegestaan('Nazir'), 'Nazir');
select ok(intern.tekst_toegestaan('Yoshitaka'), 'Yoshitaka (shit in het midden)');
select ok(intern.tekst_toegestaan('Yoshitaka', true), 'Yoshitaka ook als weergavenaam');
select ok(intern.tekst_toegestaan('Nazir', true), 'Nazir ook als weergavenaam');
select ok(intern.tekst_toegestaan('Hoera, weekend!', true), 'Hoera ook als weergavenaam');
select ok(intern.tekst_toegestaan('Ik heb kanker overleefd'), 'bio: kanker los mag (een ziekte)');
select ok(intern.tekst_toegestaan('Een film over Hitler en de nazi''s'), 'bio: hitler en nazi in een recensie mogen');
select ok(intern.tekst_toegestaan('Café-liefhebber, Shitake-paddenstoel'), 'accenten en samenstellingen: gewoon');
select ok(intern.tekst_toegestaan(''), 'leeg');
select ok(intern.tekst_toegestaan(null), 'geen tekst');

-- ---------- echte scheldwoorden: geweigerd ----------
select ok(not intern.tekst_toegestaan('Wat een kankerlijer'), 'samenstelling kanker+lijer');
select ok(not intern.tekst_toegestaan('Kutfilm.'), 'samenstelling kut+film, met hoofdletter');
select ok(not intern.tekst_toegestaan('die klootzakken'), 'klootzakken');
select ok(not intern.tekst_toegestaan('Fucking goed!'), 'fuck overal in een woord');
select ok(not intern.tekst_toegestaan('motherfucker'), 'fuck midden in een woord');
select ok(not intern.tekst_toegestaan('Die hoeren en die SHIT'), 'hoer + uitgang, shit in hoofdletters');
select ok(not intern.tekst_toegestaan('shit_happens'), 'een _ telt als grens');
select ok(not intern.tekst_toegestaan('vieze flikkers'), 'flikkers (meervoud) wel geweigerd');
select ok(not intern.tekst_toegestaan('teringzooi!'), 'tering+zooi');
select ok(not intern.tekst_toegestaan('Kanker Anna', true), 'weergavenaam: kanker los niet');
select ok(not intern.tekst_toegestaan('Hitler', true), 'weergavenaam: hitler niet');
select ok(intern.tekst_toegestaan('Kanker Anna'), 'bio: kanker los mag (alleen een weergavenaam is daar strenger in)');

-- ---------- via de trigger op profielen ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select lives_ok($$ update public.profielen set weergavenaam = 'Yoshitaka', bio = 'Hoera, weekend! Lichtjes flikkeren.' $$, 'gewone naam en bio worden bewaard');
select is((select weergavenaam from public.profielen), 'Yoshitaka', 'weergavenaam bewaard');
select lives_ok($$ update public.profielen set bio = 'Ik heb kanker overleefd' $$, 'bio met kanker los: mag');
select throws_ok($$ update public.profielen set weergavenaam = 'Kanker Anna' $$, 'P0001', 'weergavenaam', 'weergavenaam met kanker los: niet');
select throws_ok($$ update public.profielen set bio = 'Wat een kankerlijer' $$, 'P0001', 'bio', 'grove bio geweigerd');
select throws_ok($$ update public.profielen set weergavenaam = 'xX_fucker_Xx' $$, 'P0001', 'weergavenaam', 'grove weergavenaam geweigerd');
reset role;

-- ---------- gebruikersnaam: streng zoals eerst ----------
select ok(not intern.naam_toegestaan('yoshitaka'), 'gebruikersnaam: shit ergens in de naam blijft geweigerd');
select ok(not intern.naam_toegestaan('admin_2'), 'gebruikersnaam: gereserveerd blijft geweigerd');
select ok(intern.naam_toegestaan('Yoshitaka', false), 'naam_toegestaan(…, false) volgt de nieuwe regels');

select * from finish();
rollback;
