-- Migratie 27: de app heet Fillem (gekozen op 22 december 2026). Niemand mag als gebruikersnaam zo heten en zich als de
-- app voordoen. De oude werknaam 'kijkboek' blijft ook gereserveerd.
insert into intern.woordfilter (woord, soort) values ('fillem', 'gereserveerd') on conflict (woord) do nothing;
