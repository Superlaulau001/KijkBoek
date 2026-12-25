-- pgTAP-tests voor migratie 41 (de filmquiz, deel 4): spelen en de uitslag. De regels staan in docs/plan-quiz.md, de tijden en vormen in
-- docs/ontwerp/quiz/techniek.md. Vraag, antwoord en uitkomst precies op hun grenzen; niets over het goede antwoord voordat de tijd om is; een eigen
-- volgorde per speler; het eerste antwoord telt; uit de app; de punten; te laat binnen; wie niet mag; je eigen punten na de quiz; een geschrapte vraag;
-- de uitslag om 12:00 (wie hem maakt, de volgorde, wie er niet in staat, wie wat ziet); minder dan vijf spelers; niemand met punten; je eigen gegevens.
-- Accounts: 1 ada (antwoordt op vaste momenten), 2 bas (tikt twee keer en gaat uit de app), 3 cor (komt te laat binnen; blokkeerde ada), 4 dia, 5 eef,
-- 6 fay en 7 gus (tikken elk altijd op dezelfde plek van hun scherm), 8 hes (de grenzen, en vooruitkijken), 9 ivo (stuurt niets in), 10 jip
-- (uitgesloten), 11 kim (geschorst), 12 lot (doet niet mee).
-- Quizzen: 1 om te spelen, 2 met klaargezette antwoorden voor de uitslag, 3 met drie spelers, 4 zonder punten, 5 afgezegd. Ze heten naar weken in 2099:
-- zo zit een echte week nooit in de weg.
-- now() staat stil in een transactie. Daarom verschuift pg_temp.klok de tijden van de week, in plaats van te wachten.
-- Draaien: node tools/db-lokaal.mjs <map> quiz_spelen; na akkoord npm run db:test. Eén transactie met rollback.
begin;
create extension if not exists pgtap with schema extensions;
select plan(97);

create function pg_temp.nr(n int) returns uuid language sql immutable as $$ select ('5be1e000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.qz(q int) returns uuid language sql immutable as $$ select ('5be1e000-0000-4000-9000-' || lpad(q::text, 12, '0'))::uuid $$;
create function pg_temp.chat(q int) returns uuid language sql immutable as $$ select ('5be1e000-0000-4000-a000-' || lpad(q::text, 12, '0'))::uuid $$;
create function pg_temp.zout() returns uuid language sql immutable as $$ select '5be1e000-0000-4000-b000-000000000001'::uuid $$;
create function pg_temp.als(n int) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', pg_temp.nr(n), 'role', 'authenticated')::text, true) $$;

-- ---------- de klok ----------
create function pg_temp.tijden(s timestamptz)
returns table (open_op timestamptz, dicht_op timestamptz, films_op timestamptz, start_op timestamptz, uitslag_op timestamptz, sluit_op timestamptz) language sql stable as $$
  select s - interval '79 hours', s - interval '68 hours', s - interval '56 hours', s, s + interval '16 hours', s + interval '28 hours' $$;
-- Het is nu zoveel tijd na het begin van deze vraag. 'Vraag 16' is het einde van de quiz.
create function pg_temp.klok(q int, vraag int, na interval) returns void language sql security definer as $$
  update intern.quizzen z set open_op = t.open_op, dicht_op = t.dicht_op, films_op = t.films_op, start_op = t.start_op, uitslag_op = t.uitslag_op, sluit_op = t.sluit_op
  from pg_temp.tijden(now() - na - (vraag - 1) * interval '15 seconds') t where z.id = pg_temp.qz(q) $$;

-- ---------- klaarzetten ----------
insert into auth.users (id, email) select pg_temp.nr(n), 'quizavond' || n || '@test.invalid' from generate_series(1, 12) n;
insert into public.profielen (user_id, gebruikersnaam, weergavenaam, openbaar, code)
select pg_temp.nr(n::int), naam || '_quizavond', initcap(naam), true, 'quzavnd' || substr('abcdefghjkmn', n::int, 1)
from unnest(array['ada', 'bas', 'cor', 'dia', 'eef', 'fay', 'gus', 'hes', 'ivo', 'jip', 'kim', 'lot']) with ordinality x(naam, n);
insert into intern.instellingen (sleutel, waarde) values ('quiz', 'aan'), ('quiz_minimum', '5') on conflict (sleutel) do update set waarde = excluded.waarde;
insert into intern.gesprekken (id, soort) select pg_temp.chat(q), 'quiz' from generate_series(1, 5) q;
insert into intern.quizzen (id, maandag, genre, open_op, dicht_op, films_op, start_op, uitslag_op, sluit_op, gesprek_id, zout, besloten_op)
select pg_temp.qz(q), date '2099-01-05' + 7 * (q - 1), 'horror', t.*, pg_temp.chat(q), pg_temp.zout(), now()
from generate_series(1, 5) q, pg_temp.tijden(now() + interval '100 days') t;
-- In quiz 1 staat het goede antwoord altijd vooraan, zoals iemand die vragen maakt dat vaak doet. In de andere quizzen wisselt het.
insert into intern.quiz_vragen (quiz_id, nr, vraag, antwoorden, goed, film_id)
select pg_temp.qz(q), v, 'Vraag ' || v || ' van quiz ' || q || '?',
  (select array_agg(case when i = g then 'Juist ' || v else 'Fout ' || chr(96 + i) || v end order by i) from generate_series(1, 4) i), g, 1000 + v
from generate_series(1, 5) q, generate_series(1, 15) v, lateral (select case when q = 1 then 1 else 1 + v % 4 end as g) x;
-- De volgorde van aanmelden: ada, eef, cor, dia, bas, gus, hes, fay, ivo, jip, kim. Aan quiz 1 en 2 doet iedereen mee, behalve lot.
insert into intern.quiz_deelnemers (quiz_id, user_id, created_at)
select pg_temp.qz(q), pg_temp.nr(n), now() - interval '4 days' + beurt * interval '1 minute'
from unnest(array[1, 5, 3, 4, 2, 7, 8, 6, 9, 10, 11]) with ordinality x(n, beurt), generate_series(1, 5) q
where q in (1, 2) or (q in (3, 5) and n between 3 and 7) or (q = 4 and n in (6, 7, 10));
update intern.quiz_deelnemers set uitgesloten_op = now(), reden = 'Speelde met twee accounts' where user_id = pg_temp.nr(10);
insert into intern.gesprek_leden (gesprek_id, user_id) select z.gesprek_id, d.user_id from intern.quiz_deelnemers d join intern.quizzen z on z.id = d.quiz_id
where z.id in (select pg_temp.qz(q) from generate_series(1, 5) q) and d.uitgesloten_op is null;
insert into intern.geschorst (user_id) values (pg_temp.nr(11));
insert into public.blokkades (blokker, geblokkeerd) values (pg_temp.nr(3), pg_temp.nr(1));

-- ---------- hulp bij het spelen ----------
-- Wat een aanroep geeft, als tekst. Bij een fout alles wat de app ervan te zien krijgt: code, melding, detail en hint.
create function pg_temp.zie(aanroep text) returns text language plpgsql as $$
declare
  uit text;
  m text;
  d text;
  h text;
begin
  execute 'select (' || aanroep || ')::text' into uit;
  return coalesce(uit, 'null');
exception when others then
  get stacked diagnostics m = message_text, d = pg_exception_detail, h = pg_exception_hint;
  return concat_ws(' ', 'fout', sqlstate, m, nullif(d, ''), nullif(h, ''));
end $$;
-- Alleen: lukte het ('ja'), of welke fout was het?
create function pg_temp.lukt(aanroep text) returns text language sql as $$
  select case when s like 'fout P0001 %' then substr(s, 12) when s like 'fout %' then s else 'ja' end from pg_temp.zie(aanroep) s $$;
-- Speler n vraagt iets op, zoveel tijd na het begin van deze vraag van quiz 1. In de aanroep is %s het nummer van de vraag.
create function pg_temp.vraagt(n int, vraag int, na interval, aanroep text) returns jsonb language plpgsql as $$
declare
  uit jsonb;
begin
  perform pg_temp.als(n);
  perform pg_temp.klok(1, vraag, na);
  execute 'select ' || format(aanroep, vraag) into uit;
  return uit;
end $$;
-- Op welke plek van mijn scherm staat het goede antwoord, of anders het eerste foute?
create function pg_temp.plek(q int, vraag int, goed boolean) returns int language sql as $$
  select min(x.nr)::int from jsonb_array_elements_text(public.quiz_vraag(pg_temp.qz(q), vraag) -> 'antwoorden') with ordinality x(tekst, nr)
  where (x.tekst = 'Juist ' || vraag) = goed $$;
-- Speler n ziet de vraag, en tikt na zoveel tijd het goede of een fout antwoord aan. → wat de server dan zegt
create function pg_temp.speel(n int, q int, vraag int, na interval, goed boolean) returns jsonb language plpgsql as $$
declare
  plek int;
begin
  perform pg_temp.als(n);
  perform pg_temp.klok(q, vraag, '0');
  plek := pg_temp.plek(q, vraag, goed);
  perform pg_temp.klok(q, vraag, na);
  return public.quiz_antwoord(pg_temp.qz(q), vraag, plek);
end $$;
-- Hes begint opnieuw met deze vraag van quiz 1: haar antwoord is weg.
create function pg_temp.vergeet(vraag int) returns void language sql security definer as $$
  delete from intern.quiz_antwoorden a where a.quiz_id = pg_temp.qz(1) and a.user_id = pg_temp.nr(8) and a.nr = vraag $$;
-- Acht momenten rond een vraag: een dag ervoor, net ervoor, het begin, net voor 10 seconden, 10 seconden, net voor 11, 11, en een dag later.
create function pg_temp.grens(functie text, vraag int) returns text language plpgsql as $$
declare
  na interval;
  uit text[] := '{}';
begin
  foreach na in array array['-1 day', '-1 microsecond', '0', '9.999999 seconds', '10 seconds', '10.999999 seconds', '11 seconds', '1 day']::interval[] loop
    perform pg_temp.vergeet(vraag);
    perform pg_temp.klok(1, vraag, na);
    uit := uit || pg_temp.lukt(format('public.%I(pg_temp.qz(1), %s%s)', functie, vraag, case when functie = 'quiz_antwoord' then ', 1' end));
  end loop;
  return array_to_string(uit, ' ');
end $$;
-- Alles wat een speler kan opvragen rond deze vraag van quiz 1, als één tekst. Zonder 'nu', want die klok loopt door.
create function pg_temp.alles(vraag int) returns text language sql as $$
  select string_agg(pg_temp.zie(format(f, v)), E'\n' order by f, v)
  from unnest(array['public.quiz_vraag(pg_temp.qz(1), %s)', 'public.quiz_antwoord(pg_temp.qz(1), %s, 1)', 'public.quiz_uitkomst(pg_temp.qz(1), %s)',
    'public.quiz_stand() - ''nu''', 'public.mijn_quiz()', '(select jsonb_agg(to_jsonb(g)) from public.gesprekken() g)', 'public.quiz_beheer()',
    'public.quiz_beheer_week(pg_temp.qz(1))', 'public.quiz_schrap(pg_temp.qz(1), %s)']) f, generate_series(vraag - 1, vraag + 1) v $$;
-- Van deze vraag van quiz 1 is een ander antwoord het goede. Hes tikt bij vraag 3 na een seconde altijd op plek 2. → alles wat zij daarna te zien krijgt
create function pg_temp.zet_goed(vraag int, welk int) returns void language sql security definer as $$
  update intern.quiz_vragen v set goed = welk where v.quiz_id = pg_temp.qz(1) and v.nr = zet_goed.vraag $$;
create function pg_temp.lek(welk int, na interval) returns text language plpgsql as $$
declare
  eerst text;
begin
  perform pg_temp.vergeet(3);
  perform pg_temp.zet_goed(3, welk);
  perform pg_temp.klok(1, 3, '1 second');
  eerst := pg_temp.zie('public.quiz_antwoord(pg_temp.qz(1), 3, 2)');
  perform pg_temp.klok(1, 3, na);
  return eerst || E'\n' || pg_temp.alles(3);
end $$;
-- De drie functies van het spelen, op een moment dat een speler ze alle drie mag: vraag 2 loopt, en van vraag 1 is de tijd om.
create function pg_temp.drie(quiz uuid) returns text language sql as $$
  select concat_ws(' ', pg_temp.lukt(format('public.quiz_vraag(%L, 2)', quiz)), pg_temp.lukt(format('public.quiz_antwoord(%L, 2, 1)', quiz)),
    pg_temp.lukt(format('public.quiz_uitkomst(%L, 1)', quiz))) $$;
-- Wat iemand bij elke vraag op zijn scherm zag: na 1 seconde, na 9 seconden en bij de uitkomst. tik = wat de server bij het antwoorden zei.
create temp table scherm (n int, vraag int, tik jsonb, gezien jsonb, later jsonb, uitkomst jsonb) on commit drop;
grant all on scherm to authenticated;

-- ---------- hulp bij de uitslag ----------
-- De week op de quizpagina, zonder de naam en de tijden.
create function pg_temp.week() returns jsonb language sql as $$
  select case jsonb_typeof(q) when 'object' then q - array['id', 'maandag', 'genre', 'films', 'open_op', 'dicht_op', 'films_op', 'start_op', 'uitslag_op', 'sluit_op', 'kaartjes'] else q end
  from (select public.quiz_stand() -> 'quiz' as q) x $$;
-- De top van de uitslag op één regel: plek, naam (- is zonder naam), punten en aantal goed.
create function pg_temp.top() returns text language sql as $$
  select coalesce(string_agg(concat_ws(' ', x ->> 'plek', coalesce(x ->> 'weergavenaam', '-'), x ->> 'punten', x ->> 'goed'), ', ' order by i), 'leeg')
  from jsonb_array_elements(public.quiz_stand() #> '{quiz,uitslag,top}') with ordinality t(x, i) $$;
-- De eigen plek van speler n (- is geen plek), en van hoeveel.
create function pg_temp.plek_van(n int) returns text language plpgsql as $$
begin
  perform pg_temp.als(n);
  return (select coalesce(s #>> '{quiz,uitslag,plek}', '-') || '/' || coalesce(s #>> '{quiz,uitslag,van}', '-') from public.quiz_stand() s);
end $$;
-- Wat er in 'Mijn gegevens downloaden' over deze quiz staat.
create function pg_temp.mijn(q int) returns jsonb language sql as $$
  select x from jsonb_array_elements(public.mijn_quiz() -> 'quizzen') x where x ->> 'week_van' = (date '2099-01-05' + 7 * (q - 1))::text $$;
-- Alles wat de uitslag vastlegt, in één tekst.
create function pg_temp.vast(q int) returns text language sql security definer as $$
  select concat_ws(' | ', (select concat_ws(' ', x.uitslag_gemaakt_op, x.spelers, x.winnaar) from intern.quizzen x where x.id = pg_temp.qz(q)),
    (select string_agg(concat_ws(' ', d.user_id, d.punten, d.goed, d.ms, d.plek), ', ' order by d.user_id) from intern.quiz_deelnemers d where d.quiz_id = pg_temp.qz(q)),
    (select string_agg(concat_ws(' ', p.winnaar, p.plek), ', ') from intern.quiz_prijzen p where p.quiz_id = pg_temp.qz(q)),
    (select count(*) from intern.berichten b where b.gesprek_id = pg_temp.chat(q)), (select count(*) from intern.quiz_mails m where m.quiz_id = pg_temp.qz(q))) $$;

-- ---------- niet ingelogd ----------
set local role anon;
select is((select string_agg(distinct left(pg_temp.zie(f), 10), ',') from unnest(array['public.quiz_stand()', 'public.quiz_vraag(pg_temp.qz(1), 1)',
  'public.quiz_antwoord(pg_temp.qz(1), 1, 1)', 'public.quiz_uitkomst(pg_temp.qz(1), 1)', 'public.mijn_quiz()']) f), 'fout 42501', 'niet ingelogd: niets');

-- ---------- de grenzen, bij alle vijftien vragen ----------
set local role authenticated;
select pg_temp.als(8);
select is((select string_agg(distinct pg_temp.grens('quiz_vraag', v), ' | ') from generate_series(1, 15) v),
  'te-vroeg te-vroeg ja ja te-laat te-laat te-laat te-laat', 'quiz_vraag: vanaf het begin tot 10 seconden');
select is((select string_agg(distinct pg_temp.grens('quiz_uitkomst', v), ' | ') from generate_series(1, 15) v),
  'te-vroeg te-vroeg te-vroeg te-vroeg te-vroeg te-vroeg ja ja', 'quiz_uitkomst: pas vanaf 11 seconden');
select is((select string_agg(distinct pg_temp.grens('quiz_antwoord', v), ' | ') from generate_series(1, 15) v),
  'te-vroeg te-vroeg ja ja ja ja te-laat te-laat', 'quiz_antwoord: tot 11 seconden, dus nooit meer als het goede antwoord er is');
select pg_temp.klok(1, 1, '1 second');
select is((select string_agg(distinct pg_temp.lukt(format('public.%I(pg_temp.qz(1), %s)', f, n)), ',')
  from unnest(array['quiz_vraag', 'quiz_antwoord', 'quiz_uitkomst']) f, unnest(array['0', '16', '-1', 'null']) n), 'ongeldig', 'vraag 0 en vraag 16 bestaan niet');

-- ---------- wat er in staat ----------
select pg_temp.als(1);
select pg_temp.klok(1, 1, '0');
select is(public.quiz_vraag(pg_temp.qz(1), 1) - 'antwoorden', '{"nr": 1, "vraag": "Vraag 1 van quiz 1?", "over_ms": 10000, "antwoord": null}', 'op het begin: de vraag, met tien seconden');
select is((select string_agg(a, ',' order by a) from jsonb_array_elements_text(public.quiz_vraag(pg_temp.qz(1), 1) -> 'antwoorden') a), 'Fout b1,Fout c1,Fout d1,Juist 1',
  'met de vier antwoorden, en nergens welk antwoord goed is');
select is(public.quiz_antwoord(pg_temp.qz(1), 1, pg_temp.plek(1, 1, true)), jsonb_build_object('keuze', pg_temp.plek(1, 1, true), 'weg', false),
  'quiz_antwoord zegt alleen wat er staat, niet of het goed is');
select pg_temp.klok(1, 1, '2.5 seconds');
select is(public.quiz_vraag(pg_temp.qz(1), 1) -> 'over_ms', '7500', 'na 2,5 seconde heb je er nog 7,5');
select is(public.quiz_vraag(pg_temp.qz(1), 1) -> 'antwoord', jsonb_build_object('keuze', pg_temp.plek(1, 1, true), 'weg', false), 'opnieuw geopend: je ziet wat je al koos');

-- ---------- niets over het goede antwoord, tot 11 seconden ----------
select pg_temp.als(8);
select pg_temp.klok(1, 1, '-1 microsecond');
select doesnt_match(pg_temp.alles(1), 'Vraag|Juist|Fout', 'net voor de start is nergens een vraag te zien');
select pg_temp.speel(8, 1, 1, '1 second', true);
select pg_temp.speel(8, 1, 2, '1 second', true);
select is((select count(distinct pg_temp.lek(g, '1 second'))::int from generate_series(1, 4) g), 1, 'wat je na je antwoord ook opvraagt: het hangt niet af van wat het goede antwoord is');
select is((select count(distinct pg_temp.lek(g, '10.999999 seconds'))::int from generate_series(1, 4) g), 1, 'ook niet net voor 11 seconden, en ook niet via een foutmelding');
select is((select count(distinct pg_temp.lek(g, '11 seconds'))::int from generate_series(1, 4) g), 4, 'vanaf 11 seconden wel');
select pg_temp.zet_goed(3, 1);
select pg_temp.klok(1, 4, '-1 microsecond');
select matches(pg_temp.alles(4), 'Vraag 3 van', 'net voor vraag 4 is vraag 3 na te lezen');
select doesnt_match(pg_temp.alles(4), '(Vraag |Juist |Fout [a-d])([4-9]|1[0-5])\M', 'maar van vraag 4 en verder is nergens iets te zien');
select is(strpos(pg_temp.alles(4), pg_temp.zout()::text), 0, 'en ook niet het geheim waar de volgorde uit komt');

-- ---------- een eigen volgorde per speler ----------
-- Dia tikt altijd op plek 1 van haar scherm, eef op 2, fay op 3 en gus op 4 (n - 3). De anderen kijken alleen naar de uitkomst.
insert into scherm (n, vraag, tik)
select n, v, pg_temp.vraagt(n, v, '1 second', 'public.quiz_antwoord(pg_temp.qz(1), %s, ' || (n - 3) || ')') from generate_series(4, 7) n, generate_series(1, 15) v;
update scherm set gezien = pg_temp.vraagt(n, vraag, '1 second', 'public.quiz_vraag(pg_temp.qz(1), %s) -> ''antwoorden'''),
  later = pg_temp.vraagt(n, vraag, '9 seconds', 'public.quiz_vraag(pg_temp.qz(1), %s) -> ''antwoorden''');
insert into scherm (n, vraag) select n, v from unnest(array[1, 2, 3, 8, 9]) n, generate_series(1, 15) v;
update scherm set uitkomst = pg_temp.vraagt(n, vraag, '11 seconds', 'public.quiz_uitkomst(pg_temp.qz(1), %s)');
select is((select count(*)::int from scherm where gezien = later and gezien = uitkomst -> 'antwoorden'), 60, 'dezelfde speler ziet een vraag altijd in dezelfde volgorde, ook bij de uitkomst');
select is((select count(distinct reeks)::int from (select string_agg(uitkomst ->> 'antwoorden', ' ' order by vraag) as reeks from scherm group by n) x), 9,
  'negen spelers zien de vijftien vragen op negen manieren');
select is((select count(*)::int from (select vraag from scherm group by vraag having count(distinct uitkomst -> 'goed') > 1) x), 15,
  'bij geen enkele vraag staat het goede antwoord bij iedereen op dezelfde plek');
select is((select count(*)::int from (select n from scherm group by n having count(distinct uitkomst -> 'goed') > 1) x), 9, 'en bij niemand staat het altijd op dezelfde plek');
select is((select count(*)::int from scherm where (tik ->> 'keuze')::int = n - 3 and (uitkomst ->> 'keuze')::int = n - 3), 60, 'keuze is de plek waar je tikte');
select is((select count(*)::int from scherm where uitkomst -> 'antwoorden' ->> ((uitkomst ->> 'goed')::int - 1) = 'Juist ' || vraag), 135, 'goed is de plek van het goede antwoord op jouw scherm');
select is((select string_agg(distinct uitkomst ->> 'punten', ',') from scherm where n between 4 and 7 and uitkomst -> 'keuze' = uitkomst -> 'goed'), '145', 'wie daar tikte, heeft punten');
select is((select string_agg(distinct uitkomst ->> 'punten', ',') from scherm where n between 4 and 7 and uitkomst -> 'keuze' <> uitkomst -> 'goed'), '0', 'wie ergens anders tikte niet');
select is((select count(*)::int from generate_series(4, 7) p cross join lateral jsonb_array_elements(pg_temp.vraagt(p, 16, '0', 'pg_temp.mijn(1) -> ''antwoorden''')) a
  join scherm s on s.n = p and s.vraag = (a ->> 'nr')::int where a ->> 'antwoord' = s.gezien ->> (p - 4)), 60, 'en bewaard is het antwoord dat op die plek stond');
reset role;
update intern.quizzen set zout = gen_random_uuid() where id = pg_temp.qz(1);
set local role authenticated;
select isnt((select string_agg(pg_temp.vraagt(1, v, '11 seconds', 'public.quiz_uitkomst(pg_temp.qz(1), %s)') ->> 'antwoorden', ' ' order by v) from generate_series(1, 15) v),
  (select string_agg(uitkomst ->> 'antwoorden', ' ' order by vraag) from scherm where n = 1), 'de volgorde hangt aan het geheim van de week: zelf uitrekenen kan niet');
reset role;
update intern.quizzen set zout = pg_temp.zout() where id = pg_temp.qz(1);
set local role authenticated;

-- ---------- het eerste antwoord telt ----------
select is(pg_temp.speel(2, 1, 1, '2 seconds', true), jsonb_build_object('keuze', pg_temp.plek(1, 1, true), 'weg', false), 'bas kiest na twee seconden');
select pg_temp.klok(1, 1, '3 seconds');
select is(public.quiz_antwoord(pg_temp.qz(1), 1, pg_temp.plek(1, 1, false)), jsonb_build_object('keuze', pg_temp.plek(1, 1, true), 'weg', false), 'iets anders kiezen verandert niets');
select is(public.quiz_antwoord(pg_temp.qz(1), 1, null, true), jsonb_build_object('keuze', pg_temp.plek(1, 1, true), 'weg', false), 'daarna uit de app gaan ook niet');
select pg_temp.klok(1, 1, '11 seconds');
select is((select concat_ws(' ', u -> 'keuze' = u -> 'goed', u ->> 'weg', u ->> 'punten') from public.quiz_uitkomst(pg_temp.qz(1), 1) u), 't false 140', 'de punten horen bij dat eerste antwoord');

-- ---------- uit de app ----------
select pg_temp.klok(1, 2, '1 second');
select is(public.quiz_antwoord(pg_temp.qz(1), 2, null, true), '{"keuze": null, "weg": true}', 'uit de app: weg');
select is(public.quiz_antwoord(pg_temp.qz(1), 2, pg_temp.plek(1, 2, true)), '{"keuze": null, "weg": true}', 'terugkomen en toch antwoorden telt niet');
select is(public.quiz_vraag(pg_temp.qz(1), 2) -> 'antwoord', '{"keuze": null, "weg": true}', 'dat staat ook bij de vraag');
select pg_temp.klok(1, 3, '1 second');
select is(public.quiz_uitkomst(pg_temp.qz(1), 2) - array['antwoorden', 'goed'],
  '{"nr": 2, "vraag": "Vraag 2 van quiz 1?", "keuze": null, "weg": true, "punten": 0, "geschrapt": false, "totaal": 140, "aantal_goed": 1, "film_id": 1002}', 'geen punten voor die vraag');
select is(public.quiz_antwoord(pg_temp.qz(1), 3, 4, true), '{"keuze": null, "weg": true}', 'weg met een keuze erbij is ook gewoon weg');
select pg_temp.klok(1, 4, '1 second');
select is((select string_agg(distinct pg_temp.lukt(format('public.quiz_antwoord(pg_temp.qz(1), 4%s)', f)), ',') from unnest(array['', ', null', ', 0', ', 5', ', -1', ', 1, null']) f),
  'ongeldig', 'geen keuze, of een keuze die er niet is');
select is(public.quiz_vraag(pg_temp.qz(1), 4) -> 'antwoord', 'null', 'zoiets telt niet als je eerste antwoord');
select is(public.quiz_antwoord(pg_temp.qz(1), 4, pg_temp.plek(1, 4, true)), jsonb_build_object('keuze', pg_temp.plek(1, 4, true), 'weg', false),
  'bij een volgende vraag doet bas gewoon weer mee');

-- ---------- de punten ----------
-- ada: vraag 1 meteen (hierboven), 2 na 5 s, 3 na 10 s, 4 net voor 11 s, 5 fout, 6 niets, 7 uit de app, 8 na 2,5 s, 9 na 9 s
select pg_temp.speel(1, 1, 2, '5 seconds', true);
select pg_temp.speel(1, 1, 3, '10 seconds', true);
select pg_temp.speel(1, 1, 4, '10.999999 seconds', true);
select pg_temp.speel(1, 1, 5, '0', false);
select pg_temp.vraagt(1, 7, '1 second', 'public.quiz_antwoord(pg_temp.qz(1), %s, weg => true)');
select pg_temp.speel(1, 1, 8, '2.5 seconds', true);
select pg_temp.speel(1, 1, 9, '9 seconds', true);
select pg_temp.klok(1, 9, '11 seconds');
select is((select string_agg(concat_ws('/', u ->> 'punten', u ->> 'totaal', u ->> 'aantal_goed'), ' ' order by v) from (select v, public.quiz_uitkomst(pg_temp.qz(1), v) as u from generate_series(1, 9) v) x),
  '150/150/1 125/275/2 100/375/3 100/475/4 0/475/4 0/475/4 0/475/4 138/613/5 105/718/6', 'goed is 150 tot 100, de rest is 0; het totaal loopt tot en met die vraag');
select is(public.quiz_uitkomst(pg_temp.qz(1), 2) - array['antwoorden', 'goed', 'keuze'],
  '{"nr": 2, "vraag": "Vraag 2 van quiz 1?", "weg": false, "punten": 125, "geschrapt": false, "totaal": 275, "aantal_goed": 2, "film_id": 1002}', 'de hele uitkomst van een goed antwoord');
select is(public.quiz_uitkomst(pg_temp.qz(1), 6) - array['antwoorden', 'goed'],
  '{"nr": 6, "vraag": "Vraag 6 van quiz 1?", "keuze": null, "weg": false, "punten": 0, "geschrapt": false, "totaal": 475, "aantal_goed": 4, "film_id": 1006}', 'en van een vraag zonder antwoord');

-- ---------- te laat binnen ----------
select pg_temp.als(3);
select pg_temp.klok(1, 5, '3 seconds');
select is(pg_temp.lukt('public.quiz_vraag(pg_temp.qz(1), 4)') || ' ' || pg_temp.lukt('public.quiz_antwoord(pg_temp.qz(1), 4, 1)'), 'te-laat te-laat', 'cor komt binnen bij vraag 5: vraag 4 is hij kwijt');
select is(public.quiz_uitkomst(pg_temp.qz(1), 4) - array['antwoorden', 'goed'],
  '{"nr": 4, "vraag": "Vraag 4 van quiz 1?", "keuze": null, "weg": false, "punten": 0, "geschrapt": false, "totaal": 0, "aantal_goed": 0, "film_id": 1004}', 'daar staat niets van hem');
select is(public.quiz_vraag(pg_temp.qz(1), 5) - 'antwoorden', '{"nr": 5, "vraag": "Vraag 5 van quiz 1?", "over_ms": 7000, "antwoord": null}', 'vraag 5 loopt nog');
select is(public.quiz_antwoord(pg_temp.qz(1), 5, pg_temp.plek(1, 5, true)) -> 'weg', 'false', 'daar antwoordt hij op');
select pg_temp.klok(1, 6, '1 second');
select is(public.quiz_uitkomst(pg_temp.qz(1), 5) - array['antwoorden', 'goed', 'keuze'],
  '{"nr": 5, "vraag": "Vraag 5 van quiz 1?", "weg": false, "punten": 135, "geschrapt": false, "totaal": 135, "aantal_goed": 1, "film_id": 1005}', 'en dat telt gewoon');

-- ---------- wie niet mag ----------
select pg_temp.klok(1, 2, '1 second');
select pg_temp.als(8);
select is(pg_temp.drie(pg_temp.qz(1)), 'ja ja ja', 'een speler mag het alle drie');
select is(pg_temp.drie(gen_random_uuid()), 'niet-gevonden niet-gevonden niet-gevonden', 'een quiz die niet bestaat');
select is(pg_temp.drie(pg_temp.qz(4)), 'niet-gevonden niet-gevonden niet-gevonden', 'een andere week, waar je niet aan meedoet');
select pg_temp.als(11);
select is(pg_temp.drie(pg_temp.qz(1)), 'ja ja ja', 'geschorst na het aanmelden: spelen kan nog, maar zie de uitslag');
select pg_temp.als(12);
select is(pg_temp.drie(pg_temp.qz(1)), 'niet-gevonden niet-gevonden niet-gevonden', 'wie niet meedoet, speelt niet mee');
select doesnt_match(pg_temp.alles(2), 'Vraag|Juist|Fout', 'en krijgt nergens een vraag of een antwoord te zien');
select pg_temp.als(10);
select is(pg_temp.drie(pg_temp.qz(1)), 'uitgesloten uitgesloten uitgesloten', 'wie is uitgesloten ook niet');
select doesnt_match(pg_temp.alles(2), 'Vraag|Juist|Fout', 'en ook die ziet niets meer');
reset role;
update intern.quizzen set afgezegd_op = now(), afgezegd_om = 'zelf' where id = pg_temp.qz(1);
set local role authenticated;
select pg_temp.als(8);
select is(pg_temp.drie(pg_temp.qz(1)), 'afgezegd afgezegd afgezegd', 'afgezegd terwijl hij loopt: het houdt op');
reset role;
update intern.quizzen set afgezegd_op = null, afgezegd_om = null where id = pg_temp.qz(1);
set local role authenticated;

-- ---------- je eigen punten na de quiz ----------
select pg_temp.als(1);
select pg_temp.klok(1, 16, '-1 microsecond');
select is(pg_temp.week() -> 'punten', 'null', 'tot het einde: geen punten');
select is(pg_temp.mijn(1) - array['week_van', 'genre', 'aangemeld_op'], '{"uitgesloten_op": null, "reden": null, "punten": null, "goed": null, "ms": null, "plek": null, "antwoorden": null}',
  'en in je eigen gegevens nog geen enkel antwoord');
select pg_temp.klok(1, 16, '0');
select is(pg_temp.week() - array['bezet', 'gesprek'], '{"spelers": null, "afgezegd": null, "meedoen": true, "uitgesloten": null, "punten": {"punten": 718, "goed": 6, "van": 15}, "uitslag": null}',
  'op het einde: je eigen punten, zonder plek en zonder iets van anderen');
select is((select string_agg(concat_ws(' ', x ->> 'nr', coalesce(split_part(x ->> 'antwoord', ' ', 1), '-'), x ->> 'goed', x ->> 'ms', x ->> 'weg'), ', ' order by i)
  from jsonb_array_elements(pg_temp.mijn(1) -> 'antwoorden') with ordinality t(x, i)),
  '1 Juist true 0 false, 2 Juist true 5000 false, 3 Juist true 10000 false, 4 Juist true 10000 false, 5 Fout false 0 false, 7 - false 1000 true, 8 Juist true 2500 false, 9 Juist true 9000 false',
  'en in je eigen gegevens wat je antwoordde, hoe snel, en of je uit de app ging');
select is(pg_temp.mijn(1) -> 'plek', 'null', 'ook daar geen plek');
select pg_temp.als(9);
select is(pg_temp.week() -> 'punten', 'null', 'wie niets instuurde, heeft geen punten');

-- ---------- een geschrapte vraag ----------
reset role;
update intern.quiz_vragen set geschrapt_op = now() where quiz_id = pg_temp.qz(1) and nr = 1;
set local role authenticated;
select pg_temp.als(1);
select is(public.quiz_uitkomst(pg_temp.qz(1), 1) - array['antwoorden', 'goed', 'keuze'],
  '{"nr": 1, "vraag": "Vraag 1 van quiz 1?", "weg": false, "punten": 0, "geschrapt": true, "totaal": 0, "aantal_goed": 0, "film_id": 1001}', 'een geschrapte vraag geeft geen punten');
select is(public.quiz_uitkomst(pg_temp.qz(1), 9) - array['nr', 'vraag', 'antwoorden', 'goed', 'keuze'],
  '{"weg": false, "punten": 105, "geschrapt": false, "totaal": 568, "aantal_goed": 5, "film_id": 1009}', 'het totaal is opnieuw uitgerekend');
select is(pg_temp.week() -> 'punten', '{"punten": 568, "goed": 5, "van": 14}', 'en er telt een vraag minder mee');

-- ---------- de uitslag: klaarzetten ----------
-- Bij wie gelijk staat, wijst wat pas daarna telt steeds de andere kant op. Zo valt een verkeerde volgorde altijd op.
reset role;
insert into intern.quiz_antwoorden (quiz_id, user_id, nr, keuze, ms, weg)
select pg_temp.qz(2), pg_temp.nr(n), v, case wat when 'goed' then 1 + v % 4 when 'fout' then 1 + (v + 1) % 4 end, ms, wat = 'weg' from (
  select 2, v, 0, 'goed' from generate_series(1, 3) v                          -- bas: 450 met 3 goed
  union all select 4, v, 10000, 'goed' from generate_series(1, 4) v            -- dia: 400 met 4 goed
  union all select 3, v, 10000, 'goed' from generate_series(1, 3) v            -- cor: 300 met 3 goed
  union all select 1, v, 0, 'goed' from generate_series(1, 2) v                -- ada: 300 met 2 goed, sneller en eerder aangemeld dan cor
  union all values (7, 1, 0, 'goed'), (7, 2, 10000, 'fout'),                   -- gus: 150 in 0 ms; de tijd van een fout antwoord telt niet
    (5, 1, 90, 'goed'), (5, 2, 0, 'weg'),                                      -- eef: 150 in 90 ms, eerder aangemeld dan gus
    (8, 1, 5000, 'goed'), (8, 15, 3000, 'goed'),                               -- hes: 125; vraag 15 is geschrapt, anders stond ze hoger
    (6, 1, 5000, 'goed')                                                       -- fay: precies gelijk aan hes, maar later aangemeld
  union all select n, v, 0, 'goed' from unnest(array[10, 11]) n, generate_series(1, 14) v) a(n, v, ms, wat);   -- jip en kim: alles goed
update intern.quiz_vragen set geschrapt_op = now() where quiz_id = pg_temp.qz(2) and nr = 15;

-- ---------- de uitslag: wie het eerst kijkt, maakt hem ----------
set local role authenticated;
select pg_temp.als(8);
select pg_temp.klok(2, 1, interval '16 hours' - interval '1 microsecond');
select is(public.quiz_afmelden(pg_temp.qz(2)) #> '{quiz,punten}', '{"punten": 125, "goed": 1, "van": 14}', 'hes gaat na de quiz uit de groepschat: haar punten blijven staan');
select pg_temp.als(2);
select is(pg_temp.week() - 'gesprek', '{"bezet": 10, "spelers": null, "afgezegd": null, "meedoen": true, "uitgesloten": null, "punten": {"punten": 450, "goed": 3, "van": 14}, "uitslag": null}',
  'net voor 12:00: alleen je eigen punten');
select pg_temp.klok(2, 1, '16 hours');
select pg_temp.als(12);
select is(pg_temp.week(), '{"bezet": 10, "spelers": 8, "afgezegd": null, "meedoen": false, "uitgesloten": null, "gesprek": null, "punten": null, "uitslag": null}',
  'om 12:00 kijkt lot als eerste: de uitslag is er, maar zij ziet alleen hoeveel mensen er speelden');
select pg_temp.als(2);
select is(pg_temp.top(), '1 Bas 450 3, 2 Dia 400 4, 3 Cor 300 3, 4 Ada 300 2, 5 Gus 150 1', 'de top 5, met punten en aantal goed');
select is((select string_agg(naam || ' ' || pg_temp.plek_van(n::int), ', ' order by n)
  from unnest(array['ada', 'bas', 'cor', 'dia', 'eef', 'fay', 'gus', 'hes', 'ivo', 'jip', 'kim', 'lot']) with ordinality x(naam, n)),
  'ada 4/8, bas 1/8, cor 3/8, dia 2/8, eef 6/8, fay 8/8, gus 5/8, hes 7/8, ivo -/8, jip -/-, kim -/8, lot -/-',
  'ieders plek: punten, meeste goed, minste tijd, eerst aangemeld; geen plek voor wie niets instuurde, uitgesloten of geschorst is');
select pg_temp.als(2);
select is(public.quiz_stand() #> '{quiz,uitslag,top,0}',
  '{"plek": 1, "gebruikersnaam": "bas_quizavond", "weergavenaam": "Bas", "punten": 450, "goed": 3, "jij": true}', 'wat er van iemand staat, en of jij het bent');

-- ---------- wie wat ziet ----------
select pg_temp.als(9);
select is(pg_temp.top(), '1 Bas 450 3, 2 Dia 400 4, 3 Cor 300 3, 4 Ada 300 2, 5 Gus 150 1', 'ivo deed mee maar stuurde niets in: hij ziet de top 5 wel');
select pg_temp.als(10);
select ok(pg_temp.week() @> '{"meedoen": false, "uitgesloten": "Speelde met twee accounts", "gesprek": null, "uitslag": null}', 'uitgesloten: de reden, en geen uitslag');
select pg_temp.als(3);
select is(pg_temp.top(), '1 Bas 450 3, 2 Dia 400 4, 3 Cor 300 3, 4 - 300 2, 5 Gus 150 1', 'cor blokkeerde ada: haar plek en punten staan er, haar naam niet');
select is(public.quiz_stand() #> '{quiz,uitslag,top,3}', '{"plek": 4, "gebruikersnaam": null, "weergavenaam": null, "punten": 300, "goed": 2, "jij": false}', 'ook haar gebruikersnaam niet');
select pg_temp.als(1);
select is(pg_temp.top(), '1 Bas 450 3, 2 Dia 400 4, 3 - 300 3, 4 Ada 300 2, 5 Gus 150 1', 'andersom ziet ada zijn naam niet');

-- ---------- een tweede keer verandert niets ----------
reset role;
select is((select string_agg(b.kaart, ',') from intern.berichten b where b.gesprek_id = pg_temp.chat(2)), 'uitslag', 'er kwam één bericht in de groep');
select is((select string_agg(concat_ws(' ', p.plek, pr.gebruikersnaam, (select string_agg(b.kaart, ',') from intern.berichten b where b.gesprek_id = p.gesprek_id)), ' + ')
  from intern.quiz_prijzen p join public.profielen pr on pr.user_id = p.winnaar where p.quiz_id = pg_temp.qz(2)), '1 bas_quizavond gewonnen', 'en één prijs, met een bericht aan de winnaar');
update intern.quizzen set uitslag_gemaakt_op = now() - interval '1 hour' where id = pg_temp.qz(2);
insert into intern.quiz_antwoorden (quiz_id, user_id, nr, keuze, ms) select pg_temp.qz(2), pg_temp.nr(6), v, 1 + v % 4, 0 from generate_series(2, 14) v;   -- hiermee had fay gewonnen
create temp table eerst on commit drop as select pg_temp.vast(2) as stand;
select pg_temp.klok(2, 1, '17 hours');
select intern.quiz_bij(pg_temp.qz(2));
set local role authenticated;
select is(pg_temp.plek_van(6) || ' ' || pg_temp.top(), '8/8 1 Bas 450 3, 2 Dia 400 4, 3 Cor 300 3, 4 Ada 300 2, 5 Gus 150 1', 'een uur later staat er nog precies hetzelfde');
reset role;
select is(pg_temp.vast(2), (select stand from eerst), 'niets is opnieuw gemaakt: geen punten, plek, bericht, prijs of mail');

-- ---------- daarna: iemand er alsnog uit, de groep dicht, de volgende open ----------
update intern.quiz_deelnemers set uitgesloten_op = now(), reden = 'Speelde samen' where quiz_id = pg_temp.qz(2) and user_id = pg_temp.nr(4);
set local role authenticated;
select is(pg_temp.plek_van(5) || ' ' || pg_temp.top(), '5/7 1 Bas 450 3, 2 Cor 300 3, 3 Ada 300 2, 4 Gus 150 1, 5 Eef 150 1', 'dia wordt alsnog uitgesloten: iedereen na haar schuift een plek op');
select pg_temp.als(2);
select pg_temp.klok(2, 1, '28 hours');
select is(pg_temp.week() #- '{uitslag,top}',
  '{"bezet": 9, "spelers": 8, "afgezegd": null, "meedoen": true, "uitgesloten": null, "gesprek": null, "punten": {"punten": 450, "goed": 3, "van": 14}, "uitslag": {"plek": 1, "gewonnen": true, "van": 7}}',
  'de groep is dicht: je punten, je plek en de uitslag staan er nog, en verder niets');
select pg_temp.klok(3, 1, interval '-79 hours' - interval '1 microsecond');
select is(public.quiz_stand() #>> '{quiz,id}', pg_temp.qz(2)::text, 'ook nog net voordat de volgende groep opengaat');
select pg_temp.klok(3, 1, '-79 hours');
select is(public.quiz_stand() #>> '{quiz,id}', pg_temp.qz(3)::text, 'en dan staat de volgende er');

-- ---------- minder dan vijf spelers, terwijl de quiz intussen uit staat ----------
reset role;
update intern.instellingen set waarde = 'uit' where sleutel = 'quiz';
set local role authenticated;
select pg_temp.speel(3, 3, 1, '0', true);
select pg_temp.speel(3, 3, 2, '5 seconds', true);
select pg_temp.speel(4, 3, 1, '10 seconds', true);
select pg_temp.speel(5, 3, 1, '1 second', false);
select pg_temp.klok(3, 1, '16 hours');
select pg_temp.als(3);
select is(public.quiz_stand() #>> '{prijs,stand}', 'invullen', 'cor kijkt zelf als eerste, en ziet meteen dat de kaartjes voor hem zijn');
select is(pg_temp.top(), '1 Cor 275 2, 2 Dia 100 1', 'van de drie spelers hadden er twee punten: een top 2');
select is((select string_agg(naam || ' ' || pg_temp.plek_van(n), ', ' order by n) from (values (3, 'cor'), (4, 'dia'), (5, 'eef'), (6, 'fay'), (7, 'gus')) x(n, naam)),
  'cor 1/3, dia 2/3, eef 3/3, fay -/3, gus -/3', 'eef had niets goed en is derde; fay en gus speelden niet');

-- ---------- niemand met punten ----------
select pg_temp.speel(6, 4, 1, '1 second', false);
select pg_temp.speel(7, 4, 1, '2 seconds', false);
reset role;
insert into intern.quiz_antwoorden (quiz_id, user_id, nr, keuze, ms) select pg_temp.qz(4), pg_temp.nr(10), v, 1 + v % 4, 0 from generate_series(1, 15) v;   -- jip wel, maar die is uitgesloten
select pg_temp.klok(4, 1, '16 hours');
select intern.quiz_bij(pg_temp.qz(4));
select ok((select x.uitslag_gemaakt_op is not null and x.winnaar is null and x.spelers = 2 from intern.quizzen x where x.id = pg_temp.qz(4)), 'nu maakt de taak hem; niemand had punten, dus er is geen winnaar');
select is((select count(*)::int from intern.quiz_prijzen where quiz_id = pg_temp.qz(4)), 0, 'en niemand krijgt kaartjes');
set local role authenticated;
select is(pg_temp.plek_van(7) || ' ' || pg_temp.top(), '1/2 leeg', 'gus staat bovenaan met 0 punten: de top blijft leeg');
select is(public.quiz_stand() -> 'prijs', 'null', 'en ook hij krijgt niets');

-- ---------- afgezegd ----------
select pg_temp.speel(5, 5, 1, '0', true);
reset role;
update intern.quizzen set afgezegd_op = now(), afgezegd_om = 'zelf' where id = pg_temp.qz(5);
set local role authenticated;
select pg_temp.klok(5, 1, '16 hours');
select is(pg_temp.week() - array['bezet', 'gesprek'], '{"spelers": null, "afgezegd": "ongeldig", "meedoen": true, "uitgesloten": null, "punten": null, "uitslag": null}', 'een afgezegde quiz krijgt geen uitslag. Was hij al gespeeld, dan hoor je dat hij niet meetelt');
reset role;
update intern.quizzen set afgezegd_op = start_op - interval '1 second' where id = pg_temp.qz(5);
set local role authenticated;
select is(pg_temp.week() ->> 'afgezegd', 'zelf', 'en zegt de beheerder hem vooraf af, dan gaat hij niet door');

-- ---------- je eigen gegevens ----------
select pg_temp.als(3);
select is(pg_temp.mijn(2) - array['aangemeld_op', 'antwoorden'],
  '{"week_van": "2099-01-12", "genre": "horror", "uitgesloten_op": null, "reden": null, "punten": 300, "goed": 3, "ms": 30000, "plek": 2}', 'na de uitslag: je punten, je tijd, en de plek die je nu hebt');
select is(public.mijn_quiz() -> 'gewonnen', '["2099-01-19"]', 'en welke week je won');
select pg_temp.als(10);
select ok(pg_temp.mijn(2) @> '{"reden": "Speelde met twee accounts", "plek": null}', 'uitgesloten: de reden, en geen plek');
select pg_temp.als(12);
select is(public.mijn_quiz(), '{"gouden_stoel": null, "akkoord": null, "quizzen": [], "gewonnen": [], "kaartjes": []}', 'wie nooit meedeed, heeft niets');
reset role;
select * from finish();
rollback;
