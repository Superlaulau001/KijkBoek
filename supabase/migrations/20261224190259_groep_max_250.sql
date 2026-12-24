-- Migratie 36: in een groep passen 250 mensen, dat waren er 100 (besluit van Laurens, 24 december 2026). Zie docs/plan-fase2.md, keuze 8.
--
-- Een bericht geeft elk lid een seintje, dus tot 250 per bericht. Supabase Pro kan er 2.500 per seconde aan, het gratis plan 100. Tot de overstap
-- op Pro (bij de lancering) kan een groep waarin meer dan 100 mensen tegelijk online zijn dus haperen.
--
-- De app kent hetzelfde getal: LEDEN_MAX in src/features/groepen/logic.js. test/groepen.test.js bewaakt dat ze gelijk zijn.
-- De rechten van migratie 24 (alleen intern) blijven staan bij 'create or replace'.
create or replace function intern.groep_max() returns int language sql immutable set search_path = '' as $$ select 250 $$;
