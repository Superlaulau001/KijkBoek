-- pgTAP-tests voor migratie 51 (keuring van 29 december 2026, nummer 3, 4 en 30): een seintje bij een nieuw verzoek en als iemand ja zegt, een verzoek intrekken dat
-- intussen een vriendschap werd, en je oude gebruikersnaam 30 dagen van jou, zodat blokkeren altijd de juiste treft.
-- Accounts: A = laura_v, B = sam_b (vriend van A), C = pim_p, D = noor_j.
-- Draaien: npm run db:test (op het testproject). Eén transactie met rollback: er blijft niets achter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(50);

create function pg_temp.id(n int) returns uuid language sql immutable as $$ select ('5e1f0000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.als(n int) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub', pg_temp.id(n), 'role', 'authenticated')::text, true) $$;
/* wat er sinds de vorige keer aan seintjes 'vriend' uitging: wie (nummer) */
create temp table gezien (id uuid);
create function pg_temp.seintjes() returns text language plpgsql security definer as $$
declare uit text;
begin
  select string_agg((right(m.topic, 12)::int)::text, ',' order by m.topic) into uit from realtime.messages m where m.event = 'vriend' and m.id not in (select g.id from pg_temp.gezien g);
  insert into pg_temp.gezien select m.id from realtime.messages m where m.event = 'vriend' and m.id not in (select g.id from pg_temp.gezien g);
  return coalesce(uit, '');
end $$;
-- Zonder partitie van vandaag in realtime.messages komen er geen seintjes aan (zie chat.test.sql): dan slaan we alles over seintjes over, ook 'er kwam er geen'.
create temp table rt (kan boolean) on commit drop;
grant select on rt to authenticated;
do $$ begin
  begin
    insert into realtime.messages (id, topic, extension, payload, event, private) values (gen_random_uuid(), 'kb:proef', 'broadcast', '{}', 'proef', true);
    delete from realtime.messages where topic = 'kb:proef';
    insert into rt values (true);
  exception when others then insert into rt values (false);
  end;
end $$;
create function pg_temp.sein_is(verwacht text, wat text) returns text language sql as $$
  select case when (select kan from rt) then is(pg_temp.seintjes(), verwacht, wat) else skip('geen partitie voor vandaag in realtime.messages') end $$;
insert into auth.users (id, email) select pg_temp.id(n), 'v' || n || '@test.invalid' from generate_series(1, 4) n;
insert into public.profielen (user_id, gebruikersnaam, weergavenaam, code) values
  (pg_temp.id(1), 'laura_v', 'Laura', 'vvvv2222'), (pg_temp.id(2), 'sam_b', 'Sam', 'vvvv2223'), (pg_temp.id(3), 'pim_p', 'Pim', 'vvvv2224'), (pg_temp.id(4), 'noor_j', 'Noor', 'vvvv2225');

-- ---------- rechten ----------
select ok(not has_function_privilege('authenticated', 'intern.sein_vriend(uuid, uuid)', 'execute'), 'een seintje geven kan alleen de server');
select ok(not has_function_privilege('authenticated', 'intern.id_van_bekende(text)', 'execute'), 'een oude naam opzoeken kan alleen de server');
select ok(not has_function_privilege('anon', 'public.verwijder_vriend(text, text)', 'execute'), 'anon mag geen vriend verwijderen');
select ok(has_function_privilege('authenticated', 'public.verwijder_vriend(text, text)', 'execute'), 'ingelogd wel');

-- ---------- een seintje ----------
set local role authenticated;
select pg_temp.als(1);
select is((select status from public.vraag_vriend('sam_b')), 'verstuurd', 'A vraagt B');
select pg_temp.sein_is('2', 'B krijgt een seintje, en niemand anders');
select is((select status from public.vraag_vriend('sam_b')), 'verstuurd', 'nog eens vragen'); select pg_temp.sein_is('', 'geeft geen tweede seintje');
select case when (select kan from rt) then is((select payload from realtime.messages where event = 'vriend' limit 1), null, 'A kan het seintje van B niet lezen') else skip('geen partitie voor vandaag in realtime.messages') end;
reset role;
select case when (select kan from rt) then ok((select bool_and(m.private and m.payload = '{"g": null, "v": 0}') from realtime.messages m where m.event = 'vriend'), 'er staat niets in over wie het was, en het kanaal is privé') else skip('geen partitie voor vandaag in realtime.messages') end;
set local role authenticated;
select pg_temp.als(2); select is(public.accepteer_vriend('laura_v'), true, 'B zegt ja'); select pg_temp.sein_is('1', 'dan krijgt A een seintje');
select is((select status from public.vraag_vriend('laura_v')), 'vrienden', 'al vrienden'); select pg_temp.sein_is('', 'dan niets');
select pg_temp.als(3); select is((select status from public.vraag_vriend(code => 'VVVV-2222')), 'verstuurd', 'C vraagt A met een code'); select pg_temp.sein_is('1', 'ook dan een seintje');
select pg_temp.als(1); select is((select status from public.vraag_vriend('pim_p')), 'vrienden', 'A vraagt terug: meteen vrienden'); select pg_temp.sein_is('3', 'en C hoort het');
select is(public.verwijder_vriend('pim_p'), true, 'ontvrienden'); select pg_temp.sein_is('', 'dat hoort de ander niet');
-- niet eindeloos: na 100 seintjes op een dag doet een verzoek het zonder
reset role; update intern.verzoek_teller set seintjes = 99 where user_id = pg_temp.id(3); set local role authenticated;
select pg_temp.als(3); select * from public.vraag_vriend('noor_j'); select pg_temp.sein_is('4', 'het honderdste seintje van vandaag');
select public.verwijder_vriend('noor_j'); select is((select status from public.vraag_vriend('noor_j')), 'verstuurd', 'daarna gaat vragen gewoon door'); select pg_temp.sein_is('', 'maar zonder seintje');
reset role; update intern.verzoek_teller set dag = dag - 1 where user_id = pg_temp.id(3); set local role authenticated;
select public.verwijder_vriend('noor_j'); select * from public.vraag_vriend('noor_j'); select pg_temp.sein_is('4', 'een nieuwe dag begint opnieuw');

-- ---------- een verzoek dat intussen een vriendschap werd ----------
select pg_temp.als(1);
select throws_ok($$ select public.verwijder_vriend('sam_b', 'verstuurd') $$, 'P0001', 'al-vrienden', 'intrekken op een oud scherm: jullie zijn intussen vrienden');
select throws_ok($$ select public.verwijder_vriend('sam_b', 'binnen') $$, 'P0001', 'al-vrienden', 'weigeren op een oud scherm: ook niet');
select is((select status from public.vrienden() where gebruikersnaam = 'sam_b'), 'vrienden', 'de vriendschap staat er nog');
select pg_temp.als(4);
select throws_ok($$ select public.verwijder_vriend('pim_p', 'verstuurd') $$, 'P0001', 'geen-verzoek', 'jij trekt iets in, maar het is een verzoek van de ander');
select is(public.verwijder_vriend('pim_p', 'binnen'), true, 'weigeren wat er echt staat gaat gewoon');
select is(public.verwijder_vriend('pim_p', 'binnen'), false, 'al weg: geen fout');
select pg_temp.als(1); select is(public.verwijder_vriend('sam_b'), true, 'een oudere app zegt niet wat hij verwacht: zoals eerst');

-- ---------- een oude gebruikersnaam ----------
select * from public.vraag_vriend('sam_b'); select pg_temp.als(2); select public.accepteer_vriend('laura_v');
select is((public.wijzig_gebruikersnaam('sam_bakker')).gebruikersnaam, 'sam_bakker', 'B heet nu anders');
select is((select oude_naam from public.profielen), 'sam_b', 'zijn oude naam staat in zijn eigen gegevens (voor de download)');
select pg_temp.als(3); select is(public.gebruikersnaam_vrij('sam_b'), 'naam-bezet', 'zijn oude naam is nog niet vrij');
select is((select count(*)::int from public.profielen where oude_naam is not null), 0, 'een ander leest die niet');
select throws_ok($$ select public.wijzig_gebruikersnaam('sam_b') $$, 'P0001', 'naam-bezet', 'C kan hem ook niet nemen');
select throws_ok($$ select public.blokkeer('sam_b') $$, 'P0001', 'niet-gevonden', 'wie B niet kent, vindt hem niet via zijn oude naam');
select pg_temp.als(1); select is(public.blokkeer('sam_b'), true, 'A heeft zijn scherm nog open en blokkeert op de oude naam');
select is((select array_agg(gebruikersnaam) from public.geblokkeerden()), array['sam_bakker'], 'en treft B zelf');
select is(public.deblokkeer('sam_b'), true, 'deblokkeren kan ook zo');
select pg_temp.als(2); select is(public.gebruikersnaam_vrij('sam_b'), 'ok', 'voor B zelf is zijn oude naam vrij');
reset role; update public.profielen set naam_gewijzigd_op = now() - interval '30 days 1 minute' where user_id = pg_temp.id(2); set local role authenticated;
select pg_temp.als(3); select is(public.gebruikersnaam_vrij('sam_b'), 'ok', 'na 30 dagen is hij voor iedereen');

-- ---------- hooguit 300 keer zoeken per dag (nummer 65) ----------
reset role;
create function pg_temp.zoek(keer int) returns void language plpgsql as $$ begin for i in 1..keer loop perform public.zoek_profiel('pim'); end loop; end $$;
create function pg_temp.teller() returns text language sql security definer as $$ select concat_ws('|', t.dag = (now() at time zone 'UTC')::date, t.aantal, t.seintjes, t.gezocht) from intern.verzoek_teller t where t.user_id = pg_temp.id(4) $$;
delete from intern.verzoek_teller where user_id = pg_temp.id(4); set local role authenticated; select pg_temp.als(4);
select lives_ok($$ select pg_temp.zoek(300) $$, '300 keer zoeken mag');
select throws_ok($$ select * from public.zoek_profiel('pim') $$, 'P0001', 'te-veel-gezocht', 'daarna is het genoeg voor vandaag');
select is((select count(*)::int from public.zoek_profiel('p')), 0, 'te kort om te zoeken: geen fout, en het telt niet mee');
select is((select status from public.vraag_vriend('pim_p')), 'verstuurd', 'een vriend toevoegen kan dan nog wel');
select is(pg_temp.teller(), 't|1|1|300', 'elk telt apart');
select pg_temp.als(3); select is((select gebruikersnaam from public.zoek_profiel('noor')), 'noor_j', 'een ander merkt er niets van');
reset role; update intern.verzoek_teller set dag = dag - 1 where user_id = pg_temp.id(4); set local role authenticated; select pg_temp.als(4);
select is((select gebruikersnaam from public.zoek_profiel('pim')), 'pim_p', 'morgen mag het weer');
select is(pg_temp.teller(), 't|0|0|1', 'en begint alles op nul');

select * from finish();
rollback;
