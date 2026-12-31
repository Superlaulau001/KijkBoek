-- pgTAP-tests voor de filmquiz, meedoen (migratie 38 en 41): de instellingen, de tijden rond de zomertijd, de weken klaarzetten, quiz_stand in elke fase,
-- quiz_meedoen met elke foutsleutel, het vinkje, precies vol, uitgesloten, de winnaar slaat een week over, afmelden, te weinig aanmeldingen, de vragen
-- niet af, de quiz uit, en wat de tabellen zelf weigeren. De regels staan in docs/plan-quiz.md, de vormen in docs/ontwerp/quiz/techniek.md.
-- Accounts: 1 noor, 2 otis, 3 pien, 4 quin, 5 ruud en 6 sara (elk 50 geziene films, otis 60; pien blokkeert otis), 7 umar (bij hem klopt er eerst
-- niets), 8 vera (beheerder), en 1000 tot en met 1248 om een groep vol te krijgen.
-- now() staat stil binnen een transactie. Daarom verschuift pg_temp.week de tijden van een week, in plaats van dat we wachten.
-- Wat hier niet te testen is (één verbinding): twee mensen die precies tegelijk de laatste plek willen.
-- Draaien: node tools/db-lokaal.mjs <map> quiz_meedoen; na akkoord npm run db:test. Eén transactie met rollback.
begin;
create extension if not exists pgtap with schema extensions;
select plan(174);

-- schone start binnen deze transactie: geen weken (met wat eraan hangt) en geen instellingen
delete from intern.quizzen where true;
delete from intern.instellingen where true;

create function pg_temp.nr(n int) returns uuid language sql immutable as $$ select ('3ee00000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;   -- een account
create function pg_temp.w(k int) returns uuid language sql immutable as $$ select ('3ee00000-0000-4000-9000-' || lpad(k::text, 12, '0'))::uuid $$;    -- de quiz van week k, en zijn groep
create function pg_temp.ma(k int) returns date language sql stable as $$ select date_trunc('week', now() at time zone 'Europe/Amsterdam')::date + 7 * k $$;   -- 0 = de maandag van deze week
create function pg_temp.als(n int) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', pg_temp.nr(n), 'role', 'authenticated')::text, true) $$;
-- Zet de klok van week k: 'dicht' = hij gaat precies nu dicht, 'dicht', '-1 hour' = over een uur. Maakt de week als die er nog niet is. De afstanden zijn
-- die van een gewone week (zondag 13:00 tot donderdag 23:59), in uren, zodat de zomertijd er niets aan verandert.
create function pg_temp.week(k int, moment text, erna interval default '0') returns void language plpgsql security definer as $$
declare
  o timestamptz := now() - erna - case moment when 'open' then interval '0' when 'dicht' then '10:59' when 'films' then '23:00' when 'uur ervoor' then '78:00'
    when 'start' then '79:00' when 'uitslag' then '95:00' when 'sluit' then '106:59' end;
begin
  insert into intern.gesprekken (id, soort) values (pg_temp.w(k), 'quiz') on conflict do nothing;
  insert into intern.quizzen (id, maandag, genre, gesprek_id, open_op, dicht_op, films_op, start_op, uitslag_op, sluit_op)
  values (pg_temp.w(k), pg_temp.ma(k), 'horror', pg_temp.w(k), o, o + interval '10:59', o + interval '23:00', o + interval '79:00', o + interval '95:00', o + interval '106:59')
  on conflict (id) do update set open_op = excluded.open_op, dicht_op = excluded.dicht_op, films_op = excluded.films_op, start_op = excluded.start_op,
    uitslag_op = excluded.uitslag_op, sluit_op = excluded.sluit_op;
end $$;
-- Opnieuw beginnen met één week.
create function pg_temp.nieuw(moment text, erna interval default '0') returns void language sql security definer as $$
  delete from intern.quizzen where true;
  delete from intern.gesprekken where id = pg_temp.w(1);
  select pg_temp.week(1, moment, erna) $$;
create function pg_temp.vul(k int, van int, tot int) returns void language sql security definer as $$   -- deelnemers, zonder langs quiz_meedoen
  insert into intern.quiz_deelnemers (quiz_id, user_id) select pg_temp.w(k), pg_temp.nr(n) from generate_series(van, tot) n;
  insert into intern.gesprek_leden (gesprek_id, user_id) select pg_temp.w(k), pg_temp.nr(n) from generate_series(van, tot) n $$;
create function pg_temp.vragen(k int, aantal int) returns void language sql security definer as $$
  delete from intern.quiz_vragen where quiz_id = pg_temp.w(k);
  insert into intern.quiz_vragen (quiz_id, nr, vraag, antwoorden, goed) select pg_temp.w(k), n, 'Vraag ' || n, array['a', 'b', 'c', 'd'], 1 from generate_series(1, aantal) n $$;
create function pg_temp.films(n int, van int, tot int) returns void language sql security definer as $$
  insert into public.films (id, user_id, key, film_id) select gen_random_uuid(), pg_temp.nr(n), 'm' || f, f from generate_series(van, tot) f;
  insert into public.kijkbeurten (id, user_id, film_key, d, at) select gen_random_uuid(), pg_temp.nr(n), 'm' || f, '2026-12-01', 1 from generate_series(van, tot) f $$;
-- Een paar velden uit een antwoord. Gaat er iets mis, dan zie je wat er wél stond.
create function pg_temp.kies(j jsonb, variadic velden text[]) returns jsonb language sql as $$ select jsonb_object_agg(v, j -> v) from unnest(velden) v $$;
create function pg_temp.vorm(k int) returns jsonb language sql security definer as $$   -- wat er van elke week altijd in staat
  select jsonb_build_object('id', q.id, 'maandag', q.maandag, 'genre', q.genre, 'open_op', q.open_op, 'dicht_op', q.dicht_op, 'films_op', q.films_op,
    'start_op', q.start_op, 'uitslag_op', q.uitslag_op, 'sluit_op', q.sluit_op, 'kaartjes', q.kaartjes) from intern.quizzen q where q.id = pg_temp.w(k) $$;
create function pg_temp.mails(k int) returns text language sql security definer as $$   -- zonder nummer = aan de beheerder
  select coalesce(string_agg(m.soort || coalesce(':' || right(m.user_id::text, 1), ''), ',' order by m.soort collate "C", m.user_id), '')
  from intern.quiz_mails m where m.quiz_id = pg_temp.w(k) and m.gemaild_at is null $$;

insert into auth.users (id, email) select pg_temp.nr(n), 'quizmee' || n || '@test.invalid' from generate_series(1, 8) n;
insert into public.profielen (user_id, gebruikersnaam, weergavenaam, code)
select pg_temp.nr(n::int), naam || '_quizmee', initcap(naam), 'meeqquz' || substr('abcdefgh', n::int, 1)
from unnest(array['noor', 'otis', 'pien', 'quin', 'ruud', 'sara', 'umar', 'vera']) with ordinality x(naam, n) where naam <> 'umar';
select pg_temp.films(n, 1, 50) from generate_series(1, 6) n;
select pg_temp.films(2, 51, 60);
insert into public.blokkades (blokker, geblokkeerd) values (pg_temp.nr(3), pg_temp.nr(2));
insert into intern.beheerders (user_id) values (pg_temp.nr(8));
-- Seintjes: zie chat.test.sql. Heeft realtime.messages geen partitie van vandaag, dan geeft pg_temp.seintjes terug wat je verwacht.
create temp table rt (kan boolean) on commit drop;
do $$ begin
  begin
    insert into realtime.messages (id, topic, extension, payload, event, private) values (gen_random_uuid(), 'kb:proef', 'broadcast', '{}', 'proef', true);
    delete from realtime.messages where topic = 'kb:proef';
    insert into rt values (true);
  exception when others then insert into rt values (false);
  end;
end $$;
create function pg_temp.seintjes(k int, verwacht text) returns text language sql security definer as $$   -- wie kreeg {g: groep, v: 0}?
  select case when (select kan from rt) then (select coalesce(string_agg(right(topic, 1), '' order by topic), '') from realtime.messages
    where event = 'quiz' and payload ->> 'g' = pg_temp.w(k)::text and payload ->> 'v' = '0') else verwacht end $$;
create function pg_temp.veeg() returns void language sql security definer as $$ delete from realtime.messages where topic like 'gebruiker:3ee00000%' $$;

-- ---------- niet ingelogd ----------
set local role anon;
select throws_ok($$ select public.quiz_stand() $$, '42501', null, 'zonder account: geen stand');
select throws_ok($$ select public.quiz_meedoen(pg_temp.w(1), true) $$, '42501', null, 'niet meedoen');
select throws_ok($$ select public.quiz_afmelden(pg_temp.w(1)) $$, '42501', null, 'en niet afmelden');

-- ---------- de instellingen ----------
set local role authenticated;
select pg_temp.als(1);
select is(pg_temp.kies(public.quiz_stand(), 'aan', 'minimum', 'films_nodig', 'max'), '{"aan": false, "minimum": 5, "films_nodig": 50, "max": 250}',
  'niets ingesteld: de quiz staat uit, vraagt 5 aanmeldingen en 50 films, en heeft 250 plekken');
select throws_ok($$ select public.quiz_zet_aan(true) $$, 'P0001', 'geen-toegang', 'een speler zet de quiz niet aan');
reset role;
select throws_ok($$ insert into intern.instellingen (sleutel, waarde) values ('quiz', 'ja') $$, '23514', null, 'de quiz is aan of uit');
select throws_ok($$ insert into intern.instellingen (sleutel, waarde) values ('quiz_minimum', '0') $$, '23514', null, 'het minimum is minstens 1');
select throws_ok($$ insert into intern.instellingen (sleutel, waarde) values ('quiz_films', '-1') $$, '23514', null, 'het aantal films is geen negatief getal');

-- ---------- de tijden van een week, ook rond de zomertijd ----------
create function pg_temp.tijden(maandag date) returns timestamptz[] language sql as $$
  select array[t.open_op, t.dicht_op, t.films_op, t.start_op, t.uitslag_op, t.sluit_op] from intern.quiz_tijden(maandag) t $$;
select is(pg_temp.tijden('2027-01-11'), '{2027-01-10 12:00Z,2027-01-10 22:59Z,2027-01-11 11:00Z,2027-01-13 19:00Z,2027-01-14 11:00Z,2027-01-14 22:59Z}'::timestamptz[],
  'winter: open op zondag 13:00, dicht 23:59, films maandag 12:00, start woensdag 20:00, uitslag donderdag 12:00, sluit 23:59');
select is(pg_temp.tijden('2027-03-22'), '{2027-03-21 12:00Z,2027-03-21 22:59Z,2027-03-22 11:00Z,2027-03-24 19:00Z,2027-03-25 11:00Z,2027-03-25 22:59Z}'::timestamptz[],
  'de week vóór de zomertijd is nog helemaal wintertijd');
select is(pg_temp.tijden('2027-03-29'), '{2027-03-28 11:00Z,2027-03-28 21:59Z,2027-03-29 10:00Z,2027-03-31 18:00Z,2027-04-01 10:00Z,2027-04-01 21:59Z}'::timestamptz[],
  'ging de klok die nacht vooruit, dan is het toch zondag 13:00 op de klok');
select is(pg_temp.tijden('2027-10-25'), '{2027-10-24 11:00Z,2027-10-24 21:59Z,2027-10-25 10:00Z,2027-10-27 18:00Z,2027-10-28 10:00Z,2027-10-28 21:59Z}'::timestamptz[],
  'de laatste week van de zomertijd');
select is(pg_temp.tijden('2027-11-01'), '{2027-10-31 12:00Z,2027-10-31 22:59Z,2027-11-01 11:00Z,2027-11-03 19:00Z,2027-11-04 11:00Z,2027-11-04 22:59Z}'::timestamptz[],
  'ging de klok die nacht terug, dan ook');
select is((select array_agg(distinct array(select to_char(x at time zone 'Europe/Amsterdam', 'ID HH24:MI:SS') from unnest(pg_temp.tijden(m::date)) x)::text)
  from generate_series(date '2027-01-04', date '2036-12-29', interval '7 days') m), array['{"7 13:00:00","7 23:59:00","1 12:00:00","3 20:00:00","4 12:00:00","4 23:59:00"}'],
  'tien jaar lang elke week op dezelfde Nederlandse tijden');

-- ---------- de weken klaarzetten ----------
-- Op zondag vanaf 13:00 had de groep van morgen al open moeten zijn. Die week komt er dan niet meer bij, en zijn het er vier.
create temp table verwacht on commit drop as select pg_temp.ma(k) as maandag from generate_series(1, 5) k
  where ((pg_temp.ma(k) - 1) + time '13:00') at time zone 'Europe/Amsterdam' > now();
create function pg_temp.erbij() returns int language sql as $$ select count(*)::int from verwacht $$;
select intern.quiz_werk();
select is((select count(*)::int from intern.quizzen), 0, 'de quiz staat uit: de taak van elke 5 minuten zet niets klaar');
insert into intern.instellingen (sleutel, waarde) values ('quiz', 'aan');
select is(intern.quiz_zet_klaar(), pg_temp.erbij(), 'aan: de komende vijf weken komen erbij');
select is((select array_agg(maandag order by maandag) from intern.quizzen), (select array_agg(maandag order by maandag) from verwacht), 'de eerstvolgende vijf maandagen, zonder gat');
select is((select count(*)::int from intern.quizzen q where array[q.open_op, q.dicht_op, q.films_op, q.start_op, q.uitslag_op, q.sluit_op] = pg_temp.tijden(q.maandag)),
  pg_temp.erbij(), 'elk op de gewone tijden');
select is((select count(distinct g.id)::int from intern.quizzen q join intern.gesprekken g on g.id = q.gesprek_id
  where g.soort = 'quiz' and not exists (select 1 from intern.gesprek_leden l where l.gesprek_id = g.id)), pg_temp.erbij(), 'elk met een eigen, lege groep');
select is((select count(distinct genre)::int from intern.quizzen), pg_temp.erbij(), 'elk met een ander genre');
select is((select count(distinct zout)::int from intern.quizzen), pg_temp.erbij(), 'en elk met een eigen geheim voor de volgorde van de antwoorden');
create temp table groepen_voor on commit drop as select count(*) as n from intern.gesprekken where soort = 'quiz';
select is(intern.quiz_zet_klaar(), 0, 'een tweede keer komt er niets bij');
select is((select count(*) from intern.gesprekken where soort = 'quiz'), (select n from groepen_voor), 'ook geen losse groepen');
update intern.quizzen set genre = 'western', start_op = start_op + interval '1 hour' where maandag = (select max(maandag) from verwacht);
update intern.quizzen set afgezegd_op = now(), afgezegd_om = 'overslaan' where maandag = (select min(maandag) from verwacht);
create temp table weken_voor on commit drop as select * from intern.quizzen;
select intern.quiz_werk();
select is((select count(*)::int from (select * from weken_voor except select * from intern.quizzen) x) || ':' || (select count(*)::int from intern.quizzen),
  '0:' || pg_temp.erbij(), 'een week die is aangepast of overgeslagen, blijft zoals hij is');

-- het genre: elk genre was een keer aan de beurt, in een willekeurige volgorde (beurt 1 is het langst geleden, beurt 18 was vorige week)
delete from intern.quizzen where true;
create temp table beurt on commit drop as select genre, (row_number() over (order by md5(genre)))::int as nr from unnest(intern.quiz_genres()) genre;
insert into intern.quizzen (maandag, genre, open_op, dicht_op, films_op, start_op, uitslag_op, sluit_op)
select pg_temp.ma(b.nr - 19), b.genre, t.* from beurt b cross join lateral intern.quiz_tijden(pg_temp.ma(b.nr - 19)) t;
select intern.quiz_zet_klaar();
select is((select array_agg(genre order by maandag) from intern.quizzen where maandag > pg_temp.ma(0)),
  (select array_agg(genre order by nr) from beurt where nr <= pg_temp.erbij()), 'steeds het genre dat het langst niet aan de beurt was');
delete from intern.quizzen where maandag > pg_temp.ma(0);
update intern.quizzen set afgezegd_op = now(), afgezegd_om = 'overslaan' where maandag = pg_temp.ma(-1);
select intern.quiz_zet_klaar();
select is((select array_agg(genre order by maandag) from intern.quizzen where maandag > pg_temp.ma(0)),
  (select array_agg(genre order by nr % 18) from beurt where nr % 18 < pg_temp.erbij()), 'een overgeslagen week telt niet als beurt, en een genre dat nog nooit was gaat voor');

-- De beheerder verzet de laatste week tot over de zondag erna, als de week daarna nog niet klaarstaat. Er mag dan geen week overheen vallen: de quizpagina
-- laat er maar één tegelijk zien. Of quiz_verzet dat weigert of quiz_zet_klaar er rekening mee houdt, maakt hier niet uit.
delete from intern.quizzen where true;
select intern.quiz_zet_klaar();
delete from intern.quizzen where maandag = (select max(maandag) from verwacht);
create temp table laatste on commit drop as select id, start_op + interval '5 days' as start_op, uitslag_op + interval '5 days' as uitslag_op, sluit_op + interval '5 days' as sluit_op
  from intern.quizzen order by maandag desc limit 1;
grant select on laatste to authenticated;
set local role authenticated;
select pg_temp.als(8);
do $$ begin
  perform public.quiz_verzet(l.id, to_jsonb(l) - 'id') from laatste l;
exception when raise_exception then null;
end $$;
reset role;
select intern.quiz_zet_klaar();
select is((select count(*)::int from intern.quizzen a join intern.quizzen b on a.maandag < b.maandag and a.open_op < b.sluit_op and b.open_op < a.sluit_op),
  0, 'een nieuwe week valt nooit over een verzette week heen');

-- ---------- quiz_stand: er is nog geen quiz ----------
delete from intern.quizzen where true;
select pg_temp.week(k, 'open', k * interval '-7 days') from generate_series(1, 6) k;
set local role authenticated;
select pg_temp.als(1);
select is((select array_agg(k order by k collate "C") from jsonb_object_keys(public.quiz_stand()) k),
  array['aan', 'films_nodig', 'max', 'mij', 'minimum', 'nu', 'prijs', 'quiz', 'volgende'], 'de stand heeft precies de afgesproken velden');
select ok((select (s ->> 'nu')::timestamptz = now() and s ->> 'nu' ~ '^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d' from public.quiz_stand() s),
  'nu is de tijd op de server waarop de inhoud is bepaald, niet die van het einde van het verzoek');
select is(pg_temp.kies(public.quiz_stand(), 'aan', 'quiz', 'prijs'), '{"aan": true, "quiz": null, "prijs": null}', 'nog geen groep open: geen quiz');
select is(public.quiz_stand() -> 'mij', '{"profiel": true, "geschorst": false, "beheerder": false, "gezien": 50, "akkoord": false, "weer_vanaf": null}',
  'hoe jij ervoor staat, zie je dan al wel');
select is(public.quiz_stand() -> 'volgende', jsonb_build_array(pg_temp.vorm(1), pg_temp.vorm(2), pg_temp.vorm(3), pg_temp.vorm(4)), 'de volgende vier weken, ook al staan er zes klaar');
reset role;
update intern.quizzen set afgezegd_op = now(), afgezegd_om = 'overslaan' where id = pg_temp.w(2);
set local role authenticated;
select is((select jsonb_agg(v -> 'id') from jsonb_array_elements(public.quiz_stand() -> 'volgende') v), jsonb_build_array(pg_temp.w(1), pg_temp.w(3), pg_temp.w(4), pg_temp.w(5)),
  'een overgeslagen week staat er niet bij');

-- ---------- de groep gaat open ----------
select pg_temp.week(1, 'open', '-1 microsecond');
select is(public.quiz_stand() -> 'quiz', 'null', 'net voor 13:00: nog geen quiz');
select throws_ok($$ select public.quiz_meedoen(pg_temp.w(1), true) $$, 'P0001', 'dicht', 'en opgeven kan nog niet');
select pg_temp.week(1, 'open');
select is(public.quiz_stand() -> 'quiz', pg_temp.vorm(1) || '{"bezet": 0, "spelers": null, "afgezegd": null, "meedoen": false, "uitgesloten": null, "gesprek": null, "films": null,
  "punten": null, "uitslag": null}', 'precies om 13:00 staat hij er, met alleen de afgesproken velden');
select is(public.quiz_stand() -> 'volgende' -> 0 -> 'id', to_jsonb(pg_temp.w(3)), 'en niet meer bij de volgende');

-- ---------- het vinkje, en meedoen ----------
select throws_ok($$ select public.quiz_meedoen(pg_temp.w(1)) $$, 'P0001', 'geen-akkoord', 'zonder vinkje doe je niet mee');
select throws_ok($$ select public.quiz_meedoen(pg_temp.w(1), null) $$, 'P0001', 'geen-akkoord', 'een leeg vinkje is geen vinkje');
select is(pg_temp.kies(public.quiz_stand() -> 'quiz', 'bezet', 'meedoen'), '{"bezet": 0, "meedoen": false}', 'je staat er dan ook niet half in');
select is(pg_temp.kies(public.quiz_meedoen(pg_temp.w(1), true) -> 'quiz', 'meedoen', 'bezet', 'gesprek'),
  jsonb_build_object('meedoen', true, 'bezet', 1, 'gesprek', pg_temp.w(1)), 'met het vinkje doe je mee, en zit je in de groep');
select is(pg_temp.kies(public.quiz_stand() -> 'mij', 'akkoord', 'gezien'), '{"akkoord": true, "gezien": null}', 'het vinkje staat; je films hoeven niet meer geteld te worden');
select is(pg_temp.kies(public.quiz_meedoen(pg_temp.w(1)) -> 'quiz', 'meedoen', 'bezet'), '{"meedoen": true, "bezet": 1}', 'nog een keer tikken verandert niets');
select is((select string_agg(gebruikersnaam || ':' || rol, ',') from public.groep_leden(pg_temp.w(1))), 'noor_quizmee:lid', 'in de groep is ze gewoon lid');
select is(pg_temp.kies(public.quiz_afmelden(pg_temp.w(1)) -> 'quiz', 'meedoen', 'bezet', 'gesprek'), '{"meedoen": false, "bezet": 0, "gesprek": null}', 'de enige meldt zich weer af');
select is(pg_temp.kies(public.quiz_meedoen(pg_temp.w(1)) -> 'quiz', 'meedoen', 'gesprek'), jsonb_build_object('meedoen', true, 'gesprek', pg_temp.w(1)),
  'de groep is er dan nog, en één keer het vinkje is genoeg');
select pg_temp.als(2);
select is(pg_temp.kies(public.quiz_stand() -> 'quiz', 'bezet', 'meedoen', 'gesprek'), '{"bezet": 1, "meedoen": false, "gesprek": null}', 'een ander ziet hoeveel er meedoen, niet de groep');
select is(public.quiz_stand() -> 'mij' -> 'gezien', '50', 'otis zag er 60; meer dan nodig telt niet');
select lives_ok($$ select public.quiz_meedoen(pg_temp.w(1), true) $$, 'otis doet mee');
select pg_temp.als(3);
select is(pg_temp.kies(public.quiz_meedoen(pg_temp.w(1), true) -> 'quiz', 'meedoen', 'bezet'), '{"meedoen": true, "bezet": 3}', 'pien blokkeert otis: toch doen ze allebei mee');
select throws_ok($$ select public.quiz_meedoen(pg_temp.w(99), true) $$, 'P0001', 'niet-gevonden', 'een quiz die niet bestaat');
select throws_ok($$ select public.quiz_meedoen(pg_temp.w(2), true) $$, 'P0001', 'niet-gevonden', 'een overgeslagen week bestaat ook niet');

-- ---------- het aanmelden sluit, met precies 5 ----------
select pg_temp.vul(1, 4, 5);
select pg_temp.week(1, 'dicht', '-1 microsecond');
select pg_temp.als(6);
select is(pg_temp.kies(public.quiz_meedoen(pg_temp.w(1), true) -> 'quiz', 'meedoen', 'bezet'), '{"meedoen": true, "bezet": 6}', 'tot het laatste moment kun je je opgeven');
select is(pg_temp.kies(public.quiz_afmelden(pg_temp.w(1)) -> 'quiz', 'meedoen', 'bezet'), '{"meedoen": false, "bezet": 5}', 'en weer afmelden: je plek komt vrij');
select pg_temp.week(1, 'dicht');
select throws_ok($$ select public.quiz_meedoen(pg_temp.w(1), true) $$, 'P0001', 'dicht', 'precies om 23:59 is het dicht');
select is(pg_temp.kies(public.quiz_stand() -> 'quiz', 'bezet', 'afgezegd'), '{"bezet": 5, "afgezegd": null}', 'precies 5 aanmeldingen: hij gaat door');
select is(pg_temp.mails(1) || pg_temp.seintjes(1, ''), '', 'dan gaan er geen mails en geen seintjes uit');
select pg_temp.als(5);
select is(pg_temp.kies(public.quiz_afmelden(pg_temp.w(1)) -> 'quiz', 'meedoen', 'bezet', 'afgezegd'), '{"meedoen": false, "bezet": 4, "afgezegd": null}', 'meldt iemand zich daarna af, dan gaat hij toch door');
select throws_ok($$ select public.quiz_meedoen(pg_temp.w(1), true) $$, 'P0001', 'dicht', 'terugkomen kan dan niet meer');
select is(pg_temp.kies(public.quiz_afmelden(pg_temp.w(1)) -> 'quiz', 'meedoen', 'bezet', 'afgezegd'), '{"meedoen": false, "bezet": 4, "afgezegd": null}', 'nog een keer afmelden is geen fout: misschien viel het antwoord weg, of deed je het al op een ander toestel');
select throws_ok($$ select public.quiz_afmelden(pg_temp.w(99)) $$, 'P0001', 'niet-gevonden', 'afmelden voor een quiz die niet bestaat');
select pg_temp.als(1);
select is(public.quiz_stand() -> 'quiz' -> 'afgezegd', 'null', 'er wordt maar één keer geteld');

-- ---------- de films ----------
select pg_temp.week(1, 'films');
select is(public.quiz_stand() -> 'quiz' -> 'films', '[]', 'maandag 12:00, nog niets gekozen: een lege lijst');
reset role;
update intern.quizzen set films = '{603, 157336}' where id = pg_temp.w(1);
set local role authenticated;
select is(public.quiz_stand() -> 'quiz' -> 'films', '[603, 157336]', 'zodra ze gekozen zijn, staan ze er');
select pg_temp.week(1, 'films', '-1 microsecond');
select is(public.quiz_stand() -> 'quiz' -> 'films', 'null', 'zijn ze eerder gekozen, dan zie je ze toch pas om 12:00');

-- ---------- afmelden rond de start, en daarna ----------
select pg_temp.vragen(1, 15);
select pg_temp.week(1, 'start', '-1 microsecond');
select pg_temp.als(4);
select is(pg_temp.kies(public.quiz_afmelden(pg_temp.w(1)) -> 'quiz', 'meedoen', 'bezet', 'gesprek'), '{"meedoen": false, "bezet": 3, "gesprek": null}', 'tot de start doe je na afmelden niet meer mee');
select pg_temp.week(1, 'start');
select pg_temp.als(3);
select is(pg_temp.kies(public.quiz_afmelden(pg_temp.w(1)) -> 'quiz', 'meedoen', 'bezet', 'gesprek'), '{"meedoen": true, "bezet": 3, "gesprek": null}', 'vanaf de start ga je alleen uit de groep');
select lives_ok($$ select public.quiz_vraag(pg_temp.w(1), 1) $$, 'en speel je gewoon mee');
select pg_temp.als(1);
select is((select string_agg(gebruikersnaam, ',' order by gebruikersnaam) from public.groep_leden(pg_temp.w(1))), 'noor_quizmee,otis_quizmee', 'de anderen zitten er nog in');
select pg_temp.week(1, 'sluit', '-1 microsecond');
select is(public.quiz_stand() -> 'quiz' -> 'gesprek', to_jsonb(pg_temp.w(1)), 'de groep is er tot donderdag 23:59');
select pg_temp.week(1, 'sluit');
select is(pg_temp.kies(public.quiz_stand() -> 'quiz', 'id', 'meedoen', 'gesprek'), jsonb_build_object('id', pg_temp.w(1), 'meedoen', true, 'gesprek', null), 'dan is de groep weg, de quiz staat er nog');

-- ---------- hoe lang een quiz blijft staan ----------
select pg_temp.week(2, 'open');
select is(public.quiz_stand() -> 'quiz' -> 'id', to_jsonb(pg_temp.w(1)), 'een overgeslagen week komt er nooit voor in de plaats');
select pg_temp.week(3, 'open', '-1 microsecond');
select is(public.quiz_stand() -> 'quiz' -> 'id', to_jsonb(pg_temp.w(1)), 'hij staat er tot de volgende groep opengaat');
select pg_temp.week(3, 'open');
select is(public.quiz_stand() -> 'quiz' -> 'id', to_jsonb(pg_temp.w(3)), 'daarna staat de nieuwe er');
select pg_temp.week(3, 'open', '-7 days');
select pg_temp.week(1, 'sluit', '20 days');
select is(public.quiz_stand() -> 'quiz' -> 'id', to_jsonb(pg_temp.w(1)), 'komt er geen nieuwe, dan staat hij er na 20 dagen nog');
select pg_temp.week(1, 'sluit', '30 days 1 second');
select is(public.quiz_stand() -> 'quiz', 'null', 'na 30 dagen niet meer');

-- ---------- vol, en welke fout je het eerst hoort ----------
reset role;
insert into auth.users (id, email) select pg_temp.nr(n), 'quizmee' || n || '@test.invalid' from generate_series(1000, 1248) n;
insert into intern.geschorst (user_id) values (pg_temp.nr(7));
insert into intern.beheerders (user_id) values (pg_temp.nr(7));
select pg_temp.films(7, 1, 49);
-- wat niet meetelt: nog een keer dezelfde film, een eigen film, een film op de kijklijst en een kijkbeurt die weg is
insert into public.films (id, user_id, key, film_id, custom, t, watch) values (gen_random_uuid(), pg_temp.nr(7), 'm1760000000000', 1760000000000, true, 'Zelf verzonnen', false),
  (gen_random_uuid(), pg_temp.nr(7), 'm101', 101, false, null, true), (gen_random_uuid(), pg_temp.nr(7), 'm102', 102, false, null, false);
insert into public.kijkbeurten (id, user_id, film_key, deleted_at) values (gen_random_uuid(), pg_temp.nr(7), 'm1', null), (gen_random_uuid(), pg_temp.nr(7), 'm1760000000000', null),
  (gen_random_uuid(), pg_temp.nr(7), 'm102', now());
select pg_temp.nieuw('open', '-1 hour');
select pg_temp.vul(1, 1000, 1248);
set local role authenticated;
select pg_temp.als(7);
select is(public.quiz_stand() -> 'mij', '{"profiel": false, "geschorst": true, "beheerder": true, "gezien": 49, "akkoord": false, "weer_vanaf": null}', 'umar: bij hem klopt er niets');
select throws_ok($$ select public.quiz_meedoen(pg_temp.w(1), true) $$, 'P0001', 'geschorst', 'eerst hoort hij dat hij geschorst is');
reset role; delete from intern.geschorst where user_id = pg_temp.nr(7); set local role authenticated;
select throws_ok($$ select public.quiz_meedoen(pg_temp.w(1), true) $$, 'P0001', 'beheerder', 'dan dat een beheerder niet meespeelt');
reset role; delete from intern.beheerders where user_id = pg_temp.nr(7); set local role authenticated;
select throws_ok($$ select public.quiz_meedoen(pg_temp.w(1), true) $$, 'P0001', 'geen-profiel', 'dan dat hij nog geen gebruikersnaam heeft');
reset role; insert into public.profielen (user_id, gebruikersnaam, weergavenaam, code) values (pg_temp.nr(7), 'umar_quizmee', 'Umar', 'meeqquzg'); set local role authenticated;
select throws_ok($$ select public.quiz_meedoen(pg_temp.w(1), true) $$, 'P0001', 'dicht', 'dan dat de groep nog dicht is');
select pg_temp.week(1, 'open');
select throws_ok($$ select public.quiz_meedoen(pg_temp.w(1), true) $$, 'P0001', 'te-weinig-films', 'dan dat 49 films er te weinig zijn');
select pg_temp.films(7, 50, 50);
select throws_ok($$ select public.quiz_meedoen(pg_temp.w(1)) $$, 'P0001', 'geen-akkoord', 'met 50 films mist alleen het vinkje nog');
select is(pg_temp.kies(public.quiz_meedoen(pg_temp.w(1), true) -> 'quiz', 'meedoen', 'bezet'), '{"meedoen": true, "bezet": 250}', 'en dan heeft hij plek nummer 250');
select is(pg_temp.kies(public.quiz_meedoen(pg_temp.w(1)) -> 'quiz', 'meedoen', 'bezet'), '{"meedoen": true, "bezet": 250}', 'wie erin zit, hoort nooit dat het vol is');
select pg_temp.als(4);
select throws_ok($$ select public.quiz_meedoen(pg_temp.w(1)) $$, 'P0001', 'geen-akkoord', 'ook als het vol is, hoor je eerst wat je zelf mist');
select throws_ok($$ select public.quiz_meedoen(pg_temp.w(1), true) $$, 'P0001', 'vol', 'nummer 251 past er niet bij');
select is(pg_temp.kies(public.quiz_stand() -> 'quiz', 'meedoen', 'bezet', 'gesprek'), '{"meedoen": false, "bezet": 250, "gesprek": null}', 'die staat er ook niet half in');

-- ---------- een plek komt vrij ----------
select pg_temp.als(7);
select is(public.quiz_afmelden(pg_temp.w(1)) -> 'quiz' -> 'bezet', '249', 'umar meldt zich af');
select pg_temp.als(1);
select is(public.quiz_meedoen(pg_temp.w(1), true) -> 'quiz' -> 'bezet', '250', 'noor heeft zijn plek');
reset role; delete from auth.users where id = pg_temp.nr(1000); set local role authenticated;
select pg_temp.als(2);
select is(public.quiz_meedoen(pg_temp.w(1), true) -> 'quiz' -> 'bezet', '250', 'verwijdert iemand zijn account, dan komt die plek ook vrij');
select pg_temp.als(8);
select is(public.quiz_sluit_uit(pg_temp.w(1), 'otis_quizmee', 'Je speelde met twee accounts.') -> 'week' -> 'bezet', '249', 'de beheerder sluit otis uit');
select pg_temp.als(3);
select is(public.quiz_meedoen(pg_temp.w(1), true) -> 'quiz' -> 'bezet', '250', 'pien neemt de plek van otis');
select pg_temp.als(4);
select throws_ok($$ select public.quiz_meedoen(pg_temp.w(1), true) $$, 'P0001', 'vol', 'en dan is het weer vol');
select pg_temp.als(2);
select is(pg_temp.kies(public.quiz_stand() -> 'quiz', 'meedoen', 'uitgesloten', 'gesprek'), '{"meedoen": false, "uitgesloten": "Je speelde met twee accounts.", "gesprek": null}', 'otis leest waarom hij eruit is');
select throws_ok($$ select public.quiz_meedoen(pg_temp.w(1), true) $$, 'P0001', 'uitgesloten', 'terugkomen kan niet');
select throws_ok($$ select public.quiz_afmelden(pg_temp.w(1)) $$, 'P0001', 'uitgesloten', 'ook niet via afmelden');

-- ---------- te veel op één dag, en een quiz die is afgezegd ----------
reset role;
select pg_temp.nieuw('open');
insert into intern.groep_teller (user_id, dag, aantal) values (pg_temp.nr(4), (now() at time zone 'UTC')::date, 100000) on conflict (user_id) do update set dag = excluded.dag, aantal = excluded.aantal;
set local role authenticated;
select pg_temp.als(4);
select throws_ok($$ select public.quiz_meedoen(pg_temp.w(1), true) $$, 'P0001', 'te-veel-vandaag', 'steeds opnieuw opgeven houdt een keer op');
reset role; update intern.groep_teller set dag = dag - 1 where user_id = pg_temp.nr(4); set local role authenticated;
select lives_ok($$ select public.quiz_meedoen(pg_temp.w(1), true) $$, 'de volgende dag mag het weer');
reset role; update intern.quizzen set afgezegd_op = now(), afgezegd_om = 'zelf' where id = pg_temp.w(1); set local role authenticated;
select pg_temp.als(5);
select throws_ok($$ select public.quiz_meedoen(pg_temp.w(1)) $$, 'P0001', 'dicht', 'afgezegd: niemand kan zich nog opgeven, met of zonder vinkje');
select is(public.quiz_stand() -> 'quiz' -> 'afgezegd', '"zelf"', 'en iedereen ziet dat hij is afgezegd');

-- ---------- nieuwe spelregels: iedereen vinkt opnieuw aan ----------
reset role;
select pg_temp.nieuw('open');
update intern.quiz_akkoord set regels = regels - 1 where user_id = pg_temp.nr(3);   -- pien vinkte de vorige versie aan
set local role authenticated;
select pg_temp.als(3);
select is(public.quiz_stand() -> 'mij' -> 'akkoord', 'false', 'het vinkje van vorige spelregels telt niet meer');
select throws_ok($$ select public.quiz_meedoen(pg_temp.w(1)) $$, 'P0001', 'geen-akkoord', 'dus zonder nieuw vinkje niet meedoen');
select is(public.quiz_meedoen(pg_temp.w(1), true) -> 'mij' -> 'akkoord', 'true', 'met een nieuw vinkje wel');
select is(public.quiz_afmelden(pg_temp.w(1)) -> 'quiz' -> 'meedoen', 'false', 'pien meldt zich weer af');
reset role;
create or replace function intern.quiz_regels() returns int language sql immutable set search_path = '' as $$ select 2 $$;   -- er komen echt nieuwe spelregels
set local role authenticated;
select throws_ok($$ select public.quiz_meedoen(pg_temp.w(1), true) $$, 'P0001', 'oude-app', 'een app met de vorige spelregels: daarmee kan niemand akkoord gaan');
select throws_ok($$ select public.quiz_meedoen(pg_temp.w(1), false, 1) $$, 'P0001', 'oude-app', 'ook zonder vinkje hoor je dat eerst');
select is(public.quiz_meedoen(pg_temp.w(1), true, 2) -> 'mij' -> 'akkoord', 'true', 'met de nieuwe app en een nieuw vinkje wel');
reset role;
select is((select regels from intern.quiz_akkoord where user_id = pg_temp.nr(3)), 2, 'en dan staat er dat ze de nieuwe regels kent');
create or replace function intern.quiz_regels() returns int language sql immutable set search_path = '' as $$ select 1 $$;
set local role authenticated;

-- ---------- wie won, slaat alleen de week erna over ----------
reset role;
select pg_temp.nieuw('open');
select pg_temp.week(0, 'sluit', '60 hours');
update intern.quizzen set winnaar = pg_temp.nr(1), uitslag_gemaakt_op = uitslag_op where id = pg_temp.w(0);   -- noor won vorige week
set local role authenticated;
select pg_temp.als(1);
select throws_ok($$ select public.quiz_meedoen(pg_temp.w(1), true) $$, 'P0001', 'gewonnen', 'wie vorige week won, slaat deze week over');
select pg_temp.vul(1, 1001, 1248);
select pg_temp.vul(1, 3, 4);
select throws_ok($$ select public.quiz_meedoen(pg_temp.w(1), true) $$, 'P0001', 'gewonnen', 'is het intussen vol, dan hoort ze nog steeds dat ze overslaat');
select is((public.quiz_stand() -> 'mij' ->> 'weer_vanaf')::timestamptz, ((pg_temp.ma(2) - 1) + time '13:00') at time zone 'Europe/Amsterdam', 'en ziet vanaf welke zondag het weer mag');
select pg_temp.als(2);
select throws_ok($$ select public.quiz_meedoen(pg_temp.w(1), true) $$, 'P0001', 'vol', 'een ander hoort dat het vol is');
select is(public.quiz_stand() -> 'mij' -> 'weer_vanaf', 'null', 'en heeft niets om over te slaan');
select pg_temp.week(1, 'sluit');
select is(public.quiz_stand() -> 'quiz' -> 'afgezegd', '"geen-vragen"', 'de week die ze overslaat, gaat zelf niet door');
select pg_temp.week(2, 'open', '-3 days');   -- deze week gaat op een andere dag open
select pg_temp.als(1);
select is((public.quiz_stand() -> 'mij' ->> 'weer_vanaf')::timestamptz, now() + interval '3 days', 'is die week verzet, dan staat er het echte moment');
select pg_temp.week(2, 'open', '-1 microsecond');
select isnt(public.quiz_stand() -> 'mij' -> 'weer_vanaf', 'null', 'dat staat er tot de groep opengaat');
select pg_temp.week(2, 'open');
select is(pg_temp.kies(public.quiz_stand() -> 'mij', 'weer_vanaf', 'gezien'), '{"weer_vanaf": null, "gezien": 50}', 'daarna niet meer');
select is(public.quiz_meedoen(pg_temp.w(2)) -> 'quiz' -> 'meedoen', 'true', 'en doet ze gewoon weer mee');
select pg_temp.week(2, 'open', '-3 days');
select pg_temp.week(3, 'open', '-10 days');
reset role; update intern.quizzen set afgezegd_op = now(), afgezegd_om = 'overslaan' where id = pg_temp.w(2); set local role authenticated;
select is((public.quiz_stand() -> 'mij' ->> 'weer_vanaf')::timestamptz, now() + interval '10 days', 'wordt die week overgeslagen, dan kan het pas de week erna');

-- ---------- te weinig aanmeldingen ----------
select pg_temp.nieuw('dicht', '-1 microsecond');
select pg_temp.vul(1, 1, 6);
select pg_temp.als(8);
select lives_ok($$ select public.quiz_sluit_uit(pg_temp.w(1), 'sara_quizmee', 'Proef') $$, 'zes aanmeldingen, en sara wordt uitgesloten');
select pg_temp.als(5);
select is(pg_temp.kies(public.quiz_afmelden(pg_temp.w(1)) -> 'quiz', 'bezet', 'afgezegd'), '{"bezet": 4, "afgezegd": null}', 'ruud meldt zich net voor het sluiten af: vier over, maar er kan nog iemand bij');
select pg_temp.veeg();
select pg_temp.week(1, 'dicht');
select is(pg_temp.kies(public.quiz_stand() -> 'quiz', 'bezet', 'afgezegd'), '{"bezet": 4, "afgezegd": "te-weinig"}', 'dicht met vier: hij gaat niet door, zodra er iemand kijkt');
select is(pg_temp.mails(1), 'gaat-niet-door:1,gaat-niet-door:2,gaat-niet-door:3,gaat-niet-door:4,te-weinig', 'een mail voor wie meedeed en voor de beheerder, niet voor wie eruit is');
select is(pg_temp.seintjes(1, '1234'), '1234', 'en wie in de groep zit krijgt een seintje');
select pg_temp.als(1);
select is(pg_temp.kies(public.quiz_stand() -> 'quiz', 'meedoen', 'afgezegd', 'gesprek'), jsonb_build_object('meedoen', true, 'afgezegd', 'te-weinig', 'gesprek', pg_temp.w(1)), 'wie zich opgaf leest het in de groep');
reset role;
select intern.quiz_werk();
select is(pg_temp.mails(1) || ' ' || pg_temp.seintjes(1, '1234'), 'gaat-niet-door:1,gaat-niet-door:2,gaat-niet-door:3,gaat-niet-door:4,te-weinig 1234', 'de taak van 5 minuten later doet het niet nog eens');
insert into intern.instellingen (sleutel, waarde) values ('quiz_minimum', '3');
set local role authenticated;
select is(pg_temp.kies(public.quiz_stand(), 'minimum') || pg_temp.kies(public.quiz_stand() -> 'quiz', 'afgezegd'), '{"minimum": 3, "afgezegd": "te-weinig"}', 'gaat het minimum daarna omlaag, dan blijft hij afgezegd');
select pg_temp.nieuw('dicht');
select pg_temp.vul(1, 1, 3);
select is(public.quiz_stand() -> 'quiz' -> 'afgezegd', 'null', 'met een minimum van 3 gaat hij met 3 door');
select pg_temp.nieuw('dicht');
select pg_temp.vul(1, 1, 2);
select is(public.quiz_stand() -> 'quiz' -> 'afgezegd', '"te-weinig"', 'en met 2 niet');
reset role; delete from intern.instellingen where sleutel = 'quiz_minimum'; set local role authenticated;
select pg_temp.nieuw('dicht');
select is(public.quiz_stand() -> 'quiz' -> 'afgezegd', '"te-weinig"', 'niemand gaf zich op: ook dat is te weinig');
select is(pg_temp.mails(1), 'te-weinig', 'dan gaat er alleen een mail naar de beheerder');

-- Het minimum telt om 23:59. Ook als er daarna nog niemand keek, en de eerste die langskomt zich juist afmeldt.
select pg_temp.nieuw('dicht', '30 seconds');
select pg_temp.vul(1, 1, 5);
select pg_temp.als(5);
select is(pg_temp.kies(public.quiz_afmelden(pg_temp.w(1)) -> 'quiz', 'bezet', 'afgezegd'), '{"bezet": 4, "afgezegd": null}', 'vijf bij het sluiten, en meteen daarna meldt er een zich af: hij gaat door');

-- ---------- de vragen zijn niet af ----------
select pg_temp.nieuw('uur ervoor', '-1 microsecond');
select pg_temp.vul(1, 1, 5);
select pg_temp.vragen(1, 14);
select pg_temp.veeg();
select pg_temp.als(1);
select is(public.quiz_stand() -> 'quiz' -> 'afgezegd', 'null', '14 vragen, net voor 19:00: er is nog tijd');
select pg_temp.week(1, 'uur ervoor');
select is(public.quiz_stand() -> 'quiz' -> 'afgezegd', '"geen-vragen"', 'precies een uur voor de start gaat hij niet door');
select is(pg_temp.seintjes(1, '12345') || pg_temp.mails(1), '12345', 'iedereen in de groep krijgt een seintje, en niemand een mail');
select pg_temp.nieuw('uur ervoor');
select pg_temp.vul(1, 1, 5);
select pg_temp.vragen(1, 15);
select is(public.quiz_stand() -> 'quiz' -> 'afgezegd', 'null', 'met alle 15 vragen gaat hij door');

-- ---------- de quiz staat uit ----------
reset role;
update intern.instellingen set waarde = 'uit' where sleutel = 'quiz';
select pg_temp.nieuw('open');
select pg_temp.week(2, 'open', '-7 days');
select pg_temp.veeg();
set local role authenticated;
select is(pg_temp.kies(public.quiz_stand(), 'aan', 'quiz', 'volgende'), '{"aan": false, "quiz": null, "volgende": []}', 'uit, en niemand doet mee: er is geen quiz');
select throws_ok($$ select public.quiz_meedoen(pg_temp.w(1), true) $$, 'P0001', 'dicht', 'en niemand kan zich opgeven');
select pg_temp.week(1, 'dicht');
reset role;
select intern.quiz_werk();
select is((select string_agg(coalesce(afgezegd_om, 'niets'), ',' order by maandag) from intern.quizzen), 'overslaan,niets', 'na het sluiten telt die week als overgeslagen, en er komen geen weken bij');
select is(pg_temp.mails(1) || pg_temp.seintjes(1, ''), '', 'zonder mail of seintje');
select pg_temp.nieuw('open');
select pg_temp.vul(1, 1, 5);
set local role authenticated;
select is(pg_temp.kies(public.quiz_stand() -> 'quiz', 'id', 'meedoen', 'bezet'), jsonb_build_object('id', pg_temp.w(1), 'meedoen', true, 'bezet', 5), 'deden er al mensen mee, dan loopt die week gewoon door');
select pg_temp.als(6);
select throws_ok($$ select public.quiz_meedoen(pg_temp.w(1), true) $$, 'P0001', 'dicht', 'al kan er niemand meer bij');
select pg_temp.week(1, 'dicht');
select is(public.quiz_stand() -> 'quiz' -> 'afgezegd', 'null', 'met 5 aanmeldingen gaat hij door');
select pg_temp.nieuw('dicht', '-1 microsecond');
select pg_temp.vul(1, 1, 1);
select pg_temp.week(1, 'dicht');
select is(public.quiz_stand() -> 'quiz' -> 'afgezegd', '"te-weinig"', 'met te weinig niet');
select is(pg_temp.mails(1), 'gaat-niet-door:1,te-weinig', 'en dan krijgt die ene daar gewoon bericht van');
select pg_temp.nieuw('open');
select pg_temp.vul(1, 1, 1);
select pg_temp.als(1);
select is(public.quiz_afmelden(pg_temp.w(1)) -> 'quiz', 'null', 'afmelden kan ook als de quiz uit staat; doet er niemand meer mee, dan is er geen quiz');
select pg_temp.nieuw('sluit', '60 hours');
select pg_temp.vul(1, 1, 5);
select pg_temp.week(2, 'open');
select is(public.quiz_stand() -> 'quiz' -> 'id', to_jsonb(pg_temp.w(1)), 'de vorige quiz blijft staan zolang er in de nieuwe week niemand meedoet');
reset role; update intern.instellingen set waarde = 'aan' where sleutel = 'quiz'; set local role authenticated;
select is(public.quiz_stand() -> 'quiz' -> 'id', to_jsonb(pg_temp.w(2)), 'weer aan terwijl het aanmelden nog open is: dan is die week er weer');

-- ---------- het aantal films ----------
select pg_temp.nieuw('open');
reset role;
insert into intern.instellingen (sleutel, waarde) values ('quiz_films', '51');
set local role authenticated;
select is(pg_temp.kies(public.quiz_stand(), 'films_nodig') || pg_temp.kies(public.quiz_stand() -> 'mij', 'gezien'), '{"films_nodig": 51, "gezien": 50}', 'het aantal films is in te stellen');
select throws_ok($$ select public.quiz_meedoen(pg_temp.w(1), true) $$, 'P0001', 'te-weinig-films', 'bij 51 is 50 te weinig');
reset role; update intern.instellingen set waarde = '0' where sleutel = 'quiz_films'; set local role authenticated;
select is(public.quiz_meedoen(pg_temp.w(1), true) -> 'quiz' -> 'meedoen', 'true', 'bij 0 mag iedereen');
reset role;

-- ---------- wat de tabellen zelf weigeren ----------
select throws_ok($$ update intern.quizzen set maandag = maandag + 1 where id = pg_temp.w(1) $$, '23514', null, 'een week heet naar een maandag, niet naar een dinsdag');
select throws_ok($$ insert into intern.quizzen (maandag, genre, open_op, dicht_op, films_op, start_op, uitslag_op, sluit_op)
  select q.maandag, 'drama', t.* from intern.quizzen q cross join lateral intern.quiz_tijden(q.maandag) t where q.id = pg_temp.w(1) $$, '23505', null, 'per week is er één quiz');
select throws_ok($$ update intern.quizzen set genre = 'musical' where id = pg_temp.w(1) $$, '23514', null, 'een genre dat niet in de lijst staat');
select lives_ok($$ update intern.quizzen set films = array(select generate_series(1, 8)) where id = pg_temp.w(1) $$, 'acht films passen');
select throws_ok($$ update intern.quizzen set films = array(select generate_series(1, 9)) where id = pg_temp.w(1) $$, '23514', null, 'negen niet');
select throws_ok($$ update intern.quizzen set dicht_op = start_op where id = pg_temp.w(1) $$, '23514', null, 'het aanmelden sluit vóór de start');
select throws_ok($$ update intern.quizzen set uitslag_op = start_op + interval '225 seconds' where id = pg_temp.w(1) $$, '23514', null, 'de uitslag komt niet op het moment dat de quiz net klaar is');
select throws_ok($$ update intern.quizzen set sluit_op = uitslag_op where id = pg_temp.w(1) $$, '23514', null, 'en de groep sluit pas na de uitslag');
select throws_ok($$ update intern.quizzen set afgezegd_op = now() where id = pg_temp.w(1) $$, '23514', null, 'afgezegd zonder reden kan niet');
create function pg_temp.vraag(nr int, vraag text default 'Wie?', antwoord text default 'a', aantal int default 4, goed int default 1) returns void language sql as $$
  insert into intern.quiz_vragen (quiz_id, nr, vraag, antwoorden, goed) select pg_temp.w(1), nr, vraag, array_agg(antwoord), goed from generate_series(1, aantal) $$;
select lives_ok($$ select pg_temp.vraag(15, repeat('é', 120), repeat('é', 40)) $$, 'een vraag van 120 tekens en antwoorden van 40, ook met accenten');
select throws_ok($$ select pg_temp.vraag(1, repeat('x', 121)) $$, '23514', null, 'een vraag van 121 tekens niet');
select throws_ok($$ select pg_temp.vraag(1, 'Wie?', repeat('x', 41)) $$, '23514', null, 'een antwoord van 41 ook niet');
select throws_ok($$ select pg_temp.vraag(1, 'Wie?', 'a', 3) $$, '23514', null, 'drie antwoorden is te weinig');
select throws_ok($$ select pg_temp.vraag(1, 'Wie?', 'a', 5) $$, '23514', null, 'vijf te veel');
select throws_ok($$ select pg_temp.vraag(1, 'Wie?', 'a', 4, 5) $$, '23514', null, 'het goede antwoord is er een van de vier');
select throws_ok($$ select pg_temp.vraag(16) $$, '23514', null, 'een zestiende vraag is er niet');
select throws_ok($$ update intern.quiz_deelnemers set uitgesloten_op = now() where quiz_id = pg_temp.w(1) $$, '23514', null, 'uitsluiten zonder reden kan niet');
select throws_ok($$ insert into intern.quiz_antwoorden (quiz_id, user_id, nr, keuze, ms) values (pg_temp.w(1), pg_temp.nr(2), 15, 1, 100) $$, '23503', null, 'een antwoord van iemand die niet meedoet');
select throws_ok($$ insert into intern.quiz_antwoorden (quiz_id, user_id, nr, keuze, ms, weg) values (pg_temp.w(1), pg_temp.nr(1), 15, 1, 100, true) $$, '23514', null, 'weggaan én antwoorden kan niet');
select throws_ok($$ insert into intern.quiz_antwoorden (quiz_id, user_id, nr, keuze, ms) values (pg_temp.w(1), pg_temp.nr(1), 15, 1, 10001) $$, '23514', null, 'na 10 seconden telt niets meer');
insert into intern.quiz_prijzen (quiz_id, winnaar, plek, tot) values (pg_temp.w(1), pg_temp.nr(1), 1, now());
select throws_ok($$ insert into intern.quiz_prijzen (quiz_id, winnaar, plek, tot) values (pg_temp.w(1), pg_temp.nr(2), 2, now()) $$, '23505', null, 'er krijgt er maar één tegelijk de kaartjes');

-- ---------- account weg ----------
delete from auth.users where id = pg_temp.nr(1);
select is((select count(*)::int from intern.quiz_deelnemers where user_id = pg_temp.nr(1)) + (select count(*)::int from intern.quiz_akkoord where user_id = pg_temp.nr(1))
  + (select count(*)::int from intern.quiz_prijzen where winnaar = pg_temp.nr(1)), 0, 'account weg: aanmelding, vinkje en prijs weg');
select * from finish();
rollback;
