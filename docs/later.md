# Later

Verbeteringen en taken die tijdens de herbouw opvallen, maar nu bewust niet worden gedaan.

## Ontwerpfase

- Capacitor-plugins: `@capacitor/status-bar`, `@capacitor/splash-screen`, `@capacitor/keyboard`.
- Safe areas netjes afhandelen in de native app.
- Terugvegen (swipe back) in sheets en schermen.
- App-icoon en splash maken met `@capacitor/assets`.

## Vóór de release

- `capacitor.config.json` appId (`nl.oegema.filmapp`) definitief maken zodra de app in App Store Connect bestaat.
- `APP_NAME` definitief kiezen (nu placeholder "KijkBoek").
- `films.json` is TMDB-data van 3 december 2026: vóór 3 juni 2027 verversen (6-maandenregel).

## Gevonden tijdens de herbouw

- Teksten als "Kijken in Nederland" en de NL-tijdzone (`Europe/Amsterdam` bij weekkeuze) zijn nog vast; bij stap 7 (regio) laten meegaan met de regio.
- Eén TMDB-aanroep vraagt bewust `nl-NL` (lijst met streamingdiensten); bij stap 7 laten meegaan met de app-taal.
- `store.exportAll()` ('Mijn gegevens downloaden') heeft nu dezelfde inhoud als de oude backup. Voor de AVG moet hij straks ook de swipe-'nee'-lijst, instellingen en (fase 1/2) accountgegevens bevatten.
- Thema: `<html data-theme="dark">` staat vast tot de ontwerpfase, omdat de oude opmaak alleen donker kan. Daarna licht/donker volgens het apparaat (tokens zijn er al).
- De oude CSS (`src/legacy/app.css`) heeft nog veel losse kleuren en px-waarden. Bewuste keuze in stap 5: de CSS blijft in één bestand tot de ontwerpfase, omdat het uiterlijk dan toch opnieuw wordt gemaakt. Dan per feature een `style.css` met alleen tokens.
- Kleuren per cijfer (`core/rating-color.js`) naar tokens.css verplaatsen.
- De oude code roept nog direct `navigator.vibrate` aan (sterren, snel raten): vervangen door `feedback('ster-tik')` e.d.
- Taal staat vast op Nederlands (`core/settings.js`, standaard `taal: 'nl'`); in stap 7 wordt de standaard 'auto' (apparaattaal) met keuze in Instellingen.
- Onbereikbare code uit de oude app niet meegenomen in stap 5: plus/min-knoppen bij het cijfer (`data-step`), 'Regisseurs en acteurs' (`drawPeople`, `ratingsPeople`), `miniPerson`, `personScore`, `logHtml`, `peopleStats`.
- 'Film zelf toevoegen' (sheet `add`) werkt nog, maar er is geen knop naartoe (de zoekpagina zegt wel "voeg de film zelf toe"). In de ontwerpfase een knop toevoegen of de tekst aanpassen.
- De aria-labels van de knoppen in de titelbalk (`index.html`: Gegevens en backup, Kijklijst, Terug) staan nog vast in het Nederlands; in stap 7 via `t()` zetten.
- Zoeken → Studio → 'A24' (snelkeuze) geeft "Geen films gevonden" (was al zo in de oude app). Waarschijnlijk kiest `resolveId('company', 'A24')` een verkeerd bedrijf; uitzoeken.
- Teksten "Koppel je TMDB-sleutel bij Gegevens" (Zoeken, Jaaroverzicht) kloppen niet meer nu gebruikers geen eigen sleutel invullen; in de ontwerpfase vervangen door een melding 'TMDB is nu niet bereikbaar'.
- `src/ui/shelf.js` wordt nog nergens gebruikt; in de ontwerpfase inzetten voor de planken op Start en Ontdek (met ruimte voor een gesponsord item).
- Teksten met Nederlandse data (`MAAND`, `MKORT`, `DAG` in `core/format.js`) en `toLocaleString('nl-NL')` bij Zoeken: in stap 7 via de app-taal.
- Stap 9: de herstelacties in `core/store/fixes.js` (`fixLetterboxdOnce`, `mergeRewatchesOnce`, `starsOnce`) zijn alleen voor v2-gegevens. Verwijderen samen met het archief (oude IndexedDB-store `films`, `kb-docs`, `kb-lijsten`, `kb-mensen`, `kb-services`, `kb-swipe-nee`, `kb-voor-*`); daarna kunnen ook de vlaggen `kb-fix-*` weg (nu uitgezonderd bij 'Alles wissen').
- Features passen filmdocumenten nog direct aan (`d.logs.push`, `d.logs[i] = …`) en roepen daarna `store.films.put(d)` aan; de store zoekt zelf uit welke kijkbeurten nieuw, gewijzigd of weg zijn. Later eventueel een eigen API (`store.logs.put/remove`), zodat dat vergelijken niet meer nodig is.
- Lijsten worden nu gesorteerd op `created_at` (nieuwste eerst). Lijsten uit een backup-import komen daardoor op hun oorspronkelijke datum te staan, niet meer achteraan.
- Reserve-opslag (localStorage, alleen als IndexedDB niet werkt): een schrijfactie over meerdere stores kan halverwege mislukken (opslag vol), zonder transactie zoals in IndexedDB. Zeldzaam; bij de sync opnieuw bekijken.
- Na een mislukte migratie ('opslag vol') zie je alleen een korte melding en een lege app. Beter: een blijvende melding met uitleg, en de oude gegevens alleen-lezen tonen.
- `node --test` geeft een ExperimentalWarning over `localStorage` (Node 26 heeft een eigen localStorage; de tests zetten een nep-versie). Onschuldig; eventueel stil maken met `--no-experimental-webstorage` in het testscript.
