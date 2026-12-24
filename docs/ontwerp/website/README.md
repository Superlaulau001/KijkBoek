# De website op een tablet en een laptop

Stap 5, 6 en 7 van het [plan voor de website](../../plan-website.md). Gebouwd op 23 december 2026 (versie 13.16). **Goedgekeurd door Laurens op 23 december 2026, behalve Ontdek.** Daarvoor koos Laurens daarna een nieuw ontwerp, en dat zit in de app sinds versie 13.20: [Ontdek: A](#ontdek-a). Op verzoek van Laurens is daarna de foto bovenaan [Profiel](#profiel) groter geworden (13.21).

In het plan stonden eerst losse schetsen en daarna pas het bouwen. Dat is anders gelopen: mijn voorstel zit meteen in de app, achter één schakelaar. De foto's hieronder komen dus uit de echte app, met verzonnen films en mensen. Zo kun je er ook zelf doorheen klikken. Wat je anders wilt, passen we aan.

**Op je telefoon en in de iOS-app verandert er niets.** Dat is nagemeten: 38 schermen op drie telefoonmaten, oud naast nieuw.

## Zelf kijken

1. Start de testserver met `npm run dev` en open de link die er staat op je laptop. Inloggen hoeft niet: kies 'Rondkijken zonder account'.
2. Maak het venster smaller en breder. Onder 700 breed zie je de telefoon, vanaf 700 de tablet, vanaf 1100 de laptop.
3. De noodrem: `grootScherm: false` in `src/flags.js`. Dan is alles weer één smalle strook in het midden, zoals eerst.

## Wat jij nog kiest

Zet per regel een kruisje, of zeg het me gewoon.

- [x] **Een film openen: A**, als hele pagina (gekozen op 23 december 2026). Zo zat het al in de app.
- [x] Start
- [x] Zoeken
- [x] Profiel, met de [grotere foto bovenaan](#profiel) (sinds versie 13.21, goedgekeurd op 23 december 2026)
- [x] Vrienden: Activiteiten, Chat en Groepen
- [x] **Ontdek: A**, de avond valt (gekozen op 23 december 2026). Zit in de app sinds versie 13.20, en daar ook goedgekeurd.
- [x] Vensters, Instellingen en inloggen
- [x] **De welkomstpagina: A**, het vel postzegels (gekozen op 23 december 2026). Staat aan sinds versie 13.18.

## Een film openen: A

**Laurens koos A op 23 december 2026.** B staat hier nog om te vergelijken; die is nooit gebouwd.

| A: als hele pagina (gekozen) | B: naast de lijst (niet gekozen) |
| --- | --- |
| ![Film A](foto/laptop-film.webp) | ![Film B](foto/laptop-film-b.webp) |
| Veel plek voor de film: alles staat in één keer in beeld. Terug brengt je op dezelfde plek in de lijst. | Je houdt je lijst in beeld en klikt snel van film naar film. |
| | De film krijgt net zo weinig plek als op een telefoon, en je lijst wordt smaller: vier posters in plaats van zes. |

**Waarom A:** bij Fillem gaat het om de film zelf: je sterren, je tekst, het verhaal. En B past niet op een tablet: daar is het scherm te smal voor twee dingen naast elkaar. Dan zou een film op elk toestel anders opengaan.

## Ontdek: A

**Laurens koos A op 23 december 2026.** Het zit in de app sinds versie 13.20, voor tablet en laptop. De foto's van A komen uit de app; meer staat er bij [Per scherm](#ontdek). B en C staan hier nog om te vergelijken; die zijn nooit gebouwd. Op je telefoon en in de iOS-app is Ontdek tot op de beeldpunt gelijk gebleven.

| A: de avond valt (gekozen) | B: het portret blijft staan (niet gekozen) | C: één straat (niet gekozen) |
| --- | --- | --- |
| ![Ontdek A op een laptop](foto/laptop-ontdek.webp) | ![Ontdek B op een laptop](foto/laptop-ontdek-b.webp) | ![Ontdek C op een laptop](foto/laptop-ontdek-c.webp) |
| ![Ontdek A op een tablet](foto/tablet-ontdek.webp) | ![Ontdek B op een tablet](foto/tablet-ontdek-b.webp) | ![Ontdek C op een tablet](foto/tablet-ontdek-c.webp) |
| ![De maker in A op een laptop](foto/laptop-maker.webp) | ![De maker in B op een laptop](foto/laptop-maker-b.webp) | ![De maker in C op een laptop](foto/laptop-maker-c.webp) |
| ![De maker in A op een tablet](foto/tablet-maker.webp) | ![De maker in B op een tablet](foto/tablet-maker-b.webp) | ![De maker in C op een tablet](foto/tablet-maker-c.webp) |
| Eén groot titelbeeld: een avondlucht, het portret en de naam over de volle breedte. Daaronder loop je de straat in. | Zoals een tijdschrift. Links staat het portret, en op een laptop blijft dat staan terwijl je rechts verder rolt. | De maker van de week is een muurschildering op het eerste huis. Daarnaast staan de filmhuizen, op volgorde van datum. |
| **Sterk:** de maker krijgt de meeste aandacht. | **Sterk:** maker, straat en film staan op een laptop samen in beeld. | **Sterk:** maker en filmhuizen horen bij elkaar. Wat vanavond draait staat vooraan. |
| **Minder:** de film zie je pas als je verder rolt, en een echte foto moest uitgeknipt worden. Dat laatste is opgelost, zie hieronder. | **Minder:** het verrast het minst, en op een tablet past er maar één filmhuis in beeld. | **Minder:** het meeste werk, en elk nieuw filmhuis heeft een losse tekening nodig. |

**Wat er in de app beter is dan in het ontwerp:**

- **Een echte foto hoeft niemand uit te knippen.** De app vult de rest van het titelbeeld zelf met dezelfde foto, wazig en donker, en de scherpe foto loopt daarin over. [Zo](foto/laptop-ontdek-foto.webp) ziet dat eruit, met een getekende vervanger en een verzonnen naam. Er komt dus elke week geen handwerk bij.
- **De letters zijn met elke foto te lezen**, ook met een spierwitte: de nacht begint altijd ruim boven de naam. Op het lichtste punt haalt de naam minstens 3 op 1 (dat is ook wat nodig is voor zulke grote letters) en de rest minstens 5 (nodig is 4,5). Een vaste proef bewaakt dat.
- **Elke naam past**, van 'Bo Tan' tot 'Sebastiaan van der Meulen': een lange naam krijgt kleinere letters. Van een lang citaat staat alleen het begin op het titelbeeld. Het hele citaat staat op de pagina van de maker.
- **Je loopt langs elk huis**, met de pijlen, de muis, het touchpad of Tab. Het gekozen huis verspringt niet meer, en op een laptop blijft de rest van de pagina op zijn plek.

**Wat zo blijft:** de straat staat op een laptop meteen in beeld, maar wat er in een filmhuis draait lees je pas als je iets verder rolt.

**Nagekeken (23 december 2026):**

- Telefoon: Ontdek en de pagina van de maker zijn tot op de beeldpunt gelijk aan versie 13.19, op drie maten. Op tablet en laptop zijn ook alle 52 andere foto's gelijk gebleven.
- Contrast en pasvorm van het titelbeeld op tien maten, met zes namen: `titelbeeld.mjs`. Lopen door de straat, het toetsenbord en het venster groter en kleiner maken: `breed-proef.mjs`.
- Bekeken in Chrome en in de motor van Safari, in het Nederlands en het Engels, en met grotere letters (130%).
- Nog niet: een echte iPad of laptop met Safari, Firefox, Edge en luisteren met VoiceOver.

**Zelf doorheen klikken:** start `npm run dev` en open `http://localhost:5173/ontdek` in een breed venster. Inloggen hoeft niet.

**De proefbestanden van A, B en C** zijn weg, met akkoord van Laurens (23 december 2026). Ze staan nog in de git-geschiedenis, in commit `8eff30c`.

### Kleurbanen

Sinds versie 13.23 staan onder het titelbeeld geen straat en filmhuizen meer, maar andere makers. Laurens koos daarvoor [Kleurbanen](../ontdek/README.md#nieuwe-richting-alleen-filmmakers-23-december-2026), "ook op de webpagina in een mooie manier". De indeling voor tablet en laptop is door Claude gemaakt en nog niet door Laurens bekeken.

| Laptop | Opengeklapt | Tablet |
| --- | --- | --- |
| ![Kleurbanen op een laptop](foto/laptop-ontdek-banen.webp) | ![Een open baan op een laptop](foto/laptop-ontdek-baan-open.webp) | ![Kleurbanen op een tablet](foto/tablet-ontdek-banen.webp) |

- De banen lopen van rand tot rand, in rijen van één, twee, één, twee. Een baan alleen is een brede strook met een heel grote naam, om en om gespiegeld.
- Een tik (of Enter) klapt open onder de hele rij: links de crewfoto, rechts het citaat, wie je koos en de andere films. Van twee banen naast elkaar is er hooguit één open.
- De naam wordt zo groot als hij past, ook als hij lang is of in hoofdletters staat.
- Op de pagina van de maker staan de namen van de crew naast de foto; je kunt een gezicht of een naam kiezen ([foto](foto/laptop-maker-crew.webp)).

## Rondkijken zonder account

Gebouwd op 23 december 2026 (versie 13.19), op verzoek van Laurens. Wat vrij is, en waarom het online nog dicht is, staat in het [plan](../../plan-website.md#rondkijken-zonder-account).

| De welkomstpagina | Een film | Tik je toch | Profiel |
| --- | --- | --- | --- |
| ![Welkomstpagina](foto/telefoon-bezoek-welkom.webp) | ![Film](foto/telefoon-bezoek-film.webp) | ![De vraag](foto/telefoon-bezoek-vraag.webp) | ![Profiel](foto/telefoon-bezoek-profiel.webp) |

| Start op een laptop | De vraag op een laptop |
| --- | --- |
| ![Start](foto/laptop-bezoek-start.webp) | ![De vraag](foto/laptop-bezoek-vraag.webp) |

- 'Rondkijken zonder account' is een link en geen derde knop. Een account maken blijft de hoofdweg.
- Alle drie de keuzes staan op elke telefoon meteen in beeld, ook met de balken van Safari erbij. Op een laag scherm wordt het vel daarvoor wat lager.
- 'Inloggen' blijft altijd bereikbaar: op een telefoon rechtsboven op Start, op een groot scherm onderin het menu.

## Per scherm

### Menu

Links, met de namen erbij. Op een tablet alleen de symbolen. Het blijft staan als je een film opent, dus je kunt altijd meteen ergens anders heen.

Op de testserver staat onder Profiel ook 'Fillem's Cinema', de proef met onze eigen filmspeler ([plan-bioscoopavond.md](../../plan-bioscoopavond.md)). Op de foto's hier nog niet.

### Start

![Start op een laptop](foto/laptop-start.webp)

- De Top 10 staat in één keer in beeld: nummer 1 groot, de andere negen ernaast in drie rijen.
- Het vel postzegels ligt eronder als één strook van negen. De tekst die op je telefoon boven en onder het vel staat, staat hier links op een etiket.
- Op een tablet staan 1, 2 en 3 naast elkaar, rollen 4 tot en met 10 opzij, en ligt het vel in twee rijen van vijf: [foto](foto/tablet-start.webp).

### Zoeken

![Zoeken op een laptop](foto/laptop-zoeken.webp)

- Vier kleurtegels naast elkaar en de genres in vier kolommen.
- Zes posters per rij, op een heel breed scherm acht, op een tablet vier: [een genre](foto/laptop-zoeken-genre.webp), [tablet](foto/tablet-zoeken.webp).

### Film

- Poster links, daarnaast je kijkbeurten en alles over de film. De poster blijft staan als je verder rolt.
- Op een tablet staan je kijkbeurten en het verhaal onder elkaar: [foto](foto/tablet-film.webp).

### Profiel

![Profiel op een laptop](foto/laptop-profiel.webp)

- **De foto bovenaan loopt door tot de streep onder Profiel, Dagboek, Films, Lijsten en Kijklijst** (13.21, op verzoek van Laurens). Die knoppen en het tandwiel staan dus in de foto, ook op een [tablet](foto/tablet-profiel.webp).
- De balk met alles eronder is een stukje gezakt: 70 punten op een laptop en een tablet, 110 op een scherm van 1920 breed. In een laag venster is het minder, zodat er genoeg van je films in beeld blijft.
- De foto blijft langer helder dan eerst, en is bij de streep nog net te zien. Achter de knoppen is hij donker genoeg om ze ook op een spierwitte foto te lezen: nagemeten, minstens 4,6 op 1.
- Rol je verder, dan schuift de foto weg en blijft de balk bovenaan staan, met een donkere achtergrond.
- Je favorieten en 'Zo geef je sterren' staan naast elkaar.
- Zes films per rij in plaats van drie: [Films](foto/laptop-profiel-films.webp). Het [Dagboek](foto/laptop-profiel-dagboek.webp) blijft een lijst, want die lees je van boven naar beneden.

### Vrienden

![Een gesprek op een laptop](foto/laptop-gesprek.webp)

- Links je gesprekken, rechts het gesprek, zoals WhatsApp op een laptop. Bij Groepen gaat het net zo: [foto](foto/laptop-groep.webp).
- [Activiteiten](foto/laptop-vrienden.webp) staat in drie kolommen, op een tablet in twee en op een heel breed scherm in vier.
- Op een tablet krijgt een gesprek de hele pagina: [foto](foto/tablet-gesprek.webp).
- Als er nog niets open is, staat rechts 'Kies links een gesprek': [foto](foto/laptop-vrienden-chat.webp).
- [Jij en een vriend](foto/laptop-samen.webp) is een smalle kolom in het midden.

### Ontdek

![Ontdek op een laptop](foto/laptop-ontdek.webp)

- De maker van de week is een titelbeeld, met de naam over de volle breedte. Klik erop, en je bent op de pagina van de maker.
- Onderaan het titelbeeld is het nacht, en daar loop je de straat in. Wijs je een huis aan, dan gaat het licht daar vast aan.
- Daaronder staan het filmhuis, het beeld en de film naast elkaar, met het programma in één rij en de makers als strook van rand tot rand: [verder naar onder](foto/laptop-ontdek-onder.webp).
- Op een tablet staat het portret naast het citaat, en het programma in rijen van drie: [boven](foto/tablet-ontdek.webp), [onder](foto/tablet-ontdek-onder.webp).
- De pagina van de maker heeft hetzelfde titelbeeld. Op een laptop: [boven](foto/laptop-maker.webp), [onder](foto/laptop-maker-onder.webp). Op een tablet: [boven](foto/tablet-maker.webp), [onder](foto/tablet-maker-onder.webp).

### Vensters, Instellingen en inloggen

![Opslaan in een lijst](foto/laptop-lijst-kiezen.webp)

- Een korte vraag of een filter is een klein venster in het midden, met een kruisje: [filters](foto/laptop-filters.webp). Naast het venster klikken sluit het ook.
- [Instellingen](foto/laptop-instellingen.webp) en het inlogscherm zijn een smalle kolom in het midden.

## De welkomstpagina

Dit ziet iemand die nog niet is ingelogd (stap 7). Op een telefoon en een laptop, alleen op de website. In de iOS-app kom je zoals nu meteen bij het inloggen.

| A: een vel postzegels | B: de app zelf | C: rustig |
| --- | --- | --- |
| ![Welkom A](foto/laptop-welkom.webp) | ![Welkom B](foto/laptop-welkom-b.webp) | ![Welkom C](foto/laptop-welkom-c.webp) |
| ![Welkom A op een telefoon](foto/telefoon-welkom.webp) | ![Welkom B op een telefoon](foto/telefoon-welkom-b.webp) | ![Welkom C op een telefoon](foto/telefoon-welkom-c.webp) |
| Je ziet in één keer waar Fillem over gaat, en het lijkt op niets anders. | Je ziet wat je krijgt. | Er is niets dat afleidt. |
| De films zijn verzonnen, want echte posters mogen hier niet zonder akkoord van TMDB. | De foto's van de app moeten mee veranderen als de app verandert. | Je ziet niet wat Fillem is. |

**Laurens koos A op 23 december 2026.** Het vel postzegels is het beeld dat bij Fillem hoort, en het hoeft nooit bijgewerkt te worden.

- **A staat aan** sinds versie 13.18. Zelf kijken: open de link van de testserver in een privévenster, of log uit. Op een tablet ziet hij er [zo](foto/tablet-welkom.webp) uit.
- De noodrem: `welkom: false` in `src/flags.js`. Dan begint de website weer bij inloggen, net als de iOS-app.
- De cijfers op de zegels laten zien dat jij sterren geeft. Het zijn geen cijfers van TMDB.
- Onderaan staan het privacybeleid, de voorwaarden, hallo@fillem.nl en de vermelding van TMDB. Een knop naar de App Store komt erbij zodra de app daar staat.
- De noodknop laat dezelfde pagina zien, met ['Fillem is even dicht'](foto/laptop-dicht.webp).

### Op een telefoon

Staat de app in de App Store, dan zie je op een telefoon niet meer de welkomstpagina, maar alleen dit (keuze van Laurens, 24 december 2026). Tot die tijd blijft het zoals hierboven. Zelf kijken: zet `?telefoon` achter de link van de testserver, of `?telefoon=anders`.

| Op een iPhone | Op een andere telefoon |
| --- | --- |
| ![Alleen de knop naar de App Store](foto/telefoon-app.webp) | ![Uitleg zonder knop](foto/telefoon-app-anders.webp) |

## Muis en toetsenbord

- Je ziet waar je muis op staat, en rijen die opzij rollen krijgen pijlen.
- Met de spatiebalk, de pijltjes en Page Down rol je meteen, zonder eerst te klikken.
- Tab gaat eerst door het menu en dan door het scherm. Open je met Enter een film, dan sta je na het sluiten weer op dezelfde poster.
- In een gesprek kun je meteen typen.
- Terug en Escape sluiten steeds één ding, net als de terugknop van de browser.

## Maten

| | Telefoon | Tablet | Laptop | Heel breed |
| --- | --- | --- | --- | --- |
| Vanaf | – | 700 | 1100 | 1700 |
| Menu | onderaan | links, 76 breed | links, 220 breed | links, 260 breed |
| Posters per rij | 3 | 4 | 6 | 8 |
| Gesprek naast de lijst | nee | nee | ja | ja |

## Hoe het gebouwd is

- `src/core/groot.js` weet hoe breed het is; dezelfde getallen staan in de opmaak. `src/core/muis.js` regelt de muis en het toetsenbord.
- `src/styles/groot.css` gaat over wat elk scherm deelt. Wat bij één onderdeel hoort, staat in `src/features/<naam>/groot.css`.
- Er zijn geen aparte schermen voor de website: dezelfde schermen krijgen op een breed venster extra opmaakregels. Alleen het titelbeeld van Ontdek krijgt daar ook iets extra's (het citaat, een scherper portret en bij een echte foto de wazige achtergrond). `test/ontdek-straat.test.js` bewaakt dat een telefoon dat niet krijgt.
- Dat een gesprek naast de lijst staat, regelt `registerNaast` in `src/core/sheets.js`.
- Nieuwe foto's maken en nalopen of alles nog past: `breed.mjs` en `breed-proef.mjs`, uitleg in de [rooktest](../../../tools/rooktest/README.md). In Safari kijken kan met `webkit/foto.mjs`; op 23 december 2026 stonden alle 39 schermen er goed op.
