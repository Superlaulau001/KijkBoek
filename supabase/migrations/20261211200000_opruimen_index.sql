-- Migratie 6 (controle na fase 1): het nachtelijke opruimen van zacht verwijderde records gaat via een index.
-- De cron-taak kijkboek-tombstones (migratie 1) wist elke nacht wat langer dan 90 dagen zacht verwijderd is. Zonder index
-- leest hij daarvoor elke nacht alle rijen van alle gebruikers, in alle vier de tabellen: met veel gebruikers wordt dat
-- een zware klus. Een gedeeltelijke index met alleen de zacht verwijderde rijen blijft klein (bijna alle rijen hebben
-- deleted_at null) en maakt het opruimen snel, hoe groot de tabellen ook worden. De app merkt hier niets van.
-- Postgres gebruikt hem vanzelf: 'deleted_at < …' kan alleen waar zijn als deleted_at niet null is.
create index if not exists films_weg       on public.films       (deleted_at) where deleted_at is not null;
create index if not exists kijkbeurten_weg on public.kijkbeurten (deleted_at) where deleted_at is not null;
create index if not exists lijsten_weg     on public.lijsten     (deleted_at) where deleted_at is not null;
create index if not exists voorkeuren_weg  on public.voorkeuren  (deleted_at) where deleted_at is not null;
