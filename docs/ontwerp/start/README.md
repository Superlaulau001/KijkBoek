# Start met postzegels: ontwerp en bouwplan

Gekozen door Laurens op 22 december 2026, uit zes schetsen. De opdracht om te plakken staat in [prompt-start.md](../../prompt-start.md).

## Wat Laurens wil

- De **Top 10** blijft precies zoals hij nu in de app staat.
- Eronder komt één vel postzegels met **Fillem favorites**. Alle andere rijen met films gaan weg, ook "Je maand".
- De zinnen "Je zag er 4 uit deze top 10" (ook "Je zag er nog geen…") en "Je zag er 2 van dit vel" komen er **niet** in.
- De knop "Snel cijfers geven" onder de Top 10 gaat ook weg (dat besloot Laurens bij de opdracht, na de schetsen). Alleen **"Vorige vellen"** blijft rechts staan.
- Verder bouwen zoals getekend.

## Stand

- [x] 0. Ontwerp gekozen en hier neergezet
- [x] 1. Het vel op Start, de oude rijen weg
- [x] 2. De zegel los van het vel: lezen, cijfer geven, kijklijst
- [x] 3. Vorige vellen
- [x] 4. Nalopen, documenten bijwerken, versie ophogen (13.6)
- [x] De balk met de naam erboven (13.9)

## De balk met de naam

Gekozen door Laurens op 22 december 2026, uit [tien voorstellen](https://claude.ai/artifact/XkzNYxAWXe6Ub8u4R4yU3u): nummer 4, "Pauzeteken". De rest van Start blijft precies hetzelfde en begint 36 punten lager.

- 36 hoog, meteen onder de statusbalk, met een dunne lijn eronder. De balk blijft staan als je rolt.
- De naam staat in het midden, in Jost 600 van 26 punten (sinds 13.39: vette SF Pro van 26). De twee l'en zijn een pauzeteken: blokjes van 6 bij 20 in de accentkleur, 4 uit elkaar.
- Een tik op de naam doet niets. Rechts staat sinds 13.40 het tandwiel van Instellingen (voor nu, van Laurens: het stond op Profiel). Verder staat er niets in.
- De naam komt uit `APP_NAME`. Een naam zonder dubbele l staat er als gewone tekst.
- VoiceOver slaat de balk over, want die leest de naam al als kop van de pagina.
- Code: `naamBalk` in `src/ui/balk.js`, `.naambalk` in `src/ui/ui.css`, getest in `test/balk.test.js`.

## Bestanden

| Bestand | Wat |
| --- | --- |
| `foto/0-balk.webp` | De balk met de naam: een foto uit de app, met verzonnen films |
| `foto/1-top10.webp`, `foto/2-vel.webp` | Start bovenaan (nog zonder die balk), en het vel |
| `foto/3-zegel.webp`, `foto/4-zegel-gezien.webp` | Een zegel los van het vel, zonder en met jouw cijfer |
| `vel.html`, `zegel.html`, `zegel-gezien.html` | Dezelfde standen als kale HTML, 390 breed: de bron voor maten, kleuren en teksten. De animaties `pak`, `komop` en `klap` en de tandjes (`.zegel`) staan in het `<style>`-blok bovenaan |

De Top 10 in deze HTML is een kopie van de oude schets. Neem daar niets uit over: de app is de bron. De films zijn verzonnen; in de app staan echte posters. Leesregels voor de schetsen: [README van het ontwerp](../README.md).

## Hoe het werkt

**Het vel.** Negen films, 3 bij 3. Elke week een ander vel, vanaf maandag 00:00 (dat doet `homeFetch('favorites')` al). Het vel staat de hele week vast: een film die je deze week een cijfer geeft, blijft staan. Een zegel heeft drie standen:

| Stand | Wanneer | Beeld |
| --- | --- | --- |
| Heel | gewoon | poster, land en jaar |
| Weg | op je kijklijst en nog niet gezien | donker gat met boekenlegger en titel |
| Gestempeld | gezien | poster op halve sterkte, stempel met jouw cijfer in geel. Gezien zonder cijfer: stempel met een vinkje |

**De zegel los.** Een tik laat de zegel vanaf zijn plek naar voren komen, over een donkere laag. Eronder: titel, eerste zin van de beschrijving, "genre van regisseur, speelduur", sterren en Kijklijst. Terug op het vel (gekozen door Laurens; sinds 13.11 op de hele zegel, daarvoor alleen de bovenste 20%): pak de poster vast waar je wilt en sleep hem omlaag het scherm uit. Ernaast tikken kan ook; een zichtbare knop is er niet meer.

**Vorige vellen.** De knop in de schets deed nog niets en het scherm is niet getekend. Zie stap 3.

## Keuzes die al gemaakt zijn (door Claude, Laurens mag ze omdraaien)

- **Welke films op het vel:** de eerste negen van de pagina van die week die je nog niet gezien had vóór de maandag van dat vel. Vergelijk daarvoor `at` van de kijkbeurten, niet de datum `d` (die kan leeg zijn of in het verleden liggen). Minder dan negen over: volgende pagina erbij. Zo heeft elk toestel hetzelfde vel en hoeft er niets extra's in het account.
- **Naar het filmscherm:** een tik op de losse zegel opent de film. Dat stond niet in de schets, maar anders kom je nergens meer bij streaming, cast en trailers.
- **Sterren:** zoals op het filmscherm: tikken geeft halve sterren, vegen gaat per 0,1. De schets kon alleen hele, maar toont wel 4,3.
- **Bewaren:** een nieuw cijfer wordt een kijkbeurt **zonder datum**, net als bij Snel raten, want je weet niet wanneer iemand de film zag. Zo blijft het jaaroverzicht kloppen. De film gaat dan van de kijklijst. Heeft de film al een cijfer, dan verandert dat van de laatste kijkbeurt; datum en review blijven staan.
- **Vergissing:** tik je hetzelfde cijfer nog eens aan, dan gaat het weg, maar alleen als het de enige kijkbeurt is, zonder datum en zonder review. Stond de film op de kijklijst, dan komt hij daar terug.
- **Land:** korte naam (`Intl.DisplayNames` met `style: 'short'`, dus VS en VK). Geen land bekend: alleen het jaar.
- **Weeknummer:** het gewone kalendernummer (ISO). `weekNr()` in `core/tijd.js` telt vanaf 5 januari 2026 en is dus niet te tonen.

## Gekozen tijdens het bouwen (door Claude, Laurens mag ze omdraaien)

- **Engeland en Schotland** uit de schets worden **VK**: TMDB kent alleen het hele land. Een lang land (Denemarken, Nieuw-Zeeland) krijgt iets kleinere letters, zodat het naast het jaar past.
- **Soort film:** "Misdaadfilm van …" in plaats van het losse woord "Misdaad". Drama en Komedie blijven zo.
- **Sterren:** tijdens het vegen staat het cijfer in geel boven de sterren; loslaten bewaart meteen.
- **Kijklijst aan:** de knop wordt een rand met een vinkje. Nog eens tikken haalt de film er weer af.
- **Nog geen films gezien:** het welkom blijft tussen de Top 10 en het vel staan, tot je eerste film.
- **Maandag zonder internet:** het laatste vel blijft staan, met zijn eigen weeknummer en zonder "Maandag een nieuw vel".
- **Vorige vellen:** elk vel heeft alleen zijn weeknummer als kop. Kunnen er vellen niet laden, dan staat er één zin onderaan en komen ze vanzelf zodra dat kan.
- **De gaatjes** vallen precies op elk kruispunt. In de schets schoven ze daar een beetje over elkaar.

## Waar het in de code zit

- `src/features/start/`: `screen.js` (volgorde op Start), `top10.js`, `logic.js` (de Top 10 ophalen), `vel.js` (een vel en zijn zegels tekenen), `vellen.js` (welke films op welk vel, ophalen en bewaren), `kies.js` (pure keuzes, getest in `test/startfilms.test.js`), `zegel.js` (de losse zegel), `zegel-sterren.js`, `zegel-logic.js` (cijfer en kijklijst bewaren, getest in `test/zegel.test.js`), `vorige.js` (het scherm Vorige vellen), `style.css` (Start en het vel), `zegel.css` (de losse zegel).
- Gaatjes en tandjes zijn één tekening die meerekt. Een herhaald verloop liep op de iPhone uit de pas (in Chrome zie je dat niet).
- **Het land komt van de server.** De functie `tmdb` geeft `origin_country` door (`supabase/functions/tmdb/compact.js`) en de app bewaart het als `land` (`fullOf` in `core/tmdb/map.js`); `test/tmdb-functie.test.js` vergelijkt ze. Die versie staat sinds 22 december 2026 op het testproject en het echte project, met een ja van Laurens. Films die al bewaard waren, hadden nog geen land. De server haalt ze dan één keer opnieuw op (`compleet`), en de app vraagt er hooguit één keer per start om (`wantMetLand`).

**Valkuilen** (opgeschreven vóór het bouwen)

- Zonder land moet een zegel er ook goed uitzien, met alleen het jaar: TMDB weet het niet van elke film.
- `favFilms` in `foryou.js` wordt door Profiel gebruikt: verplaatsen, niet weggooien.
- `film/stars.js` en `#srow` horen bij het open filmscherm (`cur()`). Gebruik voor de zegel een eigen rij met de gedeelde rekenfuncties, zoals Snel raten.
- `S.ver`, `buildTab` en `zetHtml`: Start tekent opnieuw als er gegevens binnenkomen. De losse zegel en zijn animatie mogen dan niet opnieuw beginnen, en het vel mag niet knipperen.
- Donkere tekst op licht papier is nieuw in de app: maak eigen variabelen in `tokens.css` (papier `#EEF2FF`, inkt `#0A1240`, zachte inkt `#4A5796`). `--kleur-papier` bestaat al en is van meldingen.
- `registerReleaseDate(soonDateOf)`: het filmscherm haalde de bioscoopdatum ook uit de rij "Binnenkort". Zonder die rij blijft alleen het filter in Zoeken over als bron. Schrijf dat in `docs/later.md`.

## Stap 1: het vel op Start

- Het vel onder de Top 10, met de drie standen. Tijdens laden plaatshouders in dezelfde maten; geen verbinding en niets bewaard: het oude gedrag (`laatstLijst`). Welkom voor nieuwe gebruikers blijft.
- De twee zinnen weg, en ook de knop "Snel cijfers geven".
- De oude rijen weg, met alles wat alleen daarvoor bestond: ophalen, `meerFilms`, `RIJ`, teksten, CSS en tests. Kijk met grep of iets nog ergens anders gebruikt wordt (`seizoenen.js`, `zetRijen`, `data-wrapped`). Diensten kiezen blijft bereikbaar via Kijklijst en Instellingen. De oude bewaarde lijsten (`kb-t-home-new`, `-cinema`, `-soon`, `-season`) kunnen bij `OUDE_SLEUTELS` in `core/tmdb/bewaar.js`. Raak geen andere opslag aan.

## Stap 2: de zegel los

- Zoals `foto/3` en `foto/4`. Dicht met de knop, een tik ernaast en Escape; daarna staat de focus weer op dezelfde zegel, en het vel toont meteen de nieuwe stand.
- De beschrijving is vaak lang: alleen de eerste zin, hooguit drie regels. Geen beschrijving, regisseur of speelduur: dat deel weglaten.
- Kijklijst en cijfer bewaren meteen, met de bestaande trillingen. Mislukt bewaren: terug naar de oude stand, met de bestaande melding.

## Stap 3: vorige vellen

- De knop opent een scherm met de vorige vellen onder elkaar, nieuwste eerst, hooguit acht, elk met zijn weeknummer. Een zegel daarin werkt hetzelfde als op Start.
- Welke pagina bij een week hoort, volgt uit `beginPagina(weekNr(...))`, dus vorige vellen zijn er meteen en niet pas na een week. Haal een vel pas op als het in beeld komt. Bewaren met een eigen `kb-t-…`-sleutel en `at` per vel (6-maandenregel).

## Stap 4: nalopen

- Foto's van de app naast `foto/`, op 360, 375, 390 en 430 breed, met grote letters (`--letters=130`) en in het Engels. Voeg de losse zegel en de vorige vellen toe aan `tools/rooktest/schermen.mjs`.
- Proberen: cijfer geven, wijzigen en weghalen, kijklijst aan en uit, openen vanaf elke hoek van het vel, zonder internet, met 'Verminder beweging', en een lege bibliotheek.
- Elk raakvlak minstens 44 bij 44. Elke zegel heeft een naam voor VoiceOver met titel, land, jaar en stand.
- Bijwerken: `docs/ARCHITECTURE.md`, `docs/GLOSSARY.md` (Fillem favorites, Plank, en Vel, Zegel en Stempel erbij), `docs/stand-van-de-code.md`, `docs/stijl.md`, `docs/ontwerp/README.md` en de alinea over Start in `CLAUDE.md`. `VERSION` naar het volgende nummer.
