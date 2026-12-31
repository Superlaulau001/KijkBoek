-- pgTAP-tests voor migratie 29 (melden, beheer en namen): je voordoen als de app, onzichtbare namen, een grove gebruikersnaam die toch te
-- verbergen is, de juiste persoon bij een groepsnaam, privé tekst bij de beheerder, opnieuw melden, wat er in je download staat, een
-- naamgever die weggaat, het opruimen en de rechten.
-- Accounts: 1 anna, 2 bob, 3 carla, 4 dirk en 5 els (gewone mensen, elkaars vrienden), 6 finn (beheerder), 7 klootzak (bestond al).
-- Draaien: node tools/db-lokaal.mjs <map> melden_en; na akkoord npm run db:test. Eén transactie met rollback.
begin;
create extension if not exists pgtap with schema extensions;
select plan(71);

create function pg_temp.nr(n int) returns uuid language sql immutable as $$ select ('a0000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.als(n int) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', pg_temp.nr(n), 'role', 'authenticated')::text, true) $$;
create function pg_temp.groep() returns uuid language sql immutable as $$ select 'b0000000-0000-4000-8000-000000000001'::uuid $$;
insert into auth.users (id, email) select pg_temp.nr(n), 'm' || n || '@test.invalid' from generate_series(1, 7) n;
insert into public.profielen (user_id, gebruikersnaam, weergavenaam, code, created_at)
select pg_temp.nr(n::int), case when naam = 'klootzak' then naam else naam || '_meld' end, case when naam = 'klootzak' then 'Klaas' else initcap(naam) end,
  'mmmm555' || substr('abcdefg', n::int, 1), now() - interval '30 days'
from unnest(array['anna', 'bob', 'carla', 'dirk', 'els', 'finn', 'klootzak']) with ordinality x(naam, n);
insert into public.vriendschappen (a, b, aangevraagd_door, status, geaccepteerd_at)
select pg_temp.nr(x), pg_temp.nr(y), pg_temp.nr(x), 'vrienden', now() from generate_series(1, 5) x, generate_series(1, 5) y where x < y;
insert into intern.beheerders (user_id) values (pg_temp.nr(6));

-- ---------- rechten ----------
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'intern' and p.proname in ('nette_naam', 'naam_gelezen', 'lijkt_op_de_app', 'meld_inhoud', 'melding_zonder_persoon')
    and not has_function_privilege('anon', p.oid, 'execute') and not has_function_privilege('authenticated', p.oid, 'execute')
    and not has_function_privilege('service_role', p.oid, 'execute')), 5, 'de nieuwe hulpfuncties zijn alleen intern');

-- ---------- gebruikersnaam ----------
set local role authenticated;
select pg_temp.als(1);
select is((select string_agg(n, ' ') from unnest(array['fillem_support', 'fillem_team', 'support_fillem', 'fillemofficial', 'fillem2', 'f1llem', 'fi11em_nl',
  'fillem_fan', 'support_team', 'help_app', 'klantenservice', 'admin_2', 'a_d_m_i_n', 'm_o_d']) n where public.gebruikersnaam_vrij(n) <> 'naam-niet-toegestaan'), null,
  'een gebruikersnaam die van de app lijkt, mag niet');
select is((select string_agg(n, ' ') from unnest(array['klootzak2', 'kut_film', 'kut2', 'die_kut_jan', 'kankerlijer', 'x_hitler_x']) n
  where public.gebruikersnaam_vrij(n) <> 'naam-niet-toegestaan'), null, 'een grove gebruikersnaam ook niet, ook niet uit de gewone lijst');
select is((select string_agg(n, ' ') from unnest(array['fillemon', 'filmpje', 'willem_film', 'apple_pie', 'team_anna', 'badminton_fan', 'kutsal', 'catering_jan',
  'scunthorpe', 'knikkerbaan', 'film_fan', 'jan1995', 'mo_dijk']) n where public.gebruikersnaam_vrij(n) <> 'ok'), null, 'gewone gebruikersnamen mogen');

select is((select string_agg(n, ' ') from unnest(array['filmquiz', 'film_quiz', 'filmquiz2', 'de_filmquiz', 'filmquiz_nl', 'quizteam', 'quiz_team', 'filmquizteam', 'filmquiz_prijs', 'quizmaster', 'f1lmqu1z', 'fillern']) n where public.gebruikersnaam_vrij(n) <> 'naam-niet-toegestaan'), null,
  'een die van de filmquiz lijkt ook niet: die deelt prijzen uit');
select is((select string_agg(n, ' ') from unnest(array['filmquizzer', 'filmquizfan', 'quizkoning', 'quiz_film']) n where public.gebruikersnaam_vrij(n) <> 'ok'), null, 'wie van quizzen houdt, mag dat laten zien');

-- ---------- weergavenaam ----------
create function pg_temp.naam(n text) returns text language plpgsql as $$
begin
  update public.profielen set weergavenaam = n where user_id = pg_temp.nr(1);
  return (select weergavenaam from public.profielen where user_id = pg_temp.nr(1));
exception when others then return 'fout: ' || sqlerrm;
end $$;
select is((select string_agg(n, ' ') from unnest(array['Fillem', 'FILLEM', 'Fíllem', 'Fillem Support', 'Fillem (beheer)', 'Fi11em', 'Beheerder', 'Support Team',
  'A d m i n', 'Klantenservice', 'TMDB']) n where pg_temp.naam(n) <> 'fout: weergavenaam'), null, 'een weergavenaam die van de app lijkt, mag niet');
select is((select string_agg(n, ' ') from unnest(array['Fillemon', 'Willem', 'Team Anna', 'Apple Martin', 'Mo D.', 'Anna 2', 'Ольга', '李', '👩‍👩‍👧', 'Jan Knikker',
  'De Filmclub']) n where pg_temp.naam(n) <> n), null, 'gewone weergavenamen mogen, ook emoji en andere schriften');
select is((select string_agg(n, ', ') from unnest(array['Filmquiz', 'De Filmquiz', 'Film Quiz', 'FILM-QUIZ', 'Filmquiz Team', 'Filmquiz: horror', 'De Filmquizz', 'Filmquizzz']) n where pg_temp.naam(n) <> 'fout: weergavenaam'), null,
  'de naam van de filmquiz mag ook niet');
select is((select string_agg(n, ', ') from unnest(array['Filmquizzer', 'Filmquizfan', 'Quizkoning', 'Film en quiz']) n where pg_temp.naam(n) <> n), null, 'een naam die erop lijkt wel');
select is((select string_agg(n, ', ') from unnest(array[U&'F\0456llem', U&'Fill\0435m', U&'Fille\043C', U&'\0192illem', U&'F\0131\0142\0142em', U&'Fi\01C0\01C0em', U&'\A730\026A\029F\029F\1D07\1D0D',
    U&'\FF26\FF49\FF4C\FF4C\FF45\FF4D', U&'\+01D405\+01D422\+01D425\+01D425\+01D41E\+01D426', U&'\24BB\24D8\24DB\24DB\24D4\24DC', U&'Fi\2113\2113em', U&'Fil\+0E006Clem', 'FiIlem', 'Fillern', 'Fi||em', 'Fill€m',
    'F-i-l-l-e-m Team', U&'F\0456lmquiz', 'F1lmqu1z', U&'\0410dmin', 'Adm1n', 'Supp0rt', 'He1pdesk', 'B3heerder']) n where pg_temp.naam(n) <> 'fout: weergavenaam'), null,
  'letters en tekens die er alleen op lijken helpen niet: Cyrillisch, breed, in een rondje, een 1 voor een l');
select is((select string_agg(n, ', ') from unnest(array['Quiz', 'De Quiz', 'QUIZ!', 'Quizteam', 'Quiz Team', 'Filmquizteam', 'Filmquizprijs', 'Quizmaster', 'De Quiz Master', 'Quizbeheerder', 'Quiz support', 'Quiz kaartjes',
    'Beheerder van de quiz', 'Het team', 'Team van de app', 'Quizz', 'Quizz Team', 'Quizcrew', 'De quiz-crew', 'Beheerders', 'Moderators', 'Admins', 'Support medewerker', 'Medewerkers van de quiz']) n where pg_temp.naam(n) <> 'fout: weergavenaam'), null, 'wie de quiz maakt, is niet na te doen: er is een prijs');
select is((select string_agg(n, ', ') from unnest(array['Appie', 'Emil', 'Fil Lemmens', 'Phil Lemmens', 'Filemon', 'Bernie', 'Master Yoda', 'Prijsvechter', 'Help me kiezen', 'Ad de Min', 'J. R. Tolkien', 'Quizzer', 'Quizzen!', 'De Quizzers', 'Filmcrew', 'Medewerker Jan', '007', 'K3', 'Se7en',
    U&'\039D\03AF\03BA\03BF\03C2', U&'\0141ukasz', U&'S\00F8ren', U&'Olena \041A\043E\0432\0430\043B\044C\0447\0443\043A']) n where pg_temp.naam(n) <> n), null, 'gewone namen die er een beetje op lijken mogen');
select is(pg_temp.naam(U&'\200B'), 'fout: weergavenaam', 'alleen een onzichtbaar teken: niet');
select is(pg_temp.naam(U&'\2800\2800'), 'fout: weergavenaam', 'lege brailletekens: niet');
select is(pg_temp.naam(U&'\3164'), 'fout: weergavenaam', 'een onzichtbaar Koreaans teken: niet');
select is(pg_temp.naam('   '), 'fout: weergavenaam', 'alleen spaties: niet');
select is(pg_temp.naam(U&' \202Emellif\202C '), 'mellif', 'tekens die de leesrichting omdraaien gaan eruit');
select is(pg_temp.naam(U&'Fil\200Blem'), 'fout: weergavenaam', 'een onzichtbaar teken midden in de naam helpt niet');
select is(pg_temp.naam(U&'Kut\0301'), 'fout: weergavenaam', 'een los accent helpt ook niet');
select is(pg_temp.naam('Anna'), 'Anna', 'en weer een gewone naam');

-- wie al zo heette: de rest van het profiel blijft te wijzigen
reset role;
select set_config('request.jwt.claims', '', true);
update public.profielen set weergavenaam = 'Beheerder' where user_id = pg_temp.nr(1);
set local role authenticated;
select pg_temp.als(1);
select lives_ok($$ update public.profielen set openbaar = false $$, 'bestaande naam: privé zetten kan gewoon');
select lives_ok($$ update public.profielen set openbaar = true, bio = 'Ik kijk alles' $$, 'en een bio schrijven ook');
select throws_ok($$ update public.profielen set bio = 'Wat een kankerlijer' $$, 'P0001', 'bio', 'de bio zelf wordt nog gekeurd');
select is(pg_temp.naam('Anna'), 'Anna', 'een nieuwe naam kan');

-- ---------- woordfilter: gewone woorden ----------
reset role;
select is((select string_agg(n, ' ') from unnest(array['Knikkers', 'knikkerbaan', 'verknikkerd', 'Mongools restaurant', 'Mongoolse film', 'sniggering', 'Snickers'])
  n where not intern.tekst_toegestaan(n, true)), null, 'knikkers en Mongools zijn gewone woorden');
select is((select string_agg(n, ' ') from unnest(array['nikker', 'mongool', 'KÚT', U&'ku\0301t', 'xknikkerxnikker']) n where intern.tekst_toegestaan(n, true)), null,
  'scheldwoorden niet, ook niet met een accent of naast een gewoon woord');
select is(array(select intern.lijkt_op_de_app(n, true) from unnest(array['Filmquiz team', 'Filmquiz', 'Fillem']) with ordinality x(n, i) order by i), array[false, false, true], 'een vriendengroep mag wel Filmquiz heten, maar geen Fillem');
select is((select string_agg(n, ', ') from unnest(array['Fillem Quiz', 'Het Fillem Team', U&'F\0456llem', 'Fillern', 'F i l l e m']) n where not intern.lijkt_op_de_app(n, true)), null, 'en ook geen naam waar je Fillem in leest');
select is((select string_agg(n, ', ') from unnest(array['Quiz', 'De Quizmasters', 'Fillem-fans', 'Fillem vrijdagclub', 'Horrorclub']) n where intern.lijkt_op_de_app(n, true)), null, 'een groep die van Fillem of quizzen houdt mag dat wel zeggen');

-- ---------- een grove gebruikersnaam verbergen, schorsen en terugzetten ----------
set local role authenticated;
select pg_temp.als(1); select ok(public.meld('profiel', 'klootzak', 'haat'), 'anna meldt @klootzak');
select pg_temp.als(2); select ok(public.meld('profiel', 'klootzak', 'haat'), 'bob ook');
select pg_temp.als(3); select lives_ok($$ select public.meld('profiel', 'klootzak', 'haat') $$, 'de derde melder krijgt geen fout');
reset role;
select is((select weergavenaam from public.profielen where user_id = pg_temp.nr(7)), 'klootzak', 'na drie melders heet hij weer naar zijn gebruikersnaam');
set local role authenticated;
select pg_temp.als(6);
select is(public.handel_af('profiel', pg_temp.nr(7)::text, 'terugzetten'), 3, 'de beheerder zet hem terug');
select is((select weergavenaam from public.zoek_profiel('klootzak')), 'Klaas', 'met zijn oude naam');
reset role;
update public.profielen set weergavenaam = 'Beheerder' where user_id = pg_temp.nr(5);
select intern.verberg('profiel', pg_temp.nr(5)::text, pg_temp.nr(5), 'beheer');
select intern.zet_terug('profiel', pg_temp.nr(5)::text);
select is((select weergavenaam from public.profielen where user_id = pg_temp.nr(5)), 'Beheerder', 'terugzetten lukt ook als de oude naam nu niet meer mag');
update public.profielen set weergavenaam = 'Els' where user_id = pg_temp.nr(5);

-- ---------- een review: privé, verwijderd en opnieuw melden ----------
insert into public.kijkbeurten (id, user_id, film_key, d, r, rev, at, openbaar) values
  ('c0000000-0000-4000-8000-000000000001', pg_temp.nr(1), 'm10', '2026-12-01', 80, 'Eerste tekst', 1, true);
create function pg_temp.review() returns text language sql immutable as $$ select 'c0000000-0000-4000-8000-000000000001' $$;
set local role authenticated;
select pg_temp.als(3);
select ok(public.meld('review', pg_temp.review(), 'haat'), 'carla meldt een review');
select ok(not public.meld('review', pg_temp.review(), 'spam'), 'haar melding ligt er nog: niet dubbel');
select pg_temp.als(6);
select is(public.handel_af('review', pg_temp.review(), 'laten'), 1, 'de beheerder laat hem staan');
select pg_temp.als(3);
select ok(not public.meld('review', pg_temp.review(), 'haat'), 'dezelfde tekst nog eens: nee');
select pg_temp.als(1);
update public.kijkbeurten set rev = 'Veel ergere tekst' where id = pg_temp.review()::uuid;
select pg_temp.als(3);
select ok(public.meld('review', pg_temp.review(), 'haat'), 'er staat nu iets anders: weer te melden');
select is((select count(*)::int from public.mijn_meldingen() where soort = 'review'), 2, 'en haar oude melding blijft bestaan');
select pg_temp.als(6);
select is((select gemeld || ' / ' || inhoud from public.open_meldingen() where soort = 'review'), 'Veel ergere tekst / Veel ergere tekst', 'de beheerder ziet de nieuwe tekst');
select pg_temp.als(1);
update public.kijkbeurten set openbaar = false, rev = 'Mijn geheime dagboek' where id = pg_temp.review()::uuid;
select pg_temp.als(6);
select is((select gemeld || ' / ' || coalesce(inhoud, '-') from public.open_meldingen() where soort = 'review'), 'Veel ergere tekst / -',
  'privé gemaakt: alleen wat er gemeld is');
select is(public.handel_af('review', pg_temp.review(), 'verbergen'), 1, 'verbergen kan nog');
select is((select coalesce(inhoud, '-') from public.moderatie_overzicht() where soort = 'review'), '-', 'ook in het overzicht geen privé tekst');
reset role;
update public.kijkbeurten set openbaar = true, deleted_at = now() where id = pg_temp.review()::uuid;
select is(intern.meld_inhoud('review', pg_temp.review()), null, 'een verwijderde review ook niet');
select is(intern.meld_inhoud('tmdb_review', '5f1a2b3c4d5e6f7a8b9c0d1e'), null, 'een TMDB-review staat niet bij ons');

-- ---------- een groepsnaam: wie zette hem, en wat als die weggaat ----------
set local role authenticated;
select pg_temp.als(1);
select throws_ok($$ select public.maak_groep(pg_temp.groep(), 'Fillem', array['bob_meld']) $$, 'P0001', 'naam', 'een groep heet niet zoals de app');
select throws_ok($$ select public.maak_groep(pg_temp.groep(), 'Fillem support', array['bob_meld']) $$, 'P0001', 'naam', 'ook niet met support erbij');
select throws_ok($$ select public.maak_groep(pg_temp.groep(), U&'\200B\2800', array['bob_meld']) $$, 'P0001', 'naam', 'een onzichtbare groepsnaam: niet');
select lives_ok($$ select public.maak_groep(pg_temp.groep(), 'Fillem-fans', array['bob_meld', 'carla_meld', 'dirk_meld']) $$, 'Fillem-fans mag wel');
select ok(public.hernoem_groep(pg_temp.groep(), 'Team'), 'Team ook');
select lives_ok($$ select public.maak_beheerder(pg_temp.groep(), 'bob_meld') $$, 'bob mag ook hernoemen');
select pg_temp.als(2);
select ok(public.hernoem_groep(pg_temp.groep(), 'Nare naam van bob'), 'bob hernoemt');
select pg_temp.als(3);
select ok(public.meld('groep', pg_temp.groep()::text, 'haat'), 'carla meldt de naam van bob');
reset role;
update intern.meldingen set created_at = now() - interval '1 hour' where soort = 'groep';
set local role authenticated;
select pg_temp.als(1);
select ok(public.hernoem_groep(pg_temp.groep(), 'Nare naam van anna'), 'anna hernoemt');
select pg_temp.als(4);
select ok(public.meld('groep', pg_temp.groep()::text, 'haat'), 'dirk meldt de naam van anna');
select pg_temp.als(6);
select is((select aantal || ' ' || gebruikersnaam || ': ' || gemeld from public.open_meldingen() where soort = 'groep'), '2 anna_meld: Nare naam van anna',
  'de beheerder ziet de persoon en de tekst van de nieuwste melding');
select is(public.handel_af('groep', pg_temp.groep()::text, 'schorsen'), 2, 'en schorst');
reset role;
select is((select string_agg(p.gebruikersnaam, ' ') from intern.geschorst g join public.profielen p using (user_id)), 'anna_meld', 'precies die persoon');
-- bob gaat weg: de melding over de naam van de groep blijft, de rest over hem niet
insert into intern.meldingen (melder, soort, doel, doel_user, reden) values (pg_temp.nr(5), 'profiel', pg_temp.nr(2)::text, pg_temp.nr(2), 'spam');
delete from auth.users where id = pg_temp.nr(2);
select is((select string_agg(soort || ' ' || inhoud, ', ') from intern.meldingen where doel_user is null), 'groep Nare naam van bob', 'naamgever weg: de melding over de groepsnaam blijft');
select is((select count(*)::int from intern.meldingen where doel = pg_temp.nr(2)::text), 0, 'een melding over zijn profiel gaat mee weg');

-- ---------- 'Mijn gegevens downloaden' ----------
create temp table gesprek (id uuid) on commit drop;
grant all on gesprek to authenticated;
create function pg_temp.over_mij() returns text language sql as $$
  select coalesce(string_agg(x->>'soort', ' ' order by x->>'soort'), '-') from jsonb_array_elements(public.mijn_moderatie()->'meldingen_over_jou') x $$;
insert into public.lijsten (id, user_id, name, at) values ('d0000000-0000-4000-8000-000000000001', pg_temp.nr(4), 'Rare lijst', 1);
set local role authenticated;
select pg_temp.als(4);
insert into gesprek select public.open_gesprek('carla_meld');
select lives_ok($$ select public.stuur('e0000000-0000-4000-8000-000000000001', (select id from gesprek), 'Gemeen bericht') $$, 'dirk stuurt carla iets');
select pg_temp.als(3);
select ok(public.meld('bericht', 'e0000000-0000-4000-8000-000000000001', 'haat') and public.meld('lijst', 'd0000000-0000-4000-8000-000000000001', 'spam')
  and public.meld('profiel', 'dirk_meld', 'spam'), 'carla meldt zijn bericht, zijn lijst en zijn profiel');
select pg_temp.als(4);
select is(pg_temp.over_mij(), 'lijst profiel', 'dirk ziet de melding over het bericht niet: dan wist hij wie het was');
update public.profielen set openbaar = false where user_id = pg_temp.nr(4);
select is(pg_temp.over_mij(), 'lijst profiel', 'zet hij zijn profiel daarna op privé, dan blijft dat zo: toen kon iedereen zijn lijst zien (migratie 55; andersom staat in mijn_moderatie.test.sql)');
select pg_temp.als(6);
select lives_ok($$ select public.handel_af('bericht', 'e0000000-0000-4000-8000-000000000001', 'verbergen') $$, 'de beheerder verbergt het bericht');
select pg_temp.als(4);
select is(pg_temp.over_mij(), 'bericht lijst profiel', 'nu staat het er wel in');

-- ---------- opruimen ----------
reset role;
insert into intern.verborgen (soort, doel, reden) values ('review', gen_random_uuid()::text, 'beheer'), ('bericht', gen_random_uuid()::text, 'beheer'),
  ('lijst', gen_random_uuid()::text, 'beheer'), ('groep', gen_random_uuid()::text, 'beheer'), ('tmdb_review', '5f1a2b3c4d5e6f7a8b9c0d1e', 'beheer');
do $$ begin execute (select command from cron.job where jobname = 'kijkboek-meldingen'); end $$;
select is((select string_agg(soort, ' ' order by soort) from intern.verborgen), 'bericht groep review tmdb_review',
  'opruimen: wat niet meer bestaat gaat weg, de rest blijft');

select * from finish();
rollback;
