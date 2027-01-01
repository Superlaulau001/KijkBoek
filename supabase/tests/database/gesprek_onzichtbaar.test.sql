-- pgTAP-tests voor migratie 54 (keuring van 29 december 2026, nummer 25 en 27): wat er in een oud gesprek te zien blijft. Van wie jou blokkeerde niet zijn naam van nu, en
-- niet of hij je berichten las. Van wie geschorst is niets, net als in een groep.
-- Accounts: A = anna_a, B = bob_b (door A geblokkeerd), C = cas_c (geschorst), D = dirk_d (gewoon een vriend van A).
-- Draaien: npm run db:test (op het testproject). Eén transactie met rollback: er blijft niets achter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(36);

create function pg_temp.id(n int) returns uuid language sql immutable as $$ select ('5e540000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.als(n int) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub', pg_temp.id(n), 'role', 'authenticated')::text, true) $$;
create temp table g (met int primary key, id uuid) on commit drop;
grant select, insert on g to authenticated;
create function pg_temp.met(n int) returns uuid language sql stable as $$ select g.id from pg_temp.g g where g.met = n $$;
/* naar wie er seintjes 'gelezen' gingen (nummers) */
create function pg_temp.gelezen_naar() returns text language sql security definer as $$
  select coalesce(string_agg(((right(m.topic, 12))::int)::text, ',' order by m.topic), '') from realtime.messages m where m.event = 'gelezen' $$;
create function pg_temp.vergeet() returns void language sql security definer as $$ delete from realtime.messages where event = 'gelezen' $$;
-- Zonder partitie van vandaag in realtime.messages komen er geen seintjes aan (zie chat.test.sql): dan slaan we die twee controles over.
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
/* een gesprek zoals de app het krijgt: naam, laatste tekst, of het laatste verborgen is, ongelezen, of je kunt sturen, en of de ander alles las */
create function pg_temp.rij(gesprek uuid) returns text language sql as $$
  select concat_ws('|', coalesce(x.gebruikersnaam, '-'), coalesce(x.weergavenaam, '-'), coalesce(x.laatste_tekst, '-'), x.laatste_verborgen, x.ongelezen, x.kan_sturen, x.ander_gelezen_tot >= x.laatste_volgnr) from public.gesprekken() x where x.id = gesprek $$;
create function pg_temp.lees(gesprek uuid) returns text language sql as $$
  select string_agg(concat_ws(':', coalesce(b.gebruikersnaam, '-'), coalesce(b.weergavenaam, '-'), b.tekst, b.verborgen), ' / ' order by b.volgnr) from public.berichten(gesprek) b $$;

insert into auth.users (id, email) select pg_temp.id(n), 'z' || n || '@test.invalid' from generate_series(1, 4) n;
insert into public.profielen (user_id, gebruikersnaam, weergavenaam, code) values
  (pg_temp.id(1), 'anna_a', 'Anna', 'zzzz2222'), (pg_temp.id(2), 'bob_b', 'Bob', 'zzzz2223'), (pg_temp.id(3), 'cas_c', 'Cas', 'zzzz2224'), (pg_temp.id(4), 'dirk_d', 'Dirk', 'zzzz2225');
insert into public.vriendschappen (a, b, aangevraagd_door, status, geaccepteerd_at) select pg_temp.id(1), pg_temp.id(n), pg_temp.id(1), 'vrienden', now() from generate_series(2, 4) n;

set local role authenticated;
select pg_temp.als(1);
insert into g values (2, public.open_gesprek('bob_b')), (3, public.open_gesprek('cas_c')), (4, public.open_gesprek('dirk_d'));
do $$ declare n int; begin
  for n in 2..4 loop
    perform pg_temp.als(1); perform public.stuur(pg_temp.id(100 + n), pg_temp.met(n), 'van anna');
    perform pg_temp.als(n); perform public.stuur(pg_temp.id(200 + n), pg_temp.met(n), 'terug van ' || n);
  end loop; end $$;

-- ---------- A blokkeert B en verandert haar naam ----------
select pg_temp.als(2);
select is(pg_temp.rij(pg_temp.met(2)), 'anna_a|Anna|terug van 2|f|1|t|f', 'eerst ziet B gewoon wie Anna is');
select is(public.blokkeer('anna_a'), true, 'B blokkeert haar ook'); select is((select array_agg(gebruikersnaam || ':' || weergavenaam) from public.geblokkeerden()), array['anna_a:Anna'], 'en ziet haar in zijn lijst');
select pg_temp.als(1);
select is(public.blokkeer('bob_b'), true, 'A blokkeert B');
select is((select gebruikersnaam::text from public.wijzig_gebruikersnaam('anna_nieuw')), 'anna_nieuw', 'en neemt een andere naam'); reset role;
update public.profielen set weergavenaam = 'Anna Verhuisd' where user_id = pg_temp.id(1);
select pg_temp.vergeet(); set local role authenticated;

select pg_temp.als(1);
select is(pg_temp.rij(pg_temp.met(2)), '-|-|terug van 2|f|1|f|f', 'B blokkeert haar ook, dus A ziet ook niet meer hoe hij heet; wel dat er nog iets te lezen is');
select is(public.gelezen(pg_temp.met(2), 9999999), true, 'A leest het oude gesprek'); select is((select ongelezen from public.gesprekken() where id = pg_temp.met(2)), 0, 'voor haar is het gelezen');
select case when (select kan from rt) then is(pg_temp.gelezen_naar(), '1', 'het seintje gaat alleen naar haar eigen toestellen') else skip('geen partitie voor vandaag in realtime.messages') end;
select pg_temp.als(2);
select is(pg_temp.rij(pg_temp.met(2)), '-|-|terug van 2|f|1|f|f', 'B ziet haar nieuwe naam niet, en niet dat ze las');
select is(pg_temp.lees(pg_temp.met(2)), '-:-:van anna:f / bob_b:Bob:terug van 2:f', 'ook niet bij de berichten; de tekst blijft staan');
select is((select array_agg(coalesce(aan, '-')) from public.mijn_berichten()), array['-'], 'en niet in ''Mijn gegevens downloaden''');
select is((select array_agg(gebruikersnaam || ':' || weergavenaam) from public.geblokkeerden()), array['anna_a:Anna'], 'in zijn eigen lijst staat ze zoals hij haar blokkeerde');
select is((select count(*)::int from public.zoek_profiel('anna')), 0, 'zoeken vindt haar niet');
select is(public.gelezen(pg_temp.met(2), 9999999), true, 'B leest ook'); select case when (select kan from rt) then is(pg_temp.gelezen_naar(), '1,2', 'ook dat hoort alleen hijzelf') else skip('geen partitie voor vandaag in realtime.messages') end;
select pg_temp.als(1); select is((select ander_gelezen_tot from public.gesprekken() where id = pg_temp.met(2)), 0::bigint, 'en A ziet het niet');

-- ---------- deblokkeren ----------
select pg_temp.als(2); select is(public.deblokkeer('anna_a'), true, 'B heft zijn blokkade op, op de naam uit zijn lijst'); select is((select count(*)::int from public.geblokkeerden()), 0, 'die is dan leeg');
select pg_temp.als(1); select is(pg_temp.rij(pg_temp.met(2)), 'bob_b|Bob|terug van 2|f|0|f|f', 'nu blokkeert alleen A nog: zij ziet dan weer wie B is, zo vindt ze het gesprek terug'); select pg_temp.als(2);
select is(pg_temp.rij(pg_temp.met(2)), '-|-|terug van 2|f|0|f|f', 'maar A blokkeert hem nog');
select pg_temp.als(1); select is(public.deblokkeer('bob_b'), true, 'A deblokkeert B');
select pg_temp.als(2); select is(pg_temp.rij(pg_temp.met(2)), 'anna_nieuw|Anna Verhuisd|terug van 2|f|0|f|t', 'dan is alles weer gewoon');
-- blokkeert alleen jij, dan zie je in je lijst de naam van nu: anders vind je diegene niet terug
select is(public.blokkeer('anna_nieuw'), true, 'B blokkeert A'); reset role; update public.profielen set weergavenaam = 'Anna Weer' where user_id = pg_temp.id(1); set local role authenticated;
select pg_temp.als(2); select is((select array_agg(gebruikersnaam || ':' || weergavenaam) from public.geblokkeerden()), array['anna_nieuw:Anna Weer'], 'blokkeert A niet terug, dan staat haar naam van nu er');
select is((select array_agg(concat_ws(':', naam_toen, weergavenaam_toen)) from public.blokkades), array['anna_nieuw:Anna Verhuisd'], 'en hoe ze toen heette leest hij zelf ook, voor de download');
select is((select array_agg(sinds) from public.geblokkeerden()), (select array_agg(created_at) from public.blokkades), 'aan dat moment ziet de download welke bij elkaar horen');
select is(pg_temp.rij(pg_temp.met(2)), 'anna_nieuw|Anna Weer|terug van 2|f|0|f|f', 'en ook in het gesprek');

-- ---------- C is geschorst ----------
select pg_temp.als(1); select is(pg_temp.rij(pg_temp.met(3)), 'cas_c|Cas|terug van 3|f|1|t|f', 'eerst ziet A gewoon wie C is');
reset role; insert into intern.geschorst (user_id) values (pg_temp.id(3)); set local role authenticated; select pg_temp.als(1);
select is(pg_temp.rij(pg_temp.met(3)), '-|-|-|t|0|f|f', 'geschorst: geen naam, geen tekst, en niets dat nog gelezen moet worden');
select is(pg_temp.lees(pg_temp.met(3)), 'anna_nieuw:Anna Weer:van anna:f / -:-::t', 'zijn berichten zijn verborgen, die van A zelf blijven');
select is((select film_id from public.berichten(pg_temp.met(3)) where not van_mij), null, 'ook geen film'); select is((select array_agg(coalesce(aan, '-') order by volgnr) from public.mijn_berichten()), array['-', '-', 'dirk_d'], 'en geen naam in de download (B blokkeert haar nog)');
select is(pg_temp.rij(pg_temp.met(4)), 'dirk_d|Dirk|terug van 4|f|1|t|f', 'aan een gewoon gesprek verandert niets');
select pg_temp.als(3); select is(pg_temp.lees(pg_temp.met(3)), 'anna_nieuw:Anna Weer:van anna:f / cas_c:Cas:terug van 3:f', 'C ziet zijn eigen berichten nog: die kan hij weghalen en downloaden');
reset role; delete from intern.geschorst; set local role authenticated; select pg_temp.als(1);
select is(pg_temp.rij(pg_temp.met(3)), 'cas_c|Cas|terug van 3|f|1|t|f', 'schorsing opgeheven: alles is terug');

select * from finish();
rollback;
