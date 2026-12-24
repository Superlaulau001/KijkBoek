# De filmpagina: ontwerp en keuzes

Gekozen door Laurens op 24 december 2026, uit [vijf ontwerpen](https://claude.ai/artifact/TjJF9sCqy3hD2zdqQ5uvKt#page-film2) (tab Filmpagina): nummer 1, maar zonder de filmspoel. In de app sinds 13.31, in plaats van de pagina uit [stap 4](../stappen/04-film.md).

## Wat Laurens wil

- Bovenaan, op ongeveer 30% van het scherm, een foto uit de film. Net als op Profiel.
- Eén knop in het midden. Een tik schuift een menu van onder in beeld.
- De filmspoel uit de tekening is nergens te zien. Verder is de pagina zoals getekend.
- Tik je in het menu op 'Gezien', dan komen de sterren in beeld om de film te beoordelen.

## Foto's uit de app, met verzonnen films

| De pagina | Het menu | Na een tik op 'Gezien' |
| --- | --- | --- |
| ![De filmpagina](foto/1-film.webp) | ![Het menu](foto/2-menu.webp) | ![De sterren in het menu](foto/3-gezien.webp) |

| Met een cijfer | Naar beneden gerold | Op een laptop |
| --- | --- | --- |
| ![Het menu met een cijfer](foto/4-cijfer.webp) | ![Verder op de pagina](foto/5-gerold.webp) | ![De filmpagina op een laptop](foto/6-laptop.webp) |

## Hoe het werkt

**De ronde knop** laat zien hoe het staat tussen jou en de film. Rol je verder, dan blijft hij klein onderin staan.

| Stand | Op de knop | Kleur |
| --- | --- | --- |
| Nog niets | een plus | `accent` |
| Op je kijklijst | een boekenlegger | `accent` |
| Gezien, zonder cijfer | een vinkje | `accent` |
| Gezien, met een cijfer | een ster en je cijfer | `jij` (geel) |

**Het menu** heeft bovenaan drie vakken in een filmstrook: Gezien, Favoriet en Kijklijst. Daaronder: review of datum, in een lijst zetten, naar een vriend, Instagram-verhaal en delen. Het blijft open tot je op Klaar tikt, ernaast tikt of het omlaag veegt. De pagina eronder blijft staan waar je was.

**Gezien.** Eén tik zet de film vandaag in je dagboek, haalt hem van je kijklijst en laat de sterren zien. Het venster groeit omhoog, dus de knoppen blijven onder je vinger staan. Je cijfer bewaart zichzelf.

- Nog een tik haalt de kijkbeurt van net weer weg, en de film staat weer op je kijklijst als hij daar stond.
- Stond de film al langer in je dagboek, dan vraagt de app het eerst. Zag je hem vaker, dan kies je op de pagina zelf welke kijkbeurt weg mag.
- Zag je hem al eens, maar vandaag niet, dan staat er 'Vandaag weer gezien'. De nieuwe kijkbeurt begint met je vorige cijfer.

**Op de pagina** staat onder de titel waar de film over gaat, en dan een filmstrook met het affiche en de trailer (die opent buiten de app). Daarna jouw kijkbeurten, wat je vrienden schreven, waar je hem kunt kijken, alle makers en acteurs, alle reviews, en 'Lijkt hierop'.

**Op een groot scherm** staan jouw kijkbeurten en je vrienden rechts naast de film (vanaf 1100 breed). Het menu is daar een klein venster.

## Gekozen tijdens het bouwen (door Claude, Laurens mag ze omdraaien)

- **De filmstrook is gebleven.** Alleen de spoel moest weg.
- **Geen foto uit de film:** dan staat het affiche bovenaan. Op een groot scherm is het affiche daar te grof voor en blijven alleen de kleuren over. Een film die je zelf toevoegde, heeft een lage kop zonder foto.
- **De pagina achter het menu doet meteen mee**: de plus op de ronde knop wordt een vinkje en daarna je cijfer, en bij 'Jouw kijkbeurten' staat wat je net deed. Was je daar iets aan het invullen, dan blijft dat staan.
- **Zonder account** (website) mag je het menu openen. Er staat bij dat je voor je cijfers en je kijklijst een account nodig hebt.
- **Het Instagram-verhaal** is een plaatje dat je via het deelvenster van je telefoon naar Instagram stuurt.

## Nog niet

- **'Ander affiche of beeld kiezen'** staat wel in de tekening, maar niet in het menu. De server geeft per film één affiche en één beeld door. Daarvoor moet de functie `tmdb` ook `images` doorgeven, op het testproject en op het echte project (vraag Laurens eerst). De keuze zelf past bij de film in `extra`, net als `kop`: daar is geen migratie voor nodig.
- **Instagram rechtstreeks openen** kan alleen met een extra pakket in de iOS-app.

## Waar het in de code zit

In `src/features/film/`:

| Bestand | Wat |
| --- | --- |
| `screen.js`, `details.js` | De pagina, in delen die apart gevuld worden: verandert je cijfer, dan blijft de foto staan |
| `knop.js` | De ronde knop, en de kleine onderin |
| `menu.js`, `menu-actions.js` | Het menu tekenen, en wat een tik doet |
| `gezien.js` | Wat 'Gezien' precies doet. Getest in `test/film-menu.test.js` |
| `delen.js` | Naar een vriend, verhaal en delen |
| `style.css`, `menu.css`, `groot.css` | De opmaak van de pagina, het menu en het grote scherm |

Met echte tikken, muis en toetsenbord: `node tools/rooktest/film.mjs` (zie de [README van de rooktest](../../../tools/rooktest/README.md)).
