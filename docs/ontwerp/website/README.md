# De website op een tablet en een laptop

Stap 5, 6 en 7 van het [plan voor de website](../../plan-website.md). Gebouwd op 23 december 2026 (versie 13.16). **Goedgekeurd door Laurens op 23 december 2026, behalve Ontdek**: die krijgt nog een eigen ontwerp voor een groot scherm ([opdracht](../../prompt-website.md)).

In het plan stonden eerst losse schetsen en daarna pas het bouwen. Dat is anders gelopen: mijn voorstel zit meteen in de app, achter één schakelaar. De foto's hieronder komen dus uit de echte app, met verzonnen films en mensen. Zo kun je er ook zelf doorheen klikken. Wat je anders wilt, passen we aan.

**Op je telefoon en in de iOS-app verandert er niets.** Dat is nagemeten: 38 schermen op drie telefoonmaten, oud naast nieuw.

## Zelf kijken

1. Start de testserver met `npm run dev` en open de link die er staat op je laptop.
2. Maak het venster smaller en breder. Onder 700 breed zie je de telefoon, vanaf 700 de tablet, vanaf 1100 de laptop.
3. De noodrem: `grootScherm: false` in `src/flags.js`. Dan is alles weer één smalle strook in het midden, zoals eerst.

## Wat jij nog kiest

Zet per regel een kruisje, of zeg het me gewoon.

- [x] **Een film openen: A**, als hele pagina (gekozen op 23 december 2026). Zo zat het al in de app.
- [x] Start
- [x] Zoeken
- [x] Profiel
- [x] Vrienden: Activiteiten, Chat en Groepen
- [ ] **Ontdek: nog niet goed.** Laurens: "ik denk dat je die nog wel beter kan ontwerpen"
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

Precies zoals op je telefoon, want dat ontwerp is goedgekeurd. Hij staat in het midden, iets breder dan op een telefoon. Hier mis je op een laptop dus veel ruimte; een eigen indeling kan altijd nog.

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
