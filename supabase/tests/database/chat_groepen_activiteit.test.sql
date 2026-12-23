-- pgTAP-tests voor migratie 30 (chat, groepen en activiteit): wat je niet zag blijft ongelezen, de grenzen per dag, het slot per gesprek,
-- onmogelijke momenten, vrienden vooraan, de enige beheerder geschorst, zelf geschorst, 50 groepen waar je nog in zit, en de rechten.
-- Accounts: 1 anna, 2 bob, 3 carla, 4 dirk en 5 els, allemaal vrienden van elkaar; 6 finn vroeg anna om vriend te worden, anna vroeg 7 gijs.
-- Wat hier niet te testen is (één verbinding): twee mensen die echt tegelijk sturen of weggaan.
-- Draaien: node tools/db-lokaal.mjs <map> chat_groepen; na akkoord npm run db:test. Eén transactie met rollback.
begin;
create extension if not exists pgtap with schema extensions;
select plan(42);

create function pg_temp.nr(n int) returns uuid language sql immutable as $$ select ('a0000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.gr(n int) returns uuid language sql immutable as $$ select ('b0000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.als(n int) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', pg_temp.nr(n), 'role', 'authenticated')::text, true) $$;
insert into auth.users (id, email) select pg_temp.nr(n), 'c' || n || '@test.invalid' from generate_series(1, 7) n;
insert into public.profielen (user_id, gebruikersnaam, weergavenaam, code, created_at)
select pg_temp.nr(n::int), naam || '_chat', initcap(naam), 'nnnn555' || substr('abcdefg', n::int, 1), now() - interval '30 days'
from unnest(array['anna', 'bob', 'carla', 'dirk', 'els', 'finn', 'gijs']) with ordinality x(naam, n);
insert into public.vriendschappen (a, b, aangevraagd_door, status, geaccepteerd_at)
select pg_temp.nr(x), pg_temp.nr(y), pg_temp.nr(x), 'vrienden', now() from generate_series(1, 5) x, generate_series(1, 5) y where x < y;
insert into public.vriendschappen (a, b, aangevraagd_door) values (pg_temp.nr(1), pg_temp.nr(6), pg_temp.nr(6)), (pg_temp.nr(1), pg_temp.nr(7), pg_temp.nr(1));
create temp table g (id uuid) on commit drop;
grant all on g to authenticated;

-- ---------- rechten ----------
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'intern' and p.proname in ('tel_groepswijziging', 'slot_groep', 'geef_beheer_door')
    and not has_function_privilege('anon', p.oid, 'execute') and not has_function_privilege('authenticated', p.oid, 'execute')
    and not has_function_privilege('service_role', p.oid, 'execute')), 3, 'de nieuwe hulpfuncties zijn alleen intern');
select ok(not has_table_privilege('authenticated', 'intern.groep_teller', 'select') and not has_table_privilege('service_role', 'intern.groep_teller', 'select')
  and (select relrowsecurity from pg_class where oid = 'intern.groep_teller'::regclass), 'de teller is van buiten niet te lezen');

-- ---------- gelezen: alleen wat je zag ----------
set local role authenticated;
select pg_temp.als(1);
insert into g select public.open_gesprek('bob_chat');
select lives_ok($$ select public.stuur(gen_random_uuid(), (select id from g), 'Hoi Bob') $$, 'anna stuurt iets');
select ok((select gelezen_tot = laatste_volgnr from public.gesprekken()), 'haar eigen bericht heeft ze gelezen');
select lives_ok($$ select public.stuur(gen_random_uuid(), (select id from g), 'Nog iets') $$, 'en nog iets');
select ok((select gelezen_tot = laatste_volgnr from public.gesprekken()), 'ook het tweede');
select pg_temp.als(2);
select lives_ok($$ select public.stuur(gen_random_uuid(), (select id from g), 'Waar ben je?') $$, 'bob antwoordt');
select lives_ok($$ select public.stuur(gen_random_uuid(), (select id from g), 'De film begint zo') $$, 'twee keer');
select pg_temp.als(1);
select is((select ongelezen from public.gesprekken()), 2, 'anna heeft er 2 niet gelezen');
select lives_ok($$ select public.stuur(gen_random_uuid(), (select id from g), 'Ben er bijna') $$, 'haar wachtende bericht gaat vanzelf de deur uit');
select is((select ongelezen from public.gesprekken()), 2, 'die 2 blijven ongelezen');
select pg_temp.als(2);
select ok((select ander_gelezen_tot < (select max(b.volgnr) from public.berichten((select id from g)) b where b.van_mij) from public.gesprekken()),
  'en bob ziet niet dat ze gelezen zijn');
select pg_temp.als(1);
select ok(public.gelezen((select id from g), (select laatste_volgnr from public.gesprekken())), 'anna opent het gesprek');
select is((select ongelezen from public.gesprekken()), 0, 'nu wel');
select pg_temp.als(2);
select ok((select ander_gelezen_tot = laatste_volgnr from public.gesprekken()), 'en bob ziet het');
-- een bericht dat bob weghaalde, houdt niets tegen
select lives_ok($$ select public.stuur('e0000000-0000-4000-8000-000000000001', (select id from g), 'Foutje') $$, 'bob stuurt iets');
select ok(public.verwijder_bericht('e0000000-0000-4000-8000-000000000001'), 'en haalt het weg');
select pg_temp.als(1);
select lives_ok($$ select public.stuur(gen_random_uuid(), (select id from g), 'Ik zit er') $$, 'anna stuurt weer iets');
select ok((select gelezen_tot = laatste_volgnr from public.gesprekken()), 'een weggehaald bericht telt niet als ongezien');

-- ---------- één tegelijk per gesprek ----------
reset role;
select ok(exists (select 1 from pg_locks where locktype = 'advisory'
  and ((classid::bigint << 32) | objid::bigint) = hashtextextended('gesprek:' || (select id from g)::text, 0)), 'sturen houdt het slot van het gesprek vast');

-- ---------- hoeveel per dag ----------
insert into intern.berichten (id, gesprek_id, afzender, tekst, created_at)
select gen_random_uuid(), (select id from g), pg_temp.nr(2), 'x', now() - interval '25 hours' from generate_series(1, 2000);
set local role authenticated;
select pg_temp.als(2);
select lives_ok($$ select public.stuur(gen_random_uuid(), (select id from g), 'Gisteren telt niet') $$, 'berichten van gisteren tellen niet mee');
reset role;
insert into intern.berichten (id, gesprek_id, afzender, tekst, created_at)
select gen_random_uuid(), (select id from g), pg_temp.nr(2), 'x', now() - interval '2 hours' from generate_series(1, 1997);
set local role authenticated;
select throws_ok($$ select public.stuur(gen_random_uuid(), (select id from g), 'Nog één') $$, 'P0001', 'te-veel-vandaag', 'na 2.000 berichten in 24 uur is het genoeg');
select pg_temp.als(1);
select lives_ok($$ select public.stuur(gen_random_uuid(), (select id from g), 'Ik wel') $$, 'een ander kan gewoon door');

-- ---------- vrienden vooraan ----------
select is((select array_agg(status) from public.vrienden()), array['vrienden', 'vrienden', 'vrienden', 'vrienden', 'binnen', 'verstuurd'],
  'eerst je vrienden, dan wie jou vroeg, dan wie jij vroeg');

-- ---------- activiteit en zaal: onmogelijke momenten ----------
reset role;
insert into public.films (id, user_id, key, film_id, watch, watch_at) values
  (gen_random_uuid(), pg_temp.nr(2), 'm11', 11, true, -9000000000000000), (gen_random_uuid(), pg_temp.nr(2), 'm12', 12, true, 1700000000000),
  (gen_random_uuid(), pg_temp.nr(2), 'm13', 13, true, 0);
insert into public.kijkbeurten (id, user_id, film_key, d, r, at, created_at) values
  (gen_random_uuid(), pg_temp.nr(2), 'm21', '2026-12-01', 80, 1, '-infinity'), (gen_random_uuid(), pg_temp.nr(2), 'm22', '2026-12-02', 80, 1, now() - interval '1 hour'),
  (gen_random_uuid(), pg_temp.nr(2), 'm23', '2026-12-02', 80, 1, now() + interval '200 days'), (gen_random_uuid(), pg_temp.nr(3), 'm24', '2026-12-02', 80, 1, '-infinity');
insert into public.lijsten (id, user_id, name, at, created_at) values (gen_random_uuid(), pg_temp.nr(2), 'Oeroud', 1, '-infinity');
set local role authenticated;
select pg_temp.als(1);
select is((select string_agg(film_key, ' ' order by film_key) from public.activiteit()), 'm12 m22', 'de activiteit werkt, zonder de onmogelijke momenten');
select lives_ok($$ select public.maak_groep(pg_temp.gr(1), 'Filmclub', array['bob_chat', 'carla_chat', 'dirk_chat']) $$, 'anna maakt een groep');
select is((select string_agg(film_key, ' ') from public.groep_zaal(pg_temp.gr(1))), 'm22', 'de zaal toont de laatste echte kijkbeurt');

-- ---------- 50 eigen groepen: alleen waar je nog in zit ----------
reset role;
insert into intern.gesprekken (id, soort, naam, gemaakt_door) select pg_temp.gr(1000 + n), 'groep', 'G' || n, pg_temp.nr(1) from generate_series(1, 49) n;
insert into intern.gesprek_leden (gesprek_id, user_id) select pg_temp.gr(1000 + n), pg_temp.nr(x) from generate_series(1, 49) n, generate_series(1, 2) x;
set local role authenticated;
select throws_ok($$ select public.maak_groep(pg_temp.gr(2), 'Nr 51', array['els_chat']) $$, 'P0001', 'te-veel-groepen', '50 zelf gemaakt is genoeg');
select ok(public.verlaat_groep(pg_temp.gr(1001)), 'ze verlaat er één');
select lives_ok($$ select public.maak_groep(pg_temp.gr(2), 'Nr 51', array['els_chat', 'dirk_chat']) $$, 'dan kan er weer een bij');

-- ---------- 200 wijzigingen per dag ----------
reset role;
select is((select aantal from intern.groep_teller where user_id = pg_temp.nr(1)), 2, 'twee groepen gemaakt = twee wijzigingen');
update intern.groep_teller set aantal = 199 where user_id = pg_temp.nr(1);
set local role authenticated;
select ok(public.hernoem_groep(pg_temp.gr(2), 'De laatste keer') and not public.hernoem_groep(pg_temp.gr(2), 'De laatste keer'), 'de 200e; dezelfde naam nog eens telt niet');
select throws_ok($$ select public.hernoem_groep(pg_temp.gr(2), 'Nog een keer') $$, 'P0001', 'te-veel-vandaag', 'daarna niet meer hernoemen');
select throws_ok($$ select public.voeg_toe(pg_temp.gr(2), array['bob_chat']) $$, 'P0001', 'te-veel-vandaag', 'of iemand toevoegen');
select throws_ok($$ select public.haal_weg(pg_temp.gr(2), 'dirk_chat') $$, 'P0001', 'te-veel-vandaag', 'of weghalen');
select ok(public.verlaat_groep(pg_temp.gr(1002)), 'zelf weggaan kan altijd');
reset role;
update intern.groep_teller set dag = dag - 1 where user_id = pg_temp.nr(1);
set local role authenticated;
select ok(public.hernoem_groep(pg_temp.gr(2), 'Een nieuwe dag'), 'de volgende dag kan het weer');

-- ---------- de enige beheerder geschorst ----------
select lives_ok($$ select public.stuur(gen_random_uuid(), pg_temp.gr(1), 'Welkom') $$, 'anna stuurt iets in de groep');
reset role;
update intern.gesprek_leden set created_at = now() - interval '1 day' where gesprek_id = pg_temp.gr(1) and user_id = pg_temp.nr(3);
insert into intern.geschorst (user_id) values (pg_temp.nr(1));
select is((select string_agg(p.gebruikersnaam || ' ' || l.rol, ', ' order by p.gebruikersnaam) from intern.gesprek_leden l join public.profielen p using (user_id)
           where l.gesprek_id = pg_temp.gr(1)), 'anna_chat beheerder, bob_chat lid, carla_chat beheerder, dirk_chat lid', 'wie er het langst in zit wordt ook beheerder');

-- ---------- zelf geschorst: van niemand iets ----------
set local role authenticated;
select pg_temp.als(2);
select is((select leden from public.gesprekken() where id = pg_temp.gr(1)), 3, 'bob ziet de geschorste anna niet meer als lid');
select pg_temp.als(3);
select lives_ok($$ select public.stuur(gen_random_uuid(), pg_temp.gr(1), 'Na de schorsing') $$, 'carla stuurt iets in de groep');
select pg_temp.als(1);
select is((select coalesce(laatste_tekst, '-') || ' ' || coalesce(laatste_van, '-') || ' ' || ongelezen || ' ' || leden from public.gesprekken() where id = pg_temp.gr(1)), '- - 0 1',
  'de geschorste anna leest het niet in haar lijst met gesprekken');

select * from finish();
rollback;
