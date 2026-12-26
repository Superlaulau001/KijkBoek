# Plan: de filmquiz van de week

**Status:** akkoord van Laurens op 24 december 2026, met vijf aanpassingen die hieronder verwerkt zijn. Gebouwd van 24 tot en met 26 december 2026 (versie 13.35), en op deze Mac van begin tot eind getest. Er staat nog niets online. Wat er staat, lees je in [stand-van-de-code.md](stand-van-de-code.md); hoe hij live gaat in [quiz-live.md](quiz-live.md). Dit plan blijft staan zoals het was, op een paar verbeteringen na.

**Waarom:** elke week een reden om Fillem te openen, en elke week iemand die twee bioscoopkaartjes wint.

**Dit vervangt een eerder besluit.** Op 12 december koos je voor vaste openbare groepen per genre, na fase 3 ([plan-fase2.md](plan-fase2.md), keuze 8). De quizgroep komt daarvoor in de plaats, en dat heb je op 24 december bevestigd: elke week één groep, die na de uitslag weer dichtgaat. Ontdek (fase 3) hoeft er niet voor af te zijn.

## In het kort

- Elke zondag om 13:00 gaat er een groep open voor 250 mensen, het maximum van een groep in Fillem. Elke week is het een ander genre.
- Woensdag om 20:00 speelt iedereen tegelijk: 15 vragen, 10 seconden per vraag. Met een korte pauze ertussen duurt dat bijna 4 minuten. Dat kan in de iPhone-app en op de website (tablet en laptop).
- Donderdag om 12:00 komt de top 5. De winnaar krijgt vanzelf een bericht en geeft in dat gesprek de film door. Daar stuur jij ook de kaartjes.
- Meedoen kan vanaf 18 jaar. Bij minder dan 5 aanmeldingen gaat de quiz niet door. Wie wint, slaat de week erna over.
- Wie minstens 50 films importeert uit een andere filmapp, krijgt in elke groep een gouden stoel.
- **Let op:** de quiz draait op de echte Vrienden, chat en groepen. Die zijn gebouwd, maar staan nog uit. Zie [Wat er eerst nodig is](#wat-er-eerst-nodig-is).

## Wat Laurens besloot

| Onderwerp | Besluit van 24 december 2026 |
| --- | --- |
| Beloning voor importeren | Een gouden stoel in elke groep, zonder nummer. Alleen als je minstens 50 films importeert. |
| Film doorgeven | Een kaartje invullen in de chat, alles in één keer |
| Vragen | Elke week nieuw. Geen voorraad vooraf. |
| Chat | Pas open als de quiz klaar is. De groep sluit donderdag om 23:59. |
| Uitslag | Woensdag zie je alleen je eigen punten. De ranking komt donderdag om 12:00. |
| Kaartjes | Laurens betaalt ze zelf |
| Winnaar | Wie wint, kan alleen de week daarna niet meespelen. De week erop mag het weer. |
| Minimum | Bij minder dan 5 aanmeldingen gaat de quiz niet door |
| Waar je speelt | In de app en op de website |
| Leeftijd | Minimaal 18 jaar |
| Genregroepen | De quizgroep vervangt de vaste genregroepen van 12 december |
| Groepsgrootte | 250 mensen (dat waren er 100). Verandert het maximum van een groep ooit, dan verandert de quiz mee. |

## Een week van begin tot eind

| Nederlandse tijd | Wat er gebeurt |
| --- | --- |
| Zaterdag 13:00 | Melding: morgen gaat de groep open |
| Zondag 12:45 | Melding: over een kwartier gaat de groep open |
| Zondag 13:00 | De groep gaat open, tot hij vol is of tot 23:59 |
| Zondag 23:59 | Aanmelden sluit. Zijn er minder dan 5 aanmeldingen, dan gaat de quiz niet door. |
| Maandag 12:00 | De films waar de vragen over gaan, staan in de groep |
| Dinsdag 20:00 | Melding voor wie meedoet: morgen is de quiz |
| Woensdag 19:45 | Melding voor wie meedoet: over een kwartier begint de quiz |
| Woensdag 20:00 | De quiz |
| Woensdag 20:04 | Je ziet je eigen punten, en de chat gaat open |
| Donderdag 12:00 | De top 5 en je eigen plek. De winnaar krijgt een bericht. |
| Donderdag 23:59 | De groep en de chat gaan dicht |

De tijden staan per week in de database. Zo kun je een quiz verzetten, bijvoorbeeld als woensdag een feestdag is. En bij het testen spelen we een hele week na in twintig minuten.

## Meedoen

Bovenaan Vrienden → Groepen staat altijd een kaart van de quiz, ook als je niet meedoet. Een tik opent de quizpagina. Helemaal bovenaan staan de prijs en het doel:

> **Win twee bioscoopkaartjes voor een film die jij kiest.** Haal de meeste punten in 15 vragen over horrorfilms.

Daaronder staan de dagen, hoeveel stoelen er nog vrij zijn, hoe het werkt, de spelregels en de knop 'Doe mee'.

Je kunt meedoen als je:

- een gebruikersnaam hebt;
- minstens 50 films hebt gezien in Fillem. Films die je zelf hebt toegevoegd tellen niet mee, want die kan iedereen verzinnen;
- één keer hebt aangevinkt dat je de spelregels kent en dat je 18 jaar of ouder bent;
- niet geschorst bent;
- de quiz van vorige week niet hebt gewonnen. De winnaar ziet op de quizpagina vanaf welke zondag het weer mag.

Heb je nog geen 50 films, dan zie je hoeveel er missen, met twee knoppen: **Snel raten** en **Importeer van Letterboxd**. Dat staat er de hele week, dus je ontdekt het niet pas op zondag. Snel raten krijgt zo ook zijn knop terug: die is er sinds 13.6 niet meer.

De server deelt de plekken één voor één uit, dus er komt er nooit een te veel in. Meld je je op zondag weer af, dan komt je plek vrij. Is de groep vol, dan zet je met één tik een herinnering voor de volgende zondag.

De andere deelnemers zien je naam, ook als jullie geen vrienden zijn. Dat staat er vooraf bij. Hebben twee mensen elkaar geblokkeerd, dan kunnen ze allebei meedoen, maar zien ze niets van elkaar.

## De quiz zelf

- Met drie oefenvragen kun je de hele week proberen hoe het werkt. Die tellen niet mee.
- Vanaf 19:45 staat er een aftelklok. De klok van de server telt, niet die van je telefoon.
- Elke vraag heeft vier antwoorden en duurt 10 seconden. Daarna zie je kort het goede antwoord en je punten. Elke 15 seconden begint er een nieuwe vraag.
- Je eerste antwoord telt. Veranderen kan niet. Speel je op twee apparaten tegelijk, dan telt ook alleen het eerste.
- Een vraag komt pas op je telefoon als hij begint, en het goede antwoord pas als de tijd om is. Vooruitkijken kan dus niet, ook niet met technische trucs.
- De vier antwoorden staan bij iedereen in een andere volgorde. 'Het is C!' roepen helpt dan niet.
- Ga je tijdens een vraag uit de app, dan telt die vraag niet meer. Bij de volgende mag je weer. Op de website geldt hetzelfde als je naar een ander tabblad of venster gaat.
- Op een laptop kun je ook met de toetsen 1 tot en met 4 antwoorden. Anders is een muis altijd langzamer dan een duim.
- Kom je te laat of valt je internet weg, dan ga je verder bij de vraag die dan loopt. De vragen ervoor ben je kwijt.

Tien seconden is kort. Een vraag krijgt daarom hooguit 120 tekens en een antwoord hooguit 40. Het scherm waarin je de vragen maakt, bewaakt dat.

**Punten:**

| Je antwoord | Punten |
| --- | --- |
| Goed, meteen | 150 |
| Goed, na 5 seconden | 125 |
| Goed, op het laatste moment | 100 |
| Fout, of geen antwoord | 0 |

Goed is dus 100 punten, plus 5 voor elke seconde die je overhoudt. Eén vraag meer goed is ongeveer evenveel waard als in totaal 25 seconden sneller zijn. Weten gaat zo vóór snelheid, maar snelheid beslist als het dicht bij elkaar ligt.

Hebben twee mensen evenveel punten, dan wint wie de meeste vragen goed had, en daarna wie in totaal het snelst was. Er wordt nooit geloot.

## Na de quiz

- **Woensdag, meteen na de laatste vraag:** je ziet je eigen punten en hoeveel vragen je goed had. Nog geen plek, en niets van anderen. De chat van de groep gaat open. Tot dat moment staat daar: 'De chat gaat open na de quiz.'
- **Tot donderdag 12:00** kun jij nakijken of alles klopt. Was een vraag fout, dan schrap je hem en rekent de server alles opnieuw uit. Speelde iemand vals, dan haal je diegene uit de uitslag. De reden krijgt diegene te lezen. Doe je niets, dan komt de uitslag gewoon vanzelf. Iemand uit de uitslag halen kan daarna ook nog: de rest schuift dan een plek op.
- **Donderdag 12:00:** de top 5 staat in de groep, met namen en punten. Je eigen plek staat eronder. In de groepschat komt een berichtje van Fillem dat de uitslag er is.
- **Donderdag 23:59:** de groep en de chat verdwijnen. De winnaar slaat de quiz van de week erna over. Wie meedeed, ziet de top 5 en de eigen punten nog op de quizpagina tot de volgende groep opengaat.

## De winnaar en de kaartjes

1. Donderdag om 12:00 krijgt de winnaar een bericht van **Fillem**, in een eigen gesprek naast de groep. Dat moet apart, want de groep gaat die avond dicht.
2. In dat gesprek staat het **invulkaartje**, getekend als een bioscoopkaartje. De winnaar vult alles in één keer in: de film, de bioscoop, de dag en het dagdeel, en een tweede keus. De film kies je uit de affiches van wat nu draait in Nederland, of je zoekt hem op. De winnaar heeft hier zeven dagen voor.
3. Jij krijgt een mail dat het is ingevuld, en koopt de kaartjes op de site van de bioscoop.
4. Je zet een schermafbeelding van de kaartjes in het gesprek. Alleen de winnaar kan die openen.

De winnaar en jij kunnen elkaar in dit gesprek ook gewoon schrijven. De winnaar krijgt daarnaast een mail bij het winnen, en een als de kaartjes klaarstaan. Zonder pushmeldingen merkt de winnaar het anders pas als die Fillem toevallig opent.

## De gouden stoel

- Je krijgt hem als je in één keer minstens 50 geziene films importeert. Voorlopig kan dat alleen met Letterboxd.
- Iedereen in je groepen ziet hem. Er staat geen nummer op, en je ziet hem nergens anders.
- Films die al in Fillem stonden, tellen ook mee. Wie eerder importeerde, leest het bestand dus nog een keer in. Dat geeft geen dubbele films.
- In het importscherm staat vooraf wat je ervoor krijgt. Dat is de beloning, dus die moet je zien voordat je begint.
- Geel betekent in Fillem 'dit is van jou' ([stijl.md](stijl.md)). Het goud krijgt daarom een eigen kleur die je niet met jouw geel verwart. Dat hoort bij de schetsen.

## Meldingen

Je vermoeden klopt: Fillem kan nog geen meldingen sturen. Echte pushmeldingen vragen een betaald Apple-account en een server die ze verstuurt. Voor deze vier is dat niet nodig. De iPhone kan ze zelf inplannen, net als een wekker. Daar is één nieuw pakket voor nodig: `@capacitor/local-notifications`.

| Wanneer | Voor wie | Tekst (voorstel) |
| --- | --- | --- |
| Zaterdag 13:00 | Wie 'Herinner me' aanzette | Morgen om 13:00 kun je je opgeven voor de filmquiz. |
| Zondag 12:45 | Wie 'Herinner me' aanzette | Over een kwartier kun je je opgeven voor de filmquiz. Vol is vol. |
| Dinsdag 20:00 | Wie meedoet | Morgen om 20:00 is de filmquiz. |
| Woensdag 19:45 | Wie meedoet | Over een kwartier begint de quiz. |
| Donderdag 12:00 (mijn voorstel, een vijfde) | Wie meedoet | De uitslag van de filmquiz staat klaar. |

Goed om te weten:

- De iPhone vraagt pas om toestemming als je op 'Herinner me' of 'Doe mee' tikt. In Instellingen kun je de meldingen weer uitzetten.
- De app plant steeds vier weken vooruit, elke keer dat je hem opent. Open je Fillem langer dan vier weken niet, dan stoppen de meldingen vanzelf.
- De telefoon weet alleen wat hij wist toen je Fillem voor het laatst opende. Gaat een quiz op het laatste moment niet door, dan kan de melding toch nog komen. Op de quizpagina staat dan waarom.
- Op de website kunnen deze meldingen niet. Daar staat in plaats daarvan 'Zet in je agenda': een agendabestand met dezelfde momenten, dat je agenda zelf laat afgaan.
- Komen er later pushmeldingen, dan nemen die het over.

## Wat jij elke week doet

| Uiterlijk | Wat | En als je het vergeet? |
| --- | --- | --- |
| Zondag 13:00 | Het genre. De app stelt het genre voor dat het langst niet aan de beurt was. Liefst al vóór zaterdag 13:00: dan staat het goed in de eerste melding. | Dan wordt het dat genre |
| Maandag 12:00 | 5 tot 8 films kiezen | Je krijgt maandagochtend een mail. Daarna staat er 'De films komen nog' tot je ze kiest. |
| Woensdag 19:00 | De 15 vragen | Je krijgt woensdagochtend een mail. Is de quiz om 19:00 niet compleet, dan gaat hij niet door en leest de groep dat. |
| Donderdag 12:00 | Nakijken. Mag, hoeft niet. | De uitslag komt vanzelf |
| Daarna | Kaartjes kopen en sturen | Je krijgt een mail als het invulkaartje binnen is |

**De vragen maken we zo.** Je vraagt mij om 15 vragen over de films van die week. Ik schrijf ze uit algemene filmkennis, met bij elke vraag een bron: 4 makkelijke, 7 gemiddelde en 4 moeilijke, over films die liefhebbers van het genre kennen. Jij kijkt ze na, want ik kan me vergissen. Daarna plak je de tekst in één keer in het beheerscherm, en dat maakt er 15 losse vragen van. Zelf typen of iets aanpassen kan ook. Gegevens van TMDB gebruik ik hier nooit voor: dat mag niet (zie CLAUDE.md).

Na elke quiz zie je per vraag hoeveel mensen hem goed hadden. Zo weet je of het te moeilijk of te makkelijk was. Ga je op vakantie, dan zet je een week over, of je maakt die quiz van tevoren.

**Twee dingen blijven handwerk:** de vragen en het kopen van de kaartjes. Het kopen kan later automatisch, zie [Later misschien](#later-misschien).

## Wat er eerst nodig is

Dit moet af zijn vóór de eerste echte quiz. Met bouwen kunnen we eerder beginnen.

| Wat | Waarom | Hoe het ervoor staat |
| --- | --- | --- |
| De echte Vrienden, chat, groepen en melden staan aan | De quizgroep en het gesprek met de winnaar draaien erop | Gebouwd, maar uit. Er missen nog knoppen om iemand uit een groep te halen en een tweede beheerder te maken. Ook moet je zien waarom iets van jou verborgen is, en horen wat er met je melding gebeurde ([later.md](later.md)). |
| Een betaald Apple Developer-account (ongeveer € 99 per jaar) | Zonder dat kan niemand anders Fillem op een iPhone zetten | Nog kiezen: op jouw naam of op die van je bedrijf |
| Supabase Pro op het echte project | Een chatbericht geeft elk lid een live seintje, en nog een als dat lid het leest. In een volle groep van 250 met de chat open zijn dat er tot 500, en het gratis pakket kan er 100 per seconde aan. Pro kan er 2.500 aan, dus ongeveer 5 berichten per seconde. De app bundelt ze, zodat het in een drukke chat minder is. | Stond al gepland voor de lancering |
| De server-backup op het echte project | Moet er zijn vóór de eerste andere tester | Loopt, zie [plan-backup.md](plan-backup.md) |
| Genoeg spelers | Zonder tegenstanders is er niets te winnen | Minstens 5 aanmeldingen per week |

**Mijn advies:** begin met stap 1 tot en met 3 hieronder: de schetsen, een voorbeeldquiz en de gouden stoel. Zet daarna eerst de echte Vrienden, chat en groepen aan. Die staan op [de roadmap](roadmap.md) ook vóór de quiz. Bouwen we eerst de hele quiz, dan is hij af, maar kan niemand hem spelen.

## Regels, privacy en kosten

**Regels voor de prijs.** Nagezocht op 24 december 2026, maar dit is geen juridisch advies.

- **Nooit loten.** De winnaar is wie de meeste punten heeft. Met loten is het zeker een kansspel.
- **Toch volgen we de regels voor een gratis promotioneel kansspel.** Een hof noemde een tv-quiz in 2017 een kansspel, omdat je geen invloed hebt op de antwoorden van je tegenstanders. Dat ging alleen over belasting, maar we nemen het zekere voor het onzekere. De regels zijn eenvoudig: meedoen is gratis, de prijs en de waarde ervan staan vooraf in de app, en de winnaar wordt eerlijk aangewezen. Voor wie jonger is dan 18 is toestemming van een ouder nodig; doordat je minimaal 18 moet zijn, speelt dat hier niet. Zijn de prijzen samen meer dan € 4.500 waard, dan komen er eisen bij. Met hooguit € 1.820 in een heel jaar blijven we daaronder.
- **Geen belasting over de prijs.** Kansspelbelasting begint pas als de prijzen van één quiz samen meer dan € 449 waard zijn.
- **Apple** wil dat de spelregels in de app staan, met de zin dat Apple niets met de quiz te maken heeft. En de maker van de app moet de prijs zelf geven. Dat doe je. Komt het Apple-account op naam van je bedrijf, dan staat dat bedrijf in de spelregels als gever van de prijs.
- **TMDB blijft gratis** zolang jij de kaartjes betaalt. Geeft een bioscoop of een merk ze, dan is het commercieel, en is er eerst een licentie nodig.
- **Mijn advies:** mail de Kansspelautoriteit vóór de eerste echte week om te vragen of dit zo klopt. De mail staat klaar in [quiz-mail-kansspelautoriteit.md](quiz-mail-kansspelautoriteit.md).

**Nieuwe persoonsgegevens.** Dit komt in `privacy.html`, in 'Mijn gegevens downloaden' en bij 'Account verwijderen'.

| Wat | Wie het ziet | Wanneer het weg is |
| --- | --- | --- |
| Dat je meedoet | De andere deelnemers | 30 dagen na de quiz |
| Je antwoorden en tijden, en of je tussendoor uit de app ging | Jij, en de beheerder bij het nakijken | 30 dagen na de quiz |
| Je punten en plek | Jij en de beheerder. Van de top 5: iedereen in de groep. | 30 dagen na de quiz |
| Berichten in de quizgroep | De andere deelnemers | 30 dagen na het sluiten. Van een gemeld bericht blijft een kopie bij de melding, net als nu. |
| Wie er won | De groep | 8 weken, om te weten wie kortgeleden al won |
| Het invulkaartje, de kaartjes en het gesprek met Fillem | De winnaar en de beheerder | 90 dagen na het versturen: je kunt met de winnaar in het gesprek nog een latere dag afspreken. Kwamen er geen kaartjes, dan 90 dagen na de dag die hij koos. Koos hij niets, dan 30 dagen na de laatste dag waarop dat kon. |
| Het vinkje over de spelregels en je leeftijd, met de datum | Alleen jij | Met je account |
| Dat je 50 films of meer importeerde | Iedereen in je groepen, aan je gouden stoel | Met je account |

Het gesprek met Fillem is het enige gesprek dat de beheerder kan lezen zonder dat er iets gemeld is. Dat moet duidelijk in het privacybeleid en in het gesprek zelf staan.

**Kosten.**

- **Kaartjes:** een bioscoopkaartje kostte in 2025 gemiddeld € 10,84. Twee per week is dus ongeveer € 22, en ruim € 1.100 per jaar. In een grote stad op zaterdagavond kan het meer zijn. Reken daarvoor op € 32 per week (mijn schatting).
- **De rest:** geen extra kosten boven het Apple-account en Supabase Pro, die je toch al nodig hebt.

## Wat er mis kan gaan

| Wat | Wat er dan gebeurt |
| --- | --- |
| De server ligt eruit om 20:00 | Jij verzet de quiz met één knop, of je zegt hem af. Wie zit te wachten, ziet dat binnen een paar seconden. |
| Een vraag blijkt fout | Je schrapt hem. Alle punten worden opnieuw uitgerekend. |
| Iemand laat een AI of een vriend meekijken | Helemaal voorkomen kan niet. Je ziet wel wie opvallend snel alles goed had, of vaak uit de app was. Jij beslist. |
| Iemand doet mee met twee accounts | Staat in de spelregels als verboden. Vanzelf herkennen we het niet, want dan zouden we mensen moeten volgen. |
| Er melden zich minder dan 5 mensen aan | De quiz gaat die week niet door. Wie zich had opgegeven, leest dat vanaf maandag in de groep en krijgt een mail. |
| Niemand haalt punten | Dan is er die week geen winnaar |
| De winnaar reageert niet | Na 3 dagen een mail. Na 7 dagen kun jij de prijs met één knop doorgeven aan nummer 2. |
| De film draait niet in die bioscoop | Dan is er de tweede keus. Lukt die ook niet, dan schrijf je de winnaar in het gesprek. |
| Iemand misdraagt zich in de chat | Melden en blokkeren werken er zoals in elke groep. Jij kunt iemand uit de quizgroep zetten. |

## Wat ik zelf heb ingevuld

Dit had je nog niet gezegd. Als je niets zegt, bouw ik het zo.

| Onderwerp | Mijn voorstel | Waarom |
| --- | --- | --- |
| De films op maandag | Om 12:00, vijf tot acht films | Je noemde geen tijd. Zo heeft iedereen ruim twee dagen om er een paar te kijken. |
| Oefenen | Drie oefenvragen die altijd te spelen zijn | Tien seconden is kort als je het scherm niet kent. En Apple wil bij de keuring de hele app kunnen proberen, en dat zal niet net op woensdag om 20:00 zijn. |
| Tussen de vragen | Je ziet kort het goede antwoord en je eigen punten | Dat houdt het spannend. Van anderen zie je woensdag niets, zoals je wilde. |
| Meldingen over het opgeven | Alleen voor wie 'Herinner me' aanzet | De iPhone vraagt toch om toestemming. Wie ongevraagd meldingen krijgt, zet ze uit. |
| Te laat binnen | Je mag nog meedoen met de vragen die over zijn | Zo komt iemand ook terug als het internet even wegviel. Winnen lukt dan bijna niet meer. |
| Wie overslaat | Alleen nummer 1, en alleen de quiz van de week direct erna. Gaat die niet door, dan mag het de week daarna toch weer. Krijgt nummer 2 de kaartjes omdat de winnaar niet reageert, dan slaat nummer 2 niets over. | Jij zei: alleen de week daarna. Zo is het voor iedereen makkelijk te onthouden. |
| Wanneer het minimum telt | Zondag om 23:59, als het aanmelden sluit. Meldt iemand zich daarna af, dan gaat de quiz toch door. | Anders weet niemand tot woensdag of hij doorgaat |
| Welke kaartjes | Twee gewone stoelen in Nederland, samen hooguit € 35, voor een dag binnen twee maanden. Dus geen IMAX, 4DX of luxe stoelen. | Dan weet je wat het kost, en wanneer het klaar is |
| Taal | De vragen alleen in het Nederlands | Twee talen is elke week dubbel nakijken |
| De website | Tablet en laptop. Op een telefoon toont de website alleen de knop naar de App Store, zoals je op 24 december koos. Wie een Android-telefoon heeft, speelt dus op een tablet of laptop. | Dat is hoe de website nu werkt |
| Opzoeken op een laptop | Zodra je naar een ander tabblad of venster gaat, telt die vraag niet meer | Op een laptop zoek je makkelijker iets op |
| Jij | Je speelt zelf niet mee | Je kent de vragen |
| Extra berichten | Een vijfde melding op donderdag, en mails aan de winnaar: bij het winnen, na drie dagen stilte, en als de kaartjes klaarstaan. Wie zich opgaf voor een quiz met te weinig aanmeldingen, krijgt ook een mail. | Anders mist de winnaar het |
| Het kaartje invullen | De dag ligt minstens drie dagen vooruit | Dan heb jij tijd om ze te kopen |
| Een quiz verzetten | Nooit over een andere week heen. Was hij al begonnen, dan begint hij helemaal opnieuw. | De quizpagina laat één quiz tegelijk zien |

## Voor het bouwen

Dit deel is technisch. Je kunt het overslaan en verder lezen bij [Bouwen, in stappen](#bouwen-in-stappen).

### Grondregels

- **De klok beslist, niet een geplande taak.** Elke functie vergelijkt de tijd van de server met de tijden van die week. Zo gaat de groep ook op tijd open als een taak een keer te laat loopt. Alleen wat echt iets moet doen, zoals het bericht aan de winnaar, gaat via een geplande taak.
- **Alles wat telt, gebeurt op de server:** wie meedoet, welke vraag open is, de punten en de uitslag. De app laat het alleen zien.
- **De quiz gebruikt geen live verbinding.** De telefoon vraagt elke vraag zelf op het juiste moment op. Met 250 spelers zijn dat ruim 11.000 kleine verzoeken in bijna 4 minuten, met pieken van 250 tegelijk. In stap 11 meten we of dat goed gaat.

### Database

Zelfde opzet als de chat: tabellen en logica in schema `intern`, in `public` alleen een doorgeefluik. Alle functies, met wat ze geven en welke fouten er zijn: [techniek.md](ontwerp/quiz/techniek.md).

| Migratie | Wat erin zit |
| --- | --- |
| 37, gouden stoel | De voorkeur `import` (`{films, op}`) in `voorkeuren`, de tabel `goud`, en een veld `goud` in `groep_leden` en `gesprekken`. Goud vraagt 50 films in die voorkeur én 50 herkende, geziene films in het account. |
| 38, tabellen | `quizzen` (maandag, genre, films, de tijden, gesprek), `quiz_vragen`, `quiz_deelnemers`, `quiz_antwoorden`, `quiz_akkoord` (het vinkje), `quiz_prijzen`, `quiz_mails`, en het klaarzetten van de weken |
| 39, chat | De soorten `quiz` en `fillem` in `intern.gesprekken`. `intern.mag_sturen` regelt wanneer de chat open is. |
| 40, prijs | Het invulkaartje, de besloten bak `kaartjes` in Storage, de mails (via `meldingen-mail`) |
| 41, spelen | Meedoen, de vragen, de punten, de uitslag, het beheer, het opruimen en de geplande taak |

- **Tijd:** een antwoord telt tot 11 seconden na het begin van de vraag, dus met 1 seconde voor de reis over het internet. Na 10 seconden is er geen extra punt meer. `quiz_uitkomst` geeft het goede antwoord daarom pas na 11 seconden, anders kun je het nog snel insturen.
- **Eén geplande taak:** `fillem-quiz`, elke 5 minuten. Die zet weken klaar, zegt af, mailt en ruimt op. De uitslag hoeft er niet op te wachten: wie om 12:00 het eerst kijkt, laat hem maken.

### App

| Waar | Wat |
| --- | --- |
| `src/features/quiz/` | De quizpagina, het spelen en de uitslag. `klok.js` rekent uit waar we in de week zijn, zonder scherm, dus goed te testen. In `demo/` staat de voorbeeldquiz. |
| `src/features/quizprijs/` | Het invulkaartje van de winnaar, en de kaartjes zelf |
| `src/features/quizbeheer/` | Jouw scherm: Instellingen → Filmquiz. `plakken.js` maakt van een stuk tekst 15 vragen. |
| `src/core/gedeeld/quiz.js` | Alle verzoeken aan de server |
| `src/core/wekker.js` | De enige plek die het pakket voor meldingen kent. Noem dit niet `meldingen`: dat zijn in de code al de klachten over berichten en reviews (`intern.meldingen`). |
| `src/features/groepen/zaal.js` en `zaal.css` | De gouden stoel |
| `src/features/import/` | Onthoudt na het importeren de voorkeur `import` |
| `src/features/chat/` | Het gesprek met Fillem, met het app-icoon als gezicht |

Vlaggen: `quiz` bestaat al. Nieuw zijn `quizBeheer` (dan kun jij een quiz klaarzetten terwijl hij voor anderen nog uit staat) en `quizDemo` (de voorbeeldquiz). `RELEASE=1 npm run regels` gaat bewaken dat `quizDemo` uit staat, en dat `quiz` alleen aan kan samen met `vrienden`, `chat`, `groepen`, `melden` en `goud`.

### Hier gaat het anders mis

Nagekeken in de code van nu.

1. **Elke deelnemer zou mensen kunnen toevoegen.** `voeg_toe` vraagt alleen of je lid bent (`moet_groepslid_zijn`). Telt de quizgroep daar als gewone groep, dan zet een deelnemer er zo eigen vrienden bij. Lezen en beheren worden dus twee aparte controles.
2. **Een lege groep verdwijnt.** `ruim_gesprek_op` gooit een gesprek zonder leden weg. Meldt de enige deelnemer zich weer af, dan is de quizgroep weg. De soort `quiz` moet een uitzondering zijn.
3. **Een bericht van Fillem heeft geen afzender.** `berichten.afzender` is nu verplicht, en een leeg veld zou nooit als ongelezen tellen (`afzender <> wie`). Loop alle functies van de chat na.
4. **Eerst de database, dan pas de app.** `voorkeuren` kent alleen vier vaste namen. Een app die `import` opstuurt voordat migratie 37 op dat project staat, krijgt een weigering.
5. **Het goede antwoord mag niet op een vaste plek staan.** Wie vragen maakt, zet het goede antwoord vaak vooraan. De server geeft daarom elke speler een eigen volgorde.
6. **`quiz_antwoord` zegt nooit of het goed was.** Anders proberen vier vrienden elk een ander antwoord, en weet de laatste het.
7. **Geplande taken lopen in UTC.** Reken elk moment uit in `Europe/Amsterdam`, ook rond de zomertijd.
8. **Een `update` of `delete` zonder `where` weigert de server** als hij via de API komt. Dat was de les van migratie 35.
9. **Het Bedieningspaneel openen lijkt op de iPhone op weggaan uit de app.** Opgelost: de quiz telt het niet als weggaan (`opVerborgen` in `core/levensloop.js`).
10. **De lijst 'nu in de bioscoop' hangt aan de kaartjesknop** (`laadBioscoop` in `film/kaartjes.js`, achter `flags.kaartjes`). Maak hem los.
11. **Een schermafbeelding van een kaartje mag niet te klein worden.** De code erop moet te scannen blijven. Het verkleinen van de makersfoto's past hier dus niet.
12. **De server kan niet zien of je echt importeerde.** Dat gebeurt op de telefoon. Wie technisch handig is, kan een gouden stoel namaken. Voor een stoel is dat niet erg, dus houd het simpel.
13. **VoiceOver leest een vraag niet binnen 10 seconden voor.** Een eerlijke oplossing heb ik nog niet. Bekijk dit in stap 2.

## Bouwen, in stappen

**Stand op 25 december 2026:** de code van stap 1 tot en met 10 is af, met tests en met een nagespeelde week op deze Mac. Wat nog van jou moet komen: een ja op het pakket voor de meldingen (stap 8), de teksten nalezen (stap 10), en zeggen of 'Het gordijn' het ontwerp blijft (stap 1). Daarna komen de migraties op het testproject en stap 11.

Na elke stap een commit. Een ja op het plan is nog geen ja op wat in de derde kolom staat: dat vraag ik per keer. Elke migratie test ik eerst op deze Mac, met `tools/db-lokaal.mjs`.

| Stap | Wat | Apart akkoord voor | Klaar als |
| --- | --- | --- | --- |
| 1 | **Schetsen** van de quizpagina, een vraag, de uitslag, het invulkaartje en de gouden stoel. Van elk drie versies. | Jij kiest | Van elk is er één gekozen, en die staat in `docs/ontwerp/quiz/` |
| 2 | **Voorbeeldquiz.** Alle schermen, met verzonnen spelers en 15 voorbeeldvragen. Nog zonder server. | — | Jij speelt hem op je iPhone, van aanmelden tot top 5 |
| 3 | **Gouden stoel** (migratie 37), met een zin erover in `privacy.html` | De migratie, eerst op het testproject en dan op het echte | Je leest je Letterboxd-bestand opnieuw in, en je stoel in de voorbeeldgroep is goud |
| 4 | **De quiz op de server** (migratie 38 en 41): meedoen, vragen, punten en uitslag | De migraties op het testproject | Alle databasetests zijn goed. Niemand kan een vraag te vroeg of een antwoord zien. |
| 5 | **De quizgroep en de chat** (migratie 39) | De migratie op het testproject | De chat gaat open na de quiz en dicht op donderdag, en een deelnemer kan niemand toevoegen |
| 6 | **De app aan de server**, met de eis van 50 films en de twee knoppen | — | Drie testaccounts spelen een hele week in twintig minuten |
| 7 | **Jouw beheerscherm**, met plakken en nakijken | — | Jij zet zelf een complete quiz klaar |
| 8 | **De meldingen** | Het nieuwe pakket | Ze komen op je iPhone op de minuut binnen, ook als Fillem dicht is |
| 9 | **De winnaar en de kaartjes** (migratie 40) | De migratie, de bak in Storage en de mailfunctie op het testproject | De winnaar vult het kaartje in, jij stuurt een afbeelding, en een ander account kan die niet openen |
| 10 | **Teksten:** spelregels, privacybeleid en voorwaarden (nl en en). Ook de docs: roadmap, plan-fase2, GLOSSARY, stijl en ARCHITECTURE. | Jij leest de teksten na | Alles klopt met wat er gebouwd is |
| 11 | **Proef met 250 spelers tegelijk**, nagebootst op het testproject | De proef | Geen vraag komt te laat, en alle punten kloppen |
| 12 | **Naar het echte project**, met een generale repetitie: één hele week met vrienden, zonder prijs | Elke migratie op het echte project, en elke vlag | Alle meldingen kwamen op tijd, en de uitslag klopte |
| 13 | **Live:** de eerste week met een prijs | De start | De winnaar heeft de kaartjes |

Hoe stap 11 tot en met 13 precies gaan, met elke opdracht en wie hem doet, staat in het draaiboek: [quiz-live.md](quiz-live.md).

Stap 4 tot en met 11 draaien op het testproject, zonder andere mensen. Voor stap 12 en 13 moet [Wat er eerst nodig is](#wat-er-eerst-nodig-is) af zijn.

**Zelf proberen:** stap 2, 3 en 8 zie je in de gewone app op je iPhone. Wat op het testproject draait, probeer je in Safari op je iPhone: `npm run telefoon`, met `?project=test` achter het adres.

## Later misschien

- Importeren uit andere filmapps, zoals IMDb.
- Een reservelijst als de groep vol is.
- Een aankondiging op Start.
- Vragen in het Engels.
- Vooraf bioscoopbonnen kopen, zodat de server de winnaar zelf een code stuurt. Dan hoef jij niets meer te kopen, maar bestelt de winnaar zelf.
- Een bioscoop die de kaartjes geeft. Dat is commercieel, dus dan eerst een licentie van TMDB.

## Bronnen

- [Kansspelautoriteit: promotioneel kansspel](https://kansspelautoriteit.nl/zelf-kansspel-organiseren/promotioneel/): gratis meedoen, prijs vooraf bekendmaken, toestemming bij minderjarigen, extra eisen boven € 4.500.
- [Ondernemersplein: kansspel of loterij organiseren](https://ondernemersplein.overheid.nl/wetten-en-regels/kansspel-of-loterij-organiseren/). Deze pagina noemt een ander maximum (€ 10.000). Ook daar blijven we onder.
- [TaxLive: tv-quiz voor scholieren is kansspel](https://www.taxlive.nl/nl/documenten/vn-vandaag/tv-quiz-voor-scholieren-is-kansspel/) (2017, over kansspelbelasting).
- [Rendement: kansspelbelasting bij een WK-pool](https://www.rendement.nl/contact-belastingdienst/nieuws/kansspelbelasting-verschuldigd-bij-wk-voetbalpool.html) (juni 2026): pas boven € 449.
- [Apple: App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/), 5.3 (wedstrijden), 4.5.4 (meldingen) en 'Before You Submit' (toegang tot de hele app bij de keuring).
- [Capacitor: Local Notifications](https://capacitorjs.com/docs/apis/local-notifications).
- [Supabase: grenzen van Realtime](https://supabase.com/docs/guides/realtime/limits): 100 seintjes per seconde gratis, 2.500 met Pro.
- [NVPI: kerncijfers bioscopen 2025](https://cms.nvpi.nl/uploads/nvpi/files/new_files/1767697969_pb-bijlage-kerncijfers-2025.pdf): gemiddeld € 10,84 per kaartje.
