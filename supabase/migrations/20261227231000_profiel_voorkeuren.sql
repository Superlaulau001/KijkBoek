-- Migratie 44: je foto, je naam en een zin bovenaan je eigen profiel (features/profiel/mij-logic.js).
-- Het zijn eigen voorkeuren, net als je streamingdiensten: elk een rij in public.voorkeuren, en die kan alleen jij lezen (RLS, migratie 1). Vrienden zien ze
-- dus niet. Drie rijen en niet één: verander je alleen je zin, dan hoeft je foto niet opnieuw mee, en op twee toestellen wint per onderdeel de laatste.
--
-- profielnaam, profielzin   tekst van hooguit 40 tekens
-- profielfoto               een klein vierkant plaatje als tekst ('data:image/jpeg;base64,…'), hooguit 200.000 tekens
-- Een lege tekst mag altijd: dan haalde je hem weg.
--
-- Eerst deze migratie, dan pas een app die ze opstuurt (flags.profielSync): anders weigert de server ze.

alter table public.voorkeuren drop constraint voorkeuren_naam;
alter table public.voorkeuren add constraint voorkeuren_naam
  check (name in ('diensten', 'mensen', 'swipeNee', 'mascotte', 'import', 'profielfoto', 'profielnaam', 'profielzin'));

-- De app kijkt dit zelf ook na, met dezelfde maten (controleer in core/store/servervorm.js; test/servervorm.test.js bewaakt dat ze gelijk zijn).
alter table public.voorkeuren add constraint voorkeuren_profiel check (
  name not in ('profielfoto', 'profielnaam', 'profielzin') or value is null or (jsonb_typeof(value) = 'string' and case name
    when 'profielfoto' then value = '""' or (char_length(value #>> '{}') <= 200000 and left(value #>> '{}', 30) ~ '^data:image/(jpeg|webp|png);base64,')
    else char_length(value #>> '{}') <= 40 end));

comment on table public.voorkeuren is
  'Voorkeuren per gebruiker (diensten, favoriete makers als id, swipe-nee, maatje, je grootste import, en je foto, naam en zin bovenaan je eigen profiel).';
