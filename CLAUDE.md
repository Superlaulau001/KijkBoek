# Fillem – projectinstructies voor Claude Code

Antwoord altijd in het Nederlands. Ik (Laurens) ben AI-student, geen ervaren app-developer: leg keuzes kort uit.

## Wat de app is

Een Letterboxd-achtige film-app: films loggen, beoordelen met sterren (0,5–5,0), kijklijst, eigen lijsten, statistieken op je Profiel, een Ontdek-pagina met kleine films en nieuwe makers, en (straks) vrienden (wederzijds, geen eenzijdig volgen), chat, groepen en reviews.
De app heet **Fillem** (gekozen op 22 december 2026). De projectmap heet sinds 24 december 2026 ook zo: `~/Developer/Fillem`. De naam staat op één plek (`APP_NAME` in `src/app.config.js`), nooit verspreid door de code. De oude werknaam "KijkBoek" blijft alleen waar niemand hem ziet: de repo op GitHub, de Supabase-projecten, de testmap `~/Developer/KijkBoek-controle`, en de opslag op het toestel (`kijkboek`, `kb-…`). Hernoem die opslag nooit: dan is iedereen zijn films kwijt.

## Eerst lezen (tokens besparen)

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): lagen, mappen, gegevensstroom. Lees daarna alleen de bestanden van de feature waar je aan werkt.
- [docs/stand-van-de-code.md](docs/stand-van-de-code.md): wat er nu gebouwd is, per fase. [docs/GLOSSARY.md](docs/GLOSSARY.md): wat de begrippen betekenen; gebruik ze zo in code, docs en teksten.
- [docs/plan-basis.md](docs/plan-basis.md): het herbouwplan (stappen 0–11) en de regels; daarna [docs/plan-fase1-vervolg.md](docs/plan-fase1-vervolg.md) en [docs/plan-fase2.md](docs/plan-fase2.md).
- [docs/roadmap.md](docs/roadmap.md): wat hierna komt. Houd bij elke keuze rekening met deze functies, maar bouw ze pas in hun fase.
- [docs/later.md](docs/later.md): verbeteringen die je onderweg ziet, schrijf je hier op in plaats van ze meteen te doen.

## Huidige stand

- We werken op branch `fase1` (Vite + Capacitor, code per functie in `src/`). Wat er gebouwd is, wat half af is en wat nog niet bestaat, per fase: [docs/stand-van-de-code.md](docs/stand-van-de-code.md). Begrippen (Cijfer, Profiel, Vriend, Filmmaatje…): [docs/GLOSSARY.md](docs/GLOSSARY.md).
- Basis (stappen 0–10) en fase 1 (accounts, sync, TMDB en zoeken via de server) zijn af; de app praat met het échte Supabase-project. Fase 2 is voorbereid ([docs/plan-fase2.md](docs/plan-fase2.md)); het bouwen begint met de 8 open keuzes.
- Tabs: Start (een smalle balk met de naam, de Top 10 en daaronder een vel postzegels met Fillem favorites, elke maandag een nieuw vel; ontwerp en keuzes in [docs/ontwerp/start/README.md](docs/ontwerp/start/README.md)), Ontdek (voor jonge filmmakers: de foto van de maker van de week, daaronder de Kleurbanen: elke andere maker een baan in een eigen kleur, die openklapt met citaat, crew en ander werk; op tablet en laptop een eigen indeling; eigen makers zet Laurens er zelf op via Instellingen, 'Makers op Ontdek', vlag `makersBeheer`; ze staan er vanaf vier makers, met een maker van de week, vlag `ontdekNieuw`, aan sinds 13.33; tot dan toont de testversie bekende regisseurs, vlag `ontdekBekend`, uit vóór de App Store; de filmstraat met filmhuizen staat sinds 23 december 2026 uit, vlag `filmhuizen`, code blijft; wat er nog komt: 'Hier verder' in [docs/plan-nieuw-ontdek.md](docs/plan-nieuw-ontdek.md)), Zoeken, Vrienden (Activiteiten, Chat, Groepen, Ongelezen; nu verzonnen mensen; bovenaan Groepen de filmquiz van de week, nog nergens online: vlaggen `quiz`, `quizBeheer` en `goud` uit, in de testversie een voorbeeld met `quizDemo`; hoe het werkt in [docs/ontwerp/quiz/techniek.md](docs/ontwerp/quiz/techniek.md), hoe hij live gaat in [docs/quiz-live.md](docs/quiz-live.md)), Profiel (je films, dagboek, lijsten, kijklijst, jaaroverzicht; intern tab `profiel`). Uiterlijk: stijl "Nachtblauw" (sinds 24 december 2026; gesprekken groen, stoelen rood), regels en onderdelen in [docs/stijl.md](docs/stijl.md); hoe het gebouwd is en welke keuzes er zijn gemaakt in [docs/plan-nieuw-ontwerp.md](docs/plan-nieuw-ontwerp.md).
- Een cijfer wordt intern opgeslagen als 10–100 in stappen van 2 en getoond als sterren (`fmtR`, `toStep`).
- Clips (YouTube-trailers) staat uit (`flags.clips = false`). Laat dat zo: geen YouTube-speler in de app.
- Het maatje (de mascotte) staat uit (`flags.mascotte = false`, sinds 22 december 2026) en zijn code blijft bewaard. Gebruik hem niet in nieuwe schermen of ontwerpen tot ik erom vraag. Het app-icoon (de Praatspoel) hoort daar niet bij en blijft.
- `public/privacy.html` is een concept-privacybeleid (met invulplekken) voor de versie met accounts.
- De oude app (één `index.html`) gaat van GitHub Pages af; zijn code staat nog in de git-geschiedenis (commit `2f3c497`). De nieuwe testversie gaat pas live in deel D (eigen domein en maildienst); de Pages-workflow start alleen met de hand.

## Doel

Een echte iOS-app in de App Store (eerst alleen Nederland), met accounts en sociale functies. De PWA op GitHub Pages is alleen de testversie tijdens het bouwen.

Prioriteiten: (1) de basis: account, beoordelen, zoeken, dagboek, in nl + en; (2) **Sociaal** (WhatsApp-achtig: vrienden, chat 1-op-1 en groepen, films delen, push, moderatie); (3) **Ontdek** (planken; in NL eigen curated lijsten). Al het andere komt daarna.

- iOS-wrapper: Capacitor (voorstel; overleg als je iets anders beter vindt).
- Backend: Supabase, project in regio Frankfurt (EU). Inloggen met e-mail (+ later Inloggen met Apple).
- Verplicht voor de lancering (Apple/AVG): account verwijderen in de app, gegevens downloaden, melden + blokkeren + filter voor gebruikersinhoud, minimumleeftijd 16 (vinkje bij registratie), profielen standaard openbaar met optie privé.
- Bestaande lokale gegevens moeten bij de eerste keer inloggen naar het account worden overgezet, zonder verlies.
- Doelmodel: iedereen heeft een account (verplicht bij de eerste start; alleen op de website mag je ook rondkijken zonder, en dan wordt er niets bewaard). Alle eigen gegevens synchroniseren automatisch met Supabase; de lokale opslag is alleen een offline-cache. Gebruikers maken nooit zelf een backup. Backup-export/import is alleen voor mij (`features/dev`, achter `flags.devBackup`).

## Architectuurregels (nieuwe basis)

- Code per functie in `src/features/<naam>/` (logic.js, screen.js, actions.js, nl.json, en.json, style.css, index.js). Gedeeld spul in `src/core/` en `src/ui/`. Max ~300 regels per bestand.
- Schermen (`screen.js`) bevatten nooit data ophalen, opslaan of berekenen: ze roepen `logic.js` aan en gebruiken alleen componenten uit `src/ui/`.
- **Twee gegevenslagen, nooit mengen:** `core/store` = eigen gegevens (offline-first, sync, records met `id`, `user_id`, `updated_at`, `deleted_at`, `dirty`); `core/gedeeld` = gegevens die je met anderen deelt (profielen, vriendschappen, activiteit, chat, groepen): online-first ophalen, alleen chat live via Supabase Realtime (Broadcast). Zie `src/core/gedeeld/README.md`.
- `localStorage`, `indexedDB` en `fetch` alleen in `core/`, nooit in features.
- Alle zichtbare tekst en (aria-)labels via `t('sleutel')`, met nl + en. Geen losse teksten in code.
- Kleuren, fonts, lettergroottes (rem), afstanden, radius en animatieduur alleen als variabelen in `src/styles/tokens.css`.
- Gebeurtenissen voor trilling/geluid/animatie via `feedback('naam')`; koppelingen in `core/feedback/config.js`.
- Nieuwe functies achter een vlag in `src/flags.js`. Nieuwe functie toevoegen: zie `docs/nieuwe-functie.md`.
- Nieuwe pagina, nieuw venster, nieuw onderdeel of een nieuw ontwerp (ook een schets of voorbeeldpagina)? Neem de bewegingen van de app er vanaf het begin in mee: [docs/stijl.md](docs/stijl.md#bewegingen), 'Bij iets nieuws'. Gebruik wat er in `src/ui/beweeg/` staat en verzin er geen bij zonder het te vragen.
- Nieuwe id's altijd met `crypto.randomUUID()`.
- Echte backups om mee te testen staan in `backups/` en gaan nooit in git.

## Commercieel: nu niet, later misschien

- De app is nu gratis en niet-commercieel: geen inkomsten van welke soort ook (geen advertenties, geen betaalde functies, geen affiliate-links waaraan ik verdien, geen betaalde plaatsing voor makers). Daardoor mag ik TMDB gratis gebruiken.
- Als de app genoeg gebruikers krijgt, wil ik later wel geld verdienen (bijvoorbeeld sponsors, advertenties of betaalde uitlichting op Ontdek). Dan is eerst een commerciële licentie van TMDB nodig, plus KvK, btw en een nieuw privacybeleid.
- Bouw daarom zo dat dit later makkelijk kan, zonder het nu te bouwen:
  - Alle TMDB-aanroepen via één plek (`src/core/tmdb/client.js`, vóór release via een Supabase Edge Function), zodat ik later makkelijk een andere sleutel of databron kan gebruiken.
  - Eén app-sleutel `VITE_TMDB_KEY` in `.env` (nooit in git), alleen gelezen in `core/tmdb/client.js`, en alleen op de testserver (`import.meta.env.DEV`): nooit in een build. Gebruikers vullen geen eigen sleutel in.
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
- Vóór een App Store-build: `RELEASE=1 npm run regels` (controleert o.a. `devBackup`, `vriendenDemo`, `ontdekDemo` en `privacy.html`).
- Letterboxd alleen in tekst noemen, geen logo.
- Sla je nieuwe persoonsgegevens op, zeg het dan, zodat `privacy.html` wordt bijgewerkt.

## Werkwijze

- iOS-app: `npm run ios` (bouwen, naar Xcode kopiëren, Xcode openen; daar ▶ op je iPhone) of `npm run ios:sim` (simulator). Pas `ios/` niet met de hand aan voor naam, versie, kleur, icoon, talen of draaistand: dat doet `tools/ios-native.mjs` vanzelf.
- Testen op de iPhone als webapp: `npm run telefoon` (vaste link `http://<naam-van-de-Mac>.local:5173` op hetzelfde wifi); de rooktest (`tools/rooktest/`) gebruikt dezelfde server, met `--taal=en` voor de Engelse versie. De dev-server serveert `.env`, `backups/` en `.git` niet (`fs.deny` in `vite.config.js`): houd dat zo. Let op: `http://…local` is geen veilige context (geen https), dus daar ontbreken o.a. `crypto.randomUUID` (aangevuld in `core/uuid.js`) en `navigator.storage`; de rooktest op `localhost` merkt zoiets niet.
- Grote taken: eerst een kort plan, dan in kleine stappen bouwen. Na elke werkende stap een git-commit met een duidelijke Nederlandse beschrijving.
- `src/styles/oud.css` is erg groot: lees hem nooit in zijn geheel. Zoek met grep naar het stuk dat je nodig hebt en lees alleen dat deel.
- Bij een zichtbare wijziging: `VERSION` in `src/app.config.js` ophogen. De service-worker-versie (`VERSIE`) maakt de build zelf (`tools/pwa-plugin.js`).
- Na een JavaScript-wijziging: controleer de syntax (`npm run build`, en `npm test` voor de tests). Een hook (`.claude/hooks/na-bewerking.mjs`) draait na elke bewerking in `src/`, `test/` of `tools/` automatisch `npm run check`, `npm test` en `npm run regels` (architectuurregels, `tools/check-regels.mjs`); los een melding daarvan meteen op.
- UI-teksten in het Nederlands, kort en vriendelijk.
- Uitgangspunt: gebruikers hoeven nooit iets te doen om hun films en gegevens te behouden, en ook terugkerend onderhoud gaat automatisch (geen handwerk voor mij). Kan iets alleen met de hand, zeg dat dan en stel een automatische oplossing voor.
- Vraag eerst voordat je bestanden verwijdert, nieuwe dependencies toevoegt of `git push` doet.

## Compact instructions

Bewaar bij samenvatten: het huidige doel, gewijzigde bestanden, genomen beslissingen, openstaande fouten en de volgende stap.
