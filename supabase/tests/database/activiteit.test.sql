-- pgTAP-tests voor migratie 12 (blok S5, activiteit van vrienden): alleen vrienden (ook met een privé profiel), nooit
-- jezelf, een vreemde of iemand met een blokkade; drie soorten (kijkbeurt, kijklijst, lijst); reviewtekst alleen als hij
-- openbaar is; titel alleen bij eigen films; niets verwijderds en niets uit de verre toekomst; pagina's bij gelijke
-- momenten zonder dubbele of gemiste rijen.
-- Accounts: A = film_fan (kijkt), B = bob_kijkt en E = els_prive (vrienden van A; E privé), C = carla_c (vriend, maar
-- blokkeert A), D = dirk_d (geen vriend).
-- Draaien: npm run db:test (op het testproject). Eén transactie met rollback: er blijft niets achter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(27);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@test.invalid'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@test.invalid'),
  ('cccccccc-0000-4000-8000-000000000003', 'c@test.invalid'),
  ('dddddddd-0000-4000-8000-000000000004', 'd@test.invalid'),
  ('eeeeeeee-0000-4000-8000-000000000005', 'e@test.invalid');
insert into public.profielen (user_id, gebruikersnaam, weergavenaam, openbaar, code) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'film_fan', 'Anna', true, 'aaaa3333'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bob_kijkt', 'Bob', true, 'bbbb3333'),
  ('cccccccc-0000-4000-8000-000000000003', 'carla_c', 'Carla', true, 'cccc3333'),
  ('dddddddd-0000-4000-8000-000000000004', 'dirk_d', 'Dirk', true, 'dddd3333'),
  ('eeeeeeee-0000-4000-8000-000000000005', 'els_prive', 'Els', false, 'eeee3333');
insert into public.vriendschappen (a, b, aangevraagd_door, status, geaccepteerd_at) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000001', 'vrienden', now()),
  ('aaaaaaaa-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-000000000001', 'vrienden', now()),
  ('aaaaaaaa-0000-4000-8000-000000000001', 'eeeeeeee-0000-4000-8000-000000000005', 'eeeeeeee-0000-4000-8000-000000000005', 'vrienden', now()),
  ('aaaaaaaa-0000-4000-8000-000000000001', 'dddddddd-0000-4000-8000-000000000004', 'dddddddd-0000-4000-8000-000000000004', 'verzoek', null);
-- normaal haalt blokkeren de vriendschap weg; hier staan ze allebei, om te zien dat de functie zelf ook kijkt
insert into public.blokkades (blokker, geblokkeerd) values ('cccccccc-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-000000000001');

insert into public.films (id, user_id, key, film_id, custom, t, rating, watch, watch_at) values
  ('b1000000-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002', 'm10', 10, false, null, 80, false, null),
  ('b1000000-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000002', 'm200000000001', 200000000001, true, 'Bobs eigen film', 60, false, null),
  ('b1000000-0000-4000-8000-000000000003', 'bbbbbbbb-0000-4000-8000-000000000002', 'm12', 12, false, null, null, true,
     (extract(epoch from timestamptz '2026-12-04 10:00+00') * 1000)::bigint),
  ('b1000000-0000-4000-8000-000000000004', 'bbbbbbbb-0000-4000-8000-000000000002', 'm13', 13, false, null, null, true,
     (extract(epoch from timestamptz '2026-12-09 10:00+00') * 1000)::bigint),
  ('b1000000-0000-4000-8000-000000000005', 'bbbbbbbb-0000-4000-8000-000000000002', 'm14', 14, false, null, null, true,
     (extract(epoch from timestamptz '2026-12-09 10:00+00') * 1000)::bigint),
  ('b1000000-0000-4000-8000-000000000006', 'bbbbbbbb-0000-4000-8000-000000000002', 'm15', 15, false, null, null, true,
     (extract(epoch from now() + interval '3 days') * 1000)::bigint),
  ('b1000000-0000-4000-8000-000000000007', 'bbbbbbbb-0000-4000-8000-000000000002', 'm16', 16, false, null, null, false,
     (extract(epoch from timestamptz '2026-12-09 11:00+00') * 1000)::bigint),
  ('d1000000-0000-4000-8000-000000000001', 'dddddddd-0000-4000-8000-000000000004', 'm17', 17, false, null, null, true,
     (extract(epoch from timestamptz '2026-12-09 12:00+00') * 1000)::bigint);
insert into public.kijkbeurten (id, user_id, film_key, d, r, rev, openbaar, deleted_at, created_at) values
  ('b2000000-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002', 'm10', '2026-12-01', 80, 'Bob open', true, null, '2026-12-01 10:00+00'),
  ('b2000000-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000002', 'm11', '2026-12-02', 60, 'Bob geheim', false, null, '2026-12-02 10:00+00'),
  ('b2000000-0000-4000-8000-000000000003', 'bbbbbbbb-0000-4000-8000-000000000002', 'm11', '2026-12-03', 60, 'weg', true, now(), '2026-12-03 10:00+00'),
  ('b2000000-0000-4000-8000-000000000004', 'bbbbbbbb-0000-4000-8000-000000000002', 'm200000000001', '2026-12-06', 60, null, false, null, '2026-12-06 10:00+00'),
  ('b2000000-0000-4000-8000-000000000005', 'bbbbbbbb-0000-4000-8000-000000000002', 'm20', '2026-12-08', 70, null, false, null, '2026-12-08 10:00+00'),
  ('b2000000-0000-4000-8000-000000000006', 'bbbbbbbb-0000-4000-8000-000000000002', 'm21', '2026-12-08', 70, null, false, null, '2026-12-08 10:00+00'),
  ('b2000000-0000-4000-8000-000000000007', 'bbbbbbbb-0000-4000-8000-000000000002', 'm22', '2026-12-08', 70, null, false, null, '2026-12-08 10:00+00'),
  ('b2000000-0000-4000-8000-000000000008', 'bbbbbbbb-0000-4000-8000-000000000002', 'm23', null, 90, null, false, null, now() + interval '3 days'),
  ('e2000000-0000-4000-8000-000000000001', 'eeeeeeee-0000-4000-8000-000000000005', 'm10', '2026-12-07', 100, 'Els vindt hem top', true, null, '2026-12-07 10:00+00'),
  ('c2000000-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000003', 'm10', '2026-12-07', 20, null, false, null, '2026-12-07 11:00+00'),
  ('d2000000-0000-4000-8000-000000000001', 'dddddddd-0000-4000-8000-000000000004', 'm10', '2026-12-07', 40, null, false, null, '2026-12-07 12:00+00'),
  ('a2000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'm10', '2026-12-07', 80, null, false, null, '2026-12-07 13:00+00');
insert into public.lijsten (id, user_id, name, items, created_at) values
  ('b3000000-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002', 'Zondag',
   '[{"id":1,"at":1},{"id":2,"at":2},{"id":3,"at":3},{"id":4,"at":4},{"id":5,"at":5}]', '2026-12-05 10:00+00'),
  ('b3000000-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000002', 'Weg', '[]', '2026-12-05 11:00+00');
update public.lijsten set deleted_at = now() where id = 'b3000000-0000-4000-8000-000000000002';

-- ---------- rechten en indexen ----------
select ok(not has_function_privilege('anon', 'public.activiteit(timestamptz, uuid, int)', 'execute'), 'anon mag geen activiteit lezen');
select ok(has_function_privilege('authenticated', 'public.activiteit(timestamptz, uuid, int)', 'execute'), 'ingelogd wel');
select ok(not has_function_privilege('anon', 'intern.activiteit(timestamptz, uuid, int)', 'execute'), 'anon niet bij de interne functie');
select ok((select count(*) from pg_indexes where indexname in ('kijkbeurten_activiteit', 'films_kijklijst_activiteit', 'lijsten_activiteit')) = 3,
  'indexen voor de activiteit');

-- ---------- A kijkt naar de activiteit van vrienden ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
create temp table alles_a on commit drop as select * from public.activiteit(null, null, 50);
select is((select count(*)::int from alles_a), 11, 'A ziet 11 dingen: 6 kijkbeurten, 3 kijklijst en 1 lijst van B, 1 kijkbeurt van E');
select is((select array_agg(distinct gebruikersnaam order by gebruikersnaam) from alles_a), array['bob_kijkt', 'els_prive'],
  'alleen vrienden (ook met een privé profiel); niet zichzelf, niet D (verzoek), niet C (blokkade)');
select is((select array_agg(soort || ':' || n order by soort) from (select soort, count(*) n from alles_a group by soort) x),
  array['kijkbeurt:7', 'kijklijst:3', 'lijst:1'], 'per soort');
select ok((select bool_and(moment <= now() + interval '1 day') from alles_a), 'niets uit de verre toekomst');
select ok(not exists (select 1 from alles_a where id in ('b2000000-0000-4000-8000-000000000003', 'b3000000-0000-4000-8000-000000000002')),
  'niets wat verwijderd is');
select ok(not exists (select 1 from alles_a where film_key = 'm16'), 'een film die niet (meer) op de kijklijst staat: niet');
select is((select array_agg(id order by moment desc, id desc) from alles_a), (select array_agg(id) from alles_a),
  'nieuwste eerst (bij gelijke momenten op id)');
select is((select rev from alles_a where id = 'b2000000-0000-4000-8000-000000000001'), 'Bob open', 'openbare review: met tekst');
select is((select rev from alles_a where id = 'b2000000-0000-4000-8000-000000000002'), null, 'privé review: zonder tekst');
select is((select r || ':' || d from alles_a where id = 'b2000000-0000-4000-8000-000000000002'), '60:2026-12-02', 'wel cijfer en datum');
select is((select t || ':' || custom || ':' || film_id from alles_a where id = 'b2000000-0000-4000-8000-000000000004'),
  'Bobs eigen film:true:200000000001', 'eigen film: met titel');
select ok((select bool_and(t is null) from alles_a where not coalesce(custom, false)), 'TMDB-films: nooit een titel');
select is((select film_id from alles_a where id = 'b2000000-0000-4000-8000-000000000005'), 20::bigint, 'kijkbeurt zonder filmrij: id uit de key');
select is((select moment from alles_a where id = 'b1000000-0000-4000-8000-000000000003'), timestamptz '2026-12-04 10:00+00',
  'kijklijst: moment uit watch_at');
select is((select lijst_naam || ':' || lijst_aantal || ':' || jsonb_array_length(lijst_items) from alles_a where soort = 'lijst'),
  'Zondag:5:4', 'lijst: naam, aantal en de eerste vier');
select is((select weergavenaam from alles_a where gebruikersnaam = 'els_prive' limit 1), 'Els', 'met weergavenaam');

-- ---------- pagina's van 2: alles één keer, ook bij gelijke momenten ----------
create temp table paginas (nr int, id uuid) on commit drop;
grant all on paginas to authenticated;
do $$
declare m timestamptz; i uuid; nr int := 0; rij record; gevonden boolean;
begin
  loop
    nr := nr + 1; gevonden := false;
    for rij in select * from public.activiteit(m, i, 2) loop
      insert into paginas values (nr, rij.id); m := rij.moment; i := rij.id; gevonden := true;
    end loop;
    exit when not gevonden or nr > 20;
  end loop;
end $$;
select is((select count(*)::int from paginas), 11, 'per 2: samen weer 11');
select is((select count(distinct id)::int from paginas), 11, 'niets dubbel');
select is((select array_agg(id order by nr, ctid) from paginas), (select array_agg(id) from alles_a), 'zelfde volgorde als in één keer');
select is((select count(*)::int from public.activiteit(null, null, 0)), 1, 'aantal minstens 1');
select ok((select count(*) from public.activiteit(null, null, 1000)) <= 50, 'aantal hooguit 50');

-- ---------- D heeft geen vrienden; niet ingelogd ----------
set local request.jwt.claims = '{"sub":"dddddddd-0000-4000-8000-000000000004","role":"authenticated"}';
select is((select count(*)::int from public.activiteit()), 0, 'D (alleen een open verzoek): niets');
reset role;
set local role anon;
set local request.jwt.claims = '';
select throws_ok($$ select * from public.activiteit() $$, '42501', null, 'niet ingelogd: niets');
reset role;
select * from finish();
rollback;
