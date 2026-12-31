# Plan: elke nacht een backup van de server

**Status (24 december 2026):** stap 1 is af, en stap 2 ook zodra de sleutel op een tweede plek ligt. Stap 3 loopt: op het testproject staat alles erop, en de eerste echte kopie is daar gelukt. Op het echte project is nog niets veranderd, dus **daar is nu nog geen backup**. Wat er in stap 3 nog moet, staat onder de tabel bij 'Bouwen, in stappen'.

**Waarom:** het gratis pakket van Supabase maakt geen backups. Gaat er nu iets stuk, dan is er niets om terug te zetten. Films en cijfers staan ook nog op ieders telefoon. Accounts, profielen, vriendschappen, chats en groepen staan alléén op de server.

**Al besloten:** Laurens koos op 24 december voor een eigen kopie, elke nacht, gratis ([grote-controle.md](grote-controle.md), keuze 10), en om hem door Supabase te laten maken in plaats van door GitHub. Hij moet er zijn vóór de eerste andere tester. Bij de lancering komt Supabase Pro erbij, dat zelf ook backups maakt: zie 'Straks met Supabase Pro'.

## In het kort

- Elke nacht maakt de server een kopie van alle accounts en gegevens.
- De kopie gaat op slot vóórdat hij de server verlaat. Alleen jij hebt de sleutel om hem te openen.
- Hij staat bij Cloudflare, in de EU, en gaat na 28 dagen vanzelf weg. Wie bij onze server inbreekt, kan hem niet wissen of vervangen.
- Gaat er iets mis, dan komt er een mail.
- Het kost niets, en elke nacht gaat het vanzelf. Vooraf is er wat in te stellen, en we oefenen het terugzetten één keer.

## Waarom Supabase de kopie maakt, en niet GitHub

Eerst zou GitHub het doen. Bij het uitzoeken bleek dat minder goed te passen.

| | Supabase doet het zelf (gekozen) | GitHub doet het |
| --- | --- | --- |
| Waar staan de gegevens even leesbaar? | Alleen waar ze nu ook staan: Frankfurt | Op een computer van GitHub. In welk land zegt GitHub niet, en je kunt het niet kiezen. |
| Wachtwoord van de database | Blijft bij Supabase | Moet ook bij GitHub staan |
| Privacybeleid | Cloudflare aanpassen | Cloudflare aanpassen, en GitHub erbij. Ik kon niet vinden of hun verwerkersovereenkomst ook voor een gratis account geldt. |
| Komt hij elke nacht? | Zelfde soort geplande taak als de zeven die er al draaien | Kan bij drukte een nacht overslaan |
| Nadeel | Eigen code in plaats van het standaardprogramma `pg_dump`. Daarom is er een proef die de hele keten naloopt: `tools/backup-proef.mjs`. | Een apart, besloten project erbij. Dit project is openbaar: dan zijn de logboeken dat ook, en stopt een geplande taak na 60 dagen zonder activiteit. |

## Zo gaat het, elke nacht

1. Om 04:10 UTC belt de database de backupfunctie. Dat is 's winters 05:10 en 's zomers 06:10 bij ons, na het opruimen van die nacht.
2. De functie vraagt aan de database of er vannacht al een kopie is. Zo ja, dan doet hij niets. Het maakt dus niet uit wie hem belt, of hoe vaak.
3. Hij leest alles in één momentopname. Wat mensen op dat moment doen, komt er niet half in. Wie intussen een tabel wil verbouwen, moet even wachten. De app merkt daar niets van.
4. Hij telt alles na, pakt het in en doet het op slot.
5. Hij zet de kopie bij Cloudflare, haalt hem weer op en vergelijkt. Ook kijkt de database of er niet veel minder accounts of films in zitten dan er op de server staan. Pas als dat klopt, telt de nacht als gelukt.
6. Mislukt het, dan probeert hij het om 05:10 en 06:10 UTC opnieuw. Lukt het dan nog niet, dan krijg je 's ochtends een mail.

## Wat erin zit

**Wel:** accounts (met versleutelde wachtwoorden), films, kijkbeurten, lijsten, voorkeuren, profielen, vriendschappen, blokkades, gesprekken, groepen, meldingen, schorsingen en alles van Ontdek behalve de foto's. Een nieuwe tabel gaat vanzelf mee: alleen wat op een korte lijst staat, blijft eruit. Zo kunnen we er geen vergeten.

**Niet:**

| Wat | Waarom niet |
| --- | --- |
| Filmgegevens van TMDB | Haalt de server zelf weer op, en we mogen ze niet onbeperkt bewaren |
| Wie er is ingelogd | Na het terugzetten logt iedereen één keer opnieuw in. De films blijven intussen op de telefoon staan. |
| Tellers van vandaag en logboeken | Na een dag niets meer waard |
| Het adres van het project | Anders belt een nieuw project 's nachts het oude. Het terugzetscript vult het nieuwe adres in. |
| Of de filmquiz aan staat, en hoeveel aanmeldingen en films er nodig zijn | Een nieuw project begint zonder quiz. Zo gaat er niet per ongeluk een groep open terwijl je nog aan het herstellen bent. Je zet hem weer aan in het beheerscherm. |
| Welke kopieën er zijn, en waarover al gemaild is | Hoort bij de server zelf. In een nieuw project begint dat opnieuw. |
| Foto's van makers | Die staan niet in de database. Bewaar de originelen. |
| De opbouw van de database en de functies | Staan al in git |

## De sleutel

Er zijn twee sleutels. Met de ene gaat een kopie op slot, met de andere gaat hij open. Alleen de eerste staat op de server. De tweede heb alleen jij.

- **Maken:** `node tools/backup-terug.mjs sleutel`. De sleutel komt alleen op je klembord, niet op het scherm en niet op de schijf. Je bewaart hem en plakt hem één keer terug. Pas als hij past, krijg je de andere helft voor de server.
- **Bewaar hem op twee plekken**, bijvoorbeeld in je wachtwoordbeheerder en op papier. Na `PQ-1` komen de letters O, I en B en het cijfer 1 niet voor: een rondje is dus altijd een nul.
- **Kwijt is kwijt.** Dan kan niemand de kopieën nog openen, ik ook niet.
- **Nooit in een chat plakken, en nooit in dit project zetten.**
- **Kijk na of hij past.** De server kan dat niet, want die heeft jouw sleutel niet. Doe het bij de eerste kopie van het échte project, en daarna elk jaar: `node tools/backup-terug.mjs kijk <bestand>`. De mail zegt wanneer.

Cloudflare versleutelt zelf ook, maar heeft daar zelf de sleutel van. Met een eigen slot heeft iemand die in het Cloudflare-account komt nog niets.

## Wat er mis kan gaan, en hoe je het merkt

| Wat | Wat er dan gebeurt |
| --- | --- |
| Een nacht mislukt | Twee nieuwe pogingen, daarna een mail. Daarin staat ook hoe lang de laatste goede kopie er nog is. |
| De kopie is bijna leeg, terwijl alles nog op de server staat | Die telt niet. Hij probeert het opnieuw, en lukt dat ook niet, dan komt er een mail. |
| De backupfunctie start helemaal niet | De mail komt van een andere functie, die elke ochtend kijkt of er een verse kopie is |
| De maildienst ligt eruit | De mail blijft klaarstaan tot hij echt weg is, ook als dat dagen duurt |
| Ook de nachttaken of de mail zijn stuk | Op de 1e van de maand komt er een mail dat alles goed gaat. Blijft die uit, dan is er iets mis. |
| Er zijn ineens veel minder accounts of films dan de nacht ervoor | De kopie wordt gewoon gemaakt, en er komt een mail. Je kunt nog vier weken terug. |
| Iemand breekt in bij Supabase, of het project wordt verwijderd | De kopieën bij Cloudflare blijven staan. De eigen backups van Supabase verdwijnen samen met het project, dus ook na de lancering blijft onze kopie nuttig. |
| Iemand breekt in bij Cloudflare | Die kan de kopieën niet lezen, maar als beheerder wel weggooien. De database zelf is er dan nog. |
| Je sleutel past niet | Dat merkt niemand vanzelf. Daarom kijk je het zelf na: zie 'De sleutel'. |
| De sleutel lekt | Iemand heeft er pas iets aan als hij ook bij Cloudflare kan. Toch meteen een nieuwe maken. De oude kopieën zijn binnen 30 dagen weg. |

Staat inloggen in twee stappen nog niet aan bij Supabase, Cloudflare en GitHub? Doe dat dan eerst. Het is de beste bescherming tegen de twee inbraken hierboven.

## Terugzetten

| Wat is er aan de hand? | Wat we doen | Opdracht |
| --- | --- | --- |
| **Een stukje is weg**, zoals de lijsten van één persoon, **of er staan verkeerde gegevens in** | De kopie náást de echte tabellen zetten, kijken, en alleen dat stukje terughalen. De telefoons halen het daarna vanzelf op. De opdrachten staan in [terugzetten.md](terugzetten.md), 'Een deel herstellen'. | `ernaast`, en daarna `weg` |
| **De database is leeg of kapot**, maar het project bestaat nog | Het draaiboek in [terugzetten.md](terugzetten.md), met onze kopie in plaats van de knop van Supabase. Nooit bij verkeerde gegevens: een telefoon die ze al ophaalde, stuurt ze daarna weer op. | `alles` |
| **Het hele project is weg** | Een nieuw project maken, de database opbouwen uit git en de kopie erin zetten. Het adres is dan nieuw. De website kan meteen om, de iPhone-app pas na een nieuwe versie in de App Store, en dat kan dagen duren. Tot die tijd werkt de app met wat er op de telefoon staat. | `nieuw` |

Alles gaat met één script: `node tools/backup-terug.mjs <opdracht> <bestand>`. Met `kijk` zie je alleen of een kopie heel is en wat erin zit.

Het script laat eerst zien welk project het is, van welk project de kopie is, hoeveel accounts er nu op staan en hoeveel er in de kopie zitten. Pas als je de code van dat project overtypt, doet het iets. Een halve, beschadigde of vreemde kopie weigert het, en ook een van een ander project. Gaat er halverwege iets mis, dan verandert er niets.

Wat er na de kopie gebeurde, zit er niet in. Met de laatste kopie is dat hooguit een dag. Films en cijfers van die dag sturen de telefoons zelf opnieuw. Berichten en vriendschappen van die dag zijn weg.

**Wie na de kopie zijn account verwijderde, staat er dan weer in.** Het draaiboek haalt die accounts opnieuw weg. Is het hele project weg, dan kunnen we niet meer nazoeken wie dat waren. Dat gaat om hooguit een dag, maar het is een gat dat je moet kennen.

**Een nieuw project heeft zelf nog geen backup.** Daar moeten ook de functies `backup` en `meldingen-mail` op, met hun geheimen. Het script zegt dat aan het eind. De ochtend erna hoort er dan een mail te komen dat de eerste backup gelukt is.

### Terugzetten zonder ons script

De kopie is gewone SQL. Doet ons script het ooit niet meer, dan kan het ook met drie losse programma's. Dit is voor een nieuw project waar de migraties al op staan. Zet je sleutel zolang in `sleutel.txt`, buiten deze map.

```bash
age -d -i sleutel.txt fillem-….sql.gz.age | gunzip > kopie.sql
```

```bash
tail -n 1 kopie.sql
```

```bash
psql "<verbinding>" -1 -v ON_ERROR_STOP=1 -c 'truncate intern.woordfilter, public.app_vlaggen' -f kopie.sql
```

Na de tweede opdracht moet je een regel zien die begint met `-- einde`. Zo niet, dan is de kopie niet compleet: stop dan. De `truncate` maakt de twee tabellen leeg die de migraties zelf al vullen. In `kopie.sql` staat alles leesbaar, dus gooi hem daarna weg, samen met `sleutel.txt`.

## Privacybeleid

Jij wilde hiervoor niets in het privacybeleid. Dat kan niet zodra er gegevens van anderen in de kopie staan. Er staat nu: "Je films, cijfers en berichten in de app staan niet bij Cloudflare." Dat klopt dan niet meer, ook al kan Cloudflare ze niet lezen.

**Nieuw, onder 'Server en database':**

> **Reservekopie:** Cloudflare (Verenigde Staten), opgeslagen in de EU. Elke nacht maken we een kopie van de database, voor als er iets stukgaat. We versleutelen hem voordat hij naar Cloudflare gaat, zodat Cloudflare hem niet kan lezen. Binnen 30 dagen gaat hij vanzelf weg.

> **Backup copy:** Cloudflare (United States), stored in the EU. Every night we make a copy of the database, in case something breaks. We encrypt it before it goes to Cloudflare, so Cloudflare cannot read it. It is deleted automatically within 30 days.

**In plaats van de laatste zin bij 'Website en mail aan ons':**

> Je films, cijfers en berichten in de app komen alleen bij Cloudflare in die versleutelde reservekopie.

> Your films, ratings and messages in the app only reach Cloudflare in that encrypted backup copy.

De belofte dat de gegevens van een verwijderd account binnen 30 dagen ook uit de backups zijn, klopt met 28 dagen bewaren: Cloudflare ruimt meestal binnen een dag op.

## Kosten en grenzen

- **€ 0.** Cloudflare rekent pas vanaf 10 GB. Wel moet je de opslag eerst 'afrekenen' voor € 0. Reken erop dat Cloudflare dan een betaalmethode vraagt.
- **Nu:** één account, nog geen 0,1 MB per nacht.
- **Met 200 mensen** die elk 300 films hebben: 12 MB per nacht, en 0,3 GB voor alle nachten samen. Gemeten op het testproject.
- **Tot ongeveer 500 van zulke mensen** past alles in één keer. Een functie van Supabase mag 2 seconden rekenen en 256 MB geheugen gebruiken. Met 200 mensen kost het 0,7 seconde. Vanaf 16 MB, ongeveer 275 van zulke mensen, komt er een mail, en dan splitsen we hem in delen. Tegen die tijd maakt Supabase Pro ook zelf backups.

## Straks met Supabase Pro

Bij de lancering gaat het echte project naar Supabase Pro. Dan maakt Supabase zelf ook elke dag een backup. Tot die tijd is onze kopie de enige.

| | Backup van Supabase Pro | Onze kopie |
| --- | --- | --- |
| Hoe ver terug? | 7 dagen | 28 dagen |
| Alles terugzetten | Met een knop in het dashboard | Met ons script |
| Een stukje terughalen | Via een tijdelijk tweede project | Met `ernaast` |
| Het hele project is weg | Dan is deze ook weg | Staat nog bij Cloudflare |

- **We houden ze allebei.** Is alles stuk, dan nemen we eerst de knop van Supabase. Onze kopie is er voor een stukje, voor een fout van meer dan een week geleden, en voor als het project weg is.
- **Er hoeft niets omgebouwd te worden.** Ook met Pro mag een functie maar 2 seconden rekenen, dus de grens hierboven blijft gelden. Zette je eerst met de knop een oudere stand terug, dan kent de server onze nieuwere kopieën niet meer. Ons script vraagt dan om `--toch`.
- **Kijk na de overstap één keer** of er bij **Database → Backups** elke dag een nieuwe bij komt.

## Wat jij doet

Eén keer, en ik zeg bij elke stap waar je moet klikken:

1. Bij Cloudflare de opslag (R2) aanzetten en er twee plekken maken: `fillem-backup` voor het echte project en `fillem-backup-test` voor het testproject. Kies bij allebei onder **Location** voor **Specify jurisdiction** en dan de EU. Een gebied uit de gewone lijst is alleen een voorkeur, en je kunt het daarna niet meer veranderen.
2. Op allebei twee regels zetten. Kopieën gaan na 28 dagen vanzelf weg, en tot 27 dagen zijn ze niet te wissen of te vervangen, ook niet door onze eigen server. Op de testplek is dat 3 en 2 dagen: dan zien we snel of het echt werkt.
3. Twee kleine programma's installeren met Homebrew (`age` en `libpq`), de sleutel maken (zie 'De sleutel') en hem opbergen.
4. Samen het terugzetten oefenen op het testproject.
5. Nakijken of je sleutel past op de eerste kopie van het échte project. Het testproject heeft zijn eigen instellingen, dus een geslaagde oefening zegt daar niets over.

**Daarna één keer per jaar:** nakijken of je sleutel nog past, en het terugzetten nog eens oefenen. De mail van december herinnert je eraan. Dat kan niet automatisch: dan zou de sleutel op een server moeten staan, en juist dat willen we niet.

## Bouwen, in stappen

| Stap | Wat | Akkoord nodig | Klaar als |
| --- | --- | --- | --- |
| 1 | ✅ **Bouwen op de Mac:** de functie, migratie 34, de mail, het script om terug te zetten, en tests. Onderweg gevonden: de herinnering over open meldingen kon op de server niet weg. Opgelost in migratie 35. | Gegeven op 24 december, ook voor drie pakketten: `postgres`, `age-encryption` en `aws4fetch`. Alleen in deze functie, niet in de app. | Af op 24 december: zie 'Wat er al getest is' |
| 2 | **Klaarzetten:** punt 1 tot en met 3 van 'Wat jij doet'. De twee plekken met hun regels staan er sinds 24 december, en de sleutel is gemaakt en nagekeken. | — | De sleutel ligt op twee plekken |
| 3 | **Testproject.** Loopt sinds 24 december: migratie 34 en 35, de functies `backup` en `meldingen-mail` en de geheimen staan erop, en de eerste kopie is gelukt. Het heet daar 'Fillem test' (`APP_NAAM`): dan zie je aan een mail van welk project hij komt. De eerste keer bellen we de functie met de hand, mét de header `x-region: eu-central-1`: anders weigert hij. | Gegeven op 24 december | Er staat een paar nachten achter elkaar een goede kopie, een kopie is niet te wissen en gaat na drie dagen vanzelf weg, een nacht die we expres laten mislukken geeft een mail, en de herinnering over een open melding komt aan |
| 4 | **Oefenen:** gegevens op het testproject stukmaken en terugzetten met de bewaarde sleutel. Daarbij ook de rekentijd meten met 200 verzonnen mensen. | Het terugzetten zelf | Alles is precies gelijk, en een testaccount kan inloggen |
| 5 | **Echt project**, samen met het privacybeleid (nl + en) | Gegeven op 28 december 2026, voor migratie, functies, geheimen en tekst. Pas doen als stap 3 en 4 goed gingen. | De eerste kopie staat er, je sleutel past erop, en de Security Advisor meldt niets nieuws |
| 6 | **Docs bijwerken:** het draaiboek met onze eigen kopie erin | — | [terugzetten.md](terugzetten.md) klopt met wat we oefenden, en ARCHITECTURE, GLOSSARY en de stand van de code ook |

**Wat er in stap 3 nog moet:**

1. In de nacht van 25 december belt de database de functie voor het eerst zelf. In de ochtend komen er dan twee mails. Rond 08:00 'Fillem test: kijk even naar de backup van 24 december 2026', want door de 200 verzonnen mensen is die groter dan 8 MB, de grens die nu nog op het testproject staat. En rond 09:00 'Fillem test: de backups gaan goed'.
2. ✅ Eén nacht expres laten mislukken, met een fout slot en een open proefmelding. De ochtend erna horen er twee mails te komen: over de backup en over de melding. Daarna het goede slot terugzetten uit `~/fillem-slot.txt`, en de proefmelding weghalen. Hiervoor is apart akkoord nodig.
   - ✅ **Gelukt op 29 december.** Na drie pogingen met het foute slot kwamen allebei de mails: 'er is geen backup gemaakt' en 'er staat nog 1 melding open'.
   - ✅ Het goede slot staat sinds 29 december terug; de vingerafdruk is gelijk aan die van `~/fillem-slot.txt`.
   - ✅ De proefmelding is op 29 december weggehaald. Daarna slaagden alle databasetests op het testproject.
   - ✅ Op 30 en 31 december stond er weer een goede kopie: allebei bij de eerste poging, 207 accounts, 59.400 films, 11,0 MB. De wachter zegt weer 'goed'.
3. ✅ Op 28 december kijken of de eerste kopie bij Cloudflare weg is. Klopt: van de zes kopieën staan alleen die van 26, 27 en 28 december er nog.

**Hoe het met stap 4 staat:**

1. ✅ Er staan sinds 24 december 200 verzonnen mensen op het testproject, met elk 300 films, en ook met kijkbeurten, lijsten, vrienden en chats. Ze heten `proef1@test.invalid` tot en met `proef200@test.invalid`. De kopie en de rekentijd: zie 'Wat er al getest is'.
2. ✅ De hele oefening is op de Mac nagespeeld, met dezelfde mensen, het echte script en het echte `psql`. Daardoor is het draaiboek verbeterd: zie 'Wat er al getest is'.
3. **Oefening 1, verkeerde gegevens:** bij de verzonnen mensen verkeerde cijfers en namen invullen. Laurens zet de kopie ernaast, en we herstellen het met het draaiboek.
   - ⏳ **Het stukmaken is al gedaan, op 24 december om 17:30** (16:30:30 tot 16:30:38 UTC): alle cijfers van films op 10, alle namen 'stuk', alle lijsten verwijderd. Het herstellen kwam er toen niet van. Een seconde eerder (16:30:29) deden vier mensen zelf iets, en dat moet zo blijven: 198 op privé, 199 alles gewist, 200 account weg, 201 nieuw.
   - **Alleen de kopie van 24 december 17:25 is nog goed:** `fillem-2026-12-24-52b961d97407.sql.gz.age`, in Downloads op de Mac van Laurens. Bij Cloudflare is hij al weg. In alle kopieën vanaf 25 december zit de schade ook.
4. **Oefening 2, alles weg:** films, lijsten, vrienden en chats van de verzonnen mensen weggooien. Laurens zet alles terug, en we lopen de rest van het draaiboek door. Alles moet daarna precies gelijk zijn aan de kopie, ook de eigen testaccounts.
5. **Opruimen:** `delete from auth.users where email ~ '^proef[0-9]+@test\.invalid$'`. De rest gaat vanzelf mee. De ochtend na de kopie van die nacht hoort er een mail te komen dat er ineens veel minder accounts zijn.
6. ✅ De functie `backup` staat sinds 29 december opnieuw op het testproject, met de grens van 16 MB.

Na stap 6 mag de eerste tester erbij, zodra ook de mail vanaf fillem.nl werkt ([plan-website.md](plan-website.md), 'Testers erbij').

## Keuzes

| | Keuze | |
| --- | --- | --- |
| 1 | **Wie maakt de kopie?** | Supabase (gekozen door Laurens op 24 december): de gegevens komen dan nergens leesbaar terecht waar ze nu niet al staan. |
| 2 | **Hoe lang bewaren?** | Mijn advies: 28 dagen. Langer kan niet, want het privacybeleid belooft 30 dagen. |
| 3 | **Elke maand een mail dat alles goed gaat?** | Mijn advies: ja. Het is de enige manier om te merken dat ook de waarschuwing zelf stuk is. |

Bij 2 en 3 geldt mijn advies, tenzij jij iets anders zegt.

## Later

- Foto's van makers meenemen, zodra er echte makers op Ontdek staan.
- De kopie in delen maken, als hij te groot wordt.
- 'Laatste backup' laten zien in de app, bij Beheer.

## Techniek

- **De functie:** `supabase/functions/backup/`. `backup.js` is een nacht van begin tot eind, `vorm.js` zegt welke tabellen erin gaan en hoe het bestand eruitziet, `pakketten.js` praat met de database en Cloudflare, en `index.ts` start alles.
- **De database beslist** (migratie 34), net als bij `meldingen-mail` en `ontdek-opruimen`: hooguit één geslaagde kopie per nacht, nooit twee tegelijk, een half uur tussen twee pogingen. In `intern.backups` staan de tijd, naam, grootte, het controlegetal en de aantallen uit de kopie. Zitten er meer dan een vijfde minder accounts of films in dan er nu op de server staan (en minstens 3 accounts of 20 films), dan telt hij niet.
- **Na elke migratie:** `node tools/backup-proef.mjs <map>`. Dat maakt op de Mac een kopie van verzonnen mensen en zet hem terug. Een nieuwe tabel gaat vanzelf mee; de proef laat zien of dat ook echt goed gaat. Zet er in de proef wel iets in (`vul`): van een lege tabel zegt hij niets, en daar waarschuwt hij voor.
- **Vorm van het bestand:** gewone SQL met `COPY`-blokken, zoals `pg_dump --data-only` hem maakt, dan gzip, dan `age`. Terugzetten kan daardoor ook zonder ons script (zie hierboven). Er staan geen opdrachten in die iets wissen. Bovenaan staan de code van het project, de migratie, de tijd en het aantal rijen per tabel, onderaan een controlegetal.
- **Lezen:** met `SUPABASE_DB_URL`, die elke functie al heeft, in één transactie `isolation level repeatable read read only`. Zo krijgt de secret key van Supabase niet meer rechten dan nu. Eerst houdt hij alle tabellen vast (`lock table … in access share mode`): wordt een tabel net leeggemaakt of verbouwd, dan lijkt hij in een momentopname van ervóór leeg ([Postgres](https://www.postgresql.org/docs/17/mvcc-caveats.html)).
- **Anders dan eerst bedacht:** lezen gaat niet met `COPY`, maar in brokken van ongeveer 1 MB met een gewone vraag. `COPY` bleef in de proef soms hangen met versie 3 van het pakket `postgres`. Versie 4 kan bij Supabase gegevens beschadigen als een verbinding even pauzeert ([de melding](https://github.com/porsager/postgres/issues/1346)). De uitkomst is hetzelfde: per tabel vergeleken met een echte `COPY`.
- **Welke tabellen:** alles uit `public` en `intern`, behalve de lijst met reden (`NIET` in `vorm.js`). Uit `auth` alleen wat bij een account hoort en blijft (`AUTH`): de accounts, hoe je inlogt, en inloggen in twee stappen. Kolommen die de database zelf uitrekent, gaan niet mee.
- **Regio:** Supabase start een functie in de regio die de beller kiest, en anders dicht bij hem. De cron vraagt om Frankfurt (header `x-region: eu-central-1`). Draait de functie ergens anders (`SB_REGION`), dan weigert hij: anders zou iemand die hem vanuit een ander land belt, alle gegevens daar leesbaar in het geheugen zetten. Ligt Frankfurt eruit, dan is er die nacht geen kopie.
- **Waarschuwen:** via `meldingen-mail` (`backupmail.js`), niet via de backupfunctie zelf. De database kijkt om 07:00, 08:00 en 09:00 UTC of er iets te mailen valt. Een bericht is pas klaar als de maildienst het aanneemt (`backup_bericht_klaar`): tot die tijd komt het elk uur weer, en de dag erna ook. Valt er iets op aan een kopie (veel minder dan de vorige, een andere sleutel, bijna te groot), dan blijft dat dus staan tot het gemaild is. In de mail staan alleen tijd, grootte en aantallen.
- **Cloudflare:** jurisdictie EU, regel 'weg na 28 dagen' en een wisverbod van 27 dagen (bucket lock). Dat is een dag korter, want een wisverbod gaat bij Cloudflare vóór het opruimen. Voor de testplek 3 en 2 dagen; de mails van het testproject rekenen wel met 28. Een API-token 'Object Read & Write' voor alleen die ene plek: de instellingen kan hij niet veranderen. Een datum en een willekeurig stuk in de bestandsnaam.
- **Geheimen van de functie:** `BACKUP_SLOT` (de openbare sleutel), `BACKUP_ADRES`, `BACKUP_R2_ID` en `BACKUP_R2_GEHEIM`. Ontbreekt er een, dan doet hij niets en staat in het logboek welke.
- **Sleutel:** het nieuwe soort van `age` (`age1pq1…`). Voor het oude soort (`age1…`) waarschuwt `age` nu al, en in een latere versie werkt het niet meer. Ons script maakt hem met dezelfde vaste kopie van `age-encryption` als waarmee de server de kopie op slot doet. De openbare helft komt in `~/fillem-slot.txt`, als `BACKUP_SLOT=…`. Staat dat bestand er al, dan maakt het script geen nieuwe.
- **Vaste kopie van `age-encryption`:** het pakket leunt op vijf andere, en daarvan zou Supabase bij elke deploy de nieuwste nemen. Bij versleutelen willen we dat niet. Alles staat daarom als één bestand in `vast/age.js`, gemaakt door `tools/backup-age.mjs`. Het terugzetscript gebruikt dezelfde.
- **Terugzetten:** `tools/backup-terug.mjs` stelt de vragen, `tools/backup-sql.mjs` maakt de SQL. Uit het bestand komen alleen namen en rijen; de opdrachten bouwt het script zelf, want wie de openbare sleutel heeft, kan een nepkopie maken. Daarom vergelijkt het script het bestand ook met de lijst op de server. Heeft de server die lijst niet, zoals een nieuw project, dan vraagt het je om bij Cloudflare te kijken wanneer het bestand is neergezet: die tijd kan niemand zelf kiezen. Daarna in één transactie: `session_replication_role = replica`, tabellen leegmaken, vullen, tellers goedzetten, natellen. De uitgepakte kopie en de sleutel komen nooit op de schijf.
- **Wat bij `alles` anders is dan bij `nieuw`:** de vlaggen (`app_vlaggen`) blijven zoals ze staan, anders gaat de noodknop halverwege uit. De nummering van berichten gaat nooit terug: krijgt een nieuw bericht een nummer dat een telefoon al kent, dan ziet die telefoon het niet. `nieuw` vult ook het adres van het project in, en weigert een project dat zelf al backups maakte.
- **`ernaast`** zet alles in een apart schema `herstel`, waar de app niet bij kan.

## Wat er al getest is

**Op de Mac**, met een echte Postgres, alle 35 migraties en verzonnen mensen met lastige tekens in hun teksten:

- **De hele keten** (`tools/backup-proef.mjs`, 48 controles). Terug in een lege database, na schade in dezelfde database, en zonder ons script: alle 28 tabellen precies gelijk, en in elke tabel stond iets. De regels van de database werken daarna weer.
- **Het hele draaiboek** (ook in `backup-proef.mjs`), met de opdrachten letterlijk uit [terugzetten.md](terugzetten.md). Zes mensen deden na de kopie nog iets: een account maken of verwijderen, alles wissen, op privé gaan, een andere naam, iemand blokkeren. Dat staat er daarna weer goed. Het naspelen vond drie fouten, en die zijn opgelost:
  - Na 'alles terug' stuurden telefoons ook verkeerde gegevens weer op die ze al hadden opgehaald. Daarom zegt het draaiboek nu wanneer je alleen een deel herstelt (`test/teruggezet.test.js`).
  - Zat de ramp ook in de profielen, dan zette stap 5 die kapotte profielen terug. Nu stopt hij.
  - Wie na de kopie zijn profiel op privé zette, moet ook bij het herstellen van een deel privé blijven.
- **Met de echte programma's** (`age` 1.4.0 en `psql` 19.0, op 24 december): dezelfde proef, alles weer precies gelijk. Ook de drie losse opdrachten van 'Terugzetten zonder ons script', letterlijk zoals ze hierboven staan. De echte `age` opent wat onze functie op slot doet, en andersom. Vraagt `psql` om het wachtwoord, dan zie je dat niet op het scherm.
- **Kapotte en vreemde bestanden:** een halve kopie, één byte beschadigd, de laatste byte weg, een andere sleutel, een kopie van een ander project, of een bestand dat de server niet kent. Alles wordt geweigerd, en er verandert niets.
- **Een nieuwere server:** een extra tabel of kolom kan. Is er een kolom weg, dan stopt hij zonder iets te veranderen.
- **De echte startbestanden** van beide functies met de echte pakketten, tegen een nagemaakt Supabase, Cloudflare en Brevo (29 controles). Ook als Cloudflare of de maildienst eruit ligt, als Cloudflare iets anders teruggeeft, als een geheim ontbreekt of fout is, en als de functie buiten Frankfurt draait.
- **De regels in de database** (`backup.test.sql`, 77 tests). Ook heb ik de migratie op 27 plekken expres stukgemaakt: elke keer viel er een test om.
- **Haperende verbindingen:** hij blijft nergens hangen en laat geen verbinding openstaan.
- **Het script in een terminalvenster:** de sleutel en het wachtwoord zijn nergens te zien, ook niet als je te vroeg plakt. Eén teken van de sleutel verkeerd overgeschreven valt altijd op.
- **Rekentijd:** 200 mensen (7 MB) 0,3 seconde, 500 mensen (21 MB) 0,6 seconde. Met geheugen zit die laatste al dicht bij de grens van 256 MB. Op de server wordt dezelfde kopie een derde groter, want daar pakt gzip minder strak in.

**Op het testproject**, met de echte Supabase en Cloudflare (24 december):

- **De eerste kopie** is gelukt: gelezen, op slot gedaan, bij Cloudflare gezet, weer opgehaald en vergeleken, samen in 0,8 seconde. Er zitten 30 tabellen in, met in elke tabel evenveel rijen als op de server. Wat ontbreekt, is precies wat er met opzet uit blijft.
- **De sleutel past:** Laurens downloadde die kopie bij Cloudflare en opende hem met `kijk`. Hij is heel, en het is precies het bestand dat de server maakte.
- **Niet te wissen:** Laurens probeerde de kopie bij Cloudflare te verwijderen, en dat lukte niet.
- **Nog een keer bellen** doet niets, ook niet drie keer tegelijk. Een aanroep die in Amerika zou draaien, weigert hij.
- **Met 200 verzonnen mensen** (122.000 rijen) is een kopie 11,7 MB. Maken, bij Cloudflare zetten, weer ophalen en vergelijken duurt samen 4 seconden. Dat kost 0,73 van de 2 seconden rekentijd, opstarten meegeteld. Een bijna lege kopie kost 0,1 seconde.
- **De migraties:** alle 1108 databasetests zijn goed, nu ook op Postgres 17. De Security Advisor meldt niets nieuws om op te lossen.
- **Een buitenstaander** kan geen van de nieuwe functies in de database gebruiken (`npm run rls:test -- --anoniem`).
- **Voor het terugzetten** alleen nagekeken: onze rol ziet alle rijen, en mag alle tabellen leegmaken en vullen die aan accounts hangen.

**Nog niet getest:** de rest van stap 3 (zie de lijst onder 'Bouwen, in stappen'), en terugzetten op de server zelf. Dat laatste ging alleen nog op de Mac, met Postgres 19 in plaats van 17, en komt in stap 4. Wat er gebeurt als iemand tijdens de kopie een tabel verbouwt, weet ik alleen uit de uitleg van Postgres: die op de Mac kan maar één ding tegelijk.

## Bronnen

- Supabase: [backups per pakket](https://supabase.com/docs/guides/platform/backups), [zelf een kopie terugzetten](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore), [grenzen van functies](https://supabase.com/docs/guides/functions/limits), [regio kiezen](https://supabase.com/docs/guides/functions/regional-invocation), [ingebouwde geheimen](https://supabase.com/docs/guides/functions/secrets), [geen update zonder where](https://supabase.com/docs/guides/database/extensions/pg-safeupdate)
- Cloudflare R2: [prijzen](https://developers.cloudflare.com/r2/pricing/), [opslag in de EU](https://developers.cloudflare.com/r2/reference/data-location/), [vanzelf opruimen](https://developers.cloudflare.com/r2/buckets/object-lifecycles/), [wisverbod](https://developers.cloudflare.com/r2/buckets/bucket-locks/), [API-tokens](https://developers.cloudflare.com/r2/api/tokens/)
- GitHub: [nachttaken](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)
- Pakketten: [`age`](https://github.com/FiloSottile/age), [`age-encryption`](https://github.com/FiloSottile/typage), [`postgres`](https://github.com/porsager/postgres), [`aws4fetch` met R2](https://developers.cloudflare.com/r2/examples/aws/aws4fetch/)
