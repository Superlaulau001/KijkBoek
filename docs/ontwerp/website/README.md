# De website op een tablet en een laptop

Stap 5, 6 en 7 van het [plan voor de website](../../plan-website.md). Gebouwd op 23 december 2026 (versie 13.16). **Goedgekeurd door Laurens op 23 december 2026, behalve Ontdek.** Daarvoor staan er drie nieuwe ontwerpen klaar: [Ontdek: A, B of C](#ontdek-a-b-of-c).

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
- [x] Profiel
- [x] Vrienden: Activiteiten, Chat en Groepen
- [ ] **Ontdek: A, B of C?** Mijn advies is C, zie [hieronder](#ontdek-a-b-of-c). Het ontwerp dat nu in de app zit is niet goed: "ik denk dat je die nog wel beter kan ontwerpen"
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

## Ontdek: A, B of C

Nu is Ontdek op een groot scherm de kolom van de telefoon in het midden, met links en rechts niets: [laptop](foto/laptop-ontdek.webp), [tablet](foto/tablet-ontdek.webp). Dit zijn drie nieuwe ontwerpen, elk met de pagina van de maker erbij. **Er is nog niets in de app gebouwd.** Op je telefoon blijft Ontdek zoals hij is, wat je ook kiest.

| A: de avond valt | B: het portret blijft staan | C: één straat (mijn advies) |
| --- | --- | --- |
| ![Ontdek A op een laptop](foto/laptop-ontdek-a.webp) | ![Ontdek B op een laptop](foto/laptop-ontdek-b.webp) | ![Ontdek C op een laptop](foto/laptop-ontdek-c.webp) |
| ![Ontdek A op een tablet](foto/tablet-ontdek-a.webp) | ![Ontdek B op een tablet](foto/tablet-ontdek-b.webp) | ![Ontdek C op een tablet](foto/tablet-ontdek-c.webp) |
| ![De maker in A op een laptop](foto/laptop-maker-a.webp) | ![De maker in B op een laptop](foto/laptop-maker-b.webp) | ![De maker in C op een laptop](foto/laptop-maker-c.webp) |
| ![De maker in A op een tablet](foto/tablet-maker-a.webp) | ![De maker in B op een tablet](foto/tablet-maker-b.webp) | ![De maker in C op een tablet](foto/tablet-maker-c.webp) |
| Eén groot titelbeeld: een avondlucht, het portret en de naam over de volle breedte. Daaronder loop je de straat in. | Zoals een tijdschrift. Links staat het portret, en op een laptop blijft dat staan terwijl je rechts verder rolt. | De maker van de week is een muurschildering op het eerste huis. Daarnaast staan de filmhuizen, op volgorde van datum. |
| **Sterk:** de maker krijgt de meeste aandacht. | **Sterk:** maker, straat en film staan op een laptop samen in beeld. | **Sterk:** maker en filmhuizen horen bij elkaar. Wat vanavond draait staat vooraan, en de straat is meteen de agenda. |
| **Minder:** de film zie je pas als je verder rolt. En een echte foto moet iemand elke week uitknippen, anders staat er een los blok in de lucht. | **Minder:** het verrast het minst, en op een tablet past er maar één filmhuis in beeld. | **Minder:** het meeste werk om te bouwen. En elk nieuw filmhuis heeft een losse tekening nodig, zonder lucht erachter. |

**Waarom C:**

- Ontdek is er voor makers en kleine filmhuizen. In A en B staan die boven of naast elkaar, in C staan ze samen in één beeld.
- Je ziet meteen wat er vanavond draait. Nu begint de straat bij een film die pas over een paar dagen draait. De losse lijst 'Wat draait er wanneer' is dan niet meer nodig.
- De schilder op de ladder laat zonder uitleg zien dat er elke maandag een nieuwe maker komt.
- Op de pagina van de maker sta je voor dezelfde muur, met ernaast het filmhuis waar de film draait.

**B is de veilige tweede keus:** minder werk, en een echte foto past er zonder aanpassing in.

**Een afspraak die bij C verandert:** tot nu toe kregen brede schermen alleen extra opmaakregels. Voor C krijgt de straat daar een eigen indeling. De telefoon merkt er niets van. Verderop in de straat ziet C er [zo](foto/laptop-ontdek-c-verder.webp) uit.

**Nagekeken (23 december 2026):**

- Telefoon: Ontdek en de pagina van de maker zijn bij alle drie tot op de beeldpunt gelijk aan de app, op drie telefoonmaten.
- Op 820, 1024, 1440 en 1920 breed, in het Nederlands en het Engels: niets schuift opzij, er is geen tekst afgekapt en elke knop is groot genoeg.
- Toetsenbord en leesbaarheid: C is goed. In B verspringt het gekozen filmhuis soms als je met Tab door de straat loopt; dat komt doordat de straat meerolt. De naam in A steekt net genoeg af (3,1, nodig is 3).
- Een foto met een eigen achtergrond, zoals straks een echte portretfoto: goed in B en C, niet in A.
- C tekent vanzelf opnieuw als je het venster smaller of breder maakt.
- C is ook bekeken in de motor van Safari. A en B nog niet, en geen van de drie op een echte iPad.

**Zelf doorheen klikken:** stop eerst je eigen testserver en start dan een ontwerp. Voor A of B verander je alleen de letter.

```bash
ONTWERP=c npx vite --config docs/ontwerp/website/ontdek-proef/proef.vite.mjs
```

Open daarna `http://localhost:5173/ontdek` in een breed venster. Inloggen hoeft niet. Het is de gewone app; alleen Ontdek is anders. De bestanden staan in [ontdek-proef](ontdek-proef), en in `teken/` de scripts die de tekeningen maken.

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

Nu nog precies zoals op je telefoon, in het midden. Dat verandert zodra je hierboven een ontwerp hebt gekozen.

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
- Er zijn geen aparte schermen voor de website: dezelfde schermen krijgen op een breed venster extra opmaakregels.
- Dat een gesprek naast de lijst staat, regelt `registerNaast` in `src/core/sheets.js`.
- Nieuwe foto's maken en nalopen of alles nog past: `breed.mjs` en `breed-proef.mjs`, uitleg in de [rooktest](../../../tools/rooktest/README.md). In Safari kijken kan met `webkit/foto.mjs`; op 23 december 2026 stonden alle 39 schermen er goed op.
