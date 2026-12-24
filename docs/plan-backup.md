# Plan: elke nacht een backup van de server

**Status (24 december 2026):** een plan. Er is nog niets gebouwd en op de server is niets veranderd.

**Waarom:** het gratis pakket van Supabase maakt geen backups. Gaat er nu iets stuk, dan is er niets om terug te zetten. Films en cijfers staan ook nog op ieders telefoon. Accounts, profielen, vriendschappen, chats en groepen staan alléén op de server.

**Al besloten:** Laurens koos op 24 december voor een eigen kopie, elke nacht, gratis ([grote-controle.md](grote-controle.md), keuze 10). Hij moet er zijn vóór de eerste andere tester. Bij de lancering komt Supabase Pro erbij, dat zelf ook backups maakt.

## In het kort

- Elke nacht maakt de server een kopie van alle accounts en gegevens.
- De kopie gaat op slot vóórdat hij de server verlaat. Alleen jij hebt de sleutel om hem te openen.
- Hij staat bij Cloudflare, in de EU, en gaat na 28 dagen vanzelf weg. Wie bij onze server inbreekt, kan hem niet wissen of vervangen.
- Gaat er iets mis, dan komt er een mail.
- Het kost niets, en elke nacht gaat het vanzelf. Vooraf is er wat in te stellen, en we oefenen het terugzetten één keer.

## Eén ding stel ik anders voor: Supabase maakt de kopie, niet GitHub

In de tabel waaruit jij koos, maakte GitHub de kopie. Bij het uitzoeken bleek dat minder goed te passen.

| | Supabase doet het zelf (mijn advies) | GitHub doet het |
| --- | --- | --- |
| Waar staan de gegevens even leesbaar? | Alleen waar ze nu ook staan: Frankfurt | Op een computer van GitHub. In welk land zegt GitHub niet, en je kunt het niet kiezen. |
| Wachtwoord van de database | Blijft bij Supabase | Moet ook bij GitHub staan |
| Privacybeleid | Cloudflare aanpassen | Cloudflare aanpassen, en GitHub erbij. Ik kon niet vinden of hun verwerkersovereenkomst ook voor een gratis account geldt. |
| Komt hij elke nacht? | Zelfde soort geplande taak als de zeven die er al draaien | Kan bij drukte een nacht overslaan |
| Nadeel | Eigen code in plaats van het standaardprogramma `pg_dump`. Die moeten we dus goed testen. | Een apart, besloten project erbij. Dit project is openbaar: dan zijn de logboeken dat ook, en stopt een geplande taak na 60 dagen zonder activiteit. |

De rest van dit plan is in beide gevallen hetzelfde.

**Toch liever GitHub?** Dan komt er een besloten project met één nachttaak: `pg_dump`, inpakken, op slot, naar Cloudflare. Eerst moet dan duidelijk zijn hoe het zit met die verwerkersovereenkomst.

## Zo gaat het, elke nacht

1. Om 04:10 UTC belt de database de backupfunctie. Dat is 's winters 05:10 en 's zomers 06:10 bij ons, na het opruimen van die nacht.
2. De functie vraagt aan de database of er vannacht al een kopie is. Zo ja, dan doet hij niets. Het maakt dus niet uit wie hem belt, of hoe vaak.
3. Hij leest alles in één momentopname. Wat mensen op dat moment doen, komt er niet half in.
4. Hij telt alles na, pakt het in en doet het op slot.
5. Hij zet de kopie bij Cloudflare, haalt hem weer op en vergelijkt. Pas als dat klopt, telt de nacht als gelukt.
6. Mislukt het, dan probeert hij het om 05:10 en 06:10 UTC opnieuw. Lukt het dan nog niet, dan komt er een mail.

## Wat erin zit

**Wel:** accounts (met versleutelde wachtwoorden), films, kijkbeurten, lijsten, voorkeuren, profielen, vriendschappen, blokkades, gesprekken, groepen, meldingen, schorsingen en alles van Ontdek behalve de foto's. Een nieuwe tabel gaat vanzelf mee: alleen wat op een korte lijst staat, blijft eruit. Zo kunnen we er geen vergeten.

**Niet:**

| Wat | Waarom niet |
| --- | --- |
| Filmgegevens van TMDB | Haalt de server zelf weer op, en we mogen ze niet onbeperkt bewaren |
| Wie er is ingelogd | Na het terugzetten logt iedereen één keer opnieuw in. De films blijven intussen op de telefoon staan. |
| Tellers van vandaag en logboeken | Na een dag niets meer waard |
| Het adres van het project | Anders belt een nieuw project 's nachts het oude. De functies vullen het zelf weer in. |
| Foto's van makers | Die staan niet in de database. Bewaar de originelen. |
| De opbouw van de database en de functies | Staan al in git |

## De sleutel

Er zijn twee sleutels. Met de ene gaat een kopie op slot, met de andere gaat hij open. Alleen de eerste staat op de server. De tweede heb alleen jij.

- **Bewaar hem op twee plekken**, bijvoorbeeld in je wachtwoordbeheerder en op papier.
- **Kwijt is kwijt.** Dan kan niemand de kopieën nog openen, ik ook niet.
- **Nooit in een chat plakken, en nooit in dit project zetten.**

Cloudflare versleutelt zelf ook, maar heeft daar zelf de sleutel van. Met een eigen slot heeft iemand die in het Cloudflare-account komt nog niets.

## Wat er mis kan gaan, en hoe je het merkt

| Wat | Wat er dan gebeurt |
| --- | --- |
| Een nacht mislukt | Twee nieuwe pogingen, daarna een mail |
| De backupfunctie start helemaal niet | De mail komt van een andere functie, die elke ochtend kijkt of er een verse kopie is |
| Ook de nachttaken of de mail zijn stuk | Op de 1e van de maand komt er een mail dat alles goed gaat. Blijft die uit, dan is er iets mis. |
| Er zijn ineens veel minder accounts of films dan de nacht ervoor | De kopie wordt gewoon gemaakt, en er komt een mail. Je kunt nog vier weken terug. |
| Iemand breekt in bij Supabase, of het project wordt verwijderd | De kopieën bij Cloudflare blijven staan. De eigen backups van Supabase verdwijnen samen met het project, dus ook na de lancering blijft onze kopie nuttig. |
| Iemand breekt in bij Cloudflare | Die kan de kopieën niet lezen, maar als beheerder wel weggooien. De database zelf is er dan nog. |
| De sleutel lekt | Iemand heeft er pas iets aan als hij ook bij Cloudflare kan. Toch meteen een nieuwe maken. De oude kopieën zijn binnen 30 dagen weg. |

Staat inloggen in twee stappen nog niet aan bij Supabase, Cloudflare en GitHub? Doe dat dan eerst. Het is de beste bescherming tegen de twee inbraken hierboven.

## Terugzetten

| Wat is er aan de hand? | Wat we doen |
| --- | --- |
| **Een stukje is weg**, zoals de lijsten van één persoon | De kopie náást de echte tabellen zetten, kijken, en alleen dat stukje terughalen. De telefoons halen het daarna vanzelf op. |
| **Alles is stuk**, maar het project bestaat nog | Het draaiboek in [terugzetten.md](terugzetten.md), met onze kopie in plaats van de knop van Supabase |
| **Het hele project is weg** | Een nieuw project maken, de database opbouwen uit git en de kopie erin zetten. Het adres is dan nieuw. De website kan meteen om, de iPhone-app pas na een nieuwe versie in de App Store, en dat kan dagen duren. Tot die tijd werkt de app met wat er op de telefoon staat. |

Het script vraagt eerst om welk project het gaat, en controleert of de kopie heel is. Gaat er halverwege iets mis, dan verandert er niets.

Wat er na de kopie gebeurde, zit er niet in. Met de laatste kopie is dat hooguit een dag. Films en cijfers van die dag sturen de telefoons zelf opnieuw. Berichten en vriendschappen van die dag zijn weg.

**Wie na de kopie zijn account verwijderde, staat er dan weer in.** Het draaiboek haalt die accounts opnieuw weg. Is het hele project weg, dan kunnen we niet meer nazoeken wie dat waren. Dat gaat om hooguit een dag, maar het is een gat dat je moet kennen.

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
- **Met 200 mensen** die elk 300 films hebben: ongeveer 7 MB per nacht, en 0,2 GB voor alle nachten samen.
- **Tot ongeveer 300 van zulke mensen** past alles in één keer. Dat is een schatting, want een functie van Supabase mag maar 2 seconden rekenen; op het testproject meten we het na. Wordt de kopie te groot, dan komt er op tijd een mail en splitsen we hem in delen. Tegen die tijd maakt Supabase Pro ook zelf backups.

## Wat jij doet

Eén keer, en ik zeg bij elke stap waar je moet klikken:

1. Kiezen wie de kopie maakt (zie Keuzes).
2. Bij Cloudflare de opslag (R2) aanzetten en er twee plekken maken: één voor het echte project en één voor het testproject. Kies bij allebei **EU**: dat kan daarna niet meer anders.
3. Twee kleine programma's installeren met Homebrew (`age` en `libpq`), de sleutel maken en hem opbergen.
4. Samen het terugzetten oefenen.

**Daarna één keer per jaar nog eens oefenen.** Dat kan niet automatisch: dan zou de sleutel op een server moeten staan, en juist dat willen we niet.

## Bouwen, in stappen

| Stap | Wat | Akkoord nodig | Klaar als |
| --- | --- | --- | --- |
| 1 | **Bouwen op de Mac:** de functie, migratie 34, het script om terug te zetten, en tests | Dit plan, en drie pakketten: `postgres`, `age-encryption` en `aws4fetch`. Alleen in deze functie, niet in de app. | Alle tests slagen, ook met een halve en een beschadigde kopie |
| 2 | **Klaarzetten:** punt 2 en 3 van 'Wat jij doet' | — | De sleutel ligt op twee plekken |
| 3 | **Testproject** | Migratie en functie | Er staat een paar nachten achter elkaar een goede kopie, en een nacht die we expres laten mislukken geeft een mail |
| 4 | **Oefenen:** gegevens op het testproject stukmaken en terugzetten met de bewaarde sleutel | Het terugzetten zelf | Alles is precies gelijk, en een testaccount kan inloggen |
| 5 | **Echt project**, samen met het privacybeleid (nl + en) | Migratie, functie en tekst | De eerste kopie staat er, en de Security Advisor meldt niets nieuws |
| 6 | **Docs bijwerken:** het draaiboek met onze eigen kopie erin | — | [terugzetten.md](terugzetten.md) klopt met wat we oefenden, en ARCHITECTURE, GLOSSARY en de stand van de code ook |

Daarna mag de eerste tester erbij, zodra ook de mail vanaf fillem.nl werkt ([plan-website.md](plan-website.md), 'Testers erbij').

## Keuzes

| | Keuze | Mijn advies |
| --- | --- | --- |
| 1 | **Wie maakt de kopie?** Supabase of GitHub. | Supabase: de gegevens komen dan nergens leesbaar terecht waar ze nu niet al staan. |
| 2 | **Hoe lang bewaren?** | 28 dagen. Langer kan niet, want het privacybeleid belooft 30 dagen. |
| 3 | **Elke maand een mail dat alles goed gaat?** | Ja, het is de enige manier om te merken dat ook de waarschuwing zelf stuk is. |

Alleen keuze 1 heb ik nodig om te beginnen. Bij 2 en 3 geldt mijn advies, tenzij jij iets anders zegt.

## Later

- Foto's van makers meenemen, zodra er echte makers op Ontdek staan.
- De kopie in delen maken, als hij te groot wordt.
- 'Laatste backup' laten zien in de app, bij Beheer.

## Techniek (voor de bouw)

- **Waar:** `supabase/functions/backup/` (`index.ts` klein, de logica in `backup.js`, te testen in Node), migratie 34, `tools/backup-terug.mjs`.
- **Vorm van het bestand:** gewone SQL met `COPY`-blokken, zoals `pg_dump --data-only` hem maakt, dan gzip, dan `age`. Terugzetten kan daardoor ook zonder ons script, met `age`, `gunzip` en `psql`. Er staan geen opdrachten in die iets wissen. Bovenaan staan de migratie en het aantal rijen per tabel, onderaan een controlegetal.
- **Lezen:** met `SUPABASE_DB_URL`, die elke functie al heeft, in één transactie `isolation level repeatable read read only`. Zo krijgt de secret key van Supabase niet meer rechten dan nu.
- **Welke tabellen:** alles uit `public` en `intern`, behalve een lijst met reden: `tmdb_cache`, `tmdb_teller`, `verzoek_teller`, `groep_teller`, `instellingen` en de nieuwe tabel met backups. Uit `auth` alleen `users`, `identities` en wat bij inloggen in twee stappen hoort. Kolommen die de database zelf uitrekent, gaan niet mee.
- **De database beslist,** net als bij `meldingen-mail` en `ontdek-opruimen`: een claim (hooguit één geslaagde kopie per nacht, nooit twee tegelijk) en een tabel in `intern` met tijd, naam, grootte, controlegetal en aantallen. Een doorgeefluik in `public` alleen voor `service_role`.
- **Regio:** de cron stuurt de header `x-region: eu-central-1` mee, zodat de functie altijd in Frankfurt draait. Ruime tijdslimiet bij `net.http_post`.
- **Waarschuwen:** via `meldingen-mail`, niet via de backupfunctie zelf. In de mail alleen tijd, grootte en aantallen.
- **Cloudflare:** jurisdictie EU, regel 'weg na 28 dagen' en een wisverbod van 27 dagen (bucket lock); voor de testplek korter. Een API-token 'Object Read & Write' voor alleen die ene plek: de instellingen kan hij niet veranderen. Een datum en een willekeurig stuk in de bestandsnaam.
- **Sleutel:** `age-keygen` maakt sinds kort een nieuw soort sleutel (`age1pq1…`). Neem die: voor het oude soort (`age1…`) waarschuwt `age` nu al, en in een latere versie werkt het niet meer.
- **Terugzetten:** eerst controlegetal en aantallen, dan in één transactie: `session_replication_role = replica`, tabellen leegmaken, vullen, tellers goedzetten, natellen. Bestaat het project nog, dan blijven de vlaggen (`app_vlaggen`) zoals ze staan: anders gaat de noodknop halverwege uit. De uitgepakte kopie komt nooit op de schijf. Met de stand 'ernaast' komt alles in een apart schema `herstel`, waar de app niet bij kan.
- **Eerst uitproberen:** `COPY` lezen binnen een transactie, in een functie bij Supabase. De documentatie van `postgres` zegt daar niets over. Lukt het niet, dan lezen we rijen als JSON. De rest van het plan blijft dan gelijk.

## Wat er al getest is

**In een proef op de Mac** (een echte Postgres, alle 33 migraties, verzonnen mensen met lastige tekens in hun teksten):

- Terug in een lege database én na schade in dezelfde database: alle 28 tabellen precies gelijk.
- De regels van de database werken daarna weer, en de nummering van berichten loopt door.
- Een halve of beschadigde kopie wordt geweigerd, en dan verandert er niets.
- De lijsten van één persoon terughalen lukt, en krijgt vanzelf een nieuwe tijd, zodat telefoons het ophalen.
- Een nieuwe tabel gaat vanzelf mee. Een oude kopie past ook als er sindsdien een kolom bij kwam. Is er een kolom weg, dan stopt hij zonder iets te veranderen.
- 134.000 rijen terugzetten duurde ongeveer een seconde.

**Op het testproject nagekeken, alleen gelezen:** onze rol mag alle tabellen leegmaken en vullen die aan accounts hangen.

**Nog niet getest:** alles wat bij Supabase en Cloudflare zelf gebeurt, en het versleutelen met `age`. De Postgres op de Mac is versie 19, de server heeft versie 17. Dat komt in stap 1, 3 en 4.

## Bronnen

- Supabase: [backups per pakket](https://supabase.com/docs/guides/platform/backups), [zelf een kopie terugzetten](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore), [grenzen van functies](https://supabase.com/docs/guides/functions/limits), [regio kiezen](https://supabase.com/docs/guides/functions/regional-invocation), [ingebouwde geheimen](https://supabase.com/docs/guides/functions/secrets)
- Cloudflare R2: [prijzen](https://developers.cloudflare.com/r2/pricing/), [opslag in de EU](https://developers.cloudflare.com/r2/reference/data-location/), [vanzelf opruimen](https://developers.cloudflare.com/r2/buckets/object-lifecycles/), [wisverbod](https://developers.cloudflare.com/r2/buckets/bucket-locks/), [API-tokens](https://developers.cloudflare.com/r2/api/tokens/)
- GitHub: [nachttaken](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)
- Pakketten: [`age`](https://github.com/FiloSottile/age), [`age-encryption`](https://github.com/FiloSottile/typage), [`postgres`](https://github.com/porsager/postgres), [`aws4fetch` met R2](https://developers.cloudflare.com/r2/examples/aws/aws4fetch/)
