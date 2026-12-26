-- Migratie 38: de filmquiz van de week, deel 1 van 4: de tabellen, de tijden en de instellingen.
-- Het hele verhaal: docs/plan-quiz.md (de regels) en docs/ontwerp/quiz/techniek.md (hoe het werkt). Deel 2 (migratie 39) is de chat, deel 3
-- (migratie 40) de prijs en de mails, deel 4 (migratie 41) meedoen, spelen, de uitslag en het beheer.
--
-- Zoals bij de chat: alles staat in schema intern en is alleen via functies te bereiken. In public staat alleen een doorgeefluik.
--
-- De klok beslist, niet een geplande taak. Elke functie vergelijkt now() met de tijden van die week in intern.quizzen. Wat wel vastgelegd moet
-- worden (gaat hij door, wie heeft er gewonnen), doet wie er na dat moment het eerst langskomt: een speler of de taak van elke 5 minuten.
--
-- intern.instellingen   nieuw: quiz ('aan' of 'uit', standaard uit), quiz_minimum (5 aanmeldingen) en quiz_films (50 geziene films)
-- intern.quizzen        één rij per week. maandag is de naam van de week; de aanmelding opent de zondag ervoor. zout is geheim: daarmee staan de
--                       antwoorden bij iedereen in een andere volgorde.
-- intern.quiz_vragen    15 vragen met vier antwoorden. Welke goed is, komt nooit naar buiten voordat de tijd om is.
-- intern.quiz_deelnemers, quiz_antwoorden, quiz_akkoord (het vinkje over de spelregels en 18 jaar)
-- intern.quiz_prijzen   wie de kaartjes krijgt, met wat diegene invulde
-- intern.quiz_mails     wat er nog gemaild moet worden

-- ---------- instellingen ----------
alter table intern.instellingen drop constraint instellingen_sleutel;
alter table intern.instellingen add constraint instellingen_sleutel check (sleutel in ('project_url', 'quiz', 'quiz_minimum', 'quiz_films'));
alter table intern.instellingen add constraint instellingen_quiz check (
  case sleutel when 'quiz' then waarde in ('aan', 'uit')
               when 'quiz_minimum' then waarde ~ '^[1-9][0-9]{0,2}$'
               when 'quiz_films' then waarde ~ '^(0|[1-9][0-9]{0,2})$'
               else true end);

-- Uit = er komen geen weken bij en niemand kan zich opgeven. Een week die al loopt, loopt gewoon af.
create function intern.quiz_is_aan() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from intern.instellingen i where i.sleutel = 'quiz' and i.waarde = 'aan')
$$;
create function intern.quiz_minimum() returns int
language sql stable security definer set search_path = '' as $$
  select coalesce((select i.waarde::int from intern.instellingen i where i.sleutel = 'quiz_minimum'), 5)
$$;
create function intern.quiz_films_nodig() returns int
language sql stable security definer set search_path = '' as $$
  select coalesce((select i.waarde::int from intern.instellingen i where i.sleutel = 'quiz_films'), 50)
$$;

-- ---------- vaste maten: elk op één plek (de app kent ze ook: src/features/quiz/klok.js; test/quiz-klok.test.js bewaakt dat ze gelijk zijn) ----------
create function intern.quiz_aantal() returns int language sql immutable set search_path = '' as $$ select 15 $$;   -- vragen
create function intern.quiz_stap() returns int language sql immutable set search_path = '' as $$ select 15 $$;     -- seconden van vraag tot vraag
create function intern.quiz_tijd() returns int language sql immutable set search_path = '' as $$ select 10 $$;     -- seconden om te antwoorden
create function intern.quiz_marge() returns int language sql immutable set search_path = '' as $$ select 1 $$;     -- seconden extra voor de reis over het internet
create function intern.quiz_regels() returns int language sql immutable set search_path = '' as $$ select 1 $$;    -- versie van de spelregels: hoger = iedereen vinkt opnieuw aan

-- Een goed antwoord: 100 punten, plus 5 voor elke seconde die je overhoudt.
create function intern.quiz_punten(ms int) returns int
language sql immutable set search_path = '' as $$ select 100 + round(50 * (10000 - least(greatest(ms, 0), 10000)) / 10000.0)::int $$;
-- Wanneer begint vraag nr, en wanneer is de quiz klaar?
create function intern.quiz_begin(start_op timestamptz, nr int) returns timestamptz
language sql stable set search_path = '' as $$ select start_op + (nr - 1) * intern.quiz_stap() * interval '1 second' $$;
create function intern.quiz_eind(start_op timestamptz) returns timestamptz
language sql stable set search_path = '' as $$ select start_op + intern.quiz_aantal() * intern.quiz_stap() * interval '1 second' $$;

-- De genres, in de volgorde waarin ze de eerste keer aan de beurt komen. De app heeft er een naam bij (src/features/quiz/genres.js).
create function intern.quiz_genres() returns text[] language sql immutable set search_path = '' as $$
  select array['sciencefiction', 'horror', 'komedie', 'thriller', 'animatie', 'misdaad', 'fantasy', 'drama', 'actie', 'romantiek', 'avontuur', 'oorlog',
               'mysterie', 'muziek', 'western', 'geschiedenis', 'familie', 'documentaire']
$$;

-- ---------- tabellen ----------
create table intern.quizzen (
  id                 uuid primary key default gen_random_uuid(),
  maandag            date not null unique,
  genre              text not null,
  films              bigint[] not null default '{}',     -- alleen TMDB-nummers
  versie             int not null default 0,             -- telt elke quiz_zet en quiz_verzet: zo merkt een toestel dat een ander er net tussendoor kwam
  open_op            timestamptz not null,               -- aanmelden kan
  dicht_op           timestamptz not null,               -- aanmelden is dicht
  films_op           timestamptz not null,               -- de films zijn te zien
  start_op           timestamptz not null,               -- vraag 1
  uitslag_op         timestamptz not null,
  sluit_op           timestamptz not null,               -- de groep en de chat zijn dicht
  gesprek_id         uuid unique references intern.gesprekken (id) on delete set null,
  zout               uuid not null default gen_random_uuid(),
  besloten_op        timestamptz,                        -- is er gekeken of er genoeg aanmeldingen zijn?
  aanmeldingen       int,                                -- zoveel waren het er toen
  afgezegd_op        timestamptz,
  afgezegd_om        text,
  uitslag_gemaakt_op timestamptz,
  kaartjes           boolean not null default true,      -- valt er iets te winnen? false = een week zonder prijs, zoals de generale repetitie
  verstuurd_op       timestamptz,                        -- de kaartjes zijn verstuurd (blijft staan als de winnaar zijn account verwijdert)
  spelers            int,                                -- zoveel mensen staan er in de uitslag
  winnaar            uuid references auth.users (id) on delete set null,   -- slaat de week erna over; na 8 weken leeg
  created_at         timestamptz not null default pg_catalog.now(),
  constraint quizzen_maandag check (pg_catalog.date_part('isodow', maandag) = 1),
  constraint quizzen_genre check (genre = any (intern.quiz_genres())),
  constraint quizzen_films check (pg_catalog.cardinality(films) <= 8 and pg_catalog.array_position(films, null) is null and 0 < all (films)),
  constraint quizzen_tijden check (open_op < dicht_op and dicht_op < start_op and open_op <= films_op and films_op <= start_op
    and start_op + interval '4 minutes' <= uitslag_op and uitslag_op < sluit_op),
  constraint quizzen_afgezegd check ((afgezegd_op is null) = (afgezegd_om is null) and afgezegd_om in ('te-weinig', 'geen-vragen', 'zelf', 'overslaan'))
);
comment on table intern.quizzen is 'De filmquiz: één rij per week (migratie 38). Alleen via functies.';
create index quizzen_winnaar on intern.quizzen (winnaar) where winnaar is not null;

create table intern.quiz_vragen (
  quiz_id      uuid not null references intern.quizzen (id) on delete cascade,
  nr           int not null,
  vraag        text not null,
  antwoorden   text[] not null,
  goed         int not null,                             -- welke van de vier (1 tot en met 4)
  film_id      bigint,                                   -- over welke film
  bron         text,                                     -- waar het antwoord vandaan komt, voor het nakijken
  niveau       text,
  gezien_op    timestamptz,                              -- toen de eerste speler hem kreeg: na verzetten telt hij dan niet meer mee
  geschrapt_op timestamptz,                              -- een foute vraag: telt voor niemand
  gespeeld     int,                                      -- bij de uitslag: zoveel mensen gaven antwoord
  goed_door    int,                                      -- en zoveel hadden hem goed
  primary key (quiz_id, nr),
  constraint quiz_vragen_nr check (nr between 1 and 15),
  constraint quiz_vragen_vraag check (pg_catalog.char_length(vraag) between 1 and 120 and vraag !~ '[[:cntrl:]]'),
  constraint quiz_vragen_antwoorden check (pg_catalog.array_ndims(antwoorden) = 1 and pg_catalog.cardinality(antwoorden) = 4
    and pg_catalog.array_position(antwoorden, null) is null and pg_catalog.array_to_string(antwoorden, '') !~ '[[:cntrl:]]'
    and pg_catalog.char_length(antwoorden[1]) between 1 and 40 and pg_catalog.char_length(antwoorden[2]) between 1 and 40
    and pg_catalog.char_length(antwoorden[3]) between 1 and 40 and pg_catalog.char_length(antwoorden[4]) between 1 and 40),
  constraint quiz_vragen_goed check (goed between 1 and 4),
  constraint quiz_vragen_film check (film_id > 0),
  constraint quiz_vragen_bron check (pg_catalog.char_length(bron) <= 300),
  constraint quiz_vragen_niveau check (niveau in ('makkelijk', 'gemiddeld', 'moeilijk'))
);
comment on table intern.quiz_vragen is 'De vragen van een quiz, met het goede antwoord (migratie 38). Alleen via functies; het antwoord pas als de tijd om is.';

create table intern.quiz_deelnemers (
  quiz_id        uuid not null references intern.quizzen (id) on delete cascade,
  user_id        uuid not null references auth.users (id) on delete cascade,
  created_at     timestamptz not null default pg_catalog.now(),
  uitgesloten_op timestamptz,
  reden          text,
  punten         int,                                    -- deze vier zet de uitslag
  goed           int,
  ms             int,                                    -- samen over de goede antwoorden
  plek           int,
  primary key (quiz_id, user_id),
  constraint quiz_deelnemers_reden check ((uitgesloten_op is null) = (reden is null) and pg_catalog.char_length(reden) between 1 and 200)
);
comment on table intern.quiz_deelnemers is 'Wie er meedoet aan een quiz, en hoe het ging (migratie 38). 30 dagen na de quiz weg.';
create index quiz_deelnemers_user on intern.quiz_deelnemers (user_id);

create table intern.quiz_antwoorden (
  quiz_id    uuid not null,
  user_id    uuid not null,
  nr         int not null,
  keuze      int,                                        -- de plek in quiz_vragen.antwoorden, niet de plek op het scherm
  ms         int not null,                               -- na zoveel milliseconden, hooguit 10.000
  weg        boolean not null default false,             -- ging uit de app: de vraag telt niet
  created_at timestamptz not null default pg_catalog.now(),
  primary key (quiz_id, user_id, nr),
  foreign key (quiz_id, user_id) references intern.quiz_deelnemers (quiz_id, user_id) on delete cascade,
  constraint quiz_antwoorden_nr check (nr between 1 and 15),
  constraint quiz_antwoorden_keuze check (keuze between 1 and 4 and weg = (keuze is null)),
  constraint quiz_antwoorden_ms check (ms between 0 and 10000)
);
comment on table intern.quiz_antwoorden is 'Wat iemand antwoordde, en hoe snel (migratie 38). 30 dagen na de quiz weg.';

create table intern.quiz_akkoord (
  user_id uuid primary key references auth.users (id) on delete cascade,
  regels  int not null,                                  -- welke versie van de spelregels (intern.quiz_regels)
  op      timestamptz not null default pg_catalog.now()
);
comment on table intern.quiz_akkoord is 'Het vinkje: ik ben 18 of ouder en ken de spelregels (migratie 38).';

create table intern.quiz_prijzen (
  id           uuid primary key default gen_random_uuid(),
  quiz_id      uuid not null references intern.quizzen (id) on delete cascade,
  winnaar      uuid not null references auth.users (id) on delete cascade,
  plek         int not null,                             -- 1, of lager als de prijs is doorgegeven
  gesprek_id   uuid unique references intern.gesprekken (id) on delete set null,
  tot          timestamptz not null,                     -- zo lang kan het kaartje ingevuld worden
  film_id      bigint,
  film2_id     bigint,                                   -- tweede keus
  bioscoop     text,
  dag          date,
  dagdeel      text,
  ingevuld_op  timestamptz,
  gestuurd_op  timestamptz,
  vervallen_op timestamptz,                              -- doorgegeven aan de volgende
  beelden      text[] not null default '{}',             -- paden in de bak 'kaartjes'
  created_at   timestamptz not null default pg_catalog.now(),
  unique (quiz_id, winnaar),
  constraint quiz_prijzen_film check (film_id > 0 and film2_id > 0 and film2_id <> film_id),
  constraint quiz_prijzen_bioscoop check (pg_catalog.char_length(bioscoop) between 1 and 80 and bioscoop !~ '[[:cntrl:]]'),
  constraint quiz_prijzen_dagdeel check (dagdeel in ('middag', 'avond', 'maakt-niet-uit')),
  constraint quiz_prijzen_ingevuld check (ingevuld_op is null or (film_id is not null and bioscoop is not null and dag is not null and dagdeel is not null)),
  constraint quiz_prijzen_beelden check (pg_catalog.cardinality(beelden) <= 4 and pg_catalog.array_position(beelden, null) is null)
);
comment on table intern.quiz_prijzen is 'Wie de bioscoopkaartjes krijgt, en wat diegene invulde (migratie 38). Hoelang dit blijft: intern.quiz_ruim_op (migratie 41).';
create unique index quiz_prijzen_een on intern.quiz_prijzen (quiz_id) where vervallen_op is null;   -- per quiz krijgt er één tegelijk de kaartjes
create index quiz_prijzen_winnaar on intern.quiz_prijzen (winnaar);

create table intern.quiz_mails (
  id         uuid primary key default gen_random_uuid(),
  soort      text not null,
  quiz_id    uuid not null references intern.quizzen (id) on delete cascade,
  user_id    uuid references auth.users (id) on delete cascade,   -- leeg: de beheerder
  created_at timestamptz not null default pg_catalog.now(),
  bezig_at   timestamptz,                                -- de laatste poging
  pogingen   int not null default 0,
  gemaild_at timestamptz,
  constraint quiz_mails_soort check (soort in ('films', 'vragen', 'vragen-gezien', 'te-weinig', 'ingevuld', 'schreef', 'kopen', 'geen-reactie',
                                               'gewonnen', 'herinnering', 'kaartjes', 'gaat-niet-door'))
);
comment on table intern.quiz_mails is 'Mails over de quiz: wat er nog de deur uit moet, en wat al weg is (migratie 38).';
create index quiz_mails_quiz on intern.quiz_mails (quiz_id, soort);
create index quiz_mails_user on intern.quiz_mails (user_id) where user_id is not null;
create index quiz_mails_open on intern.quiz_mails (created_at) where gemaild_at is null;

alter table intern.quizzen enable row level security;
alter table intern.quiz_vragen enable row level security;
alter table intern.quiz_deelnemers enable row level security;
alter table intern.quiz_antwoorden enable row level security;
alter table intern.quiz_akkoord enable row level security;
alter table intern.quiz_prijzen enable row level security;
alter table intern.quiz_mails enable row level security;
revoke all on table intern.quizzen, intern.quiz_vragen, intern.quiz_deelnemers, intern.quiz_antwoorden, intern.quiz_akkoord, intern.quiz_prijzen, intern.quiz_mails
  from public, anon, authenticated, service_role;
-- geen policies en geen rechten: alleen de functies van migratie 39 tot en met 41 (security definer)

-- ---------- een week klaarzetten ----------
-- De standaardtijden van een week, in Nederlandse tijd. Rond de zomertijd klopt het vanzelf: gerekend wordt met de datum, niet met 7 x 24 uur.
create function intern.quiz_tijden(maandag date)
returns table (open_op timestamptz, dicht_op timestamptz, films_op timestamptz, start_op timestamptz, uitslag_op timestamptz, sluit_op timestamptz)
language sql stable set search_path = '' as $$
  select (maandag - 1 + time '13:00') at time zone 'Europe/Amsterdam', (maandag - 1 + time '23:59') at time zone 'Europe/Amsterdam',
         (maandag + time '12:00') at time zone 'Europe/Amsterdam', (maandag + 2 + time '20:00') at time zone 'Europe/Amsterdam',
         (maandag + 3 + time '12:00') at time zone 'Europe/Amsterdam', (maandag + 3 + time '23:59') at time zone 'Europe/Amsterdam'
$$;

-- Zorgt dat de eerstvolgende vijf weken klaarstaan, elk met een lege groep. Het genre is dat van het langst geleden. Een week waarvan de aanmelding
-- al open had moeten zijn, komt er niet meer bij, en een week waar een verzette quiz in staat ook niet. → hoeveel er bij kwamen
create function intern.quiz_zet_klaar() returns int
language plpgsql security definer set search_path = '' as $$
declare
  eerste date := pg_catalog.date_trunc('week', pg_catalog.now() at time zone 'Europe/Amsterdam')::date + 7;   -- de maandag na vandaag
  week date;
  t record;
  groep uuid;
  n int := 0;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('quiz-weken', 0));
  foreach week in array array[eerste, eerste + 7, eerste + 14, eerste + 21, eerste + 28] loop
    select * into t from intern.quiz_tijden(week);
    if t.open_op <= pg_catalog.now() or exists (
      select 1 from intern.quizzen q where q.maandag = week or (q.afgezegd_op is null and q.open_op < t.sluit_op and t.open_op < q.sluit_op)) then continue; end if;
    insert into intern.gesprekken (soort) values ('quiz') returning id into groep;
    insert into intern.quizzen (maandag, genre, open_op, dicht_op, films_op, start_op, uitslag_op, sluit_op, gesprek_id)
    select week, g.genre, t.open_op, t.dicht_op, t.films_op, t.start_op, t.uitslag_op, t.sluit_op, groep
    from pg_catalog.unnest(intern.quiz_genres()) with ordinality g(genre, nr)
    order by (select max(q.maandag) from intern.quizzen q where q.genre = g.genre and q.afgezegd_om is distinct from 'overslaan') nulls first, g.nr
    limit 1;
    n := n + 1;
  end loop;
  return n;
end $$;

-- ---------- rechten: dit alles is alleen intern ----------
revoke execute on function intern.quiz_is_aan(), intern.quiz_minimum(), intern.quiz_films_nodig(), intern.quiz_aantal(), intern.quiz_stap(), intern.quiz_tijd(),
  intern.quiz_marge(), intern.quiz_regels(), intern.quiz_punten(int), intern.quiz_begin(timestamptz, int), intern.quiz_eind(timestamptz), intern.quiz_genres(),
  intern.quiz_tijden(date), intern.quiz_zet_klaar() from public, anon, authenticated, service_role;
