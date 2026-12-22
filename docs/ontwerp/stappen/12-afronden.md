# Stap 12: de rest, opruimen en eindcontrole

**Doel.** Elk scherm hoort bij het nieuwe ontwerp, de oude opmaak is weg, de docs kloppen en alles is nagekeken.

## Schermen zonder tekening

Zelfde indeling en teksten als nu, met de nieuwe kleuren, letters en onderdelen. Loop ze één voor één langs en maak een foto:

| Waar | Wat |
| --- | --- |
| Ontdek | de tab en het venster `talent` |
| Zoeken | de filters: `fcats`, `fpick` |
| Film | `reviews`, `add`, `melden` |
| Persoon | `person` |
| Lijsten | `list`, `lmake`, `lpick` |
| Dagboek | `ylog`, `wrapped` |
| Snel raten | de kaarten |
| Vrienden | `lijstVan`, `reviewsVan`, `vriendCode`, `geblokkeerden` |
| Instellingen | `settings`, `services`, `maatje-kies`, `profielMaken`, `profielBewerken`, `lb` (import) |
| Account | inloggen, registreren, code, wachtwoord vergeten |
| Alleen Laurens | `beheer`, `meting`, backup in `dev` |

Per scherm:

- koppen met `sectieKop`, knoppen in `vlak-2` of accent, hooguit één accentknop in beeld;
- jouw cijfer geel, dat van een ander wit; op posters klein linksboven;
- wat mensen schrijven als `.citaat`;
- vensters met lange inhoud krijgen een kop met een terugknop, korte vragen blijven een half venster;
- geen vlak om iets heen zonder reden.

## Opruimen

- Maak in de kladmap een script dat elke klasse uit `oud.css` en `ui.css`, en elke sleutel uit de `nl.json`-bestanden, zoekt in `src/` en `index.html`. Haal weg wat nergens voorkomt. Let op namen die in code worden samengesteld (`'st-' + staat`).
- `vol()` en `VOL` zijn weg. `--kleur-…`-variabelen die niemand gebruikt ook.
- Wat er van `oud.css` over is en bij één functie hoort, verhuist naar de `style.css` van die functie, zolang dat zonder risico kan.

## Docs

- `docs/stand-van-de-code.md`: het nieuwe ontwerp, met wat demo is en wat achter een vlag zit.
- `docs/ARCHITECTURE.md`: `bron.js` met demo en echt, `features/groepen`, vensters met tabbalk, `tools/db-lokaal.mjs`.
- `docs/GLOSSARY.md`: Samen, Activiteiten, Zaal, Doek, Stemming, Top 10, KijkBoek favorites.
- `docs/stijl.md`: klopt met wat er staat, met een foto of verwijzing per onderdeel.
- `CLAUDE.md`: alleen "Huidige stand": de regels over tabs en uiterlijk bijwerken, en de regel "Nu bezig" weg.
- `docs/later.md`: wat je onderweg zag, en haal weg wat nu af is.
- `tools/rooktest/README.md`: de nieuwe stappen en opties.

## Eindcontrole

1. Check, tests, regels en build. `RELEASE=1 npm run regels` geeft precies de vier meldingen die er al waren: `devBackup`, `vriendenDemo`, `meten` en de invulplekken in `privacy.html`.
2. Rooktest in nl, en, en met `--v2`: 0 fouten, geen "Tekst ontbreekt". Loop de verschillen met de referentie na en maak daarna nieuwe referenties in `backups/`.
3. Alle ontwerpfoto's nog één keer naast de app, op 390. Daarna `--breed=375`, `--breed=430` en `--letters=130`.
4. WebKit-proef met `backups/rooktest-groot-3000.json`: Start, Profiel, Zoeken en de zaal rollen vloeiend, niets blijft leeg, niets knippert.
5. iOS-simulator (`npm run ios:sim`): opstartscherm, inlogscherm, statusbalk en de donkere rand boven en onder. Verder kom je daar niet zonder account.
6. Toegankelijk: elk icoon heeft een label, de volgorde klopt, tekst op elk vlak is goed leesbaar (contrast 4,5 of meer; grote letters 3).
7. `git status --short` is leeg en er staat geen echte naam, e-mail of backup in git.

Zet het laatste vinkje, vul **Voor Laurens** aan en schrijf het eindverslag zoals het plan het vraagt.
