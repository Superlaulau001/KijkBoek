# Plan: klaar voor drukte en storingen

**Status (28 december 2026):** Laurens gaf akkoord om alles te bouwen. We bouwen en testen op de Mac; wat er op de servers moet, vragen we per keer. Per stap staat hieronder wat af is.

**Waarom:** Laurens gaf twee lijstjes: hoe je zorgt dat de server niet overbelast raakt als er veel mensen op de app zitten, en wat een goede backend verder nodig heeft. Dit plan zegt wat er al klopt, wat er mist, en in welke volgorde we dat oplossen.

## In het kort

- **De basis is goed.** De database heeft alle indexen die hij nodig heeft, de app haalt lijsten in stukken op, zwaar werk gaat via een wachtrij, en je eigen films werken ook zonder internet.
- **Het grootste gat is geen drukte maar pech.** Op het echte project is er nog geen backup, en gaat er iets stuk, dan hoort niemand het.
- **De grootste winst bij drukte is minder vragen.** Op één dag vroeg jouw iPhone 1.118 keer of er iets nieuws was, terwijl hij maar 14 keer iets opsloeg.
- **Het eerste dat bij veel mensen vastloopt, is een instelling:** er mogen nu maar 30 mails per uur uit, dus 30 nieuwe accounts per uur.

## Klopt het met de lijstjes?

### Tegen drukte

| Punt | Oordeel | Wat ik vond |
| --- | --- | --- |
| Snelle vragen met indexen | Goed | Supabase meldt op beide projecten geen enkele ontbrekende index. 'Is er iets nieuws in mijn films?' kost 0,1 tot 0,5 ms. Twee zware vragen kunnen lichter (stap 5). |
| Weinig verzoeken per scherm | **Deels** | Lijsten gaan per 20 tot 50, en films in bundels van 20. Maar **Groepen** doet tot 20 losse verzoeken (het N+1-probleem, stap 5), en één keer synchroniseren is er 6 (stap 8). |
| Caching | Goed | Filmgegevens worden op drie plekken onthouden: op het toestel, in de functie en in de database. Posters komen van het CDN van TMDB, en foto's op Ontdek blijven een jaar bewaard. |
| Verbindingen delen | Goed | De app praat nooit rechtstreeks met de database. Supabase deelt de verbindingen: nu zijn er 11 van de 60 in gebruik. |
| Zwaar werk op de achtergrond | Goed | Mails staan in een wachtrij. Opruimen en de backup gebeuren 's nachts. Geen enkele taak mislukte. |
| Meerdere servers | Goed voor nu | De functies onthouden niets over gebruikers, dus Supabase kan er zoveel starten als nodig. De database is één server: die maak je groter, niet meer. |
| Netjes falen | **Deels** | Elk verzoek heeft een tijdslimiet, opnieuw proberen gaat steeds rustiger, en chat en mail hebben een grens. Maar na een storing komen alle telefoons tegelijk terug (stap 6). |

### Algemeen

| Punt | Oordeel | Wat ik vond |
| --- | --- | --- |
| 1. Voorzichtig wijzigen | **Deels** | Er is een apart testproject, elke wijziging is een migratie, en er zijn ruim 2.100 databasetests. Maar 'blijft het werken met een oude app?' is nog geen afspraak en wordt nergens gecontroleerd. Alleen de website kun je met een knop terugzetten. Het echte project loopt 11 migraties achter (stap 4). |
| 2. Tegen een stootje kunnen | **Deels** | Films, cijfers en lijsten: helemaal goed, ook dubbel versturen kan geen kwaad. Vrienden en Chat: open je de app zonder verbinding, dan zie je alleen een melding. Een bericht dat nog niet weg is, verdwijnt als je de app afsluit (stap 7). |
| 3. Data beschermen | **Deels** | De database dwingt de regels zelf af en laat iedereen alleen bij zijn eigen gegevens. Daar zijn tests voor. **Maar het echte project heeft geen backup.** Op het testproject lukt hij elke nacht. Terugzetten op een server is nog nooit geoefend (stap 1). |
| 4. Problemen als eerste zien | **Mist** | Ik vond geen foutmeldingen, geen uptime-check en niets dat op trage vragen of volle limieten let. Supabase mailt volgens zijn eigen uitleg pas als je ergens overheen bent, niet als je er bijna bent (stap 2 en 3). |
| 5. Simpel houden | Goed | Vier beheerde diensten (Supabase, Cloudflare, Brevo en TMDB), en geen eigen servers. |

## Wat loopt het eerst vol?

Gerekend met de cijfers van Supabase en wat ik mat. De maandlimieten en de 500 MB gelden voor beide projecten samen: gaat het testproject eroverheen, dan kan ook het echte op slot.

| Wat | Nu (gratis) | Met Pro | Wat je merkt |
| --- | --- | --- | --- |
| Mails voor nieuwe accounts | 30 per uur, onze eigen instelling | Zelf te kiezen, bijvoorbeeld 200 | Nummer 31 krijgt dat uur geen mail |
| Filmgegevens ophalen | 500.000 keer per maand: 200 tot 500 mensen per dag | 2 miljoen: 850 tot 2.200 mensen per dag, daarna $ 2 per miljoen | Eerst een mail, en na een tijdje gaat het project op slot |
| Ruimte in de database | 500 MB: ruim 1.000 mensen met 300 films | 8 GB per project: ongeveer 20.000 mensen | Eerst een mail, en na een tijdje gaat het project op slot |
| Live-verbindingen (chat) | 200 tegelijk | 500 in de prijs, hoogstens 10.000 | In een open gesprek komen berichten om de 15 seconden, in plaats van meteen |
| Seintjes in de chat | 100 per seconde: 24 berichten per minuut als 250 leden van een groep de app open hebben | 2.500 per seconde: 600 berichten per minuut | De verbinding valt even weg en komt vanzelf terug |

## Het plan

| Stap | Wat | Akkoord nodig | Klaar als |
| --- | --- | --- | --- |
| | **A. Vóór de eerste andere tester** | | |
| 1 | **Backup afmaken** | Echte database, functies, geheimen, privacybeleid | Terugzetten is geoefend, en elke nacht staat er een kopie van het echte project |
| 2 | **Een wachter die jou mailt** | Migratie en een nieuwe functie | Zet je de testserver uit, dan heb je binnen een kwartier een mail |
| 3 | **Foutmeldingen uit de app** | Migratie, privacybeleid (keuze 1 is gemaakt) | Een fout op een testtelefoon staat dezelfde dag in de lijst |
| 4 | **Veilig wijzigen en terugdraaien** | Een kleine migratie, voor de extra kopie | Een migratie die een oude app zou breken, wordt tegengehouden |
| | **B. Vóór Vrienden, Chat en Groepen aangaan** | | |
| 5 | **Groepen en Activiteiten lichter** | Migratie | Groepen openen is 1 verzoek in plaats van 20 |
| 6 | **Rustig terugkomen na een storing** | Nee | In een proef komen 1.000 telefoons verspreid over 5 seconden terug |
| 7 | **Niets kwijt in de chat, nooit een leeg scherm** | Privacybeleid (keuze 2 is gemaakt) | App afsluiten zonder internet: je bericht gaat later alsnog weg |
| | **C. Vóór de lancering** | | |
| 8 | **Zuiniger synchroniseren** | Migratie | Minstens 80% minder verzoeken, en alle synctests nog goed |
| 9 | **Overstap naar Pro** | Keuze 3 en 4, geld en instellingen | De lijst hieronder is afgevinkt |
| 10 | **Belastingstest** | Testproject vullen | 1.000 mensen openen de app binnen een minuut: 95% van de antwoorden binnen een halve seconde, en geen fouten |

### 1. Backup afmaken

Dit staat al in [plan-backup.md](plan-backup.md), stap 3 tot en met 6. Wat er nog moet:

1. ✅ Eén nacht op het testproject expres laten mislukken, en kijken of de mail komt. Gelukt op 29 december.
2. Samen twee keer terugzetten op het testproject: verkeerde gegevens herstellen, en alles terug na 'alles weg'.
3. ✅ De functie `backup` daar opnieuw plaatsen, met de grens van 16 MB. Gedaan op 29 december.
4. Dan het echte project. De backup is migratie 34, en migraties gaan op volgorde: 34 tot en met 44 gaan dus samen. Dat is dezelfde vraag als over de profielfoto.

### 2. Een wachter die jou mailt

✅ **Gebouwd op 28 december** (migratie 49, functie `gezond`). Sinds 29 december op het testproject: hij zag meteen dat de backup van die nacht ontbrak. Nog niet op het echte project. Daarna maakt Laurens het account bij UptimeRobot, met drie adressen en elk om de vijf minuten:

1. `https://<project>.supabase.co/functions/v1/gezond`: de server en de database antwoorden.
2. `https://<project>.supabase.co/functions/v1/gezond/alles`: er is niets aan de hand. Open je dit adres in je browser, dan lees je in gewone taal wat er is.
3. De website.

Onze eigen mails lopen via dezelfde server. Ligt die plat, dan komt er dus ook geen mail. Daarom kijkt er iemand van buiten mee.

- **Een kleine functie `gezond`** met twee adressen. Het eerste zegt alleen of de server en de database antwoorden. Het tweede zegt 'goed', of wat er aan de hand is: de laatste backup is ouder dan 30 uur, een nachttaak mislukte, een mail wacht langer dan 2 uur, de database is voor meer dan 75% vol, filmgegevens zijn deze maand vaker opgehaald dan 75% van wat mag, of een vraag duurt gemiddeld langer dan een kwart seconde. Dataverkeer kan de database zelf niet zien: dat blijft een blik in het dashboard.
- **Waarom twee adressen:** 'bijna vol' kan weken duren. Stond dat op hetzelfde adres, dan zag je een echte storing in die tijd niet.
- **Een uptime-dienst** kijkt elke vijf minuten naar die twee adressen en naar de website, en mailt je als er iets mis is. UptimeRobot doet dat gratis. Er gaan geen gegevens van gebruikers naartoe.
- In [roadmap.md](roadmap.md) staat nog dat de mail van Supabase over limieten genoeg is. Dat klopt niet meer: die komt pas als je eroverheen bent.

### 3. Foutmeldingen uit de app

✅ **Gebouwd op 28 december** (migratie 48, `core/fouten.js`, vlag `fouten`). Tekst tussen aanhalingstekens, adressen en lange nummers gaan er in de app al uit, want daar kan een titel in staan. Een fout van vóór het inloggen gaat mee zodra iemand is ingelogd: wie er nooit in komt, telt dus niet mee. Bekijken kan met deze vraag aan de database (of vraag het Claude):

```sql
select melding, plek, scherm, versie, sum(aantal) as hoe_vaak, max(dag) as laatst from intern.fouten group by 1, 2, 3, 4 order by hoe_vaak desc limit 30;
```

Gaat er nu iets mis op een telefoon, dan weet alleen die persoon het. Nodig is een klein bestand `core/fouten` dat opvangt wat er misgaat.

- Wat er weggaat: de foutmelding, de versie van de app, het scherm en het soort toestel. Geen naam, geen account en geen filmtitels.
- De server telt per dag en per versie hoe vaak een fout voorkomt, en gooit alles na 30 dagen weg.
- Staat een nieuwe fout er vaak in, dan ziet de wachter van stap 2 dat ook.
- Crashes van de iOS-app zelf laat Apple gratis zien in Xcode, van mensen die dat delen.

### 4. Veilig wijzigen en terugdraaien

✅ **Gebouwd op 28 december** ([veilig-wijzigen.md](veilig-wijzigen.md), migratie 45). Migratie 45 staat sinds 29 december op het testproject. Nog te doen: migratie 45 op het echte project, één keer een functie terugzetten op het testproject, en bij de eerste App Store-versie het contract bewaren.

- **De afspraak vastleggen** uit [plan-website.md](plan-website.md): eerst komt het nieuwe erbij, en het oude gaat pas weg als `min_versie` omhoog is en er acht weken voorbij zijn.
- **Dat automatisch controleren.** `npm run regels` houdt een migratie tegen die iets weghaalt of hernoemt, tenzij erbij staat vanaf welke app-versie het niet meer nodig is.
- **Bij elke App Store-versie bewaren wat hij van de server vraagt.** Een test kijkt dan of dat na elke nieuwe migratie nog bestaat.
- **`npm run serverstand`:** laat per project zien welke migraties en functies achterlopen op de code. Dat merkt nu niemand.
- **Een extra kopie vlak voor elke migratie** op het echte project.
- **Een draaiboek voor terugdraaien:**

| Onderdeel | Zo ga je terug | Nu |
| --- | --- | --- |
| Website | Knop bij Cloudflare, tot honderd versies terug | Staat in [website/README.md](../website/README.md) |
| Een functie in de app | Vlag op afstand uit. De noodknoppen werken meteen, de rest bij de volgende start | Werkt al |
| De iOS-app | Kan niet. Alleen een nieuwe versie, en die moet eerst langs Apple | Daarom zijn de vlaggen er |
| Functies van Supabase | De vorige versie uit git opnieuw plaatsen | Nog niet opgeschreven of geoefend |
| Database | Niet terug, maar een nieuwe migratie die het herstelt | Daarom twee stappen en een extra kopie |

### 5. Groepen en Activiteiten lichter

✅ **Gebouwd op 28 december** (migratie 46). Gemeten met 17 groepen: één vraag van 29 ms in plaats van 17 vragen. Migratie 46 staat sinds 29 december op het testproject. Nog te doen: het echte project. Tot die tijd haalt de app het op de oude manier op.

Eén migratie. Ik heb alle drie de vragen al op de Mac nagemaakt en gemeten:

| Wat | Nu | Straks |
| --- | --- | --- |
| **Groepen openen** (17 groepen). Per groep gaat er een verzoek uit, en dat haalt van elk lid de laatste film op. De kaart toont er maar één. | 17 verzoeken, 209 KB | 1 verzoek, 3 KB |
| **Activiteiten met 200 vrienden.** De database zoekt nu bij duizenden regels de film op, en gooit daarna alles op 30 na weg. Beter: eerst de 30 kiezen, dan pas opzoeken. | 38 ms | 17 ms, precies hetzelfde antwoord |
| **De gesprekkenlijst met heel veel ongelezen berichten.** De app toont nooit meer dan '99+', dus tellen tot 100 is genoeg. | 26 ms | 14 ms |

Waar: `intern.activiteit_uit`, `intern.gesprekken`, een nieuwe vraag voor de laatste film per groep, en `features/groepen/echt-bron.js`.

### 6. Rustig terugkomen na een storing

✅ **Gebouwd op 28 december.** Elke telefoon wacht na een storing een ander stukje langer, tot anderhalf keer zo lang. Hier is niets op de server voor nodig: het gaat mee met de volgende versie.

Valt de server even weg, dan proberen alle telefoons de live-verbinding na precies 1, 2, 5 en 10 seconden opnieuw, en daarna haalt elke telefoon meteen zijn gesprekken op. Met duizend telefoons is dat elke keer een golf, en die kan de server meteen weer omver duwen.

- Overal een beetje toeval in de wachttijd. De quiz doet dat al (`features/quiz/echt.js`).
- Waar: `core/geduld.js`, `core/store/planner.js`, `core/gedeeld/live.js`, `core/tmdb/meta.js`, en `reconnectAfterMs` van supabase-js.
- `werkBij` in `features/chat/logic.js` spreidt nu alleen als je in een grote groep zit. Dat moet voor iedereen gelden.

### 7. Niets kwijt in de chat, nooit een leeg scherm

✅ **Gebouwd op 28 december** (13.48, `core/gedeeld/bewaard.js`). Een bericht van meer dan een dag oud gaat niet vanzelf alsnog weg: 'ik ben er over tien minuten' moet niet dagen later aankomen. Dan staat er 'Niet verstuurd' en kies je zelf. Het privacybeleid is bijgewerkt.

- **Berichten die nog niet weg zijn** op het toestel bewaren en later versturen. Dubbel kan niet: elk bericht heeft al een vast nummer, en de server herkent het.
- **De laatst bekende vrienden, gesprekken en activiteiten** op het toestel bewaren, zoals Ontdek al doet (`core/gedeeld/ontdek.js`). Zonder verbinding zie je dan de lijst van de vorige keer, met erbij dat hij niet is bijgewerkt.
- Bij uitloggen gaat alles van het toestel.

### 8. Zuiniger synchroniseren

✅ **Gebouwd op 28 december** (migratie 47, `sync_stand`). Is er niets nieuws, dan is het nu één vraag in plaats van zes, en binnen een minuut na de vorige ronde geen enkele. De vlaggen gaan er niet in mee: de noodknop moet ook werken als het synchroniseren stuk is. Staat de migratie nog niet op de server, dan doet de app het op de oude manier.

Gemeten over 24 uur op het echte project, met alleen jouw iPhone: 1.701 verzoeken, waarvan 1.118 om te vragen of er iets nieuws was. De app doet dat elke keer dat hij naar voren komt, ook na het Bedieningspaneel: 57% van de rondes begon binnen een minuut na de vorige. Eén gebruiker is geen probleem. Openen duizend mensen de app binnen een minuut, dan zijn het nu ongeveer 150 verzoeken per seconde, en straks 17 tot 35.

- **Eén vraag in plaats van zes:** 'is er iets nieuws?' geeft in één keer de laatste wijziging van films, kijkbeurten, lijsten en voorkeuren, en meteen de vlaggen. Dat kost de database op de Mac 0,15 ms. Alleen wat nieuw is, wordt opgehaald.
- **Minstens een minuut tussen twee rondes,** behalve als er iets te versturen is.
- **Let op:** de app kijkt nu altijd vijf minuten terug, voor een wijziging die op de server net later klaar was. Dat moet zo blijven. Sla een ronde dus alleen over als de tabel al `rustig` is (`core/store/sync.js`), anders kan een film van je andere toestel wegblijven.
- Dit is de gevoeligste code van de app. Daarom een eigen stap, met de synctests en de rooktest erbij. Het moet in de eerste App Store-versie zitten, want oude versies blijven op de oude manier vragen.

### 9. Overstap naar Pro

✅ **Voorbereid op 28 december:** het draaiboek staat in [naar-pro.md](naar-pro.md), en de rem per account zit in de code. De overstap zelf doen we vlak voor de lancering.

- [ ] Supabase Pro en Brevo Standard. Twee projecten op Pro kosten $ 35 per maand (zonder btw) in plaats van $ 25. Zet je het testproject in een eigen gratis organisatie, dan blijft het $ 25, en kan het testproject het echte ook niet meer op slot zetten.
- [ ] Het echte project zelf van de maat Nano naar Micro zetten. Dat gaat niet vanzelf, kost niets extra en duurt een paar minuten.
- [ ] Mails per uur van 30 naar 200 (`email_sent` in `supabase/config.jsonc`).
- [ ] Meer nieuwe accounts per internetadres dan 30 per vijf minuten. Op een school of bij een mobiele aanbieder delen veel mensen één adres.
- [ ] 'Leaked password protection' aan.
- [ ] Realtime alleen met privékanalen (staat al in [plan-fase1-vervolg.md](plan-fase1-vervolg.md), deel D).
- [x] Een rem per gebruiker op de functie `tmdb`. Gebouwd, sinds 29 december op het testproject.
- [ ] Kijken of er elke dag een backup van Supabase bij komt.

### 10. Belastingstest

✅ **Script gemaakt op 28 december:** `tools/rooktest/drukte.mjs`. Op deze Mac werkt het. Eén keer de app openen, Vrienden en Groepen bekijken en een gesprek openen kost 7 verzoeken. Tegen het testproject draaien we het pas na de overstap ([naar-pro.md](naar-pro.md), stap 6).

- Een script zoals de drukteproef van de quiz (`tools/rooktest/quizdruk.mjs`), dus zonder nieuw pakket: app openen, synchroniseren, Vrienden en Groepen openen, chatten.
- Pas na de overstap, met het testproject even groot als het echte. Een gratis project heeft maar de helft van het geheugen, en 1.000 mensen met 500 films vullen samen al ongeveer 500 MB.
- Uit de uitkomst volgt of Micro genoeg is, of dat Small nodig is (ongeveer $ 5 per maand extra). Groter maken kan altijd, met een paar minuten storing.
- De proef van de quiz over het echte internet hoort hierbij ([quiz-live.md](quiz-live.md), stap 5).

## Keuzes voor Laurens

| | Keuze | Mijn advies |
| --- | --- | --- |
| 1 | **Foutmeldingen: een eigen lijstje of Sentry?** | ✅ **Besloten op 28 december: een eigen lijstje.** Geen extra bedrijf dat gegevens krijgt, geen extra pakket in de app, en het past bij 'geen tracking'. Sentry laat meer zien en kan in de EU, maar moet dan in het privacybeleid. |
| 2 | **Niet-verstuurde berichten bewaren op het toestel?** | ✅ **Besloten op 28 december: ja, bewaren** tot ze verstuurd zijn of je uitlogt. In [grote-controle.md](grote-controle.md) staat nog dat ze bewust weg zijn als je de app afsluit. Dat passen we aan zodra stap 7 gebouwd is. |
| 3 | **De kostenrem van Supabase (spend cap)?** | Aan laten bij de start: geen onverwachte rekening. Zegt de wachter dat je boven de 75% komt, dan zet je hem uit. |
| 4 | **Het testproject in een eigen gratis organisatie?** | Ja, en dat mag ook nu al. Voor de belastingstest zet je het een paar dagen bij het betaalde project. Dat kost per uur, dus hooguit een paar dollar. Ruim de testgegevens op voordat het teruggaat. |

Bij 3 en 4 geldt mijn advies, tenzij jij iets anders zegt.

## Wat alleen jij kunt doen

1. ✅ Kijken of de eerste kopie van het testproject bij Cloudflare weg is. Gedaan op 28 december: het opruimen werkt.
2. De backupsleutel op een tweede plek leggen, en het terugzetten zelf starten.
3. Een gratis account maken bij de uptime-dienst. Ik geef je de drie adressen.
4. De overstap naar Pro en Brevo Standard, en de schakelaars in het dashboard.

## Bewust niet

- **Het antwoord voor Ontdek klaarzetten.** Dit leek de zwaarste vraag van het echte project, gemiddeld 52 ms. Maar dat komt vrijwel zeker doordat bijna elke vraag nu een verse verbinding krijgt: op het testproject kostte de eerste keer 44 ms, en daarna 1 ms. Met meer gebruikers wordt dit vanzelf sneller.
- **De profielfoto uit de database.** Hij is maar 20 tot 50 KB en alleen voor je eigen toestellen. Mogen vrienden hem straks zien, dan verhuist hij naar de opslag ([later.md](later.md)).
- **Het opruimen van de filmcache.** Nagespeeld: hij blijft netjes onder zijn grens.
- **Extra servers, een aparte wachtrijdienst of een kopie van de database om uit te lezen.** Dat is pas iets voor veel meer mensen, en elk los onderdeel kan ook stuk.
- **Een puzzeltje bij het aanmelden (captcha).** Pas als er echt bots komen.

## Hoe ik dit heb gemeten

- **Echt project:** alleen gelezen. Logboeken van 24 uur, `pg_stat_statements`, en de adviezen van Supabase.
- **Testproject:** alleen gelezen. 207 accounts, 59.400 films en bijna 6.000 berichten.
- **Op de Mac:** alle 44 migraties in een lege Postgres, met 300 tot 1.000 verzonnen mensen, 300.000 films en groepen tot 250 leden. Dat is Postgres 19 in plaats van 17, dus de milliseconden zijn op de server anders. Het gaat om het verschil tussen nu en straks.
- **Niet nagekeken:** instellingen die alleen in de dashboards staan, en of er buiten het project al iets op de server let. Hoeveel mensen het tegelijk aankan, weten we pas na stap 10.

## Bronnen

- Supabase: [grenzen van Realtime](https://supabase.com/docs/guides/realtime/limits), [prijs van Realtime](https://supabase.com/docs/guides/realtime/pricing), [prijs van functies](https://supabase.com/docs/guides/functions/pricing), [ruimte in de database](https://supabase.com/docs/guides/platform/database-size), [wat er gebeurt als je over een limiet gaat](https://supabase.com/docs/guides/platform/billing-faq), [maten van de server](https://supabase.com/docs/guides/platform/compute-and-disk) en [hun prijzen](https://supabase.com/docs/guides/platform/manage-your-usage/compute), [een project verhuizen](https://supabase.com/docs/guides/platform/project-transfer/requirements)
- Uptime: [gratis pakket van UptimeRobot](https://uptimerobot.com/free-uptime-monitoring/) en [hun voorwaarden](https://uptimerobot.com/terms)
- Sentry: [prijzen](https://sentry.io/pricing/), [opslag in Duitsland](https://docs.sentry.io/changelog/data-storage-location-in-germany-is-generally-available/)
