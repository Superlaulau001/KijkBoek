# Later

Verbeteringen en taken die tijdens de herbouw opvallen, maar nu bewust niet worden gedaan.

## Ontwerpfase

- Capacitor-plugins: `@capacitor/status-bar`, `@capacitor/splash-screen`, `@capacitor/keyboard`.
- Safe areas netjes afhandelen in de native app.
- Terugvegen (swipe back) in sheets en schermen.
- App-icoon: een scherp bronbestand van 1024 px (nu `icon-512.png` opgeschaald door `tools/ios-native.mjs`).
- Opstartscherm iOS: meekleuren met licht/donker zodra beide thema's er zijn (nu vast de donkere kleur uit `tokens.css`).

## Vóór de release

- iOS: `InfoPlist.strings` (nl + en) voor toestemmingsteksten, zodra de app een toestemming vraagt (push, foto's). De talen zelf staan al in `Info.plist`.
- iOS: het buildnummer (`CURRENT_PROJECT_VERSION`, nu 1) moet bij elke upload naar TestFlight omhoog: automatisch laten doen (bijv. in `tools/ios-native.mjs` of de upload-workflow).
- iOS: `UIRequiredDeviceCapabilities` staat op `armv7` (standaard van Capacitor); vóór de App Store controleren of `arm64` hoort.
- iOS: de App Store-versie zonder `films.json` en zonder TMDB-sleutel in de app (alles via de Edge Function, fase 1). Nu zitten beide in de app-build, net als in de PWA.
- iOS: bij een vol toestel kan iOS de opslag van de WebView wissen. Met de sync van fase 1 is dat geen verlies (lokaal is dan alleen cache); tot die tijd alleen testgebruik.
- iOS: de simulator logt veel `WEBP ... failed`-meldingen bij het laden van afbeeldingen, terwijl de posters wel zichtbaar zijn. Op de iPhone controleren of er ergens een plaatje ontbreekt.
- Apple Developer-account: als persoon of als organisatie (L.H.O. Enterprise; daarvoor is een gratis D-U-N-S-nummer nodig, en dan staat de bedrijfsnaam als verkoper in de App Store). Kiezen vóór de app in App Store Connect komt. Een bedrijf als uitgever maakt de app niet vanzelf commercieel (geen inkomsten), maar check dan de TMDB-voorwaarden.
- De Edge Function voor TMDB (zie roadmap) kan `translations` op de server inkorten tot alleen en + nl: het antwoord is nu ca. 30 KB groter per film.
- Bundle-ID `nl.lhoenterprise.filmapp` (`capacitor.config.json` en het Xcode-project): ligt vast zodra de app in App Store Connect bestaat. Tot dan nog vrij te veranderen (dan wel opnieuw instellen bij Inloggen met Apple en push).
- `APP_NAME` definitief kiezen (nu placeholder "KijkBoek").
- `films.json` heeft originele titels (het exportbestand van TMDB heeft geen Engelse titels), terwijl de app Engelse titels toont. Offline vind je 'Parasite' dus niet onder die naam (online wel). Lost zich op met zoeken via de server (fase 1, roadmap).
- Fase 1: `films.json` vervangen door zoeken via de server: staat in de roadmap (fase 1).
- De Edge Function voor TMDB (fase 1) krijgt een centrale cache: die moet dezelfde 6-maandenregel volgen (`at` per record, verversen/weg na 180 dagen, net als `core/tmdb/bewaar.js`).
- iOS-app (Capacitor): de service worker en dus de posterbakken werken daar niet. Bekijken hoe de beeldcache van de WebView zich gedraagt (TMDB-posters niet langer dan 180 dagen), eventueel een eigen postercache met datum.

## Gevonden tijdens de herbouw

- `store.exportAll()` ('Mijn gegevens downloaden') heeft nu dezelfde inhoud als de oude backup. Voor de AVG moet hij straks ook de swipe-'nee'-lijst, instellingen en (fase 1/2) accountgegevens bevatten.
- Thema: `<html data-theme="dark">` staat vast tot de ontwerpfase, omdat de oude opmaak alleen donker kan. Daarna licht/donker volgens het apparaat (tokens zijn er al).
- De oude CSS (`src/styles/oud.css`) heeft nog veel losse kleuren en px-waarden. Bewuste keuze in stap 5: de CSS blijft in één bestand tot de ontwerpfase, omdat het uiterlijk dan toch opnieuw wordt gemaakt. Dan per feature een `style.css` met alleen tokens.
- ~~Kleuren per cijfer (`core/rating-color.js`) naar tokens.css verplaatsen.~~ Gedaan in nachtwerk C2 (`--cijfer-*`, `--track`).
- Onbereikbare code uit de oude app niet meegenomen in stap 5: plus/min-knoppen bij het cijfer (`data-step`), 'Regisseurs en acteurs' (`drawPeople`, `ratingsPeople`), `miniPerson`, `personScore`, `logHtml`, `peopleStats`.
- 'Film zelf toevoegen' (sheet `add`) werkt nog, maar er is geen knop naartoe (de zoekpagina zegt wel "voeg de film zelf toe"). In de ontwerpfase een knop toevoegen of de tekst aanpassen.
- Zoeken → Studio → 'A24' (snelkeuze) geeft "Geen films gevonden" (was al zo in de oude app). Waarschijnlijk kiest `resolveId('company', 'A24')` een verkeerd bedrijf; uitzoeken.
- Teksten "Koppel je TMDB-sleutel bij Gegevens" (Zoeken, Jaaroverzicht) kloppen niet meer nu gebruikers geen eigen sleutel invullen; in de ontwerpfase vervangen door een melding 'TMDB is nu niet bereikbaar'.
- `src/ui/shelf.js` wordt nog nergens gebruikt; in de ontwerpfase inzetten voor de planken op Start en Ontdek (met ruimte voor een gesponsord item).
- Omzetcode v2 → v3 (`core/store/migrate.js`, de v2-tak in `local.js`, `archief.js`, `kb-v3-sinds`) pas weghalen als geen toestel meer de oude app heeft: ruim na stap 11 en na de overstap naar accounts (adopt in fase 1). Ook de rooktest-modus `--v2` kan dan weg.
- Features passen filmdocumenten nog direct aan (`d.logs.push`, `d.logs[i] = …`) en roepen daarna `store.films.put(d)` aan; de store zoekt zelf uit welke kijkbeurten nieuw, gewijzigd of weg zijn. Later eventueel een eigen API (`store.logs.put/remove`), zodat dat vergelijken niet meer nodig is.
- Lijsten worden nu gesorteerd op `created_at` (nieuwste eerst). Lijsten uit een backup-import komen daardoor op hun oorspronkelijke datum te staan, niet meer achteraan.
- Reserve-opslag (localStorage, alleen als IndexedDB niet werkt): een schrijfactie over meerdere stores kan halverwege mislukken (opslag vol), zonder transactie zoals in IndexedDB. Zeldzaam; bij de sync opnieuw bekijken.
- Na een mislukte migratie ('opslag vol') zie je alleen een korte melding en een lege app. Beter: een blijvende melding met uitleg, en de oude gegevens alleen-lezen tonen.
- ~~`node --test` geeft een ExperimentalWarning over `localStorage`.~~ Gedaan in nachtwerk C4 (`tools/test.mjs`).
- Bij films die niet Engelstalig zijn: de originele titel klein onder de Engelse titel tonen (stap 7 koos voor altijd Engelse titels).
- Als regio US aangaat (`flags.regioUS`): de standaardregio afleiden van de regio van het toestel, in plaats van altijd NL.
- Leeftijdsfilter bij Zoeken gebruikt altijd Kijkwijzer (`certification_country=NL`, `zoeken/cert.js`), ook bij regio US. Bij een echte US-lancering eventueel de Amerikaanse leeftijdsclassificatie (MPAA) per regio.
- Gekozen streamingdiensten per regio onthouden (nu één selectie; Instellingen toont alleen de diensten die in de huidige regio bestaan).
- Laden met alleen tekst ('Laden…') staat nog bij het filmscherm (details), Persoon ('Andere films laden…') en Snel raten: in de ontwerpfase ook plaatshouders (`ui/skelet.js`).
- `zoeken/screen.js` start zelf het laden (`brMaybeLoad` in `renderResults`); volgens de regels hoort dat in logic/index. Niet verplaatst in nachtwerk C1: `renderResults` wordt op 8 plekken aangeroepen en `brDone` roept hem na elk laadstapje opnieuw aan (dan start hij zo nodig de volgende pagina); verplaatsen kan alleen als die hele lus anders wordt opgezet. Bij de ontwerpfase rechtzetten. Zelfde voor `instellingen/screen.js` (`laadDiensten` geeft de staat terug die het scherm tekent en haalt de lijst op als die er nog niet is): splitsen in 'staat lezen' (scherm) en 'laden' (index/actions).
- ~~Rooktest: timing-ruis in Start, persoon, zoeken.~~ Gedaan in nachtwerk C4 (wachten op `tmdbRustig()`).
- 6-maandenregel, randgeval: lukt het verversen van een eigen film maandenlang niet (film verwijderd bij TMDB, of lang offline), dan blijft de titel in je eigen record staan (anders verdwijnt hij uit je dagboek). De meta zelf gaat wel weg na 180 dagen. Eventueel later een datum per eigen record (`tmdb_at`) en dan een melding.
- Bij het verversen van titels krijgen eigen filmrecords `dirty = 1`. Straks bij de sync: titelwijzigingen van TMDB niet als 'wijziging door de gebruiker' behandelen (of de titel op de server uit de TMDB-cache halen).
- 'Raad een film aan' zonder filmgegevens opent nog Instellingen (`zoeken/actions.js`, fout 'sleutel'), uit de tijd van de eigen TMDB-sleutel. De melding is al aangepast (nachtwerk A3); Instellingen openen kan weg. Clips (staat uit) zegt nog 'Vul je sleutel in bij Gegevens' (`clips/nl.json`).
- Rooktest nl: de lijst met streaminglogo's in `attributen` wisselt soms per run (TMDB levert dan een dienst meer, bijv. 'Netflix Kids' of 'Cultpix'); gezien bij nachtwerk D3 (de Engelse run gaf toen 0 verschillen). Eventueel in `vergelijk.py` de 'alt'/'title' van dienstlogo's apart tonen als 'TMDB-ruis' in plaats van als verschil.
- **Postercache in de iOS-app (voorstel, nachtwerk E3).** In de iOS-app draait geen service worker (`core/pwa.js` slaat hem over, en WKWebView kent ze niet: `'serviceWorker' in navigator` is daar `false`). Posters komen daar nu alleen uit de gewone HTTP-cache van de WebView, waar de app geen grip op heeft: geen offline-garantie en geen 6-maandenregel. Gemeten in de simulator (iOS 27.2, `capacitor://localhost`):
  - `isSecureContext` is `true` en `caches` bestaat.
  - `fetch` van image.tmdb.org met `mode: 'cors'` geeft 200, type `cors`. `cache.put` en `cache.match` werken (6652 bytes terug).
  - **Na het afsluiten en opnieuw starten van de app staat de poster er nog.**
  - `navigator.storage.estimate()` geeft een quota van ~9,8 GB en `navigator.storage.persist` bestaat.

  Voorstel:
  - Een klein `core/posters.js`, alleen actief als `isNative()`, dat een poster ophaalt met `fetch` en in de Cache API zet. Het gebruikt dezelfde bakken per 90 dagen als `src/pwa/sw.template.js` (lezen uit de huidige en de vorige bak, oudere weg), zodat een poster nooit ouder is dan 180 dagen.
  - Het geeft een `blob:`-URL terug voor `<img>`. Houd die URL's in een kleine Map (bijv. maximaal 300) en roep `URL.revokeObjectURL` aan voor wat eruit valt, anders groeit het geheugen.
  - Haal de bak-logica uit het sjabloon in een gedeeld puur bestand. Nu staat die tussen markeringen voor `test/bewaar.test.js`.
  - Opruimen gebeurt bij de start (`opRustigMoment`), net als `ruimBakkenOp`. Bovenop de bakken komt een maximum van 1500 posters per bak, zoals `trim` in de service worker.
  - 'Alles wissen' en 'TMDB-gegevens wissen' (`core/films.js`) verwijderen al alle `kijkboek-posters*`-bakken; dat werkt dan vanzelf ook in de app.
  - Achter een vlag (`flags.posterCacheNative`), en op de iPhone testen of de posters na een paar dagen nog offline te zien zijn.

  Niet getest: of iOS deze opslag wist als de telefoon vol raakt. Behandel hem daarom als cache die mag verdwijnen (de app haalt de poster dan gewoon opnieuw op). Niet gebouwd (nachtwerk: alleen onderzoek).
