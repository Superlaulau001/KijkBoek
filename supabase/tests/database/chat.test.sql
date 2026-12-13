-- pgTAP-tests voor migratie 13 (blok S7a, chat 1-op-1): alleen leden lezen een gesprek; een nieuw gesprek en sturen
-- alleen met een vriend zonder blokkade; oude berichten blijven leesbaar; geen dubbel bericht bij opnieuw versturen;
-- grenzen (leeg, 2.000 tekens, 60 per minuut); gelezen; verwijderen maakt leeg; seintjes zonder tekst, alleen op je
-- eigen kanaal te lezen; pagina's; mijn_berichten; alles wissen raakt de chat niet; account weg = berichten weg.
-- Accounts: A = film_fan, B = bob_kijkt (vriend van A), C = carla_c (vriend van A), D = dirk_d (geen vriend),
-- E = els_e (vriend van B, niet van A).
-- Draaien: npm run db:test (op het testproject). Eén transactie met rollback: er blijft niets achter (ook geen seintjes:
-- Realtime verstuurt alleen wat gecommit is).
begin;
create extension if not exists pgtap with schema extensions;
select plan(74);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@test.invalid'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@test.invalid'),
  ('cccccccc-0000-4000-8000-000000000003', 'c@test.invalid'),
  ('dddddddd-0000-4000-8000-000000000004', 'd@test.invalid'),
  ('eeeeeeee-0000-4000-8000-000000000005', 'e@test.invalid');
insert into public.profielen (user_id, gebruikersnaam, weergavenaam, openbaar, code) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'film_fan', 'Anna', true, 'aaaa4444'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bob_kijkt', 'Bob', true, 'bbbb4444'),
  ('cccccccc-0000-4000-8000-000000000003', 'carla_c', 'Carla', true, 'cccc4444'),
  ('dddddddd-0000-4000-8000-000000000004', 'dirk_d', 'Dirk', true, 'dddd4444'),
  ('eeeeeeee-0000-4000-8000-000000000005', 'els_e', 'Els', false, 'eeee4444');
insert into public.vriendschappen (a, b, aangevraagd_door, status, geaccepteerd_at) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000001', 'vrienden', now()),
  ('aaaaaaaa-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-000000000001', 'vrienden', now()),
  ('aaaaaaaa-0000-4000-8000-000000000001', 'dddddddd-0000-4000-8000-000000000004', 'dddddddd-0000-4000-8000-000000000004', 'verzoek', null),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'eeeeeeee-0000-4000-8000-000000000005', 'bbbbbbbb-0000-4000-8000-000000000002', 'vrienden', now());
create temp table g (naam text primary key, id uuid) on commit drop;
grant all on g to authenticated, anon;
-- Kunnen er vandaag seintjes in realtime.messages? Die tabel is per dag opgedeeld, en Supabase Realtime maakt de
-- partities pas aan als de live dienst gebruikt wordt. Zonder partitie slikt realtime.send het seintje (alleen een
-- waarschuwing) en slaan we de seintje-tests over ('skip'); het echte live-bewijs geeft tools/rls-test.mjs.
create temp table rt (kan boolean) on commit drop;
grant all on rt to authenticated, anon;
do $$ begin
  begin
    insert into realtime.messages (id, topic, extension, payload, event, private)
    values (gen_random_uuid(), 'kb:proef', 'broadcast', '{}', 'proef', true);
    delete from realtime.messages where topic = 'kb:proef';
    insert into rt values (true);
  exception when others then
    insert into rt values (false);
  end;
end $$;

-- ---------- rechten ----------
select ok(not has_function_privilege('anon', 'public.stuur(uuid, uuid, text, bigint)', 'execute'), 'anon mag niet sturen');
select ok(has_function_privilege('authenticated', 'public.stuur(uuid, uuid, text, bigint)', 'execute'), 'ingelogd wel');
select ok(not has_function_privilege('anon', 'public.gesprekken()', 'execute')
  and not has_function_privilege('anon', 'public.berichten(uuid, bigint, bigint, int)', 'execute')
  and not has_function_privilege('anon', 'public.open_gesprek(text)', 'execute'), 'anon kan geen gesprekken of berichten lezen');
select ok(not has_function_privilege('authenticated', 'intern.sein(uuid, text, bigint)', 'execute')
  and not has_function_privilege('authenticated', 'intern.mag_sturen(uuid, uuid)', 'execute'), 'hulpfuncties alleen intern');
select ok(not has_table_privilege('authenticated', 'intern.berichten', 'select')
  and not has_table_privilege('authenticated', 'intern.gesprekken', 'select')
  and not has_table_privilege('authenticated', 'intern.gesprek_leden', 'select'), 'de tabellen zelf zijn niet te lezen');
select ok((select count(*) from pg_policies where schemaname = 'realtime' and tablename = 'messages' and policyname = 'gedeeld_eigen_kanaal') = 1,
  'policy voor je eigen kanaal');
select ok((select count(*) from pg_indexes where schemaname = 'intern' and indexname in ('gesprekken_paar_b', 'gesprekken_gemaakt_door')) = 2,
  'indexen voor het verwijderen van een account (migratie 14)');

-- ---------- A opent een gesprek ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
insert into g values ('ab', public.open_gesprek('bob_kijkt'));
select ok((select id from g where naam = 'ab') is not null, 'A opent een gesprek met vriend B');
select is(public.open_gesprek('@Bob_Kijkt'), (select id from g where naam = 'ab'), 'nog een keer openen: hetzelfde gesprek');
select throws_ok($$ select public.open_gesprek('dirk_d') $$, 'P0001', 'geen-vriend', 'geen gesprek met iemand die geen vriend is');
select throws_ok($$ select public.open_gesprek('els_e') $$, 'P0001', 'geen-vriend', 'ook niet met een vriend van een vriend');
select throws_ok($$ select public.open_gesprek('film_fan') $$, 'P0001', 'jezelf', 'niet met jezelf');
select throws_ok($$ select public.open_gesprek('bestaat_niet') $$, 'P0001', 'niet-gevonden', 'onbekende naam');
select is((select count(*)::int from public.gesprekken()), 0, 'een gesprek zonder berichten staat nog niet in de lijst');

-- ---------- A stuurt ----------
select is((select count(*)::int from public.stuur('a0000000-0000-4000-8000-000000000001', (select id from g where naam = 'ab'), '  Hoi Bob!  ', null)),
  1, 'A stuurt een bericht');
select is((select volgnr from public.stuur('a0000000-0000-4000-8000-000000000001', (select id from g where naam = 'ab'), 'Hoi Bob!', null)),
  (select volgnr from public.berichten((select id from g where naam = 'ab')) where id = 'a0000000-0000-4000-8000-000000000001'),
  'nog een keer versturen (slecht bereik): hetzelfde volgnummer');
select is((select count(*)::int from public.berichten((select id from g where naam = 'ab'))), 1, 'en geen dubbel bericht');
select is((select tekst from public.berichten((select id from g where naam = 'ab'))), 'Hoi Bob!', 'spaties aan het begin en eind weg');
select throws_ok(format($$ select * from public.stuur(gen_random_uuid(), %L, '   ', null) $$, (select id from g where naam = 'ab')),
  'P0001', 'leeg', 'een leeg bericht niet');
select throws_ok(format($$ select * from public.stuur(gen_random_uuid(), %L, repeat('x', 2001), null) $$, (select id from g where naam = 'ab')),
  'P0001', 'te-lang', 'hooguit 2.000 tekens');
select lives_ok(format($$ select * from public.stuur('a0000000-0000-4000-8000-000000000002', %L, repeat('x', 2000), null) $$, (select id from g where naam = 'ab')),
  'precies 2.000 tekens mag');
select lives_ok(format($$ select * from public.stuur('a0000000-0000-4000-8000-000000000003', %L, null, 550) $$, (select id from g where naam = 'ab')),
  'alleen een film delen mag');
select throws_ok(format($$ select * from public.stuur(gen_random_uuid(), %L, null, -5) $$, (select id from g where naam = 'ab')),
  'P0001', 'ongeldig', 'geen rare film-id');
select throws_ok($$ select * from public.stuur(gen_random_uuid(), gen_random_uuid(), 'hoi', null) $$,
  'P0001', 'niet-gevonden', 'niet in een gesprek dat niet bestaat');

-- seintjes: naar A en B, zonder tekst
reset role;
select case when (select kan from rt) then is((select count(*)::int from realtime.messages where event = 'bericht' and topic = 'gebruiker:bbbbbbbb-0000-4000-8000-000000000002'),
  3, 'B krijgt per bericht een seintje') else skip('geen partitie voor vandaag in realtime.messages (Realtime nog niet gebruikt)') end;
select case when (select kan from rt) then is((select count(*)::int from realtime.messages where event = 'bericht' and topic = 'gebruiker:aaaaaaaa-0000-4000-8000-000000000001'),
  3, 'A ook (voor zijn andere toestellen)') else skip('geen partitie voor vandaag in realtime.messages (Realtime nog niet gebruikt)') end;
select case when (select kan from rt) then ok((select bool_and(private and extension = 'broadcast') from realtime.messages where topic like 'gebruiker:________-0000-4000-8000-00000000000_'),
  'alle seintjes zijn privé broadcasts') else skip('geen partitie voor vandaag in realtime.messages (Realtime nog niet gebruikt)') end;
select case when (select kan from rt) then is((select array_agg(distinct k order by k) from realtime.messages, jsonb_object_keys(payload) k where topic like 'gebruiker:________-0000-4000-8000-00000000000_' and k <> 'id'),
  array['g', 'v'], 'in een seintje staan alleen gesprek en volgnummer (plus het id dat Supabase toevoegt), nooit tekst') else skip('geen partitie voor vandaag in realtime.messages (Realtime nog niet gebruikt)') end;

-- ---------- B leest ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}';
select is(public.open_gesprek('film_fan'), (select id from g where naam = 'ab'), 'B opent hetzelfde gesprek');
select is((select gebruikersnaam || ':' || weergavenaam || ':' || ongelezen || ':' || kan_sturen || ':' || laatste_film_id || ':' || not laatste_van_mij
           from public.gesprekken()), 'film_fan:Anna:3:true:550:true', 'B ziet het gesprek: met wie, 3 ongelezen, laatste is een film');
select is((select array_agg(van_mij::text || ':' || gebruikersnaam) from public.berichten((select id from g where naam = 'ab'))),
  array['false:film_fan', 'false:film_fan', 'false:film_fan'], 'B ziet de berichten van A');
select throws_ok(format($$ select * from public.stuur('a0000000-0000-4000-8000-000000000001', %L, 'kaping', null) $$, (select id from g where naam = 'ab')),
  'P0001', 'ongeldig', 'B kan een bericht van A niet overschrijven (zelfde id)');
select ok(public.gelezen((select id from g where naam = 'ab'), 999999999999), 'B heeft alles gelezen');
select lives_ok(format($$ select * from public.stuur('b0000000-0000-4000-8000-000000000001', %L, 'Hoi Anna', null) $$, (select id from g where naam = 'ab')),
  'B stuurt terug');
select is((select ongelezen || ':' || (gelezen_tot = laatste_volgnr) from public.gesprekken()), '0:true',
  'daarna 0 ongelezen, en gelezen_tot is het laatste bericht (niet verder)');
select ok(not public.gelezen((select id from g where naam = 'ab'), 1), 'terug in de tijd verandert niets');

-- B en E hebben ook een gesprek, dat A niet mag zien
insert into g values ('be', public.open_gesprek('els_e'));
select lives_ok(format($$ select * from public.stuur('b0000000-0000-4000-8000-000000000002', %L, 'Hoi Els', null) $$, (select id from g where naam = 'be')),
  'B stuurt E een bericht');

-- ---------- A ziet 'gelezen'; A ziet het gesprek van B en E niet ----------
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select is((select (ander_gelezen_tot = laatste_volgnr) || ':' || ongelezen || ':' || laatste_tekst from public.gesprekken()),
  'true:1:Hoi Anna', 'A ziet dat B alles las, en 1 ongelezen van B');
select is((select count(*)::int from public.gesprekken()), 1, 'A ziet alleen zijn eigen gesprek');
select throws_ok(format($$ select * from public.berichten(%L) $$, (select id from g where naam = 'be')),
  'P0001', 'niet-gevonden', 'A kan het gesprek van B en E niet lezen');
select throws_ok(format($$ select * from public.stuur(gen_random_uuid(), %L, 'ik lees mee', null) $$, (select id from g where naam = 'be')),
  'P0001', 'niet-gevonden', 'en er niets in sturen');
select throws_ok(format($$ select public.gelezen(%L, 1) $$, (select id from g where naam = 'be')),
  'P0001', 'niet-gevonden', 'en niets op gelezen zetten');

-- ---------- live: alleen je eigen kanaal ----------
set local realtime.topic = 'gebruiker:aaaaaaaa-0000-4000-8000-000000000001';
select case when (select kan from rt) then ok((select count(*) from realtime.messages) > 0, 'A leest de seintjes op zijn eigen kanaal')
  else skip('geen partitie voor vandaag in realtime.messages (Realtime nog niet gebruikt)') end;
set local realtime.topic = 'gebruiker:bbbbbbbb-0000-4000-8000-000000000002';
select is((select count(*)::int from realtime.messages), 0, 'A leest niets op het kanaal van B');
set local realtime.topic = '';

-- ---------- grens: 60 per minuut ----------
do $$
declare i int; gid uuid := (select id from g where naam = 'ab');
begin
  -- A stuurde al 3 berichten
  for i in 1..57 loop perform public.stuur(gen_random_uuid(), gid, 'nr ' || i, null); end loop;
end $$;
select throws_ok(format($$ select * from public.stuur(gen_random_uuid(), %L, 'nr 58', null) $$, (select id from g where naam = 'ab')),
  'P0001', 'te-snel', 'het 61e bericht binnen een minuut niet');
select lives_ok(format($$ select * from public.stuur('a0000000-0000-4000-8000-000000000001', %L, 'Hoi Bob!', null) $$, (select id from g where naam = 'ab')),
  'opnieuw versturen van een bericht dat er al is, telt niet mee');

-- ---------- pagina's ----------
select is((select count(*)::int from public.berichten((select id from g where naam = 'ab'))), 50, 'standaard de nieuwste 50');
select is((select array_agg(volgnr) from public.berichten((select id from g where naam = 'ab'), aantal => 10)),
  (select array_agg(volgnr order by volgnr) from (select volgnr from public.berichten((select id from g where naam = 'ab'), aantal => 100) order by volgnr desc limit 10) x),
  'de nieuwste 10, op volgorde van oud naar nieuw');
create temp table pag (id uuid) on commit drop;
grant all on pag to authenticated;
do $$
declare v bigint; rij record; gevonden boolean; gid uuid := (select id from g where naam = 'ab'); n int := 0;
begin
  loop
    n := n + 1; gevonden := false; v := (select min(x.volgnr) from public.berichten(gid, null, null, 1000) x where x.id in (select id from pag));
    for rij in select * from public.berichten(gid, v, null, 7) loop insert into pag values (rij.id); gevonden := true; end loop;
    exit when not gevonden or n > 30;
  end loop;
end $$;
select is((select count(distinct id)::int from pag), 61, 'terugbladeren per 7: alle 61 berichten, niets dubbel');
select is((select count(*)::int from public.berichten((select id from g where naam = 'ab'), null,
            (select max(volgnr) from public.berichten((select id from g where naam = 'ab'))) - 3)), 3, 'bijwerken: alleen wat na een volgnummer kwam');
select throws_ok(format($$ select * from public.berichten(%L, 5, 5) $$, (select id from g where naam = 'ab')),
  'P0001', 'ongeldig', 'niet voor en na tegelijk');
select ok((select count(*) from public.berichten((select id from g where naam = 'ab'), aantal => 5000)) <= 100, 'hooguit 100 per keer');

-- ---------- verwijderen ----------
set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}';
select ok(not public.verwijder_bericht('a0000000-0000-4000-8000-000000000003'), 'B kan een bericht van A niet verwijderen');
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select ok(public.verwijder_bericht('a0000000-0000-4000-8000-000000000003'), 'A verwijdert zijn eigen bericht');
select is((select verwijderd || ':' || coalesce(tekst, '-') || ':' || coalesce(film_id::text, '-')
           from public.berichten((select id from g where naam = 'ab'), aantal => 100) where id = 'a0000000-0000-4000-8000-000000000003'),
  'true:-:-', 'anderen zien: verwijderd, zonder inhoud');
reset role;
select ok((select tekst is null and film_id is null from intern.berichten where id = 'a0000000-0000-4000-8000-000000000003'),
  'ook in de database meteen leeg');
select case when (select kan from rt) then is((select count(*)::int from realtime.messages where event = 'verwijderd' and topic like 'gebruiker:________-0000-4000-8000-00000000000_'), 2,
  'seintje over het verwijderen naar A en B') else skip('geen partitie voor vandaag in realtime.messages (Realtime nog niet gebruikt)') end;

-- ---------- mijn berichten (downloaden) ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select is((select count(*)::int || ':' || bool_and(aan = 'bob_kijkt') from public.mijn_berichten()), '60:true',
  'A downloadt zijn eigen 60 berichten (aan wie), niet die van B');

-- ---------- alles wissen raakt de chat niet ----------
select lives_ok($$ select public.wis_alles() $$, 'A wist al zijn films');
select is((select count(*)::int from public.mijn_berichten()), 60, 'zijn berichten blijven staan');

-- ---------- ontvrienden en blokkeren ----------
set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}';
select ok(public.blokkeer('film_fan'), 'B blokkeert A');
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select throws_ok(format($$ select * from public.stuur(gen_random_uuid(), %L, 'hallo?', null) $$, (select id from g where naam = 'ab')),
  'P0001', 'kan-niet-sturen', 'A kan B niets meer sturen');
select is((select kan_sturen::text || ':' || count(*) from public.gesprekken() group by kan_sturen), 'false:1',
  'het gesprek staat er nog, zonder sturen');
select ok((select count(*) from public.berichten((select id from g where naam = 'ab'))) > 0, 'oude berichten blijven leesbaar');
set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}';
select ok(public.deblokkeer('film_fan'), 'B deblokkeert A (maar ze zijn geen vrienden meer)');
select throws_ok(format($$ select * from public.stuur(gen_random_uuid(), %L, 'weer vrienden?', null) $$, (select id from g where naam = 'ab')),
  'P0001', 'kan-niet-sturen', 'zonder vriendschap ook niet');
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select is((select status from public.vraag_vriend('bob_kijkt')), 'verstuurd', 'A vraagt B opnieuw als vriend');
set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}';
select throws_ok(format($$ select * from public.stuur(gen_random_uuid(), %L, 'nog niet geaccepteerd', null) $$, (select id from g where naam = 'ab')),
  'P0001', 'kan-niet-sturen', 'een open verzoek is nog geen vriendschap');

-- blokkade terwijl de vriendschap nog staat (normaal haalt blokkeren hem weg): de functies kijken zelf ook
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
insert into g values ('ac', public.open_gesprek('carla_c'));
reset role;
insert into public.blokkades (blokker, geblokkeerd) values ('cccccccc-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-000000000001');
set local role authenticated;
set local request.jwt.claims = '{"sub":"cccccccc-0000-4000-8000-000000000003","role":"authenticated"}';
select throws_ok(format($$ select * from public.stuur(gen_random_uuid(), %L, 'hoi', null) $$, (select id from g where naam = 'ac')),
  'P0001', 'kan-niet-sturen', 'wie blokkeert, kan niet sturen (ook als de vriendschap nog zou staan)');
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select throws_ok(format($$ select * from public.stuur(gen_random_uuid(), %L, 'hoi', null) $$, (select id from g where naam = 'ac')),
  'P0001', 'kan-niet-sturen', 'wie geblokkeerd is ook niet');

-- ---------- account weg ----------
reset role;
delete from auth.users where id = 'bbbbbbbb-0000-4000-8000-000000000002';
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select is((select coalesce(gebruikersnaam, 'verwijderd') || ':' || kan_sturen from public.gesprekken()), 'verwijderd:false',
  'na het verwijderen van B: het gesprek staat er nog, zonder naam (verwijderd account)');
select ok((select bool_and(van_mij) from public.berichten((select id from g where naam = 'ab'), aantal => 100)),
  'de berichten van B zijn weg, die van A niet');
reset role;
delete from auth.users where id = 'aaaaaaaa-0000-4000-8000-000000000001';
select is((select count(*)::int from intern.gesprekken where id = (select id from g where naam = 'ab')), 0,
  'is er niemand meer in het gesprek, dan is het gesprek ook weg');

-- ---------- niet ingelogd ----------
set local role anon;
set local request.jwt.claims = '';
select throws_ok($$ select * from public.gesprekken() $$, '42501', null, 'niet ingelogd: niets');
reset role;
select * from finish();
rollback;
