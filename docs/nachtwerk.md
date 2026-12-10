# Nachtwerk: achtergrondwerk zonder ontwerp

Takenlijst voor een zelfstandige werksessie (bijv. 's nachts), opgesteld 10 december 2026 na stap 10g (versie 10.12).
Alleen werk "onder de motorkap": fouten, snelheid, opruimen, veiligheid, tests en voorbereiding. **Geen ontwerpwerk**
(geen nieuwe schermen, geen ander uiterlijk; dat is de ontwerpfase in `docs/later.md`).

## De prompt

Plak dit in Claude Code (of laat het nachtscript het meegeven):

```
Je werkt zelfstandig; Laurens slaapt en kan niets beantwoorden. Lees CLAUDE.md en docs/nachtwerk.md en werk de taken
in docs/nachtwerk.md in volgorde af, volgens de spelregels daar. Begin bij de eerste taak die nog niet op 'klaar' staat.
Vraag niets aan Laurens: kies bij twijfel de veiligste aanbevolen optie en schrijf je keuze onder 'Keuzes'. Lukt een taak
niet binnen de tijd, zet hem op 'overgeslagen' met de reden en ga door. Sluit af met een verslag onder 'Verslag'.
```

## Spelregels voor de nacht

- **Mag zonder vragen:** bestanden in het project aanpassen of nieuw maken; `npm run …` (check, test, regels, build, ios:sim), `node`, `python3` voor kleine scripts, de rooktest; `git add` en `git commit` op branch `basis`.
- **Mag niet (ook niet als het lijkt te helpen):** `git push`, `supabase …` of iets dat een echte database of dienst verandert, bestanden verwijderen (ongebruikte bestanden alleen noemen in het verslag), nieuwe pakketten installeren, iets buiten de projectmap aanpassen, de echte backup in `backups/` veranderen (alleen lezen/importeren in de test-Chrome).
- **Per taak:** eerst kort lezen (alleen de bestanden van die taak), dan bouwen, dan `npm run check`, `npm test`, `npm run regels`, `npm run build`. Bij iets wat je in de app ziet of merkt: ook de rooktest nl en `--taal=en` (zie `tools/rooktest/README.md`), verschillen verklaren, referenties bijwerken, `VERSION` in `src/app.config.js` ophogen en `node tools/ios-native.mjs` draaien. Daarna één commit per taak, Nederlandse beschrijving, eindigend op `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Gedrag blijft gelijk**, tenzij de taak zegt dat het moet veranderen. Twijfel = niet doen en opschrijven.
- **Tijd:** houd je aan de tijd per taak. Liever vijf taken af dan tien half.
- **Alle regels uit CLAUDE.md blijven gelden** (t() met nl + en, tokens, fetch/localStorage alleen in core, 6-maandenregel, geen tracking, TMDB nooit voor AI).
- Zet bij elke taak de status: `open` → `klaar (commit abc1234)` of `overgeslagen (reden)`.

## Taken (in volgorde van belang)

### A. Fouten

- **A1. Verwijderknop ontbreekt bij snel geraten films** (45 min) — `open`
  Laurens ziet bij films die hij via Snel raten als gezien markeerde geen knop "Verwijderen" onder "Eerder gekeken"; in de browser was dat niet na te doen (zie gesprek 10 december). Onderzoek: importeer `backups/kijkboek-backup-2026-12-09.json` in de test-Chrome, raat films snel (met en zonder sterren, ook 'Wil ik zien' en daarna 'Gezien', en Ongedaan maken), en open ze via elke route (Start, Profiel/Films, Dagboek, Zoeken, Kijklijst, een lijst, Cijfers). Kijk ook in de iOS-simulator (`npm run ios:sim`). Klaar: oorzaak gevonden, opgelost en met een test; of een verslag van wat je hebt geprobeerd en welke screenshot of stap Laurens moet aanleveren.
- **A2. Studio-snelkeuze 'A24' geeft geen films** (30 min) — `open`
  Zoeken → Studio → A24 toont "Geen films gevonden". Waarschijnlijk kiest `resolveId('company', 'A24')` een verkeerd bedrijf. Repareer (bijv. bij meerdere treffers de juiste kiezen, of vaste TMDB-id's voor de snelkeuzes), met een test.
- **A3. Verouderde teksten over een eigen TMDB-sleutel** (20 min) — `open`
  `koppelTmdb` in zoeken, ontdek en dagboek zegt nog "Koppel je TMDB-sleutel bij Gegevens", maar gebruikers vullen geen sleutel meer in. Vervang door een korte melding dat filmgegevens nu niet bereikbaar zijn (nl + en), zonder knop naar Gegevens. Alleen tekst en die knop, verder niets aan het scherm.

### B. Snelheid en zuinigheid

- **B1. Opstart meten** (20 min) — `open`
  Meet in de test-Chrome (Playwright, met de echte backup) de tijd tot het eerste scherm, de JavaScript-tijd bij het starten en wat er bij de start allemaal geladen wordt. Schrijf de getallen in het verslag: dit is de nulmeting voor B2–B4.
- **B2. films.json niet meer bij elke start laden** (60 min) — `open`
  `public/films.json` is ±3,9 MB (±120.000 titels; het commentaar in `core/catalog.js` zegt nog 80.000) en wordt bij elke start opgehaald en verwerkt. Laad hem pas als hij nodig is (Zoeken voor het eerst open, of in een rustig moment na het eerste scherm). Zoeken moet precies hetzelfde blijven werken (rooktest-stap `zoeken`), ook offline. Meet daarna opnieuw.
- **B3. Zelden gebruikte delen apart laden** (60 min) — `open`
  De hoofd-JS is ±210 KB (73 KB gzip). Laad zelden gebruikte delen pas als ze nodig zijn (dynamic `import()`), bijvoorbeeld dev/backup, Letterboxd-import, de deelkaart (canvas) en clips (staat uit). Gedrag gelijk; meet de nieuwe grootte.
- **B4. Niet-dringend werk na de start** (30 min) — `open`
  Kijk wat er direct bij de start gebeurt (o.a. bewaarronde, archief-onderhoud, verversen van eigen films) en schuif wat niet nodig is voor het eerste scherm op naar een rustig moment. Gedrag gelijk.

### C. Opruimen en regels

- **C1. Schermen die zelf laden** (30 min) — `open`
  `zoeken/screen.js` start het laden (`brMaybeLoad` in `renderResults`) en `ontdek/screen.js` ook (`loadShelf` in `feed`). Volgens de regels hoort dat in logic/index of actions. Verplaatsen zonder gedragsverschil; zoek of er meer schermen zijn die dit doen.
- **C2. Kleuren per cijfer naar tokens.css** (40 min) — `open`
  `core/rating-color.js` heeft losse kleuren (uitzondering in `tools/check-regels.mjs`). Zet ze als variabelen in `src/styles/tokens.css`. Let op: de deelkaart tekent op een canvas en heeft echte kleurwaarden nodig. Haal daarna de uitzondering weg. Uiterlijk precies gelijk.
- **C3. Ongebruikte code en teksten** (30 min) — `open`
  Zoek exports die nergens gebruikt worden en sleutels in nl/en.json die nergens gebruikt worden, en haal die weg (binnen bestanden). Hele bestanden die ongebruikt lijken alleen noemen in het verslag (`ui/shelf.js` blijft: die is voor de ontwerpfase).
- **C4. Testwaarschuwing en rooktest-ruis** (40 min) — `open`
  Maak de ExperimentalWarning over `localStorage` bij `npm test` stil (bijv. `--no-experimental-webstorage`, als Node dat kent). Laat de rooktest wachten tot de TMDB-wachtrij leeg is, in plaats van een vaste wachttijd (stappen Start, persoon, zoeken), zodat er minder toevallige verschillen zijn.

### D. Veiligheid en privacy

- **D1. Controle op ingevoegde tekst (XSS)** (45 min) — `open`
  Controleer alle plekken waar tekst van de gebruiker of van buiten (reviews, lijstnamen, eigen films, titels van TMDB, Letterboxd-import, backup-import) in HTML terechtkomt: die moet door `esc()`. Repareer wat ontbreekt. Voeg zo mogelijk een controle toe aan `tools/check-regels.mjs` of een test.
- **D2. 'Mijn gegevens downloaden' compleet (AVG)** (30 min) — `open`
  `store.exportAll()` mist nog de swipe-'nee'-lijst en de instellingen/voorkeuren. Voeg ze toe; import moet oude backups blijven accepteren. Met test. Meld in het verslag dat `privacy.html` dit later moet noemen (geen nieuwe gegevens, wel een completere download).
- **D3. Backup-import robuust** (20 min) — `open`
  Controleer dat een kapot, leeg, verkeerd of heel groot bestand netjes wordt geweigerd met een melding, zonder dat bestaande gegevens veranderen. Test toevoegen voor wat nog niet getest is.

### E. iOS voorbereiden (zonder Apple-account)

- **E1. Buildnummer automatisch** (20 min) — `open`
  `CURRENT_PROJECT_VERSION` staat op 1 en moet bij elke TestFlight-upload omhoog. Laat `tools/ios-native.mjs` het zetten op iets dat altijd stijgt (bijv. het aantal commits, `git rev-list --count HEAD`). Met test.
- **E2. Apparaateis armv7** (15 min) — `open`
  `UIRequiredDeviceCapabilities` staat op `armv7` (standaard van Capacitor). Zoek uit wat juist is voor iOS 16+ (waarschijnlijk `arm64`), pas het aan via `tools/ios-native.mjs` en controleer met `npm run ios:sim`.
- **E3. Postercache in de iOS-app (alleen onderzoek)** (20 min) — `open`
  Zoek uit of de Cache API werkt in de iOS-app (`capacitor://localhost`, simulator). Schrijf een kort voorstel in `docs/later.md` (posters met datum, 6-maandenregel). Niet bouwen.

### F. Tests

- **F1. Testdekking** (60 min) — `open`
  Zoek pure modules zonder test (bijv. `core/format`, `core/store/records`, `core/catalog` zoeken, `zoeken/filters` brQuery-parameters, `core/seizoenen`, Letterboxd-import verwerken) en schrijf tests voor de belangrijkste. Alleen bestanden zonder DOM importeren (zie `docs/nieuwe-functie.md`).

### G. Plan voor fase 1 (alleen schrijven)

- **G1. Concept `docs/plan-fase1.md`** (45 min) — `open`
  Een plan voor fase 1 (Supabase), zoals plan-basis: tabellen, RLS-policies per tabel, sync (push `dirty`, pull op `updated_at`, laatste wint, serverklok), overzetten bij de eerste login (adopt), Edge Function voor TMDB met centrale cache en 6-maandenregel, zoeken via de server (films.json weg), account verwijderen, e-mail via eigen dienst, kosten (gratis/Pro). In stappen met akkoordmomenten voor Laurens. **Geen migraties uitvoeren, geen Supabase-aanroepen, niets bouwen.**

## Niet in de nacht (heeft Laurens nodig)

Stap 11 (backup van de iPhone, samenvoegen, push, Pages-instelling), testen op de iPhone, Apple Developer-account, alles met de echte Supabase-database, de definitieve app-naam, en alle ontwerpwerk.

## Keuzes

(Hier schrijft de nachtsessie elke keuze die hij zelf heeft gemaakt, met de reden.)

## Verslag

(Hier komt aan het eind: wat er af is met commits, wat is overgeslagen en waarom, meetresultaten van B, en wat Laurens 's ochtends moet bekijken of testen.)
