# De film

**Het idee in één zin:** bovenaan staat steeds hetzelfde doek: het licht erop is je tijd, en is de tijd om, dan gaat het doek open en zie je de film.

## Zo werkt het
- **De tijd is licht.** Het licht sluit van twee kanten, elke seconde een stap, met het cijfer in het midden. Bij nul blijft er een kier open tot het goede antwoord binnen is.
- **Goed is helder, fout blijft donker.** Had je het goed, dan zie je de film in volle kleur, met '+ 128 punten' als ondertitel, en wordt jouw antwoord wit. Had je het fout, dan blijft de film donker, zonder ondertitel. Het vinkje en het kruisje staan altijd in dezelfde kolom, naast jouw gezicht.
- **Er verschuift niets.** De antwoorden staan bij je duim en de vraag vlak erboven, ook als de uitkomst er is. Is er weinig ruimte, dan wordt alleen het doek lager. Gemeten op de kleinste iPhone, met letters op 130%, een vraag van 120 tekens en antwoorden van 40.
- **Het beeld verklapt niets.** Tijdens het wachten haalt de app de beelden van alle films van de week tegelijk op. Welke film bij de vraag hoort, krijgt hij pas samen met het goede antwoord. Daarvoor moet `quiz_uitkomst` (migratie 41) ook `'film', v.film_id` teruggeven. Dat doet hij nu nog niet.
- **Geen breed beeld?** Dan gaat het doek open tot de breedte van de affiche (`antwoord-affiche`). Is er helemaal geen beeld, of gaat de vraag niet over één film, dan is het doek leeg: licht bij goed (`antwoord-leeg`), donker bij fout.
- **Eén beeld voor de hele week.** De kaart, de quizpagina, het wachten en de uitslag tonen dezelfde film uit het genre: een met een breed beeld, die in geen enkele vraag of antwoord voorkomt. De quiz kan hem zelf kiezen, en jij mag hem wisselen. Tekst staat alleen op een donker verloop of op het plaatje van een ondertitel. Ook op een spierwit beeld is het contrast minstens 6,3.

| Zonder eigen schets | Op het doek | Bij de antwoorden |
| --- | --- | --- |
| Niet geantwoord | de film, donker | alleen het vinkje bij het goede antwoord |
| Even weg, of je antwoord kwam te laat aan | hetzelfde, met die zin als witte ondertitel | hetzelfde |
| Vraag geschrapt | de film, donker, met 'Deze vraag telt voor niemand mee.' | geen vinkje en geen kruisje |
| Het internet hapert | het licht loopt door; de zin is de ondertitel, het cijfer gaat zolang weg | blijven zoals ze zijn |
| Kruisje tijdens een vraag | het licht loopt door | er schuift een vlak over, met de zin, 'Blijf' en 'Toch weg' |
| Na vraag 15 | zoals altijd | zoals altijd; in de kop staat 'Je punten komen zo.' |
| Quiz afgezegd of verzet | het beeld van de week | zoals `wachten`: de zin in het midden, onderaan 'Sluiten' |

## Wat er beweegt
- De zijkanten klikken elke seconde een stap dicht (0,2 seconde), de laatste drie tellen met een zachte trilling. Is de uitkomst er, dan gaat het doek open (0,35 seconde). In de laatste tien seconden van het wachten loopt het licht één keer leeg, dus je kent de klok al vóór vraag 1.
- **Met 'Verminder beweging'** verspringt het licht zonder tussenstap en staat de film er in één keer.

## Nieuwe kleuren
- `--quiz-licht` (#5B70A9): het licht op het doek. Het is de kleur van de grote 1 in de Top 10 op Start, dus er komt geen nieuwe tint bij. Het witte cijfer haalt er 4,8 op.
- `--quiz-goud` (verloop van #A3773A via #84602E naar #604223): de gouden stoel, oud goud als satijn. Veel donkerder en bruiner dan het geel van jij. Aangetikt wordt hij lichter: `--quiz-goud-aan` (#B98A47, #94692F, #84602E). Tip voor de rode stoel: de naam op een aangetikte stoel haalt nu 4,3. Met `--zaal-stoel-aan` op #B34D57 wordt dat 4,7.

## Bewust niet gedaan, en waar ik over twijfel
- Geen affiches bij de uitslag: ze waren feller dan de vijf namen. Op het kaartje van de winnaar staat de affiche wel. En geen tweede teken voor de tijd bij de antwoorden: het doek, het cijfer en de trilling zijn genoeg.
- Voel je het licht bovenaan genoeg terwijl je duim onderaan zit? Dat kun je alleen op een echte telefoon proberen.
- Is een donkere film op 30% nog te herkennen? Met de tekeningen wel, ook met de nachtbus. Echte filmbeelden zijn vaak donkerder, dus probeer er een paar.
- Een aangetikte gouden stoel is maar een klein stapje lichter. Nog lichter kan niet, want dan lees je de witte naam slecht.
