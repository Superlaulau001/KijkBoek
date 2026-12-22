# Prompt om de hele app door te lichten (snelheid en uiterlijk)

Plak dit na `/clear` in een lege chat.

```text
Loop de hele app na op snelheid, code en uiterlijk, en geef me daarna één lijst met verbeteringen. Verander nog niks aan de code: ik lees eerst je lijst en zeg dan wat je mag aanpassen.

Waarom ik dit vraag: we hebben de app flink omgegooid met het nieuwe ontwerp (versie 12.0 tot en met 13.2). Ik heb het idee dat een film sinds dat ontwerp soms langer laadt dan eerst. Ik wil dat de app zo soepel mogelijk loopt en er overal verzorgd uitziet.

Wat je zoekt:

1. Laden van een film. Zoek uit of een film echt langzamer opent dan vóór het nieuwe ontwerp, en waardoor. Vergelijk de huidige versie met commit 5916df6 (versie 11.10, de laatste vóór het nieuwe ontwerp). Meet allebei op dezelfde manier, een paar keer, met een film die je voor het eerst opent en een film die al bewaard is. Kijk naar de tijd tot je iets ziet, de tijd tot alles er staat, het aantal verzoeken en de grootte van de plaatjes. Let op: in de echte app loopt TMDB via de Supabase-functie, terwijl de gewone rooktest zonder account rechtstreeks naar TMDB gaat. Houd daar rekening mee.
2. Soepelheid verder. Opstarten, wisselen van tab, scrollen, vensters openen en sluiten, zoeken, een cijfer geven. Ook met een grote bibliotheek (3000 films).
3. Code. Lees alle code in src/, map voor map. Zoek fouten, dubbel of ongebruikt werk, dingen die te vaak hertekenen of ophalen, en wat weg of simpeler kan. Zeg het ook als iets ontbreekt dat de app duidelijk beter maakt.
4. Uiterlijk. Maak foto's van elk scherm en venster en bekijk ze echt: kleuren van de sterren, posters die scheef staan of niet op één lijn liggen, afstanden, afgeknipte tekst, contrast, lege schermen, laadschermen. Doe dat op een kleine en een grote iPhone, met grotere letters, en in het Nederlands en Engels. Leg ze naast docs/ontwerp/fotos en docs/stijl.md.

Goed om te weten:
- Lees eerst docs/ARCHITECTURE.md, docs/stand-van-de-code.md, docs/stijl.md en docs/later.md. In plan-nieuw-ontwerp.md staan onder 'Eigen keuzes' de bewuste afwijkingen van het ontwerp: dat zijn geen fouten. Wat al in later.md staat, hoef je niet opnieuw te ontdekken, maar zeg het wel als het nu belangrijk is.
- Meten en foto's maken: tools/rooktest/README.md (probeer.mjs met --foto, --breed, --letters, --taal en --echt; meet.mjs) en tools/rooktest/webkit/README.md (dezelfde engine als de iPhone, met grote bibliotheken).
- Voor de oude versie maak je een kopie in je tijdelijke map. Wissel niet van branch in mijn project.
- Trage eerste seconden direct na installeren via Xcode kwamen eerder door Xcode, niet door onze code. Verwar dat niet met het laden van een film.
- De Ontdek-pagina vind ik perfect. Stel daar geen ander ontwerp voor, meld alleen echte fouten of traagheid. Het verdere werk aan Ontdek ligt stil (docs/plan-nieuw-ontdek.md, 'Hier verder').
- Vrienden, chat en groepen tonen nu voorbeeldmensen. De echte versie staat achter vlaggen die uit staan; kijk die ook na met --echt.

Wat je niet doet:
- Niets aanpassen in src/, ios/, supabase/, tools/ of test/, ook geen kleine foutjes. Hulpscripts zet je in je tijdelijke map.
- Niets veranderen op Supabase, niets pushen, niets installeren.
- Mijn backups en foto's met mijn eigen gegevens niet in git zetten.

Hoe je het teruggeeft:
- Schrijf alles in docs/doorlichting.md. Dat is het enige bestand in het project dat je maakt; commit het lokaal.
- Geef elk punt een nummer, zodat ik kan zeggen "doe 1, 3 en 7". Zet erbij: wat er mis is, waar (bestand en regel, of welk scherm), wat ik ervan merk, wat je voorstelt, hoeveel werk het is en of er risico is voor mijn gegevens.
- Zet het belangrijkste bovenaan en deel het in: eerst doen, daarna, en kan wachten. Laat kleinigheden weg die ik toch nooit merk.
- Zeg eerlijk wat je gemeten hebt en wat je alleen vermoedt. Is de app niet langzamer geworden, zeg dat dan ook.
- Sluit af in de chat met een korte samenvatting in gewone taal: het antwoord op mijn vraag over het laden van films, de belangrijkste punten, en wat ik zelf op mijn iPhone moet proberen omdat jij dat niet kunt. Voeg bij de punten over uiterlijk een foto toe.
- Stel tussendoor geen vragen. Twijfel je, zet het dan als keuze in de lijst. Wacht daarna op mijn akkoord.
```
