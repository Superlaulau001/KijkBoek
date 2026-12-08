# KijkBoek – projectinstructies voor Claude Code

Antwoord altijd in het Nederlands. Ik (Laurens) ben AI-student, geen ervaren app-developer: leg keuzes kort uit.

## Wat de app is

Een Letterboxd-achtige film-app: films loggen, beoordelen met sterren (0,5–5,0), kijklijst, eigen lijsten, cijfers/statistieken, een Ontdek-pagina met kleine films en nieuwe makers, en (straks) vrienden volgen en reviews.
De naam "KijkBoek" is tijdelijk. Zet de app-naam op één plek (een constante `APP_NAME`), nooit verspreid door de code.

## Huidige stand

- Een iPhone-webapp (PWA): `index.html` (alles in één bestand, ~260 KB), `sw.js` (service worker), `films.json`, `manifest.webmanifest`, `fonts/`, `icons/`, `splash/`.
- Gegevens staan alleen lokaal: IndexedDB (`kijkboek`, via het `Store`-object) en localStorage-sleutels `kb-*`. De TMDB-sleutel komt nu van de gebruiker zelf (`kb-tmdb`).
- Tabs: Start, Ontdek, Zoeken, Vrienden (nu demo-inhoud), Cijfers.
- Cijfers worden intern opgeslagen als 10–100 in stappen van 2 en getoond als sterren (`fmtR`, `toStep`).
- Clips (YouTube-trailers) staat uit met `CLIPS_AAN = false`. Laat dat zo: geen YouTube-speler in de app.
- `privacy.html` is een concept-privacybeleid voor de versie met accounts.

## Doel

Een echte iOS-app in de App Store (eerst alleen Nederland), met accounts en sociale functies.

- iOS-wrapper: Capacitor (voorstel; overleg als je iets anders beter vindt).
- Backend: Supabase, project in regio Frankfurt (EU). Inloggen met e-mail (+ later Inloggen met Apple).
- Verplicht voor de lancering (Apple/AVG): account verwijderen in de app, gegevens downloaden, melden + blokkeren + filter voor gebruikersinhoud, minimumleeftijd 16 (vinkje bij registratie), profielen standaard openbaar met optie privé.
- Bestaande lokale gegevens moeten bij de eerste keer inloggen naar het account worden overgezet, zonder verlies.

## Commercieel: nu niet, later misschien

- De app is nu gratis en niet-commercieel: geen inkomsten van welke soort ook (geen advertenties, geen betaalde functies, geen affiliate-links waaraan ik verdien, geen betaalde plaatsing voor makers). Daardoor mag ik TMDB gratis gebruiken.
- Als de app genoeg gebruikers krijgt, wil ik later wel geld verdienen (bijvoorbeeld sponsors, advertenties of betaalde uitlichting op Ontdek). Dan is eerst een commerciële licentie van TMDB nodig, plus KvK, btw en een nieuw privacybeleid.
- Bouw daarom zo dat dit later makkelijk kan, zonder het nu te bouwen:
  - Alle TMDB-aanroepen via één plek (één module of een Supabase Edge Function), zodat ik later makkelijk een andere sleutel of databron kan gebruiken.
  - Houd ruimte in het ontwerp voor een gesponsord of uitgelicht item op Ontdek, maar bouw geen betaal- of advertentiefunctie.
- Voeg nooit zelf iets toe dat geld oplevert of kan opleveren. Twijfel je of iets als commercieel telt, vraag het mij eerst.

## Supabase-regels (belangrijk)

- RLS staat automatisch aan op nieuwe tabellen; API-toegang tot nieuwe tabellen moet per tabel expliciet worden gegeven (GRANT). Schrijf voor elke tabel bewust RLS-policies.
- Databasewijzigingen alleen via migraties in `supabase/migrations/`, nooit door te klikken in het dashboard.
- Na elke databasewijziging: Security Advisor controleren.
- In de app alleen de publishable key (`sb_publishable_…`). De secret key en het databasewachtwoord nooit in code, nooit in git: die staan in `.env` (staat in `.gitignore`).
- Vraag het mij altijd vóór `supabase db push` of iets anders dat de echte database verandert.
- Test RLS met twee testaccounts: account B mag de privégegevens van A niet zien.

## Wat niet mag

- Geen tracking, analytics of advertenties toevoegen (het privacybeleid belooft dat).
- TMDB-logo + de zin "This application uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB." en de JustWatch-vermelding bij streaminggegevens moeten blijven.
- TMDB-gegevens (ook in caches, IndexedDB en straks Supabase) maximaal 6 maanden bewaren; daarna verversen of verwijderen.
- TMDB-gegevens nooit gebruiken voor AI of machine learning (niet om modellen te trainen, niet als invoer voor een AI-model).
- Letterboxd alleen in tekst noemen, geen logo.
- Sla je nieuwe persoonsgegevens op, zeg het dan, zodat `privacy.html` wordt bijgewerkt.

## Werkwijze

- Grote taken: eerst een kort plan, dan in kleine stappen bouwen. Na elke werkende stap een git-commit met een duidelijke Nederlandse beschrijving.
- `index.html` is erg groot: lees het nooit in zijn geheel. Zoek met grep naar de functie of het stuk dat je nodig hebt en lees alleen dat deel.
- Bij elke wijziging aan de webapp: `VERSIE` in `sw.js` en `VERSION` in `index.html` ophogen.
- Na een JavaScript-wijziging: controleer de syntax (bijvoorbeeld met `node --check` op het script).
- UI-teksten in het Nederlands, kort en vriendelijk.
- Vraag eerst voordat je bestanden verwijdert, nieuwe dependencies toevoegt of `git push` doet.

## Compact instructions

Bewaar bij samenvatten: het huidige doel, gewijzigde bestanden, genomen beslissingen, openstaande fouten en de volgende stap.
