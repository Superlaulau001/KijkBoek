# Lijsten: ontwerp en keuzes

> **Laurens koos op 28 december 2026 alsnog ontwerp C, 'Het programma', voor de eigen lijsten.** Dat is nog niet gebouwd: zie [programma/README.md](programma/README.md). Hieronder staat hoe het nu in de app zit. De lijsten van vrienden blijven affiches.

Gekozen door Laurens op 28 december 2026, uit [drie ontwerpen](https://claude.ai/artifact/MvgPj18JNx2qn2iAaEAp1W): B, 'Het affiche', met het slepen uit C. In de app sinds 13.52; de lijsten van je vrienden sinds 13.54.

## Wat Laurens wil

- Alles rond lijsten opnieuw: hoe ze eruitzien, hoe je er een maakt en hoe je er films in zet.
- Elke lijst is een affiche: een beeld uit een van je films, een kleur, en de naam in grote letters.
- Je kunt de films zelf op volgorde slepen.
- Ook de lijsten van je vrienden zijn affiches, overal waar je ze ziet. De app kiest de kleur, en de server blijft zoals hij is.

## Foto's uit de app, met verzonnen films

| Je lijsten | Een lijst | Het menu |
| --- | --- | --- |
| ![Je lijsten op Profiel](foto/1-overzicht.webp) | ![Een geopende lijst](foto/2-lijst.webp) | ![Het menu van een lijst](foto/3-menu.webp) |

| Een nieuwe lijst | Een film in een lijst zetten | Zelf op volgorde slepen |
| --- | --- | --- |
| ![Een nieuwe lijst maken](foto/4-nieuw.webp) | ![In welke lijst?](foto/5-erin.webp) | ![Een film verslepen](foto/6-slepen.webp) |

| Je affiche delen | Een lijst op een laptop | Een nieuwe lijst op een laptop |
| --- | --- | --- |
| ![Het plaatje dat je deelt](foto/7-delen.webp) | ![Een lijst op een laptop](foto/8-laptop.webp) | ![Een nieuwe lijst op een laptop](foto/9-laptop-nieuw.webp) |

| Een nieuwe lijst van een vriend | Alle lijsten van een vriend | Een lijst van een vriend |
| --- | --- | --- |
| ![Een nieuwe lijst in Activiteiten](foto/10-vrienden-activiteiten.webp) | ![De lijsten van een vriend](foto/11-vrienden-lijsten.webp) | ![De geopende lijst van een vriend](foto/12-vrienden-lijst.webp) |

## Hoe het werkt

**Je lijsten** staan op Profiel, bij Lijsten, als affiches in twee kolommen (meer op een groot scherm). De kijklijst is altijd de eerste. De foto die op de rest van Profiel bovenaan staat, is hier weg: zo beginnen je lijsten meteen bovenaan.

**Het affiche** maakt de app zelf:

- Het beeld komt van de film die er het langst op staat. Zo houdt een lijst zijn beeld als er films bij komen. Staat dat beeld al op een andere lijst, dan neemt hij het volgende.
- Heeft geen van de films een breed beeld, dan staan er drie posters als een waaier.
- De naam is altijd zo groot als past. Past een woord zelfs in de kleinste letter niet, dan wordt het afgebroken met een streepje.
- Staan je letters heel groot, dan wordt het affiche hoger. Zo valt een lange naam er nooit af.
- Er zijn acht kleuren. Een nieuwe lijst krijgt een andere kleur dan de lijsten waar hij naast komt te staan.

**Een lijst** begint met zijn affiche over de hele breedte, met in het midden dezelfde ronde knop als op een filmpagina. Daaronder staan de films, met jouw cijfer erop. Je ziet meteen hoeveel je er al zag: '9 films, jij zag er 6'.

**Het menu** heeft bovenaan drie vakken in een filmstrook, net als dat van een film:

| Knop | Wat er gebeurt |
| --- | --- |
| Films erbij | Je kiest uit films die je laatst zag, je kijklijst en je hoogste cijfers, of je zoekt er een |
| Kies er een | De app kiest een film uit de lijst, het liefst een die je nog niet zag. De rest wordt vaag |
| Affiche | Je kiest een ander beeld of een andere kleur |
| Volgorde | Laatst toegevoegd, jouw cijfer, jaar, titel, of 'Zelf op volgorde slepen' |
| Naam wijzigen | Je typt op het affiche zelf |
| Films weghalen | Dezelfde pagina als bij het slepen, met een kruisje per film |
| Affiche delen | Een plaatje van 1080 bij 1920 met je affiche en je eerste vijf films |
| Lijst verwijderen | Pas na een tweede tik |

De kijklijst heeft hetzelfde menu, zonder wat daar niet kan. Op de plek van 'Affiche' staat daar 'Mijn diensten'.

**Een nieuwe lijst** maak je op het affiche: je typt de naam erop, tikt films aan en kiest een kleur, en ziet meteen hoe het wordt. Ga je weg voor hij af is, dan staat hij er nog als je terugkomt (zolang de app open is). Zonder naam heet hij naar de dag: 'Lijst van 28 december'.

**Een film in een lijst zetten** gaat vanaf de filmpagina: je lijsten staan daar als affiches naast elkaar. Een tik plakt de poster op het affiche, nog een tik haalt hem eraf.

**De lijsten van je vrienden** zijn dezelfde affiches:

| Waar | Wat je ziet |
| --- | --- |
| Activiteiten | Een nieuwe lijst staat er over de hele breedte, zoals bovenaan een geopende lijst. Rechtsonder zit de knop voor een bericht |
| In een groep | Een heel klein affiche, alleen beeld en kleur, zo groot als de posters ernaast |
| Bij een vriend, 'Lijsten' | Alle lijsten van die vriend naast elkaar, de nieuwste eerst |
| Geopend | Dezelfde pagina als die van jouw lijst, maar zonder de ronde knop. Onder de naam staat van wie de lijst is ('Fenna, 4 films'), en op de posters staan de cijfers van je vriend |

De app kiest hun kleur en beeld zelf, want de server stuurt niet mee wat je vriend koos. De kleur volgt uit het nummer van de lijst en het beeld komt uit de eerste vier films. Daardoor ziet een lijst er op elk scherm hetzelfde uit. Twee lijsten naast elkaar kunnen wel dezelfde kleur hebben. Tik je op een affiche, dan staat het er meteen; de rest van de films en de cijfers komen er even later bij, zonder dat er iets verspringt.

**Slepen.** Aan de streepjes rechts pak je een film meteen op. Op de titel houd je hem even vast (een kwart seconde), want anders rolt de pagina. De nummers blijven staan en de films schuiven opzij. Houd je hem tegen de rand, dan rolt de pagina mee. Met een muis pak je hem overal, en met een toetsenbord verschuif je hem met de pijltjes.

**Weghalen** wordt meteen bewaard. De film blijft vaag op zijn plek staan met 'Zet terug', tot je de pagina verlaat.

**Op een groot scherm** staan er meer affiches naast elkaar, en bij een nieuwe lijst staat het affiche links en de films rechts. Het menu is daar een klein venster.

## Gekozen tijdens het bouwen (door Claude, Laurens mag ze omdraaien)

- **Een nieuwe film komt vooraan**, ook in een lijst die je zelf op volgorde zette.
- **Je eigen volgorde blijft bewaard.** Sorteer je even op jaar en kies je daarna weer 'Zelf op volgorde slepen', dan staan de films zoals jij ze had.
- **'Films weghalen' is erbij gekomen.** In het ontwerp kon je een film alleen verslepen.
- **De kijklijst heeft een vaste kleur** en het beeld van de film die er het langst op staat. Je kunt hem niet hernoemen of verwijderen.
- **Het affiche dat je deelt** is een plaatje. De lijst zelf openen op een andere telefoon kan nog niet.

## Wat er bewaard wordt

Bij de lijst zelf kunnen drie dingen staan: `beeld` (het nummer van de film, nooit een adres van TMDB), `kleur` (1 tot en met 8) en `volg` (de volgorde). Een nieuwe lijst krijgt zijn beeld en kleur meteen mee. Bij een lijst van vroeger staan ze er pas als je zelf iets kiest; tot die tijd rekent de app ze uit. Ze gaan mee in `extra`, dus op de server hoefde er niets te veranderen. Verander je op twee toestellen iets, dan blijft allebei bewaard (`core/store/drieweg.js`).

## Nog proberen

- **Met VoiceOver op een echte iPhone.** In de simulator staat alles goed klaar: bij de streepjes hoor je 'Verplaats Maanpost, plek 4 van 9', en je hoort de film te kunnen verschuiven door omhoog of omlaag te vegen. Of dat echt zo werkt, kan een simulator niet laten zien.
- **Het tikje dat je voelt** als je een film oppakt en als hij een plek opschuift.

## Nog niet

- **De kleur en het beeld die een vriend zelf koos.** Nu kun jij een andere kleur zien dan je vriend. Daarvoor moet de server ze meesturen.
- **Een eigen beeld of kleur voor de kijklijst** en **films weghalen uit de kijklijst op één pagina**. Zie [later.md](../../later.md).

## Waar het in de code zit

In `src/features/lijsten/`:

| Bestand | Wat |
| --- | --- |
| `affiche.js`, `affiche-logic.js` | Het affiche tekenen, en uitrekenen welke kleur, welk beeld en hoe groot de naam past. Getest in `test/lijsten-affiche.test.js` |
| `screen.js` | De pagina van een lijst. De kijklijst gebruikt dezelfde (`lijstPagina`) |
| `menu.js`, `menu-actions.js` | Het menu, en wat een tik doet |
| `maak-screen.js`, `maak-logic.js`, `maak-actions.js` | Een lijst maken, en films, beeld, kleur en naam aanpassen |
| `kies-screen.js` | 'In welke lijst?', vanaf een film |
| `volgorde.js` | De volgorde uitrekenen. Getest in `test/lijsten-volgorde.test.js` |
| `rijen-screen.js`, `rijen-sleep.js`, `rijen-logic.js`, `rijen-actions.js` | De films onder elkaar, het slepen en het weghalen. Getest in `test/lijsten-rijen.test.js` |
| `share.js` | Het plaatje dat je deelt, met `ui/deelkaart.js` |

De lijsten van vrienden gebruiken hetzelfde affiche en dezelfde pagina. Welke films erop staan zoekt `features/vrienden/lijst-logic.js` uit, en ze worden getekend in `alles-screen.js` en `activiteiten-screen.js` (vrienden) en in `features/groepen/screen.js`. Getest in `test/vriend-lijst.test.js`.

Werkt het slepen ergens niet goed, dan zet de vlag `lijstSlepen` het uit, ook op afstand. De rest blijft dan werken.

Met echte tikken, muis en toetsenbord: `node tools/rooktest/lijsten.mjs` (zie de [README van de rooktest](../../../tools/rooktest/README.md)).
