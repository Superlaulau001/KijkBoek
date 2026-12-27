# Stap 8: gesprek, nieuw gesprek en Samen

**Doel.** Wat je ziet na een tik op een gesprek of op een persoon, volgens `gesprek`, `gesprek-leeg`, `nieuw-gesprek-1` en `-2`, `samen-1` en `-2`. Met de demo; stap 10 zet het echte erachter.

**Lees:** [vrienden-vormen.md](vrienden-vormen.md), de vier HTML-bestanden, `src/features/chat/screen.js` en `index.js`, `src/features/vrienden/profielvan-screen.js` en `profielvan-logic.js`, `src/core/sheets.js`.

De namen van de vensters blijven: `gesprek` (`data-gesprek`, `{ id, concept }`) en `vriend` (`data-vriend`, `{ naam: persoonId }`). Elke plek die nu iemands profiel opent, komt zo vanzelf bij Samen uit.

## Gesprek

Venster zonder tabbalk.

- **Kop** (`kopBalk`): avatar 44, naam met pijltje, "52 films allebei gezien". De hele kop is één knop naar Samen (`naar({ k: 'vriend', naam })`). Rechts de puntenknop: melden of blokkeren.
- **Dagen:** "Zondag", "Vandaag" in het midden. De bestaande `dag()` en `tijd()` kun je houden.
- **Reeks:** berichten van dezelfde persoon binnen vijf minuten horen bij elkaar: 4 ertussen, anders 14. Alleen de laatste van een reeks heeft het hoekje (radius 5 aan de kant van de spreker).
- **Bubbel:** 1.0625rem, regelhoogte 1.32, padding `9px 14px 10px`, radius 16. Van jou `helder`, van een ander `vlak-2`. Hooguit 84% breed. Tijd zie je na een tik, samen met "Verwijderen" of "Melden", en altijd voor VoiceOver.
- **Film van een ander:** kaart van 262 met breed beeld (148 hoog), titel, zijn cijfer in wit, zijn zin als `.citaat`, en "Op je kijklijst" als aan-uitknop. **Film van jou:** 236 breed, poster 58 × 87, titel, jouw cijfer in geel. Het cijfer en de zin komen uit diens laatste kijkbeurt als die bekend is; anders alleen de titel.
- **"2 nieuw":** een streep boven het eerste bericht dat ongelezen was toen je opende. Hij blijft staan tot je weggaat.
- **"Gelezen"** alleen onder jouw laatste gelezen bericht. "Wordt verstuurd" en "Niet verstuurd, opnieuw" zoals nu.
- **Invoer:** filmknop 44, tekstvak (`#ch-tekst`, groeit tot vijf regels), versturen 46 in accent; zonder tekst is die knop gedempt. Het vak blijft boven het toetsenbord en het gesprek blijft onderaan staan.
- **Film sturen** opent `filmKies`, nieuw: zoekveld, "Laatst gezien" en "Op je kijklijst", elk twaalf posters. Tik = meteen sturen.
- **Leeg:** het maatje met "Je hebt Bo nog nooit geschreven." en "Begin over Nachtbus 88." Neem de laatste film die Bo zag en maak er een knop van die die film klaarzet. Is er geen film, laat de tweede zin dan weg.
- **Demo:** jouw bericht komt erbij en blijft tot de app sluit. Er komt geen verzonnen antwoord. Bovenaan het gesprek staat "Voorbeeld: er wordt niets verstuurd."

Vanaf het filmscherm blijft delen werken: `chatKies` toont dezelfde rijen als Nieuw gesprek, met onderaan "Delen via…".

## Nieuw gesprek

Venster `nieuwGesprek` met tabbalk. Kop "Nieuw gesprek", zoekveld, dan "Nieuwe groep" (stap 9), "Vriend toevoegen met een code", en "Je vrienden 14" op alfabet met letters ertussen. Rij: avatar, naam, @gebruikersnaam. Tik = `openMet(id)`, dan het gesprek in plaats van dit venster (`replace`). Typen filtert op naam en gebruikersnaam; niets gevonden: "Niemand gevonden met die naam."

Sinds 13.37 is Nieuw gesprek alleen nog voor vrienden die je al hebt: de coderij is "Vriend toevoegen" geworden, en die brengt je naar Zoeken met Vrienden al gekozen. Daar staat nu ook het invullen en delen van een code. Typte je al een naam, dan gaat die mee.

In de demo is er geen code: daar staat "Vrienden uitnodigen" (bestaande actie `invite`). Een voorbeeldmens met wie nog geen gesprek is, krijgt het lege gesprek.

## Samen

Venster met tabbalk. Van boven naar beneden zoals de foto:

1. **Kop:** jouw avatar en die van je vriend, 40, half over elkaar; "Jij en Milan"; "vrienden sinds maart 2024". Puntenknop: melden, blokkeren of ontvrienden, met de bevestiging in twee tikken die er nu is.
2. **Twee cirkels**, zie hieronder.
3. **Met wie vergelijk je:** al je vrienden in een rij die opzij rolt, de gekozen eerst. Tik vervangt dit scherm (`replace`), zodat Terug je terugbrengt waar je vandaan kwam. De rij houdt zijn plek.
4. **Hier botsen jullie:** twee films met het grootste verschil, minstens 1 ster. Poster en een lijn van 0,5 tot 5 met twee stippen: links = `(cijfer - 0,5) / 4,5`.
5. **Helemaal eens:** twee films met hooguit 0,2 ster verschil, hoogste cijfer eerst. Eén stip in twee kleuren; het lagere cijfer links, het hogere rechts.
6. **Samen kijken:** drie films op jullie beide kijklijsten die jullie nog niet zagen. Knop "Vraag Milan mee" opent het gesprek met een zin klaar in het tekstvak ("Zullen we Maanpost samen kijken?"). Er gaat niets vanzelf weg.
7. **Milan raadt aan:** films waar hij 4 sterren of meer voor gaf en die jij niet zag, hooguit twaalf, met zijn cijfer op de poster.
8. **Alles van Milan:** Films, Reviews en Lijsten met het aantal. Tik opent een venster met het bestaande raster (`data-pv-sort`), `reviewsVan`, of de lijsten. Nul: de rij weg.

Een blok zonder films valt weg. Gebruik nooit "hij" of "zij" in teksten: noem de naam.

**Rekenwerk** in `vrienden/samen-logic.js`, puur en getest: `samenVan(mijn, ander, kijklijsten)` voor de verdeling en de vijf lijsten, en `cirkels({ jij, allebei, ander })` voor de tekening.

- Straal = `k` maal de wortel van het aantal films. De afstand tussen de middelpunten is zo dat het gedeelde stuk even groot is als `allebei` films (zoek hem door halveren).
- `k` zo groot dat de tekening 366 van de 390 breed is, maar geen straal boven 134; dan staat hij in het midden.
- Controle: 160, 52 en 82 geeft stralen 129,3 en 102,8 op x 141,3 en 275,2, precies de HTML.
- Een getal staat midden in zijn deel, gemeten op de middellijn. Is dat deel smaller dan 84, dan staat het onder de tekening: gekleurd rondje, "17 alleen Milan". Een deel met nul films krijgt geen getal.
- Niets gemeen: de cirkels raken elkaar net, met eronder "Jullie zagen nog niets allebei." Nul films bij een van beiden: geen tekening, wel een zin.
- Het geheel is één plaatje voor VoiceOver, met de zin uit de HTML als label.

## Klaar als

- Foto's: gesprek (lang, leeg, met streep), film sturen, nieuw gesprek met en zonder zoekwoord, Samen met veel, weinig en geen gedeelde films, en met één cirkel in de andere.
- Gesprek → kop → Samen → "Vraag mee" → gesprek stapelt niet: één keer Terug gaat naar de lijst met gesprekken.
- Tests voor `samenVan`, `cirkels`, reeksen en de streep.
- `samenBlok` en de oude demochat zijn weg, met hun teksten en klassen.
