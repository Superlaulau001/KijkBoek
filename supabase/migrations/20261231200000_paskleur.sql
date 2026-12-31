-- Migratie 58: de kleur van je filmpas (ui/pas.js en features/filmpas in de app).
-- Een eigen voorkeur, net als je naam en je foto (migratie 44): een rij in public.voorkeuren die alleen jij kunt lezen (RLS, migratie 1).
--
-- paskleur   een nummer. De app heeft nu zeven kleuren; tot en met 99 mag, dan vraagt een nieuwe kleur geen migratie. Een oudere app die een nummer niet kent,
--            toont de eerste kleur en laat het nummer staan.
--
-- Eerst deze migratie, dan pas een app die hem opstuurt (flags.pasSync): anders weigert de server hem.

alter table public.voorkeuren drop constraint voorkeuren_naam;
alter table public.voorkeuren add constraint voorkeuren_naam
  check (name in ('diensten', 'mensen', 'swipeNee', 'mascotte', 'import', 'profielfoto', 'profielnaam', 'profielzin', 'paskleur'));

-- De app kijkt dit zelf ook na (controleer in core/store/servervorm.js; test/servervorm.test.js bewaakt dat het gelijk is).
alter table public.voorkeuren add constraint voorkeuren_paskleur check (
  name <> 'paskleur' or value is null or (jsonb_typeof(value) = 'number' and value #>> '{}' ~ '^[1-9][0-9]?$'));

comment on table public.voorkeuren is
  'Voorkeuren per gebruiker (diensten, favoriete makers als id, swipe-nee, maatje, je grootste import, je foto, naam en zin bovenaan je eigen profiel, en de kleur van je filmpas).';
