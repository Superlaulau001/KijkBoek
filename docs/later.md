# Later

Verbeteringen en taken die tijdens de herbouw opvallen, maar nu bewust niet worden gedaan.

## Ontwerpfase

- Capacitor-plugins: `@capacitor/status-bar`, `@capacitor/splash-screen`, `@capacitor/keyboard`.
- Safe areas netjes afhandelen in de native app.
- Terugvegen (swipe back) in sheets en schermen.
- App-icoon en splash maken met `@capacitor/assets`.

## Vóór de release

- Stap 10 (iOS): nl en en als lokalisaties in het Xcode-project, en `InfoPlist.strings` voor de toestemmingsteksten (nl + en).
- De Edge Function voor TMDB (zie roadmap) kan `translations` op de server inkorten tot alleen en + nl: het antwoord is nu ca. 30 KB groter per film.
- `capacitor.config.json` appId (`nl.oegema.filmapp`) definitief maken zodra de app in App Store Connect bestaat.
- `APP_NAME` definitief kiezen (nu placeholder "KijkBoek").
- `films.json` is TMDB-data van 3 december 2026: vóór 1 juni 2027 verversen (vanaf 2 mei waarschuwt `npm run regels`) en `FILMS_JSON_DATUM` aanpassen (daarna gebruikt de app hem niet meer en faalt de release-build). Er is nog geen script om hem te maken.
- Fase 1: `films.json` vervangen door zoeken via de server (Supabase-tabel met id + titel, ververst met een cron-job), zodat de app geen grote TMDB-lijst meer meelevert.
- De Edge Function voor TMDB (fase 1) krijgt een centrale cache: die moet dezelfde 6-maandenregel volgen (`at` per record, verversen/weg na 180 dagen, net als `core/tmdb/bewaar.js`).
- iOS-app (Capacitor): de service worker en dus de posterbakken werken daar niet. Bekijken hoe de beeldcache van de WebView zich gedraagt (TMDB-posters niet langer dan 180 dagen), eventueel een eigen postercache met datum.

## Gevonden tijdens de herbouw

- `store.exportAll()` ('Mijn gegevens downloaden') heeft nu dezelfde inhoud als de oude backup. Voor de AVG moet hij straks ook de swipe-'nee'-lijst, instellingen en (fase 1/2) accountgegevens bevatten.
- Thema: `<html data-theme="dark">` staat vast tot de ontwerpfase, omdat de oude opmaak alleen donker kan. Daarna licht/donker volgens het apparaat (tokens zijn er al).
- De oude CSS (`src/legacy/app.css`) heeft nog veel losse kleuren en px-waarden. Bewuste keuze in stap 5: de CSS blijft in één bestand tot de ontwerpfase, omdat het uiterlijk dan toch opnieuw wordt gemaakt. Dan per feature een `style.css` met alleen tokens.
- Kleuren per cijfer (`core/rating-color.js`) naar tokens.css verplaatsen.
- De oude code roept nog direct `navigator.vibrate` aan (sterren, snel raten): vervangen door `feedback('ster-tik')` e.d.
- Onbereikbare code uit de oude app niet meegenomen in stap 5: plus/min-knoppen bij het cijfer (`data-step`), 'Regisseurs en acteurs' (`drawPeople`, `ratingsPeople`), `miniPerson`, `personScore`, `logHtml`, `peopleStats`.
- 'Film zelf toevoegen' (sheet `add`) werkt nog, maar er is geen knop naartoe (de zoekpagina zegt wel "voeg de film zelf toe"). In de ontwerpfase een knop toevoegen of de tekst aanpassen.
- Zoeken → Studio → 'A24' (snelkeuze) geeft "Geen films gevonden" (was al zo in de oude app). Waarschijnlijk kiest `resolveId('company', 'A24')` een verkeerd bedrijf; uitzoeken.
- Teksten "Koppel je TMDB-sleutel bij Gegevens" (Zoeken, Jaaroverzicht) kloppen niet meer nu gebruikers geen eigen sleutel invullen; in de ontwerpfase vervangen door een melding 'TMDB is nu niet bereikbaar'.
- `src/ui/shelf.js` wordt nog nergens gebruikt; in de ontwerpfase inzetten voor de planken op Start en Ontdek (met ruimte voor een gesponsord item).
- Stap 9: de herstelacties in `core/store/fixes.js` (`fixLetterboxdOnce`, `mergeRewatchesOnce`, `starsOnce`) zijn alleen voor v2-gegevens. Verwijderen samen met het archief (oude IndexedDB-store `films`, `kb-docs`, `kb-lijsten`, `kb-mensen`, `kb-services`, `kb-swipe-nee`, `kb-voor-*`); daarna kunnen ook de vlaggen `kb-fix-*` weg (nu uitgezonderd bij 'Alles wissen').
- Features passen filmdocumenten nog direct aan (`d.logs.push`, `d.logs[i] = …`) en roepen daarna `store.films.put(d)` aan; de store zoekt zelf uit welke kijkbeurten nieuw, gewijzigd of weg zijn. Later eventueel een eigen API (`store.logs.put/remove`), zodat dat vergelijken niet meer nodig is.
- Lijsten worden nu gesorteerd op `created_at` (nieuwste eerst). Lijsten uit een backup-import komen daardoor op hun oorspronkelijke datum te staan, niet meer achteraan.
- Reserve-opslag (localStorage, alleen als IndexedDB niet werkt): een schrijfactie over meerdere stores kan halverwege mislukken (opslag vol), zonder transactie zoals in IndexedDB. Zeldzaam; bij de sync opnieuw bekijken.
- Na een mislukte migratie ('opslag vol') zie je alleen een korte melding en een lege app. Beter: een blijvende melding met uitleg, en de oude gegevens alleen-lezen tonen.
- `node --test` geeft een ExperimentalWarning over `localStorage` (Node 26 heeft een eigen localStorage; de tests zetten een nep-versie). Onschuldig; eventueel stil maken met `--no-experimental-webstorage` in het testscript.
- Bij films die niet Engelstalig zijn: de originele titel klein onder de Engelse titel tonen (stap 7 koos voor altijd Engelse titels).
- Als regio US aangaat (`flags.regioUS`): de standaardregio afleiden van de regio van het toestel, in plaats van altijd NL.
- Leeftijdsfilter bij Zoeken gebruikt altijd Kijkwijzer (`certification_country=NL`, `zoeken/cert.js`), ook bij regio US. Bij een echte US-lancering eventueel de Amerikaanse leeftijdsclassificatie (MPAA) per regio.
- Gekozen streamingdiensten per regio onthouden (nu één selectie; Instellingen toont alleen de diensten die in de huidige regio bestaan).
- Rooktest: een paar stappen (Start, persoon, zoeken) hebben soms timing-ruis. Beter wachten tot de TMDB-wachtrij leeg is in plaats van een vaste wachttijd.
- `docs/nieuwe-functie.md` (stappenplan voor een nieuwe functie) bestaat nog niet, terwijl CLAUDE.md en plan-basis ernaar verwijzen. Schrijven, met o.a. vlag, nl/en-teksten (meervoud via `{one, other}`), tokens en de rooktest.
- 6-maandenregel, randgeval: lukt het verversen van een eigen film maandenlang niet (film verwijderd bij TMDB, of lang offline), dan blijft de titel in je eigen record staan (anders verdwijnt hij uit je dagboek). De meta zelf gaat wel weg na 180 dagen. Eventueel later een datum per eigen record (`tmdb_at`) en dan een melding.
- Bij het verversen van titels krijgen eigen filmrecords `dirty = 1`. Straks bij de sync: titelwijzigingen van TMDB niet als 'wijziging door de gebruiker' behandelen (of de titel op de server uit de TMDB-cache halen).
