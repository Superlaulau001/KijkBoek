-- pgTAP-tests voor migratie 39 (de chat van de filmquiz), tegen 'De chat' in docs/ontwerp/quiz/techniek.md en de regels in docs/plan-quiz.md.
-- De groep van de week (soort 'quiz'): wanneer de chat open en dicht gaat, tot op de microseconde; elkaar zien, sturen, lezen en ongelezen; wat in een
-- quizgroep niet kan; wie niet meedoet; het bericht van Fillem; blokkeren, schorsen, melden, weghalen en dempen; uit de groep; afgezegd en verzet.
-- Het gesprek van de winnaar met Fillem (soort 'fillem'): wie erin zit, sturen en antwoord krijgen, de mail aan de beheerder, en de kaartjes die doorgaan
-- naar nummer twee. En: een lege groep, een account weg, een volle groep van 250, hoeveel seintjes er gaan, en dat een gewone groep en een
-- 1-op-1-gesprek werken zoals eerst.
-- Accounts: 1 anna (wint), 2 bob (haar vriend, wordt tweede), 3 carla (privé), 4 dirk (heeft een gouden stoel), 5 els, 6 finn (wordt geschorst), 7 gijs
-- (speelde niet, gaat uit de chat), 8 huub (speelde niet, wordt uitgesloten), 9 ines (vriend van anna en bob, doet niet mee), 10 joost (de beheerder van
-- de app), 11 kim en 12 lot (de lege groep), 101 tot en met 350 de volle groep.
-- Weken: 1 de gewone week met 1 tot en met 8, 2 gaat niet door, 3 de lege groep, 4 de volle groep. Ze heten naar weken in 2001, dus een echte week zit
-- nooit in de weg.
-- now() staat stil in een transactie. Daarom verschuift pg_temp.klok de tijden van een week, en maakt pg_temp.later de gesprekken met Fillem ouder.
-- Draaien: node tools/db-lokaal.mjs <map> quiz_chat; na akkoord npm run db:test. Eén transactie met rollback.
begin;
create extension if not exists pgtap with schema extensions;
select plan(181);

create function pg_temp.nr(n int) returns uuid language sql immutable as $$ select ('c4a70000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.week(n int) returns uuid language sql immutable as $$ select ('c4a71000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
-- gr(1) tot en met gr(4): de quizgroep van die week. gr(9): een gewone groep.
create function pg_temp.gr(n int) returns uuid language sql immutable as $$ select ('c4a72000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.br(n int) returns uuid language sql immutable as $$ select ('c4a73000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.als(n int) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', pg_temp.nr(n), 'role', 'authenticated')::text, true) $$;

-- ---------- de klok ----------
-- De quiz van week n begon zo lang geleden (met een min: hij begint pas over zo lang). De andere tijden liggen eromheen zoals in een gewone week.
create function pg_temp.klok(n int, sinds interval) returns void language sql security definer as $$
  update intern.quizzen q set open_op = s - interval '79 hours', dicht_op = s - interval '68 hours 1 minute', films_op = s - interval '56 hours',
    start_op = s, uitslag_op = s + interval '16 hours', sluit_op = s + interval '27 hours 59 minutes'
  from (select now() - sinds as s) x where q.id = pg_temp.week(n) $$;
-- Er gaat tijd voorbij na de uitslag van week 1: de prijzen, de gesprekken met Fillem en de mails worden zo veel ouder.
create function pg_temp.later(hoelang interval) returns void language sql security definer as $$
  update intern.berichten b set created_at = b.created_at - hoelang from intern.quiz_prijzen p where p.quiz_id = pg_temp.week(1) and b.gesprek_id = p.gesprek_id;
  update intern.quiz_prijzen p set created_at = p.created_at - hoelang, tot = p.tot - hoelang where p.quiz_id = pg_temp.week(1);
  update intern.quiz_mails m set created_at = m.created_at - hoelang, bezig_at = m.bezig_at - hoelang, gemaild_at = m.gemaild_at - hoelang
  where m.quiz_id = pg_temp.week(1) $$;

-- ---------- klaarzetten ----------
insert into auth.users (id, email) select pg_temp.nr(n), 'quizchat' || n || '@test.invalid' from generate_series(1, 12) n;
insert into public.profielen (user_id, gebruikersnaam, weergavenaam, openbaar, code, created_at)
select pg_temp.nr(n::int), naam || '_quizchat', initcap(naam), naam <> 'carla', 'quzchat' || substr('abcdefghjkmn', n::int, 1), now() - interval '30 days'
from unnest(array['anna', 'bob', 'carla', 'dirk', 'els', 'finn', 'gijs', 'huub', 'ines', 'joost', 'kim', 'lot']) with ordinality x(naam, n);
insert into public.vriendschappen (a, b, aangevraagd_door, status, geaccepteerd_at)
select pg_temp.nr(a), pg_temp.nr(b), pg_temp.nr(a), 'vrienden', now() from (values (1, 2), (1, 9), (2, 9)) x(a, b);
insert into intern.goud (user_id, films) values (pg_temp.nr(4), 80);
insert into intern.beheerders (user_id) values (pg_temp.nr(10));
insert into intern.instellingen (sleutel, waarde) values ('quiz', 'aan'), ('quiz_minimum', '5'), ('quiz_films', '0')
on conflict (sleutel) do update set waarde = excluded.waarde;
insert into intern.gesprekken (id, soort) select pg_temp.gr(n), 'quiz' from generate_series(1, 4) n;
insert into intern.quizzen (id, maandag, genre, open_op, dicht_op, films_op, start_op, uitslag_op, sluit_op, gesprek_id)
select pg_temp.week(n), date '2001-01-01' + 70 * (n - 1), (array['horror', 'western', 'animatie', 'drama'])[n], t.*, pg_temp.gr(n)
from generate_series(1, 4) n, intern.quiz_tijden(date '2001-01-01') t;
insert into intern.quiz_vragen (quiz_id, nr, vraag, antwoorden, goed)
select pg_temp.week(1), n, 'Vraag ' || n || '?', array['a', 'b', 'c', 'd'], 1 from generate_series(1, 15) n;
-- 1 tot en met 8 doen mee in week 1, en 1 tot en met 3 in week 2. In deze volgorde meldden ze zich aan.
insert into intern.quiz_deelnemers (quiz_id, user_id, created_at)
select pg_temp.week(w), pg_temp.nr(n), now() - interval '3 days' + n * interval '1 minute'
from generate_series(1, 2) w, generate_series(1, 8) n where w = 1 or n <= 3;
insert into intern.gesprek_leden (gesprek_id, user_id, created_at)
select pg_temp.gr(w), pg_temp.nr(n), now() - interval '3 days' + n * interval '1 minute'
from generate_series(1, 2) w, generate_series(1, 8) n where w = 1 or n <= 3;

create temp table bewaar (naam text primary key, id uuid) on commit drop;   -- om iets terug te vinden als de rij zelf al weg is
create temp table rt (kan boolean) on commit drop;   -- realtime.messages: op een echt project ontbreekt soms de partitie van vandaag
grant all on bewaar, rt to authenticated, anon;
do $$ begin
  begin
    insert into realtime.messages (id, topic, extension, payload, event, private) values (gen_random_uuid(), 'kb:proef', 'broadcast', '{}', 'proef', true);
    delete from realtime.messages where topic = 'kb:proef';
    insert into rt values (true);
  exception when others then insert into rt values (false);
  end;
end $$;

-- ---------- hulp bij het proberen: 'ja', de foutsleutel, of bij een andere fout de code ----------
-- Zou dit lukken? Wat het deed, wordt meteen weer teruggedraaid.
create function pg_temp.kan(aanroep text) returns text language plpgsql as $$
begin
  execute aanroep;
  raise exception 'ja';
exception when raise_exception then return sqlerrm;
  when others then return sqlstate;
end $$;
create function pg_temp.proef(g uuid, tekst text default 'Hoi', film bigint default null, id uuid default gen_random_uuid()) returns text language sql as $$
  select pg_temp.kan(format('select public.stuur(%L, %L, %L, %L)', id, g, tekst, film)) $$;
create function pg_temp.meld_proef(soort text, doel uuid) returns text language sql as $$
  select pg_temp.kan(format('select public.meld(%L, %L, ''haat'')', soort, doel)) $$;
-- Dit bericht blijft wel staan, als bericht n.
create function pg_temp.stuurt(n int, g uuid, tekst text, film bigint default null) returns text language plpgsql as $$
begin
  perform public.stuur(pg_temp.br(n), g, tekst, film);
  return 'ja';
exception when raise_exception then return sqlerrm;
  when others then return sqlstate;
end $$;
-- Welke van deze functies geven op dit gesprek iets anders dan verwacht? Leeg = geen enkele.
create function pg_temp.anders(g uuid, verwacht text, functies text[]) returns text language sql as $$
  select string_agg(functie || ' ' || uitkomst, ', ' order by nr)
  from (select split_part(f, '(', 1) as functie, nr, pg_temp.kan('select * from public.' || format(f, g)) as uitkomst
        from unnest(functies) with ordinality x(f, nr)) y
  where uitkomst <> verwacht $$;
create function pg_temp.voor_elk() returns text[] language sql immutable as $$   -- wat in elk gesprek kan
  select array['berichten(%L)', 'stuur(gen_random_uuid(), %L, ''Hoi'')', 'gelezen(%L, 1)', 'demp(%L, true)'] $$;
create function pg_temp.voor_groepen() returns text[] language sql immutable as $$   -- wat alleen in een gewone groep kan
  select array['voeg_toe(%L, array[''ines_quizchat''])', 'haal_weg(%L, ''bob_quizchat'')', 'hernoem_groep(%L, ''Wij'')', 'maak_beheerder(%L, ''bob_quizchat'')',
    'verlaat_groep(%L)', 'groep_zaal(%L)', 'groep_activiteit(%L)', 'meld(''groep'', %L, ''haat'')'] $$;

-- ---------- hulp bij het kijken, als wie er is ingelogd ----------
-- Dit gesprek in 'mijn gesprekken', met alleen deze velden (geen genoemd: allemaal). Null: het staat er niet in.
create function pg_temp.lijst(g uuid, variadic velden text[] default '{}') returns jsonb language sql as $$
  select case when cardinality(velden) = 0 then to_jsonb(x) else (select jsonb_object_agg(v, to_jsonb(x) -> v) from unnest(velden) v) end
  from public.gesprekken() x where x.id = g $$;
-- De chat, één tekst per bericht: 'Anna (ik): Hoi', 'Carla: film 603', '? (uitslag)'. Een ? is een bericht zonder naam. Van een kaart staat de tekst er
-- niet bij, want daar maakt de app zelf een tekst van.
create function pg_temp.chat(g uuid, aantal int default 100) returns text[] language plpgsql as $$
begin
  return (select array_agg(concat_ws(' ', coalesce(b.weergavenaam, '?'), case when b.van_mij then '(ik)' end, case when b.verborgen then '(verborgen)' end,
      case when b.verwijderd then '(verwijderd)' end, '(' || b.kaart || ')')
    || coalesce(': ' || nullif(concat_ws(' ', case when b.kaart is null then nullif(b.tekst, '') end, 'film ' || b.film_id), ''), '') order by b.volgnr)
    from public.berichten(g, aantal => chat.aantal) b);
exception when raise_exception then return array[sqlerrm];
end $$;
-- De ledenlijst: alleen de namen, of (precies) met rol, relatie, 'privé' als je de films niet ziet, en 'goud'.
create function pg_temp.wie(g uuid, precies boolean default false) returns text language plpgsql as $$
begin
  if not precies then return (select string_agg(weergavenaam, ' ' order by gebruikersnaam) from public.groep_leden(g)); end if;
  return (select string_agg(concat_ws(' ', weergavenaam, rol, relatie, case when not films_zichtbaar then 'privé' end, case when goud then 'goud' end), ', '
    order by gebruikersnaam) from public.groep_leden(g));
exception when raise_exception then return sqlerrm;
end $$;
create function pg_temp.gezichten(g uuid) returns text language sql as $$   -- een * is een gouden stoel
  select string_agg((x ->> 'weergavenaam') || case when (x ->> 'goud')::boolean then '*' else '' end, ' ' order by nr)
  from jsonb_array_elements(pg_temp.lijst(g) -> 'gezichten') with ordinality e(x, nr) $$;
create function pg_temp.download() returns jsonb language sql as $$   -- aan wie je hoeveel berichten schreef
  select jsonb_object_agg(x.aan, x.n) from (select coalesce(aan, '?') as aan, count(*) as n from public.mijn_berichten() group by 1) x $$;
-- Zet de klok van week n en probeert alles: staat de groep bij mijn gesprekken, en kan ik lezen en sturen?
create function pg_temp.op(n int, sinds interval) returns text language plpgsql as $$
begin
  perform pg_temp.klok(n, sinds);
  return concat_ws(', ', coalesce('in de lijst (kan_sturen ' || (pg_temp.lijst(pg_temp.gr(n)) ->> 'kan_sturen') || ')', 'niet in de lijst'),
    'lezen: ' || pg_temp.kan(format('select public.berichten(%L)', pg_temp.gr(n))), 'sturen: ' || pg_temp.proef(pg_temp.gr(n)));
end $$;

-- ---------- hulp bij wat een gebruiker niet zelf kan opzoeken ----------
create function pg_temp.laatste(g uuid) returns uuid language sql security definer as $$
  select id from intern.berichten where gesprek_id = g order by volgnr desc limit 1 $$;
create function pg_temp.volgnr(b uuid) returns bigint language sql security definer as $$ select volgnr from intern.berichten where id = b $$;
-- de prijs van speler n in week 1, en zijn gesprek met Fillem
create function pg_temp.prijs(n int) returns uuid language sql security definer as $$
  select id from intern.quiz_prijzen where quiz_id = pg_temp.week(1) and winnaar = pg_temp.nr(n) $$;
create function pg_temp.fil(n int) returns uuid language sql security definer as $$
  select gesprek_id from intern.quiz_prijzen where quiz_id = pg_temp.week(1) and winnaar = pg_temp.nr(n) $$;
create function pg_temp.twee() returns uuid language sql security definer as $$   -- het gesprek van anna en bob
  select id from intern.gesprekken where soort = 'twee' and paar_a = pg_temp.nr(1) and paar_b = pg_temp.nr(2) $$;
create function pg_temp.leden(g uuid) returns text language sql security definer as $$   -- 'weg' als het gesprek zelf weg is
  select coalesce((select (select count(*) from intern.gesprek_leden l where l.gesprek_id = g) || ' leden' from intern.gesprekken where id = g), 'weg') $$;
-- Hoeveel mails 'de winnaar schreef' kwamen er zojuist bij voor de beheerder? Wat er al lag, is ouder: elke keer gaat eerst pg_temp.later.
create function pg_temp.nieuwe_mails() returns int language sql security definer as $$
  select count(*)::int from intern.quiz_mails where quiz_id = pg_temp.week(1) and soort = 'schreef' and user_id is null and created_at = now() $$;
create function pg_temp.mails_weg() returns void language sql security definer as $$   -- alles wat klaarlag, is verstuurd
  update intern.quiz_mails set gemaild_at = now() where quiz_id = pg_temp.week(1) and gemaild_at is null $$;
-- Huub schreef zo lang geleden al zo veel berichten in een andere groep. Kan er in groep 1 nog een bij?
create function pg_temp.druk(aantal int, geleden interval) returns void language sql security definer as $$
  delete from intern.berichten where gesprek_id = pg_temp.gr(4);
  insert into intern.berichten (id, gesprek_id, afzender, tekst, created_at)
  select gen_random_uuid(), pg_temp.gr(4), pg_temp.nr(8), 'Druk', now() - geleden from generate_series(1, aantal) $$;
create function pg_temp.na(aantal int, geleden interval) returns text language plpgsql as $$
begin
  perform pg_temp.druk(aantal, geleden);
  return pg_temp.proef(pg_temp.gr(1));
end $$;

-- ---------- hulp bij de seintjes ----------
-- Wie kreeg er een seintje van deze soort (null: van elke soort) over dit gesprek? Twee keer hetzelfde nummer is twee seintjes.
create function pg_temp.seintjes(soort text, g uuid) returns text language sql security definer as $$
  select coalesce(string_agg(ltrim(right(m.topic, 3), '0'), ' ' order by m.topic), 'niemand')
  from realtime.messages m where (soort is null or m.event = soort) and m.payload ->> 'g' = g::text $$;
create function pg_temp.sein_is(soort text, g uuid, verwacht text, wat text) returns text language sql as $$
  select is(case when (select kan from rt) then pg_temp.seintjes(soort, g) else verwacht end, verwacht, wat) $$;
create function pg_temp.vol_is(soort text, seintjes int, wat text) returns text language sql security definer as $$   -- in de volle groep, elk naar iemand anders
  select is(case when (select kan from rt) then array[count(*), count(distinct m.topic)] else array[seintjes, seintjes]::bigint[] end,
    array[seintjes, seintjes]::bigint[], wat)
  from realtime.messages m where m.event = soort and m.payload ->> 'g' = pg_temp.gr(4)::text $$;
create function pg_temp.veeg() returns void language sql security definer as $$ delete from realtime.messages where topic like 'gebruiker:c4a70000%' $$;

-- een gewone groep van ines met anna en bob, en een 1-op-1-gesprek van anna en bob: ze staan er de hele tijd naast
set local role authenticated;
select pg_temp.als(9);
select is(public.maak_groep(pg_temp.gr(9), 'Filmclub', array['anna_quizchat', 'bob_quizchat']), pg_temp.gr(9), 'een gewone groep maken gaat zoals altijd');
select pg_temp.als(1);
select is(public.open_gesprek('bob_quizchat'), pg_temp.twee(), 'een gesprek met een vriend beginnen ook');

-- ---------- vóór het einde van de quiz: je ziet elkaar al, maar niemand kan sturen ----------
select is(pg_temp.op(1, '-3 days'), 'niet in de lijst, lezen: ja, sturen: kan-niet-sturen', 'dagen ervoor staat de groep nog niet bij je gesprekken, en sturen kan niet');
select is(pg_temp.wie(pg_temp.gr(1), true), 'Anna lid jezelf, Bob lid vrienden, Carla lid privé, Dirk lid goud, Els lid, Finn lid, Gijs lid, Huub lid',
  'deelnemers zien elkaar al wel, ook als ze geen vrienden zijn: iedereen is lid, een privéprofiel blijft privé, en een gouden stoel is ook hier goud');
select is(pg_temp.op(1, '0'), 'niet in de lijst, lezen: ja, sturen: kan-niet-sturen', 'als de quiz begint, is de chat nog dicht');
select is(pg_temp.op(1, '224.999999 seconds'), 'niet in de lijst, lezen: ja, sturen: kan-niet-sturen', 'een microseconde voor het einde ook');
select is(pg_temp.chat(pg_temp.gr(1)), null, 'er staat dan niets in');

-- ---------- precies op het einde gaat de chat open ----------
select is(pg_temp.op(1, '225 seconds'), 'in de lijst (kan_sturen true), lezen: ja, sturen: ja',
  '3 minuten en 45 seconden na het begin staat de groep erbij, en kan iedereen sturen');
select is(pg_temp.lijst(pg_temp.gr(1), 'soort', 'naam', 'gebruikersnaam', 'weergavenaam', 'leden', 'gedempt', 'ongelezen', 'laatste_volgnr', 'laatste_van_mij',
  'laatste_tekst', 'laatste_kaart'), '{"soort": "quiz", "naam": null, "gebruikersnaam": null, "weergavenaam": null, "leden": 8, "gedempt": false,
  "ongelezen": 0, "laatste_volgnr": null, "laatste_van_mij": false, "laatste_tekst": null, "laatste_kaart": null}', 'een groep zonder naam, waar nog niets in staat');
select is(pg_temp.lijst(pg_temp.gr(1)) -> 'quiz', jsonb_build_object('id', pg_temp.week(1), 'genre', 'horror', 'maandag', '2001-01-01', 'open_op', now(),
  'sluit_op', now() - interval '225 seconds' + interval '27 hours 59 minutes'), 'quiz: welke week het is, en van wanneer tot wanneer de chat open is');
select is((pg_temp.lijst(pg_temp.gr(1)) ->> 'laatste_moment')::timestamptz, now(), 'zolang er niets in staat, telt het moment waarop de chat openging');
select pg_temp.als(8);
select is(pg_temp.gezichten(pg_temp.gr(1)), 'Huub Anna Bob Carla Dirk* Els Finn',
  'gezichten: jij voorop, dan op volgorde van aanmelden, hooguit zeven, met de gouden stoel');
reset role;
update intern.instellingen set waarde = 'uit' where sleutel = 'quiz';
set local role authenticated;
select is(pg_temp.op(1, '1 hour'), 'in de lijst (kan_sturen true), lezen: ja, sturen: ja', 'gaat de quiz uit, dan loopt de chat van deze week gewoon door');
reset role;
update intern.instellingen set waarde = 'aan' where sleutel = 'quiz';
set local role authenticated;

-- ---------- sturen ----------
select pg_temp.klok(1, '1 hour');
select pg_temp.als(1);
select pg_temp.veeg();
select is(pg_temp.stuurt(1, pg_temp.gr(1), 'Wie had vraag 3 goed?'), 'ja', 'anna stuurt iets');
select pg_temp.sein_is('bericht', pg_temp.gr(1), '1 2 3 4 5 6 7 8', 'een bericht is precies één seintje voor elk lid');
select is((select volgnr from public.stuur(pg_temp.br(1), pg_temp.gr(1), 'Wie had vraag 3 goed?')), pg_temp.volgnr(pg_temp.br(1)),
  'nog eens versturen na slecht bereik geeft hetzelfde bericht');
select pg_temp.sein_is('bericht', pg_temp.gr(1), '1 2 3 4 5 6 7 8', 'nog eens versturen geeft geen nieuwe seintjes');
select is(array[pg_temp.proef(pg_temp.gr(1), id => null), pg_temp.proef(pg_temp.gr(1), E' \n '), pg_temp.proef(pg_temp.gr(1), repeat('a', 2001)),
  pg_temp.proef(pg_temp.gr(1), repeat('a', 2000)), pg_temp.proef(pg_temp.gr(1), null, 0)], array['ongeldig', 'leeg', 'te-lang', 'ja', 'ongeldig'],
  'zonder id, alleen spaties, 2001 tekens, precies 2000 tekens, en film 0');
select pg_temp.als(3);
select is(pg_temp.proef(pg_temp.gr(1), 'Van mij', id => pg_temp.br(1)), 'ongeldig', 'over het bericht van een ander heen schrijven kan niet');

-- ---------- lezen en ongelezen ----------
select pg_temp.als(2);
select is(pg_temp.lijst(pg_temp.gr(1), 'ongelezen', 'laatste_tekst', 'laatste_van', 'laatste_van_naam', 'laatste_van_mij', 'laatste_kaart', 'laatste_verborgen'),
  '{"ongelezen": 1, "laatste_tekst": "Wie had vraag 3 goed?", "laatste_van": "anna_quizchat", "laatste_van_naam": "Anna", "laatste_van_mij": false,
    "laatste_kaart": null, "laatste_verborgen": false}', 'bob ziet wie het schreef, en heeft er één ongelezen');
select pg_temp.veeg();
select is(array[public.gelezen(pg_temp.gr(1), pg_temp.volgnr(pg_temp.br(1))), public.gelezen(pg_temp.gr(1), pg_temp.volgnr(pg_temp.br(1)))], array[true, false],
  'bob leest het; nog een keer lezen verandert niets');
select pg_temp.sein_is('gelezen', pg_temp.gr(1), '2', 'lezen geeft één seintje, en alleen aan jezelf');
select is(pg_temp.lijst(pg_temp.gr(1), 'ongelezen'), '{"ongelezen": 0}', 'daarna staat de teller op nul');
select pg_temp.als(3);
select is(pg_temp.stuurt(2, pg_temp.gr(1), null, 603), 'ja', 'carla stuurt een film');
select is(pg_temp.lijst(pg_temp.gr(1), 'ongelezen', 'laatste_van_mij', 'laatste_film_id'), '{"ongelezen": 1, "laatste_van_mij": true, "laatste_film_id": 603}',
  'zelf iets sturen maakt niet gelezen wat ze nog niet zag');
select is(pg_temp.chat(pg_temp.gr(1)), array['Anna: Wie had vraag 3 goed?', 'Carla (ik): film 603'], 'zo leest ze de chat; een gewoon bericht heeft geen kaart');
select is((select array_agg(b.id) from public.berichten(pg_temp.gr(1), na_volgnr => pg_temp.volgnr(pg_temp.br(1))) b), array[pg_temp.br(2)],
  'alleen wat er na een bericht kwam');
select is((select array_agg(b.id) from public.berichten(pg_temp.gr(1), voor_volgnr => pg_temp.volgnr(pg_temp.br(2))) b), array[pg_temp.br(1)],
  'alleen wat ervoor stond');
select is(pg_temp.kan(format('select public.berichten(%L, 1, 1)', pg_temp.gr(1))), 'ongeldig', 'ervoor en erna tegelijk vragen kan niet');

-- ---------- te veel berichten: de grens telt over al je gesprekken samen ----------
select pg_temp.als(8);
select is(array[pg_temp.na(59, '59 seconds'), pg_temp.na(60, '59 seconds'), pg_temp.na(60, '1 minute')], array['ja', 'te-snel', 'ja'],
  'het zestigste bericht in een minuut mag nog, het volgende is te snel');
select is(array[pg_temp.na(1999, '23 hours'), pg_temp.na(2000, '23 hours'), pg_temp.na(2000, '24 hours')], array['ja', 'te-veel-vandaag', 'ja'],
  'hooguit 2000 berichten in 24 uur');
select pg_temp.druk(0, '0');

-- ---------- wat in een quizgroep niet kan ----------
select pg_temp.als(1);
select is(pg_temp.anders(pg_temp.gr(1), 'niet-gevonden', pg_temp.voor_groepen()), null,
  'toevoegen, weghalen, hernoemen, beheerder maken, verlaten, de zaal, de activiteit en de groep melden: het is er niet');
select is(pg_temp.kan(format('select public.maak_groep(%L, ''Van mij'', array[''bob_quizchat''])', pg_temp.gr(1))), 'ongeldig',
  'je kunt hem niet overnemen als je eigen groep');
select is(pg_temp.kan('select public.open_gesprek(''carla_quizchat'')'), 'geen-vriend', 'wie je alleen uit de quizgroep kent, kun je niet apart schrijven');
select is(array[pg_temp.kan(format('select intern.fillem_stuurt(%L, ''Ik ben Fillem'', ''uitslag'')', pg_temp.gr(1))),
  pg_temp.kan(format('insert into intern.berichten (id, gesprek_id, afzender, tekst) values (gen_random_uuid(), %L, null, ''Ik ben Fillem'')', pg_temp.gr(1))),
  pg_temp.kan(format('insert into intern.gesprek_leden (gesprek_id, user_id) values (%L, %L)', pg_temp.gr(1), pg_temp.nr(9)))],
  array['42501', '42501', '42501'], 'niemand kan zelf namens Fillem schrijven, of buiten de functies om iemand lid maken');

-- ---------- wie niet meedoet ----------
select pg_temp.als(9);
select is(pg_temp.anders(pg_temp.gr(1), 'niet-gevonden', pg_temp.voor_elk() || pg_temp.voor_groepen() || array['groep_leden(%L)']), null,
  'voor ines bestaat de groep niet, ook al is ze bevriend met twee deelnemers');
select is(pg_temp.lijst(pg_temp.gr(1)), null, 'hij staat ook niet bij haar gesprekken');
select is(array[pg_temp.meld_proef('bericht', pg_temp.br(1)), public.verwijder_bericht(pg_temp.br(1))::text], array['niet-gevonden', 'false'],
  'een bericht eruit melden of weghalen kan ze niet');
select pg_temp.als(10);
select is(pg_temp.anders(pg_temp.gr(1), 'niet-gevonden', pg_temp.voor_elk() || array['groep_leden(%L)']), null, 'de beheerder van de app leest niet mee');
select from set_config('request.jwt.claims', '{"role": "authenticated"}', true);
select is(pg_temp.anders(pg_temp.gr(1), '42501', pg_temp.voor_elk() || pg_temp.voor_groepen()
  || array['groep_leden(%L)', 'gesprekken()', 'mijn_berichten()', 'mijn_groepen()']), null, 'wie niet is ingelogd, kan niets');

-- ---------- de uitslag: een bericht van Fillem ----------
select pg_temp.als(7);
select is(public.gelezen(pg_temp.gr(1), pg_temp.volgnr(pg_temp.br(2))), true, 'gijs is helemaal bij');
reset role;
insert into intern.quiz_antwoorden (quiz_id, user_id, nr, keuze, ms) select pg_temp.week(1), pg_temp.nr(n), 1, 1, n * 1000 from generate_series(1, 6) n;
select pg_temp.klok(1, '16 hours');
select pg_temp.veeg();
select intern.quiz_bij(pg_temp.week(1));
select pg_temp.sein_is('bericht', pg_temp.gr(1), '1 2 3 4 5 6 7 8', 'ook een bericht van Fillem is één seintje voor elk lid');
select pg_temp.sein_is('bericht', pg_temp.fil(1), '1', 'en zijn bericht aan de winnaar is er één, voor anna alleen');
set local role authenticated;
select pg_temp.als(7);
select is(pg_temp.lijst(pg_temp.gr(1), 'ongelezen', 'laatste_kaart', 'laatste_van', 'laatste_van_naam', 'laatste_van_mij', 'laatste_verborgen', 'laatste_verwijderd'),
  '{"ongelezen": 1, "laatste_kaart": "uitslag", "laatste_van": null, "laatste_van_naam": null, "laatste_van_mij": false, "laatste_verborgen": false,
    "laatste_verwijderd": false}', 'het telt als ongelezen, is een kaart, en is van niemand');
select is((select to_jsonb(b) - array['id', 'volgnr', 'created_at', 'tekst'] || jsonb_build_object('tekst', b.tekst <> '')
           from public.berichten(pg_temp.gr(1), na_volgnr => pg_temp.volgnr(pg_temp.br(2))) b),
  '{"van_mij": false, "gebruikersnaam": null, "weergavenaam": null, "tekst": true, "film_id": null, "verwijderd": false, "verborgen": false, "kaart": "uitslag"}',
  'in de chat staat er een tekst bij, en geen afzender');
select is(array[public.verwijder_bericht(pg_temp.laatste(pg_temp.gr(1)))::text, pg_temp.meld_proef('bericht', pg_temp.laatste(pg_temp.gr(1))),
  pg_temp.proef(pg_temp.gr(1), 'Nep', id => pg_temp.laatste(pg_temp.gr(1)))], array['false', 'niet-gevonden', 'ongeldig'],
  'een deelnemer kan het niet weghalen, niet melden, en er niet overheen schrijven');
select pg_temp.als(10);
select is(public.verwijder_bericht(pg_temp.laatste(pg_temp.gr(1))), false, 'ook de beheerder van de app kan het niet weghalen');
select pg_temp.als(7);
select is(pg_temp.stuurt(3, pg_temp.gr(1), 'Gefeliciteerd!'), 'ja', 'gijs schrijft iets, en zag het bericht van Fillem nog niet');
select is(pg_temp.lijst(pg_temp.gr(1), 'ongelezen', 'laatste_kaart'), '{"ongelezen": 1, "laatste_kaart": null}',
  'dan blijft dat ongelezen; laatste_kaart hoort bij het laatste bericht');
select is(public.gelezen(pg_temp.gr(1), pg_temp.volgnr(pg_temp.br(3))), true, 'hij leest alles');
select is(pg_temp.lijst(pg_temp.gr(1), 'ongelezen'), '{"ongelezen": 0}', 'en dan is het gelezen');
select is(pg_temp.chat(pg_temp.gr(1)), array['Anna: Wie had vraag 3 goed?', 'Carla: film 603', '? (uitslag)', 'Gijs (ik): Gefeliciteerd!'], 'de hele chat, op volgorde');

-- ---------- een blokkade: allebei blijven ze meedoen, maar ze zien niets van elkaar ----------
select pg_temp.als(2);
select is(array[public.gelezen(pg_temp.gr(1), pg_temp.volgnr(pg_temp.br(3))), public.blokkeer('els_quizchat')], array[true, true], 'bob is helemaal bij, en blokkeert els');
select is(array[pg_temp.wie(pg_temp.gr(1)), pg_temp.gezichten(pg_temp.gr(1)), pg_temp.lijst(pg_temp.gr(1)) ->> 'leden'],
  array['Anna Bob Carla Dirk Finn Gijs Huub', 'Bob Anna Carla Dirk* Finn Gijs Huub', '7'], 'els staat niet meer in zijn ledenlijst en bij de gezichten, en telt niet mee');
select pg_temp.als(5);
select is(array[pg_temp.wie(pg_temp.gr(1)), pg_temp.lijst(pg_temp.gr(1)) ->> 'leden'], array['Anna Carla Dirk Els Finn Gijs Huub', '7'], 'andersom ook: els ziet bob niet');
select is(pg_temp.stuurt(4, pg_temp.gr(1), 'Hallo allemaal'), 'ja', 'els kan gewoon sturen');
select pg_temp.als(2);
select is(pg_temp.lijst(pg_temp.gr(1), 'ongelezen', 'laatste_verborgen', 'laatste_tekst', 'laatste_van', 'laatste_van_naam'),
  '{"ongelezen": 0, "laatste_verborgen": true, "laatste_tekst": null, "laatste_van": null, "laatste_van_naam": null}',
  'bob heeft er niets ongelezen bij, en ziet niet wat er staat of van wie');
select is(pg_temp.stuurt(5, pg_temp.gr(1), 'Dag!'), 'ja', 'ook bob kan sturen');
select is(pg_temp.chat(pg_temp.gr(1), 4), array['? (uitslag)', 'Gijs: Gefeliciteerd!', '? (verborgen)', 'Bob (ik): Dag!'],
  'in zijn chat staat van els geen naam en geen tekst; de rest blijft');
select pg_temp.als(5);
select is(pg_temp.chat(pg_temp.gr(1), 2), array['Els (ik): Hallo allemaal', '? (verborgen)'], 'in de chat van els staat niets van bob');
select pg_temp.als(4);
select is(array[pg_temp.wie(pg_temp.gr(1))] || pg_temp.chat(pg_temp.gr(1), 2),
  array['Anna Bob Carla Dirk Els Finn Gijs Huub', 'Els: Hallo allemaal', 'Bob: Dag!'], 'dirk ziet ze allebei gewoon');
select pg_temp.als(2);
select is(public.deblokkeer('els_quizchat'), true, 'bob haalt de blokkade weg');
select is(array[pg_temp.wie(pg_temp.gr(1))] || pg_temp.chat(pg_temp.gr(1), 2),
  array['Anna Bob Carla Dirk Els Finn Gijs Huub', 'Els: Hallo allemaal', 'Bob (ik): Dag!'], 'daarna ziet bob alles weer');

-- ---------- geschorst ----------
select pg_temp.als(6);
select is(pg_temp.stuurt(6, pg_temp.gr(1), 'Ik ben er ook'), 'ja', 'finn stuurt iets, en wordt daarna geschorst');
reset role;
insert into intern.geschorst (user_id) values (pg_temp.nr(6));
set local role authenticated;
select is(pg_temp.op(1, '16 hours'), 'in de lijst (kan_sturen false), lezen: ja, sturen: kan-niet-sturen', 'lezen kan hij nog, sturen niet');
select is(array[pg_temp.wie(pg_temp.gr(1))] || pg_temp.chat(pg_temp.gr(1), 5),
  array['Finn', '? (uitslag)', '? (verborgen)', '? (verborgen)', '? (verborgen)', 'Finn (ik): Ik ben er ook'], 'hij ziet alleen zichzelf en Fillem');
select is(pg_temp.meld_proef('bericht', pg_temp.br(1)), 'geschorst', 'melden kan hij niet');
select pg_temp.als(4);
select is(array[pg_temp.wie(pg_temp.gr(1)), pg_temp.lijst(pg_temp.gr(1)) ->> 'leden', pg_temp.lijst(pg_temp.gr(1)) ->> 'laatste_tekst'] || pg_temp.chat(pg_temp.gr(1), 1),
  array['Anna Bob Carla Dirk Els Gijs Huub', '7', null, '? (verborgen)'], 'de anderen zien hem en zijn bericht niet meer');
reset role;
select is((select string_agg(distinct rol, ', ') from intern.gesprek_leden where gesprek_id = pg_temp.gr(1)), 'lid',
  'niemand wordt beheerder van een quizgroep, ook niet na een schorsing');
delete from intern.geschorst where user_id = pg_temp.nr(6);
set local role authenticated;
select is(pg_temp.chat(pg_temp.gr(1), 1), array['Finn: Ik ben er ook'], 'is de schorsing voorbij, dan staat het er weer');

-- ---------- melden, zoals in elke groep ----------
select pg_temp.als(1);
select is(pg_temp.meld_proef('bericht', pg_temp.br(1)), 'jezelf', 'je eigen bericht melden kan niet');
select pg_temp.als(3);
select is(array[public.meld('bericht', pg_temp.br(1)::text, 'haat'), public.meld('bericht', pg_temp.br(1)::text, 'haat')], array[true, false],
  'carla meldt het bericht van anna; twee keer melden telt één keer');
select pg_temp.als(4);
select is(public.meld('bericht', pg_temp.br(1)::text, 'spam'), true, 'dirk meldt het ook');
select is((pg_temp.chat(pg_temp.gr(1)))[1], 'Anna: Wie had vraag 3 goed?', 'na twee meldingen staat het er nog');
select pg_temp.als(5);
select pg_temp.veeg();
select is(public.meld('bericht', pg_temp.br(1)::text, 'haat'), true, 'els is de derde');
select pg_temp.sein_is('verborgen', pg_temp.gr(1), '1 2 3 4 5 6 7 8', 'elk lid krijgt één seintje dat het verborgen is');
select pg_temp.als(2);
select is((pg_temp.chat(pg_temp.gr(1)))[1], 'Anna (verborgen)', 'niemand leest het nog');
select pg_temp.als(10);
select is((select to_jsonb(m) - array['soort', 'doel', 'film_id', 'eerste', 'toelichtingen', 'geschorst'] from public.open_meldingen() m where m.doel = pg_temp.br(1)::text),
  '{"gebruikersnaam": "anna_quizchat", "aantal": 3, "redenen": ["haat", "spam"], "verborgen": true, "inhoud": "Wie had vraag 3 goed?", "gemeld": "Wie had vraag 3 goed?"}',
  'de beheerder ziet bij de melding wat er stond, en van wie');

-- ---------- je eigen bericht weghalen, en dempen ----------
select pg_temp.als(2);
select is(public.verwijder_bericht(pg_temp.br(1)), false, 'het bericht van een ander weghalen kan niet');
select pg_temp.als(1);
select pg_temp.veeg();
select is(array[public.verwijder_bericht(pg_temp.br(1)), public.verwijder_bericht(pg_temp.br(1))], array[true, false], 'je eigen bericht wel, één keer');
select pg_temp.sein_is('verwijderd', pg_temp.gr(1), '1 2 3 4 5 6 7 8', 'weghalen is ook één seintje voor elk lid');
select pg_temp.als(10);
select is((select array[m.inhoud, m.gemeld] from public.open_meldingen() m where m.doel = pg_temp.br(1)::text), array[null, 'Wie had vraag 3 goed?'],
  'bij de melding blijft een kopie');
select pg_temp.als(2);
select is(array[public.demp(pg_temp.gr(1), true)::text, pg_temp.lijst(pg_temp.gr(1)) ->> 'gedempt'], array['true', 'true'], 'bob dempt de groep');
select pg_temp.als(3);
select is(pg_temp.lijst(pg_temp.gr(1), 'gedempt'), '{"gedempt": false}', 'bij carla is hij niet gedempt');

-- ---------- uit de groep ----------
select pg_temp.als(7);
select from public.quiz_afmelden(pg_temp.week(1));
select is(pg_temp.op(1, '17 hours'), 'niet in de lijst, lezen: niet-gevonden, sturen: niet-gevonden', 'gijs gaat na de quiz uit de groep: voor hem is de chat weg');
select pg_temp.als(10);
select from public.quiz_sluit_uit(pg_temp.week(1), 'huub_quizchat', 'Speelde met twee accounts');
select pg_temp.als(8);
select is(pg_temp.op(1, '17 hours'), 'niet in de lijst, lezen: niet-gevonden, sturen: niet-gevonden', 'huub wordt uitgesloten: voor hem ook');
select pg_temp.als(10);
select from public.quiz_sluit_uit(pg_temp.week(1), 'finn_quizchat', 'Speelde met twee accounts');
select from public.quiz_sluit_uit(pg_temp.week(1), 'finn_quizchat', null);
select pg_temp.als(6);
select is(array[pg_temp.op(1, '17 hours')] || pg_temp.chat(pg_temp.gr(1), 1), array['in de lijst (kan_sturen true), lezen: ja, sturen: ja', 'Finn (ik): Ik ben er ook'],
  'finn ook, maar hij mag weer terug: dan heeft hij de hele chat weer');
select pg_temp.als(3);
select is(array[pg_temp.wie(pg_temp.gr(1)), (pg_temp.chat(pg_temp.gr(1)))[4]], array['Anna Bob Carla Dirk Els Finn', 'Gijs: Gefeliciteerd!'],
  'ze staan niet meer bij de leden; wat gijs schreef, blijft staan');

-- ---------- het gesprek van de winnaar met Fillem ----------
select pg_temp.als(1);
select is(pg_temp.lijst(pg_temp.fil(1), 'soort', 'naam', 'gebruikersnaam', 'weergavenaam', 'leden', 'gezichten', 'kan_sturen', 'ongelezen', 'laatste_kaart',
  'laatste_van', 'laatste_van_mij'), '{"soort": "fillem", "naam": null, "gebruikersnaam": null, "weergavenaam": null, "leden": null, "gezichten": null,
  "kan_sturen": true, "ongelezen": 1, "laatste_kaart": "gewonnen", "laatste_van": null, "laatste_van_mij": false}',
  'anna won: ze heeft een ongelezen bericht van Fillem, in een gesprek zonder naam en zonder leden');
select is(pg_temp.lijst(pg_temp.fil(1)) -> 'quiz', jsonb_build_object('id', pg_temp.week(1), 'genre', 'horror', 'maandag', '2001-01-01', 'open_op', null, 'sluit_op', null),
  'quiz: welke week het was, en geen tijden');
select is(pg_temp.anders(pg_temp.fil(1), 'niet-gevonden', pg_temp.voor_groepen() || array['groep_leden(%L)']), null,
  'het is geen groep: er is geen ledenlijst, en niemand kan erbij of eruit');
select is((select array_agg(coalesce(naam, 'zonder naam') order by naam) from public.mijn_groepen()), array['Filmclub'],
  'bij je groepen staat alleen de gewone groep: niet de quizgroep, en niet Fillem');
select is(array[public.verwijder_bericht(pg_temp.laatste(pg_temp.fil(1)))::text, pg_temp.meld_proef('bericht', pg_temp.laatste(pg_temp.fil(1)))],
  array['false', 'niet-gevonden'], 'het bericht van Fillem weghalen of melden kan niet');
select pg_temp.als(2);
select is(pg_temp.anders(pg_temp.fil(1), 'niet-gevonden', pg_temp.voor_elk() || pg_temp.voor_groepen() || array['groep_leden(%L)']), null,
  'voor bob, haar vriend, bestaat het gesprek niet');
select pg_temp.als(10);
select is(pg_temp.anders(pg_temp.fil(1), 'niet-gevonden', pg_temp.voor_elk() || pg_temp.voor_groepen() || array['groep_leden(%L)']), null,
  'en de beheerder van de app is er geen lid van');
select pg_temp.later('1 hour');
select pg_temp.als(1);
select pg_temp.veeg();
select is(pg_temp.stuurt(21, pg_temp.fil(1), 'Wat leuk! Kan het ook in Groningen?'), 'ja', 'anna schrijft terug');
select pg_temp.sein_is('bericht', pg_temp.fil(1), '1', 'schrijven aan Fillem is één seintje, voor haar andere toestellen');
select is(pg_temp.lijst(pg_temp.fil(1), 'ongelezen', 'laatste_kaart', 'laatste_van_mij'), '{"ongelezen": 1, "laatste_kaart": null, "laatste_van_mij": true}',
  'wat Fillem schreef, las ze nog niet: dat blijft ongelezen');
select is(public.gelezen(pg_temp.fil(1), pg_temp.volgnr(pg_temp.br(21))), true, 'ze leest het');
select pg_temp.sein_is('gelezen', pg_temp.fil(1), '1', 'lezen in het gesprek met Fillem is één seintje, voor haarzelf');

-- ---------- de winnaar schreef: een mail aan de beheerder, tot hij antwoordt hooguit om het halfuur ----------
select is(pg_temp.nieuwe_mails(), 1, 'over het bericht van anna krijgt de beheerder een mail');
select pg_temp.later('1 minute');
select is(pg_temp.stuurt(22, pg_temp.fil(1), 'Of in Assen'), 'ja', 'ze schrijft nog iets terwijl die mail nog klaarligt');
select is(pg_temp.nieuwe_mails(), 0, 'zolang die mail klaarligt, komt er geen tweede');
select pg_temp.mails_weg();
select pg_temp.later('28 minutes');
select is(pg_temp.stuurt(23, pg_temp.fil(1), 'Hallo?'), 'ja', 'en nog iets als de mail verstuurd is, maar er nog geen antwoord kwam');
select is(pg_temp.nieuwe_mails(), 0, 'binnen het halfuur komt er ook na het versturen geen tweede');
select pg_temp.later('1 minute');
select is(pg_temp.stuurt(27, pg_temp.fil(1), 'Iemand?'), 'ja', 'een halfuur na de eerste is er nog steeds geen antwoord');
select is(pg_temp.nieuwe_mails(), 1, 'dan komt er wel weer een: misschien is er iets mis');
select pg_temp.mails_weg();
select pg_temp.als(10);
select from public.quiz_stuur(pg_temp.prijs(1), 'Ja hoor, dat kan.');
select pg_temp.als(1);
select is(pg_temp.chat(pg_temp.fil(1)), array['? (gewonnen)', 'Anna (ik): Wat leuk! Kan het ook in Groningen?', 'Anna (ik): Of in Assen', 'Anna (ik): Hallo?',
  'Anna (ik): Iemand?',  '?: Ja hoor, dat kan.'], 'wat de beheerder antwoordt, komt van Fillem: er staat geen naam bij');
select is(pg_temp.lijst(pg_temp.fil(1), 'ongelezen', 'laatste_kaart', 'laatste_van'), '{"ongelezen": 1, "laatste_kaart": null, "laatste_van": null}',
  'dat antwoord is ongelezen, en geen kaart');
select pg_temp.later('1 hour');
select is(pg_temp.stuurt(24, pg_temp.fil(1), 'Fijn, dan zoek ik een film.'), 'ja', 'ze schrijft weer, na dat antwoord');
select is(pg_temp.nieuwe_mails(), 1, 'na een antwoord komt er weer een mail');
-- die mail kan dagenlang niet verstuurd worden, en dan stopt het proberen; intussen antwoordt de beheerder toch
select pg_temp.later('4 days');
select pg_temp.als(10);
select from public.quiz_stuur(pg_temp.prijs(1), 'Is het gelukt?');
select pg_temp.later('1 hour');
select pg_temp.als(1);
select is(pg_temp.stuurt(25, pg_temp.fil(1), 'Nee, de film draait daar niet.'), 'ja', 'en ze schrijft weer');
select is(pg_temp.nieuwe_mails(), 1, 'ook als de vorige mail nooit weg kon, komt er na een antwoord een nieuwe');

-- ---------- geschorst, en een blokkade met de beheerder ----------
reset role;
insert into intern.geschorst (user_id) values (pg_temp.nr(1));
set local role authenticated;
select is(array[pg_temp.lijst(pg_temp.fil(1)) ->> 'kan_sturen', pg_temp.proef(pg_temp.fil(1))] || pg_temp.chat(pg_temp.fil(1), 2),
  array['false', 'kan-niet-sturen', '?: Is het gelukt?', 'Anna (ik): Nee, de film draait daar niet.'], 'is de winnaar geschorst, dan kan ze alles nog lezen, maar niets sturen');
reset role;
delete from intern.geschorst where user_id = pg_temp.nr(1);
set local role authenticated;
select is(public.blokkeer('joost_quizchat'), true, 'anna blokkeert het account van de beheerder');
select pg_temp.als(10);
select from public.quiz_stuur(pg_temp.prijs(1), 'Kies gerust een andere film.');
select pg_temp.als(1);
select is(array[pg_temp.proef(pg_temp.fil(1))] || pg_temp.chat(pg_temp.fil(1), 1), array['ja', '?: Kies gerust een andere film.'],
  'voor haar gesprek met Fillem maakt dat niets uit');
select is(array[public.demp(pg_temp.fil(1), true)::text, pg_temp.lijst(pg_temp.fil(1)) ->> 'gedempt'], array['true', 'true'], 'dempen kan ook hier');
select pg_temp.veeg();
select is(array[public.verwijder_bericht(pg_temp.br(22))::text, (pg_temp.chat(pg_temp.fil(1)))[3]], array['true', 'Anna (ik) (verwijderd)'],
  'en je eigen bericht weghalen');
select pg_temp.sein_is('verwijderd', pg_temp.fil(1), '1', 'weghalen in het gesprek met Fillem is één seintje');

-- ---------- de winnaar reageert niet: de kaartjes gaan door naar nummer twee ----------
select pg_temp.mails_weg();
select pg_temp.later('8 days');
select pg_temp.als(10);
select from public.quiz_doorgeven(pg_temp.week(1));
select pg_temp.als(1);
select is(pg_temp.lijst(pg_temp.fil(1), 'laatste_kaart', 'laatste_van', 'laatste_van_mij', 'kan_sturen'),
  '{"laatste_kaart": null, "laatste_van": null, "laatste_van_mij": false, "kan_sturen": true}', 'anna leest het in haar eigen gesprek, en kan daar nog schrijven');
select is(pg_temp.anders(pg_temp.fil(2), 'niet-gevonden', pg_temp.voor_elk()), null, 'het gesprek van bob is niet van haar');
select pg_temp.als(2);
select is(pg_temp.lijst(pg_temp.fil(2), 'soort', 'ongelezen', 'laatste_kaart', 'laatste_van', 'kan_sturen'),
  '{"soort": "fillem", "ongelezen": 1, "laatste_kaart": "doorgegeven", "laatste_van": null, "kan_sturen": true}', 'bob heeft nu zelf een gesprek met Fillem');
select is(pg_temp.anders(pg_temp.fil(1), 'niet-gevonden', pg_temp.voor_elk()), null, 'bob ziet niet wat anna met Fillem schreef');
select pg_temp.later('1 hour');
select pg_temp.als(1);
select is(pg_temp.stuurt(26, pg_temp.fil(1), 'O nee, ik was op vakantie!'), 'ja', 'anna schrijft nog iets');
select is(pg_temp.nieuwe_mails(), 1, 'daar krijgt de beheerder een mail over');
select pg_temp.mails_weg();
select pg_temp.later('1 hour');
select pg_temp.als(2);
select is(pg_temp.stuurt(31, pg_temp.fil(2), 'Mag het ook op zondag?'), 'ja', 'bob, die de kaartjes nu krijgt, schrijft voor het eerst');
select is(pg_temp.nieuwe_mails(), 1, 'ook daarover krijgt de beheerder een mail, al schreef anna net ook');
select pg_temp.als(10);
insert into storage.objects (bucket_id, name) values ('kaartjes', pg_temp.prijs(2) || '/quizchat.png');
select from public.quiz_stuur(pg_temp.prijs(2), 'Rij 5, stoel 3 en 4.', array[pg_temp.prijs(2) || '/quizchat.png']);
select pg_temp.als(2);
select is(pg_temp.lijst(pg_temp.fil(2), 'laatste_kaart', 'laatste_tekst', 'laatste_van'),
  '{"laatste_kaart": "kaartjes", "laatste_tekst": "Rij 5, stoel 3 en 4.", "laatste_van": null}', 'de kaartjes zijn een kaart, met wat de beheerder erbij schreef');
reset role;
select intern.quiz_geef_prijs(pg_temp.week(3), pg_temp.nr(1), 1);
set local role authenticated;
select pg_temp.als(1);
select is((select string_agg(quiz ->> 'genre', ' ' order by quiz ->> 'maandag') from public.gesprekken() where soort = 'fillem'), 'horror animatie',
  'wint iemand later nog eens, dan is dat een tweede gesprek, met zijn eigen week');

-- ---------- precies op sluit_op is de groep weg ----------
select pg_temp.als(3);
select is(pg_temp.op(1, '27 hours 58 minutes 59.999999 seconds'), 'in de lijst (kan_sturen true), lezen: ja, sturen: ja',
  'een microseconde voor het sluiten kan alles nog');
select is(pg_temp.op(1, '27 hours 59 minutes'), 'niet in de lijst, lezen: niet-gevonden, sturen: niet-gevonden', 'precies op sluit_op bestaat de groep niet meer');
select is(pg_temp.anders(pg_temp.gr(1), 'niet-gevonden', pg_temp.voor_elk() || pg_temp.voor_groepen() || array['groep_leden(%L)']), null,
  'na sluit_op geeft elke functie niet-gevonden');
select pg_temp.als(1);
select is(pg_temp.lijst(pg_temp.fil(1), 'kan_sturen'), '{"kan_sturen": true}', 'het gesprek met Fillem blijft wel');
select is(pg_temp.download(), '{"Filmquiz": 1, "Fillem": 7}', 'in je download staan je berichten uit de quizgroep en aan Fillem nog, onder die namen');

-- ---------- afgezegd of verzet ----------
select pg_temp.klok(2, '-1 day');
select pg_temp.veeg();
select pg_temp.als(10);
select from public.quiz_zeg_af(pg_temp.week(2));
select pg_temp.sein_is('quiz', pg_temp.gr(2), '1 2 3', 'gaat een quiz niet door, dan krijgt elk lid één seintje');
reset role;
select is(case when (select kan from rt) then (select payload - 'id' from realtime.messages where event = 'quiz' and topic = 'gebruiker:' || pg_temp.nr(1))
  else jsonb_build_object('g', pg_temp.gr(2), 'v', 0) end, jsonb_build_object('g', pg_temp.gr(2), 'v', 0), 'in dat seintje staat alleen over welk gesprek het gaat');
set local role authenticated;
select pg_temp.als(2);
select is(array[pg_temp.op(2, '225 seconds'), pg_temp.op(2, '16 hours')], array_fill('niet in de lijst, lezen: ja, sturen: kan-niet-sturen'::text, array[2]),
  'op het moment dat hij klaar zou zijn, gaat de chat niet open, en later ook niet');
select is(pg_temp.wie(pg_temp.gr(2)), 'Anna Bob Carla', 'wie zich opgaf, staat nog wel in de groep');
select is(pg_temp.op(2, '27 hours 59 minutes'), 'niet in de lijst, lezen: niet-gevonden, sturen: niet-gevonden', 'ook een afgezegde groep bestaat maar tot sluit_op');
reset role;
update intern.quizzen set afgezegd_op = null, afgezegd_om = null where id = pg_temp.week(2);
select pg_temp.klok(2, '-1 day');
select intern.quiz_bij(pg_temp.week(2));   -- drie aanmeldingen: te weinig
set local role authenticated;
select is(pg_temp.op(2, '225 seconds'), 'niet in de lijst, lezen: ja, sturen: kan-niet-sturen', 'bij te weinig aanmeldingen gaat de chat ook niet open');
reset role;
update intern.quizzen set afgezegd_op = null, afgezegd_om = null where id = pg_temp.week(2);
set local role authenticated;
select is(array[pg_temp.op(2, '1 hour'), pg_temp.op(2, '-2 days')],
  array['in de lijst (kan_sturen true), lezen: ja, sturen: ja', 'niet in de lijst, lezen: ja, sturen: kan-niet-sturen'],
  'wordt een quiz na afloop verzet, dan gaat de chat weer dicht');
select pg_temp.klok(2, '1 hour');
select pg_temp.als(10);
select from public.quiz_zeg_af(pg_temp.week(2));
select pg_temp.als(2);
select is(pg_temp.op(2, '1 hour'), 'niet in de lijst, lezen: ja, sturen: kan-niet-sturen', 'en wordt hij na afloop nog afgezegd ook');

-- ---------- een lege quizgroep blijft bestaan ----------
select pg_temp.klok(3, '-70 hours');   -- het aanmelden is open
select pg_temp.veeg();
select pg_temp.als(11);
select from public.quiz_meedoen(pg_temp.week(3), true);
select is(pg_temp.wie(pg_temp.gr(3), true), 'Kim lid jezelf', 'kim geeft zich als eerste op, en is gewoon lid');
select pg_temp.als(12);
select from public.quiz_meedoen(pg_temp.week(3), true);
select is(pg_temp.wie(pg_temp.gr(3)), 'Kim Lot', 'lot doet ook mee');
select from public.quiz_afmelden(pg_temp.week(3));
select pg_temp.als(11);
select from public.quiz_afmelden(pg_temp.week(3));
select is(array[pg_temp.leden(pg_temp.gr(3)), pg_temp.wie(pg_temp.gr(3))], array['0 leden', 'niet-gevonden'],
  'ze melden zich allebei weer af: de groep is leeg, maar bestaat nog');
select pg_temp.sein_is(null, pg_temp.gr(3), 'niemand', 'aanmelden en afmelden geeft geen seintjes: in een volle groep zouden dat er tienduizenden zijn');
select pg_temp.als(12);
select from public.quiz_meedoen(pg_temp.week(3), true);
select is(pg_temp.wie(pg_temp.gr(3)), 'Lot', 'lot kan er gewoon weer in');
reset role;
delete from auth.users where id = pg_temp.nr(12);
select is(pg_temp.leden(pg_temp.gr(3)), '0 leden', 'gaat het account van de laatste weg, dan blijft de groep ook');

-- ---------- een gewone groep en een 1-op-1-gesprek werken zoals eerst ----------
set local role authenticated;
select pg_temp.als(9);
select pg_temp.veeg();
select is(pg_temp.stuurt(41, pg_temp.gr(9), 'Vrijdag film?'), 'ja', 'ines stuurt iets in haar groep');
select pg_temp.sein_is('bericht', pg_temp.gr(9), '1 2 9', 'een bericht in een gewone groep is één seintje voor elk lid');
select pg_temp.als(1);
select is(pg_temp.stuurt(42, pg_temp.twee(), 'Ga je mee?'), 'ja', 'anna stuurt bob iets');
select pg_temp.sein_is('bericht', pg_temp.twee(), '1 2', 'een bericht in een 1-op-1-gesprek is één seintje voor allebei');
select pg_temp.als(2);
select is(pg_temp.lijst(pg_temp.gr(9), 'soort', 'naam', 'leden', 'kan_sturen', 'ongelezen', 'laatste_van', 'laatste_tekst', 'laatste_kaart', 'quiz'),
  '{"soort": "groep", "naam": "Filmclub", "leden": 3, "kan_sturen": true, "ongelezen": 1, "laatste_van": "ines_quizchat", "laatste_tekst": "Vrijdag film?",
    "laatste_kaart": null, "quiz": null}', 'een gewone groep in de lijst: geen kaart en geen quiz');
select is(pg_temp.lijst(pg_temp.twee(), 'soort', 'naam', 'gebruikersnaam', 'weergavenaam', 'leden', 'gezichten', 'kan_sturen', 'ongelezen', 'laatste_tekst',
  'laatste_kaart', 'quiz'), '{"soort": "twee", "naam": null, "gebruikersnaam": "anna_quizchat", "weergavenaam": "Anna", "leden": null, "gezichten": null,
  "kan_sturen": true, "ongelezen": 1, "laatste_tekst": "Ga je mee?", "laatste_kaart": null, "quiz": null}', 'een 1-op-1-gesprek in de lijst: ook zonder kaart en quiz');
select is(pg_temp.chat(pg_temp.gr(9)) || pg_temp.chat(pg_temp.twee()), array['Ines: Vrijdag film?', 'Anna: Ga je mee?'], 'en zo staan de berichten erin');
select is(array[public.gelezen(pg_temp.gr(9), pg_temp.volgnr(pg_temp.br(41))), public.gelezen(pg_temp.twee(), pg_temp.volgnr(pg_temp.br(42)))], array[true, true],
  'bob leest ze allebei');
select pg_temp.sein_is('gelezen', pg_temp.gr(9), '2', 'in een groep hoort alleen hijzelf dat');
select pg_temp.sein_is('gelezen', pg_temp.twee(), '1 2', 'in een 1-op-1-gesprek horen ze het allebei');
select pg_temp.als(1);
select is((pg_temp.lijst(pg_temp.twee()) ->> 'ander_gelezen_tot')::bigint, pg_temp.volgnr(pg_temp.br(42)), 'zo ziet anna dat bob het las');
select is(pg_temp.download(), '{"Filmquiz": 1, "Fillem": 7, "bob_quizchat": 1}', 'in haar download staat bij een 1-op-1-gesprek nog steeds de ander');
reset role;
select pg_temp.klok(1, '17 hours');
update intern.berichten b set created_at = now() - x.geleden
from (values (pg_temp.twee(), interval '1 minute'), (pg_temp.gr(1), '2 minutes'), (pg_temp.gr(9), '3 minutes'), (pg_temp.fil(1), '1 day'),
  ((select gesprek_id from intern.quiz_prijzen where quiz_id = pg_temp.week(3)), '5 days')) x(gesprek, geleden) where b.gesprek_id = x.gesprek;
set local role authenticated;
select is((select array_agg(coalesce(g.naam, g.gebruikersnaam, g.quiz ->> 'genre') || ' ' || g.soort) from public.gesprekken() g),
  array['bob_quizchat twee', 'horror quiz', 'Filmclub groep', 'horror fillem', 'animatie fillem'],
  'alles staat in één lijst, het nieuwste bovenaan, en elk gesprek één keer');
select pg_temp.als(2);
select is(public.blokkeer('anna_quizchat'), true, 'bob blokkeert anna');
select is(array[pg_temp.lijst(pg_temp.twee()) ->> 'kan_sturen', pg_temp.lijst(pg_temp.twee()) ->> 'laatste_tekst'] || pg_temp.chat(pg_temp.twee()),
  array['false', 'Ga je mee?', 'Anna: Ga je mee?'], 'een 1-op-1-gesprek is dan nog te lezen, maar sturen kan niet');
select is(pg_temp.lijst(pg_temp.gr(9), 'kan_sturen', 'leden'), '{"kan_sturen": true, "leden": 2}', 'in hun groep kan sturen nog wel, en telt anna niet mee');
select is(public.deblokkeer('anna_quizchat'), true, 'bob haalt ook die blokkade weer weg');
select pg_temp.als(9);
select is(pg_temp.anders(pg_temp.gr(9), 'ja', pg_temp.voor_elk() || pg_temp.voor_groepen() || array['groep_leden(%L)']), 'meld jezelf',
  'in een gewone groep kan de beheerder alles nog, behalve zijn eigen groep melden');
select is(public.verlaat_groep(pg_temp.gr(9)), true, 'ines gaat uit haar groep');
select pg_temp.als(1);
select is(pg_temp.wie(pg_temp.gr(9), true), 'Anna beheerder jezelf, Bob lid', 'dan krijgt een gewone groep een nieuwe beheerder');
select is(public.verlaat_groep(pg_temp.gr(9)), true, 'anna gaat ook');
select pg_temp.als(2);
select is(array[public.verlaat_groep(pg_temp.gr(9))::text, pg_temp.leden(pg_temp.gr(9))], array['true', 'weg'], 'gaat de laatste, dan is een gewone groep weg');

-- ---------- een account weg ----------
select pg_temp.later('1 minute');
select pg_temp.als(4);
select is(pg_temp.stuurt(7, pg_temp.gr(1), 'Tot volgende week!'), 'ja', 'dirk schrijft nog iets in de quizgroep');
select is(pg_temp.nieuwe_mails(), 0, 'over een bericht in de quizgroep krijgt de beheerder geen mail');
insert into bewaar values ('anna en Fillem', pg_temp.fil(1));
reset role;
delete from auth.users where id in (pg_temp.nr(1), pg_temp.nr(4));   -- anna, de winnaar, en dirk
select is(pg_temp.leden((select id from bewaar)), 'weg', 'gaat het account van de winnaar weg, dan is haar gesprek met Fillem weg');
select is((select count(*)::int from intern.berichten where gesprek_id = (select id from bewaar)), 0, 'met alle berichten die erin stonden');
set local role authenticated;
select pg_temp.als(3);
select is(array[pg_temp.wie(pg_temp.gr(1))] || pg_temp.chat(pg_temp.gr(1)), array['Bob Carla Els Finn', 'Carla (ik): film 603', '? (uitslag)', 'Gijs: Gefeliciteerd!',
  'Els: Hallo allemaal', 'Bob: Dag!', 'Finn: Ik ben er ook'], 'in de quizgroep zijn hun berichten weg; niets lijkt opeens van Fillem te komen');
select pg_temp.als(2);
select is(pg_temp.lijst(pg_temp.fil(2), 'kan_sturen', 'laatste_kaart'), '{"kan_sturen": true, "laatste_kaart": "kaartjes"}', 'het gesprek van bob met Fillem staat er nog');

-- ---------- een volle groep: 250 mensen ----------
reset role;
insert into auth.users (id, email) select pg_temp.nr(n), 'quizchat' || n || '@test.invalid' from generate_series(101, 350) n;
insert into public.profielen (user_id, gebruikersnaam, weergavenaam, openbaar, code)
select pg_temp.nr(n), 'vol' || n || '_quizchat', 'Vol ' || n, true, 'quzch' || translate(n::text, '01', 'ab') from generate_series(101, 350) n;
insert into intern.gesprek_leden (gesprek_id, user_id) select pg_temp.gr(4), pg_temp.nr(n) from generate_series(101, 350) n;
select pg_temp.klok(4, '1 hour');
set local role authenticated;
select pg_temp.als(101);
select is(pg_temp.stuurt(51, pg_temp.gr(4), 'Hallo allemaal!'), 'ja', 'iemand schrijft in een volle groep');
select pg_temp.vol_is('bericht', 250, 'een bericht in een volle groep is 250 seintjes, voor elk lid één');
select pg_temp.als(350);
select is(array[(pg_temp.lijst(pg_temp.gr(4)) ->> 'leden')::int, cardinality(string_to_array(pg_temp.wie(pg_temp.gr(4), true), ', ')),
  jsonb_array_length(pg_temp.lijst(pg_temp.gr(4)) -> 'gezichten')], array[250, 250, 7], 'iedereen telt mee en staat in de ledenlijst; bij de gezichten staan er zeven');
select is(public.gelezen(pg_temp.gr(4), pg_temp.volgnr(pg_temp.br(51))), true, 'iemand anders leest het');
select pg_temp.vol_is('gelezen', 1, 'lezen in een volle groep is maar één seintje, geen 250');

select * from finish();
rollback;
