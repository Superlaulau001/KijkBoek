-- pgTAP-tests voor migratie 24 (blok S8a, groepen): maken (ook twee keer hetzelfde), alleen eigen vrienden, de drie grenzen,
-- blokkades bij toevoegen en achteraf, beheerder of niet, de laatste beheerder weg, een niet-lid ziet niets, wat je van een
-- lid ziet (kijkrecht) in ledenlijst, zaal en activiteit, privé tekst, één rij per gesprek, een groep zonder bericht,
-- ongelezen, seintjes tellen, melden en verbergen, je eigen gegevens, account weg en de rechten.
-- Accounts: 1 anna (maakt de groep), 2 bob en 3 carla (vrienden van anna), 4 dirk (vriend van bob, open profiel),
-- 5 els (vriend van bob, privé), 6 finn (vriend van niemand), 7 gijs (vriend van anna), 8 huub en 9 ines (vrienden van
-- anna, blokkeren elkaar).
-- Draaien: node tools/db-lokaal.mjs <map> groepen; na akkoord npm run db:test. Eén transactie met rollback.
begin;
create extension if not exists pgtap with schema extensions;
select plan(139);

create function pg_temp.nr(n int) returns uuid language sql immutable as $$ select ('a0000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.als(n int) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', pg_temp.nr(n), 'role', 'authenticated')::text, true) $$;
insert into auth.users (id, email) select pg_temp.nr(n), 'g' || n || '@test.invalid' from generate_series(1, 9) n;
insert into public.profielen (user_id, gebruikersnaam, weergavenaam, openbaar, code, created_at)
select pg_temp.nr(n::int), naam || '_groep', initcap(naam), naam <> 'els', 'gggg444' || substr('abcdefghj', n::int, 1), now() - interval '30 days'
from unnest(array['anna', 'bob', 'carla', 'dirk', 'els', 'finn', 'gijs', 'huub', 'ines']) with ordinality x(naam, n);
insert into public.vriendschappen (a, b, aangevraagd_door, status, geaccepteerd_at)
select pg_temp.nr(x), pg_temp.nr(y), pg_temp.nr(x), 'vrienden', now()
from (values (1, 2), (1, 3), (1, 7), (1, 8), (1, 9), (2, 4), (2, 5)) v(x, y);
insert into public.blokkades (blokker, geblokkeerd) values (pg_temp.nr(8), pg_temp.nr(9));
create temp table g (naam text primary key, id uuid) on commit drop;
insert into g values ('film', 'b0000000-0000-4000-8000-000000000001'), ('twee', null), ('klein', 'b0000000-0000-4000-8000-000000000002');
grant all on g to authenticated, anon;
create function pg_temp.film() returns uuid language sql as $$ select 'b0000000-0000-4000-8000-000000000001'::uuid $$;
-- Seintjes: zie chat.test.sql (zonder partitie van vandaag slaan we ze over).
create temp table rt (kan boolean) on commit drop;
grant all on rt to authenticated, anon;
do $$ begin
  begin
    insert into realtime.messages (id, topic, extension, payload, event, private) values (gen_random_uuid(), 'kb:proef', 'broadcast', '{}', 'proef', true);
    delete from realtime.messages where topic = 'kb:proef';
    insert into rt values (true);
  exception when others then insert into rt values (false);
  end;
end $$;
create function pg_temp.seintjes(s text) returns text language sql security definer as $$
  select coalesce(string_agg(right(topic, 1), '' order by right(topic, 1)), '') from realtime.messages
  where event = s and payload->>'g' = 'b0000000-0000-4000-8000-000000000001' $$;
create function pg_temp.veeg() returns void language sql security definer as $$ delete from realtime.messages where topic like 'gebruiker:a0000000%' $$;

-- ---------- rechten ----------
create function pg_temp.mag(rol text, schema_ text) returns text language sql as $$
  select coalesce(string_agg(p.proname, ',' order by p.proname) filter (where has_function_privilege(rol, p.oid, 'execute')), 'geen')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = schema_ and p.proname in ('maak_groep', 'voeg_toe', 'haal_weg', 'hernoem_groep', 'maak_beheerder', 'verlaat_groep',
    'demp', 'groep_leden', 'groep_zaal', 'groep_activiteit', 'mijn_groepen', 'gesprekken', 'groepen_laatste') $$;
select is(pg_temp.mag('anon', 'public'), 'geen', 'anon mag geen enkele groepsfunctie');
select is(pg_temp.mag('anon', 'intern'), 'geen', 'anon ook niet in intern');
select is(pg_temp.mag('authenticated', 'public'),
  'demp,gesprekken,groep_activiteit,groep_leden,groep_zaal,groepen_laatste,haal_weg,hernoem_groep,maak_beheerder,maak_groep,mijn_groepen,verlaat_groep,voeg_toe',
  'ingelogd mag ze allemaal');
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'intern' and p.proname in ('groep_max', 'eigen_groepen_max', 'lid_max', 'groep_naam', 'is_geschorst', 'moet_groepslid_zijn',
    'moet_beheerder_zijn', 'onzichtbaar_voor', 'vrienden_van_namen', 'kunnen_samen', 'sein_aan', 'activiteit_uit', 'groep_tekst')
    and not has_function_privilege('authenticated', p.oid, 'execute') and not has_function_privilege('anon', p.oid, 'execute')), 13,
  'hulpfuncties zijn alleen intern');
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prosecdef and (p.proname like '%groep%' or p.proname in ('demp', 'voeg_toe', 'haal_weg', 'gesprekken'))), 0,
  'in public geen security definer');
select ok(not has_table_privilege('authenticated', 'intern.gesprekken', 'select')
  and not has_table_privilege('authenticated', 'intern.gesprek_leden', 'select'), 'de tabellen zelf blijven dicht');

-- ---------- maken ----------
set local role authenticated;
select pg_temp.als(1);
select throws_ok($$ select public.maak_groep(pg_temp.film(), '   ', array['bob_groep']) $$, 'P0001', 'naam', 'zonder naam kan niet');
select throws_ok($$ select public.maak_groep(pg_temp.film(), repeat('x', 61), array['bob_groep']) $$, 'P0001', 'naam', '61 tekens kan niet');
select throws_ok($$ select public.maak_groep(pg_temp.film(), E'a\nb', array['bob_groep']) $$, 'P0001', 'naam', 'geen regels in een naam');
select throws_ok($$ select public.maak_groep(pg_temp.film(), 'Kutfilm', array['bob_groep']) $$, 'P0001', 'naam', 'woordfilter zoals bij een weergavenaam');
select throws_ok($$ select public.maak_groep(pg_temp.film(), 'Filmclub', '{}') $$, 'P0001', 'leeg', 'zonder leden kan niet');
select throws_ok($$ select public.maak_groep(pg_temp.film(), 'Filmclub', array['anna_groep']) $$, 'P0001', 'leeg', 'alleen jezelf telt niet');
select throws_ok($$ select public.maak_groep(pg_temp.film(), 'Filmclub', array['bob_groep', 'finn_groep']) $$, 'P0001', 'geen-vriend', 'alleen eigen vrienden');
select throws_ok($$ select public.maak_groep(pg_temp.film(), 'Filmclub', array['bestaat_niet']) $$, 'P0001', 'geen-vriend', 'een onbekende naam geeft dezelfde fout');
select throws_ok($$ select public.maak_groep(pg_temp.film(), 'Filmclub', array['huub_groep', 'ines_groep']) $$, 'P0001', 'niet-samen', 'twee mensen met een blokkade samen kan niet');
select throws_ok($$ select public.maak_groep(null, 'Filmclub', array['bob_groep']) $$, 'P0001', 'ongeldig', 'zonder id kan niet');
select is(public.maak_groep(pg_temp.film(), '  Filmclub ', array['bob_groep', '@Carla_groep', 'bob_groep']), pg_temp.film(), 'maken geeft het id terug');
select is(public.maak_groep(pg_temp.film(), 'Iets anders', array['gijs_groep']), pg_temp.film(), 'nog eens hetzelfde id: dezelfde groep');
select is((select string_agg(gebruikersnaam || ':' || rol, ',') from public.groep_leden(pg_temp.film())), 'anna_groep:beheerder,bob_groep:lid,carla_groep:lid',
  'maker is beheerder, dubbele namen tellen één keer, het tweede verzoek veranderde niets');
select is((select naam || ':' || leden || ':' || soort from public.gesprekken()), 'Filmclub:3:groep', 'naam zonder spaties eromheen, drie leden');
select pg_temp.als(2);
select throws_ok($$ select public.maak_groep(pg_temp.film(), 'Van mij', array['anna_groep']) $$, 'P0001', 'ongeldig', 'het id van een ander gebruiken kan niet');

-- ---------- een groep zonder bericht, en één rij per gesprek ----------
select is((select count(*)::int from public.gesprekken()), 1, 'een lege groep staat bij je gesprekken');
select ok((select laatste_volgnr is null and laatste_moment is not null and not laatste_van_mij and ongelezen = 0 and kan_sturen and not gedempt
  and gebruikersnaam is null from public.gesprekken()), 'zonder bericht: wel een moment, niets ongelezen');
select is((select jsonb_array_length(gezichten) || ':' || (gezichten->0->>'gebruikersnaam') from public.gesprekken()), '3:bob_groep', 'gezichten voor het teken van de groep, jij voorop');
update g set id = public.open_gesprek('anna_groep') where naam = 'twee';
select is((select count(*)::int from public.gesprekken()), 1, 'een 1-op-1-gesprek zonder bericht staat er nog steeds niet bij');

-- ---------- sturen, ongelezen en seintjes ----------
reset role;
select pg_temp.veeg();
set local role authenticated;
select lives_ok($$ select public.stuur('c0000000-0000-4000-8000-000000000001', pg_temp.film(), 'Hoi allemaal') $$, 'elk lid mag sturen');
select is(case when (select kan from rt) then pg_temp.seintjes('bericht') else '123' end, '123', 'elk lid krijgt één seintje');
select pg_temp.als(3);
select is((select count(*)::int || ':' || max(ongelezen) || ':' || max(laatste_van) || ':' || max(laatste_van_naam) from public.gesprekken()), '1:1:bob_groep:Bob',
  'één rij per gesprek, met van wie het laatste is');
select is((select gebruikersnaam || ':' || tekst || ':' || van_mij from public.berichten(pg_temp.film())), 'bob_groep:Hoi allemaal:false', 'elk lid leest het bericht één keer');
select ok(public.gelezen(pg_temp.film(), (select max(volgnr) from public.berichten(pg_temp.film()))), 'gelezen');
select is(case when (select kan from rt) then pg_temp.seintjes('gelezen') else '3' end, '3', 'lezen in een groep: alleen een seintje naar jezelf');
select is((select ongelezen from public.gesprekken()), 0, 'daarna niets ongelezen');
select pg_temp.als(1);
select is((select ongelezen from public.gesprekken()), 1, 'voor een ander blijft het ongelezen');
select ok((select ander_gelezen_tot is null from public.gesprekken()), 'wie wat las staat er in een groep niet bij');

-- ---------- een niet-lid ziet niets ----------
select pg_temp.als(6);
select is((select count(*)::int from public.gesprekken()), 0, 'niet-lid: geen gesprek');
select throws_ok($$ select * from public.berichten(pg_temp.film()) $$, 'P0001', 'niet-gevonden', 'niet-lid: geen berichten');
select throws_ok($$ select * from public.groep_leden(pg_temp.film()) $$, 'P0001', 'niet-gevonden', 'niet-lid: geen ledenlijst');
select throws_ok($$ select * from public.groep_zaal(pg_temp.film()) $$, 'P0001', 'niet-gevonden', 'niet-lid: geen zaal');
select throws_ok($$ select * from public.groep_activiteit(pg_temp.film()) $$, 'P0001', 'niet-gevonden', 'niet-lid: geen activiteit');
select is((select count(*)::int from public.groepen_laatste(array[pg_temp.film()])), 0, 'niet-lid: ook geen laatste film');
select throws_ok($$ select public.stuur('c0000000-0000-4000-8000-000000000009', pg_temp.film(), 'x') $$, 'P0001', 'niet-gevonden', 'niet-lid: niet sturen');
select throws_ok($$ select public.voeg_toe(pg_temp.film(), array['bob_groep']) $$, 'P0001', 'niet-gevonden', 'niet-lid: niemand toevoegen');
select throws_ok($$ select public.verlaat_groep(pg_temp.film()) $$, 'P0001', 'niet-gevonden', 'niet-lid: niet verlaten');
select throws_ok($$ select public.demp(pg_temp.film(), true) $$, 'P0001', 'niet-gevonden', 'niet-lid: niet dempen');
select throws_ok($$ select public.meld('groep', pg_temp.film()::text, 'haat') $$, 'P0001', 'niet-gevonden', 'niet-lid: niet melden');

-- ---------- iemand erbij ----------
select pg_temp.als(2);
select throws_ok($$ select public.voeg_toe(pg_temp.film(), array['gijs_groep']) $$, 'P0001', 'geen-vriend', 'alleen je eigen vrienden, ook als hij vriend van een ander lid is');
select is(public.voeg_toe(pg_temp.film(), array['dirk_groep', 'els_groep', 'anna_groep']), 2, 'een gewoon lid voegt zijn vrienden toe; wie er al in zit telt niet');
select is(public.voeg_toe(pg_temp.film(), array['dirk_groep']), 0, 'nog eens: niets nieuws');
select throws_ok($$ select public.groep_leden((select id from g where naam = 'twee')) $$, 'P0001', 'niet-gevonden', 'een 1-op-1-gesprek is geen groep');
select throws_ok($$ select public.voeg_toe((select id from g where naam = 'twee'), array['dirk_groep']) $$, 'P0001', 'niet-gevonden', 'aan een 1-op-1-gesprek voeg je niemand toe');
select pg_temp.als(4);
select is((select count(*)::int from public.berichten(pg_temp.film())), 0, 'wie later komt, ziet eerdere berichten niet');
select ok((select ongelezen = 0 and laatste_tekst is null and laatste_volgnr is null from public.gesprekken()), 'ook niet in de lijst, en niets ongelezen');
select throws_ok($$ select public.meld('bericht', 'c0000000-0000-4000-8000-000000000001', 'haat') $$, 'P0001', 'niet-gevonden', 'en hij kan ze niet melden');
select lives_ok($$ select public.stuur('c0000000-0000-4000-8000-000000000002', pg_temp.film(), null, 603) $$, 'een film sturen');
select is((select count(*)::int from public.berichten(pg_temp.film())), 1, 'nieuwe berichten wel');
select pg_temp.als(1);
select is((select count(*)::int from public.berichten(pg_temp.film())), 2, 'wie er al was, ziet alles');

-- ---------- wat je van een lid ziet: bob (vriend), dirk (open), els (privé) ----------
reset role;
insert into public.films (id, user_id, key, film_id, watch, watch_at)
select gen_random_uuid(), pg_temp.nr(n), 'm' || (100 + n), 100 + n, true, 1700000000000 from generate_series(1, 5) n;
insert into public.kijkbeurten (id, user_id, film_key, d, r, at, rev, openbaar, created_at)
select ('d0000000-0000-4000-8000-' || lpad(n::text || k::text, 12, '0'))::uuid, pg_temp.nr(n), 'm' || (100 + n), ('2026-12-0' || k)::date, 80, 1,
  case when k = 2 then 'geheim van ' || n else 'openbaar van ' || n end, k = 1, now() - interval '9 days' + k * interval '1 day'
from generate_series(1, 5) n, generate_series(1, 2) k;
insert into public.lijsten (id, user_id, name, items)
select gen_random_uuid(), pg_temp.nr(n), 'Lijst ' || n, '[{"id":1},{"id":2}]'::jsonb from generate_series(2, 5) n;
set local role authenticated;
select pg_temp.als(1);
select is((select string_agg(gebruikersnaam || ':' || coalesce(relatie, 'geen') || ':' || films_zichtbaar, ',' order by gebruikersnaam) from public.groep_leden(pg_temp.film())),
  'anna_groep:jezelf:true,bob_groep:vrienden:true,carla_groep:vrienden:true,dirk_groep:geen:true,els_groep:geen:false', 'ledenlijst: relatie en of de films te zien zijn');
select is((select string_agg(gebruikersnaam || ':' || film_id || ':' || d, ',' order by gebruikersnaam) from public.groep_zaal(pg_temp.film())),
  'anna_groep:101:2026-12-02,bob_groep:102:2026-12-02,carla_groep:103:2026-12-02,dirk_groep:104:2026-12-02', 'zaal: van elk de laatste kijkbeurt; privé doet niet mee');
select is((select count(rev)::int from public.groep_zaal(pg_temp.film())), 0, 'zaal: privé tekst nooit');
select is((select jsonb_agg(to_jsonb(x) - 'gesprek') from public.groepen_laatste(array[pg_temp.film()]) x),
  (select jsonb_agg(to_jsonb(y)) from (select * from public.groep_zaal(pg_temp.film()) limit 1) y), 'de laatste film van een groep is de eerste van de zaal');
select is((select string_agg(gesprek::text, ',') from public.groepen_laatste(array[pg_temp.film(), pg_temp.film(), gen_random_uuid(), null])), pg_temp.film()::text,
  'elke groep één keer, en een onbekende groep geeft niets');
select is((select count(*)::int from public.groepen_laatste('{}')) + (select count(*)::int from public.groepen_laatste(null)), 0, 'zonder groepen: niets');
select is((select string_agg(gebruikersnaam || ':' || soort || ':' || n, ',' order by gebruikersnaam, soort) from
  (select gebruikersnaam, soort, count(*) as n from public.groep_activiteit(pg_temp.film(), aantal => 50) group by 1, 2) x),
  'anna_groep:kijkbeurt:2,bob_groep:kijkbeurt:2,bob_groep:kijklijst:1,bob_groep:lijst:1,carla_groep:kijkbeurt:2,carla_groep:kijklijst:1,carla_groep:lijst:1,dirk_groep:kijkbeurt:2,dirk_groep:lijst:1',
  'activiteit: vriend alles, open profiel geen kijklijst, privé niets, en van jezelf alleen wat je zag');
select is((select string_agg(distinct rev, ',' order by rev) from public.groep_activiteit(pg_temp.film(), aantal => 50)),
  'openbaar van 1,openbaar van 2,openbaar van 3,openbaar van 4', 'activiteit: alleen openbare tekst');
select is((select count(*)::int from public.groep_activiteit(pg_temp.film(), aantal => 3)), 3, 'activiteit per pagina');
select is((with p as (select * from public.groep_activiteit(pg_temp.film(), aantal => 5)), l as (select moment, id from p order by moment, id limit 1),
  q as (select a.id from l, public.groep_activiteit(pg_temp.film(), l.moment, l.id, 5) a)
  select count(*)::int from q where id in (select id from p)), 0, 'de volgende pagina heeft niets dubbel');
select is((select string_agg(distinct gebruikersnaam, ',' order by gebruikersnaam) from public.activiteit(aantal => 50)), 'bob_groep,carla_groep', 'activiteit op de tab blijft alleen van vrienden');
-- Een avond veertig films op je kijklijst en een nieuwe lijst: dat verdringt niet wat de anderen deden (keuring van 29 december 2026, nummer 17).
reset role;
insert into public.films (id, user_id, key, film_id, watch, watch_at)
select ('e0000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, pg_temp.nr(1), 'm' || (500 + n), 500 + n, true, (extract(epoch from now()) * 1000)::bigint - n * 1000 from generate_series(1, 40) n;
insert into public.lijsten (id, user_id, name, items) values ('e0000000-0000-4000-8000-000000000099', pg_temp.nr(1), 'Van mij', '[{"id":1}]');
set local role authenticated;
select pg_temp.als(1);
select is((select string_agg(distinct soort, ',') from public.groep_activiteit(pg_temp.film(), aantal => 50) where gebruikersnaam = 'anna_groep'), 'kijkbeurt', 'van jezelf geen kijklijst en geen lijsten');
select ok(exists (select 1 from public.groep_activiteit(pg_temp.film(), aantal => 5) where gebruikersnaam <> 'anna_groep'), 'dus op de eerste pagina staat wat de anderen deden');
select pg_temp.als(2);
select is((select count(*)::int from public.groep_activiteit(pg_temp.film(), aantal => 50) where id::text like 'e0000000-%'), 41, 'een vriend ziet die van jou wel');
reset role;
delete from public.films where id::text like 'e0000000-%'; delete from public.lijsten where id::text like 'e0000000-%';
set local role authenticated;
select pg_temp.als(1);

-- ---------- beheerder of niet ----------
select pg_temp.als(2);
select throws_ok($$ select public.hernoem_groep(pg_temp.film(), 'Bobs club') $$, 'P0001', 'geen-beheerder', 'een lid hernoemt niet');
select throws_ok($$ select public.haal_weg(pg_temp.film(), 'dirk_groep') $$, 'P0001', 'geen-beheerder', 'een lid haalt niemand weg');
select throws_ok($$ select public.maak_beheerder(pg_temp.film(), 'bob_groep') $$, 'P0001', 'geen-beheerder', 'een lid maakt zichzelf geen beheerder');
select pg_temp.als(1);
select throws_ok($$ select public.hernoem_groep(pg_temp.film(), 'Kutfilm') $$, 'P0001', 'naam', 'ook bij hernoemen het woordfilter');
select ok(public.hernoem_groep(pg_temp.film(), ' Zondagfilm '), 'de beheerder hernoemt');
select is((select naam from public.gesprekken()), 'Zondagfilm', 'nieuwe naam');
select ok(not public.hernoem_groep(pg_temp.film(), 'Zondagfilm'), 'dezelfde naam: niets veranderd');
select throws_ok($$ select public.haal_weg(pg_temp.film(), 'anna_groep') $$, 'P0001', 'jezelf', 'jezelf eruit halen kan niet (dat is verlaten)');
select throws_ok($$ select public.maak_beheerder(pg_temp.film(), 'finn_groep') $$, 'P0001', 'niet-gevonden', 'alleen een lid wordt beheerder');
select ok(not public.haal_weg(pg_temp.film(), 'finn_groep'), 'wie er niet in zit, gaat er niet uit');
reset role;
select pg_temp.veeg();
set local role authenticated;
select ok(public.haal_weg(pg_temp.film(), 'dirk_groep'), 'de beheerder haalt iemand weg');
select is(case when (select kan from rt) then pg_temp.seintjes('groep') else '12345' end, '12345', 'iedereen krijgt een seintje, ook wie eruit is');
select pg_temp.als(4);
select is((select string_agg(distinct aan, ',') from public.mijn_berichten()), 'Groep', 'wie eruit is, leest in zijn download ook niet hoe de groep nu heet');
select is((select count(*)::int from public.gesprekken()), 0, 'daarna ziet hij de groep niet meer');
select throws_ok($$ select * from public.berichten(pg_temp.film()) $$, 'P0001', 'niet-gevonden', 'en de berichten ook niet');

-- ---------- dempen ----------
select pg_temp.als(2);
select ok(public.demp(pg_temp.film(), true), 'dempen');
select ok((select gedempt from public.gesprekken() where soort = 'groep'), 'voor jezelf gedempt');
select pg_temp.als(3);
select ok((select not gedempt from public.gesprekken() where soort = 'groep'), 'voor een ander niet');
select pg_temp.als(2);
select ok(not public.demp(pg_temp.film(), false), 'en weer aan');
select lives_ok($$ select public.demp((select id from g where naam = 'twee'), true) $$, 'dempen kan ook 1-op-1');

-- ---------- blokkade achteraf: carla blokkeert bob ----------
select lives_ok($$ select public.stuur('c0000000-0000-4000-8000-000000000003', pg_temp.film(), 'Van bob') $$, 'bob stuurt nog iets');
select pg_temp.als(3);
select lives_ok($$ select public.blokkeer('bob_groep') $$, 'carla blokkeert bob');
select is((select string_agg(coalesce(gebruikersnaam, '-') || ':' || verborgen || ':' || tekst, ',' order by volgnr) from public.berichten(pg_temp.film()) where film_id is null),
  '-:true:,-:true:', 'zijn berichten: verborgen, zonder tekst en zonder naam');
select ok((select laatste_verborgen and laatste_tekst is null and laatste_van is null and ongelezen = 1 from public.gesprekken() where soort = 'groep'),
  'ook in de lijst, en ze tellen niet als ongelezen (de film van dirk wel)');
select is((select string_agg(gebruikersnaam, ',' order by gebruikersnaam) from public.groep_leden(pg_temp.film())), 'anna_groep,carla_groep,els_groep', 'hij staat niet in haar ledenlijst');
select is((select leden from public.gesprekken() where soort = 'groep'), 3, 'het aantal klopt met die lijst');
select ok(not exists (select 1 from public.groep_zaal(pg_temp.film()) where gebruikersnaam = 'bob_groep')
  and not exists (select 1 from public.groep_activiteit(pg_temp.film(), aantal => 50) where gebruikersnaam = 'bob_groep'), 'en niet in de zaal of de activiteit');
select ok(not exists (select 1 from public.groepen_laatste(array[pg_temp.film()]) where gebruikersnaam = 'bob_groep'), 'en nooit als laatste film');
select pg_temp.als(2);
select ok(not exists (select 1 from public.groep_leden(pg_temp.film()) where gebruikersnaam = 'carla_groep'), 'andersom ook niet');
select is((select count(*)::int from public.berichten(pg_temp.film()) where not verborgen), 3, 'zijn eigen berichten ziet hij gewoon');
select pg_temp.als(1);
select is((select count(*)::int from public.groep_leden(pg_temp.film())), 4, 'voor een ander zitten ze er allebei nog in');

-- ---------- blokkade bij toevoegen ----------
select is(public.voeg_toe(pg_temp.film(), array['huub_groep']), 1, 'huub erbij');
select throws_ok($$ select public.voeg_toe(pg_temp.film(), array['gijs_groep', 'ines_groep']) $$, 'P0001', 'niet-samen', 'ines heeft een blokkade met huub: niet samen');
select ok(not exists (select 1 from public.groep_leden(pg_temp.film()) where gebruikersnaam = 'gijs_groep'), 'dan komt er niemand bij');

-- ---------- melden en verbergen ----------
select throws_ok($$ select public.meld('groep', pg_temp.film()::text, 'haat') $$, 'P0001', 'jezelf', 'je eigen naam meld je niet');
select pg_temp.als(2); select ok(public.meld('groep', pg_temp.film()::text, 'haat'), 'een lid meldt de groep');
select pg_temp.als(3); select ok(public.meld('groep', pg_temp.film()::text, 'haat'), 'een tweede');
select is((select naam from public.gesprekken() where soort = 'groep'), 'Zondagfilm', 'na twee meldingen nog niets');
select pg_temp.als(5); select ok(public.meld('groep', pg_temp.film()::text, 'spam'), 'een derde');
select is((select naam from public.gesprekken()), 'Groep', 'na drie heet hij Groep');
select pg_temp.als(1);
select throws_ok($$ select public.hernoem_groep(pg_temp.film(), 'Zondagfilm') $$, 'P0001', 'verborgen', 'de beheerder zet hem niet zelf terug');
reset role;
insert into intern.beheerders (user_id) values (pg_temp.nr(6));
set local role authenticated;
select pg_temp.als(6);
select is((select soort || ':' || aantal || ':' || inhoud || ':' || gemeld || ':' || gebruikersnaam from public.open_meldingen()), 'groep:3:Zondagfilm:Zondagfilm:anna_groep', 'moderatie ziet de echte naam');
select is(public.handel_af('groep', pg_temp.film()::text, 'laten'), 3, 'afhandelen');
select is((select soort || ':' || inhoud from public.moderatie_overzicht()), 'groep:Zondagfilm', 'hij staat bij wat verborgen is');
select ok(public.maak_zichtbaar('groep', pg_temp.film()::text), 'weer zichtbaar maken');
select pg_temp.als(1);
select is((select naam from public.gesprekken()), 'Zondagfilm', 'de oude naam is terug');

-- ---------- je eigen gegevens ----------
select pg_temp.als(2);
select is((select count(*)::int || ':' || max(aan) from public.mijn_berichten()), '2:Zondagfilm', 'mijn_berichten: één rij per bericht, met de naam van de groep');
select is((select naam || ':' || rol || ':' || zelf_gemaakt from public.mijn_groepen()), 'Zondagfilm:lid:false', 'mijn_groepen');

-- ---------- geschorst ----------
reset role;
insert into intern.geschorst (user_id) values (pg_temp.nr(2));
set local role authenticated;
select throws_ok($$ select public.stuur('c0000000-0000-4000-8000-000000000004', pg_temp.film(), 'x') $$, 'P0001', 'kan-niet-sturen', 'geschorst: niet sturen');
select throws_ok($$ select public.voeg_toe(pg_temp.film(), array['dirk_groep']) $$, 'P0001', 'geschorst', 'geschorst: niemand toevoegen');
select throws_ok($$ select public.maak_groep('b0000000-0000-4000-8000-000000000003', 'Nieuw', array['dirk_groep']) $$, 'P0001', 'geschorst', 'geschorst: geen groep maken');
reset role;

-- ---------- de laatste beheerder weg ----------
update intern.gesprek_leden l set created_at = now() - (10 - right(l.user_id::text, 1)::int) * interval '1 day' where l.gesprek_id = pg_temp.film();
set local role authenticated;
select pg_temp.als(1);
select ok(public.verlaat_groep(pg_temp.film()), 'anna verlaat de groep');
select is((select count(*)::int from public.gesprekken()), 0, 'en ziet hem niet meer');
reset role;
select is((select string_agg(right(user_id::text, 1), '') from intern.gesprek_leden where gesprek_id = pg_temp.film() and rol = 'beheerder'), '3',
  'wie er het langst in zit is beheerder (bob is geschorst en telt niet mee)');
delete from auth.users where id = pg_temp.nr(3);
select is((select string_agg(right(user_id::text, 1), '') from intern.gesprek_leden where gesprek_id = pg_temp.film() and rol = 'beheerder'), '5',
  'account verwijderd: de volgende is beheerder');
delete from auth.users where id in (pg_temp.nr(1), pg_temp.nr(2), pg_temp.nr(5), pg_temp.nr(8));
select is((select count(*)::int from intern.gesprekken where id = pg_temp.film()), 0, 'niemand meer over: de groep is weg');

-- ---------- de grenzen ----------
select is(intern.groep_max() || ':' || intern.eigen_groepen_max() || ':' || intern.lid_max(), '250:50:500', 'de grenzen staan op één plek');
insert into auth.users (id, email) select pg_temp.nr(n), 'v' || n || '@test.invalid' from generate_series(100, 349) n;
insert into public.profielen (user_id, gebruikersnaam, weergavenaam, openbaar, code)
select pg_temp.nr(n), 'vol_' || translate((n - 100)::text, '0123456789', 'abcdefghij') || '_x', 'V' || n, true, 'vvvv' || translate(lpad((n - 100)::text, 4, '0'), '0123456789', 'abcdefghjk') from generate_series(100, 349) n;
insert into public.vriendschappen (a, b, aangevraagd_door, status, geaccepteerd_at)
select pg_temp.nr(7), pg_temp.nr(n), pg_temp.nr(7), 'vrienden', now() from generate_series(100, 349) n;
create function pg_temp.namen(van int, tot int) returns text[] language sql security definer as $$
  select array_agg(p.gebruikersnaam::text) from public.profielen p where p.user_id in (select pg_temp.nr(n) from generate_series(van, tot) n) $$;
create function pg_temp.bereikt(gesprek text) returns int language sql security definer as $$
  select count(distinct topic)::int from realtime.messages where event = 'bericht' and payload->>'g' = gesprek $$;
set local role authenticated;
select pg_temp.als(7);
select throws_ok($$ select public.maak_groep('b0000000-0000-4000-8000-000000000002', 'Vol', pg_temp.namen(100, 349)) $$, 'P0001', 'vol', '251 mensen past niet');
select lives_ok($$ select public.maak_groep('b0000000-0000-4000-8000-000000000002', 'Vol', pg_temp.namen(100, 348)) $$, '250 mensen past');
select throws_ok($$ select public.voeg_toe('b0000000-0000-4000-8000-000000000002', pg_temp.namen(349, 349)) $$, 'P0001', 'vol', 'nog een erbij past niet');
-- een volle groep werkt ook echt: iedereen in de lijst, en één bericht geeft elk lid een seintje
select is((select count(*)::int from public.groep_leden('b0000000-0000-4000-8000-000000000002')), 250, 'een volle groep: alle 250 in de ledenlijst');
select is((select leden from public.gesprekken() where id = 'b0000000-0000-4000-8000-000000000002'), 250, 'en in de lijst met gesprekken');
select * from public.stuur('c0000000-0000-4000-8000-000000000999', 'b0000000-0000-4000-8000-000000000002', 'Hoi allemaal');
select is(case when (select kan from rt) then pg_temp.bereikt('b0000000-0000-4000-8000-000000000002') else 250 end, 250, 'één bericht: alle 250 krijgen een seintje');
reset role;
insert into intern.gesprekken (id, soort, naam, gemaakt_door) select pg_temp.nr(5000 + n), 'groep', 'G' || n, pg_temp.nr(7) from generate_series(1, 49) n;
insert into intern.gesprek_leden (gesprek_id, user_id) select pg_temp.nr(5000 + n), pg_temp.nr(7) from generate_series(1, 49) n;
set local role authenticated;
select throws_ok($$ select public.maak_groep('b0000000-0000-4000-8000-000000000004', 'Nr 51', pg_temp.namen(100, 100)) $$, 'P0001', 'te-veel-groepen', '50 zelf gemaakt is genoeg');
reset role;
insert into intern.gesprekken (id, soort, naam) select pg_temp.nr(6000 + n), 'groep', 'L' || n from generate_series(1, 499) n;
insert into intern.gesprek_leden (gesprek_id, user_id) select pg_temp.nr(6000 + n), pg_temp.nr(100) from generate_series(1, 499) n;
delete from intern.gesprek_leden where gesprek_id = 'b0000000-0000-4000-8000-000000000002' and user_id = pg_temp.nr(101);
set local role authenticated;
select throws_ok($$ select public.voeg_toe(pg_temp.nr(5001), pg_temp.namen(100, 100)) $$, 'P0001', 'niet-samen', 'wie al in 500 groepen zit, kan er niet bij');
select is(public.voeg_toe(pg_temp.nr(5001), pg_temp.namen(101, 101)), 1, 'een ander wel');

-- ---------- ongelezen: tellen tot 100 ----------
reset role;
insert into intern.gesprekken (id, soort, naam) values (pg_temp.nr(7001), 'groep', 'Druk');
insert into intern.gesprek_leden (gesprek_id, user_id, rol) values (pg_temp.nr(7001), pg_temp.nr(101), 'beheerder'), (pg_temp.nr(7001), pg_temp.nr(102), 'lid');
insert into intern.berichten (id, gesprek_id, afzender, tekst) select gen_random_uuid(), pg_temp.nr(7001), pg_temp.nr(102), 'bericht ' || n from generate_series(1, 130) n;
set local role authenticated;
select pg_temp.als(101);
select is((select ongelezen from public.gesprekken() where id = pg_temp.nr(7001)), 100, 'van 130 nieuwe berichten tellen we er 100');
do $$ begin perform public.gelezen(pg_temp.nr(7001), (select max(volgnr) - 99 from public.berichten(pg_temp.nr(7001)))); end $$;
select is((select ongelezen from public.gesprekken() where id = pg_temp.nr(7001)), 99, 'zijn het er minder, dan klopt het precies');

-- ---------- niet ingelogd ----------
set local role anon;
select throws_ok($$ select public.maak_groep(pg_temp.nr(1), 'x', array['y']) $$, '42501', null, 'niet ingelogd: niets');
reset role;
select * from finish();
rollback;
