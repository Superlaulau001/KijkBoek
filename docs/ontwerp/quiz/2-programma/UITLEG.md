# 2. Het programma

**Het idee in één zin:** letters zolang je denkt, beeld zodra je het weet, en op elk scherm één ding dat echt groot is.

- **Een getal op een lijn.** De lijn laat zien wat er over is of al vol: de tijd, de stoelen, jouw films, je vijftien vragen.
- **Een gele streep onder je keuze**, zoals je in een programmaboekje een film aanstreept. Goed: de rij licht op, met een vinkje. Fout: een kruisje.
- **Elke kleur betekent iets.** Blauw is de tijd en de getallen van de quiz, geel is van jou, licht papier is alleen het bioscoopkaartje.
- **Er verspringt niets.** De antwoorden staan in elke stand op dezelfde plek, bij je duim. De langste vraag past ook op een iPhone SE; het cijfer is daar 81 pixels hoog in plaats van 156.

## Wat er beweegt

- **Een vraag:** het cijfer telt af en de lijn wordt korter. De laatste drie tellen voel je ook, met een zachte tik.
- **Je tikt:** de streep staat er meteen. De andere antwoorden zijn dan geen knop meer, en de klok loopt door.
- **De tijd is om:** het cijfer blijft een tot twee seconden op 0, tot het antwoord binnen is. Dan staat de film er in één keer en tellen je punten op tot '+ 128'.
- **Met 'Verminder beweging':** de lijn wordt één keer per seconde korter en je punten staan er meteen. Verder beweegt er niets.

De klok zien lopen? Open `vraag.html` of `vraag-laptop.html` en ga met je muis over de pagina.

## Zonder eigen schets

Wat de app te zeggen heeft, staat altijd op de plek van de vraag: 'Geen punten erbij' als je niets koos, en de zin bij even weg, te laat aangekomen, een geschrapte vraag of haperend internet. Is er geen beeld van de film, dan blijft die plek donker. Is de quiz afgezegd of verzet, dan staat die zin op `wachten`, zonder getal.

## Nieuwe kleuren

| Naam | Waarde | Waarom |
|---|---|---|
| `--quiz-getal` | `#657BB7` | De klok, de lijnen en de plaatsnummers. Het blauw van nummer 1 in de Top 10, iets lichter, want dit cijfer moet je kunnen lezen (contrast 4,7 in plaats van 4,0). |
| `--quiz-goud` | `#B2914C` | De gouden stoel: oud goud satijn, doffer en bruiner dan jouw geel. De naam is er donker (contrast minstens 5). Gekozen krijgt hij een lichte bies, want lichter goud zou op jouw geel lijken. |
| `--quiz-goud-diep` | `#80642F` | De onderkant van die stoel, uit het licht. |
| `--quiz-goud-dicht` | `#5F5030` | De gouden stoel van iemand met een privé-profiel, met een witte naam. |

## Bewust zo, en waar ik over twijfel

- De vraag verdwijnt als de tijd om is. Zo krijgt de film de ruimte, en het goede antwoord staat er nog.
- '1.486' is groot en geel, want daar is jouw score het nieuws. Op de andere schermen is geel nog geen 1% van het beeld.
- Het beeld na elk antwoord kan nu nog niet: `quiz_uitkomst` moet dan ook `film_id` teruggeven, en niet elke vraag gaat over één film.
- Tijdens een vraag staat er geen kruisje om te stoppen. Wil je dat wel, dan past het links naast 'Vraag 7 van 15'.
- Met VoiceOver is tien seconden kort voor een vraag met vier antwoorden. Dat ligt aan het spel, niet aan het uiterlijk.
- `wachten` en `vraag` zijn donker en leeg, zodat het getal alle aandacht krijgt. Kijk of het je niet te kaal is.
- Echte filmbeelden zijn donkerder en drukker dan deze tekening. Bekijk `antwoord` dus ook met een echte film.
