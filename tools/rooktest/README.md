# Rooktest

Een automatische klikdoorloop door de hele app. Gebruik hem na een grote wijziging, om te controleren dat alles nog hetzelfde werkt.

De test:

1. start een verse, onzichtbare Chrome;
2. importeert een echte backup;
3. doorloopt alle tabs en de belangrijkste sheets en acties (beoordelen, kijklijst, lijst maken, zoeken + filters, snel raten, alles wissen, …);
4. schrijft de zichtbare tekst per stap, en eventuele fouten uit de console, naar een JSON-bestand.

Dat bestand vergelijk je daarna met een eerdere run (de referentie).

## Gebruik

```sh
npm run telefoon                           # dev-server op poort 5173 (nodig: window.__kb bestaat alleen in dev); draait hij al, sla dit over
node tools/rooktest/rook.mjs http://localhost:5173/ backups/kijkboek-backup-2026-12-09.json backups/rooktest-uit.json
python3 tools/rooktest/vergelijk.py backups/rooktest-ref.json backups/rooktest-uit.json
```

- Uitkomst `0 verschillen` en `0 fouten/waarschuwingen` betekent dat alles in orde is.
- De app staat op taal 'automatisch' en volgt de taal van de test-Chrome: standaard Nederlands. Met `--taal=en` test je de Engelse versie; ontbrekende vertalingen verschijnen dan als waarschuwing "Tekst ontbreekt".
- Na elke stap verzamelt de test ook alle `aria-label`, `title`, `placeholder` en `alt` (die staan niet in de zichtbare tekst) in `attributen`. Bij `--taal=en` moet daar alles Engels zijn (of een eigennaam). Referenties: `backups/rooktest-ref.json` (nl), `rooktest-ref-en.json` (en), `rooktest-ref-v2.json` (`--v2`).
- De referentie en de uitvoer bevatten gegevens uit je echte backup. Zet ze daarom alleen in `backups/`, want die map gaat nooit in git.
- Ze bevatten ook TMDB-gegevens. Daarom gooit `npm run regels` een `rooktest-*.json` weg die 180 dagen niet is veranderd (6-maandenregel), met een waarschuwing vanaf 150 dagen. Draai je de rooktest lang niet, maak dan gewoon een nieuwe referentie.
- Elke run krijgt een eigen tijdelijk Chrome-profiel, zodat een vorige run de uitkomst niet beïnvloedt.

## Zonder account

Sinds fase 1 vraagt de app om in te loggen. De rooktest test de app zonder account: vóór elke pagina zet hij `kb-vlaggen` met `accounts` uit (de vlaggen op afstand, `core/opafstand.js`). Je echte account wordt dus nooit gebruikt.

## Twee tabbladen naast elkaar

`tabbladen.mjs` opent de app in twee tabbladen, soms met een nagebootste telefoon op hetzelfde account, en kijkt in een stuk of twintig situaties of er niets verloren gaat. Doe dit na een wijziging in `core/store`, `core/sessie.js` of het filmscherm.

```sh
node tools/rooktest/tabbladen.mjs http://localhost:5173/
```

- Het duurt ongeveer een halve minuut. Er is geen backup of account nodig, en er gaat niets naar buiten: Supabase en TMDB zijn nagebootst.
- `--alleen=Lijst` draait alleen de proeven met dat woord in hun naam. `--samen=2` draait er minder tegelijk, voor als de computer druk is.
- `--zonder` zet de vlag `tabbladen` uit. Dan horen ze bijna allemaal te mislukken. Zo zie je dat de proeven het probleem echt zien.
- Hetzelfde in de motor van Safari, met minder situaties: `node tools/rooktest/webkit/twee.mjs http://localhost:5173/` (zie [webkit/README.md](webkit/README.md)).

## Adressen en de terugknop (website)

`adressen.mjs` kijkt in een stuk of twintig situaties of elk scherm zijn eigen adres heeft, en of terug, vooruit, verversen, een link en cmd-klik doen wat je verwacht. Doe dit na een wijziging in `core/adres.js`, `core/adressen.js`, `core/router.js`, `core/sheets.js` of `core/shell.js`, en als een nieuw scherm een adres krijgt.

```sh
node tools/rooktest/adressen.mjs http://localhost:5173/
```

- Net als bij `tabbladen.mjs` is er geen backup of account nodig, en gaat er niets naar buiten. Het duurt ongeveer een halve minuut. `--alleen=` en `--samen=` werken hetzelfde.
- In de motor van Safari: `node tools/rooktest/webkit/adressen.mjs http://localhost:5173/`.

## Rondkijken zonder account (website)

`bezoek.mjs` kijkt of je de website kunt gebruiken zonder account: alles bekijken mag, en bij alles wat van jou is komt de vraag om een account te maken. Hij tikt bij een film en een maker op elke knop waar dat voor geldt, en kijkt of je daarna weer precies staat waar je was. Ook: een link, verversen, een tweede tabblad, inloggen terwijl je rondkijkt, en of er niets op het toestel blijft staan. Doe dit na een wijziging in `core/bezoek.js`, `core/sessie.js`, `core/adres.js`, `core/sheets.js`, `features/bezoek` of `features/account`.

```sh
node tools/rooktest/bezoek.mjs http://localhost:5173/
node tools/rooktest/webkit/bezoek.mjs http://localhost:5173/   # korter, in de motor van Safari
```

- Het duurt ongeveer een kwart minuut. Er gaat niets naar buiten; `--alleen=` en `--samen=` werken hetzelfde.
- Of elke knop vrij is of om een account vraagt, bewaakt `test/bezoek.test.js` (bij `npm test`).
- In de gebouwde website blijft rondkijken dicht tot TMDB schriftelijk ja zegt. Dat bewaakt `website.mjs`.
- Klikken, toetsen en 'waar ben ik' staan in `plek.mjs`; `adressen.mjs` gebruikt die ook.

## Zoeken naar films, vrienden of makers

`zoeken.mjs` tikt met een echte vinger, muis of toetsenbord door de tab Zoeken: schuift het veld bij je eerste tik omhoog, met de knoppen eronder en zonder dat de pagina verspringt (beeldje voor beeldje gemeten), en gaat het met 'Annuleren' of Escape weer terug? Beweegt er alleen `transform` en `opacity`, en schuift het veld in de app samen met het toetsenbord? Blijft je zoekwoord staan als je wisselt, begin je na een andere tab weer bij films, kun je iemand vinden, vragen en accepteren, en vind je mensen en studio's? Ook in het Engels, zonder account, zonder internet, zonder profiel, met de vlaggen `zoekVrienden` en `zoekMakers` uit, en op een kleine telefoon met grote letters. Doe dit na een wijziging in `features/zoeken`, `features/vrienden/mensrij.js`, `features/vrienden/demo/bron.js` of `features/chat/nieuw-screen.js`.

```sh
node tools/rooktest/zoeken.mjs http://localhost:5173/
```

- Er is geen backup of account nodig, en er gaat niets naar buiten. Het duurt ongeveer een minuut. `--alleen=` en `--samen=` werken hetzelfde.
- In Chrome komt er geen toetsenbord in beeld. Een iPhone staat daarbij even stil; of het schuiven er dan nog goed uitziet, zie je alleen in de iOS-simulator of op de iPhone zelf.

## De filmpagina en haar menu

`film.mjs` tikt met een echte vinger, muis of toetsenbord door de filmpagina: brengt 'Gezien' de sterren in beeld, komt je cijfer op de ronde knop, vraagt de app het eerst voordat een oude kijkbeurt weggaat, en sta je na het menu weer waar je was? Ook zonder account, met een film die je zelf toevoegde, en op een kleine telefoon met grote letters. Doe dit na een wijziging in `features/film`, `ui/stars.js` of `core/sheets.js`.

```sh
node tools/rooktest/film.mjs http://localhost:5173/
```

- Er is geen backup of account nodig, en er gaat niets naar buiten. Het duurt ongeveer een minuut. `--alleen=` en `--samen=` werken hetzelfde.
- De proef zonder account lukt alleen als de testserver een TMDB-sleutel heeft. Dat mag een verzonnen sleutel zijn: `VITE_TMDB_KEY=nep npx vite --port 5190`.
- In andere proeven open je het menu met `openMenu()`, en doe je er één ding in met `inMenu('watch')` (`tabbladen-chrome.mjs`).

## Lijsten

`lijsten.mjs` tikt en sleept met een echte vinger, muis of toetsenbord door je lijsten: maak je een lijst met de plus, komt een film erin en er weer uit, klopt het nummer dat erbij staat, verhuist een film als je hem versleept (ook in een lange lijst waarbij de pagina meerolt, en als het slepen halverwege wordt afgebroken), kun je een weggehaalde film terugzetten, en klopt het plaatje dat je deelt? En de lijsten van je vrienden: ziet dezelfde lijst er overal hetzelfde uit, staat het affiche er meteen terwijl de rest nog laadt, en wat zie je als dat niet lukt? Ook op een kleine telefoon met grote letters, in het Nederlands en het Engels. Doe dit na een wijziging in `features/lijsten`, `features/kijklijst`, `features/vrienden/alles-screen.js`, `lijst-logic.js` of `activiteiten-screen.js`, `core/venster.js` of `core/sheet-veeg.js`.

```sh
node tools/rooktest/lijsten.mjs http://localhost:5173/
```

- Er is geen backup of account nodig, en er gaat niets naar buiten. Het duurt ongeveer een minuut. `--alleen=` en `--samen=` werken hetzelfde.
- Chrome laat een plaatje dat je kopieert meteen zien, Safari niet altijd. Zo was een film die je oppakte in de iOS-app heel even zonder poster, terwijl deze proef goed ging. Verander je iets aan het slepen of het plakken, neem het dan ook op in de simulator (`xcrun simctl io booted recordVideo opname.mov`) en bekijk de beelden een voor een.

## Tablet en laptop (website)

`breed-proef.mjs` kijkt of de website op een groot scherm goed werkt: het menu links, een gesprek naast je gesprekken, vensters, lopen door de filmstraat op Ontdek, de foto bovenaan Profiel, de muis en het toetsenbord. Hij loopt ook elk scherm op zes breedtes na: er mag niets zijwaarts uit beeld lopen. De welkomstpagina gaat ook mee, op elf maten. Doe dit na een wijziging in `core/groot.js`, `core/muis.js`, `core/sheets.js` of een `groot.css`.

```sh
node tools/rooktest/breed-proef.mjs http://localhost:5173/
```

- Er is geen backup of account nodig, en er gaat niets naar buiten. Het duurt ruim een minuut. `--alleen=` en `--samen=` werken hetzelfde. Draai er niet meer dan één zware proef naast: heeft de Mac het te druk, dan mislukt er soms iets dat gewoon goed is.
- **Oud naast nieuw:** maak met `breed.mjs … --soort=png` foto's van twee versies in twee mappen, en tel met `node tools/rooktest/pixels.mjs <map oud> <map nieuw>` per foto hoeveel beeldpunten er verschillen.
- **Foto's van elk scherm**, met verzonnen films en getekende posters (`nepfilms.mjs`): `node tools/rooktest/breed.mjs http://localhost:5173/ --uit=<map> --maat=laptop,tablet`. Andere maten: `groot` (1920), `telefoon`, `telefoon-klein` en `telefoon-groot`. Verder: `--alleen=film,profiel`, `--taal=en`, `--letters=130` (grotere letters) en `--soort=png`. De namen van de schermen staan in `breed-schermen.mjs`.
- Zo zie je of er op een telefoon iets verandert: maak met de vorige en de nieuwe versie foto's met `--maat=telefoon --soort=png` en vergelijk ze.

## De filmquiz

Er is geen account en geen internet nodig: `echtebase.mjs` draait onze eigen database op deze Mac, met alle migraties, rechten en regels. Doe deze proeven na een wijziging in `features/quiz`, `features/quizbeheer`, `features/quizprijs`, `core/gedeeld/quiz.js` of de migraties van de quiz.

```sh
node tools/rooktest/quiz.mjs http://localhost:5173/ <map met pglite>     # ongeveer een minuut; zie bovenin tools/db-lokaal.mjs hoe je die map maakt
node tools/rooktest/quizweek.mjs http://localhost:5173/ <map met pglite> # anderhalve minuut, met --foto=<map> ook foto's van elke stap
node tools/rooktest/quizprijs.mjs http://localhost:5173/ <map met pglite> # drie kwart minuut: het kaartje van de winnaar, met --foto=<map> ook foto's
node tools/rooktest/quizbeheer.mjs http://localhost:5173/ --deel=1/2     # ruim een minuut; daarna --deel=2/2
node tools/rooktest/quizdruk.mjs <map met pglite>                        # ongeveer een minuut, zonder browser
node tools/rooktest/quizbeheer-gelijk.mjs <map met pglite>               # een kwart minuut, zonder browser
node tools/rooktest/quizspeler-gelijk.mjs <map met pglite>               # een kwart minuut, zonder browser
node tools/rooktest/quiz-snelleweek.mjs <map met pglite>                 # een paar tellen, zonder browser
node tools/rooktest/quizscherm.mjs http://localhost:5173/                # een minuut: het spelscherm nagemeten
node tools/rooktest/quizingreep.mjs http://localhost:5173/ <map met pglite> # een minuut: er komt iets tussen terwijl je speelt
node tools/rooktest/quiz-pagina.mjs http://localhost:5173/               # een halve minuut: de quizpagina onder je vinger
```

- **`quiz.mjs` is de speler:** een telefoon en een laptop in een echte browser, en vijf meespelers die niemand ziet. Opgeven, spelen, je punten en de uitslag, ook met een haperend internet en als je uit de app gaat.
- **`quizweek.mjs` is de hele week, met de beheerder erbij:** alles wat een mens doet, gaat via de schermen. De beheerder zet de quiz klaar, kijkt hem na, sluit een valsspeler uit en stuurt de kaartjes; de winnaar vult het kaartje in; een ander mag de kaartjes niet zien.
- **`quizprijs.mjs` is de winnaar:** het kaartje invullen en versturen (ook met een dubbele tik, en als je teruggaat terwijl het versturen loopt), te laat zijn, het opnieuw mogen invullen, en de echte bioscoopkaartjes bekijken: ook zonder internet, als er andere komen, en als er een ander scherm overheen gaat of je in een ander tabblad uitlogt.
- **`quizbeheer.mjs` is het beheer op elk moment van de week,** op een telefoon, tablet en laptop. De server is hier nagebootst (`test/hulp/nepquizbeheer.js`), zodat elke stand in een tel klaarstaat: een week zonder vragen, een verzette quiz, een winnaar die niet reageert. Ook wat er misgaat zit erin: geen internet, een app die dichtgaat voordat iets bewaard is, twee toestellen die allebei iets veranderen, en kaartjes die niet aankomen.
- **`quizdruk.mjs` is de drukteproef:** 300 mensen geven zich tegelijk op voor 250 plekken, spelen met een klok die niet klopt en een internet dat hapert, en kijken tegelijk naar de uitslag. Hij rekent alle punten na.
- **`quizbeheer-gelijk.mjs` vergelijkt de nagebootste server van het beheer met de echte database:** een half jaar aan quizweken met steeds iets willekeurigs, en elk antwoord moet gelijk zijn. Doe hem als je `test/hulp/nepquizbeheer.js` of een functie van het beheer verandert, want anders testen de proeven van het beheer iets dat niet bestaat.
- **`quizspeler-gelijk.mjs` legt de quizpagina van een speler naast de echte database:** ook een half jaar aan weken, met mensen die allemaal iets anders hebben (te weinig films, geen naam, net gewonnen, geschorst, eruit gehaald). Wat er op de pagina staat, probeert hij meteen uit: een knop moet werken, en staat er dat iets niet kan, dan moet de server om dezelfde reden weigeren. Met `--begin=2`, `3`, … is het een ander half jaar. Doe hem als je iets verandert aan `quiz_stand`, `features/quiz/logic.js`, `pagina.js`, `ritme.js` of `herinner.js`.
- **`quiz-snelleweek.mjs` probeert het script voor een week in twintig minuten uit** (`tools/quiz-snelle-week.sql`, stap 4 van [quiz-live.md](../../docs/quiz-live.md)). Dat draait pas op het testproject, dus een fout erin zie je anders op het moment dat iedereen klaarzit.
- **`quizscherm.mjs` meet het spelscherm na:** er verspringt niets en alles past, op elf maten (ook met de browser op een halve hoogte), met grote letters en de langste vragen, en het gordijn loopt gelijk met de klok. Hapert de computer zelf, dan meet hij opnieuw. Korter: `--alleen=maten`, `--alleen=tijd` of `--maat=telefoon`.
- **`quizingreep.mjs` is spelen terwijl er iets tussenkomt:** de beheerder zegt af, verzet, sluit je uit of schrapt een vraag, of de klok van je toestel verspringt. Je leest wat er is, komt met één tik weg, en begint de quiz opnieuw, dan speel je gewoon weer mee. Korter: `--alleen=verzet`.
- **`quiz-pagina.mjs` kijkt of de quizpagina rustig blijft:** ze wordt steeds bijgewerkt terwijl jij leest of tikt, en wat je las of aanraakte blijft op zijn plek.
- **Een stand bekijken zonder te wachten:** de foto's van `breed.mjs` kennen elke stand van de pagina (`quiz-…`, uit `nepquiz.mjs`) en van het spel (`spel-…`, uit `quizstanden.mjs`), bijvoorbeeld `--alleen=quiz-uitslag,spel-goed`.
- Met `--test` speelt `quizdruk.mjs` over het echte internet, tegen het testproject. Hoe dat moet, staat bovenin het bestand. Vraag Laurens eerst om akkoord: de proef zet antwoorden in de database.

## De bioscoopzaal van Fillem's Cinema

`zaal.mjs` beleeft een avond in de zaal van `/bioscoopavond`: naar binnen, gaan zitten, aftellen, de film die vanzelf begint, later binnenkomen en het einde. Hij kijkt ook wat er gebeurt als de plaatjes niet komen, als je in een ander tabblad wacht, op een tablet die je draait, zonder grafische chip en op een telefoon. Doe dit na een wijziging in `src/features/bioscoopavond/`.

```sh
node tools/rooktest/zaal.mjs http://localhost:5173/
```

- Het duurt ongeveer een halve minuut. Elke proef zet de klok van de pagina op een eigen moment van de avond, dus je hoeft geen kwartier te wachten. `--alleen=` en `--samen=` werken hetzelfde.
- Hij heeft internet nodig: de testfilm komt van een server die niet van ons is. Mislukt alles waarin een film speelt, kijk dan eerst of die film er nog is.
- Deze Chrome gebruikt de grafische chip van je Mac. De andere proeven doen dat niet, en daar zie je dus de gewone speler in plaats van de zaal.
- Of het mooi en vloeiend is, zie je alleen zelf: open de pagina en spring met het balkje rechtsboven door de avond.

### Ontdek: bekende regisseurs, en de App Store

`bekend.mjs` kijkt op een telefoon, tablet en laptop naar het voorbeeld met bekende regisseurs (vlag `ontdekBekend`): staan ze er met hun films, staat erbij dat het een voorbeeld is, en wat zie je zolang ze onderweg zijn of als het ophalen mislukt? Hij probeert ook de App Store-stand, zonder voorbeeld: Ontdek staat pas in het menu als er echte makers zijn. En de testversie met eigen makers erbij: vanaf vier nemen die het over. Doe dit na een wijziging in `features/ontdek`.

```sh
node tools/rooktest/bekend.mjs http://localhost:5173/     # ongeveer 20 seconden
```

- De makers zijn hier verzonnen, met getekende gezichten (`BEKENDEN` in `nepfilms.mjs`). Er gaat niets naar TMDB, en er staat dus nooit een echte naam bij een getekend gezicht.
- In alle andere proeven staat `ontdekBekend` uit. Dan zie je het verzonnen voorbeeld, met citaten en crewfoto's. Alleen `probeer.mjs` laat de regisseurs echt zien.

### Zelf makers op Ontdek zetten

`makers.mjs` loopt het hele beheerscherm door (`features/makers`, vlag `makersBeheer`): vinkje, foto kiezen, het vak over het gezicht slepen, plaatsen, wijzigen, weghalen en verwijderen. Hij gebruikt echte fotobestanden, ook een die gedraaid is opgeslagen zoals een iPhone dat doet, en laat het internet halverwege wegvallen. Doe dit na een wijziging in `features/makers`, `core/beeld.js` of `core/gedeeld/makers.js`.

```sh
node tools/rooktest/makers.mjs http://localhost:5173/                 # ongeveer 20 seconden; --deel=1/2 en --deel=2/2 naast elkaar kan ook
node tools/rooktest/makers.mjs http://localhost:5173/ --foto=<map>    # zet elk scherm op de foto
```

### Je foto, je naam en je zin op Profiel

`mij.mjs` kiest een echt fotobestand (ook een die gedraaid is opgeslagen, zoals een iPhone dat doet), knijpt en schuift met twee vingers, bewaart, en kijkt of het gezicht in het midden van het rondje staat. Ook: je naam en zin typen, je foto weghalen, een bestand dat geen foto is, de waarschuwing bij uitloggen, en het toetsenbord van een iPhone (nagebootst): het vak waarin je typt moet erboven staan. Doe dit na een wijziging in `features/profiel`, `core/beeld.js`, `core/viewport.js` of `core/store/servervorm.js`.

```sh
node tools/rooktest/mij.mjs http://localhost:5173/                    # ongeveer 30 seconden
node tools/rooktest/mij.mjs http://localhost:5173/ --foto=<map>       # zet elk scherm op de foto
```

### Instellingen, en een nieuw account met je filmpas

`instellingen.mjs` opent elke regel van Instellingen: klopt wat er rechts staat, komt je keuze op de server aan, en wat zegt de app als dat mislukt? Ook 'Opnieuw beginnen', 'Account verwijderen', en je wachtwoord en e-mailadres veranderen. `filmpas.mjs` maakt een account, van de eerste letter tot de pas die openklapt, met alles wat onderweg mis kan gaan: een bezette naam, te jong, een snelle dubbeltik, de app die sluit terwijl je in je mail kijkt, en een server die niet meewerkt. En een account van vóór de filmpas: daar mag niets aan veranderen. Doe ze na een wijziging in `features/instellingen`, `features/account`, `features/filmpas`, `features/mijnprofiel`, `core/auth` of `core/sessie.js`.

```sh
node tools/rooktest/instellingen.mjs http://localhost:5173/               # ongeveer een minuut
node tools/rooktest/filmpas.mjs http://localhost:5173/                    # drie kwart minuut
node tools/rooktest/filmpas.mjs http://localhost:5173/ --foto=<map>       # zet elke stap op de foto; kan bij allebei
```

- De server is nagebootst (`nepleden.mjs`), met dezelfde regels als de echte: er gaat geen mail uit, en er komt geen account bij. De code uit de mail is altijd dezelfde (`CODE`).
- Moet een andere proef eerst een account maken, gebruik dan `naarStap` uit `pasmaken.mjs`: die tikt de stappen in zoals iemand dat doet.
- Foto's van Instellingen en de pas op andere maten: `breed.mjs … --naam="Noor Visser" --alleen=instellingen,instel-account,filmpas`. Met `--naam=` heeft het verzonnen account een pas; zonder zie je `filmpas-maken`, het formulier voor wie er nog geen heeft.
- Of alles past op een kleine telefoon, ook met grote letters, in het Engels en met lange namen: dat doet `smal.mjs` hieronder.
- De bewegingen zelf (klapt de pas zichtbaar open?) zie je alleen in de iOS-simulator, zoals bij het toetsenbord onderaan.

### Het titelbeeld van Ontdek

Op een groot scherm staat de naam van de maker over een foto heen. `titelbeeld.mjs` meet op tien maten of de letters genoeg afsteken en of alles past: met het voorbeeld, en met het moeilijkste geval, een spierwitte foto met korte, lange en staartige namen en een te lang citaat. `toegankelijk.mjs` slaat zulke tekst over, want er ligt een plaatje onder. (Voor de knoppen in de foto bovenaan Profiel meet `breed-proef.mjs` het: `--alleen=profiel:`.) Doe dit na een wijziging in `foto.js` of `groot.css` van Ontdek, of in de kleuren van de foto (`--avond-…` en `--foto-…` in `tokens.css`).

```sh
node tools/rooktest/titelbeeld.mjs http://localhost:5173/          # ongeveer 40 seconden
node tools/rooktest/titelbeeld.mjs http://localhost:5173/ --alles  # met alle getallen
```

## Een kleine telefoon, lange woorden en een echte vinger

`smal.mjs` kijkt op drie telefoons (390, 375 en 320 breed) naar wat je op een gewone foto niet ziet. Breekt een lang woord of een lang e-mailadres af? Past alles met grote letters? Is elke knop hoog genoeg, en opent hij wat je aanraakt? Zakt het toetsenbord als je door de resultaten rolt? En staat er niets achter de uitsparing van een iPhone op zijn kant? Doe dit na een wijziging in `oud.css`, `groot.css`, of aan een knop of een veld.

```sh
node tools/rooktest/smal.mjs http://localhost:5173/
```

- Er is geen backup of account nodig, en er gaat niets naar buiten. Het duurt ongeveer een halve minuut. `--alleen=` en `--samen=` werken hetzelfde.
- Een nieuwe kleine knop? Zet hem erbij met `goedTeRaken(A, 'wat het is', 'de selector')`.

## Kun je erbij zonder muis en zonder te kijken?

`toegankelijk.mjs` loopt alle schermen na op een laptop en een telefoon (met `--maat=tablet` op een tablet), ook de welkomstpagina, het inlogscherm en wat je ziet als je rondkijkt zonder account (`bezoek-…`). Heeft elke knop, elk veld en elk plaatje een naam? Heeft het scherm een kop, en een open venster een naam? Kom je met Tab overal, en zie je waar je bent? Steekt de tekst genoeg af? Doe dit na een nieuw scherm of een andere kleur.

```sh
node tools/rooktest/toegankelijk.mjs http://localhost:5173/                              # ongeveer 8 minuten, voor alle schermen
node tools/rooktest/toegankelijk.mjs http://localhost:5173/ --maat=laptop --alleen=film  # één scherm
```

Dit vervangt niet zelf luisteren met VoiceOver: de proef weet of er een naam is, niet of die naam duidelijk is.

## Hoe ziet het eruit in Safari?

`webkit/foto.mjs` maakt foto's van alle schermen in de motor van Safari, met dezelfde verzonnen films als `breed.mjs`. Chrome en Safari tekenen niet alles gelijk.

```sh
node tools/rooktest/webkit/foto.mjs http://localhost:5173/ --uit=<map> --maat=laptop,tablet
node tools/rooktest/webkit/foto.mjs http://localhost:5173/ --uit=<map> --uitgelogd   # de welkomstpagina
```

## De gebouwde website

`website.mjs` opent de gebouwde website zoals hij straks online staat, op een nagebootste laptop en Android-telefoon: hoe snel hij opent, of de tabbalk in beeld staat, of je kunt inzoomen, en wat er gebeurt zonder internet. Doe dit na een wijziging in `core/opening.js`, `core/viewport.js`, `core/pwa.js`, `src/pwa/` of `tools/pwa-plugin.js`.

```sh
npm run build && node tools/rooktest/website.mjs && node tools/rooktest/webkit/app.mjs
node tools/rooktest/telefoon.mjs
```

- Bouw je met `node tools/website.mjs` in plaats van `npm run build`, dan zit Fillem's Cinema erbij en kijkt `website.mjs` ook of de knop hem opent.
- `website.mjs` serveert `dist/` zelf (`host.mjs`), zoals Cloudflare dat doet: met de regels uit `_headers`, en `/privacy.html` stuurt door naar `/privacy`. Ook het slot van de testversie wordt nagebootst. Het duurt ongeveer 20 seconden. Er gaat niets naar buiten. Ook de noodknop wordt geprobeerd: aan terwijl de app open is, aan bij het openen, en weer uit.
- `telefoon.mjs` kijkt of je op een telefoon alleen de knop naar de App Store ziet, en op een tablet en laptop gewoon de website. Hij bouwt de website zelf, met een verzonnen link, dus `npm run build` is niet nodig. Het duurt ongeveer 20 seconden. Met `--foto=<map>` maakt hij foto's. Doe dit na een wijziging in `core/telefoon.js`, `features/welkom` of het begin van `main.js`.
- `webkit/app.mjs` opent dezelfde bouw zoals de iOS-app dat doet, en bewaakt dat daar niets verandert. Het duurt ongeveer 10 seconden en heeft Xcode nodig.

## Losse stappen proberen

`probeer.mjs` doet hetzelfde als `rook.mjs` (verse Chrome, backup importeren), maar draait alleen jouw eigen stappen uit een bestand. Handig om één functie te testen (bijv. de deelkaart of de reviews-sheet). Uitleg staat bovenin het script; zet stappen en uitvoer in `Claude outputs/` of `backups/` (niet in git).

Met `--foto=<map>` maakt hij na elke stap een foto van het hele scherm. `schermen.mjs` is een klaar stappenbestand met alle schermen, onder dezelfde namen als de ontwerpfoto's in `docs/ontwerp/fotos/`. Schermen zonder ontwerpfoto (filters, reviews, persoon, lijst, jaaroverzicht, diensten…) draaien alleen mee als je erom vraagt: `ALLEEN=reviews,persoon` (de namen staan in `REST` onderin het bestand). Zo leg je app en ontwerp naast elkaar; de opties voor breedte, lettergrootte, taal en het inlogscherm staan in [docs/ontwerp/README.md](../../docs/ontwerp/README.md).

### De echte versie van Vrienden bekijken

De vlaggen voor vrienden, chat, groepen en reviews staan uit. Met `--echt` zet `probeer.mjs` ze aan, alleen in die ene test-Chrome, en antwoordt een nepserver (`webkit/nepserver.js` met `webkit/nepvrienden.js`, mensen en berichten uit `docs/ontwerp/demo.json`). Verzoeken naar Supabase worden geblokkeerd; filmgegevens komen gewoon van TMDB. `zoeken.mjs` en `lijsten.mjs` gebruiken dezelfde nepserver (`echt.mjs`), met verzonnen films.

```sh
node tools/rooktest/probeer.mjs http://localhost:5173/ <backup> <stappen.mjs> --echt --foto=<map>
```

Andere standen: `--echt=geen-profiel`, `--echt=geen-vrienden`, `--echt=geschorst`, `--echt=beheerder` (met meldingen om af te handelen), `--echt=zonder-chat`, `--echt=zonder-groepen` en `--echt=ontdek` (Ontdek met nagebootste inhoud van de server, uit `webkit/nepontdek.mjs`; de plaatjes komen van de schijf). In een stap kun je `__nep.bericht('milan_kijkt', 'Hoi')` gebruiken om iets binnen te laten komen, of `__nep.groepBericht('Zondagfilm', 'sara_kijkt', 'Hoi')` in een groep.

## Opstart meten

`meet.mjs` meet een koude start (nieuw profiel) en een paar warme starts (na import van de backup, met service worker): tijd tot het eerste scherm, JavaScript- en taaktijd, lange taken (> 50 ms) en wat er geladen wordt. Meet op de gebouwde app, want de dev-server laadt honderden losse bestanden:

```sh
npm run build && npm run preview -- --port 4173 --strictPort    # in een apart venster
node tools/rooktest/meet.mjs http://localhost:4173/ backups/kijkboek-backup-2026-12-09.json --keer=3   # --cpu=1 voor volle snelheid
```

Standaard draait de CPU 4× trager (dichter bij een iPhone). De getallen schommelen per run met zo'n 20–40 ms: kijk naar de lijn, niet naar één run.

## Verschillen beoordelen

- Lijsten met films van TMDB (Voor jou, Ontdek, zoekresultaten) veranderen soms vanzelf, omdat TMDB-gegevens wijzigen. Bij twijfel kun je A/B-testen:
  1. `git stash -u`
  2. test draaien op de vorige versie
  3. `git stash pop`

  Geeft de vorige versie hetzelfde verschil, dan komt het niet door jouw wijziging.
- Twijfel je of een verschil door timing komt (gegevens nog niet binnen), geef dan meer wachttijd na het herladen: `WACHT=25000 node tools/rooktest/rook.mjs …` (standaard 9000 ms).
- 'Voor jou vandaag' (stap `tab-zoek`) en de stappen `persoon` en `zoeken` hangen af van hoeveel TMDB-gegevens al binnen zijn. Daarom wacht de test na het herladen en in die stappen tot de TMDB-wachtrij leeg is (`__kb.tmdbRustig()`, hulpje `rustig()` in de pagina; `tmdbKlaarNa` in de uitvoer zegt of dat binnen 25 s lukte). Twee runs na elkaar geven zo 0 verschillen. Blijft er toch iets wisselen, draai dan twee keer.
- TMDB bewaart antwoorden per exacte URL. Verander je de parameters van een aanroep (bijv. `append_to_response`), dan kan TMDB een versere versie geven (bijv. andere aanbevelingen). Dat is geen fout.
- Is een verschil verklaard of bewust, maak dan de nieuwe uitvoer de referentie: kopieer `rooktest-uit.json` naar `rooktest-ref.json`.
- De stappen gebruiken `__kb.store.films.get` en `__kb.store.exportAll()`. Verandert die vorm, pas dan `lijst-maken`, `beoordelen`, `kijklijst-aan`, `eind` en `wissen` in `rook.mjs` aan, en maak een nieuwe referentie.

## Oude opslag omzetten (v2-modus)

Met `--v2` importeert de test de backup niet, maar zet hij hem klaar zoals de oude app hem bewaarde (IndexedDB versie 2 + `kb-*`-sleutels, met de `kb-fix`-vlaggen zoals op je toestel). De app zet hem bij het openen zelf om naar versie 3. Zo test je de opslagmigratie met je echte gegevens.

```sh
node tools/rooktest/rook.mjs http://localhost:5173/ backups/kijkboek-backup-2026-12-09.json backups/rooktest-uit.json --v2
python3 tools/rooktest/vergelijk.py backups/rooktest-ref-v2.json backups/rooktest-uit.json
```

- De stap `migratie` laat zien wat er na het omzetten staat: versie 3, het archief (oude store), de aantallen records en of de snapshot `kb-voor-v3` er is.
- Tegenover de gewone run horen alleen deze verschillen: geen `importToast`, de extra stappen `v2klaar` en `migratie`, en in `wissen-opslag` is het archief `0` (leeggemaakt) in plaats van `-` (bestond niet).

## Wat de rooktest niet ziet: het toetsenbord

Een browser zonder venster heeft geen schermtoetsenbord. `webkit/app.mjs`, `test/toetsenbord.test.js` en `test/toetsenbord-website.test.js` bootsen het na: staat je veld
erboven, blijft de rest staan, en zakt alles daarna terug? Of het echt gelijk met het toetsenbord beweegt, zie je alleen in de iOS-simulator of op je iPhone. Heb je iets
veranderd aan `core/toetsenbord.js`, aan `CapacitorView.swift`, of aan de opmaak van een venster met een tekstveld:

1. `npm run ios:sim`, en zet het schermtoetsenbord aan met Cmd+K.
2. Tik echt op een veld. Geef je het de focus met code, dan slaat iOS zijn eigen geschuif over, en zie je de fout niet.
3. Neem het op en kijk beeldje voor beeldje: `xcrun simctl io booted recordVideo proef.mp4`, stoppen met Ctrl+C. Kijk naar een gesprek (het vak onderin), een review (een veld
   halverwege), een lijst (het vak boven de tabbalk) en een inlogscherm (daar hoeft niets te bewegen).

De simulator zelf reageert bij het sluiten zo'n 45 milliseconden te laat (de app staat daar dan even stil), en veel later als de computer het druk heeft. Op de iPhone van
Laurens was dat hooguit één beeldje (filmpje van 31 december 2026). Meet dus als er verder niets draait.
