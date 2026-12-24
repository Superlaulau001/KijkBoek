# Plan: de nieuwe Ontdek-pagina in de app

Opgesteld 22 december 2026, na akkoord van Laurens op het ontwerp. Op dezelfde dag akkoord op dit plan en de vier voorstellen; stap 1 is gebouwd (versie 13.0).

- Ontwerp: [ontwerp/ontdek/README.md](ontwerp/ontdek/README.md) (borden `Keuze-Ontdek` en `Keuze-Maker`).
- Makers-items, koppelen aan TMDB en toestemming: [plan-ontdek.md](plan-ontdek.md). Dat blijft gelden; dit plan voegt filmhuizen, hun programma en de maker van de week toe.

## Hier verder

**Nieuwe richting (23 december 2026).** Laurens wil dat Ontdek vooral voor **jonge filmmakers** is: bovenaan de foto van de maker van de week zoals nu, en daaronder meer makers met hun films. De filmhuizen zijn voor nu uit de app.

- [x] De filmhuizen uit de app (13.22, vlag `filmhuizen` uit). De filmstraat, het programma en 'Zie hem in een filmhuis' komen terug met die vlag. Zolang hij uit staat, toont `ontdekNieuw` echte inhoud vanaf vier makers met een film; filmhuizen zijn dan niet nodig.
- [x] Vijf ontwerpen voor de makers onder de foto: [ontwerp/ontdek](ontwerp/ontdek/README.md#nieuwe-richting-alleen-filmmakers-23-december-2026). Laurens koos **Kleurbanen**.
- [x] Kleurbanen gebouwd voor telefoon, tablet en laptop (13.23): `makers.js`, `banen.js` en `banen.css`.
- [x] 'De klas van 2026' is in het voorbeeld 'Wie deden er mee?' geworden: de crew van de film op één foto, met gezichten om op te tikken (`crew.js`, `demo/crew.json`). De server stuurt de klas nog mee, maar de app gebruikt hem niet.
- [x] **Bekende regisseurs als voorbeeld** (13.26, vlag `ontdekBekend`, 24 december 2026): in de testversie staan er geen verzonnen makers meer, maar acht bekende regisseurs met hun echte foto en hun bekendste films. Zie [hieronder](#bekende-regisseurs-in-de-testversie).
- [x] **Geen makers, dan geen tab** (13.26). Laurens koos: in de App Store-versie is Ontdek er niet zolang er geen echte makers zijn, en in de testversie blijft hij staan. Staat `ontdekNieuw` aan en zijn er vier makers met een film, dan verschijnt de tab vanzelf. (Nu tellen alleen makers die dit jaar al maker van de week waren; zie [plan-makers-scherm.md](plan-makers-scherm.md), punt 1.) Een link naar Ontdek of naar de maker van de week werkt ook op een nieuw toestel.
- [ ] **Makers zelf toevoegen in de app.** Gebouwd in 13.29 en door Laurens geprobeerd op zijn iPhone. `makersBeheer` staat aan sinds 13.30 en `ontdekNieuw` sinds 13.33. Nu nog: vier echte makers erop zetten. Zie [plan-makers-scherm.md](plan-makers-scherm.md).
- [ ] De crew van echte makers. Tot die er is, staat er in hun baan alleen het citaat en de link. Nodig: een nieuwe tabel (naam, rol en plek op de foto), **toestemming van iedereen op de foto**, en een regel in `privacy.html`.

### Bekende regisseurs in de testversie

Wens van Laurens (24 december 2026): "echte foto's (nu van bekende filmmakers) in de app met hun meest bekende projecten". Zo werkt het:

- **Wie erop staat**, staat in `features/ontdek/bekend/lijst.js`: per regel een nummer van TMDB en de naam. Een ander kiezen is één regel wijzigen. Kies iemand met een foto van minstens 600 beeldpunten breed bij TMDB, want die komt schermvullend bovenaan. Elke maandag begint de rij een regel verder.
- **De foto en de films** haalt de app zelf op bij TMDB (`bekend/bron.js`): de zes films met de meeste stemmen die iemand zelf regisseerde. Hij bewaart ze op het toestel (`kb-t-ontdek-bekend`), ververst ze na 30 dagen, en gooit ze na 6 maanden weg. In de code staat dus niets van TMDB behalve het nummer.
- **We verzinnen niets over echte mensen:** geen citaat, geen antwoorden, geen leeftijd en geen crewfoto. Er staat steeds bij dat het een voorbeeld is en dat ze niet meedoen.
- **Alleen in de testversie.** In de App Store zou het lijken alsof deze mensen meedoen met Fillem. `RELEASE=1 npm run regels` houdt een build met deze vlag tegen.
- De verzonnen makers bestaan nog (`demo/`, vlag `ontdekDemo`): de browserproeven gebruiken ze. Zie je ze liever, zet dan `ontdekBekend` uit.

### Eerder: de pauze

**Gepauzeerd op 22 december 2026, op verzoek van Laurens.** Stap 1 tot en met 4 zijn af (versie 13.2). Alles is lokaal gecommit op `fase1`, niet gepusht. De app toont nog het voorbeeld; `ontdekNieuw` staat uit. Begin pas weer als Laurens het zegt.

**1. Stap 5 bouwen: makers-films op je kijklijst en een cijfer geven.** Eerst lezen: [plan-ontdek.md](plan-ontdek.md), 'Koppelen'. Lokaal bouwen en testen.

- [ ] Nieuwe migratie: `films_key_vorm` en `kijkbeurten_key_vorm` laten ook `mk<uuid>` toe (nu alleen `m123`), kolom `films.maker_id`, en `sync_films` en `sync_kijkbeurten` nemen dit mee.
- [ ] Nieuwe migratie: `koppel_makers_item(item, tmdb_id)`, zodat cijfers en kijkbeurten meegaan als de film op TMDB komt. Ook als een telefoon daarna nog een oude wijziging stuurt.
- [ ] App: dezelfde sleutelregel in `core/store/servervorm.js` (`FILM_KEY`). Nalopen waar de app `'m' + id` aanneemt: `core/films.js`, `core/tmdb/meta.js`, `core/store/tmdbcache.js`, `features/film/`, `features/reviews/logic.js`.
- [ ] Kijklijstknop en cijfer bij echte makers-films (`features/ontdek/delen.js`). Titel en beeld moeten ook in je logboek, lijsten, statistieken en download goed staan, en blijven kloppen als de maker weggaat.
- [ ] Beslissen wat vrienden ervan zien (activiteit, profiel) en of er openbare reviews onder mogen. De serverfunctie daarvoor kent nu alleen TMDB-films.
- [ ] Verzonnen films uit het voorbeeld mogen nooit in echte gegevens komen.
- [ ] Testen: sync met twee toestellen, offline, koppelen, en een echte backup in de rooktest. Daarna met akkoord op het testproject.

**2. Nog te proberen**

- [ ] Ontdek met echte inhoud op de iPhone. In de iOS-app kan dat pas als er inhoud op het echte project staat; op het testproject alleen via `npm run telefoon` met `?project=test`.
- [ ] Laurens voert zelf een maker, film en filmhuis in met de tabeleditor van het testproject, en zet een foto in de bak `ontdek`. Daarna een korte handleiding schrijven.
- [ ] Het uurlijkse opruimen vanzelf zien lopen (tot nu toe met de hand gestart).

**3. Voordat het live gaat:** stap 6 hieronder, inclusief `privacy.html`, en 'Wat Laurens zelf moet doen'. Elke stap naar het echte project eerst vragen.

**4. Kan later**

- [ ] "Stuur je film in" en "Tip een filmhuis" laten werken. Het mailadres is er: hallo@fillem.nl.
- [ ] Een beheerpagina in de app, zodat invoeren niet meer via de tabeleditor hoeft.
- [ ] Per echt filmhuis twee tekeningen maken (licht aan en uit), naar een foto.

**Zo is er getest op het testproject:** verzonnen inhoud uit `tools/rooktest/webkit/nepontdek.mjs` in de tabellen gezet met vaste id's, plaatjes in een eigen map in de bak, en de app geopend als test_anna met `?project=test`, zonder backup te importeren. Daarna alles verwijderd en `intern.ontdek_ruim_op()` gestart. De scripts stonden in een tijdelijke map; alleen het nagebootste antwoord staat in het project.

## In het kort

Eerst de pagina's met voorbeeldinhoud, zodat Laurens ze op zijn iPhone kan proberen. Daarna pas de database en de echte inhoud. De oude Ontdek is op 22 december 2026 weggehaald, op verzoek van Laurens.

## Keuzes voor Laurens

| # | Vraag | Voorstel |
| --- | --- | --- |
| 1 | Mogen de verzonnen makers en filmhuizen tijdelijk in de testversie? | Ja, achter een eigen vlag `ontdekDemo`, net als bij Vrienden. `RELEASE=1 npm run regels` gaat een App Store-build tegenhouden zolang hij aan staat. |
| 2 | Waar blijft wat nu op Ontdek staat? | **Snel raten:** weg van Ontdek, het staat al onder de Top 10 op Start. **Voor jou vandaag:** naar Start, onder de andere rijen. **Net uit en binnenkort:** verdwijnt in Nederland zodra er echte inhoud is (al besloten op 11 december). **Nieuw talent:** wordt de knop "Stuur je film in", met dezelfde uitleg. |
| 3 | Wie tekent de filmhuizen? | Claude, in de stijl van de straat, naar een foto van het filmhuis. Per huis één tekening met licht aan en één met licht uit. Het filmhuis keurt hem goed. |
| 4 | De klassenfoto is één tekening van veertien mensen. Hoe doen we dat met echte makers? | Een raster van hun eigen foto's, dat elke week één gezicht groeit. Tikken werkt hetzelfde. Elke week een groepstekening overdoen is te veel werk. |

## Stappen

Elke stap eindigt met `npm test`, `npm run regels`, de rooktest (nl en en), een hogere `VERSION` en een lokale commit.

### 1. Ontdek met voorbeeldinhoud (vlag `ontdekDemo`)

- `features/ontdek` krijgt losse bestanden: `foto.js` (de foto, één keer), `straat-screen.js`, `maker-screen.js`, `agenda.js`, plus `demo/` met de inhoud en de beelden uit het ontwerp.
- De foto opent de makerpagina als venster over het hele scherm, met de tabbalk eronder. De terugknop staat op de foto en wordt verderop een balk met de naam, zoals in het ontwerp (dus niet `openScherm`). Terug brengt je op dezelfde plek in Ontdek.
- De straat: vegen, pijlen, licht aan bij het huis waar je voor staat. Een tik in de agenda rolt naar de straat.
- Alle teksten in nl en en; nieuwe kleuren (de avondlucht onder de foto) in `tokens.css`.
- De knop Kijklijst werkt in het voorbeeld alleen zolang de app open is. Verzonnen films mogen nooit in je echte gegevens komen.
- **Klaar als** Laurens het op zijn iPhone heeft geprobeerd en goed vindt.

### 2. Opruimen van de oude Ontdek

- "Voor jou vandaag" staat op Start, net boven "Je maand". De oude pagina is helemaal weg, ook "Net uit en binnenkort" en de planken voor regio US (Laurens: "die ga ik toch niet meer gebruiken"). Hij staat nog in git, tot en met commit `c54224d`.
- Is er geen inhoud, dan toont Ontdek een korte uitleg met de knop "Stuur je film in" (`insturen.js`).
- De nieuwe Ontdek is goedgekeurd zoals hij is: niet veranderen zonder dat Laurens erom vraagt.

### 3. Database, alleen lokaal (gebouwd op 22 december 2026)

Migratie 25 (`supabase/migrations/20261223110000_ontdek.sql`), 68 tests in `ontdek.test.sql`. Op het testproject en het echte project.

| Tabel | Wat erin staat |
| --- | --- |
| `makers` | Naam, foto, leeftijd en woonplaats (allebei mag leeg), citaat, zin over de maker, link, toestemming |
| `maker_vragen` | De drie vragen met antwoord, elk een eigen rij. Gaat een antwoord over een bekende film, dan alleen het TMDB-nummer |
| `makers_items` | De films van een maker: titel, minuten, zin, beeld, link, toestemming |
| `filmhuizen` | Naam, plaats, stoelen, zin, tekening aan en uit, plek in de straat, link, toestemming |
| `vertoningen` | Filmhuis, film, datum en tijd, link naar kaartjes, "Yara is erbij" |
| `maker_weken` | De maandag waarop de week begint, en de maker |

- **Lezen** kan alleen met één functie, `ontdek()`. Die geeft de hele pagina in één keer, en alleen wat gepubliceerd is. Concepten, de datum van de toestemming en makers van komende weken krijgt niemand te zien.
- **Schrijven** kan alleen een beheerder, of Laurens in de tabeleditor van Supabase.
- **Publiceren kan pas als het af is:** een maker met foto en citaat, een film met beeld en minuten, een filmhuis met twee tekeningen, stoelen en een zin. Zonder datum van toestemming kan een rij niet bestaan.
- Teksten die de lezer ziet, hebben een nl- en een en-veld. Is er één leeg, dan staat daar de andere.
- **Gaat vanzelf:** de maker wisselt op maandag, een voorbije vertoning verdwijnt (vandaag telt nog mee) en in januari begint een nieuwe klas. Laurens kan weken vooruit klaarzetten. Staat er niets klaar, dan blijft de laatste maker staan, zonder aftellen (`week.loopt` is dan `false`).
- **Toestemming ingetrokken:** `gepubliceerd` uit, dan is alles van die maker of dat filmhuis weg. Verwijderen neemt ook films, vertoningen en weken mee.
- Anders dan eerst gepland: geen `ontdek_planken` en `ontdek_items`, want de planken hoorden bij de oude pagina. Het koppelen aan TMDB (`tmdb_id` bij een film) komt in stap 5.

### 4. De app leest de echte inhoud (gebouwd op 22 december 2026, versie 13.2)

Vlag `ontdekNieuw`, **aan sinds 13.33** (24 december 2026, met ja van Laurens). Getest met een nagebootste server en met het testproject.

- `core/gedeeld/ontdek.js` haalt alles in één keer op en bewaart de laatste stand (`kb-ontdek`), zodat Ontdek ook zonder internet tekst toont. Hooguit 30 dagen, en weg bij uitloggen. Plaatjes bewaart de app niet zelf.
- `features/ontdek/echt-bron.js` zet dat om naar de vorm van het voorbeeld, zodat de schermen voor allebei dezelfde zijn. Opnieuw ophalen: bij het openen van Ontdek, na 10 minuten.
- **Wat je ziet:** echt gaat vóór het voorbeeld, zodra er een maker van de week en drie andere makers met een film zijn (met `filmhuizen` aan: drie filmhuizen). Anders het voorbeeld, en zonder voorbeeld is de tab er niet (sinds 13.26). De app kijkt dan hooguit eens per 10 minuten of er al genoeg makers zijn. Is er op een toestel nog nooit iets opgehaald, dan staat de tab er alvast, met lege vakken tot het antwoord er is.
- **Anders dan het voorbeeld:** per filmhuis een eigen tekening met licht aan en uit; de klas is een raster van hun eigen foto's (vanaf twee makers); witte letters met een schaduw bovenaan de foto, omdat we de kleuren niet kennen; geen knop Kijklijst (stap 5). Knoppen openen de echte site; zonder link is er geen knop.
- Een filmhuis zonder vertoning blijft in de straat staan, met "Hier staat nu niets op het programma".
- Noemt een maker een film, dan haalt de app de poster zelf bij TMDB.

**Beelden** (migratie 26, `20261223120000_ontdek_beelden.sql`, 29 tests): de bak `ontdek` in Supabase Storage.

- Bekijken kan iedereen die het adres kent, ook vóór publiceren. Zet een foto er dus pas in als de toestemming er is. Erin zetten kan alleen een beheerder. Hooguit 2 MB, alleen webp, jpg en png.
- Mappen: `makers/`, `films/` en `huizen/`. In de tabel staat het pad, bijvoorbeeld `makers/yara.webp`.
- **Bewaartijd op telefoons: een week** (`cacheControl` 604800 bij het uploaden). Langer laadt niet merkbaar sneller, en een foto die weg moet, blijft anders nog lang op telefoons staan die hem al hadden.
- **Een nieuw beeld krijgt een nieuwe naam** (`yara-2.webp`), anders blijft het oude nog een tijd op telefoons staan.
- **Oude beelden gaan vanzelf weg.** Verwijder je een maker, film of filmhuis, of geef je hem een ander beeld, dan haalt de Edge Function `ontdek-opruimen` het bestand na een dag weg (migratie 31; zo verdwijnt een nieuwe foto met dezelfde naam niet terwijl je de maker nog invoert). Moet een foto meteen weg, bijvoorbeeld omdat een maker zijn toestemming intrekt, haal hem dan zelf uit de bak in het dashboard. Alleen `gepubliceerd` uitzetten verbergt de maker, maar laat het bestand staan.
- Nieuw veld `makers.foto_klein`: het gezicht, 360 bij 459, voor de kleine plekken. Mag leeg, dan laadt daar de grote foto.
- Tekening van een filmhuis: 380 bij 530 (dubbel zo groot opgeslagen), het huis in de middelste 300. Voorbeelden met licht uit: `ontwerp/ontdek/beeld/uit-*.webp`.

Zelf bekijken zonder server: `node tools/rooktest/probeer.mjs … --echt=ontdek` (zie `tools/rooktest/README.md`).

### 5. Makers-films op je kijklijst en beoordelen

- Zoals in plan-ontdek (`mk` plus een uuid als sleutel, later koppelen aan TMDB). Dit is de lastigste stap: hij raakt de sync, en kijkbeurten staan in de database nu alleen sleutels als `m123` toe.
- Tot dit af is, staat de knop Kijklijst niet bij echte makers-films.

### 6. Uitrollen (elke keer eerst akkoord)

**Testproject (22 december 2026, met akkoord):** migratie 24, 25 en 26 en de functie `ontdek-opruimen` staan erop. Alle 851 databasetests goed, Security Advisor zonder nieuwe waarschuwingen, RLS-test zonder inloggen goed, functie aangeroepen (`{"ok":true,"n":0}`). Daarna, ook met akkoord, met tijdelijke gegevens: de RLS-test met test_anna en test_bob goed; Ontdek in de app als test_anna met 7 makers, 6 filmhuizen en 27 plaatjes uit de database, in nl en en, zonder fouten; een maker verwijderd en een foto vervangen, en precies die 3 plaatjes gingen weg. Het oude adres van een plaatje werkte hooguit een minuut langer (tussenservers van Supabase). Alles is weer opgeruimd, en de app viel terug op het voorbeeld. Nog niet geprobeerd: op de iPhone, en zelf inhoud invoeren in de tabeleditor.

**Echte project (22 december 2026, met akkoord):** migratie 24 tot en met 27 en de functie `ontdek-opruimen` staan erop. De functie is één keer aangeroepen (`{"ok":true,"n":0}`), dus de database kent het adres. Security Advisor zonder nieuwe waarschuwingen. Er staat nog geen inhoud en geen beeld in. Nog nodig:

- Zodra er beelden zijn: controleren dat een verwijderd plaatje ook hier echt weg is.
- [x] Vlag `ontdekNieuw` aan (13.33). Zolang er te weinig makers zijn, verandert er niets aan de pagina. Uitzetten kan op afstand, zonder nieuwe versie.
- `privacy.html`: naast naam en afbeelding ook foto, leeftijd, woonplaats en antwoorden van makers noemen, en de gegevens van filmhuizen.

## Wat Laurens zelf moet doen

- Makers en filmhuizen vragen, en hun **schriftelijke toestemming** bewaren. Om te starten: vier makers met een film (staan de filmhuizen weer aan: één maker en drie filmhuizen). Vraag het meteen voor de app én de website (stap 8 in [plan-website.md](plan-website.md)).
- Per maker een staande foto van minstens 1170 bij 1740 pixels, met het gezicht in het midden en rust bovenin en onderin, want daar staat tekst. Uitknippen hoeft niet: op een laptop vult de app de ruimte naast de foto zelf ([zo ziet dat eruit](ontwerp/website/foto/laptop-ontdek-foto.webp)).
- Het programma van de filmhuizen en nieuwe makers invoeren, eerst in de tabeleditor van Supabase. Dit handwerk blijft terugkomen. Een beheerpagina in de app kan het later makkelijker maken.
- ~~Een mailadres kiezen voor "Stuur je film in".~~ Gedaan (22 december 2026): hallo@fillem.nl. De knop zegt nog dat insturen binnenkort kan, tot dit gebouwd is.

## Regels die blijven

Eén beeld per film en geen video, geen verdienlinks ("Kaartjes" gaat gewoon naar de site van het filmhuis), geen TMDB-teksten of -posters in deze tabellen, en niets online zonder toestemming. Films kijken kan later misschien wel op de website, zie [plan-bioscoopavond.md](plan-bioscoopavond.md).

## Stand

- [x] 1 Voorbeeldversie (13.0), goedgekeurd door Laurens op 22 december 2026
- [x] 2 Oude Ontdek weggehaald, "Voor jou vandaag" op Start (13.1)
- [x] 3 Database, lokaal gebouwd en getest op 22 december 2026 (migratie 25, op beide projecten sinds 22 december 2026)
- [x] 4 Echte inhoud lezen, gebouwd en lokaal getest op 22 december 2026 (13.2, vlag `ontdekNieuw` uit, migratie 26 op beide projecten sinds 22 december 2026)
- [ ] 5 Kijklijst en cijfers voor makers-films
- [ ] 6 Uitrollen (testproject: klaar en getest op 22 december 2026; echte project: database en functie staan er sinds 22 december 2026, nog geen inhoud en de vlag uit)
