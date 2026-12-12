-- pgTAP-tests voor migratie 6: het nachtelijke opruimen van zacht verwijderde records heeft per tabel een kleine index.
-- Draaien: npm run db:test (op het testproject). Eén transactie met rollback: er blijft niets achter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

select has_index('public', 'films', 'films_weg', 'films: index voor het opruimen');
select has_index('public', 'kijkbeurten', 'kijkbeurten_weg', 'kijkbeurten: index voor het opruimen');
select has_index('public', 'lijsten', 'lijsten_weg', 'lijsten: index voor het opruimen');
select has_index('public', 'voorkeuren', 'voorkeuren_weg', 'voorkeuren: index voor het opruimen');
select ok((select bool_and(pg_get_indexdef(indexrelid) like '%WHERE (deleted_at IS NOT NULL)%') from pg_index
  where indexrelid in ('public.films_weg'::regclass, 'public.kijkbeurten_weg'::regclass, 'public.lijsten_weg'::regclass, 'public.voorkeuren_weg'::regclass)),
  'alleen de zacht verwijderde rijen (gedeeltelijke index, blijft klein)');
select * from finish();
rollback;
