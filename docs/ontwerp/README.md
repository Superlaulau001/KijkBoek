# Ontwerpbestanden

Het gekozen uiterlijk van de app, als bestanden om na te bouwen. Het plan staat in [plan-nieuw-ontwerp.md](../plan-nieuw-ontwerp.md); hier staat hoe je de bestanden leest en wat voor elk scherm geldt.

| Map | Wat |
| --- | --- |
| `schermen/` | Elk scherm als kale HTML zonder scripts, 390 breed. Dit is de bron voor maten, kleuren, teksten en volgorde. |
| `schermen/stijl.css` | De kleuren en letters als variabelen, met dezelfde namen als `src/styles/tokens.css`, en de zaal. |
| `fotos/` | Dezelfde schermen als foto (dubbele scherpte). Lange schermen zijn in stukken geknipt: `-1`, `-2`, `-3`. |
| `beeld/` | Getekende plaatjes van verzonnen films, voor deze schetsen. In de app zelf staan echte posters. Eén uitzondering: negen ervan staan op de welkomstpagina van de website (`src/features/welkom/beeld/`). |
| `demo.json` | Voorbeeldinhoud voor Vrienden: verzonnen mensen, echte film-id's. Voor stap 7 tot en met 9. |
| `ontdek/` | De gekozen Ontdek-pagina (A en B samen): eigen [README](ontdek/README.md), bronnen en bouwscripts. In de app sinds 13.0, met verzonnen makers. Sinds 13.22 zonder filmhuizen, en sinds 13.23 met de gekozen Kleurbanen onder de maker van de week. |
| `start/` | De Start met postzegels (gekozen op 22 december 2026, in de app sinds 13.6): eigen [README](start/README.md) met bouwplan, HTML en foto's. Alles onder de Top 10 komt hieruit; van `schermen/start.html` en `fotos/start-…` gelden alleen de balk en de Top 10 nog. |
| `film/` | De filmpagina met de ronde knop en het menu (gekozen op 24 december 2026, in de app sinds 13.31): eigen [README](film/README.md) met foto's uit de app. `schermen/film.html` en `fotos/film-…` zijn van de pagina daarvoor. |
| `website/` | De app op een tablet en een laptop (in de app sinds 13.16, met Ontdek in een eigen ontwerp sinds 13.20): eigen [README](website/README.md) met foto's uit de app. |
| `quiz/` | De filmquiz van de week (in de app sinds 13.35): eigen [README](quiz/README.md) met foto's uit de app. De drie ontwerpen die het niet werden, staan er ook in. |
| `groep-beheren/` | De leden van een groep: iemand eruit halen en een ander ook beheerder maken (gekozen op 26 december 2026, in de app sinds 13.36): eigen [README](groep-beheren/README.md) met foto's uit de app. |
| `zoeken/` | Foto's uit de app van de kop van Zoeken sinds 13.50: de titel, het veld dat omhoog schuift met de knoppen eronder, en zoeken naar makers en studio's. De regels staan in [stijl.md](../stijl.md) en [stappen/06-zoeken.md](stappen/06-zoeken.md). |
| `lijsten/` | Je lijsten als programma, met het menu, slepen en delen (gekozen op 28 december 2026, in de app sinds 13.55), en de lijsten van vrienden als affiches: eigen [README](lijsten/README.md) met foto's uit de app. |
| `account-en-instellingen/` | Een nieuw account als filmpas (ontwerp C) en Instellingen als één rustige lijst (ontwerp 1). Gekozen op 31 december 2026, nog niet gebouwd: eigen [README](account-en-instellingen/README.md) met foto's, schetsen en bouwplan. |
| `icoon/` | Het app-icoon: dertig opties en de keuze, nummer 16 (in de app sinds 13.10): eigen [README](icoon/README.md). |
| `stappen/` | Eén bestand per bouwstap, en `vrienden-vormen.md`: de gegevens die stap 7 tot en met 11 delen. |

## Een nieuw ontwerp maken

Een schets staat stil, maar de app beweegt. Zet daarom in de README van elk nieuw ontwerp per scherm welke bewegingen erbij horen, en waar bewust niets beweegt. Kies uit de tabel in [stijl.md](../stijl.md#bewegingen); hoe je kiest staat daar onder 'Bij iets nieuws'.

## Zo lees je een scherm

1. Bekijk eerst de foto. Lees daarna de HTML; een scherm is 3 tot 44 KB. Is het bestand lang en herhaalt het zich (rijen, stoelen), lees dan het eerste deel en zoek de rest met `grep`.
2. Maten staan als inline stijl. Neem ze over in CSS-klassen, met variabelen uit `tokens.css`. Schrijf in de app geen inline stijlen en geen losse kleuren.
3. Alles rekent met `box-sizing: border-box`, net als de app.
4. Iconen zijn `<use href="#naam">`; de tekeningen staan onderaan elk bestand als `<symbol>`. De meeste namen bestaan al in `src/ui/icon.js`. Nieuw zijn: `punten`, `pen`, `filmplus`, `stuur`, `groepplus`, `ikplus`, `schuiven`.
5. In een browser bekijken: open het bestand gewoon (`open docs/ontwerp/schermen/start.html`). Vóór stap 1 staan er nog andere letters in, omdat Jost en Literata dan nog niet in het project zitten. (Ze staan nu in `letters/`: de app gebruikt ze niet meer.) De foto's hebben de goede letters.

## Welk bestand hoort waarbij

| Scherm in de app | HTML en foto's | Stap |
| --- | --- | --- |
| Start | De Top 10: `start`. Het vel en de losse zegel: `start/` (eigen README) | 3 |
| Film | `film/` (eigen README, foto's uit de app) | 4 was de vorige pagina |
| Profiel | `profiel` | 5 |
| Zoeken | `zoeken`, `zoeken-resultaten` (tijdens typen), `zoeken-niets`; de kop: `zoeken/foto/` | 6 |
| Vrienden, vier knoppen | `vrienden-activiteiten`, `vrienden-chat`, `vrienden-groepen`, `vrienden-ongelezen`, `vrienden-ongelezen-leeg` | 7 |
| Een gesprek | `gesprek`, `gesprek-leeg`, `nieuw-gesprek` | 8 |
| Samen (profiel van een vriend) | `samen` | 8 |
| Een groep | `groep-zaal`, `groep-zaal-klein`; alleen foto's: `groep-zaal-gerold`, `groep-zaal-jij`, `groep-zaal-prive` | 9 |
| Groepschat en nieuwe groep | `groepschat`, `nieuwe-groep`; alleen foto: `nieuwe-groep-vol` | 9 |
| De leden van een groep | `groep-beheren/` (eigen README, foto's uit de app) | na 12 |
| Lijsten, een lijst en de kijklijst | `lijsten/` (eigen README, foto's uit de app). Van `profiel` geldt het deel Lijsten niet meer | na 12 |

Van Ontdek, Instellingen, inloggen en snel raten is geen tekening. Die krijgen in stap 12 dezelfde kleuren, letters en onderdelen, maar houden hun indeling.

## Wat in de app anders is dan in de schets

- **Bovenrand.** De schetsen hebben geen statusbalk. Tel boven elk scherm `var(--veilig-boven)` op bij de ruimte die er al staat.
- **Onderrand.** De tabbalk is al getekend. In de app zorgt `--tabbalk-hoog` voor de ruimte bij de thuisbalk.
- **Breder dan 390.** De schetsen zijn vast 390 breed. In de app rekt alles mee; controleer ook 375 en 430. Vanaf 700 breed (alleen de website) geldt de indeling uit [website/](website/README.md).
- **Grotere letters.** Lettermaten zijn rem. Vakken met tekst krijgen een `min-height`, geen vaste hoogte, zodat grote letters passen.
- **Plaatjes.** Een staand plaatje is de poster (`p`), een liggend plaatje is het brede filmbeeld (`b`). Geen breed beeld? Neem het midden van de poster. Ook dat er niet? De bestaande plaatshouder `phHtml`.
- **Mensen.** Noor Visser is verzonnen. In de app staat daar de gebruiker zelf.

## Kleuren en letters

**Let op:** deze schetsen en foto's hebben nog het donkerblauw van 22 december 2026. De app is sinds 24 december Nachtblauw, en heeft sinds 27 december de letters van de iPhone (SF Pro en New York); de goede kleuren, letters en maten staan in [stijl.md](../stijl.md).

De waarden staan in `schermen/stijl.css`. Zo gebruik je ze:

| Rol | Waarvoor |
| --- | --- |
| `achtergrond` | Het hele scherm, de balken en de tabbalk. |
| `vlak`, `vlak-2`, `helder` | Drie tinten blauw: rustig vlak, dan knoppen en velden, dan je eigen berichten. |
| `accent` | Hoofdknop, links, actieve tab, ster op een poster. |
| `jij` (geel) | Alles van jou: je cijfer, je sterren, je avatar. Nergens anders. |
| `ander` (wit) | Het cijfer van iemand anders. |
| `rang-1` tot `rang-3` | Alleen de grote cijfers van de Top 10. |
| `zaal-…`, `zaaltje-…` | Alleen de zaal van een groep en het kleine zaaltje op een kaart. |

In deze schetsen is **Jost** (400, 500, 600) de letter van de app. **Literata cursief** is er alleen voor wat mensen over een film schrijven: reviews en citaten. Nooit voor knoppen, uitleg of berichten in een gesprek.

## Regels voor uiterlijk en tekst

- Jouw cijfer op een poster staat klein **linksboven**, wit op een doorzichtig vlak, met een ster in accent. Bij het cijfer van een ander is ook de ster wit. Buiten een poster is jouw cijfer geel en dat van een ander wit.
- Nooit een score van TMDB of van onbekenden. Sorteren op die score mag, tonen niet.
- Op Start staan geen titels onder posters. De titel is er wel voor VoiceOver.
- Rijen en de zaal rollen vrij uit: geen `scroll-snap`. Een veeg opent nooit een film.
- Geen tekst in de tabbalk, geen maatje in een balk.
- Geen hoofdletterlabels, geen labeltjes boven koppen, geen rijtjes met middelpunten, geen pijltje in een knoptekst.
- Een vlak heeft een reden. Zet niet elk onderdeel in een eigen kaart met ronde hoeken.
- Teksten zijn kort, gewoon Nederlands en in kleine letters behalve de eerste. Een knop zegt wat er gebeurt ("Vraag Milan mee"). Alles heeft een Engelse versie.
- Elk raakvlak is minstens 44 bij 44, ook als de tekening kleiner is.
- Met 'Verminder beweging' beweegt er niets.

## App en ontwerp naast elkaar

Start de testserver op de achtergrond (`npx vite --port 5173 --strictPort`, of `npm run telefoon` als Laurens wil meekijken). Dit maakt foto's van de app met dezelfde namen en dezelfde maat als `fotos/`:

```bash
node tools/rooktest/probeer.mjs http://localhost:5173/ backups/rooktest-groot-50.json tools/rooktest/schermen.mjs --foto="Claude outputs/foto"
```

Een deel: zet er `ALLEEN=film,profiel` voor. Bekijk daarna `Claude outputs/foto/<naam>` en `fotos/<naam>` na elkaar. Die map gaat nooit in git, dus foto's met echte gegevens blijven op deze Mac.

| Optie | Wat |
| --- | --- |
| `--breed=375` | Een smaller of breder scherm (gewoon 390). |
| `--letters=130` | Grote letters, in procenten. |
| `--taal=en` | De Engelse versie. |
| `--inlogscherm` met `ALLEEN=inloggen` | Het inlogscherm, met accounts aan en zonder films. |

Geef elke variant een eigen map, dan kun je er een paar tegelijk draaien. Nieuwe schermen en standen voeg je toe in `tools/rooktest/schermen.mjs`, met dezelfde naam als de ontwerpfoto.
