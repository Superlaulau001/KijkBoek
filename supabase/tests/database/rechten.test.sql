-- pgTAP-tests voor de rechten van álle functies en tabellen bij elkaar. Ze vallen om zodra iemand bij iets nieuws een 'revoke' of RLS vergeet.
-- Waarom nodig: de regel 'alter default privileges in schema intern revoke …' in migratie 8 doet niets. Zo'n regel per schema kan rechten alleen
-- toevoegen; het algemene recht dat iedereen op een nieuwe functie krijgt, haalt hij niet weg. Elke functie heeft dus zijn eigen revoke nodig.
-- Draaien: node tools/db-lokaal.mjs <map> rechten; na akkoord npm run db:test. Eén transactie met rollback.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

-- alle functies van onszelf (die van een extensie, zoals pgTAP zelf, tellen niet mee)
create function pg_temp.mag(waar text, rol text) returns text[] language sql stable as $$
  select coalesce(array_agg(p.proname::text order by p.proname::text), '{}') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = waar and has_function_privilege(rol, p.oid, 'execute')
    and not exists (select 1 from pg_depend d where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e') $$;
create function pg_temp.tabellen(rol text, waar text) returns text[] language sql stable as $$
  select coalesce(array_agg(distinct c.relname::text), '{}') from pg_class c join pg_namespace n on n.oid = c.relnamespace
  cross join unnest(array['select', 'insert', 'update', 'delete', 'truncate', 'references', 'trigger']) p
  where n.nspname = waar and c.relkind in ('r', 'p', 'v', 'm') and has_table_privilege(rol, c.oid, p)
    and not exists (select 1 from pg_depend d where d.classid = 'pg_class'::regclass and d.objid = c.oid and d.deptype = 'e') $$;

-- ---------- functies ----------
select is(pg_temp.mag('intern', 'anon'), '{}'::text[], 'zonder account: geen enkele interne functie');
select is(pg_temp.mag('public', 'anon'), '{}'::text[], 'zonder account: geen enkele functie van de API');
select is((select array_agg(f order by f) from unnest(pg_temp.mag('intern', 'authenticated')) f where f <> all (pg_temp.mag('public', 'authenticated'))),
  array['mag_kaartje_zien', 'niet_na_wissen'], 'ingelogd: alleen interne functies met een doorgeefluik in public (en twee controles: van de sync, en van de bak met kaartjes)');
select is((select array_agg(f order by f) from unnest(pg_temp.mag('intern', 'service_role')) f where f <> all (pg_temp.mag('public', 'service_role'))),
  null, 'de serverfuncties ook');
select is((select array_agg(p.oid::regprocedure::text) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prosecdef and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))
    and not exists (select 1 from pg_depend d where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e')),
  null, 'in public staat niets dat met meer rechten draait dan jij hebt');
select is((select array_agg(p.oid::regprocedure::text) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('intern', 'public') and p.prosecdef and not coalesce(array_to_string(p.proconfig, ',') like '%search_path=%', false)),
  null, 'elke functie met extra rechten heeft een vast search_path');
-- Voor de API laadt Supabase safeupdate. Dat weigert elke update of delete zonder where, ook binnen een functie ('where true' mag wel). Hier, in het
-- dashboard en vanuit de cron merk je daar niets van. Zo kwam de herinnering van migratie 22 op de server nooit aan (opgelost in migratie 35).
select is((select array_agg(distinct p.proname::text) from pg_proc p join pg_namespace n on n.oid = p.pronamespace,
    regexp_matches(regexp_replace(p.prosrc, '--[^\n]*', '', 'g'), '\m(?:update\s+[a-z_."]+(?:\s+(?:as\s+)?[a-z_]+)?\s+set|delete\s+from)\M[^;]*', 'gi') m
  where n.nspname in ('intern', 'public') and m[1] !~* '\mwhere\M'), array['app_vlag_gewijzigd', 'tmdb_cache_opruimen'],
  'geen update of delete zonder where, behalve bij wat alleen het dashboard en de cron doen');

-- ---------- tabellen ----------
select is((select array_agg(c.oid::regclass::text) from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname in ('intern', 'public') and c.relkind in ('r', 'p') and not c.relrowsecurity
    and not exists (select 1 from pg_depend d where d.classid = 'pg_class'::regclass and d.objid = c.oid and d.deptype = 'e')), null, 'elke tabel heeft RLS aan');
select is(pg_temp.tabellen('anon', 'intern') || pg_temp.tabellen('authenticated', 'intern') || pg_temp.tabellen('anon', 'public'), array['app_vlaggen', 'tmdb_verborgen'],
  'zonder account zijn alleen app_vlaggen en tmdb_verborgen te lezen, en de tabellen in intern zijn voor niemand');
select ok(not has_table_privilege('anon', 'public.app_vlaggen', 'insert') and not has_table_privilege('anon', 'public.app_vlaggen', 'update')
  and not has_table_privilege('anon', 'public.app_vlaggen', 'delete') and not has_table_privilege('authenticated', 'public.app_vlaggen', 'update'), 'en die alleen lezen');

select * from finish();
rollback;
