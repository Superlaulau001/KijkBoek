# KijkBoek – projectinstructies voor Claude Code

Antwoord altijd in het Nederlands. Ik (Laurens) ben AI-student, geen ervaren app-developer: leg keuzes kort uit.

## Wat de app is

Een Letterboxd-achtige film-app: films loggen, beoordelen met sterren (0,5–5,0), kijklijst, eigen lijsten, cijfers/statistieken, een Ontdek-pagina met kleine films en nieuwe makers, en (straks) vrienden (wederzijds, geen eenzijdig volgen), chat, groepen en reviews.
De naam "KijkBoek" is tijdelijk. Zet de app-naam op één plek (een constante `APP_NAME`), nooit verspreid door de code.

## Eerst lezen (tokens besparen)

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): lagen, mappen, gegevensstroom. Lees daarna alleen de bestanden van de feature waar je aan werkt.
- [docs/plan-basis.md](docs/plan-basis.md): het lopende herbouwplan (branch `basis`) met stappen en regels.
- [docs/roadmap.md](docs/roadmap.md): wat hierna komt. Houd bij elke keuze rekening met deze functies, maar bouw ze pas in hun fase.
- [docs/later.md](docs/later.md): verbeteringen die je onderweg ziet, schrijf je hier op in plaats van ze meteen te doen.

## Huidige stand

- Herbouw bezig op branch `basis` (Vite + Capacitor, code per functie in `src/`). Stappen 0–9 zijn af: alle code staat in `src/core`, `src/ui` en `src/features` (overzicht in `docs/ARCHITECTURE.md`); van de oude app is alleen de opmaak `src/styles/oud.css` over (tot de ontwerpfase). Sinds stap 6 staan de eigen gegevens als records in IndexedDB v3 (zie 'core/store' in ARCHITECTURE); het v2-archief wordt 30 dagen na het omzetten vanzelf opgeruimd (`core/store/archief.js`). Stap 7 (taal en regio) is af: taal automatisch of zelf kiezen, titels Engels en beschrijving in de app-taal, regio via `regio()` (US achter `flags.regioUS`). Stap 8 (6-maandenregel, `core/tmdb/bewaar.js`) is af. Sinds deel C3 (fase 1) is `films.json` weg: zoeken op titel gaat via TMDB op onze server (`features/zoeken/titels.js`), je eigen films blijven offline doorzoekbaar (`core/eigenzoeken.js`). Stap 9 (afronden) is af: legacy weg, trillen via `feedback()`, docs bij. Stap 10 (iOS) is af: `ios/` (Capacitor, bundle-ID `nl.lhoenterprise.filmapp`), `npm run ios` / `npm run ios:sim`; native instellingen komen uit de web-app via `tools/ios-native.mjs`. Nachtwerk (10 december) is af: verslag en keuzes in `docs/nachtwerk.md`, concept voor fase 1 in `docs/plan-fase1.md` (open vragen voor mij). Daarna: postercache in de iOS-app (`core/posters.js`, `flags.posterCacheNative`) en een Content-Security-Policy (`csp()` in `tools/pwa-plugin.js`; geen inline JavaScript in HTML). Mascotte (het maatje, klapper of spoel) is ingebouwd achter `flags.mascotte`: zie `docs/mascotte.md`. Fase 2 voorbereiden (`docs/plan-fase2.md`): N1–N7 en N9 af (o.a. `ui/avatar.js`, `core/levensloop.js` voor voorgrond/online, `core/realtime` heet nu `core/gedeeld`); N8 (volledig ontwerp) doen we samen met de 8 open keuzes aan het begin van fase 2. Volgende: stap 11 (testversie live), eerst akkoord vragen. Op `main` staat nog de oude app hieronder.
- Een iPhone-webapp (PWA): `index.html` (alles in één bestand, ~260 KB), `sw.js` (service worker), `films.json`, `manifest.webmanifest`, `fonts/`, `icons/`, `splash/`.
- Gegevens staan alleen lokaal: IndexedDB (`kijkboek`, via het `Store`-object) en localStorage-sleutels `kb-*`. De TMDB-sleutel komt in de oude app van de gebruiker zelf (`kb-tmdb`); in de nieuwe basis verdwijnt dat (zie TMDB hieronder).
- Tabs: Start, Ontdek, Zoeken, Vrienden (nu demo-inhoud), Cijfers.
- Cijfers worden intern opgeslagen als 10–100 in stappen van 2 en getoond als sterren (`fmtR`, `toStep`).
- Clips (YouTube-trailers) staat uit (oud: `CLIPS_AAN = false`, nieuw: `flags.clips = false` in `src/flags.js`). Laat dat zo: geen YouTube-speler in de app.
- `privacy.html` is een concept-privacybeleid voor de versie met accounts.

## Doel

Een echte iOS-app in de App Store (eerst alleen Nederland), met accounts en sociale functies. De PWA op GitHub Pages is alleen de testversie tijdens het bouwen.

Prioriteiten: (1) de basis: account, beoordelen, zoeken, dagboek, in nl + en; (2) **Sociaal** (WhatsApp-achtig: vrienden, chat 1-op-1 en groepen, films delen, push, moderatie); (3) **Ontdek** (planken; in NL eigen curated lijsten). Al het andere komt daarna.

- iOS-wrapper: Capacitor (voorstel; overleg als je iets anders beter vindt).
- Backend: Supabase, project in regio Frankfurt (EU). Inloggen met e-mail (+ later Inloggen met Apple).
- Verplicht voor de lancering (Apple/AVG): account verwijderen in de app, gegevens downloaden, melden + blokkeren + filter voor gebruikersinhoud, minimumleeftijd 16 (vinkje bij registratie), profielen standaard openbaar met optie privé.
- Bestaande lokale gegevens moeten bij de eerste keer inloggen naar het account worden overgezet, zonder verlies.
- Doelmodel: iedereen heeft een account (verplicht bij de eerste start). Alle eigen gegevens synchroniseren automatisch met Supabase; de lokale opslag is alleen een offline-cache. Gebruikers maken nooit zelf een backup. Backup-export/import is alleen voor mij (`features/dev`, achter `flags.devBackup`).

## Architectuurregels (nieuwe basis)

- Code per functie in `src/features/<naam>/` (logic.js, screen.js, actions.js, nl.json, en.json, style.css, index.js). Gedeeld spul in `src/core/` en `src/ui/`. Max ~300 regels per bestand.
- Schermen (`screen.js`) bevatten nooit data ophalen, opslaan of berekenen: ze roepen `logic.js` aan en gebruiken alleen componenten uit `src/ui/`.
- **Twee gegevenslagen, nooit mengen:** `core/store` = eigen gegevens (offline-first, sync, records met `id`, `user_id`, `updated_at`, `deleted_at`, `dirty`); `core/gedeeld` = gegevens die je met anderen deelt (profielen, vriendschappen, activiteit, chat, groepen): online-first ophalen, alleen chat live via Supabase Realtime (Broadcast). Zie `src/core/gedeeld/README.md`.
- `localStorage`, `indexedDB` en `fetch` alleen in `core/`, nooit in features.
- Alle zichtbare tekst en (aria-)labels via `t('sleutel')`, met nl + en. Geen losse teksten in code.
- Kleuren, fonts, lettergroottes (rem), afstanden, radius en animatieduur alleen als variabelen in `src/styles/tokens.css`.
- Gebeurtenissen voor trilling/geluid/animatie via `feedback('naam')`; koppelingen in `core/feedback/config.js`.
- Nieuwe functies achter een vlag in `src/flags.js`. Nieuwe functie toevoegen: zie `docs/nieuwe-functie.md`.
- Nieuwe id's altijd met `crypto.randomUUID()`.
- Echte backups om mee te testen staan in `backups/` en gaan nooit in git.

## Commercieel: nu niet, later misschien

- De app is nu gratis en niet-commercieel: geen inkomsten van welke soort ook (geen advertenties, geen betaalde functies, geen affiliate-links waaraan ik verdien, geen betaalde plaatsing voor makers). Daardoor mag ik TMDB gratis gebruiken.
- Als de app genoeg gebruikers krijgt, wil ik later wel geld verdienen (bijvoorbeeld sponsors, advertenties of betaalde uitlichting op Ontdek). Dan is eerst een commerciële licentie van TMDB nodig, plus KvK, btw en een nieuw privacybeleid.
- Bouw daarom zo dat dit later makkelijk kan, zonder het nu te bouwen:
  - Alle TMDB-aanroepen via één plek (`src/core/tmdb/client.js`, vóór release via een Supabase Edge Function), zodat ik later makkelijk een andere sleutel of databron kan gebruiken.
  - Eén app-sleutel `VITE_TMDB_KEY` in `.env` (nooit in git), alleen gelezen in `core/tmdb/client.js`. Gebruikers vullen geen eigen sleutel in.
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
- TMDB-gegevens (ook in caches, IndexedDB en straks Supabase) maximaal 6 maanden bewaren; daarna verversen of verwijderen. De regels staan in `src/core/tmdb/bewaar.js`: nieuwe TMDB-opslag krijgt een ophaaldatum `at` (localStorage: `kb-t-…`) en valt daaronder.
- TMDB-gegevens nooit gebruiken voor AI of machine learning (niet om modellen te trainen, niet als invoer voor een AI-model). Dus: de app stuurt TMDB-gegevens nooit naar een AI (geen AI-aanbevelingen of -samenvattingen op basis van TMDB). Bij het ontwikkelen ziet Claude TMDB-gegevens alleen terloops, bij testen en debuggen; vraag Claude nooit om TMDB-gegevens te verwerken, te verzamelen of te analyseren.
- Vóór een App Store-build: `RELEASE=1 npm run regels` (controleert o.a. `devBackup`, `vriendenDemo` en `privacy.html`).
- Letterboxd alleen in tekst noemen, geen logo.
- Sla je nieuwe persoonsgegevens op, zeg het dan, zodat `privacy.html` wordt bijgewerkt.

## Werkwijze

- iOS-app: `npm run ios` (bouwen, naar Xcode kopiëren, Xcode openen; daar ▶ op je iPhone) of `npm run ios:sim` (simulator). Pas `ios/` niet met de hand aan voor naam, versie, kleur, icoon, talen of draaistand: dat doet `tools/ios-native.mjs` vanzelf.
- Testen op de iPhone als webapp: `npm run telefoon` (vaste link `http://<naam-van-de-Mac>.local:5173` op hetzelfde wifi); de rooktest (`tools/rooktest/`) gebruikt dezelfde server, met `--taal=en` voor de Engelse versie. De dev-server serveert `.env`, `backups/` en `.git` niet (`fs.deny` in `vite.config.js`): houd dat zo. Let op: `http://…local` is geen veilige context (geen https), dus daar ontbreken o.a. `crypto.randomUUID` (aangevuld in `core/uuid.js`) en `navigator.storage`; de rooktest op `localhost` merkt zoiets niet.
- Grote taken: eerst een kort plan, dan in kleine stappen bouwen. Na elke werkende stap een git-commit met een duidelijke Nederlandse beschrijving.
- `index.html` (op `main`) en `src/styles/oud.css` zijn erg groot: lees ze nooit in zijn geheel. Zoek met grep naar het stuk dat je nodig hebt en lees alleen dat deel.
- Bij een zichtbare wijziging: `VERSION` in `src/app.config.js` ophogen. De service-worker-versie (`VERSIE`) maakt de build zelf (`tools/pwa-plugin.js`). Op `main` (oude app) nog: `VERSIE` in `sw.js` en `VERSION` in `index.html`.
- Na een JavaScript-wijziging: controleer de syntax (`npm run build`, en `npm test` voor de tests). Een hook (`.claude/hooks/na-bewerking.mjs`) draait na elke bewerking in `src/`, `test/` of `tools/` automatisch `npm run check`, `npm test` en `npm run regels` (architectuurregels, `tools/check-regels.mjs`); los een melding daarvan meteen op.
- UI-teksten in het Nederlands, kort en vriendelijk.
- Uitgangspunt: gebruikers hoeven nooit iets te doen om hun films en gegevens te behouden, en ook terugkerend onderhoud gaat automatisch (geen handwerk voor mij). Kan iets alleen met de hand, zeg dat dan en stel een automatische oplossing voor.
- Vraag eerst voordat je bestanden verwijdert, nieuwe dependencies toevoegt of `git push` doet.

## Compact instructions

Bewaar bij samenvatten: het huidige doel, gewijzigde bestanden, genomen beslissingen, openstaande fouten en de volgende stap.
