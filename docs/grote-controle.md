# De grote controle (23 december 2026, versie 13.24)

De hele app is van begin tot eind nagelopen: niet op uiterlijk, maar op wat er misgaat. Dat gaf 437 vondsten (7 heel ernstig, 36 ernstig, 145 middel, 249 klein; sommige dubbel). Elke vondst is eerst nagerekend. Bijna alles is opgelost, en bijna elke oplossing heeft een test die zonder die oplossing mislukt. Wat overblijft, staat hieronder als keuze.

**Stand:** alles staat op de branch `controle`. Er is niets gepusht en niets bij Supabase veranderd. Hoe het getest is, staat onderaan.

## Wat er beter gaat

- **Niets meer kwijt.** iOS kan de opslag van een app afsluiten terwijl hij open blijft: daarna mislukte alles wat je bewaarde tot je de app opnieuw opende. Dat herstelt nu vanzelf. Ook als het internet wegvalt, als je twee toestellen tegelijk gebruikt of uitlogt terwijl er nog iets loopt, blijven je films, cijfers en half getypte reviews staan. Is de opslag vol, dan gaan eerst de bewaarde posters en filmgegevens weg.
- **De app start altijd.** Op iPhones met iOS 16.0 tot en met 16.3 startte hij helemaal niet. Duurt openen te lang, dan komt er uitleg met een knop in plaats van een spoel die blijft staan.
- **Bevriezen en verloren tikken** zijn weg: een venster dat je tijdens het sluiten nog aantikte, en een tik terwijl er net films binnenkwamen.
- **Herstellen na een storing gaat vanzelf:** Start, posters, Zoeken, reviews, vrienden en chat proberen het opnieuw zodra het internet terug is.
- **Importeren van Letterboxd** overschrijft niets van jezelf, geeft geen dubbele films en gaat nooit naar een ander account.
- **Een nieuwe telefoon** zegt 'Je films komen eraan' in plaats van 'Welkom', met een knop als het niet lukt.
- **Accounts:** had iemand eerder een account aangevraagd met jouw e-mailadres, dan bleef zijn wachtwoord werken. Dat is dicht. Bij slechte wifi word je niet meer uitgelogd.
- **Vrienden, chat en groepen** (nog uit) werken bij slecht internet, tegelijk typen en snel tikken. Blokkeren na een melding deed niets, en werkt nu.
- **Sneller:** ongeveer twee derde minder verzoeken per cijfer, en bij duizenden films veel minder werk bij het openen. De tests duren 9 seconden in plaats van 39.

## Eerst: online zetten

In deze volgorde. Bij elke stap vraag ik het je eerst.

1. **`controle` in `fase1` zetten.** ✅ Gedaan op 24 december 2026. Daarvóór startte de app in `fase1` niet op iOS 16.0 tot en met 16.3, door drie zoekpatronen die zo'n iPhone niet kent (in het woordfilter en op Ontdek). In `controle` is dat opgelost. Het samenvoegen is uitgeprobeerd in een losse kopie: dat gaat zonder botsingen en alle tests slagen, ook met wat er op 23 december in de hoofdmap nog open stond (de proef met de bioscoopavond).
2. **Pushen.** ✅ Gedaan op 24 december 2026.
3. **Supabase:** migratie 28 tot en met 32 en de vier serverfuncties (`tmdb`, `account-verwijderen`, `meldingen-mail`, `ontdek-opruimen`). ✅ Staat sinds 24 december 2026 op het testproject en op het echte project; Security Advisor nagekeken. De app werkt ook zonder deze stap; het gaat om grenzen, melden en opruimen.
4. **Twee keer een account maken met hetzelfde adres en een ander wachtwoord:** ✅ door Laurens nagekeken op het testproject (24 december 2026). Alleen het tweede wachtwoord werkt.

## Jouw keuzes

**Gekozen door Laurens op 24 december 2026:**

- **1:** ja, staat aan sinds migratie 32 op beide projecten.
- **2:** de Ontdek-tab verbergen in de App Store-versie zolang er geen echte makers zijn. In de testversie blijft hij staan, met echte foto's van bekende filmmakers en hun bekendste films. ✅ Allebei gebouwd op 24 december 2026 (13.26), zie [plan-nieuw-ontdek.md](plan-nieuw-ontdek.md). Laurens wil makers straks heel makkelijk kunnen toevoegen; dat is nog niet gebouwd.
- **3:** nee, geen vaste lijstknop.
- **4:** later.
- **8:** beslissen vóór Vrienden live gaat.
- **10:** A, een eigen kopie elke nacht. Vóór de lancering stapt hij over op Supabase Pro. Laurens wil hiervoor niets in het privacybeleid. Let op: bewaren we in de tussentijd gegevens van testers bij Cloudflare, dan moet dat er wel in staan. Het plan: [plan-backup.md](plan-backup.md).
- **11 en 12:** ja, gedaan.
- **5, 6, 7 en 9:** niet besproken, het advies hieronder geldt.

| | Keuze | Mijn advies |
| --- | --- | --- |
| 1 | **Nooit bevestigde accounts na 14 dagen weg** (migratie 32). Alleen als er nooit mee is ingelogd en er niets bij hoort. | Ja. Je mag gegevens niet langer bewaren dan nodig. Het staat al zo in het privacybeleid; wil je het niet, dan moet die zin eruit. |
| 2 | **Ontdek zonder echte makers.** In een App Store-versie staat er dan alleen 'Nog even geduld'. Apple kan daarop afkeuren. | De tab verbergen tot er echte makers op staan, net als bij Vrienden. |
| 3 | **Een film die je al zag in een lijst zetten** kan alleen via je kijklijst, en dan binnen vijf seconden. | Een vaste knop op het filmscherm. |
| 4 | **Grotere letters.** De app volgt de tekstgrootte van iOS niet, en inzoomen kan ook niet. | Wel doen, tot ongeveer anderhalf keer zo groot, als eigen klus: elk scherm moet nagekeken worden. |
| 5 | **Nog eens importeren.** Wat je in Fillem weghaalde, komt dan terug. | Zo laten. Bijna iedereen importeert één keer. |
| 6 | **Een film die TMDB eerst niet kende** en later wel, staat na nog eens importeren dubbel. | Later een knop 'Dit is deze film', die jouw film omzet. |
| 7 | **Postzegels op Start.** Wie duizenden films zag, krijgt soms een deel van vorige week terug. | Aanpassen als er iemand over begint. Met 150 films merk je niets. |
| 8 | **Een geschorst iemand** kan zijn account verwijderen en met hetzelfde adres opnieuw beginnen. | Beslissen vóór Vrienden live gaat. Een afdruk van het adres bewaren helpt een beetje, maar moet dan in het privacybeleid. |
| 9 | **Als de opslag van iOS echt niet meer terugkomt**, helpt alleen de app opnieuw laden. | Eerst op je eigen iPhone kijken of het nog voorkomt: laat de app een dag op de achtergrond staan. |
| 10 | **Backups van de server** (A: elke nacht een eigen kopie, B: nu al Supabase Pro). Uitleg in [plan-website.md](plan-website.md). | A, zolang alles gratis moet blijven. |
| 11 | **`ITSAppUsesNonExemptEncryption = false`**: een verklaring aan Apple dat de app alleen gewone https gebruikt. | Ja, vóór de App Store. |
| 12 | **Ongebruikte bestanden weg:** `src/core/rating-color.js` met test, `src/ui/filmcard.js`, `src/ui/shelf.js`, drie plaatjes in `Splash.imageset` en `demo/beeld/m-klas.webp`. | Ja. |

## Nog te doen, in een eigen sessie

- **iPhone Duo.** Opengeklapt ligt de hele app een kwartslag op zijn kant. Dichtgeklapt liggen knoppen rechtsboven onder de camera, zoals het filter in Zoeken. Voor allebei is een kleine oplossing uitgeprobeerd in de simulator, maar nog niet ingebouwd.

## Zelf nalezen of proberen

- **Het privacybeleid** (`public/privacy.html`), Nederlands en Engels. Nieuw erin: de kopie van je films op je toestel, een half ingevulde kijkbeurt, kijkdatums en favorieten die anderen zien, wat je weghaalt (nog 90 dagen verborgen op de server), titels uit een Letterboxd-import (30 dagen), nooit bevestigde accounts (14 dagen) en je andere toestellen na het verwijderen van je account (30 dagen).
- **Op je eigen iPhone:** de app een dag op de achtergrond laten staan en dan iets bewaren, sterren vegen, 'Bewaar in Foto's', en VoiceOver in een gesprek.
- **Het terugzetten van de server** één keer oefenen op het testproject, vóór de eerste tester erbij komt ([terugzetten.md](terugzetten.md)).

## Voorstellen voor CLAUDE.md en de hook

Die bestanden wijzig ik niet zelf.

- Regel 21 (fase 2): "Fase 2 (vrienden, reviews, chat, groepen, moderatie) is gebouwd en staat achter vlaggen die uit staan; zie docs/stand-van-de-code.md."
- `src/styles/oud.css` is nog maar 300 regels; de waarschuwing dat hij erg groot is, mag weg.
- `.claude/hooks/na-bewerking.mjs` test alleen na wijzigingen in `src`, `test` en `tools`. Ook `public/`, `supabase/functions/`, `supabase/migrations/` en `index.html` hebben tests.

## Wat je anders ziet

- Start en Profiel op een nieuwe telefoon: 'Je films komen eraan', of 'Je films zijn er nog niet' met een knop.
- Reviews, 'Mijn diensten' en 'Geblokkeerd' hebben na een storing een knop om het opnieuw te proberen.
- Zoeken: onderaan 'Staat je film er niet bij? Zelf toevoegen', en films die je zelf toevoegde staan vooraan.
- Instellingen: het privacybeleid staat erbij (regel van Apple), en je ziet dat uitloggen of downloaden bezig is.
- Na uitloggen begint de app helemaal opnieuw.
- Genres in het Nederlands, overal 'dagboek' in plaats van 'logboek', en geen opmaaktekens meer in reviews van TMDB.
- Gemiddelden zijn goed afgerond: bij één op de vier mensen stond er 0,1 ster te veel.
- Een tik op de greep sluit een venster. Knoppen zijn onzichtbaar groter gemaakt, zodat je ze beter raakt.
- Op tablet en laptop zijn schakelaars en aanvinkrondjes weer te zien.
- Raak je bij een film zonder kijkdatum het datumveld aan, dan kiest de iPhone zelf vandaag. 'Herstel' zet dat terug.
- Klik je op de website in één tabblad op 'Bijwerken', dan verversen je andere tabbladen ook, zodra je daar even niets doet.
- Klein: 'Annuleren' bij een nieuwe kijkbeurt van een eigen film, '6.19' in plaats van '06:19' onder een chatbericht, het toetsenbord zakt als je door zoekresultaten rolt, en op een liggende iPhone laat de website ruimte vrij naast de camera.

## Wat bewust zo blijft

- Verander je hetzelfde op twee toestellen terwijl het internet wegviel, dan telt wat het laatst bij de server aankwam.
- Per account zijn er grenzen, zoals 5 MB aan films en 2.000 berichten per dag. Een gewone gebruiker komt daar nooit aan.
- Is de iPhone-app te oud, dan komt er een balk die je kunt wegklikken. Echt dichtzetten kan alleen jij, op afstand, voor noodgevallen (`appDicht`, zie [website/README.md](../website/README.md)).
- Een bericht dat nog niet verstuurd is, gaat na het afsluiten van de app nog een dag lang vanzelf weg. Is het ouder, dan staat het er met 'Niet verstuurd' en kies je zelf.
- Lukte het verwijderen van je account misschien niet, en staat er nog iets dat niet verstuurd is, dan blijft dat 30 dagen op het toestel.
- Kleinere punten staan in [later.md](later.md).

## Hoe het getest is

Alles hieronder is op het eind nog eens gedaan. Daarna is alleen nog één testregel in Instellingen veranderd ('Scherm'); de iPhone-app is op de allerlaatste versie nagelopen.

- **De tests van de code** (`npm test`), ook in de stand van de iPhone-app (daar zit een volle opslag bij), en **de tests van de database** in een Postgres op de Mac zelf.
- **De rooktest** met een echte backup: in het Nederlands, in het Engels, en met de opslag van de oudste app. Elk verschil met de app van vóór de controle is nagezocht: het is een verbetering, een andere datum of nieuwe gegevens van TMDB.
- **In een browser:** negen proeven in Chrome en elf in de motor van Safari. Daar zitten een server die wegvalt tijdens het importeren, twee tabbladen, twee toestellen, 3.500 films, en opslag die iOS ineens afsluit bij.
- **In de iPhone-app** (simulator, iPhone 17e): inloggen, uitloggen, synchroniseren, sterren vegen, delen, Ontdek, en de app hard afsluiten vlak na 'Bewaar'.

Niet getest: het echte Supabase-project (daar is niets aan veranderd), echte mails, en een echte iPhone.
