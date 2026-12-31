# De filmquiz: ontwerp en keuzes

Nummer 4 van vier ontwerpen, ['Het gordijn'](4-gordijn/UITLEG.md). Claude koos het op 24 december 2026, zodat het bouwen door kon gaan; Laurens kan nog wisselen. Dan verandert alleen het tekenen: de regels, de server en de teksten blijven. In de app sinds 13.35. Het plan staat in [plan-quiz.md](../../plan-quiz.md), hoe het technisch zit in [techniek.md](techniek.md).

## Wat Laurens wil

- Elke week een groep met een ander genre, en op woensdagavond een quiz van 15 vragen, voor iedereen tegelijk. Je hebt 10 seconden per vraag.
- De prijs en het doel staan duidelijk bij de groep.
- Een top 5. De winnaar geeft in de chat een film door, en krijgt daar ook de kaartjes.
- Wie veel films meeneemt uit een andere app, krijgt een gouden stoel in elke groep. Zonder nummer erop.

## Foto's uit de app, met verzonnen films

| Opgeven | De films van de week | De zaal gaat open |
| --- | --- | --- |
| ![De quizpagina, opgeven kan](foto/1-opgeven.webp) | ![Je doet mee en ziet de films](foto/2-films.webp) | ![Het gordijn met de klok](foto/3-wachten.webp) |

| Een vraag | Goed | Fout |
| --- | --- | --- |
| ![Een vraag, het gordijn schuift dicht](foto/4-vraag.webp) | ![Het goede antwoord, met punten](foto/5-goed.webp) | ![Een fout antwoord](foto/6-fout.webp) |

| Klaar | De top 5 | Gewonnen |
| --- | --- | --- |
| ![Je punten](foto/7-punten.webp) | ![De top 5 en jouw plek](foto/8-uitslag.webp) | ![Je hebt gewonnen](foto/9-gewonnen.webp) |

| De kaart bij Groepen | Het kaartje invullen | Een gouden stoel |
| --- | --- | --- |
| ![De kaart van de quiz](foto/10-kaart.webp) | ![Het kaartje van de winnaar](foto/11-kaartje.webp) | ![Een gouden stoel in een groep](foto/12-goud.webp) |

Op een laptop:

![Een vraag op een laptop](foto/13-laptop.webp)

## Hoe het werkt

**De kaart bij Groepen** ziet eruit als die van een groep, met op het doek een film uit het genre. De zeven stoelen lopen vol naar verhouding. De middelste is vrij, en zodra je meedoet zit jij daar. Zit je niet in de zaal als hij opengaat, dan hangt het gordijn er met de klok, en brengt een tik je meteen naar binnen.

**De quizpagina** is een bioscoopzaal: bovenaan het doek, daaronder jouw stoel. Wat er op het doek staat, zegt waar de week is.

| Moment | Op het doek | Eronder |
| --- | --- | --- |
| Je kunt je opgeven | wat je wint, en wat je ervoor doet | hoeveel stoelen er bezet zijn, en 'Doe mee' |
| Je doet mee | hetzelfde | wanneer je de films ziet, en 'Meld je af' |
| De films zijn bekend | hetzelfde | de films, met hun poster |
| Een kwartier voor de start, en tijdens de quiz | het dichte gordijn met de klok | 'Naar binnen' |
| Na de quiz | je punten | wanneer de top 5 komt, en de chat |
| De uitslag | de top 5, in de cijfers van de Top 10 op Start | jouw plek |
| Je hebt gewonnen | een geel doek | 'Vul je kaartje in', en de top 5 |
| De quiz gaat niet door | het dichte gordijn | waarom niet, en wanneer de volgende is |

Daaronder staan altijd de week in vier regels, hoe het werkt, 'Oefen met drie vragen', de quiz in je agenda en de spelregels.

**Het spel** ligt over de hele app. Het rode gordijn is de klok: het staat open als de vraag komt, schuift in tien seconden dicht, en gaat weer open op de film waar de vraag over ging.

| Stand | Hoe je het ziet |
| --- | --- |
| Gekozen | jouw rij wordt blauw, met jouw hoofd erin; de andere rijen worden zacht |
| Goed antwoord | wit met een vinkje, ook als jij iets anders koos |
| Jouw antwoord was fout | donker, met een kruisje en jouw hoofd |
| Je punten | groot en geel op het doek, en het totaal rechtsboven |
| Je was even weg | een zin op het gordijn: deze vraag telt niet |

**Het kaartje van de winnaar** komt vanzelf in een gesprek met Fillem. Het is licht papier met een scheurrand: film, tweede keus, bioscoop en wanneer. Stuurt Laurens de echte kaartjes, dan staan ze in hetzelfde gesprek. Een tik zet ze groot op het scherm, op wit, zodat de bioscoop de code kan scannen.

**Een gouden stoel** krijg je als je minstens 50 films importeert uit een andere app. Hij staat in elke zaal waar je in zit, en in de zaal van de quiz. Je houdt hem, ook als je later films weghaalt; alleen met 'Alles wissen' ben je hem kwijt.

**Op een groot scherm** staan de vier antwoorden naast elkaar en antwoord je met de toetsen 1 tot en met 4. De week en de uitleg staan naast elkaar. Op een laptop staat de quizpagina naast de lijst met groepen.

## Gekozen tijdens het bouwen (door Claude, Laurens mag ze omdraaien)

- **Goed is wit, niet groen.** Groen is in Fillem alleen van gesprekken. Het vinkje en het kruisje zeggen het ook zonder kleur.
- **Een tik in de eerste 0,3 seconde telt niet.** Zo snel leest niemand: dan was het nog een tik van de vraag ervoor.
- **Een antwoord telt als je je vinger optilt.** Schuif je eerst van de rij af, dan bedacht je je. Leg je twee vingers op twee antwoorden, dan telt degene die het eerst loslaat.
- **Het kruisje en de terugknop vragen het eerst** als er een vraag openstaat, want die ben je dan kwijt.
- **Oefenen kan altijd**, met drie vragen die niet meetellen. Zo weet je hoe snel tien seconden gaan.
- **Is het beeld van een film er niet op tijd**, dan staat het antwoord op een zwart doek. Het beeld wisselt daarna niet meer.
- **Je ziet niet wie er meedoen**, alleen hoeveel. In de groepschat, na de quiz, zie je de namen wel.
- **Met 'Verminder beweging'** gaat het gordijn in stappen van een seconde.
- **'Nog 3 aanmeldingen nodig'** staat er alleen zolang het er te weinig zijn.

## Nog niet

- **VoiceOver:** een vraag en vier antwoorden voorlezen duurt langer dan tien seconden. Meer tijd geven kan alleen als iedereen die krijgt, of met een eigen tijd per speler. Dat is een keuze voor Laurens.
- **Engelse vragen:** de app zelf is ook in het Engels, de vragen van de week alleen in het Nederlands.
- **Een melding als de app dicht is** kan pas met het pakket `@capacitor/local-notifications`.

## Waar het in de code zit

| Map | Wat |
| --- | --- |
| `src/features/quiz/` | De kaart, de pagina, het spel en de herinneringen. `pagina.js` bepaalt wat er staat en `pagina-screen.js` tekent het; bij het spel zijn dat `spel-stand.js` en `spel-screen.js`. `gordijn.js` is de klok, `zaal.js` de stoelen en het doek |
| `src/features/quizprijs/` | Het kaartje van de winnaar, en de echte kaartjes groot in beeld |
| `src/features/quizbeheer/` | Het scherm waar Laurens de week klaarzet, in Instellingen |
| `src/features/import/goud.js`, `src/features/groepen/zaal.js` | De gouden stoel: wanneer je hem krijgt, en hoe hij eruitziet |

De vier ontwerpen staan in `1-zaal/`, `2-programma/`, `3-film/` en `4-gordijn/`. `4-gordijn/speel.html` is speelbaar. Ze zijn gemaakt met de scripts in `maken/`.

Met echte tikken: `quiz.mjs`, `quizscherm.mjs`, `quiz-pagina.mjs`, `quizprijs.mjs`, `quizbeheer.mjs`, en `quizweek.mjs` voor een hele week met drie mensen (zie de [README van de rooktest](../../../tools/rooktest/README.md)).
