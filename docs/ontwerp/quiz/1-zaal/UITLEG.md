# De zaal

**Het idee in één zin:** je speelt de quiz in de bioscoopzaal die je al kent van Groepen: de vraag staat op het doek, de vier antwoorden zijn stoelen, en jij gaat op één ervan zitten.

Eén stoel, die van jou, loopt door de hele quiz. Op de pagina is hij nog leeg, bij het wachten zit je erop, bij elke vraag kies je er een, en donderdag staat jouw plek erop.

- **Opgeven:** jouw lege stoel staat in het licht, tussen twee mensen in het donker. Op de kaart bij Groepen zie je één rij.
- **Spelen:** elke stoel heeft dezelfde stof, alleen het licht verschilt. Halfdonker kun je nog kiezen, licht is van jou, wit is goed. De vier antwoorden hebben altijd even grote letters.
- **Uitslag:** de namen staan als aftiteling op het doek. De top 5 zit op de voorste rij, want een rij heeft vijf stoelen.
- **Prijs:** twee bioscoopkaartjes. Het hele kaartje is de knop.

In `extra/` staan vijf andere standen: zonder beeld van de film, met nog 2 seconden, met de langste vraag, op een tablet, en met jou in de top 5.

## Wat er beweegt
- **De tijd:** het cijfer telt af, de lijn onder het doek wordt korter en het zaallicht dooft, ook op het doek. De laatste drie seconden is het cijfer groter; in de app trilt je telefoon dan elke seconde kort. Ga met de muis over `vraag.html` en de tijd loopt.
- **Kiezen:** jouw hoofd komt in een kwart seconde achter de leuning omhoog (herlaad `gekozen.html`).
- **Bedacht, nog niet te zien:** om 20:00 schuift het gordijn open. Is de tijd om, dan is het even donker; daarna verschijnt de film op het doek en wordt de goede stoel wit. Na 'Doe mee' komt jouw hoofd achter de lege stoel omhoog.

Met 'Verminder beweging' gaat de tijd in stappen van een seconde. Al het andere staat er meteen.

## Nieuwe kleuren
| Naam | Waarde | Waarom |
|---|---|---|
| `--quiz-goud` | `#815A1E` | De stof van de gouden stoel: mat en warm, zodat je hem niet verwart met het geel van 'jij'. Een witte naam erop haalt 6,1 op 1, en 4,6 als de rij vooraan oplicht. |
| `--quiz-goud-naad` | `#46341B` | De stiknaad. Zo herken je goud ook zonder kleur. |

Goed en fout krijgen geen nieuwe kleur: goed is wit met een vinkje, fout blijft donker met een kruisje.

## Waar ik over twijfel
- Rood is hier de gewone kleur van een antwoord, maar kan even als 'fout' voelen.
- Het goud is donker, omdat je naam erop leesbaar moet blijven. Het lijkt dus meer op stof dan op glanzend metaal.
- De server geeft bij het antwoord nog geen film door. Voor het beeld op het doek moet er iets bij in de database, en dat doe ik niet zonder jouw ja. Tot dan, en als het beeld te laat binnen is, werkt `extra/antwoord-zonder-beeld.html`.
- De mensen naast je hebben geen letter: de server zegt alleen hoeveel stoelen bezet zijn. En elk genre heeft voor de kaart een eigen beeld nodig, nooit uit een film van de quiz.
- Een heel lang woord breekt af op een stoel: op een gewone iPhone vanaf ongeveer 19 letters, op een iPhone SE met vergrote weergave al vanaf 12.
- Nog niet getekend: geen antwoord gegeven, uit de app geweest, geen internet, een geschrapte vraag, een proefronde zonder prijs, en wachten, punten en uitslag op een laptop.
- Bewust niet gedaan: '2:41' precies in het midden. Elk cijfer is even breed, zodat de klok niet verspringt als hij tikt.
