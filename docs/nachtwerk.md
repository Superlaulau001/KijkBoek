# Nachtwerk: achtergrondwerk zonder ontwerp

> **Afgesloten, niet meer in gebruik** (11 december 2026). Dit bestand blijft als geschiedenis. De automatische start
> (`launchctl unload` + de plist in `~/Library/LaunchAgents/`) en `tools/nachtwerk.sh` zijn weg (met akkoord van
> Laurens). Wat hieronder over het script en de start staat, geldt dus niet meer.

Takenlijst voor een zelfstandige werksessie (bijv. 's nachts), opgesteld 10 december 2026 na stap 10g (versie 10.12).
Alleen werk "onder de motorkap": fouten, snelheid, opruimen, veiligheid, tests en voorbereiding. **Geen ontwerpwerk**
(geen nieuwe schermen, geen ander uiterlijk; dat is de ontwerpfase in `docs/later.md`).

## De prompt

`tools/nachtwerk.sh` geeft deze prompt mee (om 03:05 gestart door macOS, zie onderaan). Je kunt hem ook zelf plakken.

```
Je werkt zelfstandig; Laurens slaapt en kan niets beantwoorden. Lees CLAUDE.md en docs/nachtwerk.md en werk de taken
in docs/nachtwerk.md in volgorde af, volgens de spelregels daar. Staat een taak op 'bezig', dan is een vorige sessie
onderbroken (bijv. door de gebruikslimiet): kijk met git status en git diff wat er al ligt en maak die taak eerst af.
Anders begin je bij de eerste taak op 'open'. Vraag niets aan Laurens: kies bij twijfel de veiligste aanbevolen optie
en schrijf je keuze onder 'Keuzes'. Lukt een taak niet binnen de tijd, zet hem op 'overgeslagen' met de reden en ga door.
Werk het verslag onder 'Verslag' bij na elke taak, zodat het klopt ook als je halverwege stopt.
```

### Na een limiet of een gewiste chat weer beginnen (zonder gebruik te verspillen)

- Je hoeft niets terug te zoeken: **dit document is het geheugen.** De status per taak, de keuzes en het verslag staan hier, en elke afgeronde taak is een commit. Een nieuwe sessie leest alleen CLAUDE.md, dit document en de bestanden van de taak.
- **Begin een nieuwe chat** in plaats van een oude, lange chat voort te zetten: elk bericht in een lange chat stuurt de hele geschiedenis opnieuw mee en kost veel meer gebruik.
- Zelf verder werken overdag? Plak in een nieuwe chat: `Lees CLAUDE.md en docs/nachtwerk.md (Verslag en Keuzes). Vat kort samen wat er af is en wat ik moet testen, en ga daarna verder met de eerste taak die niet klaar is.` (Overdag mag Claude je gewoon vragen stellen.)
- Het nachtscript probeert het na een limiet vanzelf elk kwartier opnieuw (tot 14:00), telkens met een verse sessie die hier verdergaat.

## Spelregels voor de nacht

- **Mag zonder vragen:** bestanden in het project aanpassen of nieuw maken; `npm run …` (check, test, regels, build, ios:sim), `node`, `python3` voor kleine scripts, de rooktest; `git add` en `git commit` op branch `basis`.
- **Mag niet (ook niet als het lijkt te helpen):** `git push`, `supabase …` of iets dat een echte database of dienst verandert, bestanden verwijderen (ongebruikte bestanden alleen noemen in het verslag), nieuwe pakketten installeren, iets buiten de projectmap aanpassen, de echte backup in `backups/` veranderen (alleen lezen/importeren in de test-Chrome).
- **Per taak:** eerst kort lezen (alleen de bestanden van die taak), dan bouwen, dan `npm run check`, `npm test`, `npm run regels`, `npm run build`. Bij iets wat je in de app ziet of merkt: ook de rooktest nl en `--taal=en` (zie `tools/rooktest/README.md`), verschillen verklaren, referenties bijwerken, `VERSION` in `src/app.config.js` ophogen en `node tools/ios-native.mjs` draaien. Daarna één commit per taak, Nederlandse beschrijving, eindigend op `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Gedrag blijft gelijk**, tenzij de taak zegt dat het moet veranderen. Twijfel = niet doen en opschrijven.
- **Tijd:** houd je aan de tijd per taak. Liever vijf taken af dan tien half.
- **Alle regels uit CLAUDE.md blijven gelden** (t() met nl + en, tokens, fetch/localStorage alleen in core, 6-maandenregel, geen tracking, TMDB nooit voor AI).
- Zet bij elke taak de status: `open` → `bezig` (vóór je begint; hoeft niet apart gecommit) → `klaar (commit abc1234)` of `overgeslagen (reden)`. Commit de statuswijziging mee met de taak.

## Taken (in volgorde van belang)

### 0. Eerst (verzoek van Laurens, 10 december)

- **01. Elke film kunnen delen** (40 min) — `klaar (commit 5ab7bc0, samen met 02)`
  Nu kan je alleen films delen die je gezien hebt (knop 'Delen' in het filmscherm staat anders uit: `data-act="share"` met `aria-disabled` in `film/screen.js`, kaart in `film/share.js`). Maak delen mogelijk voor elke film. Een film die je nog niet zag krijgt een kaart zonder cijfer en kijkdatum (poster, titel, jaar; staat hij op je kijklijst, dan bijv. 'Op mijn kijklijst'). Nieuwe teksten in nl + en. Test in de browser dat de kaart voor beide soorten films goed wordt gemaakt.
- **02. Eigen reviews tussen de TMDB-reviews** (60 min) — `klaar (commit 5ab7bc0, samen met 01)`
  Laurens wil dat reviews van gebruikers van de app tussen de reviews komen te staan: eerst die van de app, daarna die van TMDB (sheet `reviews`, `film/reviews.js`). Bouw nu: jouw eigen review(s) (uit je kijkbeurten met reviewtekst) bovenaan, met je cijfer en datum en een label als 'Jouw review', daarna de TMDB-reviews. De knop 'Reviews' moet dan ook werken als er alleen een eigen review is (ook bij zelf toegevoegde films of zonder TMDB). Bouw het als een lijst bronnen in vaste volgorde (eigen → straks andere gebruikers → TMDB), zodat fase 2 er reviews van andere gebruikers tussen kan zetten. **Reviews van andere gebruikers zelf horen bij fase 2**: daarvoor zijn accounts, de server en moderatie nodig (melden, blokkeren, filter: Apple-regel 1.2; staat al in `docs/roadmap.md`, fase 2). Zet in de roadmap bij 'Reviews' de afgesproken volgorde (app-gebruikers eerst, dan TMDB). Teksten nl + en, test voor het samenvoegen.

### A. Fouten

- **A1. Verwijderknop ontbreekt bij snel geraten films** (45 min) — `klaar (commit 60240a9; niet na te doen, zie Verslag)`
  Laurens ziet bij films die hij via Snel raten als gezien markeerde geen knop "Verwijderen" onder "Eerder gekeken"; in de browser was dat niet na te doen (zie gesprek 10 december). Onderzoek: importeer `backups/kijkboek-backup-2026-12-09.json` in de test-Chrome, raat films snel (met en zonder sterren, ook 'Wil ik zien' en daarna 'Gezien', en Ongedaan maken), en open ze via elke route (Start, Profiel/Films, Dagboek, Zoeken, Kijklijst, een lijst, Cijfers). Kijk ook in de iOS-simulator (`npm run ios:sim`). Klaar: oorzaak gevonden, opgelost en met een test; of een verslag van wat je hebt geprobeerd en welke screenshot of stap Laurens moet aanleveren.
- **A2. Studio-snelkeuze 'A24' geeft geen films** (30 min) — `klaar (commit 6d63bfd)`
  Zoeken → Studio → A24 toont "Geen films gevonden". Waarschijnlijk kiest `resolveId('company', 'A24')` een verkeerd bedrijf. Repareer (bijv. bij meerdere treffers de juiste kiezen, of vaste TMDB-id's voor de snelkeuzes), met een test.
- **A3. Verouderde teksten over een eigen TMDB-sleutel** (20 min) — `klaar (commit 3a89ac8)`
  `koppelTmdb` in zoeken, ontdek en dagboek zegt nog "Koppel je TMDB-sleutel bij Gegevens", maar gebruikers vullen geen sleutel meer in. Vervang door een korte melding dat filmgegevens nu niet bereikbaar zijn (nl + en), zonder knop naar Gegevens. Alleen tekst en die knop, verder niets aan het scherm.

### B. Snelheid en zuinigheid

- **B1. Opstart meten** (20 min) — `klaar (commit 3af0474)`
  Meet in de test-Chrome (Playwright, met de echte backup) de tijd tot het eerste scherm, de JavaScript-tijd bij het starten en wat er bij de start allemaal geladen wordt. Schrijf de getallen in het verslag: dit is de nulmeting voor B2–B4.
- **B2. films.json niet meer bij elke start laden** (60 min) — `klaar (commit 1f54b58)`
  `public/films.json` is ±3,9 MB (±120.000 titels; het commentaar in `core/catalog.js` zegt nog 80.000) en wordt bij elke start opgehaald en verwerkt. Laad hem pas als hij nodig is (Zoeken voor het eerst open, of in een rustig moment na het eerste scherm). Zoeken moet precies hetzelfde blijven werken (rooktest-stap `zoeken`), ook offline. Meet daarna opnieuw.
- **B3. Zelden gebruikte delen apart laden** (60 min) — `klaar (commit 46cfc9e)`
  De hoofd-JS is ±210 KB (73 KB gzip). Laad zelden gebruikte delen pas als ze nodig zijn (dynamic `import()`), bijvoorbeeld dev/backup, Letterboxd-import, de deelkaart (canvas) en clips (staat uit). Gedrag gelijk; meet de nieuwe grootte.
- **B4. Niet-dringend werk na de start** (30 min) — `klaar (commit cec072c)`
  Kijk wat er direct bij de start gebeurt (o.a. bewaarronde, archief-onderhoud, verversen van eigen films) en schuif wat niet nodig is voor het eerste scherm op naar een rustig moment. Gedrag gelijk.

### C. Opruimen en regels

- **C1. Schermen die zelf laden** (30 min) — `klaar (commit f01cf19; Zoeken en Instellingen niet verplaatst)`
  `zoeken/screen.js` start het laden (`brMaybeLoad` in `renderResults`) en `ontdek/screen.js` ook (`loadShelf` in `feed`). Volgens de regels hoort dat in logic/index of actions. Verplaatsen zonder gedragsverschil; zoek of er meer schermen zijn die dit doen.
- **C2. Kleuren per cijfer naar tokens.css** (40 min) — `klaar (commit 532e220)`
  `core/rating-color.js` heeft losse kleuren (uitzondering in `tools/check-regels.mjs`). Zet ze als variabelen in `src/styles/tokens.css`. Let op: de deelkaart tekent op een canvas en heeft echte kleurwaarden nodig. Haal daarna de uitzondering weg. Uiterlijk precies gelijk.
- **C3. Ongebruikte code en teksten** (30 min) — `klaar (commit b3c420a)`
  Zoek exports die nergens gebruikt worden en sleutels in nl/en.json die nergens gebruikt worden, en haal die weg (binnen bestanden). Hele bestanden die ongebruikt lijken alleen noemen in het verslag (`ui/shelf.js` blijft: die is voor de ontwerpfase).
- **C4. Testwaarschuwing en rooktest-ruis** (40 min) — `klaar (commit 2424ae9)`
  Maak de ExperimentalWarning over `localStorage` bij `npm test` stil (bijv. `--no-experimental-webstorage`, als Node dat kent). Laat de rooktest wachten tot de TMDB-wachtrij leeg is, in plaats van een vaste wachttijd (stappen Start, persoon, zoeken), zodat er minder toevallige verschillen zijn.

### D. Veiligheid en privacy

- **D1. Controle op ingevoegde tekst (XSS)** (45 min) — `klaar (commit 86858be)`
  Controleer alle plekken waar tekst van de gebruiker of van buiten (reviews, lijstnamen, eigen films, titels van TMDB, Letterboxd-import, backup-import) in HTML terechtkomt: die moet door `esc()`. Repareer wat ontbreekt. Voeg zo mogelijk een controle toe aan `tools/check-regels.mjs` of een test.
- **D2. 'Mijn gegevens downloaden' compleet (AVG)** (30 min) — `klaar (commit 37b53f0)`
  `store.exportAll()` mist nog de swipe-'nee'-lijst en de instellingen/voorkeuren. Voeg ze toe; import moet oude backups blijven accepteren. Met test. Meld in het verslag dat `privacy.html` dit later moet noemen (geen nieuwe gegevens, wel een completere download).
- **D3. Backup-import robuust** (20 min) — `klaar (commit 413b8a7)`
  Controleer dat een kapot, leeg, verkeerd of heel groot bestand netjes wordt geweigerd met een melding, zonder dat bestaande gegevens veranderen. Test toevoegen voor wat nog niet getest is.

### E. iOS voorbereiden (zonder Apple-account)

- **E1. Buildnummer automatisch** (20 min) — `klaar (commit 0bb0a84)`
  `CURRENT_PROJECT_VERSION` staat op 1 en moet bij elke TestFlight-upload omhoog. Laat `tools/ios-native.mjs` het zetten op iets dat altijd stijgt (bijv. het aantal commits, `git rev-list --count HEAD`). Met test.
- **E2. Apparaateis armv7** (15 min) — `klaar (commit f57b90e)`
  `UIRequiredDeviceCapabilities` staat op `armv7` (standaard van Capacitor). Zoek uit wat juist is voor iOS 16+ (waarschijnlijk `arm64`), pas het aan via `tools/ios-native.mjs` en controleer met `npm run ios:sim`.
- **E3. Postercache in de iOS-app (alleen onderzoek)** (20 min) — `klaar (commit d654ded)`
  Zoek uit of de Cache API werkt in de iOS-app (`capacitor://localhost`, simulator). Schrijf een kort voorstel in `docs/later.md` (posters met datum, 6-maandenregel). Niet bouwen.

### F. Tests

- **F1. Testdekking** (60 min) — `klaar (commit 3eefd11)`
  Zoek pure modules zonder test (bijv. `core/format`, `core/store/records`, `core/catalog` zoeken, `zoeken/filters` brQuery-parameters, `core/seizoenen`, Letterboxd-import verwerken) en schrijf tests voor de belangrijkste. Alleen bestanden zonder DOM importeren (zie `docs/nieuwe-functie.md`).

### G. Plan voor fase 1 (alleen schrijven)

- **G1. Concept `docs/plan-fase1.md`** (45 min) — `klaar (commit f763c46)`
  Een plan voor fase 1 (Supabase), zoals plan-basis: tabellen, RLS-policies per tabel, sync (push `dirty`, pull op `updated_at`, laatste wint, serverklok), overzetten bij de eerste login (adopt), Edge Function voor TMDB met centrale cache en 6-maandenregel, zoeken via de server (films.json weg), account verwijderen, e-mail via eigen dienst, kosten (gratis/Pro). In stappen met akkoordmomenten voor Laurens. **Geen migraties uitvoeren, geen Supabase-aanroepen, niets bouwen.**

## Automatisch starten om 03:05

- `tools/nachtwerk.sh` start `claude -p` met de prompt hierboven en vaste toestemmingen (zie de spelregels: wel bestanden aanpassen, npm, node, git commit; niet push, rm, installeren, supabase). Wat niet is toegestaan wordt automatisch geweigerd (`--permission-prompts none`), dus hij blijft nooit wachten.
- macOS start het script om 03:05 via `~/Library/LaunchAgents/nl.lhoenterprise.kijkboek.nachtwerk.plist`. Sliep de Mac om 03:05, dan start het zodra hij wakker wordt.
- Logboek: `~/Library/Logs/kijkboek-nachtwerk.log`.
- Het script stopt als er geen taak meer op `open` of `bezig` staat, of om 14:00. Na een limiet wacht het een kwartier en probeert het opnieuw.
- Uitzetten: `launchctl unload ~/Library/LaunchAgents/nl.lhoenterprise.kijkboek.nachtwerk.plist`.

## Niet in de nacht (heeft Laurens nodig)

Stap 11 (backup van de iPhone, samenvoegen, push, Pages-instelling), testen op de iPhone, Apple Developer-account, alles met de echte Supabase-database, de definitieve app-naam, en alle ontwerpwerk.

## Keuzes

(Hier schrijft de nachtsessie elke keuze die hij zelf heeft gemaakt, met de reden.)

- **01 + 02 in één commit.** Een eerdere sessie had beide taken al grotendeels gebouwd, maar nog niet gecommit en de status niet bijgewerkt. Ze raken dezelfde bestanden (`film/screen.js`, nl/en.json, versie), dus heb ik ze afgemaakt en samen gecommit.
- **01: deelkaart zonder kijkbeurt.** Poster, titel, jaar en regisseur zoals altijd; geen sterren, review of kijkdatum. Staat de film op je kijklijst, dan onderaan 'Op mijn kijklijst' op de plek van 'Gezien op …'; anders blijft die regel leeg. De oude melding 'Sla eerst een kijkbeurt op' is weg (tekst verwijderd uit nl/en).
- **02: jouw reviews altijd helemaal uitgeklapt** (geen 'Lees verder'), met label 'Jouw review', je cijfer van die kijkbeurt en de datum. Elke kijkbeurt met reviewtekst telt als eigen review, nieuwste eerst. Je eigen tekst krijgt geen `lang="en"` (die schrijf je zelf in je eigen taal).
- **02: als TMDB-reviews niet laden** maar je wel een eigen review hebt, zie je je eigen review met daaronder de korte melding 'Reviews konden niet laden' (in plaats van alleen de foutmelding).
- **02: de teller in de ondertitel** ('14 reviews van TMDB-gebruikers') telt alleen TMDB-reviews, zoals de tekst zegt.
- **A2: vaste id's in plaats van slimmer kiezen.** Bij 'A24' heten twee bedrijven precies zo, allebei met logo; geen regel kiest daar betrouwbaar de goede. Vaste id's voor de snelkeuzes zijn zeker; getypte zoekopdrachten tonen nog steeds een lijst waaruit je zelf kiest.
- **D2: versie blijft 2 en instellingen worden niet teruggezet.** De download krijgt er alleen velden bij; een ander programma (of de oude app) dat `versie: 2` verwacht, blijft hem lezen. Bij het inlezen van een backup komt de 'nee'-lijst erbij (samengevoegd, niets kwijt), maar de instellingen (taal, regio, trillen, geluid) niet: die horen bij het toestel en zouden ongevraagd je taal kunnen omzetten. Ze staan wel in de download (AVG: inzage).
- **D3: grens van 20 MB** (ruim 60.000 films; de echte backup is 40 kB). Een groter bestand wordt niet eens ingelezen, zodat het geheugen van de telefoon niet volloopt. Geen nieuwe versie: de nieuwe melding zie je alleen in het ontwikkelaarsdeel (`flags.devBackup`).
- **D3: dezelfde film twee keer in één backup** telt nu één keer (de nieuwste). Eerder kreeg je '2 films toegevoegd' voor één film.
- **E1: nooit omlaag, en niets bij een ondiepe kopie.** Het buildnummer is het aantal commits, maar wordt nooit lager dan wat er al staat. In een ondiepe git-kopie (GitHub Actions haalt standaard maar 1 commit op) of zonder git blijft het oude nummer staan, met een melding. Zo kan een upload nooit een lager nummer krijgen.
- **E2: `arm64` in plaats van de sleutel weghalen.** Beide kunnen; `arm64` zegt precies wat waar is (iOS 16+ bestaat alleen voor 64-bit iPhones, iPhone 8 en nieuwer) en is wat Apple's eigen sjablonen voor 64-bit gebruikten. Omdat de app nog niet in de App Store staat, sluit dit niemand uit (in een update mag je geen eisen toevoegen die bestaande toestellen uitsluiten; hier geldt dat niet).
- **E3: proef alleen in de gegenereerde kopie.** Om de Cache API in de simulator te testen, zette ik tijdelijk een script in `ios/App/App/public/` (dat negeert git en het wordt bij elke `cap copy` overschreven). Het resultaat las ik van een schermafdruk. Daarna `npx cap copy ios` en de schone app opnieuw geïnstalleerd. Niets in `src/` veranderd.
- **F1: `brQuery` naar een eigen bestand.** `zoeken/filters.js` is in Node niet te laden (via `core/shell` hangt het aan `document`). Daarom staat de opdracht-bouwer nu in `zoeken/query.js` (`maakQuery`, zonder DOM). `filters.js` exporteert `brQuery` precies zoals eerst, alleen als doorgeefluik. De code zelf is ongewijzigd verplaatst.
- **G1: alleen aanbevelingen, niets vastgelegd.** Waar het plan een keuze maakt (TMDB-titels niet op de server, e-mail + wachtwoord in plaats van alleen een code, het vullen van de titeltabel via GitHub Actions in plaats van een Edge Function, 'laatste aankomst wint' met de serverklok), staat die als aanbeveling met reden, en de grote punten staan onder 'Open vragen'. E-mail + wachtwoord vooral omdat Apple bij de review een testaccount met wachtwoord vraagt. Geen Supabase-aanroepen gedaan, dus ook niet nagekeken of er al een project is. De kostentabel is uit mijn kennis en moet bij het akkoord gecontroleerd worden.
- **A3: ook drie verwante teksten aangepast** ('Je TMDB-sleutel werkt niet', 'Koppel eerst je TMDB-sleutel' bij Raad een film aan). Alleen tekst. Dat 'Raad een film aan' zonder filmgegevens nog Instellingen opent, heb ik niet veranderd (gedrag); staat in `docs/later.md`. Sleutelnamen hernoemd naar `tmdbWeg`, zodat de naam klopt met de tekst.

## Verslag

(Hier komt aan het eind: wat er af is met commits, wat is overgeslagen en waarom, meetresultaten van B, en wat Laurens 's ochtends moet bekijken of testen.)

### 01 + 02 (versie 10.13)

- **Delen:** de knop 'Delen' werkt nu bij elke film. Getest in de test-Chrome (nl + en): kaart voor een gekeken film, een film op de kijklijst ('Op mijn kijklijst') en een film zonder record (alleen poster, titel, jaar). Kaarten staan in `Claude outputs/kaart-*.png`.
- **Reviews:** nieuw `film/reviewbronnen.js` (vaste volgorde eigen → gebruikers → tmdb, puur en getest in `test/reviewbronnen.test.js`). De sheet toont jouw reviews bovenaan, dan TMDB. De knop 'Reviews' werkt ook bij zelf toegevoegde films als je een review schreef. Getest (nl + en): TMDB-film met twee eigen reviews (bovenaan, nieuwste eerst, HTML in de tekst netjes ge-escaped), eigen film met review (alleen jouw review, geen TMDB-regel), eigen film zonder review (knop uit). Roadmap fase 2 'Reviews' noemt de afgesproken volgorde.
- Nieuw hulpmiddel `tools/rooktest/probeer.mjs` (losse stappen in een verse test-Chrome), uitgelegd in de README.
- Rooktest nl en en: alleen het versienummer en 'Voor jou vandaag' (wisselt per run, bekend) verschillen, plus in nl de lijst streamingdiensten-logo's (hangt af van welke TMDB-gegevens al binnen waren). 0 fouten. Referenties bijgewerkt.
- **Bekijken op de iPhone:** deel een film die je nog niet zag (en een van je kijklijst); schrijf een review en open 'Reviews'.

### A1 (niet na te doen, geen codewijziging)

- **Geprobeerd in de test-Chrome met de echte backup:** snel raten zonder sterren, met sterren (tik op de sterrenbalk), 'Wil ik zien', 'Gezien' + Ongedaan maken, en daarna opnieuw 'Gezien'. Elke snel geraten film toont 'Eerder gekeken' met 'Datum onbekend' en de knop 'Verwijderen'. Daarnaast alle 149 films met kijkbeurten uit de backup één voor één geopend: overal precies één knop per kijkbeurt.
- **In de code** staat de knop altijd bij elke kijkbeurt (`film/screen.js`, `logsHtml`), ook in de oude app op `main` en in de versie vóór 'Bewerken weg'. Er is geen CSS-regel die hem verbergt. Elke route (Start, Profiel, Dagboek, Zoeken, Kijklijst, lijst, Cijfers) opent hetzelfde filmscherm via `navigate('film', {id})`, dus de route maakt geen verschil.
- **Niet gedaan:** de iOS-simulator. Daar kan ik 's nachts niet in tikken (geen schermbediening in deze sessie).
- **Wat Laurens kan aanleveren:** (1) een screenshot van het filmscherm, naar beneden gescrold tot 'Eerder gekeken'; (2) welke film, en of het in de iOS-app (Xcode) of in de webapp in Safari was (de webapp op GitHub Pages is nog de oude app van `main`); (3) het versienummer onderaan Instellingen; (4) liefst een verse backup van de iPhone (Gegevens → backup), dan kan ik precies die film nadoen. Let op: in de backup van 9 december staat nog geen enkele snel geraten film (geen kijkbeurt zonder datum).

### A2 (versie 10.14)

- **Oorzaak:** TMDB heeft twee bedrijven die precies 'A24' heten; `resolveId` nam de eerste (id 293354, een Brits bedrijf zonder films) in plaats van de echte A24 (41077). Daarbij bleek 'Lucasfilm' 'Luna-Film' te kiezen (geen exacte naam, dus de eerste treffer).
- **Oplossing:** de snelkeuzes bij Studio en Filmreeks hebben nu vaste TMDB-id's (`zoeken/snelkeuzes.js`, alle 34 nagekeken bij TMDB). Thema's gaan nog via zoekwoorden, zoals eerst. Test: `test/snelkeuzes.test.js`. In de test-Chrome: A24, Lucasfilm, Star Wars en een thema geven de juiste films.
- Een oude, verkeerde id voor 'A24' in de bewaarde zoekcache wordt niet meer gebruikt (de snelkeuze vraagt niets meer op) en verdwijnt vanzelf na 6 maanden.
- **Bekijken op de iPhone:** Zoeken → Studio → A24 (en Lucasfilm).

### A3 (versie 10.15)

- Zoeken, Ontdek en het jaaroverzicht (Dagboek) zeggen zonder filmgegevens nu dat die even niet bereikbaar zijn, zonder knop naar Gegevens. Getest in de test-Chrome met lege sleutel, nl + en. Zie Keuzes voor de drie extra teksten.
- Normaal zie je deze meldingen nooit (de app-sleutel is er altijd); alleen als TMDB of later de Edge Function plat ligt.

### B1: nulmeting opstart (versie 10.15)

Gemeten met het nieuwe `tools/rooktest/meet.mjs` op de gebouwde app (`vite preview`), headless Chrome 390×844, **CPU 4× vertraagd** (dichter bij een iPhone), met de echte backup. Warm = na import, met service worker en IndexedDB gevuld (zoals elke normale start).

| | koud (eerste bezoek) | warm (gemiddeld van 3) |
| --- | --- | --- |
| Eerste scherm (Start zichtbaar) | 132 ms | ~75 ms |
| First Contentful Paint | 200 ms | 36–124 ms |
| Lange taken (> 50 ms) | 1× 219 ms | 1× ~200 ms (193–213) |
| Taaktijd hoofdthread totaal | 462 ms | ~370 ms |
| Bestanden bij de start | 40 | 65 |
| Over het netwerk | 184 KB (gzip; films.json liep nog) | 0 KB (alles uit de service worker) |
| Inhoud geladen | 2,2 MB (films.json gzip 2,05 MB) | 4,2 MB (films.json 3,84 MB, JS 207 KB, CSS 52 KB, font 35 KB) |

- **Belangrijkste bevinding:** de lange taak van ~200 ms valt precies direct ná het binnenkomen van `films.json` (warm: films.json klaar op ~70 ms, lange taak op ~110–140 ms). Dat is het inlezen en voorbewerken van de ±120.000 titels (`JSON.parse` + `norm` per titel in `core/catalog.js`). In die tijd reageert de app niet op tikken. Dit is wat B2 aanpakt.
- De JS-bundel zelf is klein in tijd (ScriptDuration ~15–55 ms).
- Uitvoer met alle bestanden: `Claude outputs/meet-B1.json` (niet in git).

### B2: films.json niet meer meteen bij de start

- `core/catalog.js`: nieuw `ensureCatalog()` (laadt één keer per start, ook als het vaak tegelijk wordt gevraagd). De titels worden in brokken van 15.000 voorbewerkt met een pauze ertussen (`adem()` uit het nieuwe `core/rust.js`), en pas als alles klaar is in één keer zichtbaar, zodat zoeken nooit een halve lijst ziet.
- `main.js` laadt hem via `opRustigMoment` (1,5 s na de start en dan als de browser rustig is, uiterlijk 2 s later). Zoeken vraagt hem meteen als je de tab echt opent (`onRender`, niet bij het vooraf bouwen van tabs op de achtergrond); de Letterboxd-import wacht via `catalogReady()`, die het laden nu ook zelf start.
- Offline: ongewijzigd. De service worker zet films.json bij installatie in de cache en geeft hem cache-first terug.
- Test: `test/catalog.test.js` (niets laden zonder vraag, één keer ophalen, 40.000 titels in brokken, zoeken en titel → id). Rooktest nl + en: stap `zoeken` gelijk; alleen de bekende wisselende stappen ('Voor jou vandaag', logo's) verschillen.
- **Meting na B2** (zelfde opzet als B1, warm gemiddeld van 3): eerste scherm ~77 ms (was ~75: gelijk), films.json pas op ~1,57 s in plaats van ~70 ms, **langste blokkade 0–72 ms in plaats van ~200 ms** (het `JSON.parse`-stuk blijft één blok; het voorbewerken is opgeknipt). In de eerste 1,5 s na het openen reageert de app nu dus zonder hapering. Koud: geen enkele lange taak meer (was 219 ms).
- Wat niet kleiner werd: de lijst wordt nog steeds bij elke start ingelezen (nu later).

### B3: zelden gebruikte delen apart

- Los geladen (dynamic `import()`): de deelkaart (`film/share.js`, bij de eerste keer Delen), de Letterboxd-verwerking (`import/logic.js`, pas bij importeren) en de Clips-speler (`clips/reels.js`; staat uit, dus wordt nooit geladen). De service worker zet ook deze losse stukjes in de offline-lijst (hij neemt alle gebouwde bestanden mee), dus offline werken ze ook.
- **Niet** los gemaakt: `features/dev` (Start toont de backup-herinnering, die is dus bij de start nodig; bij de release gaat `flags.devBackup` uit).
- **Hoofd-JS: 212,6 KB → 195,1 KB (gzip 74,7 → 68,6 KB).** Koude start over het netwerk 184 → 178 KB. Opstarttijd binnen de meetruis gelijk (eerste scherm ~75 ms warm).
- Getest: deelkaart maken (test-Chrome), Letterboxd-import met een klein `watchlist.csv` (beide films op de kijklijst, klaar-scherm), rooktest nl (alleen 'Voor jou vandaag' wisselt).

### B4: niet-dringend werk na de start

- Bij de start gebeurde direct na het eerste scherm: de bewaarronde (6-maandenregel: eigen films, lijstfilms en makers op tijd verversen; het opruimen van verlopen gegevens deed `loadMetaCache` al vóór het eerste scherm, dat blijft zo) en het verversen van streaming-info van de kijklijst. Die twee gaan nu via `opRustigMoment` (na ~2,2 s, als de browser rustig is), dus na het openingsscherm en na de filmlijst. Het dagelijks herhalen van de ronde (bij terugkomen in de app) werkt zoals eerst.
- Bewust **niet** verschoven: het archief-onderhoud in `store.init` (doet alleen iets 30 dagen na het omzetten en is één snelle controle; met een timer erin zouden de tests trager worden) en het registreren van de service worker (alleen de webtestversie; kan later naar het `load`-moment).
- **A/B-meting** (zelfde build, alleen deze regel anders, warm, 3 runs): vóór B4 had elke warme start 1–3 lange taken van 50–112 ms rond 1,6–1,7 s; ná B4 **geen enkele lange taak**. Taaktijd in de eerste 6 s ~455 → ~397 ms. Eerste scherm gelijk (~75 ms).
- Rooktest nl: alleen de bekende wisselende stappen. `meet.mjs` telt nu ook de TMDB-aanvragen.

### Samenvatting snelheid (B1 → B4, warm, CPU 4× trager)

| | B1 (nulmeting) | na B4 |
| --- | --- | --- |
| Eerste scherm | ~75 ms | ~75 ms |
| Langste blokkade in de eerste seconden | ~200 ms | geen taak > 50 ms |
| films.json ingelezen op | ~70 ms | ~1,6 s (in brokken) |
| Hoofd-JS | 212,6 KB (74,7 gzip) | 195,1 KB (68,6 gzip) |

### C1: schermen die zelf laden

- Gevonden: vijf schermen startten zelf het laden: Start (`fetchAll` in `viewHome`), Ontdek (`loadShelf` in `feed`), filmscherm (`preloadReviews` in `drawFilm`), Zoeken (`brMaybeLoad`) en Instellingen (`laadDiensten`).
- **Verplaatst** naar `index.js` (zelfde volgorde, dus zelfde gedrag): Start tekent en roept daarna `fetchAll()`; Ontdek roept eerst het nieuwe `laadPlanken()` (logic.js) en tekent dan, zodat 'busy' al aan staat en je plaatshouders ziet zoals eerst; het filmscherm haalt reviews vooraf op in de sheet-registratie.
- **Niet verplaatst** (Zoeken, Instellingen): daar is laden en tekenen met elkaar verweven; uitleg in `docs/later.md`.
- Rooktest nl + en: alleen 'Voor jou vandaag' en de streaminglogo's wisselen. Dat komt doordat die uit de filmgegevens worden berekend die er op dat moment al zijn; in de verse test-Chrome komen die door B2/B4 iets later binnen. Bij normaal gebruik staan ze al in de cache. Referenties bijgewerkt.

### C2: kleuren per cijfer in tokens.css

- `tokens.css` heeft nu `--cijfer-1` … `--cijfer-100` (12 punten, als `rgb()`), `--cijfer-geen` en `--track` (de cijferbalk, met dezelfde punten). `core/rating-color.js` leest ze één keer bij het eerste gebruik en mengt ertussen; het geeft nog steeds een echte kleur (`rgb(…)`), dus het deelkaartje (canvas) werkt zoals eerst. `main.js` zet `--track` niet meer zelf. De uitzondering in `tools/check-regels.mjs` is weg.
- **Uiterlijk precies gelijk (C2):** `test/rating-color.test.js` vergelijkt voor elk cijfer (0–100) de nieuwe kleur met de oude formule en de oude waarden, en de cijferbalk met de oude. In de test-Chrome geven het filmscherm en de sterren dezelfde kleuren. Helemaal pas bij Zoeken laden zou nog zuiniger zijn, maar dan duurt de eerste zoekopdracht na het openen langer; met zoeken via de server in fase 1 verdwijnt films.json toch (zie roadmap).

### C3: ongebruikte code en teksten

- **Weggehaald (nergens gebruikt):** `sheetOpen` (core/sheets), `rebuild` (core/shell), `pathPoster` en `smallPoster` (film/parts), `listsWith` (lijsten/logic), `onWatch` (vrienden/logic, plus de import die daardoor overbleef), en de tekstsleutels `ui.sluiten`, `ui.openFilm`, `ui.cijfer` en `ui.filmsOpgeruimd` (nl + en). Hoofd-JS 195,1 → 194,7 KB.
- **Bewust blijven staan, ook al gebruikt niemand ze nu:** `core/auth` (`getSession`, `onAuthChange`, `signOut`, `deleteAccount`), `core/store/adopt.js` (`adoptLocal`) en `core/store/sync.js` (`syncNow`): voorbereiding voor fase 1. `ui/poster.js` `posterBox` en `core/i18n` `fmtNumber`: bouwstenen van de componenten/taal, net als `ui/shelf.js` voor de ontwerpfase.
- **Alleen binnen hun eigen bestand gebruikt** (het woord `export` kan weg, maar dat levert niets op; niet aangeraakt): `handle`, `saveServ`, `sbT`, `markStale`, `prerender`, `logVan`, `VERVERS_VAN`, `OUDE_SLEUTELS`, `tmdbLang`, `voorverbind`, `validDoc`, `cleanDoc`, `myLogos`, `paintStars`, `unzipCsv`, `watchPool`, `listCover`, `BIG_CO`, `ververMakers`, `personBody`, `homeFetch`, `seasonFetch`, `CERT_LAND`, `genreName`, `iconButton`, `ICON`.
- Alle andere tekstsleutels die niet letterlijk in de code staan, worden opgebouwd (bijv. `'zoeken.genre.' + id`); nagelopen per groep.
- Geen hele bestanden gevonden die ongebruikt zijn (behalve `ui/shelf.js`, die blijft).
- Rooktest nl: 0 verschillen; en: alleen de streaminglogo's.

### C4: testwaarschuwing en rooktest-ruis

- `npm test` draait nu via `tools/test.mjs`: dat geeft `--no-experimental-webstorage` mee als de Node-versie die vlag kent (hier Node 26: ja), anders niet. Zo blijft het ook werken in GitHub Actions (Node 24), dat ik hier niet kan testen. Geen ExperimentalWarning meer; 110 tests groen. In CLAUDE.md staat nu `npm test` in plaats van `node --test`.
- Rooktest: nieuw `tmdbRustig()` (core/tmdb/meta.js: wachtrij leeg, niets onderweg; telt lopende aanvragen via `tmdbBezig()` in client.js), alleen bereikbaar via de dev-handgreep `__kb`. De test wacht daarop na het herladen (max 25 s) en in de stappen Start-tabs, persoon en zoeken, in plaats van vaste wachttijden.
- **Resultaat:** twee runs na elkaar: 0 verschillen (eerst wisselden 'Voor jou vandaag' en de streaminglogo's). Referenties nl, en en v2 bijgewerkt; de v2-referentie liep nog achter op de commit 'Bewerken weg' van gisteravond (verklaard).

### D1: controle op ingevoegde tekst (XSS)

- **Echte fout gevonden en opgelost:** `film/reviews.js` haalde HTML uit TMDB-reviews door de tekst met `innerHTML` in een losse `div` te zetten. Een review met `<img src=x onerror=…>` voert daar wél code uit (in de test-Chrome aangetoond: oud `xss: 1`, nieuw `xss: 0`). Nu via `DOMParser` (inert document: geen afbeeldingen, geen code), en `<script>`/`<style>` gaan er helemaal uit. De link 'Op TMDB' wordt alleen getoond als hij met `https://` begint.
- **Nagelopen, in orde:** alle `${…}` in HTML-teksten (eigen script over `src/`: titels, namen, reviews, lijstnamen, eigen films, makers, chips) gaan door `esc()`; `t()`-parameters met namen of titels worden vóóraf ge-escaped waar het resultaat HTML is; meldingen (`toast`) gebruiken `textContent`; Letterboxd- en backup-import komen in de opslag en worden bij het tonen ge-escaped. `esc()` escapet ook `"` en `'`, dus ook veilig in attributen.
- **Nieuwe regel** in `tools/check-regels.mjs` (5b): `createElement(…)` + `.innerHTML =` met een variabele op één regel is verboden (het patroon van deze fout). Getest dat hij het oude patroon vangt.
- Rooktest nl: stap `reviews` gelijk.

### D2: 'Mijn gegevens downloaden' compleet

- `store.exportAll()` geeft nu ook `swipeNee` (films waar je bij snel raten 'nee' op zei) en `instellingen` (taal, regio, trillen, geluid; via nieuw `alleInstellingen()` in `core/settings.js`). Vorm en `versie: 2` blijven gelijk, er komen alleen twee velden bij.
- Backup inlezen: snel raten voegt een meegegeven 'nee'-lijst samen met de huidige (nieuw puur `snelraten/nee.js`: alleen geldige film-id's, geen dubbele, de nieuwste 6000). Oude backups zonder die lijst veranderen niets. Instellingen worden niet teruggezet (zie Keuzes).
- Tests: `test/store.test.js` (nieuwe velden, kopie van de instellingen) en nieuw `test/nee.test.js` (oude backup, samenvoegen, maximum). 113 tests groen.
- In de test-Chrome: oude echte backup inlezen werkt (nee-lijst leeg, instellingen standaard); een backup met `swipeNee: [999001, 999002, 'x']` inlezen zet `[999001, 999002]` terug. Rooktest nl: 0 verschillen. Geen zichtbare wijziging, dus geen nieuwe versie.
- **Voor later (privacy.html):** het privacybeleid moet bij 'gegevens downloaden' noemen dat ook de 'nee'-lijst van snel raten en de app-instellingen in de download zitten. Het zijn geen nieuwe gegevens (ze stonden al op het toestel), alleen een completere download.

### D3: backup-import robuust

- **Al in orde:** kapotte JSON, een leeg bestand en een Letterboxd-CSV gaven al 'Dit bestand is geen KijkBoek-backup'; een backup zonder films gaf 'Geen films gevonden'. In al die gevallen werd niets geschreven.
- **Opgelost:**
  - Geen groottegrens: nu een maximum van 20 MB, met de melding 'Dit bestand is te groot voor een backup' (nl + en). De app kijkt eerst naar de bestandsgrootte en leest het bestand dan pas in.
  - Een cijfer als tekst (`"rating": "abc"`) werd `NaN` in je gegevens. Tijdstippen als tekst gaven een verkeerde vergelijking 'nieuwste wint'. Nu worden zulke waarden 'geen cijfer' of 'nu'.
  - Film-id's als `0`, `-3`, `1.5` of een lege tekst worden overgeslagen.
  - `null`, een getal of een losse tekst als bestand gaven 'Geen films'; nu is de melding 'geen backup'.
  - Een fout in het lijsten- of makers-deel brak het inlezen halverwege af. Nu gaan de andere delen door.
  - Een onverwachte fout tijdens het inlezen geeft nu de melding 'Terugzetten mislukt' in plaats van stilte.
- **Test:** nieuw `test/backup-import.test.js`, 4 tests. Het eerste: 13 soorten slechte bestanden worden geweigerd en daarna zijn de gegevens precies gelijk. 117 tests groen.
- **In de test-Chrome** (bestand gekozen zoals jij dat doet):
  - Kapot, leeg en CSV gaven de goede melding; 'geen films' en 'te groot' ook.
  - Steeds bleven alle 154 films en lijsten ongewijzigd.
  - Een goede backup met een rommelcijfer gaf '1 film toegevoegd', zonder cijfer.
- **Zelfde resultaat met je echte backup:** oude en nieuwe verwerking geven precies dezelfde 154 films (script `Claude outputs/d3-vergelijk.mjs`).
- **Rooktest:**
  - en: 0 verschillen.
  - nl: 1 verschil, dat per run wisselt ('Netflix Kids', daarna 'Cultpix'). Het zit alleen in de logo's van streamingdiensten, die TMDB levert, en niet in de import. Referentie niet bijgewerkt; staat in `docs/later.md`.

### E1: buildnummer automatisch

- `tools/ios-native.mjs` zet `CURRENT_PROJECT_VERSION` nu op het aantal commits (`git rev-list --count HEAD`; nu 159). Dat gebeurt vanzelf bij `npm run ios` en `npm run ios:sim`. Nieuwe functies `huidigBuild`, `kiesBuild` en `telCommits`, met een test in `test/ios-native.test.js` (118 tests groen). De uitvoer meldt nu ook `(build 159)`.
- **Goed om te weten:** het nummer in git loopt altijd één commit achter. Het wordt gezet vóór de commit waarin het staat. De volgende `npm run ios` zet het weer goed, en dan staat `project.pbxproj` als gewijzigd in git. Dat is normaal; commit het gewoon mee. Voor TestFlight maakt het niet uit: het nummer stijgt bij elke nieuwe commit.
- Twee uploads vanaf dezelfde commit krijgen hetzelfde nummer, en App Store Connect weigert de tweede. Commit dus eerst iets voordat je opnieuw uploadt.
- Xcode bouwt goed; zie E2 (build 160 in de gebouwde app).

### E2: apparaateis arm64

- `tools/ios-native.mjs` zet `UIRequiredDeviceCapabilities` nu op `arm64`. Dat was `armv7`, uit Capacitors sjabloon, en dat zijn 32-bit toestellen die iOS 16 niet eens kunnen draaien. Test uitgebreid in `test/ios-native.test.js`: `armv7` wordt `arm64`, en twee keer draaien verandert niets.
- **`npm run ios:sim` gelukt:** xcodebuild bouwt (5 s) en de app staat in de simulator (iPhone 17). In de gebouwde app staat versie 10.15, **build 160** (E1 werkt), `UIRequiredDeviceCapabilities = ['arm64']`, minimaal iOS 16.0 en de naam KijkBoek.
- Niet gecontroleerd: een echte upload naar App Store Connect (daarvoor is een Apple-account nodig). Daar wordt de eis pas echt gecontroleerd.

### E3: postercache in de iOS-app (onderzoek)

- **De Cache API werkt in de iOS-app.** Gemeten in de simulator (iPhone 17, iOS 27.2):
  - `capacitor://localhost` is een veilige context en `caches` bestaat.
  - Een poster van image.tmdb.org ophalen met CORS (200) en bewaren lukt.
  - **Na een herstart van de app staat hij er nog.**
  - Een service worker is er niet: WKWebView kent ze niet. Daarom gebruikt de app nu alleen de HTTP-cache van iOS, zonder 6-maandenregel of offline-garantie.
- **Voorstel** in `docs/later.md`: `core/posters.js`, alleen in de app. Het gebruikt dezelfde bakken per 90 dagen als de service worker (maximaal 180 dagen oud) en geeft `blob:`-URL's met een limiet. Het komt achter een vlag en wordt niet gebouwd.
- Schermafdrukken: `Claude outputs/e3-proef-1.png` (eerste start) en `e3-proef-2.png` (na herstart: `alBewaard: true`).
- **Restje:** in de simulator-app staat nog een proefbak `kijkboek-posters-proef` met één poster. Die verdwijnt bij 'TMDB-gegevens wissen' of 'Alles wissen' (die wissen alle `kijkboek-posters*`-bakken) of als je de app uit de simulator verwijdert. Ik heb hem niet zelf weggehaald, want niets verwijderen. Op je iPhone staat hij niet.

### F1: testdekking

- **Nieuwe tests** (118 → 138, allemaal groen):
  - `test/query.test.js` (8 tests). Wat de filters in Zoeken → bladeren naar TMDB sturen: leeg filter, reeks en 'lijkt op', jaar en decennium, recent/binnenkort/klassiek, genres + animatie + seizoen 'date' zonder dubbele, thema, looptijd, Kijkwijzer, taal/studio/mensen, top/parels/populair en 'alleen op mijn diensten' (met en zonder gekozen diensten). Daarvoor is `brQuery` ongewijzigd naar `zoeken/query.js` verplaatst (zie Keuzes).
  - `test/records.test.js` (7 tests). Omzetten tussen schermdocument en records, voor wat de migratietest nog niet dekte: `isoVan` met rommel, `aangemaaktFilm`, `zelfdeInhoud` (volgorde, `dirty`, `undefined`), heen-en-terug film + kijkbeurt, `zachtWeg`, `lijstRecord` (oude id wordt uuid, `created_at` blijft) en `voorkeurRecord`.
  - `test/films.test.js` (5 tests). Volgorde van kijkbeurten (`byDate`), het huidige cijfer is dat van de laatste kijkbeurt (`latest`, `recompute`), `lastDate`, plus kleine hulpjes uit `format.js` (`iso`/`toDate`, `pad`, `cap`, `mean`, `daysAgo`).
- **Al gedekt** (niets toegevoegd): het zoeken in de filmlijst (`catalog.test`), het verwerken van een Letterboxd-import (`import.test`), seizoenen (`tijd.test`), datums en maanden in nl/en (`taal.test`), titels en makers van de 6-maandenregel (`bewaar.test`).
- **Niet te testen zonder DOM**, en daarom niet gedaan: de `logic.js` van start, dagboek, profiel, ontdek, lijsten en persoon. Die laden allemaal via `core/shell` of `ui/` iets met `document`. Testbaar maken vraagt dat soort verhuizingen per feature; dat is ontwerpwerk voor later, dus niet in de nacht.
- De melding 'Error: kapot onderdeel' in de testuitvoer is weg (de D3-test zette de console te vroeg terug).
- Rooktest nl: 0 verschillen.


### G1: concept `docs/plan-fase1.md`

- Nieuw: `docs/plan-fase1.md`, in de vorm van plan-basis. Het beschrijft:
  - de vier servertabellen met kolommen, grenzen en indexen;
  - RLS en GRANT per tabel (met de SQL), en pgTAP-tests met twee accounts;
  - sync: push `dirty`, pull op de servertijd met overlap, laatste aankomst wint, dezelfde film op twee toestellen, tombstones opruimen;
  - adopt: kopie vooraf, samenvoegen met een bestaand account, 30 dagen archief;
  - inloggen met e-mail + wachtwoord en het 16+-vinkje;
  - de Edge Function voor TMDB met een compacte centrale cache en de 6-maandenregel;
  - zoeken via een titeltabel met `pg_trgm`;
  - account verwijderen, 'Alles wissen' op alle toestellen, gegevens downloaden;
  - e-mail via een eigen dienst, kosten gratis/Pro;
  - 13 stappen met akkoordmomenten, risico's en vijf open vragen.
- In `docs/roadmap.md` staat bij fase 1 een verwijzing naar het plan.
- Niets gebouwd, geen migraties, geen Supabase-aanroepen.
- **Om te lezen:** de 'Open vragen voor Laurens' onderaan het plan. Let vooral op akkoordpunt 1: TMDB-titels niet op de server bewaren, vanwege de 6-maandenregel.

## Eindstand van de nacht

- **Alle taken zijn klaar** (01, 02, A1–A3, B1–B4, C1–C4, D1–D3, E1–E3, F1, G1). Niets overgeslagen. A1 kon ik niet nadoen; daarvoor is een screenshot of verse backup van Laurens nodig (zie A1).
- **Op de iPhone testen** (`npm run ios`):
  - een film delen die je nog niet zag;
  - een review schrijven en 'Reviews' openen;
  - Zoeken → Studio → A24;
  - opstarten voelt even snel of sneller;
  - bij Instellingen: het buildnummer en de versie.
- **Lezen:** `docs/plan-fase1.md` (open vragen), en de punten in `docs/later.md` die deze nacht zijn toegevoegd.
- Niets gepusht. Alles staat als losse commits op `basis`.
