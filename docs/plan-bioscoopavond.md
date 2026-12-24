# Plan: Bioscoopavond op de website

Opgesteld 22 december 2026, op verzoek van Laurens: op een vaste avond een film van een jonge maker, die iedereen tegelijk bekijkt op de website van Fillem. De speler komt **alleen op de website**, niet in de app. Dit plan gaat ervan uit dat makers hun film van tevoren bij Laurens aanleveren.

**Een echte avond is een idee om later op terug te komen. Daarover is nog niets besloten.** Wel is er een [proef met de speler en de zaal](#de-proef-met-de-speler), op de testserver en op test.fillem.nl. Prijzen en regels zijn bekeken op 22 december 2026. Kijk ze opnieuw na voordat je begint.

**De zaal is gekozen en gebouwd (24 december 2026):** De loges, met 'Neem plaats' vanaf 15 minuten voor de film. Hij staat op de testserver en op test.fillem.nl, en is er alleen op een tablet of laptop. Hoe hij werkt: [ontwerp/bioscoopzaal](ontwerp/bioscoopzaal/README.md).

## In het kort

- **Het wordt geen echte livestream.** De film staat van tevoren klaar, en de klok van onze server zorgt dat iedereen op hetzelfde moment in de film zit. Dat voelt als samen kijken, maar er kan veel minder stuk.
- **Een videodienst verstuurt de film, niet wij.** Duizend kijkers vragen samen ongeveer 5 gigabit per seconde. Zo'n dienst is daarvoor gemaakt. Onze server bepaalt alleen wie er naar binnen mag.
- **De speler maken we zelf, en hij is klein:** geluid, ondertitels, volledig scherm en tv. Er zit geen tijdbalk in.
- **Voorkeur voor de videodienst: Mux.** De eerste 100.000 kijkminuten per maand zijn gratis. Dat is genoeg voor 1.100 mensen bij een film van 90 minuten. Reserve: Cloudflare Stream, waar zo'n avond met 1.000 kijkers ongeveer $ 95 kost.
- **De regels kosten waarschijnlijk meer dan de techniek.** Voor muziek is een licentie nodig, en misschien moet je de avond melden bij het Commissariaat voor de Media en het NICAM. Samen is dat € 130 tot misschien € 2.300 per jaar. Vraag dit als eerste na; de berichten staan onderaan klaar.
- **Er moet eerst iets anders af:** de website zelf ([plan-website.md](plan-website.md)). Testen kan vanaf stap 4 daarvan, kijkers van buiten pas na stap 7.

## Uitgangspunten

| Onderwerp | Idee |
| --- | --- |
| Waar | Alleen op de website. In de app hooguit een aankondiging met een link. |
| Wanneer | Eén vaste avond per maand, op een donderdag |
| Wat | Films van jonge makers, alleen met hun toestemming |
| Hoeveel kijkers | Ongeveer 1.000 tegelijk |
| Waarop | Telefoon, laptop en tv |
| Beveiliging | Versleuteld, en de link werkt niet voor altijd |
| Geld | Gratis voor kijkers. Geen kaartverkoop, reclame, sponsors of donaties, want dat is commercieel (zie `CLAUDE.md`). |
| Aanpak | De makkelijkste weg die goed werkt |

## Zo gaat een avond

1. De maker levert de film een paar weken van tevoren aan. Laurens zet hem bij de videodienst en zet de avond klaar.
2. Op `/bioscoopavond` staat welke film het is, van wie, en hoe laat hij begint. Die pagina kan iedereen zien.
3. Een kwartier van tevoren gaat de zaal open. Je logt in en klikt op **Neem plaats**. Die klik is nodig, want een browser speelt geen geluid af voordat je ergens op klikt.
4. Je zit op je stoel, met je vrienden voor je. Op het dichte gordijn telt de tijd af.
5. Op de begintijd gaat het licht uit en schuift het gordijn open. Bijna negen seconden later begint de film, bij iedereen tegelijk. Kom je tien minuten later, dan val je in waar de rest is.
6. Moet je even weg, dan kun je pauzeren. Daarna kijk je verder waar je was, of je tikt op **Terug naar het moment**.
7. Na afloop gaat het gordijn dicht en zie je wie de film maakte, met een link naar de pagina van de maker.

## Veel mensen tegelijk laten kijken

### Welke manier

| Manier | Hoe het werkt | Oordeel |
| --- | --- | --- |
| Echte livestream | Een computer of een aparte uitzenddienst speelt de film af en zendt hem uit | Hapert de uitzending, dan hapert het bij iedereen. Pas nodig als er iets echt live is, zoals een gesprek met de maker. |
| Eigen server | De film staat bij ons | Een gewone server haalt vaak 1 gigabit per seconde. Voor 1.000 kijkers is ongeveer 5 nodig. |
| **Klaargezette film met een klok** | De film staat bij een videodienst. De klok van de server bepaalt waar je in de film bent. | **Voorstel.** Er is geen uitzending die kan uitvallen, en geen extra dienst nodig. Mux raadt als eerste een uitzenddienst aan, maar noemt ook deze manier en zegt er goede ervaringen mee te hebben. |

### Waarom duizend kijkers dan kan

- De videodienst knipt de film in stukjes van een paar seconden, in verschillende kwaliteiten. Die techniek heet HLS.
- Kopieën van die stukjes staan op servers dicht bij de kijkers (een CDN). Iedereen haalt daar zijn eigen stukjes op.
- Is jouw internet traag, dan krijg je vanzelf een lagere kwaliteit. Anderen merken daar niets van.
- Onze eigen server krijgt per kijker alleen een paar kleine vragen: mag ik erin, en hoe laat is het?

Geen van de drie diensten hieronder noemt een maximum aan kijkers tegelijk. Vraag het toch na voor de eerste avond met 1.000 mensen.

### Hoe iedereen gelijk blijft

- De speler vraagt de tijd aan onze server, want de klok van een telefoon kan verkeerd staan.
- **Moment in de film = tijd van de server − begintijd.** Daar springt de speler naartoe.
- Elke 15 seconden vergelijkt hij opnieuw. Zit je er meer dan 3 seconden naast, dan springt hij naar het goede moment. Kleinere verschillen laat hij zitten, anders blijft het beeld springen.
- Iedereen zit dan binnen een paar seconden van elkaar. Precies gelijk kan niet, en je merkt het alleen als je naast elkaar zit.
- Drukte je zelf op pauze, dan laat hij je met rust tot je op **Terug naar het moment** tikt.

## Welke videodienst

| | **Mux** (voorkeur) | **Cloudflare Stream** (reserve) | Bunny Stream |
| --- | --- | --- | --- |
| Avond met 1.000 kijkers, film van 90 minuten | $ 0 | $ 95 | $ 10 tot 34 |
| Hoe je betaalt | Eerste 100.000 kijkminuten per maand gratis, daarna $ 1 per 1.000 | $ 1 per 1.000 kijkminuten, en $ 5 per maand voor 1.000 minuten opslag | Per GB, minstens $ 1 per maand |
| Hoogste kwaliteit | 4K | 1080p | 4K |
| Link die verloopt | Ja | Ja, ook met begintijd en land erin | Ja, ook met land erin |
| Ondertitels | .srt en .vtt, automatisch Nederlands (proefversie) | .vtt, automatisch Nederlands | .srt en .vtt, automatisch voor $ 0,10 per minuut |
| DRM (extra slot tegen kopiëren) | $ 100 per maand | Niet genoemd | $ 99 per maand |
| Bedrijf | Amerikaans, komt erbij | Amerikaans, gebruiken we al voor de website | Europees (Slovenië), komt erbij |

**Waarom Mux voorop staat.** Een kijkminuut kost evenveel als bij Cloudflare, maar de eerste 100.000 zijn gratis. Met één avond per maand betaal je dan meestal niets. Proberen kan zonder creditcard. Er zijn twee nadelen. Er komt een bedrijf bij dat het IP-adres van kijkers ziet. En de begintijd en het land moet onze eigen functie controleren, maar dat is weinig werk.

**Wanneer toch Cloudflare Stream:** als je geen extra bedrijf in het privacybeleid wilt, of als Mux stopt met de gratis minuten. Verder is Cloudflare iets makkelijker.

**Wanneer Bunny:** als de gegevens van kijkers bij een Europees bedrijf moeten blijven, of als er duizenden kijkers komen. Bij 5.000 kijkers is Bunny het goedkoopst (zie Kosten).

**Wisselen blijft makkelijk.** Alleen onze serverfunctie weet welke dienst het is. De speler krijgt gewoon een link. We kiezen pas definitief na een proef met één film bij twee diensten (stap 1). Let dan op donkere scènes, want daar zie je slechte kwaliteit het eerst.

Afgevallen:

- **YouTube:** mag niet van onze eigen regels (geen YouTube-speler, geen tracking).
- **Vimeo:** 2 TB per maand bij de gewone pakketten. Een avond met 1.000 kijkers is al ongeveer 3,4 TB.
- **Zelf doen op Cloudflare R2:** bijna gratis, maar dan moeten we het knippen, de kwaliteiten en de beveiliging zelf bouwen.

## De speler

**Wat erin zit:** Neem plaats, geluid, ondertitels, volledig scherm, tv, pauze, Terug naar het moment, en hoe lang de film nog duurt.

**Wat er niet in zit:** een tijdbalk, sneller afspelen, een downloadknop of een chat.

| Waar je kijkt | Hoe het beeld binnenkomt |
| --- | --- |
| Safari op iPhone, iPad en Mac | Safari kan HLS zelf afspelen. AirPlay blijft dan ook werken. |
| Chrome, Edge, Firefox en Android | Met `hls.js`, een gratis bibliotheek (Apache 2.0). Die laden we alleen op deze pagina. Laurens gaf akkoord voor dit pakket bij de proef. |

- **Volledig scherm op een iPhone** gaat via de speler van Apple, en die heeft wel een tijdbalk. Wie daar spoelt, wordt teruggezet naar het moment.
- **Het scherm blijft aan** terwijl je op de film wacht (Wake Lock).
- **Alles werkt ook met het toetsenbord en met VoiceOver.**
- **Waarom niet kant-en-klaar?** Video.js is goed en gratis, maar heeft geen instelling om de tijdbalk weg te halen. Je moet dan zijn hele uiterlijk kopiëren en aanpassen. Wij hebben maar een paar knoppen nodig. Valt zelf maken tegen, dan is dit de reserve.

**Voor wie het bouwt:**

- De code komt in `src/features/bioscoopavond/`, met een eigen HTML-bestand. Alleen de build van de website neemt hem mee, die van de iOS-app niet. Een regel in `tools/check-regels.mjs` bewaakt dat.
- Volgorde bij het afspelen: eerst native als `ManagedMediaSource` bestaat én de browser HLS kan (moderne Safari), dan `hls.js` als `Hls.isSupported()`, en anders weer native (oudere iPhones). Neem de volledige versie van `hls.js`, want de lichte kan geen ondertitels.
- De pagina krijgt eigen beveiligingsregels (`csp()` in `tools/pwa-plugin.js`): het adres van de videodienst bij `connect-src` en `media-src`, en ook `blob:` en `data:` bij `media-src` (`data:` is voor de ondertitels). Voor de testfilm staat dat klaar in `filmCsp()`. De regels van de app zelf blijven zoals ze zijn.
- De service worker laat deze pagina met rust (stap 3 van [plan-website.md](plan-website.md)).
- Het meetpakket van de videodienst (bij Mux heet dat Mux Data) komt er niet in, want dat volgt kijkers.

## De proef met de speler

Op 24 december 2026 is er een proef gebouwd: één testfilm met onze eigen knoppen, en later die dag de zaal eromheen. Er zit nog geen account of database bij, en de tijd komt van de klok van je eigen toestel. De proef is er om te zien of een eigen speler goed genoeg is, en hoe het voelt om samen in een zaal te kijken. Hij staat **op de testserver en op test.fillem.nl** (achter het slot), en niet in de iOS-app of in de website voor iedereen.

- **Tablet en laptop:** je zit in de zaal. De testfilm draait elk heel en half uur, en vanaf een kwartier ervoor kun je gaan zitten. Met het balkje **Proef** rechtsboven spring je naar een ander moment van de avond, dus wachten hoeft niet.
- **Telefoon:** alleen de speler, zonder klok. Na Neem plaats begint de film meteen. De zaal komt hier niet: Laurens haalt de website later van de iPhone af.
- **Kan een browser de zaal niet tekenen,** dan komt vanzelf de gewone speler.

**Bekijken:** start `npm run telefoon` en open op de Mac `http://localhost:5173`. Klik in het menu links, onder Profiel, op **Fillem's Cinema** (sinds 24 december 2026, versie 13.25). Hetzelfde menu staat op de pagina zelf, dus je kunt meteen weer ergens anders heen. De film stopt dan.

Op een iPad open je in Safari `http://<naam-van-de-Mac>.local:5173/bioscoopavond`, op hetzelfde wifi. Op een telefoon werkt dat adres ook; daar is er geen menu links.

**De testfilm** is Tears of Steel (2012) van de Blender Foundation, met licentie CC BY 3.0. Hij komt van een testserver van Unified Streaming. Die ziet het IP-adres van wie kijkt, maar pas na de klik op Neem plaats. De tekst linksboven in beeld en het logo rechtsboven horen bij de testfilm.

Wat er van de zaal getest is, staat in [ontwerp/bioscoopzaal](ontwerp/bioscoopzaal/README.md#getest). Dit is van de speler zelf:

| Waar | Wat er goed ging |
| --- | --- |
| Chrome 159 op de Mac, ook op de maat van een tablet en een telefoon | Spelen, pauze, geluid, ondertitels, volledig scherm, einde en opnieuw, het toetsenbord, via het menu weg en weer terug, en alles in het Engels. Ook als het misgaat: internet weg en weer terug, een server die niet antwoordt, beschadigde stukjes film en een heel oude browser |
| Safari in een iPhone-simulator (iOS 27.2) | Spelen, pauze, ondertitels, volledig scherm, liggend, einde en opnieuw. Op zijn kant ook het menu links |

**Nog niet getest:** een echte iPhone, iPad en Android, Firefox en Edge, AirPlay naar een tv, een gecast tabblad, en Safari zonder internet.

**Wat we ervan leerden:**

- **Zwart beeld na verversen: kijk dit na op een echte iPhone, en in Safari op de Mac.** Ververs je in de simulator de pagina terwijl de film loopt, en neem je dan weer plaats, dan hoor je de film wel, maar blijft het beeld zwart tot je Safari opnieuw start. Hetzelfde gebeurt als je tijdens de film via het menu weggaat en met de terugknop van Safari terugkomt. Een kale testpagina met alleen een `<video>` doet hetzelfde, dus het ligt niet aan onze speler. Of een echte iPhone dit ook heeft, weten we nog niet.
- **Weg en weer terug verschilt per browser.** Ga je tijdens de film naar een andere pagina en met de terugknop weer terug, dan staat de film in Chrome op pauze waar je was, of begin je opnieuw bij Neem plaats. In Safari loopt hij vanzelf verder. Bij samen kijken (stap 3) moet de pagina bij terugkomen dus altijd zelf het goede moment opzoeken.
- **De speler van Apple** (volledig scherm op een iPhone) heeft een tijdbalk, knoppen voor 10 seconden terug en vooruit, en een snelheid. Sluit je hem, dan staat de film op pauze. Bij samen kijken (stap 3) moet de pagina de film dus terugzetten naar het moment, op gewone snelheid, en weer laten lopen. Na de film sluit onze pagina hem zelf, anders blijft er een zwart beeld staan.
- **Zonder internet** blijft `hls.js` proberen zonder iets te melden. De pagina zegt het daarom zelf, en gaat vanzelf verder als het internet terug is.
- **Wachten in een ander tabblad.** Chrome haalt daar geen film op zolang er op de pagina nog niets heeft gespeeld. Wie zo wachtte, miste het begin. Nu speelt er bij de klik op Neem plaats een duizendste seconde stilte, en dan gaat het goed.

**Als de speler doorgaat (stap 2):**

- Voor een tablet en laptop is het uiterlijk gekozen: de zaal. Voor een telefoon niet, en dat hoeft ook niet als de website daar weggaat.
- **Gedaan (24 december 2026, versie 13.34):** de pagina zit in de website voor test.fillem.nl, met een eigen build (`tools/website.mjs`). De iOS-app en `npm run website:live` hebben hem niet. De service worker haalt `hls.js` en de plaatjes van de zaal (5,5 MB) niet vooraf op.
- Het balkje Proef is er alleen op de testserver.
- De knop in het menu is er alleen als de pagina in de build zit. Met de vlag `bioscoopavond` kan de knop op afstand uit (`zaalOpen()` in `core/bioscoop.js`); de pagina zelf blijft dan bereikbaar via haar adres.
- Komen er andere testers op test.fillem.nl, zet dan eerst in `privacy.html` dat de server van de testfilm (Unified Streaming) het IP-adres van kijkers ziet, of haal de Cinema eruit. Nu komt alleen Laurens door het slot.
- Kies hoe je er op een telefoon komt: de vijf plekken onderin zijn vol.
- Het menu op de pagina weet nog niet wie er is ingelogd. Kijk je rond zonder account, dan mist daar de knop Inloggen.
- De zaal heeft een vaste proef in Chrome: `tools/rooktest/zaal.mjs`. De proeven van de losse speler waren losse scripts die niet in het project staan. Maak ze dan daar.
- Uitleg bij casten en de kabel, en op Android het beeld laten draaien in volledig scherm.

## Op tv

| Manier | Van en naar | Eerste versie |
| --- | --- | --- |
| AirPlay | iPhone, iPad of Mac naar een Apple TV of een tv met AirPlay | Ja, met een knop in de speler |
| Tabblad casten | Chrome op een laptop naar Chromecast of Google TV | Ja. Dit zit al in Chrome; wij zetten er uitleg bij. |
| Kabel | Laptop naar elke tv | Ja, ook met uitleg |
| Browser op de tv zelf | Sommige tv's | Uitproberen in stap 2, nog niets beloven |
| Eigen Chromecast-knop | Android naar Chromecast | Nee. Daarvoor moet er een script van Google op de pagina. |

## Wie mag naar binnen

1. **Een plaats.** Vanaf een kwartier van tevoren vraagt de pagina een plaats aan onze serverfunctie. Die kijkt of je bent ingelogd, of de zaal nog niet vol is en of je in Nederland bent.
2. **De link.** In de laatste twee minuten krijg je de link naar de film, of meteen als je later binnenkomt. De link is ondertekend en verloopt een uur na afloop. De pagina's vragen hem verspreid over die twee minuten, niet allemaal in dezelfde seconde.
3. **De geheime sleutel** voor die links staat alleen op de server, nooit in de website of in git. De functie draait bij Cloudflare, op hetzelfde adres als de website. Cloudflare geeft ook door uit welk land iemand komt.

Zet een link niet vast op een IP-adres, want dat verandert als je telefoon van wifi naar 4G gaat.

| Dit houden we tegen | Dit niet |
| --- | --- |
| Meekijken met de verbinding (https) | Je scherm opnemen. Dat kan niemand helemaal voorkomen. DRM maakt het moeilijker; doe dat alleen als een maker het eist. |
| Een link die je later nog gebruikt of doorstuurt | Een link doorsturen tijdens de avond zelf |
| Kijken zonder account of vanuit een ander land | Een VPN. En wie technisch is, kan vooruitkijken zodra hij de link heeft. |

**Let op de voordeur.** Niet de film, maar het inloggen loopt als eerste vast:

- **Mails met een code.** Supabase verstuurt met een eigen maildienst standaard hooguit 30 mails per uur (kijk eerst wat er nu staat). Komen er vlak van tevoren 200 nieuwe mensen, dan wachten de meesten op hun code terwijl de film begint. Zet die grens hoger, stem het af met Brevo, en vraag mensen om hun account eerder te maken.
- **Vragen aan de server.** Vraagt elke pagina om de twee minuten of er iets veranderd is, dan zijn dat bij 1.000 kijkers ongeveer 62.000 vragen op een avond. Dat past in het gratis pakket van Cloudflare (100.000 per dag). Elke minuut vragen past niet.

## Als er iets misgaat

| Wat | Wat we doen |
| --- | --- |
| De videodienst heeft een storing | Bericht in de zaal en de begintijd verschuiven. Lukt het niet, dan een nieuwe datum. |
| De film moet later beginnen | Laurens past één tijd aan. Alle pagina's volgen binnen twee minuten. |
| De zaal is vol | Nette melding, met een link naar de maker. Het maximum aantal plaatsen houdt ook de kosten in de hand. |
| Onze eigen functie valt uit tijdens de film | Wie al kijkt, kijkt gewoon door: de speler heeft de link en de tijd al. |
| De maker trekt de film terug | De avond gaat op 'gestopt' en de film gaat weg bij de videodienst. |
| Bij veel mensen ging het mis | De film blijft tot de volgende avond staan, als de maker dat vooraf goed vond. |

**Draaiboek:**

- **Week ervoor:** film helemaal bekeken, ondertitels nagelezen, tekst goedgekeurd door de maker, mailgrens hoger gezet.
- **Dag ervoor:** een proefavond met de echte film en een paar testers, op telefoon, laptop en tv.
- **Kwartier ervoor:** op drie apparaten in de zaal.
- **Dag erna:** film verwijderen, en het aantal kijkers doorgeven aan de maker en aan Buma/Stemra.

## Films aanleveren

| Onderdeel | Wat je de maker vraagt |
| --- | --- |
| Film | MP4 (H.264), 1080p, ongeveer 8 megabit per seconde. Een film van 90 minuten is dan ruim 5 GB. Geen HDR. |
| Geluid | Stereo (AAC) |
| Ondertitels | Een los bestand (.srt of .vtt), Nederlands en als het kan Engels |
| Beeld | Eén liggende foto uit de film, minstens 1920 breed |
| Tekst | Titel, jaar, lengte, makers en twee of drie zinnen over de film |
| Muzieklijst | Per nummer: titel, componist en hoeveel minuten. Dit is nodig voor Buma/Stemra. |
| Leeftijd | Voor welke leeftijd, en of er geweld, seks, drugs of iets anders heftigs in zit |

Eerst stuurt de maker het bestand gewoon naar Laurens, en die zet het bij de videodienst. Later kan er een uploadlink komen voor één keer; alle drie de diensten hebben dat.

## Afspraken met de maker

Schriftelijk, vóór de aankondiging:

- **Wie de rechten heeft.** Dat kan ook een producent, fonds of filmschool zijn. De Filmacademie heeft bijvoorbeeld eigen afspraken met Eye Film Player over afstudeerfilms.
- **Alleen deze avond.** De maker houdt alle rechten.
- **Wanneer, waar en voor hoeveel mensen:** de datum, alleen Nederland, het aantal plaatsen, en of de film na een storing nog een dag mag blijven staan.
- **Wat we mogen laten zien:** foto, naam en tekst, op de website én in de app.
- **De muziek mag in deze film gebruikt worden,** ook online.
- **Vergoeding,** ook als die € 0 is.
- **Terugtrekken en verwijderen:** tot wanneer de maker nee kan zeggen, en dat de film na de avond weggaat.
- **Festivals.** Sommige festivals weigeren een film die al online te zien was. Sundance 2026 doet dat bijvoorbeeld bij korte films. De maker moet dit zelf nakijken voordat hij ja zegt.

## Regels in Nederland

Dit is geen juridisch advies, maar wat er op de websites van de instanties staat. Op elke rij blijft een vraag open.

| Onderwerp | Wat ik vond | Nog vragen |
| --- | --- | --- |
| **Muziek** (Buma/Stemra) | Twee tarieven die kunnen passen. Livestream op een eigen website: € 130 per jaar. Film op aanvraag: € 130 tot € 650 per jaar, tot 4.333 keer kijken. Daarboven noemt de kaart niets voor een gratis dienst. Reken je met hun minimum van € 0,15 per keer (lange film, 100% muziek), dan kosten 12 avonden met 1.000 kijkers € 1.800 per jaar. Bij minder muziek is het minder. Zonder btw. | Welk tarief geldt voor een gratis film op een vaste tijd? |
| **Mediawet** (Commissariaat voor de Media) | Een omroep heeft een schema met "begintijdstippen en titels van meerdere programma's" en heeft vooraf toestemming nodig. Een dienst op aanvraag moet zich binnen twee weken melden en betaalt ongeveer € 200 per jaar, maar alleen als hij aan vijf voorwaarden voldoet. Eén daarvan is dat het een economische dienst is. | Valt één gratis film per maand onder een van de twee? |
| **Kijkwijzer** (NICAM) | De symbolen mag je pas gebruiken als je bent aangesloten. Voor uploaders met lange video's kost dat € 303 per jaar. | Moeten wij ons aansluiten? Tot die tijd: een eigen zin over leeftijd en inhoud, zonder de symbolen. |
| **Vergoeding voor makers** (Auteurswet, artikel 45da) | Wie een film op een vaste tijd laat zien, kan een vergoeding schuldig zijn aan makers die hun rechten aan een producent gaven. Dat geldt niet voor films waarbij de exploitatie niet het doel is. | Waarschijnlijk alleen belangrijk bij films met een producent. Vraag het dan aan die producent. |

**Leeftijd.** Fillem is voor 16 jaar en ouder. Kies voorlopig alleen films die daarbij passen, dus niets voor 18+.

## Privacy

- `privacy.html` noemt straks de videodienst, want die ziet het IP-adres van kijkers. Met die dienst sluiten we een verwerkersovereenkomst.
- We tellen **hoeveel** mensen kijken, niet **wie**. Dat aantal is genoeg voor de maker en voor Buma/Stemra.
- Geen meetpakket van de videodienst en geen scripts van Google.
- Komt er later een herinnering ("Ik kom"), dan bewaren we wel wie er komt. Dat moet dan ook in `privacy.html`.

## Keuzes voor Laurens

Nog geen ervan is gemaakt.

| # | Vraag | Voorstel |
| --- | --- | --- |
| 1 | Welke videodienst? | Mux, met Cloudflare Stream als reserve. Definitief na de proef in stap 1. |
| 2 | Moet je inloggen om te kijken? | Ja, met een gratis account. Dat houdt bots buiten en iedereen heeft dan 16+ aangevinkt. De pagina over de avond is wel voor iedereen. |
| 3 | Alleen in Nederland? | Ja. Toestemming en regels gelden per land. |
| 4 | Mag je later binnenkomen, pauzeren of achteraf kijken? | Later binnenkomen en pauzeren wel; in de proef kan dat al. Achteraf kijken alleen na een storing. |
| 5 | Hoeveel plaatsen? | De eerste keer 100, daarna stap voor stap naar 1.000. |
| 6 | Korte of lange film? | Begin met korte films, samen hooguit 45 minuten. Er kan minder misgaan. |
| 7 | Staat de avond ook in de app? | Alleen een aankondiging met een link die de browser opent. |
| 8 | Welke donderdag, en hoe laat? | Nog open. |

## Stappen

Elke stap eindigt zoals in [plan-website.md](plan-website.md): testen, laten zien, en pas na akkoord vastleggen. Pushen en alles op de server gaat alleen met een ja van Laurens.

### 0. Voordat we bouwen

- [ ] Antwoord van Buma/Stemra, het Commissariaat voor de Media en het NICAM
- [ ] De website draait achter het slot (stap 4 van [plan-website.md](plan-website.md))
- [ ] Eén maker wil meedoen
- [ ] De keuzes hierboven zijn gemaakt

### 1. Proef met de videodienst (klein)

- Zet één korte film bij Mux en bij Cloudflare Stream. Bekijk ze naast elkaar op telefoon, laptop en tv.
- Let op donkere scènes, het geluid, de ondertitels en hoe snel het beeld er is.
- Kijk de prijzen opnieuw na. Vraag Mux wat er gebeurt als het gratis pakket halverwege een film op is.
- **Klaar als** Laurens een dienst heeft gekozen.

### 2. De speler (middel)

- De pagina `/bioscoopavond` op `test.fillem.nl`, met één testfilm en alle knoppen.
- Voor tablet en laptop is de zaal al gekozen en gebouwd (zie [de proef](#de-proef-met-de-speler)). Blijft de website ook op een telefoon, dan daarvoor eerst schetsen.
- **Klaar als** de film goed speelt in Safari, Chrome, Firefox en Edge, op iPhone, iPad en Android, en op tv met AirPlay en met een gecast tabblad.

### 3. De klok (middel)

- **Al gebouwd, in de zaal:** aftellen, vanzelf beginnen en later binnenkomen. Alles volgt daar uit één begintijd (`klok.js`), nu nog met de klok van het toestel.
- **Nog te doen:** de tijd van onze server, elke 15 seconden bijsturen, en Terug naar het moment. Pauzeer je nu, dan loop je daarna achter op de rest.
- Ook testen met de klok van een toestel met opzet verkeerd.
- **Klaar als** drie apparaten naast elkaar na een half uur binnen 3 seconden van elkaar zitten, ook als één telefoon tussendoor op slot ging.

### 4. De toegang (middel)

- De serverfunctie bij Cloudflare, en een tabel met de avonden: film, maker, begintijd, plaatsen en stand (gepland, uitgesteld, bezig, gestopt). Alleen een beheerder mag die aanpassen. De migratie gaat eerst naar het testproject, met akkoord.
- Een belastingstest van de functie met 1.000 nepkijkers in één minuut. Vraag de videodienst eerst of je hun kant ook mag belasten.
- **Klaar als** een gekopieerde link na de avond niet meer werkt, je zonder account niet binnenkomt, en de belastingstest goed gaat.

### 5. Proefavond (klein)

- Met 10 tot 20 testers, een korte film en het draaiboek. Verschuif met opzet een keer de begintijd.
- **Klaar als** iedereen de film heeft gezien en we weten wat er beter moet.

### 6. De eerste echte avond (klein)

- Pas als de website open is (stap 7 van [plan-website.md](plan-website.md)), `privacy.html` is bijgewerkt en stap 0 rond is.
- Met hooguit 100 plaatsen. Daarna steeds meer.
- **Klaar als** de avond voorbij is, de film weg is en de maker weet hoeveel mensen keken.

## Kosten

Per avond, voor een film van 90 minuten, in dollars en zonder btw:

| Kijkers | Mux | Cloudflare Stream | Bunny Stream |
| --- | --- | --- | --- |
| 100 | $ 0 | $ 14 | $ 1 tot 3 |
| 500 | $ 0 | $ 50 | $ 5 tot 17 |
| **1.000** | **$ 0** | **$ 95** | **$ 10 tot 34** |
| 2.000 | $ 63 | $ 185 | $ 20 tot 68 |
| 5.000 | $ 333 | $ 455 | $ 51 tot 169 |

Zo is gerekend: iedereen kijkt de hele film, en er is één avond per maand. Bij Mux is het de kwaliteit 'Plus', met het maandelijkse tegoed van $ 20 eraf. Bij Cloudflare zit er één maand opslag in. Bij Bunny is het 3 tot 5 megabit per seconde per kijker. Wat de speler vooruit laadt, telt overal mee, dus het echte bedrag kan iets hoger zijn.

| Per jaar | Bedrag |
| --- | --- |
| Muziek (Buma/Stemra) | € 130 tot € 1.800 |
| Commissariaat voor de Media, als het moet | ongeveer € 200 |
| NICAM, als het moet | € 303 of een ander tarief |
| Serverfunctie bij Cloudflare | € 0. Bij meer dan ongeveer 1.600 kijkers $ 5 per maand. |

Is er toestemming als omroep nodig, dan komen er toezichtskosten bij. Dat bedrag heb ik niet gevonden.

## Wat Laurens zelf moet doen

1. De twee berichten hieronder sturen. Dat kan nu al en kost niets. De antwoorden bepalen of dit plan door kan gaan.
2. Vraag je een maker om toestemming voor Ontdek, vraag dan meteen of een Bioscoopavond een idee is.
3. Bij stap 1: een account maken bij Mux (gratis) en Cloudflare Stream aanzetten ($ 5 per maand voor de opslag).
4. Per avond: de film kiezen, afspraken maken en het draaiboek volgen. Dit handwerk blijft terugkomen. Een uploadlink voor makers en een beheerscherm kunnen het later kleiner maken.

## Nog niet in de eerste versie

- **Live chat.** Het betaalde pakket van Supabase heeft 500 live verbindingen tegelijk; 1.000 kijkers passen daar niet zomaar in. Er is dan ook moderatie nodig.
- **Een cijfer geven na de film.** Dat kan zodra makers-films een cijfer kunnen krijgen (stap 5 van [plan-nieuw-ontdek.md](plan-nieuw-ontdek.md)).
- **Een gesprek met de maker na afloop.** Dat is wél echt live. Mux en Cloudflare kunnen het, maar het vraagt meer techniek en iemand die meekijkt.
- **Herinneringen, een Chromecast-knop, 4K en DRM.**

## Berichten (concept)

**Aan het Commissariaat voor de Media** (cvdm@cvdm.nl), en met dezelfde uitleg aan het NICAM (info@nicam.nl):

> Hallo, ik ben student en maak Fillem, een gratis film-app zonder inkomsten. Ik wil op mijn website één avond per maand een film van een jonge maker laten zien, met toestemming van de maker. De film begint op een vaste tijd en is daarna niet meer te zien. Kijkers hebben een gratis account nodig en zijn 16 jaar of ouder. Ik verwacht 100 tot 1.000 kijkers per avond.
>
> 1. Valt dit onder de Mediawet, als omroep of als mediadienst op aanvraag?
> 2. Moet ik vooraf toestemming vragen of me registreren, en wat kost dat per jaar?
> 3. Moet ik me aansluiten bij het NICAM en Kijkwijzer gebruiken?

**Aan Buma/Stemra** (online@bumastemra.nl):

> Hallo, ik ben student en maak Fillem, een gratis film-app zonder inkomsten. Ik wil op mijn eigen website één avond per maand een film van een jonge maker laten zien. De film begint voor iedereen op dezelfde tijd en is daarna niet meer te zien. Ik verwacht 100 tot 1.000 kijkers per avond.
>
> 1. Welke licentie heb ik nodig: die voor livestreaming op een eigen website, of die voor video on demand?
> 2. Wat kost dat per jaar bij 12 avonden?
> 3. Wat als de muziek speciaal voor de film is gemaakt door iemand die geen lid is?

## Wat nog onzeker is

- Alleen de speler en de zaal zijn uitgeprobeerd, met één testfilm (zie [De proef met de speler](#de-proef-met-de-speler)). De bedragen zijn berekend, niet getest.
- Bij Mux: of het gratis pakket stopt bij 100.000 minuten, of dat er dan een rekening komt. Neem voor een echte avond het pakket waarbij je per gebruik betaalt, zodat de film niet halverwege kan stoppen. Mux stuurt wel een waarschuwing bij een bedrag, maar stopt dan niet vanzelf.
- Of AirPlay goed samengaat met een link die verloopt en met het bijsturen van de klok. Dat blijkt in stap 2 en 3.
- De wettekst op wetten.overheid.nl kon ik niet openen. Artikel 45da las ik op een andere site.

## Bronnen

Bekeken op 22 december 2026.

- Mux: [prijzen](https://www.mux.com/pricing), [uitleg bij de prijzen](https://www.mux.com/docs/pricing/video), [gelijk kijken met een klaargezette film](https://www.mux.com/docs/guides/stream-simulated-live), [ondertekende links](https://www.mux.com/docs/guides/secure-video-playback), [beveiligingsregels](https://www.mux.com/docs/core/content-security-policy), [ondertitels](https://www.mux.com/docs/guides/add-autogenerated-captions-and-use-transcripts), [uploadlink](https://www.mux.com/docs/guides/upload-files-directly), [waarschuwing bij een bedrag](https://www.mux.com/docs/pricing/spending-alerts) en [privacy](https://www.mux.com/privacy)
- Cloudflare Stream: [prijzen](https://developers.cloudflare.com/stream/pricing/), [vragen en grenzen](https://developers.cloudflare.com/stream/faq/), [ondertekende links](https://developers.cloudflare.com/stream/viewing-videos/securing-your-stream/), [eigen speler](https://developers.cloudflare.com/stream/viewing-videos/using-own-player/) en [uploadlink](https://developers.cloudflare.com/stream/uploading-videos/direct-creator-uploads/)
- Cloudflare Workers: [prijzen](https://developers.cloudflare.com/workers/platform/pricing/), [grenzen](https://developers.cloudflare.com/workers/platform/limits/) en [land van de bezoeker](https://developers.cloudflare.com/workers/runtime-apis/request/)
- Bunny: [prijzen](https://bunny.net/docs/stream-pricing), [beveiliging](https://bunny.net/docs/stream/security.md), [links die verlopen](https://bunny.net/docs/cdn/security/token-authentication/advanced.md), [bestanden](https://bunny.net/docs/stream/video-specification.md) en [uploadlink](https://bunny.net/docs/stream/tus-resumable-uploads.md)
- Vimeo: [grens per maand](https://help.vimeo.com/hc/en-us/articles/12426275404305)
- De speler: [hls.js](https://github.com/video-dev/hls.js/), [AirPlay in Safari](https://webkit.org/blog/15036/how-to-use-media-source-extensions-with-airplay/), [Video.js 10](https://videojs.org/blog/videojs-10), [Video.js aanpassen](https://videojs.org/docs/framework/html/guides/customize-skins), [volledig scherm](https://developer.mozilla.org/en-US/docs/Web/API/Element/requestFullscreen), [scherm aan houden](https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API) en [tabblad casten](https://support.google.com/chromecast/answer/3228332?hl=nl)
- Supabase: [mail versturen](https://supabase.com/docs/guides/auth/auth-smtp) en [live verbindingen](https://supabase.com/docs/guides/realtime/limits)
- Buma/Stemra: [livestreamen](https://bumastemra.nl/licentie/muziek-tijdens-livestreaming/) en [tarief video on demand 2026](https://bumastemra.nl/app/uploads/BST.448.26_01-VOD.pdf)
- Commissariaat voor de Media: [omroep](https://www.cvdm.nl/sector/commerciele-omroepen/), [toestemming](https://www.cvdm.nl/sector/commerciele-omroepen/toestemming-commerciele-omroep-aanvragen/) en [dienst op aanvraag](https://www.cvdm.nl/sector/commerciele-omroepen/commerciele-mediadienst-op-aanvraag-registreren/)
- NICAM: [aansluiten](https://nicam.nl/aansluiting-aanbieders-online-video) en [kosten voor uploaders](https://nicam.nl/uploader)
- Rechten en festivals: [Auteurswet, artikel 45da](https://www.ie-c.nl/auteursrecht/auteurswet/bijzondere_bepalingen_betreffende_filmwerken_artik/artikel_45d_aw), [Filmacademie en Eye](https://www.filmacademie.ahk.nl/actueel/nieuws/2024/05/afstudeerfilms-filmacademie-te-zien-op-eye-film-player/) en [regels van Sundance 2026](https://www.sundance.org/wp-content/uploads/2025/04/2026_Submissions_Rules.pdf)

## Stand

- [x] Uitgezocht en opgeschreven (22 december 2026)
- [x] Kleine proef met onze eigen speler, los van de stappen hieronder (24 december 2026)
- [x] De zaal eromheen, op tablet en laptop, met de klok van het toestel (24 december 2026)
- [ ] Berichten verstuurd, antwoorden binnen
- [ ] Keuzes gemaakt
- [ ] 1 Proef met de videodienst
- [ ] 2 De speler
- [ ] 3 De klok
- [ ] 4 De toegang
- [ ] 5 Proefavond
- [ ] 6 De eerste echte avond
