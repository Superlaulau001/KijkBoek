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

- TMDB-wachtrij (`want`/`pump`) en de `META`-cache staan nog in `src/legacy/app.js`; ze verhuizen samen met de store (stap 3/5) naar `core/tmdb/queue.js`.
- Teksten als "Kijken in Nederland" en de NL-tijdzone (`Europe/Amsterdam` bij weekkeuze) zijn nog vast; bij stap 7 (regio) laten meegaan met de regio.
- Eén TMDB-aanroep vraagt bewust `nl-NL` (lijst met streamingdiensten); bij stap 7 laten meegaan met de app-taal.
- `store.exportAll()` ('Mijn gegevens downloaden') heeft nu dezelfde inhoud als de oude backup. Voor de AVG moet hij straks ook de swipe-'nee'-lijst, instellingen en (fase 1/2) accountgegevens bevatten.
- `store.prefs.setSync` bestaat alleen voor de oude code (die direct wil weten of opslaan lukte); weghalen zodra lijsten, mensen en diensten via `logic.js` lopen.
- Thema: `<html data-theme="dark">` staat vast tot de ontwerpfase, omdat de oude opmaak alleen donker kan. Daarna licht/donker volgens het apparaat (tokens zijn er al).
- De oude CSS (`src/legacy/app.css`) heeft nog veel losse kleuren en px-waarden; die gaan per feature naar tokens als de feature-CSS wordt gesplitst (stap 5).
- Kleuren per cijfer (`core/rating-color.js`) naar tokens.css verplaatsen.
- De oude code roept nog direct `navigator.vibrate` aan (sterren, snel raten): vervangen door `feedback('ster-tik')` e.d.
- Taal staat vast op Nederlands (`core/settings.js`, standaard `taal: 'nl'`); in stap 7 wordt de standaard 'auto' (apparaattaal) met keuze in Instellingen.

