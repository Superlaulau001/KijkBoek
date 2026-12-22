# Stap 3: Start

**Doel.** Start volgens `start-1`, `start-2` en `start-3`.

**Lees:** `docs/ontwerp/schermen/start.html`, `src/features/start/` (alles), `test/startfilms.test.js`.

**Volgorde:** Populaire films (Top 10), KijkBoek favorites, Nieuw op je diensten, Nu in de bioscoop, Binnenkort, Lijkt op …, Je maand.

## Wat vervalt

De balk met "Zoek je film" (`balkKnop`, `data-act="zoekfilm"` op Start), `populairDeel`, `.etalage`, `kiesPopulair`, `POPULAIR`, de rij `laatst`, de vakken `.startvak`, de witte strook met datum en de plusknop op posters (`addwBtn`) op Start. Zoek eerst met `grep` of een ander scherm ze nog gebruikt. `registerHomeCard` blijft bestaan.

## Top 10

- De eerste tien van `HOME.populair` met een poster, in de volgorde van TMDB. Ook films die je al zag, met jouw cijfer linksboven. Minder dan tien: het hele blok weg.
- Een `<ol>`: nummer 1 groot, 2 en 3 naast elkaar, 4 tot en met 10 in een schuifrij die begint aan de schermrand.
- De cijfers zijn versiering: `aria-hidden`, kleur `rang-1`, `rang-2`, `rang-3`. Het label van de knop is "Nachtbus 88, nummer 1" en eventueel "jouw cijfer 4,1".
- De cijfers groeien **niet** mee met de letterinstelling. Reken ze in `cqi` (de rij is een container), dan kloppen ze ook op 375 en 430. Op 390 breed zijn dit de maten:

| Nr | Vak | Cijfer | Naar links | Omlaag | Poster |
| --- | --- | --- | --- | --- | --- |
| 1 | 350 × 342 | 480 | −44 | 5,5 | 228 × 342, radius 7 |
| 2 | 168 × 153 | 215 | −12 | 2,5 | 102 × 153, radius 5 |
| 3 | 168 × 153 | 215 | −17 | 2,5 | 102 × 153, radius 5 |
| 4–9 | 144 × 126 | 177 | −7, −11, −13, −9, −13, −13 | 2 | 84 × 126, radius 5 |
| 10 | 196 × 126 | 177, `letter-spacing: -.09em` | −17 | 2 | 84 × 126 |

De regelhoogte van een cijfer is de hoogte van zijn vak. De poster staat rechts onder, met een rand van 4px in de achtergrondkleur (`box-shadow`), zodat het cijfer erachter lijkt te staan. De exacte plek staat in de HTML; die gaat voor.

- Eronder: "Je zag er 4 uit deze top 10" (met meervoud; bij 0 "Je zag er nog geen uit deze top 10") en rechts "Snel cijfers geven" (`data-act="swipe"`).

## KijkBoek favorites

Nieuwe soort `favorites` naast `cinema`, `soon` en `fresh` in `logic.js`, met `HKEY.favorites = 'kb-t-home-favorites'` (valt zo onder de 6-maandenregel).

```
/discover/movie  include_adult=false  sort_by=vote_average.desc
  vote_average.gte=7   vote_count.gte=150   vote_count.lte=1500
  without_companies=BIG_CO   without_genres=10402,99,10770
```

- `BIG_CO` staat in `ontdek/shelves/nl.js`. Verhuis hem naar `src/core/tmdb/studios.js`, zodat Start en Ontdek hem delen.
- Wat je al zag en films zonder poster overslaan.
- **Elke week iets anders.** Begin op pagina `1 + weekNr() % 20`. `weekNr` staat nu in `zoeken/suggesties.js`; verhuis hem naar `core/tijd.js`. Heeft TMDB minder pagina's, begin dan opnieuw bij 1; ook doorvegen loopt na de laatste pagina bij 1 verder. Zet de rekenregel in `kies.js`, met een test.
- De server laat deze vraag al toe (`supabase/functions/tmdb/regels.js`), dus er hoeft niets te worden uitgerold.
- Doorvegen vult aan met `meerFilms` (`RIJ.eerst.favorites: 15`).
- De score nergens tonen, ook niet in een label.
- Naam: `t('start.favorites', { app: APP_NAME })`, dus niet vast in de vertaling. Rechts: "Klein, maar goed". Posters 128 breed, gap 10, radius 6.

## De andere rijen

Posters 104 breed, gap 8, geen titels (wel voor VoiceOver). Rollen vrij uit en vullen zich aan zoals nu.

- **Nieuw op je diensten**: rechts "Bron: JustWatch". Zonder gekozen diensten: de bestaande vraag met knop `data-act="services"`.
- **Binnenkort**: de datum als gewone tekst boven de poster ("25 december", over een jaar of later alleen het jaartal).
- **Lijkt op …**: `because()`. Kop "Lijkt op Mevrouw Okapi", rechts "jij gaf 5,0" in geel.
- **Je maand**: één knop die naar het jaaroverzicht van dit jaar gaat (`data-wrapped`). Een strook van 92 hoog met tot zeven brede beelden van films van deze maand, eronder "7 films in december" en rechts "gemiddeld 4,1" (geel; weg als je niets een cijfer gaf). `monthStats()` geeft daarvoor ook `films` terug, nieuwste eerst. Minder dan drie brede beelden: vul aan met posters, uitgesneden in het midden. Zonder films deze maand: het blok weg.

## Andere standen

| Stand | Wat je ziet |
| --- | --- |
| Nog geen film gezien | Het welkom met maatje (`welkom()`) onder de Top 10, daarna de rijen. |
| Plank nog niet geladen | Niets, zoals nu; de rij komt erbij zodra hij binnen is. Bij de allereerste start plaatshouders voor de Top 10 in dezelfde maten, zodat niets verspringt. |
| Geen TMDB of geen internet zonder cache | De gewone lijst met laatst geziene films, zoals nu. |

## Klaar als

- De foto's kloppen met het ontwerp, ook op 375 en 430.
- `startfilms.test.js` dekt: volgorde Top 10, week naar pagina, rondlopen, overslaan van geziene films, en dat geen enkele kaart een score bevat.
- Een veeg door een rij opent niets, en een rij die zich aanvult springt niet terug.
