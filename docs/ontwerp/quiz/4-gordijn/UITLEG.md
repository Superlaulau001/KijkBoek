# Het gordijn

**Het idee in één zin:** je zit in de zaal die je kent van Groepen, en het rode gordijn is de klok: het gaat open bij de vraag, schuift in tien seconden dicht, en gaat weer open op de film.

Dit is het ontwerp dat gebouwd wordt. Het is geen nieuw ontwerp, maar het beste uit de andere drie:

| Deel | Komt uit | Waarom |
|---|---|---|
| De zaal, jouw stoel, de prijs op het doek | 1, De zaal | Het hoort meteen bij Groepen, en de prijs is het eerste wat je leest. |
| Vier rijen als antwoord, het doek met de film | 3, De film | Een rij lees je in één oogopslag. Op een stoel breekt een lange filmtitel in drie of vier regels: van 40 bekende titels passen er 20 op één regel op een stoel, en 36 in een rij. |
| De uitslag met de grote cijfers van de Top 10, de week in drie kolommen | 2, Het programma | Die cijfers ken je van Start, en ze laten in één blik zien wie er won. |
| Het gordijn als klok | nieuw | In de drie ontwerpen was de tijd een dunne streep. Nu zie je hem ook als je naar de antwoorden kijkt. |

`speel.html` is een speelbare proef met drie vragen over verzonnen films. In `extra/` staan andere standen: de eerste en de laatste seconden, de tijd is om, zonder beeld van de film, even weg geweest, de langste vraag, en jij in de top 5.

## Vaste regels

- Van de open vraag tot en met de uitkomst staat alles op dezelfde plek. Alleen het licht verandert.
- Goed is altijd wit met een vinkje, ook als jij iets anders koos. Jouw keuze herken je aan jouw hoofd, en fout aan het kruisje. Je hebt er geen kleur voor nodig.
- Geel is alleen van jou: je hoofd, je punten, je plek.
- Wat de quiz tegen je zegt, staat op het doek of op het gordijn. Nooit bij de antwoorden.
- Er beweegt alleen iets met `transform` en `opacity`. Met 'Verminder beweging' gaat het gordijn in stappen van een seconde.
- Er zijn geen nieuwe kleuren bij gekomen: het gordijn is `--zaal-stoel-dicht`, het licht op het doek `--rang-1`.

## Waar ik over twijfel

- Rood dat beweegt trekt aandacht. Op een foto is het rustig, maar kijk er op je telefoon naar.
- Met VoiceOver kun je een vraag en vier antwoorden niet in tien seconden laten voorlezen. Dat ligt aan de quiz zelf, niet aan dit ontwerp.
- Echte filmbeelden zijn soms bijna wit of bijna zwart. Bij het bouwen worden allebei bekeken.

De schetsen zijn gemaakt met `node docs/ontwerp/quiz/maken/gordijn.mjs`.
