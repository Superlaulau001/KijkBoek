-- pgTAP-tests voor migratie 40 (de filmquiz, deel 3): de bioscoopkaartjes, de bak en de mails. De regels staan in docs/plan-quiz.md ('De winnaar en de
-- kaartjes', 'Wat er mis kan gaan'), de vormen in docs/ontwerp/quiz/techniek.md. Het kaartje invullen: wat mag, tot wanneer, en maar één keer; het weer
-- openzetten; berichten en kaartjes sturen; wie een plaatje in de bak kan zien; de kaartjes doorgeven aan de volgende; plaatjes die weg mogen; en elke mail:
-- op welk moment, één keer, en hoe de Edge Function hem ophaalt en afvinkt.
-- Accounts: 1 wies (wint), 2 tobi (tweede), 3 juul (derde), 4 siem (vierde), 5 roos (had niets goed), 6 daan (doet niet mee), 7 mila (de beheerder).
-- Een week maakt pg_temp.week: gespeeld, met de uitslag van precies nu. Hij heet naar een maandag in 2097. Een plaatje heet hier 'proef-…'.
-- now() staat stil in een transactie. Daarom maakt pg_temp.later alles wat er gebeurde ouder, in plaats van dat we wachten.
-- Draaien: node tools/db-lokaal.mjs <map> quiz_prijs; na akkoord npm run db:test. Eén transactie met rollback.
begin;
create extension if not exists pgtap with schema extensions;
select plan(185);

-- schone start binnen deze transactie: geen weken (met wat eraan hangt), geen instellingen, en nog geen plaatjes die weg mogen
delete from intern.quizzen where true;
delete from intern.instellingen where true;
delete from intern.ontdek_weg where true;
update storage.objects set created_at = now() where bucket_id = 'kaartjes';

create function pg_temp.nr(n int) returns uuid language sql immutable as $$ select ('ca47e000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;   -- een account
create function pg_temp.w(q int) returns uuid language sql immutable as $$ select ('ca47e000-0000-4000-9000-' || lpad(q::text, 12, '0'))::uuid $$;    -- een week, en zijn groep
create function pg_temp.als(n int) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', pg_temp.nr(n), 'role', 'authenticated')::text, true) $$;
create function pg_temp.vandaag() returns date language sql stable as $$ select (now() at time zone 'Europe/Amsterdam')::date $$;
create function pg_temp.eind(dag date) returns timestamptz language sql stable as $$ select (dag + time '23:59') at time zone 'Europe/Amsterdam' $$;

insert into auth.users (id, email) select pg_temp.nr(n::int), naam || '@kaartje.test.invalid'
from unnest(array['wies', 'tobi', 'juul', 'siem', 'roos', 'daan', 'mila']) with ordinality x(naam, n);
insert into public.profielen (user_id, gebruikersnaam, weergavenaam, code) select pg_temp.nr(n::int), naam || '_kaartje', initcap(naam), 'kaartje' || substr('abcdefg', n::int, 1)
from unnest(array['wies', 'tobi', 'juul', 'siem', 'roos', 'daan', 'mila']) with ordinality x(naam, n);
insert into intern.beheerders (user_id) values (pg_temp.nr(7));

-- ---------- de weken en de klok ----------
-- Een week die gespeeld is, met de uitslag van precies nu. goed: hoeveel vragen wies, tobi, juul, siem en roos goed hadden.
create function pg_temp.week(q int, goed int[] default '{4,3,2,1,0}') returns void language plpgsql security definer as $$
begin
  insert into intern.gesprekken (id, soort) values (pg_temp.w(q), 'quiz');
  insert into intern.quizzen (id, maandag, genre, gesprek_id, open_op, dicht_op, films_op, start_op, uitslag_op, sluit_op)
  select pg_temp.w(q), date '2097-01-07' + 7 * (q - 1), 'horror', pg_temp.w(q), s - interval '79 hours', s - interval '68 hours 1 minute', s - interval '56 hours', s,
    s + interval '16 hours', s + interval '27 hours 59 minutes' from (select now() - interval '16 hours' as s) x;
  insert into intern.quiz_vragen (quiz_id, nr, vraag, antwoorden, goed) select pg_temp.w(q), v, 'Vraag ' || v || '?', array['a', 'b', 'c', 'd'], 1 from generate_series(1, 15) v;
  insert into intern.quiz_deelnemers (quiz_id, user_id) select pg_temp.w(q), u.id from generate_series(1, cardinality(goed)) n join auth.users u on u.id = pg_temp.nr(n);   -- wie er nog is
  insert into intern.quiz_antwoorden (quiz_id, user_id, nr, keuze, ms)
  select pg_temp.w(q), d.user_id, v, case when v <= week.goed[n] then 1 else 2 end, 1000
  from generate_series(1, cardinality(week.goed)) n join intern.quiz_deelnemers d on d.quiz_id = pg_temp.w(q) and d.user_id = pg_temp.nr(n), generate_series(1, 15) v;
  perform intern.quiz_bij(pg_temp.w(q));
end $$;
-- Alles van de vorige weken weg, ook schorsingen. En: dan week 1 opnieuw.
create function pg_temp.leeg() returns void language sql security definer as $$
  delete from intern.gesprekken g using intern.quiz_prijzen p where g.id = p.gesprek_id;
  delete from intern.quizzen where true;
  delete from intern.gesprekken where id in (select pg_temp.w(q) from generate_series(1, 9) q);
  delete from intern.geschorst where user_id in (select pg_temp.nr(n) from generate_series(1, 7) n) $$;
create function pg_temp.opnieuw(goed int[] default '{4,3,2,1,0}') returns void language sql as $$ select pg_temp.leeg(); select pg_temp.week(1, goed) $$;
-- Er gaat tijd voorbij: alles wat er gebeurde, is zo veel langer geleden. De gekozen dag schuift alleen hele dagen op.
create function pg_temp.later(hoelang interval) returns void language sql security definer as $$
  update intern.quizzen set open_op = open_op - hoelang, dicht_op = dicht_op - hoelang, films_op = films_op - hoelang, start_op = start_op - hoelang, uitslag_op = uitslag_op - hoelang,
    sluit_op = sluit_op - hoelang, uitslag_gemaakt_op = uitslag_gemaakt_op - hoelang where true;
  update intern.berichten b set created_at = b.created_at - hoelang from intern.quiz_prijzen p where b.gesprek_id = p.gesprek_id;
  update intern.quiz_prijzen set created_at = created_at - hoelang, tot = tot - hoelang, ingevuld_op = ingevuld_op - hoelang, gestuurd_op = gestuurd_op - hoelang,
    vervallen_op = vervallen_op - hoelang, dag = dag - extract(day from hoelang)::int where true;
  update intern.quiz_mails set created_at = created_at - hoelang, bezig_at = bezig_at - hoelang, gemaild_at = gemaild_at - hoelang where true $$;
-- Tot dit moment kan het kaartje van week 1 ingevuld worden.
create function pg_temp.tot(moment timestamptz) returns void language sql security definer as $$
  update intern.quiz_prijzen set tot = moment where quiz_id = pg_temp.w(1) and vervallen_op is null $$;

-- ---------- hulp bij het proberen en kijken ----------
-- De prijs van een speler in een week, en zijn gesprek met Fillem.
create function pg_temp.prijs(q int, n int) returns uuid language sql security definer as $$ select id from intern.quiz_prijzen where quiz_id = pg_temp.w(q) and winnaar = pg_temp.nr(n) $$;
create function pg_temp.fil(q int, n int) returns uuid language sql security definer as $$ select gesprek_id from intern.quiz_prijzen where quiz_id = pg_temp.w(q) and winnaar = pg_temp.nr(n) $$;
-- Zou dit lukken? 'ja', de foutsleutel, of bij een andere fout de code. Wat het deed, is daarna weer weg. En: hetzelfde, als een bepaald account.
create function pg_temp.kan(aanroep text) returns text language plpgsql as $$
begin
  execute 'select ' || aanroep;
  raise exception 'ja';
exception when raise_exception then return sqlerrm; when others then return sqlstate;
end $$;
create function pg_temp.kan(n int, aanroep text) returns text language plpgsql as $$ begin perform pg_temp.als(n); return pg_temp.kan(aanroep); end $$;
create function pg_temp.mogen(aanroepen text[]) returns text language sql as $$ select string_agg(distinct pg_temp.kan(a), ' ') from unnest(aanroepen) a $$;   -- elke uitkomst één keer
-- Een goed ingevuld kaartje, met alleen dit anders. En: zou dit account het zo kunnen invullen?
create function pg_temp.vul(prijs uuid, anders jsonb default '{}') returns jsonb language sql as $$
  select public.quiz_kaartje(prijs, (k ->> 'film')::bigint, k ->> 'bioscoop', (k ->> 'dag')::date, k ->> 'dagdeel', (k ->> 'film2')::bigint)
  from (select jsonb_build_object('film', 603, 'bioscoop', 'De Fuik', 'dag', pg_temp.vandaag() + 10, 'dagdeel', 'avond', 'film2', 157336) || anders as k) x $$;
create function pg_temp.vult(n int, prijs uuid, anders jsonb default '{}') returns text language sql as $$ select pg_temp.kan(n, format('pg_temp.vul(%L, %L)', prijs, anders)) $$;
-- Een antwoord bewaren, om er meer dan één keer naar te kijken.
create temp table bewaar (wat text primary key, j jsonb) on commit drop;
grant all on bewaar to authenticated, service_role;
create function pg_temp.antwoord(naam text) returns jsonb language sql stable as $$ select b.j from bewaar b where b.wat = naam $$;
-- Uit het antwoord van quiz_beheer_week: wie de kaartjes kreeg (de laatste voorop), met plek en stand; en de berichten in het gesprek met deze winnaar.
create function pg_temp.prijzen(j jsonb) returns text language sql as $$
  select coalesce(string_agg(concat_ws(' ', x ->> 'weergavenaam', x ->> 'plek', x ->> 'stand'), ', ' order by i), 'geen') from jsonb_array_elements(j -> 'prijzen') with ordinality t(x, i) $$;
create function pg_temp.gesprek(j jsonb, wie text) returns text language sql as $$
  select string_agg(concat_ws(' ', case when b ->> 'van_fillem' = 'true' then 'Fillem' else wie end, coalesce('(' || (b ->> 'kaart') || ')', b ->> 'tekst')), ' / ' order by i)
  from jsonb_array_elements(j -> 'prijzen') x, jsonb_array_elements(x -> 'berichten') with ordinality t(b, i) where x ->> 'weergavenaam' = wie $$;

-- ---------- wie wat mag ----------
select pg_temp.week(1);
create function pg_temp.voor_de_server() returns text[] language sql immutable as $$ select array['public.quiz_mail_claim()', 'public.quiz_mail_klaar(null)', 'public.kaartjes_weg_lijst()'] $$;
create function pg_temp.voor_de_beheerder(prijs uuid) returns text[] language sql immutable as $$
  select array[format('public.quiz_stuur(%L, ''Hoi'')', prijs), format('public.quiz_heropen(%L)', prijs), format('public.quiz_doorgeven(%L)', pg_temp.w(1))] $$;
create function pg_temp.voor_de_winnaar() returns text[] language sql immutable as $$ select array['public.quiz_prijs(null)', 'pg_temp.vul(null)'] $$;
set local role anon;
select is(pg_temp.mogen(pg_temp.voor_de_server() || pg_temp.voor_de_beheerder(null) || pg_temp.voor_de_winnaar()), '42501', 'zonder account kan er niets');
set local role authenticated;
select is(pg_temp.mogen(pg_temp.voor_de_server() || pg_temp.voor_de_beheerder(null) || pg_temp.voor_de_winnaar()), '42501', 'met een sessie zonder account ook niet');
select pg_temp.als(1);
select is(pg_temp.mogen(pg_temp.voor_de_beheerder(pg_temp.prijs(1, 1))), 'geen-toegang', 'wies kan zelf niets sturen, openzetten of doorgeven');
select is(pg_temp.mogen(pg_temp.voor_de_beheerder(gen_random_uuid())), 'geen-toegang', 'en hoort ook niet of een prijs bestaat');
select is(pg_temp.mogen(pg_temp.voor_de_server()), '42501', 'mails en plaatjes ophalen is niet voor spelers');
select pg_temp.als(7);
select is(pg_temp.mogen(pg_temp.voor_de_server()), '42501', 'ook niet voor de beheerder: alleen de server mag dat');
set local role service_role;
select is(pg_temp.mogen(pg_temp.voor_de_server()), 'ja', 'de server mag het wel');
select is(pg_temp.mogen(pg_temp.voor_de_beheerder(null) || pg_temp.voor_de_winnaar() || array['intern.quiz_herinner()', 'intern.quiz_mail_bel()', 'intern.ontdek_ruim_op()',
  'intern.quiz_geef_prijs(null, null, 1)', '(select count(*) from intern.quiz_mails)', '(select count(*) from intern.quiz_prijzen)']), '42501', 'maar verder niets, en de tabellen zelf ook niet');

-- ---------- wies won: een leeg kaartje ----------
set local role authenticated;
select pg_temp.als(1);
select is(public.quiz_prijs(pg_temp.fil(1, 1)), jsonb_build_object('id', pg_temp.prijs(1, 1), 'stand', 'invullen', 'plek', 1, 'tot', pg_temp.eind(pg_temp.vandaag() + 7),
    'eerste_dag', pg_temp.vandaag() + 3, 'laatste_dag', pg_temp.vandaag() + 60, 'film_id', null, 'film2_id', null, 'bioscoop', null, 'dag', null, 'dagdeel', null, 'ingevuld_op', null,
    'gestuurd_op', null, 'beelden', '[]'::jsonb, 'genre', 'horror', 'maandag', '2097-01-07'),
  'een leeg kaartje, in te vullen tot en met de zevende dag, voor een dag van 3 tot en met 60 dagen vooruit');
select is((select pg_temp.mogen(array_agg(format('public.quiz_prijs(%L)', g))) from unnest(array[null, gen_random_uuid(), pg_temp.w(1)]) g), 'niet-gevonden',
  'een ander gesprek heeft geen kaartje, ook de groep van de quiz niet');
select is(pg_temp.vult(1, gen_random_uuid()) || ' ' || pg_temp.vult(1, null), 'niet-gevonden niet-gevonden', 'een prijs die niet bestaat, vul je niet in');
select is((select string_agg(distinct pg_temp.vult(n, pg_temp.prijs(1, 1)) || ' ' || pg_temp.kan(n, format('public.quiz_prijs(%L)', pg_temp.fil(1, 1))), ' ') from unnest(array[2, 5, 6, 7]) n),
  'niet-gevonden niet-gevonden', 'voor een ander bestaat haar prijs niet: niet voor nummer twee, niet voor wie niet meedeed, en ook de beheerder vult hem niet in');

-- ---------- wat er op het kaartje mag staan ----------
reset role;
create function pg_temp.kaartjes(anders jsonb[]) returns text language sql as $$   -- wat gebeurt er als wies het kaartje van week 1 zo invult?
  select string_agg(pg_temp.vult(1, pg_temp.prijs(1, 1), a), ' ' order by i) from unnest(anders) with ordinality x(a, i) $$;
set local role authenticated;
select is((select pg_temp.kaartjes(array_agg(jsonb_build_object('dag', pg_temp.vandaag() + d) order by d)) from unnest(array[-1, 0, 2, 3, 60, 61]) d), 'dag dag dag ja ja dag',
  'de dag: van precies 3 tot en met precies 60 dagen vooruit');
select is(pg_temp.kaartjes(array['{"dag": null}']::jsonb[]), 'dag', 'zonder dag kan niet');
select is(pg_temp.kaartjes(array['{"film": null}', '{"film": 0}', '{"film": -603}', '{"film2": 0}', '{"film2": 603}', '{"film2": null}']::jsonb[]),
  'ongeldig ongeldig ongeldig ongeldig ongeldig ja', 'een film moet; een tweede keus hoeft niet, maar is wel een andere film');
select is((select pg_temp.kaartjes(array_agg(jsonb_build_object('bioscoop', b) order by i)) from unnest(array[null, '', '   ', E'De\x07Fuik', repeat('x', 81), repeat('x', 80)]) with ordinality x(b, i)),
  'ongeldig ongeldig ongeldig ongeldig ongeldig ja', 'de bioscoop heeft een naam, van hooguit 80 tekens');
select is((select pg_temp.kaartjes(array_agg(jsonb_build_object('bioscoop', b))) from unnest(array[E'\n', E'\t', E' \r\n ']) b), 'ongeldig ongeldig ongeldig',
  'alleen een enter of een tab is ook geen naam');
select is(pg_temp.kaartjes(array['{"dagdeel": null}', '{"dagdeel": ""}', '{"dagdeel": "ochtend"}', '{"dagdeel": "middag"}', '{"dagdeel": "avond"}', '{"dagdeel": "maakt-niet-uit"}']::jsonb[]),
  'ongeldig ongeldig ongeldig ja ja ja', 'het dagdeel: middag, avond of maakt niet uit');

-- ---------- tot het laatste moment ----------
reset role;
create function pg_temp.om(moment timestamptz) returns text language plpgsql as $$   -- wies kan invullen tot dit moment: wat lukt haar, en wat lukt mila?
begin
  perform pg_temp.tot(moment);
  return concat_ws(' ', 'invullen:', pg_temp.vult(1, pg_temp.prijs(1, 1)), 'doorgeven:', pg_temp.kan(7, format('public.quiz_doorgeven(%L)', pg_temp.w(1))));
end $$;
set local role authenticated;
select is(pg_temp.om(now()), 'invullen: ja doorgeven: te-vroeg', 'op het laatste moment kan invullen nog, en doorgeven nog niet');
select is(pg_temp.om(now() - interval '1 microsecond'), 'invullen: te-laat doorgeven: ja', 'een microseconde later is het andersom');
select pg_temp.als(1);
select is(public.quiz_prijs(pg_temp.fil(1, 1)) ->> 'stand', 'voorbij', 'wies ziet dan dat het voorbij is');
select pg_temp.tot(pg_temp.eind(pg_temp.vandaag() + 7));

-- ---------- één keer invullen ----------
insert into bewaar values ('ingevuld', pg_temp.vul(pg_temp.prijs(1, 1), '{"bioscoop": " De   Fuik  "}'));
select is(pg_temp.antwoord('ingevuld'), public.quiz_prijs(pg_temp.fil(1, 1)), 'invullen geeft hetzelfde terug als quiz_prijs');
select ok(pg_temp.antwoord('ingevuld') @> jsonb_build_object('stand', 'ingevuld', 'film_id', 603, 'film2_id', 157336, 'bioscoop', 'De Fuik', 'dag', pg_temp.vandaag() + 10, 'dagdeel', 'avond', 'ingevuld_op', now()),
  'met wat wies koos');
select is(pg_temp.kaartjes(array['{}', '{"film": 7}', '{"dag": null}']::jsonb[]), 'al-ingevuld al-ingevuld al-ingevuld', 'een tweede keer kan niet, wat je ook invult');
select is(pg_temp.kan(7, format('public.quiz_doorgeven(%L)', pg_temp.w(1))), 'te-vroeg', 'mila kan de kaartjes nu niet doorgeven');
select pg_temp.tot(now() - interval '1 day');
select is(pg_temp.prijzen(public.quiz_beheer_week(pg_temp.w(1))) || ', ' || pg_temp.kan(format('public.quiz_doorgeven(%L)', pg_temp.w(1))), 'Wies 1 ingevuld, te-vroeg', 'ook na zeven dagen niet: wies was op tijd');

-- ---------- het kaartje weer openzetten ----------
reset role;
-- Tot wanneer kan wies het opnieuw invullen, als mila het nu openzet en er eerst tot dit moment de tijd was? Daarna is het weer dicht.
create function pg_temp.weer_open_tot(moment timestamptz) returns timestamptz language plpgsql as $$
declare
  uit timestamptz;
begin
  perform pg_temp.tot(moment);
  uit := public.quiz_heropen(pg_temp.prijs(1, 1)) #>> '{prijzen,0,tot}';
  raise exception 'terug';
exception when raise_exception then return uit;
end $$;
set local role authenticated;
select is(pg_temp.weer_open_tot(now() - interval '1 day'), pg_temp.eind(pg_temp.vandaag() + 3), 'was de tijd al om, dan krijgt wies drie dagen');
select is(pg_temp.weer_open_tot(now() + interval '1 hour'), pg_temp.eind(pg_temp.vandaag() + 3), 'was de tijd bijna om, dan ook');
select is(pg_temp.weer_open_tot(pg_temp.eind(pg_temp.vandaag() + 7)), pg_temp.eind(pg_temp.vandaag() + 7), 'had ze nog een week, dan houdt ze die');
select is(pg_temp.kan('public.quiz_heropen(gen_random_uuid())'), 'niet-gevonden', 'een prijs die niet bestaat');
insert into bewaar values ('open', public.quiz_heropen(pg_temp.prijs(1, 1)));
select is(pg_temp.prijzen(pg_temp.antwoord('open')), 'Wies 1 invullen', 'mila zet het weer open');
select is(pg_temp.kan(format('public.quiz_heropen(%L)', pg_temp.prijs(1, 1))), 'te-laat', 'staat het al open, dan valt er niets open te zetten');
select pg_temp.als(1);
select is(public.quiz_prijs(pg_temp.fil(1, 1)) - 'tot', (pg_temp.antwoord('ingevuld') || '{"stand": "invullen", "ingevuld_op": null}') - 'tot', 'wat wies eerst koos, staat er nog');
insert into bewaar values ('nog eens', pg_temp.vul(pg_temp.prijs(1, 1), jsonb_build_object('film', 680, 'film2', null, 'bioscoop', 'Kriterion', 'dag', pg_temp.vandaag() + 20, 'dagdeel', 'middag')));
select ok(pg_temp.antwoord('nog eens') @> jsonb_build_object('stand', 'ingevuld', 'film_id', 680, 'film2_id', null, 'bioscoop', 'Kriterion', 'dag', pg_temp.vandaag() + 20, 'dagdeel', 'middag'),
  'en ze kiest iets anders, nu zonder tweede keus');
select is(pg_temp.kaartjes(array['{}']::jsonb[]), 'al-ingevuld', 'ook dat kan één keer');

-- ---------- mila schrijft iets en stuurt de kaartjes ----------
reset role;
create function pg_temp.paden(q int, namen text, n int default 1) returns text[] language sql stable as $$   -- plaatjes in de map van een prijs
  select array_agg(pg_temp.prijs(q, n) || '/proef-' || naam || '.png' order by naam) from unnest(string_to_array(namen, ' ')) naam $$;
create function pg_temp.zet(paden text[], bak text default 'kaartjes') returns void language plpgsql as $$   -- mila zet ze in de bak
begin perform pg_temp.als(7); insert into storage.objects (bucket_id, name) select bak, unnest(paden); end $$;
create function pg_temp.naam(pad text) returns text language sql immutable as $$ select substring(pad from '/proef-(.*)[.]png$') $$;
create function pg_temp.ziet() returns text language sql stable as $$   -- welke plaatjes ziet wie nu is ingelogd?
  select coalesce(string_agg(pg_temp.naam(o.name), ' ' order by pg_temp.naam(o.name)), 'niets') from storage.objects o where o.bucket_id = 'kaartjes' and o.name like '%/proef-%' $$;
create function pg_temp.sturen(tekst text, beelden text[] default null) returns text language sql as $$   -- zou mila dit naar wies kunnen sturen?
  select pg_temp.kan(7, format('public.quiz_stuur(%L, %L, %L::text[])', pg_temp.prijs(1, 1), tekst, beelden)) $$;
create function pg_temp.stuurt(tekst text, beelden text[] default null, n int default 1) returns jsonb language plpgsql as $$   -- mila stuurt het echt
begin perform pg_temp.als(7); return public.quiz_stuur(pg_temp.prijs(1, n), tekst, beelden); end $$;
select pg_temp.week(2);   -- ook die won wies: dat is een andere prijs
select is((select jsonb_build_object('openbaar', b.public, 'hooguit', b.file_size_limit, 'soorten', b.allowed_mime_types) from storage.buckets b where b.id = 'kaartjes'),
  '{"openbaar": false, "hooguit": 10485760, "soorten": ["image/png", "image/jpeg", "image/webp"]}', 'de bak is besloten, voor png, jpg en webp tot 10 MB');
set local role authenticated;
select pg_temp.zet(pg_temp.paden(1, 'a b c d e') || pg_temp.paden(2, 'f'));
select pg_temp.zet(pg_temp.paden(1, 'elders'), 'ontdek');
select is(pg_temp.ziet(), 'a b c d e f', 'mila zet zes plaatjes in de bak');
select is(array[pg_temp.sturen(null), pg_temp.sturen(''), pg_temp.sturen(E' \t\r\n '), pg_temp.sturen(' ', '{}')], array_fill('leeg'::text, array[4]), 'zonder tekst en zonder plaatjes valt er niets te sturen');
select is(array[pg_temp.sturen(repeat('x', 2000)), pg_temp.sturen(repeat('x', 2001)), pg_temp.sturen(repeat('x', 2001), pg_temp.paden(1, 'a'))], array['ja', 'te-lang', 'te-lang'],
  'een bericht is hooguit 2000 tekens, ook met plaatjes erbij');
select is(array[pg_temp.sturen(null, pg_temp.paden(1, 'a b c d')), pg_temp.sturen(null, pg_temp.paden(1, 'a b c d e'))], array['ja', 'ongeldig'], 'vier plaatjes kan, vijf niet');
select is(array[pg_temp.sturen('Kijk', pg_temp.paden(1, 'a weg')), pg_temp.sturen('Kijk', pg_temp.paden(1, 'elders')), pg_temp.sturen('Kijk', pg_temp.paden(2, 'f')),
    pg_temp.sturen('Kijk', array_append(pg_temp.paden(1, 'a'), null))], array_fill('ongeldig'::text, array[4]),
  'niet met een plaatje dat er niet is, dat in een andere bak staat, dat bij een andere prijs hoort, of zonder pad');
select is(pg_temp.mogen(array['public.quiz_stuur(gen_random_uuid(), ''Hoi'')', 'public.quiz_stuur(null, ''Hoi'')']), 'niet-gevonden', 'en niet naar een prijs die niet bestaat');
insert into bewaar values ('bericht', pg_temp.stuurt(E'  Kan het ook op vrijdag?\n'));
select is(pg_temp.gesprek(pg_temp.antwoord('bericht'), 'Wies') || ', ' || pg_temp.prijzen(pg_temp.antwoord('bericht')), 'Fillem (gewonnen) / Fillem Kan het ook op vrijdag?, Wies 1 ingevuld',
  'een gewoon bericht komt van Fillem, en verandert niets aan het kaartje');
select pg_temp.als(1);
select is((select string_agg(concat_ws(' ', b.gebruikersnaam, b.tekst), ' / ') from public.berichten(pg_temp.fil(1, 1)) b where b.kaart is null), 'Kan het ook op vrijdag?',
  'wies leest het in haar gesprek');
select is(pg_temp.ziet() || ', ' || (public.quiz_prijs(pg_temp.fil(1, 1)) ->> 'beelden'), 'niets, []', 'de plaatjes ziet ze nog niet: die zijn niet verstuurd');
insert into bewaar values ('gestuurd', pg_temp.stuurt(null, pg_temp.paden(1, 'a b')));
select is(pg_temp.gesprek(pg_temp.antwoord('gestuurd'), 'Wies') || ', ' || pg_temp.prijzen(pg_temp.antwoord('gestuurd')),
  'Fillem (gewonnen) / Fillem Kan het ook op vrijdag? / Fillem (kaartjes), Wies 1 gestuurd', 'met plaatjes erbij zijn het de kaartjes');
select is(pg_temp.antwoord('gestuurd') #>> '{prijzen,0,berichten,2,tekst}', 'Hier zijn je kaartjes. Veel plezier bij de film!', 'schreef mila er niets bij, dan staat er toch iets');
select is(pg_temp.mogen(array[format('public.quiz_heropen(%L)', pg_temp.prijs(1, 1)), format('public.quiz_doorgeven(%L)', pg_temp.w(1))]), 'te-laat', 'het kaartje weer openzetten of doorgeven kan dan niet meer');
select is(pg_temp.kaartjes(array['{}']::jsonb[]), 'al-ingevuld', 'en iets anders invullen ook niet');

-- ---------- wie een kaartje kan openen ----------
reset role;
create function pg_temp.raakt(opdracht text) returns text language plpgsql as $$ begin execute opdracht; return null; exception when others then return sqlstate; end $$;
create function pg_temp.knoeit() returns void language sql as $$   -- iets toevoegen, hernoemen en weghalen
  select pg_temp.raakt($x$ insert into storage.objects (bucket_id, name) select 'kaartjes', unnest(pg_temp.paden(1, 'vals')) $x$);
  select pg_temp.raakt($x$ update storage.objects set name = name || 'x' where bucket_id = 'kaartjes' $x$);
  select pg_temp.raakt($x$ delete from storage.objects where bucket_id = 'kaartjes' $x$) $$;
create function pg_temp.ziet(n int) returns text language plpgsql as $$   -- na het knoeien. Met execute: anders houdt Postgres 17 na 'set role' het plan van de vorige rol vast
declare r text; begin perform pg_temp.als(n); perform pg_temp.knoeit(); execute 'select pg_temp.ziet()' into r; return r; end $$;
set local role authenticated;
select pg_temp.als(1);
select ok(public.quiz_prijs(pg_temp.fil(1, 1)) @> jsonb_build_object('stand', 'gestuurd', 'gestuurd_op', now(), 'beelden', pg_temp.paden(1, 'a b')), 'wies heeft de kaartjes');
select is(pg_temp.ziet(1), 'a b', 'ze kan openen wat er verstuurd is, en de rest niet');
select is(pg_temp.ziet(2) || ' ' || pg_temp.ziet(6), 'niets niets', 'nummer twee ziet niets, en wie niet meedeed ook niet');
set local role anon;
select is(pg_temp.ziet(1), 'niets', 'zonder account ook niet');
set local role authenticated;
select pg_temp.als(7);
select is(pg_temp.ziet(), 'a b c d e f', 'toevoegen, hernoemen en weghalen lukte niemand van hen');
reset role;
create function pg_temp.aantal() returns text language sql security definer as $$   -- hoeveel berichten staan er in het gesprek met wies, en hoeveel mails over kaartjes?
  select (select count(*) from intern.berichten b where b.gesprek_id = pg_temp.fil(1, 1)) || ' ' || (select count(*) from intern.quiz_mails m where m.quiz_id = pg_temp.w(1) and m.soort = 'kaartjes') $$;
create function pg_temp.zegt(plaatjes text[]) returns text language sql as $$   -- mila stuurt alleen plaatjes: wat leest wies erbij?
  select pg_temp.stuurt(null, plaatjes) #>> '{prijzen,0,berichten,-1,tekst}' $$;
set local role authenticated;
select set_config('kaartje.aantal', pg_temp.aantal(), true);
select from pg_temp.stuurt(null, pg_temp.paden(1, 'a b'));
select is(pg_temp.aantal(), current_setting('kaartje.aantal'), 'tikt mila twee keer op versturen, dan krijgt wies ze toch maar één keer');
select from pg_temp.stuurt('Er is er een bij', pg_temp.paden(1, 'a b c'));
select is(pg_temp.ziet(1), 'a b c', 'stuurt mila later nog een plaatje, dan stuurt ze de vorige mee, en kan wies ze allemaal openen');
select from pg_temp.stuurt('De eerste was de verkeerde', pg_temp.paden(1, 'b c'));
select is(pg_temp.ziet(1), 'b c', 'laat ze er een weg, dan kan wies die niet meer openen');
select set_config('kaartje.voor', pg_temp.aantal(), true);
select is(array[pg_temp.zegt(pg_temp.paden(1, 'a b c')), pg_temp.zegt(pg_temp.paden(1, 'd')), pg_temp.zegt(pg_temp.paden(1, 'd')), pg_temp.zegt(pg_temp.paden(1, 'b c'))],
  array['Hier zijn je kaartjes. Veel plezier bij de film!', 'Hier zijn je nieuwe kaartjes. Gebruik deze, en niet de vorige.', 'Hier zijn je nieuwe kaartjes. Gebruik deze, en niet de vorige.',
    'Hier zijn je nieuwe kaartjes. Gebruik deze, en niet de vorige.'], 'zijn het andere plaatjes en schrijft mila er niets bij, dan staat erbij dat de vorige niet meer gelden');
select is(split_part(pg_temp.aantal(), ' ', 1)::int - split_part(current_setting('kaartje.voor'), ' ', 1)::int, 3, 'ook de nieuwe krijgt wies bij twee tikken één keer');
select set_config('kaartje.aantal', (split_part(current_setting('kaartje.aantal'), ' ', 1)::int + 3)::text || ' 0', true);
select from pg_temp.stuurt('Tot vrijdag!');
select from pg_temp.stuurt(E' Tot vrijdag! ');
select is(split_part(pg_temp.aantal(), ' ', 1)::int - split_part(current_setting('kaartje.aantal'), ' ', 1)::int, 3, 'ook een gewoon bericht komt er bij twee tikken één keer in');
select from pg_temp.stuurt('Veel plezier');
select from pg_temp.stuurt('Tot vrijdag!');
select is(split_part(pg_temp.aantal(), ' ', 1)::int - split_part(current_setting('kaartje.aantal'), ' ', 1)::int, 5, 'later nog eens hetzelfde zeggen mag wel');

-- ---------- doorgeven: de winnaar reageert niet ----------
reset role;
-- Een minuut later geeft mila de kaartjes van week 1 door. → wie ze kreeg (de laatste voorop), of de foutsleutel
create function pg_temp.door() returns text language plpgsql as $$
begin
  perform pg_temp.later('1 minute');
  perform pg_temp.als(7);
  return pg_temp.prijzen(public.quiz_doorgeven(pg_temp.w(1)));
exception when raise_exception then return sqlerrm;
end $$;
create function pg_temp.overzicht() returns jsonb language plpgsql as $$ begin perform pg_temp.als(7); return public.quiz_beheer_week(pg_temp.w(1)); end $$;   -- wat mila ziet
create function pg_temp.slaat_over(n int) returns boolean language plpgsql as $$ begin perform pg_temp.als(n); return public.quiz_stand() #>> '{mij,weer_vanaf}' is not null; end $$;
create function pg_temp.sluit_uit(naam text) returns void language plpgsql as $$ begin perform pg_temp.als(7); perform public.quiz_sluit_uit(pg_temp.w(1), naam || '_kaartje', 'Twee accounts'); end $$;
create function pg_temp.toch_weer(naam text) returns void language plpgsql as $$ begin perform pg_temp.als(7); perform public.quiz_sluit_uit(pg_temp.w(1), naam || '_kaartje'); end $$;
create function pg_temp.schors(n int) returns void language sql security definer as $$ insert into intern.geschorst (user_id) values (pg_temp.nr(n)) $$;
create function pg_temp.kiest(dagen int, n int default 1) returns void language plpgsql as $$   -- wies vult het kaartje in, voor zo veel dagen vooruit
begin perform pg_temp.als(n); perform pg_temp.vul(pg_temp.prijs(1, n), jsonb_build_object('dag', pg_temp.vandaag() + dagen)); end $$;
create function pg_temp.weer_open(n int default 1) returns void language plpgsql as $$ begin perform pg_temp.als(7); perform public.quiz_heropen(pg_temp.prijs(1, n)); end $$;
set local role authenticated;
select pg_temp.als(7);
select is(pg_temp.mogen(array['public.quiz_doorgeven(gen_random_uuid())', 'public.quiz_doorgeven(null)']), 'niet-gevonden', 'een week die niet bestaat');
select pg_temp.opnieuw();
select pg_temp.later('9 days');
select is(pg_temp.door(), 'Tobi 2 invullen, Wies 1 voorbij', 'na zeven dagen stilte gaan de kaartjes naar nummer twee');
select is(pg_temp.door(), 'te-vroeg', 'meteen nog eens doorgeven kan niet');
select is(array[pg_temp.slaat_over(1), pg_temp.slaat_over(2)], array[true, false], 'alleen wie won, slaat de volgende quiz over: tobi niet');
select pg_temp.als(2);
select ok(public.quiz_prijs(pg_temp.fil(1, 2)) @> jsonb_build_object('stand', 'invullen', 'plek', 2, 'tot', pg_temp.eind(pg_temp.vandaag() + 7), 'film_id', null, 'dag', null),
  'tobi krijgt een leeg kaartje, met zijn eigen zeven dagen');
select is(pg_temp.gesprek(pg_temp.overzicht(), 'Tobi'), 'Fillem (doorgegeven)', 'in zijn eigen gesprek leest hij hoe dat komt');
select matches(pg_temp.gesprek(pg_temp.overzicht(), 'Wies'), '^Fillem \(gewonnen\) / Fillem [^/(]+$', 'en wies leest in het hare dat ze doorgegeven zijn');
select pg_temp.zet(pg_temp.paden(1, 'g'));
select is(array[pg_temp.sturen('Volgende keer beter'), pg_temp.sturen('Alsjeblieft', pg_temp.paden(1, 'g'))], array['ja', 'te-laat'], 'mila kan wies nog wel schrijven, maar geen kaartjes meer sturen');
select pg_temp.als(1);
select is(array[public.quiz_prijs(pg_temp.fil(1, 1)) ->> 'stand', pg_temp.vult(1, pg_temp.prijs(1, 1)), pg_temp.vult(1, pg_temp.prijs(1, 2))], array['voorbij', 'te-laat', 'niet-gevonden'],
  'voor wies is het voorbij: ze vult niets meer in, ook niet bij tobi');
select pg_temp.later('9 days');
select is(pg_temp.door(), 'Juul 3 invullen, Tobi 2 voorbij, Wies 1 voorbij', 'blijft tobi ook stil, dan is nummer drie aan de beurt');
select pg_temp.later('9 days');
select is(pg_temp.door(), 'Siem 4 invullen, Juul 3 voorbij, Tobi 2 voorbij, Wies 1 voorbij', 'en daarna nummer vier');
select pg_temp.later('9 days');
select is(pg_temp.door(), 'niemand', 'roos had niets goed: verder is er niemand meer');
select is(pg_temp.gesprek(pg_temp.overzicht(), 'Siem'), 'Fillem (doorgegeven)', 'siem hoort dan niet dat ze doorgegeven zijn');

-- ---------- doorgeven: de winnaar is uitgesloten of geschorst ----------
select pg_temp.opnieuw();
select pg_temp.sluit_uit('wies');
select is(pg_temp.door(), 'Tobi 1 invullen, Wies 1 voorbij', 'sluit mila de winnaar uit, dan hoeft ze niet te wachten, en is tobi nummer een');
select is(pg_temp.gesprek(pg_temp.overzicht(), 'Tobi') || ' ' || pg_temp.slaat_over(2), 'Fillem (gewonnen) true', 'hij heeft dan gewoon gewonnen, en slaat de volgende quiz over');
select pg_temp.opnieuw();
select pg_temp.kiest(10);
select pg_temp.sluit_uit('wies');
select is(pg_temp.door(), 'Tobi 1 invullen, Wies 1 voorbij', 'had wies het kaartje al ingevuld, dan maakt dat niet uit');
select is(pg_temp.kan(7, format('public.quiz_heropen(%L)', pg_temp.prijs(1, 1))), 'te-laat', 'en haar kaartje gaat dan niet meer open');
select pg_temp.zet(pg_temp.paden(1, 'h', 2));
select from pg_temp.stuurt('Veel plezier', pg_temp.paden(1, 'h', 2), 2);
select is(pg_temp.ziet(1) || ' ' || pg_temp.ziet(2), 'niets h', 'de kaartjes van tobi kan zij niet openen, en hij wel');
select pg_temp.sluit_uit('tobi');
select is(pg_temp.door(), 'te-laat', 'zijn de kaartjes al verstuurd, dan geef je ze niet meer door, ook niet als je de winnaar uitsluit');
select pg_temp.zet(pg_temp.paden(1, 'y', 2));
select is(pg_temp.kan(7, format('public.quiz_stuur(%L, null, %L::text[])', pg_temp.prijs(1, 2), pg_temp.paden(1, 'y', 2))), 'ja', 'maar klopte er iets niet aan, dan krijgt tobi nog wel andere');
-- mila tikte op versturen, en sloot wies uit terwijl de plaatjes nog onderweg waren
select pg_temp.opnieuw();
select pg_temp.kiest(10);
select pg_temp.zet(pg_temp.paden(1, 'z'));
select is(pg_temp.sturen(null, pg_temp.paden(1, 'z')), 'ja', 'de kaartjes staan klaar voor wies');
select pg_temp.sluit_uit('wies');
select is(array[pg_temp.sturen(null, pg_temp.paden(1, 'z')), pg_temp.sturen('Jammer!'), pg_temp.ziet(1)], array['te-laat', 'ja', 'niets'],
  'is ze intussen uitgesloten, dan krijgt ze die niet meer; een bericht kan nog wel');
select pg_temp.toch_weer('wies');
select pg_temp.schors(1);
select is(pg_temp.sturen(null, pg_temp.paden(1, 'z')), 'te-laat', 'en als ze intussen is geschorst ook niet');
select pg_temp.opnieuw();
select pg_temp.schors(1);
select is(pg_temp.door(), 'Tobi 2 invullen, Wies 1 voorbij', 'is de winnaar geschorst, dan hoeft mila ook niet te wachten');
select is(pg_temp.gesprek(pg_temp.overzicht(), 'Tobi') || ' ' || pg_temp.slaat_over(2), 'Fillem (doorgegeven) false', 'tobi blijft dan nummer twee, en slaat niets over');
select pg_temp.sluit_uit('wies');
select pg_temp.schors(2);
select is(pg_temp.door(), 'Juul 2 invullen, Tobi 2 voorbij, Wies 1 voorbij', 'wordt tobi ook geschorst, dan krijgt juul ze');
select is(pg_temp.slaat_over(3), false, 'zij is dan nummer twee, en slaat dus niets over');

select pg_temp.opnieuw();
select pg_temp.sluit_uit('wies');
select is(array[pg_temp.vult(1, pg_temp.prijs(1, 1)), public.quiz_prijs(pg_temp.fil(1, 1)) ->> 'stand', public.quiz_stand() #>> '{prijs,stand}'], array['te-laat', 'voorbij', 'voorbij'],
  'zolang ze niet zijn doorgegeven, is het kaartje van een uitgesloten winnaar ook al voorbij');
select pg_temp.opnieuw();
select pg_temp.kiest(10);
select pg_temp.schors(1);
select is(pg_temp.prijzen(pg_temp.overzicht()), 'Wies 1 voorbij', 'van een geschorste winnaar ook, ingevuld of niet');
reset role;
delete from intern.geschorst where user_id = pg_temp.nr(1);
set local role authenticated;
select is(pg_temp.prijzen(pg_temp.overzicht()), 'Wies 1 ingevuld', 'gaat de schorsing eraf, dan is het weer zoals het was');

-- ---------- na zeven dagen toch weer open ----------
select pg_temp.opnieuw();
select pg_temp.later('9 days');
select is(pg_temp.kan(7, format('public.quiz_heropen(%L)', pg_temp.prijs(1, 1))), 'ja', 'reageerde wies te laat, dan kan mila het kaartje ook weer openzetten');
select pg_temp.weer_open();
select pg_temp.als(1);
select ok(public.quiz_prijs(pg_temp.fil(1, 1)) @> jsonb_build_object('stand', 'invullen', 'tot', pg_temp.eind(pg_temp.vandaag() + 3)), 'met drie dagen de tijd');
select is(pg_temp.door(), 'te-vroeg', 'en dan gaan de kaartjes nog niet naar een ander');

-- ---------- doorgeven: wie aan de beurt is ----------
select pg_temp.opnieuw();
select pg_temp.schors(2);
select pg_temp.later('9 days');
select is(pg_temp.door(), 'Juul 3 invullen, Wies 1 voorbij', 'is nummer twee geschorst, dan is nummer drie aan de beurt');
select pg_temp.opnieuw();
select pg_temp.sluit_uit('tobi');
select pg_temp.later('9 days');
select is(pg_temp.door(), 'Juul 2 invullen, Wies 1 voorbij', 'is nummer twee uitgesloten, dan is juul nummer twee');
select pg_temp.opnieuw();
select pg_temp.kiest(10);
select pg_temp.weer_open();
select pg_temp.later('9 days');
select is(pg_temp.door(), 'Tobi 2 invullen, Wies 1 voorbij', 'vulde wies het kaartje in, maar niet opnieuw toen het weer openstond, dan kan het ook');
select pg_temp.opnieuw('{4,0,0,0,0}');
select pg_temp.later('9 days');
select is(array[pg_temp.door(), pg_temp.prijzen(pg_temp.overzicht())], array['niemand', 'Wies 1 voorbij'], 'had alleen de winnaar punten, dan is er niemand om ze aan te geven');
select pg_temp.opnieuw('{0,0,0,0,0}');
select is(array[pg_temp.prijzen(pg_temp.overzicht()), pg_temp.door()], array['geen', 'niemand'], 'had niemand iets goed, dan is er geen winnaar en valt er niets door te geven');

-- ---------- plaatjes die weg mogen ----------
reset role;
create function pg_temp.oud(hoelang interval) returns void language sql security definer as $$ update storage.objects set created_at = now() - hoelang where bucket_id = 'kaartjes' and name like '%/proef-%' $$;
create function pg_temp.mag_weg() returns text language sql stable as $$
  select coalesce(string_agg(pg_temp.naam(l.pad), ' ' order by pg_temp.naam(l.pad)), 'niets') from public.kaartjes_weg_lijst() l $$;
create function pg_temp.verzoek(nummer bigint) returns text language sql as $$   -- wie wordt er gebeld, en met welke opdracht?
  select concat_ws(' ', r.method, r.url, convert_from(r.body, 'UTF8')::jsonb) from net.http_request_queue r where r.id = nummer $$;
select pg_temp.opnieuw();
select pg_temp.zet(pg_temp.paden(1, 'i j k'));
select from pg_temp.stuurt(null, pg_temp.paden(1, 'i j'));
insert into intern.instellingen (sleutel, waarde) values ('project_url', 'https://voorbeeld.supabase.co');
select pg_temp.oud('23 hours 59 minutes');
set local role service_role;
select is(pg_temp.mag_weg(), 'niets', 'de eerste dag blijft elk plaatje staan');
reset role;
select is(intern.ontdek_ruim_op(), null, 'dan wordt er ook niet gebeld');
select pg_temp.oud('1 day 1 minute');
set local role service_role;
select is(pg_temp.mag_weg(), 'a b c d e f g h k y z', 'daarna mag weg wat nergens meer bij hoort; wat wies kreeg, blijft');
reset role;
select is(pg_temp.verzoek(intern.ontdek_ruim_op()), 'POST https://voorbeeld.supabase.co/functions/v1/ontdek-opruimen {}', 'en wordt de functie gebeld die ze weghaalt');
delete from intern.instellingen where sleutel = 'project_url';
select is(intern.ontdek_ruim_op(), null, 'zolang het adres niet bekend is, wordt er niet gebeld');

-- ---------- de mails: de winnaar doet niets ----------
-- De server haalt de mails op en vinkt ze af. → wat er de deur uit ging: 'gewonnen wies' aan een speler, 'ingevuld' aan de beheerder
create function pg_temp.post() returns text language plpgsql security definer as $$
declare
  j jsonb := public.quiz_mail_claim();
begin
  perform public.quiz_mail_klaar(array(select (x ->> 'id')::uuid from jsonb_array_elements(j) x));
  return coalesce((select string_agg(concat_ws(' ', x ->> 'soort', split_part(x ->> 'aan', '@', 1)), ', ' order by x ->> 'soort', x ->> 'aan') from jsonb_array_elements(j) x), 'niets');
end $$;
-- Zo veel later zet de taak klaar wat er gemaild moet worden. → wat er dan de deur uit gaat
create function pg_temp.na(hoelang interval) returns text language plpgsql security definer as $$
begin
  perform pg_temp.later(hoelang);
  perform intern.quiz_herinner();
  return pg_temp.post();
end $$;
set local role authenticated;
select pg_temp.opnieuw();
select is(array[pg_temp.na('0'), pg_temp.na('5 minutes')], array['gewonnen wies', 'niets'], 'wies wint: één mail');
select is(array[pg_temp.na('2 days 23 hours 50 minutes'), pg_temp.na('10 minutes'), pg_temp.na('1 day')], array['niets', 'herinnering wies', 'niets'], 'na drie dagen stilte één herinnering');
select is(array[pg_temp.na('2 days'), pg_temp.na('3 days'), pg_temp.na('1 day')], array['niets', 'geen-reactie', 'niets'], 'na zeven dagen hoort de beheerder het, één keer');
select from pg_temp.door();
select is(array[pg_temp.na('1 minute'), pg_temp.na('2 days'), pg_temp.na('2 days'), pg_temp.na('5 days'), pg_temp.na('1 day')], array['gewonnen tobi', 'niets', 'herinnering tobi', 'geen-reactie', 'niets'],
  'krijgt tobi ze, dan begint het voor hem opnieuw, en hoort wies niets meer');
select pg_temp.opnieuw();
select pg_temp.sluit_uit('wies');
select is(array[pg_temp.na('0'), pg_temp.na('4 days')], array['niets', 'niets'], 'is de winnaar uitgesloten voordat de mail weg is, dan hoort wies niet meer dat ze kaartjes krijgt, en ook later niet');
select pg_temp.opnieuw();
select from pg_temp.na('0');
select pg_temp.later('8 days');
select pg_temp.sluit_uit('wies');
select is(pg_temp.door() || ', ' || pg_temp.post(), 'Tobi 1 invullen, Wies 1 voorbij, gewonnen tobi', 'gaat de prijs meteen door naar tobi, dan krijgt alleen hij de mail');
select pg_temp.opnieuw();
select is(array[pg_temp.na('0'), pg_temp.na('4 days')], array['gewonnen wies', 'herinnering wies'], 'wies kreeg de herinnering al');
select pg_temp.sluit_uit('wies');
select is(pg_temp.na('1 day'), 'niets', 'en dan sluit mila haar uit');
select pg_temp.toch_weer('wies');
select is(array[pg_temp.na('0'), pg_temp.na('3 days'), pg_temp.na('1 day')], array['herinnering wies', 'niets', 'geen-reactie'], 'mag ze toch weer meedoen, dan krijgt ze opnieuw de herinnering, en drie dagen');
select pg_temp.opnieuw('{4,0,0,0,0}');
select is(array[pg_temp.na('0'), pg_temp.na('4 days'), pg_temp.na('4 days')], array['gewonnen wies', 'herinnering wies', 'niets'],
  'blijft de winnaar stil en haalde verder niemand punten, dan komt er geen mail dat mila de kaartjes kan doorgeven');

select pg_temp.opnieuw();
select pg_temp.later('9 days');
select from pg_temp.na('0');
select pg_temp.weer_open();
select is(array[pg_temp.na('0'), pg_temp.na('3 days'), pg_temp.na('1 day'), pg_temp.na('1 day')], array['herinnering wies', 'niets', 'geen-reactie', 'niets'],
  'zet mila het kaartje na zeven dagen weer open, dan hoort wies dat. Blijft ze stil, dan hoort de beheerder dat nog eens');

-- ---------- de mails: het kaartje is ingevuld ----------
select pg_temp.opnieuw();
select from pg_temp.na('1 day');
select pg_temp.kiest(10);
select is(array[pg_temp.na('0'), pg_temp.na('5 minutes')], array['ingevuld', 'niets'], 'wies vult het kaartje in: één mail aan de beheerder');
select is(array[pg_temp.na('7 days'), pg_temp.na('1 day'), pg_temp.na('1 day')], array['niets', 'kopen', 'niets'], 'twee dagen voor de gekozen dag nog niets gestuurd: één mail, en wies hoort niets');
select pg_temp.weer_open();
select pg_temp.kiest(3);
select is(array[pg_temp.na('0'), pg_temp.na('1 day')], array['ingevuld', 'kopen'], 'kiest wies daarna een andere dag, dan komen ze allebei nog eens');
select from pg_temp.stuurt('Bijna geregeld');
select is(pg_temp.na('0'), 'niets', 'over een gewoon bericht van Fillem gaat geen mail');
select pg_temp.zet(pg_temp.paden(1, 'l'));
select from pg_temp.stuurt(null, pg_temp.paden(1, 'l'));
select is(array[pg_temp.na('0'), pg_temp.na('1 day')], array['kaartjes wies', 'niets'], 'staan de kaartjes klaar, dan hoort wies dat');
select pg_temp.opnieuw();
select pg_temp.kiest(5);
select pg_temp.zet(pg_temp.paden(1, 'm'));
select from pg_temp.stuurt(null, pg_temp.paden(1, 'm'));
select is(array[pg_temp.na('0'), pg_temp.na('4 days')], array['ingevuld, kaartjes wies', 'niets'], 'zijn ze op tijd gestuurd, dan komt er geen mail dat mila ze nog moet kopen');
select pg_temp.opnieuw();
select pg_temp.kiest(5);
select from pg_temp.na('0');
select pg_temp.schors(1);
select is(pg_temp.na('4 days'), 'niets', 'is wies intussen geschorst, dan komt er ook geen mail dat mila de kaartjes moet kopen');
select pg_temp.opnieuw();
select pg_temp.kiest(5);
select from pg_temp.na('0');
select pg_temp.weer_open();
select is(array[pg_temp.na('0'), pg_temp.na('1 day')], array['herinnering wies', 'niets'], 'zet mila een ingevuld kaartje weer open, dan hoort wies dat meteen, en maar één keer');
select pg_temp.opnieuw();
select pg_temp.kiest(5);
select pg_temp.weer_open();
select pg_temp.kiest(5);
select is(pg_temp.post(), 'ingevuld', 'vult wies het opnieuw in voordat de eerste mail weg is, dan blijft het bij één. En ze hoeft niet meer te horen dat ze het moet invullen');

-- ---------- de mails: films en vragen klaarzetten ----------
reset role;
-- Een quiz die over zo veel tijd begint, met zo veel vragen klaar. → de mails van nu, en die van vijf minuten later
create function pg_temp.nog(voor_de_start interval, vragen int, films bigint[] default '{}', afgezegd text default null) returns text language plpgsql security definer as $$
begin
  perform pg_temp.leeg();
  insert into intern.quizzen (id, maandag, genre, films, open_op, dicht_op, films_op, start_op, uitslag_op, sluit_op, besloten_op, aanmeldingen, afgezegd_op, afgezegd_om)
  select pg_temp.w(1), '2097-01-07', 'horror', nog.films, s - interval '79 hours', s - interval '68 hours 1 minute', s - interval '56 hours', s, s + interval '16 hours', s + interval '27 hours 59 minutes',
    now(), 9, case when afgezegd is not null then now() end, afgezegd from (select now() + voor_de_start as s) x;
  insert into intern.quiz_vragen (quiz_id, nr, vraag, antwoorden, goed) select pg_temp.w(1), v, 'Vraag ' || v || '?', array['a', 'b', 'c', 'd'], 1 from generate_series(1, vragen) v;
  return pg_temp.na('0') || ' / ' || pg_temp.na('5 minutes');
end $$;
set local role authenticated;
select is(array[pg_temp.nog('70 hours', 0), pg_temp.nog('59 hours', 0), pg_temp.nog('59 hours', 0, '{1,2,3,4,5}')], array['niets / niets', 'films / niets', 'niets / niets'],
  'de films: zondagavond nog niets, maandagochtend één mail, tenzij ze er al staan');
select is(pg_temp.nog('59 hours', 0, '{1,2,3,4}'), 'films / niets', 'er horen er minstens vijf te staan');
select is(array[pg_temp.nog('23 hours', 0, '{1,2,3,4,5}'), pg_temp.nog('11 hours', 14, '{1,2,3,4,5}'), pg_temp.nog('11 hours', 15, '{1,2,3,4,5}')], array['niets / niets', 'vragen / niets', 'niets / niets'],
  'de vragen: dinsdagavond nog niets, woensdagochtend één mail als er nog maar 14 zijn');
select is(pg_temp.nog('11 hours', 0), 'films, vragen / niets', 'staat er woensdagochtend nog helemaal niets, dan komen ze allebei');
select is(array[pg_temp.nog('1 hour 6 minutes', 14, '{1,2,3,4,5}'), pg_temp.nog('1 hour', 14, '{1,2,3,4,5}')], array['vragen / niets', 'niets / niets'], 'vanaf 19:00 is het voor de vragen te laat');
select is(pg_temp.nog('0', 15), 'niets / niets', 'en vanaf de start voor de films');
select is(array[pg_temp.nog('59 hours', 0, '{}', 'zelf'), pg_temp.nog('11 hours', 0, '{}', 'te-weinig')], array['niets / niets', 'niets / niets'], 'voor een quiz die niet doorgaat, hoeft er niets klaar te staan');
reset role;
create function pg_temp.schuift(hoelang interval) returns void language sql security definer as $$   -- de beheerder zet week 1 zo veel later
  update intern.quizzen q set open_op = q.open_op + hoelang, dicht_op = q.dicht_op + hoelang, films_op = q.films_op + hoelang, start_op = q.start_op + hoelang, uitslag_op = q.uitslag_op + hoelang,
    sluit_op = q.sluit_op + hoelang where q.id = pg_temp.w(1) $$;
set local role authenticated;
select is(pg_temp.nog('11 hours', 0), 'films, vragen / niets', 'het is woensdagochtend, en er staat niets klaar');
select pg_temp.schuift('7 days');
select is(array[pg_temp.na('0'), pg_temp.na('5 days 1 hour'), pg_temp.na('2 days')], array['niets', 'films', 'vragen'], 'gaat hij een week later, dan hoort de beheerder het die week gewoon weer');
select is(pg_temp.nog('11 hours', 15, '{1,2,3,4,5}') || ', ' || pg_temp.door(), 'niets / niets, te-vroeg', 'zolang er geen uitslag is, valt er ook niets door te geven');
reset role;
create function pg_temp.gezien(n int) returns text language sql security definer as $$   -- hij is verzet, en de spelers zagen de eerste n vragen al. → de mails van nu
  update intern.quiz_vragen set geschrapt_op = case when nr <= n then now() end where quiz_id = pg_temp.w(1);
  select pg_temp.na('0') $$;
set local role authenticated;
select is(array[pg_temp.nog('13 hours', 15, '{1,2,3,4,5}'), pg_temp.gezien(4), pg_temp.na('1 hour'), pg_temp.na('5 minutes')], array['niets / niets', 'niets', 'vragen-gezien', 'niets'],
  'staan er 15 vragen, maar tellen er vier niet meer mee omdat de spelers ze al zagen, dan komt daar die ochtend ook een mail over');
select is(pg_temp.nog('11 hours', 15, '{1,2,3,4,5}') || ', ' || pg_temp.gezien(15), 'niets / niets, vragen-gezien', 'en ook als ze ze allemaal al zagen');

-- ---------- de mails: de winnaar schrijft iets ----------
reset role;
create function pg_temp.schrijft(n int) returns text language plpgsql as $$   -- een minuut later, in het eigen gesprek met Fillem. → de mails die dan de deur uit gaan
begin
  perform pg_temp.later('1 minute');
  perform pg_temp.als(n);
  perform public.stuur(gen_random_uuid(), pg_temp.fil(1, n), 'Mag het ook op zondag?');
  return pg_temp.post();
end $$;
create function pg_temp.mila_antwoordt() returns void language sql as $$ select pg_temp.later('1 minute'); select pg_temp.stuurt('Dat mag') $$;
create function pg_temp.storing() returns int language plpgsql security definer as $$   -- de maildienst doet het niet: ophalen lukt, afvinken niet. → hoe vaak de server het probeert
begin
  for i in 0 .. 99 loop
    if public.quiz_mail_claim() = '[]' then return i; end if;
    perform pg_temp.later('11 minutes');
  end loop;
end $$;
set local role authenticated;
select pg_temp.opnieuw();
select from pg_temp.post();
select is(array[pg_temp.schrijft(1), pg_temp.schrijft(1)], array['schreef', 'niets'], 'schrijft wies iets, dan krijgt de beheerder één mail, ook als ze daarna nog iets schrijft');
select pg_temp.mila_antwoordt();
select is(array[pg_temp.schrijft(1), pg_temp.schrijft(1)], array['schreef', 'niets'], 'heeft mila geantwoord, dan komt er bij het volgende bericht weer een');
select pg_temp.later('8 days');
select is(array[pg_temp.schrijft(1), pg_temp.schrijft(1)], array['schreef', 'niets'], 'antwoordt mila niet, dan hoort ze het toch als wies een week later weer iets schrijft: misschien werkt een kaartje niet');
select pg_temp.opnieuw();
select from pg_temp.post();
select is(array[pg_temp.schrijft(1), pg_temp.na('20 minutes'), pg_temp.schrijft(1), pg_temp.na('8 minutes'), pg_temp.na('1 minute'), pg_temp.na('5 minutes'), pg_temp.na('2 days')],
  array['schreef', 'niets', 'niets', 'niets', 'schreef', 'niets', 'niets'], 'schrijft wies binnen een halfuur nog iets, dan komt daar na dat halfuur alsnog een mail over, één keer');
select is(array[pg_temp.schrijft(1), pg_temp.na('10 minutes'), pg_temp.schrijft(1), pg_temp.schrijft(1), pg_temp.na('20 minutes'), pg_temp.na('10 minutes'), pg_temp.schrijft(1), pg_temp.na('20 minutes')],
  array['schreef', 'niets', 'niets', 'niets', 'schreef', 'niets', 'niets', 'schreef'], 'en blijft ze schrijven, dan is het hooguit één mail per halfuur');
select is(array[pg_temp.na('1 minute'), pg_temp.schrijft(1)], array['niets', 'niets'], 'nog een bericht');
select pg_temp.mila_antwoordt();
select is(pg_temp.na('1 hour'), 'niets', 'antwoordde mila intussen, dan las ze het al, en komt die mail niet meer');
select pg_temp.opnieuw();
select is(pg_temp.storing(), 8, 'doet de maildienst het niet, dan probeert de server het eerst acht keer, om de tien minuten');
select pg_temp.als(1);
select from public.stuur(gen_random_uuid(), pg_temp.fil(1, 1), 'Is er nog plek?');
select from pg_temp.storing();
select pg_temp.mila_antwoordt();
select is(pg_temp.schrijft(1), 'schreef', 'ging een mail over een bericht zo verloren, dan komt er na het antwoord van mila bij het volgende bericht weer een');
select pg_temp.kiest(10);
select from pg_temp.storing();
select pg_temp.weer_open();
select pg_temp.kiest(20);
select is(pg_temp.post(), 'ingevuld', 'en ging de mail over het kaartje verloren, dan komt er een nieuwe als wies het opnieuw invult');
select pg_temp.opnieuw();
select pg_temp.later('9 days');
select from pg_temp.door();
select from pg_temp.post();
select is(array[pg_temp.schrijft(1), pg_temp.schrijft(2)], array['schreef', 'schreef'], 'schrijft wies nog iets nadat de kaartjes zijn doorgegeven, dan komt er over tobi evengoed een mail');

-- ---------- de mails ophalen en afvinken ----------
reset role;
create function pg_temp.haal(hoelang interval) returns text language plpgsql as $$   -- zo veel later haalt de server op wat er ligt
begin
  perform pg_temp.later(hoelang);
  return coalesce((select string_agg(x ->> 'soort', ' ') from jsonb_array_elements(public.quiz_mail_claim()) x), 'niets');
end $$;
select pg_temp.opnieuw();
set local role service_role;
insert into bewaar values ('aan wies', public.quiz_mail_claim());
select is(pg_temp.antwoord('aan wies') #- '{0,id}', jsonb_build_array(jsonb_build_object('soort', 'gewonnen', 'voor', 'speler', 'aan', 'wies@kaartje.test.invalid', 'genre', 'horror',
    'films_op', now() - interval '3 days', 'start_op', now() - interval '16 hours', 'aanmeldingen', 5, 'tot', pg_temp.eind(pg_temp.vandaag() + 7), 'dag', null)),
  'de server krijgt het adres van wies, welke quiz het was, en tot wanneer ze kan invullen');
select is(array[pg_temp.haal('0'), pg_temp.haal('9 minutes 59 seconds'), pg_temp.haal('2 seconds')], array['niets', 'niets', 'gewonnen'], 'binnen tien minuten krijgt hij dezelfde niet nog eens, daarna wel');
select is(array[public.quiz_mail_klaar(array[gen_random_uuid()]), public.quiz_mail_klaar('{}'), public.quiz_mail_klaar(null)], array[0, 0, 0], 'een mail die niet bestaat, valt niet af te vinken');
select is(public.quiz_mail_klaar(array_fill((pg_temp.antwoord('aan wies') #>> '{0,id}')::uuid, array[2])), 1, 'na het versturen vinkt hij hem af');
select is(array[public.quiz_mail_klaar(array[(pg_temp.antwoord('aan wies') #>> '{0,id}')::uuid])::text, pg_temp.haal('1 hour')], array['0', 'niets'], 'dat kan één keer, en dan komt hij niet meer terug');
reset role;
select pg_temp.opnieuw();
select pg_temp.later('9 days');
select from pg_temp.door();
create function pg_temp.opgehaald() returns jsonb language sql as $$   -- per soort wat de server erbij krijgt
  select jsonb_object_agg(x ->> 'soort', x - array['id', 'soort', 'genre', 'films_op', 'start_op', 'aanmeldingen']) from jsonb_array_elements(public.quiz_mail_claim()) x $$;
set local role service_role;
select is(pg_temp.opgehaald(), jsonb_build_object('gewonnen', jsonb_build_object('voor', 'speler', 'aan', 'tobi@kaartje.test.invalid', 'tot', pg_temp.eind(pg_temp.vandaag() + 7), 'dag', null)),
  'na het doorgeven gaat het over het kaartje van tobi');
reset role;
select pg_temp.kiest(12, 2);
set local role service_role;
select is(pg_temp.opgehaald(), jsonb_build_object('ingevuld', jsonb_build_object('voor', 'beheerder', 'aan', null, 'tot', pg_temp.eind(pg_temp.vandaag() + 7), 'dag', pg_temp.vandaag() + 12)),
  'ook in de mail aan de beheerder; daar staat geen adres bij');
reset role;
select pg_temp.opnieuw();
select is(pg_temp.haal('2 days 23 hours 59 minutes'), 'gewonnen', 'een mail van bijna drie dagen oud gaat nog weg');
select pg_temp.opnieuw();
select is(pg_temp.haal('3 days 1 minute'), 'niets', 'daarna is het geen nieuws meer');
select pg_temp.opnieuw();
select pg_temp.storing();
select is(array[pg_temp.haal('1 hour 48 minutes'), pg_temp.haal('2 minutes'), pg_temp.haal('1 hour 59 minutes'), pg_temp.haal('2 minutes')], array['niets', 'gewonnen', 'niets', 'gewonnen'],
  'doet de maildienst het na acht keer nog niet, dan probeert de server het elke twee uur');
select is(pg_temp.haal('3 days'), 'niets', 'ook dat houdt na drie dagen op');

-- ---------- de mailfunctie bellen ----------
select pg_temp.opnieuw();
select is(intern.quiz_mail_bel(), null, 'er ligt een mail, maar zolang het adres niet bekend is, wordt er niet gebeld');
insert into intern.instellingen (sleutel, waarde) values ('project_url', 'https://voorbeeld.supabase.co');
select is(pg_temp.verzoek(intern.quiz_mail_bel()), 'POST https://voorbeeld.supabase.co/functions/v1/meldingen-mail {"quiz": true}', 'daarna wel, en de functie weet dat het om de quiz gaat');
select from pg_temp.haal('0');
select is(intern.quiz_mail_bel(), null, 'is de functie er al mee bezig, dan niet nog eens');
select pg_temp.later('11 minutes');
select isnt(intern.quiz_mail_bel(), null, 'lukte het niet, dan na tien minuten weer');
select from pg_temp.post();
select pg_temp.later('11 minutes');
select is(intern.quiz_mail_bel(), null, 'en is alles verstuurd, dan niet meer');

-- ---------- twee keer kaartjes te goed ----------
-- wies wint week 1 en blijft stil, tobi wint week 2, en daarna krijgt hij die van week 1 er ook nog bij
create function pg_temp.te_goed(n int) returns text language plpgsql as $$   -- over welke kaartjes gaat de quizpagina bij deze speler, en met welke plek kreeg hij ze?
begin
  perform pg_temp.als(n);
  return (select 'week ' || q || ' ' || (s ->> 'stand') || ', plek ' || (s ->> 'plek') from generate_series(1, 2) q, lateral (select public.quiz_stand() -> 'prijs' as s) x where pg_temp.prijs(q, n)::text = s ->> 'id');
end $$;
select pg_temp.opnieuw();
select pg_temp.later('9 days');
select pg_temp.week(2, '{0,4,3,2,1}');
select from pg_temp.door();
select pg_temp.tot(now() + interval '2 days');
select is(pg_temp.te_goed(2), 'week 1 invullen, plek 2', 'tobi ziet eerst de kaartjes die het eerst verlopen');
select pg_temp.tot(now() + interval '20 days');
select is(pg_temp.te_goed(2), 'week 2 invullen, plek 1', 'ook als dat die van zijn eigen week zijn');
select pg_temp.kiest(10, 2);
select is(pg_temp.te_goed(2), 'week 2 invullen, plek 1', 'heeft hij er een ingevuld, dan staat de andere er');
update intern.quiz_prijzen set film_id = 603, bioscoop = 'De Fuik', dag = pg_temp.vandaag() + 9, dagdeel = 'avond', ingevuld_op = now(), created_at = now() - interval '1 minute' where quiz_id = pg_temp.w(2);
select is(pg_temp.te_goed(2), 'week 1 ingevuld, plek 2', 'en zijn ze allebei ingevuld, dan de laatste die hij kreeg');
-- de kaartjes van week 1 zijn zo lang geleden verstuurd, en de dag van de film is over zo veel dagen
create function pg_temp.verstuurd(dagen int, geleden interval) returns text language sql as $$
  update intern.quiz_prijzen set film_id = 603, bioscoop = 'De Fuik', dag = pg_temp.vandaag() + dagen, dagdeel = 'avond', ingevuld_op = now() - geleden, gestuurd_op = now() - geleden, beelden = '{x}' where quiz_id = pg_temp.w(1);
  select pg_temp.te_goed(1) $$;
select pg_temp.opnieuw();
select is(array[pg_temp.verstuurd(0, '9 days'), pg_temp.verstuurd(-1, '9 days'), pg_temp.verstuurd(-1, '6 days')], array['week 1 gestuurd, plek 1', null, 'week 1 gestuurd, plek 1'],
  'dat de kaartjes er zijn, staat er tot en met de dag van de film, en minstens een week');

-- ---------- een account dat weg is ----------
create function pg_temp.won(n int) returns text language plpgsql as $$   -- de plek die deze speler ziet, en of er staat dat hij won
begin
  perform pg_temp.als(n);
  return (select concat_ws(' ', u ->> 'plek', case when (u ->> 'gewonnen')::boolean then 'gewonnen' end) from (select public.quiz_stand() #> '{quiz,uitslag}' as u) x);
end $$;
select pg_temp.opnieuw('{0,0,0,0,0}');
select is(array[pg_temp.won(1), pg_temp.won(2)], array['1', '2'], 'haalde niemand punten, dan won ook niemand, al staat er iemand bovenaan');
select pg_temp.opnieuw();
select is(array[pg_temp.won(1), pg_temp.won(2)], array['1 gewonnen', '2'], 'wies won, en ziet dat');
delete from auth.users where id = pg_temp.nr(1);
select is(pg_temp.post(), 'niets', 'verwijdert wies haar account, dan krijgt ze ook geen mail meer');
select pg_temp.als(7);
select is(public.quiz_beheer_week(pg_temp.w(1)) #> '{week,prijs}', '{"stand": "voorbij", "wacht": false}', 'bij die week staat dan dat de kaartjes vrij zijn');
select is(array[pg_temp.na('0'), pg_temp.na('1 day')], array['geen-reactie', 'niets'], 'en de beheerder krijgt een mail, één keer');
select is(pg_temp.won(2), '1', 'tobi schuift op naar plek 1, maar won nog niets');
select is(pg_temp.door(), 'Tobi 1 invullen', 'mila kan de kaartjes meteen doorgeven, en tobi is dan nummer een');
select is(pg_temp.won(2), '1 gewonnen', 'dan won hij wel');
select pg_temp.zet(pg_temp.paden(1, 'n', 2));
select from pg_temp.stuurt(null, pg_temp.paden(1, 'n', 2), 2);
select pg_temp.oud('1 day 1 minute');
select is(pg_temp.mag_weg(), 'a b c d e f g h i j k l m y z', 'tobi heeft zijn kaartjes, en die blijven staan');
delete from auth.users where id = pg_temp.nr(2);
select is(pg_temp.mag_weg(), 'a b c d e f g h i j k l m n y z', 'verwijdert hij ook zijn account, dan mogen ze weg');
select is(array[pg_temp.door(), pg_temp.na('0'), pg_temp.overzicht() #>> '{week,prijs}'], array['te-laat', 'niets', null], 'maar de kaartjes zijn dan al op: er valt niets meer door te geven');
select is(pg_temp.won(3), '1', 'juul staat nu bovenaan, maar leest niet dat ze won: ze krijgt geen kaartjes');
insert into intern.instellingen (sleutel, waarde) values ('quiz_minimum', '3') on conflict (sleutel) do update set waarde = excluded.waarde;   -- er zijn er nog maar drie
select pg_temp.opnieuw('{0,0,3,2,1}');
select from pg_temp.na('0');
select is(pg_temp.na('8 days'), 'geen-reactie', 'juul wint en blijft stil: de beheerder krijgt een mail');
select is(array[pg_temp.door(), pg_temp.na('0')], array['Siem 2 invullen, Juul 1 voorbij', 'gewonnen siem'], 'de kaartjes gaan naar siem');
delete from auth.users where id = pg_temp.nr(4);
select is(array[pg_temp.na('0'), pg_temp.na('1 day')], array['geen-reactie', 'niets'], 'verwijdert siem zijn account, dan hoort de beheerder dat ook, al kreeg hij over deze week al een mail');
update intern.instellingen set waarde = '2' where sleutel = 'quiz_minimum';   -- en nu nog maar twee
select pg_temp.opnieuw('{0,0,3,0,1}');
select from pg_temp.na('0');
select is(pg_temp.na('8 days'), 'geen-reactie', 'juul wint weer, en is weer stil');
select from pg_temp.weer_open(3);
delete from auth.users where id = pg_temp.nr(3);
select is(array[pg_temp.na('0'), pg_temp.na('1 day')], array['geen-reactie', 'niets'], 'kreeg ze meer tijd en verwijdert ze dan haar account, dan hoort de beheerder dat de kaartjes vrij zijn');

select * from finish();
rollback;
