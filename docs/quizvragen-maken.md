# Quizvragen maken

Voor Laurens en voor Claude. Elke week heeft de filmquiz 15 vragen nodig, over de films van die week. Claude schrijft ze, Laurens kijkt ze na en plakt ze in de app (Instellingen, 'Filmquiz'). Hoe de quiz werkt staat in [plan-quiz.md](plan-quiz.md).

## Zo gaat het elke week

1. Kies in de app de 5 tot 8 films: films in het genre die veel mensen kennen. Dat moet vóór maandag 12.00.
2. Open in de app de vragen van die week en tik op 'Plak 15 vragen', en daar op 'Kopieer de opdracht'. Plak die in een gesprek met Claude en typ de titels van de films er zelf bij. De opdracht is deze pagina in het kort.

   Werk je in Claude Code, dan kan het ook zo:

   ```
   Lees docs/quizvragen-maken.md en maak de 15 vragen voor de filmquiz.
   Genre: horror
   Films: The Shining, Alien, Psycho, …
   ```
3. Kijk elke vraag na (zie [Nakijken](#nakijken-doet-laurens)). Claude kan zich vergissen.
4. Kopieer het antwoord en plak het in de app, weer bij 'Plak 15 vragen'. Je ziet eerst wat de app ervan maakt, en pas daarna bewaar je het.

De vragen moeten er woensdag om 19.00 staan, een uur vóór de quiz. Zijn het er dan geen 15, dan gaat de quiz niet door.

## De vorm

Zo ziet het eruit, met elk stukje op een eigen regel. De test `test/quizvragen-plakken.test.js` haalt precies dit voorbeeld door de app.

```text
Vraag 1: In welk hotel past de familie Torrance in de winter op?
A: Overlook Hotel
B: Stanley Hotel
C: Dolphin Hotel
D: Timberline Lodge
Film: The Shining
Bron: https://en.wikipedia.org/wiki/The_Shining_(film)
Niveau: makkelijk

Vraag 2: Hoe heet het ruimteschip waarop Ripley werkt?
A: Nostromo
B: Sulaco
C: Prometheus
D: Discovery
Film: Alien
Bron: https://en.wikipedia.org/wiki/Alien_(film)
Niveau: gemiddeld

Vraag 3: Hoeveel geld neemt Marion mee van haar werk?
A: 40.000 dollar
B: 25.000 dollar
C: 60.000 dollar
D: 75.000 dollar
Film: Psycho
Bron: https://en.wikipedia.org/wiki/Psycho_(1960_film)
Niveau: moeilijk
```

| Regel | Wat er staat |
| --- | --- |
| `Vraag 1:` | De vraag, hooguit 120 tekens. De nummers lopen van 1 tot en met 15. |
| `A:` tot en met `D:` | Vier antwoorden, elk hooguit 40 tekens. **A is altijd het goede.** De server zet ze voor elke speler in een andere volgorde. |
| `Film:` | De titel zoals hij in de app staat. Dan hoort de vraag meteen bij die film. |
| `Bron:` | Waar je het antwoord kunt nakijken, hooguit 300 tekens. Het liefst een link. |
| `Niveau:` | `makkelijk`, `gemiddeld` of `moeilijk`. |

Verdwijnen onderweg de lege regels, of komen er streepjes, sterretjes of rare aanhalingstekens bij, dan begrijpt de app het nog steeds. Wat hij niet begrijpt, laat hij zien onder 'Niet gebruikt'. Klopt er iets niet, dan zegt hij bij welke vraag.

Is er later één vraag niet goed? Plak dan alleen de nieuwe, met zijn nummer erbij: 'Vraag 7: …' komt in de plaats van vraag 7. Een vraag aanpassen kan ook gewoon in de app. Tik daar zelf op de letter van het goede antwoord: typ je een vraag in de app, dan kiest hij niets voor je.

Moest je de quiz verzetten toen hij al begonnen was? Dan zagen de spelers de eerste vragen al, en zegt de app hoeveel nieuwe er nodig zijn. Zijn dat er bijvoorbeeld 6, dan blijven de andere 9 staan. 'Kopieer de opdracht' vraagt dan vanzelf alleen om de nummers die leeg zijn. Zeg er zelf bij waar de oude over gingen, zodat Claude iets anders vraagt.

**Voor Claude:** geef alle 15 vragen in één codeblok, zodat Laurens ze in één keer kan kopiëren. Zet wat je verder nog wilt zeggen erbuiten, vooral over welke vragen je twijfelt.

## Regels voor goede vragen

**Waar ze over gaan**

- Over de films van die week, en over niets anders. Verdeel ze: elke film krijgt twee of drie vragen.
- Uit algemene filmkennis, en **nooit uit gegevens van TMDB**. Die mogen niet naar een AI (zie CLAUDE.md). Plak dus nooit iets van TMDB in de opdracht, en zoek er ook niets op. Vraag ook nooit naar een cijfer of een aantal stemmen.
- Bij elke vraag een bron waar het antwoord echt in staat: een encyclopedie, een interview, een filmmuseum, het boek of de aftiteling. Weet Claude geen bron, dan komt er een andere vraag.
- Wissel af: wat er gebeurt, een plek, een voorwerp, een zin, de muziek, wie hem maakte. Niet drie keer een jaartal.
- Verklap het einde niet. Niet iedereen heeft elke film gezien.

**Hoe moeilijk ze zijn**

- 4 makkelijk, 7 gemiddeld en 4 moeilijk, door elkaar.
- Makkelijk: dat weet je als je de film hebt gezien. Gemiddeld: dat weet je als je goed hebt opgelet. Moeilijk: dat weten alleen de echte liefhebbers.
- Moeilijk, maar niet te moeilijk: ook bij een moeilijke vraag moet een liefhebber van het genre een kans hebben.

**Hoe ze geschreven zijn**

- Binnen 10 seconden te lezen én te beantwoorden, want meer tijd heeft een speler niet. Houd de vraag dus onder de 80 tekens als het kan, en een antwoord op een paar woorden.
- Vier antwoorden die ongeveer even lang zijn en op elkaar lijken: vier namen, vier steden, vier bedragen. Is het goede antwoord langer of preciezer dan de rest, dan valt het op.
- Alle vier de antwoorden zouden kunnen. Een grappig antwoord dat niemand kiest, is een verspilde plek.
- Zonder kennis is het goede antwoord niet te raden, ook niet uit de vraag zelf of uit de titel.
- Er is precies één goed antwoord. Een ander antwoord mag ook niet een beetje goed zijn.
- Geen vraag verklapt het antwoord op een andere vraag.
- Niet 'welke van deze is géén …'. Daar lees je overheen.
- Geen 'alle bovenstaande' en geen 'A en B': elke speler ziet een eigen volgorde.

## Nakijken doet Laurens

Doe dit elke week, ook als alles er goed uitziet. Een foute vraag kun je na de quiz nog schrappen, maar dan heeft iedereen hem al gehad.

1. Open de bron. Staat het antwoord er echt in?
2. Zijn de andere drie echt fout?
3. Lees de vraag één keer, in gewoon tempo. Snap je hem meteen?
4. Weet je het antwoord ook zonder de film te kennen? Dan is hij te makkelijk, of hij verklapt zichzelf.
5. Staan ze alle 15 in de app, tik dan op 'Speel ze zelf'. Je ziet ze dan precies zoals een speler, met de klok erbij. Haal je het lezen niet in tien seconden, dan is de vraag te lang.

Na de quiz zie je in de app hoeveel mensen elke vraag goed hadden. Bijna iedereen of bijna niemand? Zeg dat er de volgende week bij, dan past Claude het niveau aan.
