# De filmquiz live zetten

Het draaiboek van 'gebouwd' naar de eerste echte week. Wat de quiz doet, staat in [plan-quiz.md](plan-quiz.md). Hoe hij werkt, staat in [techniek.md](ontwerp/quiz/techniek.md).

Claude vraagt vóór elke stap met een 🔒 of het mag. Een ja geldt voor die ene stap.

| Stap | Wat | Wie | Stand |
| --- | --- | --- | --- |
| [1](#1-zelf-spelen-op-je-iphone) | Het voorbeeld spelen op je iPhone | Laurens | ✅ Ontwerp goedgekeurd op 28 december 2026, met het rode gordijn |
| [2](#2-het-pakket-voor-meldingen) | 🔒 Het pakket voor meldingen | Claude, daarna Laurens op zijn iPhone | 🟡 Geïnstalleerd op 28 december 2026; proberen op de iPhone moet nog |
| [3](#3-het-testproject) | 🔒 Alles op het testproject, en daar testen | Claude | ⬜ |
| [4](#4-een-week-in-twintig-minuten) | Een hele week in twintig minuten, met drie testaccounts | Samen | ⬜ |
| [5](#5-de-drukteproef) | 🔒 250 spelers tegelijk, over het echte internet | Claude | ⬜ |
| [6](#6-wat-er-klaar-moet-zijn) | Wat er klaar moet zijn vóór er anderen meedoen | Laurens | ⬜ |
| [7](#7-het-echte-project) | 🔒 Alles op het echte project, nog uit | Claude | ⬜ |
| [8](#8-de-generale-repetitie) | Eén gewone week met vrienden, zonder kaartjes | Samen | ⬜ |
| [9](#9-de-eerste-echte-week) | De eerste week met een prijs | Laurens | ⬜ |

## 1. Zelf spelen op je iPhone

```bash
npm run ios
```

Druk in Xcode op ▶. Ga dan naar Vrienden → Groepen. Bovenaan staat de kaart van de quiz. Dit is een voorbeeld met verzonnen spelers: met 'Volgende moment' spring je steeds naar het volgende deel van de week.

Loop hem één keer helemaal door, van opgeven tot en met de kaartjes in het gesprek met Fillem. Let vooral op:

- **Het gordijn.** Is het rood rustig genoeg als het beweegt?
- **Tien seconden.** Kun je een vraag lezen én rustig kiezen?
- **De teksten.** De spelregels staan achter een knop op de quizpagina. Lees ze echt: aan die regels zit je vast.

## 2. Het pakket voor meldingen

Zonder dit pakket doet de quiz alles, behalve meldingen sturen.

1. 🔒 `npm install @capacitor/local-notifications@^9.0.1`, en daarna `npm run ios`.
2. Zet op je iPhone in het voorbeeld 'Herinner me elke week' aan. iOS vraagt om toestemming. Na een halve minuut komt er één melding, om te zien hoe het werkt. Doe de app intussen dicht.
3. Kijk ook naar: tikken op een melding terwijl Fillem helemaal dicht is, een melding terwijl Fillem openstaat, het geluid, en of er na uitloggen niets meer komt.

## 3. Het testproject

Hier merkt niemand iets van. **Dit is allemaal gedaan op 26 december 2026:** de vijf migraties en drie functies staan erop, alle 1.985 databasetests slagen er en de Security Advisor gaf geen nieuwe waarschuwingen. De zeven vlaggen staan aan vanaf versie 13.35.

1. 🔒 Eerst kijken wat er meegaat (dat moeten er precies vijf zijn: 37 tot en met 41), dan pas erop zetten. Ook het kijken valt onder het akkoord: daarvoor maakt Supabase even een inlogrol aan in de database.

   ```bash
   npx supabase db push --remote=ozdkidllkamoddzpiedu --dry-run
   ```

   ```bash
   npx supabase db push --remote=ozdkidllkamoddzpiedu --yes
   ```

2. 🔒 De drie functies die veranderd zijn. `tmdb` hoort niet bij de quiz: die bewaart een lege lijst streamingdiensten niet meer.

   ```bash
   npx supabase functions deploy meldingen-mail ontdek-opruimen tmdb --remote=ozdkidllkamoddzpiedu --use-api --no-verify-jwt --yes
   ```

3. Alle databasetests, en daarna de Security Advisor. Er mogen geen nieuwe waarschuwingen bij komen.

   ```bash
   npm run db:test
   ```

4. 🔒 In `app_vlaggen` op het testproject aan: `vrienden`, `chat`, `groepen`, `melden`, `goud`, `quiz` en `quizBeheer`.

**Zo kijk je mee.** Start `npm run telefoon` en open op je Mac `http://localhost:5173/?project=test`. Je bent dan alleen in dat tabblad op het testproject. Met `?project=echt` ga je terug.

## 4. Een week in twintig minuten

1. Log in als beheerder. Open Instellingen, en tik bij 'Filmquiz' op 'Quiz beheren': zet de quiz aan, en zet voor de eerstvolgende week de films en alle 15 vragen klaar ([quizvragen-maken.md](quizvragen-maken.md)).
2. Log op andere toestellen of in andere browsers in met de testaccounts. Hebben ze nog geen 50 films, dan kan de grens zolang omlaag:

   ```bash
   npx supabase db query --remote=ozdkidllkamoddzpiedu --yes "insert into intern.instellingen (sleutel, waarde) values ('quiz_films', '1') on conflict (sleutel) do update set waarde = excluded.waarde"
   ```

3. Start de week. Het script vertelt bovenaan wat er elke minuut gebeurt.

   ```bash
   npx supabase db query --remote=ozdkidllkamoddzpiedu --yes -f tools/quiz-snelle-week.sql
   ```

4. Speel mee, en doe onderweg expres rare dingen: afmelden en weer opgeven, de app even dicht tijdens een vraag, het internet uit, op twee toestellen tegelijk.
5. Kijk na afloop als beheerder: schrap een vraag, haal iemand uit de uitslag en zet diegene terug. Klopt de top 5 daarna nog?
6. Vul als winnaar het kaartje in. Stuur als beheerder twee afbeeldingen. Kan een ander testaccount die echt niet openen?

Er staan steeds vijf weken klaar, dus dit kan een paar keer. Wie won, slaat de volgende over: precies zoals het hoort.

**Achteraf:** zet het minimum en de filmgrens terug.

```bash
npx supabase db query --remote=ozdkidllkamoddzpiedu --yes "delete from intern.instellingen where sleutel in ('quiz_minimum', 'quiz_films')"
```

## 5. De drukteproef

Op je Mac is dit al gelukt met 300 mensen tegelijk. Nu over het echte internet. Zet eerst een snelle week klaar en geef de testaccounts op. Elk account speelt dan op veel toestellen tegelijk.

```bash
KB_A_EMAIL=… KB_A_WW=… KB_B_EMAIL=… KB_B_WW=… node tools/rooktest/quizdruk.mjs --test --spelers=250
```

Goed is: iedereen ziet elke vraag, bijna iedereen binnen een seconde, en alle punten kloppen. Kijk daarna bij Supabase onder Reports of de database het rustig aankon.

## 6. Wat er klaar moet zijn

| Wat | Waarom |
| --- | --- |
| De echte Vrienden, chat, groepen en melden staan aan en zijn met vrienden getest | De quizgroep en het gesprek met de winnaar draaien erop. Zet hun vlaggen aan met in `waarde` minstens versie 13.36: daarin zit de quiz, en kan een beheerder iemand uit een groep halen. Een oudere app kent de quizgroep niet en noemt iedereen daarin 'Verwijderd account'. |
| Een antwoord van de Kansspelautoriteit | De mail staat klaar in [quiz-mail-kansspelautoriteit.md](quiz-mail-kansspelautoriteit.md) |
| De datum en het adres zijn ingevuld in `public/spelregels.html` | Er staan nu gele invulplekken. Ze horen er vóór de eerste speler in. |
| Het privacybeleid is nagelezen | Er staan nieuwe gegevens in: wie er meedoet, antwoorden, punten en het gesprek met Fillem |
| De server-backup draait op het echte project | Zie [plan-backup.md](plan-backup.md) |
| Supabase Pro op het echte project | Met een volle groep in de chat is het gratis pakket te klein. Voor de generale repetitie met een paar vrienden is het nog niet nodig. |
| Een betaald Apple-account, met Fillem in TestFlight of de App Store | Anders kan niemand anders hem op een iPhone zetten. Op tablet en laptop kan het zonder. |
| De quiz is opgegeven bij Apple | Lever je Fillem in met de quiz erin, zeg dan bij de leeftijdsvragen in App Store Connect dat er wedstrijden zijn ('Contests'): een quiz telt daar mee, en elke week is 'Frequent' ([uitleg van Apple](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions/)). Schrijf bij de notities voor de keuring dat de quiz op woensdagavond is, en dat je met 'Oefen met drie vragen' op de quizpagina altijd ziet hoe hij werkt. |

## 7. Het echte project

1. 🔒 Eerst weer kijken wat er meegaat. Let op: staan migratie 34 tot en met 36 er nog niet op, dan gaan die ook mee.

   ```bash
   npx supabase db push --remote=ksqfctahbxokhbykkuwu --dry-run
   ```

   ```bash
   npx supabase db push --remote=ksqfctahbxokhbykkuwu --yes
   ```

2. 🔒 De functies. `tmdb` mag ook eerder al, los van de quiz: dan blijft ook een oudere app niet meer hangen bij Streamingdiensten als TMDB een lege lijst geeft.

   ```bash
   npx supabase functions deploy meldingen-mail ontdek-opruimen tmdb --remote=ksqfctahbxokhbykkuwu --use-api --no-verify-jwt --yes
   ```

3. De Security Advisor. Tests draaien we hier niet.
4. 🔒 De vlaggen, een voor een, met in `waarde` de versie van de app waarin de quiz af is (13.35 of hoger). Zo gaat hij niet aan in een oudere app. Eerst `goud`, dan `quizBeheer`. `quiz` pas als er een week klaarstaat.

Tot hier merkt niemand iets: zonder `quiz_zet_aan` komt er geen week.

## 8. De generale repetitie

Eén hele gewone week, met vrienden, zonder prijs.

1. Zet in het beheerscherm 'Quiz aan' aan. Open dan de eerste week en zet daar 'Kaartjes' uit, voordat de groep opengaat.
2. Er zijn minstens vijf mensen nodig, met elk 50 films. Jij telt niet mee.
3. Zet de films en de vragen klaar en laat de week verder zijn gang gaan.

Het is gelukt als:

- alle meldingen op tijd kwamen, ook met Fillem dicht;
- niemand een vraag miste zonder dat zijn internet weg was;
- de punten en de top 5 kloppen;
- de groep op donderdagavond vanzelf dichtging.

## 9. De eerste echte week

'Kaartjes' staat bij elke nieuwe week vanzelf weer aan. Daarna volg je de lijst van [plan-quiz.md](plan-quiz.md#wat-jij-elke-week-doet). De app zegt steeds wat je moet doen, en je krijgt een mail als het nodig is.

Stuur je de kaartjes, stuur er dan ook een berichtje bij met de film, de dag, de tijd en de stoelen. Dat typ je in het gesprek met de winnaar, bij 'Schrijf als Fillem'. Wie de app laat voorlezen heeft niets aan een plaatje, en met weinig bereik komt je tekst eerder aan dan de foto.

## Als er iets misgaat

Bijna alles doe je in de app: Instellingen → 'Quiz beheren'. Staat er iets anders, dan staat dat erbij.

| Wat | Wat je doet |
| --- | --- |
| Een vraag is fout | De week → de vraag → 'Vraag schrappen'. Kan tot donderdag 12:00. |
| Iemand speelde vals | De week → de speler → 'Uitsluiten', met de reden erbij: die leest diegene ook. Kan ook na de uitslag nog. |
| De server lag eruit op woensdag | De week → 'Verzetten'. Iedereen begint dan opnieuw. De app zegt hoeveel nieuwe vragen er nodig zijn. |
| De groep loopt vol met nepaccounts | In het dashboard van Supabase, bij Authentication → Users, zie je wanneer een account is gemaakt. Haal je een nepaccount daar weg, dan is zijn plek meteen vrij. Kan aanmelden al niet meer, dan kun je de quiz afzeggen. |
| Deze week toch niet | De week → 'Deze week overslaan', of 'Quiz afzeggen' als er al mensen meedoen |
| De winnaar reageert niet | Na de laatste dag om in te vullen kun je de kaartjes doorgeven aan de volgende, of meer tijd geven. |
| De winnaar wil iets anders kiezen | De week → 'Laat opnieuw invullen' |
| Je wilt de spelregels, of de tijd per vraag veranderen | Alleen na de uitslag van donderdag, en voordat het opgeven zondag om 13.00 uur begint. Wie zich al opgaf, speelt anders nog met de oude tijden en mist de meeste vragen. Lever de nieuwe app dus eerder in bij Apple, en kies daar bij 'App Store Version Release' voor 'Manually release this version': dan komt hij pas uit als jij dat zegt ([uitleg van Apple](https://developer.apple.com/help/app-store-connect/manage-your-apps-availability/select-an-app-store-version-release-option)). Is de uitslag er, dan doe je het in deze volgorde: eerst de nieuwe app in de App Store ('Release This Version', dat kan een dag duren) en op de website. Is hij daar, dan op dezelfde dag de migratie. Het versienummer van de spelregels gaat in allebei één omhoog, ook als alleen de tijd per vraag verandert. Wie de app nog niet bijwerkte, kan zich dan niet opgeven: Fillem zegt dat hij eerst bijgewerkt moet worden. Alle anderen zetten het vinkje bij de spelregels opnieuw. |
| Een tijdje geen quiz | 'Quiz aan' uit. Een week die al loopt, loopt gewoon af. |
| De quiz maakt de app stuk | Vraag Claude om de vlag `quiz` op afstand uit te zetten. Dan ziet ook niemand meer een quiz die loopt, dus alleen als het echt moet. Wie al won, houdt zijn kaartje en zijn bioscoopkaartjes. |
