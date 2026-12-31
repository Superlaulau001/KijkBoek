# Plan: de website van Fillem

Opgesteld 22 december 2026, op verzoek van Laurens: een website die precies de app is. Dezelfde dag aangevuld met pagina's met films die iedereen kan zien, ook zonder account (stap 8), en met de keuzes van Laurens.

**Stand op 23 december 2026:** stap 1 tot en met 6 zijn gebouwd. Van stap 7 staat klaar wat zonder Laurens kon. [Rondkijken zonder account](#rondkijken-zonder-account) is gebouwd en werkt op de Mac; online blijft dat dicht tot TMDB ja zegt. **Er staat nog niets online.**

**Op een telefoon gebruik je de app, niet de website** (keuze van Laurens, 24 december 2026). Daar zie je alleen een knop naar de App Store, zodra de app daarin staat: [Op een telefoon: alleen de app](#op-een-telefoon-alleen-de-app). De website is er dan voor tablet en laptop.

Laurens heeft later nog meer plannen voor de website. Die staan hier niet in, wel wat nodig is om er ruimte voor te houden ('Ruimte voor later').

## In het kort

- **De website wordt geen tweede app.** Het is dezelfde code. De iOS-app is een webpagina in een jasje (Capacitor); de website is die pagina zonder jasje. Wat je in de app verandert, verandert dus ook op de website.
- **Hij draaide al in een browser, maar het was nog geen goede website.** Op een laptop zag je een telefoon in het midden van het scherm. De terugknop verliet de site, en een link naar een film bestond niet. Dat is nu gebouwd (stap 2 en 6).
- **Twee dingen moeten vooraf goed zijn.** Met twee tabbladen open kon je een cijfer kwijtraken; dat is opgelost (stap 1). En TMDB moet het goed vinden (keuze 1).
- **Het adres wordt fillem.nl.** Het domein blijft bij Squarespace, de website zelf draait op Cloudflare (keuze 3).
- **Volgorde:** eerst veilig, dan online achter een slot voor jou alleen, dan mooi op een groot scherm, dan open voor iedereen samen met deel D. De openbare pagina's met films komen als laatste.
- **Openbare pagina's met films zijn er in twee soorten.** De makers en filmhuizen van Ontdek zijn eigen inhoud, dus daar is TMDB niet voor nodig. Gewone films komen van TMDB en kunnen pas na hun schriftelijke akkoord.
- **Wat het oplevert:** wie geen iPhone heeft, kan op een tablet of laptop meedoen met Vrienden. En de App Store vraagt een openbaar adres voor je privacybeleid en voor hulp; dat heb je dan meteen.

## Zo gaan we te werk

**Elke stap begint pas als Laurens het zegt.** Blok A kan gewoon doorgaan, want daarin wordt niets gebouwd.

| Blok | Wat ik doe | Wat jij doet | Wat je daarna hebt |
| --- | --- | --- | --- |
| **A. Voorbereiden** (kan nu) | Merkcheck (gedaan), helpen als je vastloopt | fillem.nl en hallo@fillem.nl (gedaan), bericht aan TMDB, accounts beveiligen | Zekerheid over de naam en over wat mag |
| **B. Voor jou alleen** | Stap 1 tot en met 4 | Cloudflare aan GitHub koppelen en de app uitproberen op je laptop en telefoon | De app op `test.fillem.nl`, achter een slot |
| **C. Groot scherm** | Stap 5 en 6 | Kiezen uit schetsen, elk scherm goedkeuren | Een website die ook op een laptop mooi is |
| **D. Testers erbij** | Server-backups en mail vanaf fillem.nl | De stappen voor de [backups](plan-backup.md) samen met mij doen, en zeggen wie erin mag | Een paar vrienden op de testversie |
| **E. Open voor iedereen** | Stap 7 | Alles nalopen en akkoord geven | De app op fillem.nl, tegelijk met de App Store |
| **F. Openbare pagina's** | Stap 8 | Makers en filmhuizen vragen, kiezen uit schetsen | Een film delen met iedereen, ook zonder account |

Blok B, C en D kunnen zonder antwoord van TMDB, omdat alles dan nog achter het slot zit. Blok E en de gewone films in blok F niet.

Elke stap gaat hetzelfde:

1. Jij zegt welke stap ik mag doen.
2. Ik bouw en test hem op je Mac. Er gaat niets online.
3. Jij probeert het uit: eerst via je eigen wifi (`npm run telefoon`), vanaf stap 4 op `test.fillem.nl`.
4. Vind je het goed, dan leg ik het vast. Pushen en wijzigingen op de server doe ik alleen na jouw ja.

## Wat "precies de app" betekent

| | Op je telefoon | Op een laptop of tablet |
| --- | --- | --- |
| Schermen, functies, teksten, kleuren | hetzelfde als de app | hetzelfde als de app |
| Indeling | hetzelfde als de app | gebruikt de breedte: menu links, meer posters naast elkaar |
| Je films, cijfers en chats | hetzelfde account | hetzelfde account |

De kolom 'Op je telefoon' geldt tot de app in de App Store staat. Daarna zie je daar [alleen de knop](#op-een-telefoon-alleen-de-app).

Een paar dingen gaan in een browser anders:

- Geen trilling, en voorlopig geen pushmeldingen.
- Safari wist de opslag van een website als je zeven dagen Safari gebruikt zonder die website te openen. Dan log je opnieuw in; je films staan op de server. Alleen wat je zonder internet invoerde en nog niet verstuurd was, is dan weg.
- Een nieuwe versie staat meteen op de website. De app loopt achter zolang Apple keurt of iemand nog niet heeft bijgewerkt.

## Wat ik heb nagekeken

Getest op 22 december 2026 in Chrome (versie 13.2), met 50 testfilms en zonder account.

| Wat | Uitkomst | Stap |
| --- | --- | --- |
| Twee tabbladen, zelfde film | Tabblad A zet het cijfer van 2,0 op 4,5. Zet je de film daarna in tabblad B op je kijklijst, dan staat het cijfer weer op 2,0. **Opgelost.** | 1 |
| Twee tabbladen, zelfde nieuwe film | Tabblad B kan hem niet bewaren, maar toont het nieuwe cijfer toch, tot je ververst. **Opgelost.** | 1 |
| Terugknop met een film open | Je verlaat de site. De app gebruikt de geschiedenis van de browser nergens. **Opgelost.** | 2 |
| Verversen met een film open | De film is dicht en je staat weer op Start. **Opgelost.** | 2 |
| Een adres als `/film/550` | De app start niet: hij zoekt zijn bestanden in de verkeerde map. **Opgelost.** | 2 |
| Links | 0 van de 89 filmkaarten op Start zijn een echte link. | 2 |
| Openingsscherm | Blijft bij elke keer verversen 2 seconden staan. **Opgelost.** | 3 |
| Geïnstalleerd op Android of een laptop (nagebootst) | De tabbalk valt helemaal buiten beeld. **Opgelost.** | 3 |
| Privacybeleid | Opent alleen bij het eerste bezoek. Daarna zie je op die plek de app, ook als je bij 'Account maken' op de link tikt. **Opgelost.** | 3 |
| Grootte van de app | 68 bestanden, samen 2,7 MB. Dat past ruim in een gratis pakket. | 4 |
| Laptop (1440 × 900) | Alles werkt, maar de inhoud is 680 breed. Een gesprek bedekt het midden van de tabbalk. | 5, 6 |
| Toetsenbord | Esc sluit een venster. Page Down doet niets zolang je niet eerst klikt. | 6 |

## Keuzes van Laurens

Gemaakt op 22 december 2026. Keuze 1 is op 23 december ruimer geworden.

| # | Vraag | Keuze |
| --- | --- | --- |
| 1 | Wat zie je zonder in te loggen? | **Alles, behalve je profiel en de sociale functies** (23 december 2026). Bij alles waar je een account voor nodig hebt, staat dat er van tevoren bij: [Rondkijken zonder account](#rondkijken-zonder-account). Online kan het pas als TMDB akkoord is (zie hieronder). Op 22 december koos Laurens al voor openbare pagina's over makers, filmhuizen en gewone films. |
| 2 | Wie mag erop? | **Eerst alleen Laurens, dan een paar testers, dan iedereen**, tegelijk met de App Store-versie. Testers pas als er server-backups en een eigen maildienst zijn (deel D). |
| 3 | Waar draait hij? | **Op Cloudflare.** Alleen het domein blijft bij Squarespace, want daar kan de app zelf niet draaien (zie hieronder). |
| 4 | Welk adres? | **fillem.nl**, gekocht bij Squarespace. |
| 5 | Hoe ziet hij eruit op een groot scherm? | **Een film opent als hele pagina** (richting A, gekozen op 23 december 2026). Alle schermen zijn goedgekeurd. Ontdek kreeg daarna een eigen ontwerp: [A, de avond valt](ontwerp/website/README.md#ontdek-a). |
| 6 | Wanneer bouwen we? | **Pas als Laurens het zegt.** |
| 7 | Wat staat er op een openbare pagina? | **Alleen iets over de film:** titel, jaar, poster, maker en verhaal, met een knop naar de app. Niets van gebruikers, want 'openbaar' betekent in de app nu: iedereen mét de app (stap 8). |

**Bij keuze 1: waarom TMDB eerst.** Hun voorwaarden gelden voor apps én websites. Openbare pagina's worden niet verboden, maar ook nergens toegestaan. Wel noemen ze een "destination website", en bezoekers naar zo'n site trekken, als voorbeeld van *commercieel* gebruik. Daarvoor is een schriftelijke afspraak nodig, misschien tegen betaling. Wat ze met die term bedoelen staat er niet bij, en TMDB beslist zelf. Hun FAQ is milder: commercieel is een project dat vooral geld moet opleveren.

Een openbare filmpagina lijkt meer op zo'n website dan een app achter een inlog. Daarom vraagt het bericht het apart: zegt TMDB nee tegen films zonder account, dan kan de app in de browser voor wie inlogt misschien nog wel. Ga niet open voor iedereen zonder antwoord. Trekt TMDB de sleutel in, dan heeft de app ook geen filmgegevens meer. Zegt TMDB overal nee op, of niets, dan blijft de website achter het slot en maken we alleen de pagina's zonder TMDB openbaar (makers, filmhuizen, privacy, voorwaarden, contact).

**Bij keuze 3: waarom niet op Squarespace.** Een domein is het naambordje, hosting is het huis. Squarespace is een websitebouwer: je maakt er pagina's met hun eigen editor. Fillem is zelfgebouwd, en zo'n app kun je daar niet op zetten. Ook servercode ondersteunen ze niet, en die is nodig voor de openbare filmpagina's. Het naambordje mag wel naar een ander huis wijzen. Dus: fillem.nl blijft bij Squarespace, en daar betaal je de verlenging. De website draait bij Cloudflare. Bezoekers zien alleen fillem.nl. Een websitepakket van Squarespace is niet nodig, en je kunt het domein altijd weer terugzetten.

| Host | Uitkomst |
| --- | --- |
| Squarespace | Alleen voor het domein. Kan geen zelfgebouwde app of servercode draaien. |
| **Cloudflare** | Onbeperkt bezoek gratis, eigen beveiligingsregels, elk adres kan de app openen, een slot, en terug naar de vorige versie als er iets misgaat. Nadeel: je domein moet via Cloudflare lopen (nameservers), en het is een Amerikaans bedrijf dat we in `privacy.html` moeten noemen. |
| GitHub Pages | Raadt zelf af om er wachtwoorden te laten invullen. Eigen beveiligingsregels lijken er niet te kunnen: de uitleg noemt ze niet, en gebruikers melden dat het niet kan. |
| Netlify | Gratis tot ongeveer 15 GB bezoek óf 20 keer publiceren per maand. Dat is krap. |
| Vercel | Gratis alleen voor persoonlijk of niet-commercieel gebruik, en ze mogen je inhoud dan gebruiken om AI te trainen. |

## Stappen

Elke stap eindigt met `npm test`, `npm run regels`, de rooktest (nl en en) en een lokale commit. **Op een telefoon en in de iOS-app verandert er niets**, tenzij het er hieronder bij staat. Dat controleer ik met foto's van ervoor en erna.

Na stap 4 heb je een werkende website voor jezelf. Stap 5 en 6 maken hem mooi op een groot scherm.

### 1. Twee tabbladen zonder verlies (middel)

**Klaar (23 december 2026)**, ook met een echt account op het testproject.

**Wat er misging.** Elk tabblad heeft een eigen kopie van je films in het geheugen. Bewaarde een tabblad iets, dan schreef het zijn hele kopie van die film weg, ook als die oud was. Met een account kon dat oude cijfer ook naar de server gaan, en dus naar je telefoon. De tabbladen delen namelijk het merkteken "tot hier opgehaald" (`kb-sync-<id>`), en zo miste het ene tabblad wat het andere al had opgehaald. In de iOS-app speelt dit niet, want daar is maar één venster.

**Zo werkt het nu:**

- Vóór het bewaren kijkt een tabblad wat er echt op het toestel staat. Alleen wat jij veranderde komt erbij; de rest blijft staan (`bewaren.js` en `drieweg.js` in `core/store`).
- Een tabblad vertelt de andere wat er veranderd is. Die lezen alleen dat opnieuw en laten het meteen zien, ook als de film al openstaat. Typ je daar net een review, dan blijft je tekst staan.
- Eén tabblad tegelijk synchroniseert.
- Inloggen, uitloggen en 'Alles wissen' gelden voor alle tabbladen.
- Zet de browser een tabblad op de achtergrond stil, dan houdt dat de andere niet op. In de eerste versie ging dit nog mis: het andere tabblad kon dan niets meer bewaren. Dat kwam bij het testen naar boven.
- Niet gekozen: maar één tabblad toestaan, zoals WhatsApp. Dat is makkelijker, maar films open je juist graag naast elkaar.

**In de iOS-app** zie je één verschil: staat een film open terwijl er iets van een ander toestel binnenkomt, dan werkt het filmscherm zichzelf bij.

**Noodrem:** de vlag `tabbladen` kan op afstand uit. Dan werkt alles zoals eerst.

**Vaste proeven** (uitleg in de [rooktest](../tools/rooktest/README.md)):

| Proef | Uitkomst |
| --- | --- |
| Vijftien situaties in Chrome, ook met een nagebootst account en een nagebootste telefoon | Alles goed. Met de noodrem aan mislukken er veertien, dus de proeven zien het echt. |
| Twee tabbladen in de motor van Safari | Alles goed |
| Foto's van 21 schermen, van ervoor en erna | Geen verschil door deze stap |

**Wat blijft:** verander je op je telefoon en op de website dezelfde film voordat ze gesynchroniseerd hebben, bijvoorbeeld zonder internet, dan wint voor sommige onderdelen het laatste toestel. Je kijkbeurten blijven wel allemaal staan. Zie [later.md](later.md), 'Website'.

**Met een echt account** (testproject, testaccount Anna, 23 december 2026): elf situaties achter elkaar, met twee tabbladen in Chrome en een nagebootste telefoon ernaast. Alles stond daarna goed op de server, in beide tabbladen en op de telefoon. In de motor van Safari ging het ook goed. Ter controle dezelfde handeling in de oude versie (13.13): daar verdween het cijfer echt, op de server en op de telefoon. De testfilms zijn weer weg.

- **Klaar als** het ook goed gaat met een account op het testproject en een telefoon ernaast. ✅ De telefoon was nagebootst; met een echte iPhone is dit niet geprobeerd.

### 2. Adressen en de terugknop (middel)

**Klaar (23 december 2026).**

| Adres | Scherm |
| --- | --- |
| `/` | Start (of de welkomstpagina als je niet bent ingelogd, stap 7) |
| `/ontdek`, `/zoeken`, `/vrienden`, `/profiel` | de tabs |
| `/profiel/dagboek`, `/films`, `/lijsten`, `/kijklijst` | de onderdelen van Profiel |
| `/vrienden/chat`, `/groepen`, `/ongelezen` | de onderdelen van Vrienden |
| `/film/550`, `/persoon/525`, `/lijst/…`, `/gesprek/…`, `/groep/…` | één film, maker, lijst, gesprek of groep |
| `/instellingen`, `/logboek/2026`, `/jaar/2026`, `/vellen`, `/maker-van-de-week` | instellingen (en elke pagina erachter, zoals `/instellingen/account`), je logboek en jaaroverzicht, vorige vellen postzegels, de maker van de week |
| `/privacy`, `/voorwaarden`, `/contact`, later jouw extra pagina's | gewone pagina's, zonder de app (stap 4 en 7) |

**Zo werkt het:**

- De terugknop van de browser doet hetzelfde als terug in de app: één venster dicht, of naar de vorige tab. Je komt terug op dezelfde hoogte. Vooruit werkt ook.
- Sluit je iets in de app, dan gaat de browser ook een stap terug. Zo brengt de terugknop je nooit terug in iets dat je net sloot.
- Verversen brengt je terug op hetzelfde scherm, met wat eronder lag en even ver gescrold.
- Filters en korte vragen hebben geen eigen adres, maar de terugknop sluit ze wel. Wat je in Zoeken typte of koos, is samen één stap.
- **In een adres staan alleen id's, nooit een naam of een zoekwoord.** Adressen komen in je browsergeschiedenis en in de logboeken van de host. Daarom heeft **een vriend geen eigen adres**: zijn id is zijn gebruikersnaam. De terugknop en verversen werken daar wel.
- Open je een link zonder ingelogd te zijn, dan log je eerst in en kom je daarna op de goede plek. Logt er iemand anders in, dan ziet die niets van wat jij had openstaan. Na stap 8 zie je bij een film eerst de openbare pagina.
- Een adres dat niet bestaat, of een film die TMDB niet kent, geeft 'Deze pagina bestaat niet' met een knop naar Start.
- Elk scherm heeft een eigen titel in het tabblad, zoals 'Fight Club – Fillem'. Cmd-klik, Shift-klik of het middelste muisknopje op een film opent hem in een nieuw tabblad.
- **Verandert er iets op je telefoon?** In de iOS-app niet: die heeft geen adresbalk. Open je Fillem in de browser van je telefoon, dan werkt vegen om terug te gaan nu ook.

**Techniek:** `core/adres.js` (de browser) en `core/adressen.js` (het rekenwerk). Een scherm krijgt zijn adres waar het zich aanmeldt (`registerTab` en `registerSheet`), zie [ARCHITECTURE.md](ARCHITECTURE.md). `base` in `vite.config.js` is nu `/`. De website werkt dus niet meer in een submap, zoals op het oude adres van GitHub Pages.

**Noodrem:** de vlag `adressen` kan op afstand uit. Dan opent elk adres gewoon Start.

**Onderweg gevonden, en ook in de iOS-app opgelost:** sloot je een venster en opende je binnen een derde seconde een ander, dan verdween dat nieuwe venster. De pagina eronder reageerde daarna niet meer, tot je de app opnieuw startte.

**Vaste proeven** (uitleg in de [rooktest](../tools/rooktest/README.md)): zestien situaties in Chrome (`adressen.mjs`, er kwamen er later bij), negentien stappen in de motor van Safari (`webkit/adressen.mjs`), en het rekenwerk in `test/adressen.test.js`.

- **Klaar als** film → maker → film → drie keer terug je op dezelfde plek op Start brengt, verversen overal werkt, en een onbekend adres een nette melding geeft. ✅

### 3. Wat in een browser anders moet (klein)

**Klaar (23 december 2026).** Dit geldt alleen voor de website. De iOS-app blijft zoals hij is.

- **Het openingsscherm verdwijnt zodra de app klaar is**, met een korte overgang van 0,4 seconden. Eerst stond de spoel er altijd 1,6 seconden. Moet je nog inloggen, dan wacht hij tot het inlogscherm er staat.
- **Geïnstalleerd neemt de website de hoogte van het venster**, niet van het hele scherm. De tabbalk is er dus weer, ook als je het venster kleiner maakt. Op het beginscherm van een iPhone blijft het zoals het was, want daar klopt de hoogte die iOS doorgeeft niet altijd.
- **Inzoomen met twee vingers mag.** Houd je een telefoon liggend, dan draait de pagina gewoon mee in plaats van een kwartslag gekanteld te blijven. In het manifest staat niet meer 'altijd rechtop'.
- **Het privacybeleid is weer een gewone pagina**, ook in het inlogscherm. De service worker geeft alleen op adressen van de app de app terug. Die lijst maakt de bouw zelf, uit de schermen die zich aanmelden. Zonder internet doen de app en het privacybeleid het nog.
- **Ook na het eerste bezoek blijft de website openen.** Cloudflare stuurt `/index.html` door naar `/`, en zo'n doorgestuurd antwoord weigert de browser als het uit de offline-opslag komt. De service worker bewaart daarom een schone kopie. Zonder dat was de website bij het tweede bezoek stuk geweest.
- **Uitnodigen zonder deelmenu** kopieert de tekst. Eerst stond er dat het binnenkort kon.
- **Trillen** probeert Safari niet meer: dat kan daar niet, en gaf elke keer een fout.

**Vaste proeven** (uitleg in de [rooktest](../tools/rooktest/README.md)): `website.mjs` opent de gebouwde website als laptop, Android-telefoon en iPhone, met en zonder internet. `webkit/app.mjs` bewaakt dat de iOS-app niet mee verandert.

- **Klaar als** de website geïnstalleerd goed werkt op een laptop en op Android (geleend of nagebootst). ✅ Nagebootst.

### 4. Online, achter een slot (middel)

**De code is klaar (23 december 2026). Online zetten kan alleen Laurens:** de stappen staan in [website/README.md](../website/README.md).

**Klaargezet:**

- **Twee losse sites.** `test.fillem.nl` is de testversie en zit altijd achter het slot (`wrangler.jsonc`). Op `fillem.nl` komt één simpele pagina, 'Fillem komt eraan', met hallo@fillem.nl erop (`website/komt-eraan/`). Die blijft staan tot de lancering. `www.fillem.nl` stuurt door naar `fillem.nl`.
- **Cloudflare haalt de code van GitHub**, allebei vanaf `fase1`. Er komt dus pas iets nieuws online na een push. Eerst draaien de tests en de regels (`npm run website`); gaat er iets mis, dan komt de nieuwe versie er niet op. Bij de lancering gaat `fillem.nl` over naar `main`. Het project krijgt er geen nieuwe pakketten bij.
- **Beveiligingsregels** in `_headers`, die de bouw zelf maakt uit `csp()` in `tools/pwa-plugin.js`. Nieuw: andere sites mogen onze site niet in een kader zetten, en Cloudflare mag niets aan een pagina toevoegen, zoals een bezoekersteller. Het script van het privacybeleid staat daarvoor nu in een eigen bestand.
- **Geen adressen zonder slot:** de extra adressen die Cloudflare anders uitdeelt (`workers.dev` en proefversies) staan uit.
- **Is het slot verlopen**, dan merkt de testversie dat zelf. Anders bleef de bewaarde app openen, zonder ooit nog een nieuwe versie te krijgen.
- De regel voor het `manifest` in `index.html` werkt ook achter het slot (`crossorigin="use-credentials"`). Anders kun je de website daar niet installeren.
- De functie `tmdb` kent `https://fillem.nl` en `https://test.fillem.nl`; het oude GitHub-adres is eruit (`HERKOMST` in `functie.js`). Staat sinds 24 december 2026 online, op het test- en het echte project.

**Nog te doen, met Laurens:**

- [x] `fase1` pushen.
- [x] De functie `tmdb` opnieuw online, op het test- en het echte project (24 december 2026).
- [x] De zes oude regels van Squarespace weg, en het slot op `test.fillem.nl` (24 december 2026). Zonder code kom je op geen enkel adres binnen.
- [x] `fillem-test` bij Cloudflare gekoppeld aan `fase1`, zonder proefversies en zonder `workers.dev`-adres (24 december 2026).
- [x] De testversie staat online op `test.fillem.nl` (24 december 2026). Zonder inlog kwamen alle 48 geteste verzoeken bij het slot uit.
- [x] `www.fillem.nl` stuurt door naar `fillem.nl`, en de site `fillem` is gekoppeld aan `fase1` (24 december 2026).
- [ ] De rest van [website/README.md](../website/README.md): 'Fillem komt eraan' nakijken op `fillem.nl`, en Web Analytics uit. **Het slot** (Cloudflare Access) laat alleen jouw e-mailadres door. De site praat met het echte Supabase-project, dus zonder slot kan iedereen met de link een account maken.
- [ ] `pages.yml` weghalen. Dit vervangt stap 11 van [plan-basis.md](plan-basis.md) (testversie op GitHub Pages). In een submap werkt de website sinds stap 2 niet meer.
- **Klaar als** jij op `test.fillem.nl` inlogt op je laptop en telefoon en je eigen films ziet, en iemand anders alleen het slot.

### 5. Schetsen voor een groot scherm (middel)

**Goedgekeurd op 23 december 2026.** Voor Ontdek koos Laurens daarna een van drie nieuwe ontwerpen: [A, de avond valt](ontwerp/website/README.md#ontdek-a). In plaats van losse tekeningen zit het voorstel meteen in de echte app, achter een schakelaar. De foto's, met verzonnen films, en wat je kiest staan in [ontwerp/website](ontwerp/website/README.md).

In allebei de richtingen staat het menu links. Het verschil: bij **A** opent een film als hele pagina, bij **B** naast de lijst waar je was. **Laurens koos A** (23 december 2026), en die zit in de app. Van B is er alleen een foto.

| Scherm | Zo is het nu |
| --- | --- |
| Menu | Links, met de namen erbij. Op een tablet alleen de symbolen. |
| Start | De Top 10 in één keer in beeld, met het vel postzegels als strook eronder. |
| Zoeken | Vier kleurtegels naast elkaar, en zes of acht posters per rij. |
| Film | Grote poster links, met ernaast je kijkbeurten en alles over de film. |
| Profiel | Zes of acht films per rij. |
| Vrienden | Links je gesprekken, rechts het gesprek. Activiteiten in twee tot vier kolommen. |
| Ontdek | De maker van de week als titelbeeld over de volle breedte. Daaronder de straat, met het filmhuis, het beeld en de film naast elkaar. |
| Korte vragen en filters | Een klein venster in het midden, over de pagina waar je was. |
| Inloggen en Instellingen | Een smalle kolom in het midden. |

- **Klaar:** Laurens heeft per scherm gekozen, en dat staat in [ontwerp/website](ontwerp/website/README.md).

### 6. De indeling bouwen (groot)

**Gebouwd (23 december 2026, versie 13.16, en Ontdek in 13.20).** Alles is goedgekeurd, ook Ontdek. Op verzoek van Laurens is daarna de foto bovenaan [Profiel](ontwerp/website/README.md#profiel) groter geworden (13.21). Bijna alles is opmaak: dezelfde schermen krijgen vanaf 700 breed extra regels. Er zijn geen aparte schermen voor de website.

- **Op een telefoon en in de iOS-app verandert er niets.** Nagemeten: 38 schermen op drie telefoonmaten zijn gelijk aan de vorige versie. Eén ding is ook daar beter: de lege plek na elke 32 films op Profiel is weg, want lange lijsten worden nu in blokken van 24 getekend.
- **Muis en toetsenbord:** je ziet waar je muis op staat, rijen hebben pijlen, en je kunt meteen rollen zonder eerst te klikken. Alles werkt ook met alleen het toetsenbord.
- **Posters** worden opgehaald in de maat waarin je ze ziet: op een groot scherm één maat groter.
- **Uit de [doorlichting](doorlichting.md):** de vaste lettermaten zijn eruit (de eerste helft van punt 11), dus alles groeit mee met grotere letters. Punt 5, kleinere plaatjes in kleine vakjes, wacht op jouw oordeel over de scherpte op je iPhone.
- **Noodrem:** `grootScherm: false` in `src/flags.js`.

**Techniek:** `core/groot.js`, `core/muis.js`, `styles/groot.css` en een `groot.css` per onderdeel, zie [ARCHITECTURE.md](ARCHITECTURE.md). **Vaste proeven:** `breed-proef.mjs`, en `titelbeeld.mjs` voor Ontdek; foto's maken met `breed.mjs` (uitleg in de [rooktest](../tools/rooktest/README.md)).

- **Klaar als** jij elk scherm op het testadres hebt goedgekeurd.

### Testers erbij (blok D, tussen stap 6 en 7)

Dit hoort bij deel D van [plan-fase1-vervolg.md](plan-fase1-vervolg.md), maar kan nu met het eigen domein.

**Uitgezocht op 23 december 2026.**

**1. Server-backups.** Het gratis pakket van Supabase heeft geen backups. Er zijn twee manieren:

| | A: een eigen kopie, elke nacht | B: nu al Supabase Pro |
| --- | --- | --- |
| Kosten | € 0 | $ 25 per maand, en ongeveer $ 10 erbij voor het testproject als dat in dezelfde organisatie zit |
| Hoe | GitHub maakt elke nacht een kopie, versleutelt die en zet hem bij Cloudflare in de EU. Na 30 dagen gaat hij weg. | Supabase maakt elke dag een kopie en bewaart die 7 dagen. |
| Terugzetten | Met een script, op een leeg project | Met een knop. De app ligt er dan even uit. |
| Wat jij doet | Eén keer een opslagplek en een sleutel maken, en de sleutel goed bewaren | Betaalgegevens invullen |
| Nadeel | Meer onderdelen, en de kopie bevat persoonsgegevens (daarom versleuteld) | Kost geld vanaf dag één |

**Gekozen: A** (24 december 2026), want tot de lancering blijft alles gratis. Daarna blijft A nuttig als tweede kopie, los van Supabase. Eén ding is anders dan in de tabel: Supabase maakt de kopie zelf, niet GitHub, en hij gaat na 28 dagen weg. Hoe het werkt en wat er nog moet: [plan-backup.md](plan-backup.md).

**2. Mail vanaf fillem.nl.** Nu komen de codes van een Gmail-adres, en dan belanden ze sneller in de spam.

- In Brevo voeg je bij **Senders, Domains & Dedicated IPs → Domains** het domein `fillem.nl` toe. Je krijgt dan vier regels voor de DNS bij Cloudflare: twee keer `TXT` en twee keer `CNAME`. Zet bij de `CNAME`-regels het wolkje op grijs. Ze zitten hallo@fillem.nl niet in de weg.
- Daarna verander ik de afzender bij Supabase, op beide projecten.
- **Kijk in Brevo ook naar de instelling voor tracking.** Brevo kan bijhouden of iemand een mail opent. Ons privacybeleid belooft dat we dat niet doen, dus het moet uit.

**3. Testers in het slot.** Hun e-mailadressen komen bij de regel `Allow` (gratis tot 50 mensen). Vertel ze dat hun adres dan ook bij Cloudflare staat.

- **Klaar als** een tester een account maakt met een mail vanaf fillem.nl, en we een backup hebben teruggezet op het testproject (het draaiboek: [terugzetten.md](terugzetten.md)).

### 7. Open voor iedereen, samen met deel D (middel)

**Klaargezet (23 december 2026).** De welkomstpagina staat aan sinds versie 13.18. De rest wacht op de lancering.

- **Welkomstpagina** voor wie niet is ingelogd (`features/welkom`). Laurens koos A, het vel postzegels (23 december 2026), en die staat aan. De iOS-app begint gewoon bij inloggen. Raak je je sessie kwijt terwijl je bezig was, dan zie je ook op de website meteen het inlogscherm.
- **Gebruiksvoorwaarden** als concept, in het Nederlands en Engels (`public/voorwaarden.html`), in dezelfde stijl als het privacybeleid. **Laat ze nalezen door iemand die er verstand van heeft.** Dat staat er nu ook bovenaan.
- **Noodknop:** één regel in de database en de website toont alleen nog 'Fillem is even dicht'. De app start dan niet, dus er kan niets meer stuk. Hoe je hem gebruikt staat in [website/README.md](../website/README.md).
- **Een controle vóór elke versie:** met `npm run website:live` komt de app alleen op `fillem.nl` als de voorbeelden en testknoppen uit staan, de link klopt en de voorwaarden zijn ingevuld.
- **Terug naar een oudere versie** kan met een knop bij Cloudflare, zie dezelfde handleiding. Is de database zelf stuk of iets kwijt, dan helpt dat niet: daarvoor is er het draaiboek [terugzetten.md](terugzetten.md).

**Nagekeken:**

| Wat | Uitkomst |
| --- | --- |
| Safari (dezelfde motor, op de Mac) | Alle schermen goed op laptop en tablet. Eén fout gevonden en opgelost: op de welkomstpagina stonden de gaatjes van het vel verkeerd. |
| Alleen het toetsenbord | Je komt overal, en je ziet waar je bent. |
| Schermlezer | Elke knop, elk veld en elk plaatje heeft een naam. Opgelost: open vensters hadden geen naam, en de grote poster had geen kop. Zelf luisteren met VoiceOver moet nog. |
| Leesbaarheid | Alle tekst steekt genoeg af tegen de achtergrond. |
| Firefox en Edge | Staan niet op deze Mac. In de code is nagekeken wat Firefox niet kent, en alles heeft een terugvalroute. Opgelost: Firefox liet een nieuwe bezoeker meteen een vraag over opslag zien. Edge gebruikt dezelfde motor als Chrome. |

**Rem op nepaccounts.** Supabase laat per internetadres 30 aanmeldingen per vijf minuten toe. De zwakke plek is de mail: alle accounts samen mogen 30 mails per uur versturen, dus een bot kan die opmaken. Bij de lancering gaat dat getal omhoog, samen met het betaalde pakket van Brevo. Gebeurt het toch, dan zet je nieuwe accounts even dicht met één schakelaar; de app legt dat netjes uit. Een puzzeltje vóór het aanmelden (captcha) kan ook, maar geldt dan ook voor de iOS-app. Dat doen we pas als het nodig is.

**Voorstel voor databasewijzigingen.** De website is meteen nieuw, maar een iPhone kan weken achterlopen. Daarom gaat elke wijziging voortaan in twee stappen:

1. Eerst komt het nieuwe erbij. Het oude blijft werken.
2. Pas als bijna niemand de oude versie nog heeft, gaat het oude weg. Eerst zet ik dan `min_versie` op de versie die het nieuwe kent, en wachten we acht weken.

**Regels voor inhoud van gebruikers** (de Europese DSA). De meldknop is er, net als het verbergen en schorsen. Wat nog mist voordat vrienden, reviews of chat aangaan: iemand van wie iets verborgen is, moet te zien krijgen dát het zo is en waarom, en hoe hij bezwaar maakt. En wie iets meldt, moet horen wat ermee gebeurd is. Zie [later.md](later.md).

- [ ] TMDB heeft schriftelijk laten weten dat de app in de browser mag (vraag 1 in het bericht).
- [ ] De merkcheck is herhaald. Die van 22 december 2026 was goed, maar er kunnen merken bij zijn gekomen.
- [ ] De rest van deel D is klaar: de gebruiksvoorwaarden nagelezen en ingevuld, en de belastingstest op het testproject.
- [x] Welkomstpagina: A staat aan (23 december 2026, versie 13.18).
- [ ] De link naar de App Store staat in `APP_STORE` (`src/app.config.js`), zodra de app daar te vinden is. Dan komt de knop op de welkomstpagina, en ziet een telefoon [alleen nog die knop](#op-een-telefoon-alleen-de-app).
- [ ] De support-URL in App Store Connect is `https://fillem.nl/privacy`, niet `https://fillem.nl`. Apple wil daar zien hoe je ons bereikt, en op een telefoon staat op `fillem.nl` alleen de knop.
- [x] `privacy.html` noemt Cloudflare, want dat ziet het IP-adres van bezoekers en stuurt de mail door (22 december 2026).
- [ ] hallo@fillem.nl gaat naar de definitieve mailbox (Laurens koppelt er nog een ander adres aan), en `privacy.html` noemt het bedrijf waar die mailbox staat.
- [ ] Nagekeken of de tekst over Cloudflare in `privacy.html` nog klopt: draait de app zelf in de browser via Cloudflare, en zijn hun voorwaarden veranderd (nieuwe versie vanaf 15 januari 2027)?
- [x] De controle hoort bij het bouwen: geen voorbeelden en geen testknoppen (`npm run website:live`).
- [x] Een rem op nepaccounts van bots: de limieten van Supabase nagekeken (zie hierboven). Bij de lancering nog: het aantal mails per uur omhoog, van 30 naar bijvoorbeeld 200 (`email_sent` in `supabase/config.jsonc`). Zolang het 30 is, kunnen er per uur maar 30 mensen een account maken. Kies er een pakket van Brevo bij dat dat aankan.
- [ ] Na de overstap op Supabase Pro: 'Leaked password protection' aan (Authentication → Sign In / Providers → Email). Dan weigert Supabase wachtwoorden die al eens gelekt zijn.
- [x] Noodknop: een vlag op afstand (`websiteDicht`) waarmee de website alleen nog 'Fillem is even dicht' toont.
- [ ] Nagekeken in Safari, Chrome en met alleen het toetsenbord (gedaan). Nog te doen: Firefox, Edge en luisteren met VoiceOver.
- [ ] `APP_LINK` wordt `https://fillem.nl`: uitnodigingen krijgen een link. Op een telefoon opent die de knop naar de App Store.
- [ ] Afgesproken dat databasewijzigingen blijven werken met oudere appversies (het voorstel hierboven).
- [ ] Dan pas komt de app op `fillem.nl`, in plaats van de pagina 'Fillem komt eraan'. De testversie houdt zijn slot.

### Op een telefoon: alleen de app

**Gebouwd op 24 december 2026.** Laurens wil dat iedereen op zijn telefoon de app gebruikt. Wie daar fillem.nl opent, ziet dus niet de website, maar alleen de knop 'Download in de App Store' ([foto](ontwerp/website/README.md#op-een-telefoon)). Op een tablet, op een laptop en in de iOS-app verandert er niets.

- **Het gaat vanzelf aan** zodra `APP_STORE` is ingevuld (`src/app.config.js`). Tot dan zie je op een telefoon gewoon de website, want er valt nog niets te downloaden.
- **Het geldt voor elk adres,** dus ook voor een gedeelde film, een uitnodiging en `test.fillem.nl`. Alleen het privacybeleid en de voorwaarden blijven te lezen.
- **Een telefoon die geen iPhone is, krijgt geen knop,** want daar is geen app voor. Er staat dan dat de website op een tablet of laptop wel werkt.
- **De website start er niet:** geen inlog en geen opslag. Wat er al op die telefoon stond, blijft staan.
- **Bij twijfel zie je de website.** Een iPad zegt altijd dat hij een Mac is, en een iPhone met 'Vraag om desktopsite' ook. Het verschil is hoe scherp het scherm is. Een oudere iPhone (de 11, de SE) is even scherp als een iPad, dus die krijgt met 'Vraag om desktopsite' wel de website. Een iPad die er niet in kan, zou erger zijn.
- **Noodrem:** de vlag `telefoonApp` kan op afstand uit. Dan komt de website vanzelf terug.

| Getest | Uitkomst |
| --- | --- |
| Negentien situaties in Chrome: zes telefoons, elf tablets en laptops, een telefoon waarop je al was ingelogd, en de vlag op afstand (`telefoon.mjs`) | Alles goed. In vier versies die expres kapot waren, zag de proef het elke keer. |
| Safari in de simulator (iPhone 17): rechtop, op zijn kant, met 'Vraag om desktopsite' en in een privévenster | Alles goed |
| Een echte iPad en een echte Android-telefoon | Nog niet geprobeerd, alleen nagebootst in Chrome |

Heeft iemand de app al, dan opent een gedeelde film op een telefoon toch alleen de knop. Dat lossen universal links op (stap 8).

Code: `flags.telefoonApp`, `core/telefoon.js` en `features/welkom`.

### Rondkijken zonder account

**Gebouwd op 23 december 2026 (versie 13.19), online nog dicht.** Laurens wil dat je ook zonder account de website op kunt, en dan alles kunt behalve de sociale functies en je profiel. In de iOS-app verandert er niets.

| Vrij | Account nodig |
| --- | --- |
| Start: de Top 10 en de vellen postzegels | Cijfers, kijkbeurten en wat je erbij schrijft |
| Films en makers bekijken, en een film delen | Kijklijst, lijsten en favorieten |
| Zoeken, met alle filters | Zelf een film toevoegen, je streamingdiensten |
| Ontdek: de maker van de week en de filmstraat | Profiel |
| Taal, privacybeleid, voorwaarden en contact | Vrienden, chat, groepen en melden |

- **Van tevoren gezegd.** Het staat op de welkomstpagina, op Profiel en Vrienden zelf, op het filmscherm en bij een losse postzegel. Tik je toch, dan komt er een korte vraag: account maken, inloggen of niet nu. De film blijft gewoon staan, en na het inloggen ben je weer bij dezelfde film.
- **Waarom je zonder account geen cijfers en kijklijst hebt:** dat ís je profiel. En Safari gooit na zeven dagen weg wat een website bewaart. Dan ben je je films kwijt, en dat mag nooit. Van een bezoeker bewaren we dus niets. Alleen de browser zelf onthoudt dat je voor rondkijken koos.
- **Een link** naar een film, een maker of Ontdek gaat meteen open. Op het adres van de website zelf begin je op de welkomstpagina.
- **Op een telefoon kan het niet** zodra de app in de App Store staat: daar zie je dan [alleen de knop](#op-een-telefoon-alleen-de-app).

**Online is het dicht, ook als de vlag aan staat.** Een gebouwde website kan zonder account geen filmgegevens ophalen (`tmdbZonderAccount` in `core/tmdb/client.js`), en `website.mjs` bewaakt dat. Dit is nodig om het open te zetten:

- [ ] TMDB zegt schriftelijk ja op vraag 2 in het bericht.
- [ ] Laurens zegt ja.
- [ ] De functie `tmdb` laat bezoekers toe. Mijn voorstel: standaard dicht, open met een schakelaar op afstand, en met een strenge limiet per internetadres. Anders kan een bot via ons heel TMDB opvragen. Eerst op het testproject.
- [ ] Ontdek geeft makers en filmhuizen ook zonder account, als zij toestemming gaven voor de website.
- [ ] `privacy.html` vertelt over die limiet, want daarvoor kijkt de server naar het internetadres van de bezoeker.

Code: `flags.zonderAccount` (uit = noodrem), `core/bezoek.js` en `features/bezoek`. Proeven: `bezoek.mjs` en `webkit/bezoek.mjs`.

### 8. Openbare pagina's met films (groot)

**Kleiner geworden op 23 december 2026.** Staat rondkijken zonder account straks open, dan opent `/film/550` bij iedereen gewoon de app. De server hoeft dan alleen nog de titel, de omschrijving en het voorbeeldbeeld in de pagina te zetten, voor WhatsApp en Google. Of er daarnaast nog een aparte pagina nodig is, bekijken we bij de schetsen.

| Soort | Mag het? | Wanneer |
| --- | --- | --- |
| Makers en filmhuizen van Ontdek | Ja, dit is eigen inhoud. Alleen de poster bij een antwoord van een maker komt van TMDB; die laten we hier weg. Elke maker en elk filmhuis moet wel toestemming geven voor de website. Het privacybeleid noemt nu alleen de app. | Zodra er echte inhoud op Ontdek staat |
| Gewone films | Alleen als TMDB ja zegt op vraag 2 in het bericht. | Daarna |

- **Lichte pagina's die de server klaarzet.** Google en WhatsApp (voor het voorbeeld bij een link) starten de app niet, of niet goed. Zij zien dan dus niets van de film. Cloudflare kan alleen voor deze adressen servercode draaien; de app zelf blijft gewone bestanden.
- **Eén adres voor iedereen.** `/film/550` opent de app als je bent ingelogd, en anders de openbare pagina met een knop naar de app. Zo werkt een gedeelde link bij iedereen. 'Delen' op het filmscherm stuurt die link dan mee.
- **Wat erop staat bij een gewone film:** titel, jaar, poster, maker en verhaal, met het TMDB-logo, de TMDB-zin en een link naar TMDB. Geen cijfers van TMDB, net als in de app.
- **Niets van gebruikers:** geen namen, cijfers, reviews, lijsten of profielen. 'Openbaar' betekent in de app en in `privacy.html` nu: iedereen mét de app, en niet heel internet. Wil je dat later anders, dan wordt het een aparte keuze per gebruiker, die standaard uit staat.
- **Een eigen weg naar de gegevens.** De functie `tmdb` werkt alleen met een account, en `ontdek()` ook. Dat blijft zo. Er komt een kleine leesfunctie bij, voor gepubliceerde makers en filmhuizen en voor films die al in onze cache staan. Anders kan een bot via ons heel TMDB opvragen. Dit gaat eerst naar het testproject, met jouw akkoord.
- **Regels van TMDB:** niets langer dan 6 maanden bewaren, en de noodknop `tmdbUit` zet ook de pagina's met gewone films uit. AI-bots weren we, want hun gegevens mogen niet voor AI gebruikt worden. Google mag gewone films pas vinden als TMDB dat goed vindt (vraag 3 in het bericht).
- **Op een telefoon** staat ook op deze adressen alleen de [knop naar de App Store](#op-een-telefoon-alleen-de-app). Google bekijkt een website als telefoon, en ziet dan dus ook alleen dat scherm. Bij de schetsen kiezen we of deze pagina's op een telefoon wel open mogen.
- Eerst weer schetsen, voor telefoon en laptop. Jij kiest.
- **Uitgezocht bij Cloudflare (uit hun uitleg, 23 december 2026; nog niet geprobeerd):** `assets.run_worker_first` in `wrangler.jsonc` mag een lijst adressen zijn (`["/film/*", "/persoon/*"]`, met `!` voor uitzonderingen), dus servercode draait alleen daar. Met `HTMLRewriter` zet je titel, omschrijving en voorbeeldbeeld in de pagina. `caches.default` bewaart antwoorden per datacentrum. Gratis: 100.000 verzoeken per dag en 10 ms rekentijd per verzoek.
- **Universal links** (een link opent de iPhone-app) vragen een bestand `apple-app-site-association` en een betaald Apple-account. Dat kan later. Het is wel belangrijker geworden: tot dan opent een gedeelde film op een telefoon alleen de knop naar de App Store, ook als je de app al hebt.
- **Klaar als** een link in WhatsApp een voorbeeld met titel en beeld geeft, iemand zonder account de pagina ziet, en jij er ingelogd meteen de app mee opent.

## Wat Laurens zelf moet doen

**Nu al (blok A):**

1. Het bericht aan TMDB sturen (tekst hieronder). Het antwoord bepaalt wat er openbaar mag.
2. Bij Squarespace en Cloudflare inloggen in twee stappen aanzetten, en bij Squarespace automatisch verlengen. Wie in die accounts komt, kan je website en mail overnemen. Neem geen websitepakket.
3. ~~Een gratis Cloudflare-account maken, fillem.nl omzetten en een mailadres maken.~~ Gedaan (22 december 2026).

**Later:**

4. Bij stap 4: Cloudflare aan GitHub koppelen en het slot aanzetten. Voor het slot vragen ze je betaalgegevens, ook al kost het gratis pakket niets.
5. Vraag je een maker of filmhuis om toestemming, vraag het dan meteen voor de app **en** de website. Anders moet je het later nog een keer vragen.
6. Akkoord geven bij elke push en bij elke wijziging op de server (de functie `tmdb` in stap 4, de leesfunctie in stap 8).

## Merkcheck van de naam

Gedaan op 22 december 2026, op verzoek van Laurens. **Er is geen merk, app of bedrijf gevonden dat Fillem heet.** Dit is een eerste controle, geen juridisch advies.

| Waar | Uitkomst |
| --- | --- |
| De merkenregisters van BOIP (Benelux) en EUIPO (EU) | 0 merken met "fillem" |
| TMview (merkenbureaus wereldwijd) | 13 merken met "fillem" erin, zoals FILLEMACARON en fillemar. Geen ervan heet precies Fillem of komt uit de Benelux of de EU. |
| Namen die erop lijken, zoals Willem, Filles, FileMaker en Filmmy | Geen ervan lijkt van een film-app te zijn |
| App Store en Google Play in Nederland | Geen app met deze naam |
| Handelsregister van de KvK, en het Belgische bedrijvenregister | Geen bedrijf met deze naam |
| Domeinen | fillem.com en fillem.be zijn van iemand anders. Van wie is niet bekend, en er is geen website te zien. fillem.app is nog vrij. |

Wat nog open is:

- **De naam in de App Store.** Je kunt alleen namen zien van apps die al uit zijn. Zeker weet je het pas als je de app aanmaakt in App Store Connect.
- **De Verenigde Staten.** Daar staat een app FYLM in de App Store, om films te rangschikken en met vrienden te delen. In Nederland is hij niet te krijgen. Kijk hier opnieuw naar als Fillem ooit naar de VS gaat.
- **Fillem zelf als merk vastleggen** is een andere vraag. BOIP let ook op hoe een woord klinkt, en kan een woord weigeren dat klinkt als wat je aanbiedt (richtlijnen, punt 113 tot en met 115). Vraag daarover advies voordat je iets aanvraagt.

## Kosten

| Wat | Bedrag |
| --- | --- |
| Hosting en slot | € 0 |
| Openbare pagina's (stap 8) | € 0 tot 100.000 pagina's per dag. Meer kan vanaf $ 5 per maand. |
| fillem.nl | Al gekocht. Je betaalt elk jaar de verlenging bij Squarespace. |
| Mail doorsturen naar je eigen mailbox | € 0 |
| Supabase en maildienst | Niets extra door de website. De betaalde pakketten horen al bij de lancering. |
| TMDB | € 0 zolang het niet commercieel is. Vindt TMDB van wel, dan is het bedrag onbekend. |

## Ruimte voor later

- Extra pagina's krijgen een eigen adres naast de app (bijvoorbeeld `/over`). De service worker laat ze door (stap 3).
- Ze staan op hetzelfde domein, dus wie is ingelogd, is dat daar ook.
- Vanaf stap 8 draait er servercode bij Cloudflare. Die kan later ook een formulier verwerken.
- Al bekend voor later: webpush, Inloggen met Apple op het web, en "Stuur je film in" als formulier.
- Eén idee is al uitgewerkt: de **Bioscoopavond**, een pagina met een videospeler waar iedereen tegelijk dezelfde film kijkt. Zie [plan-bioscoopavond.md](plan-bioscoopavond.md). Die pagina krijgt eigen beveiligingsregels, want de videodienst moet erbij.

Twee dingen veranderen dit plan nog, dus die hoor ik graag zodra je ze weet:

1. Pagina's waar **anderen iets op zetten**: dan is moderatie nodig.
2. Alles wat **geld oplevert**: eerst een licentie van TMDB (zie `CLAUDE.md`).

## Regels die blijven

Geen TMDB-gegevens zonder inloggen zolang TMDB daar geen schriftelijk akkoord voor gaf (rondkijken zonder account werkt daarom alleen op de testserver), geen tracking of advertenties (dus ook de bezoekersteller van Cloudflare uit), geen YouTube-speler, en het TMDB-logo, de TMDB-zin en de JustWatch-vermelding blijven staan. De TMDB-sleutel komt nooit in de website.

## Bericht aan TMDB (concept)

Laurens stuurt dit zelf naar sales@themoviedb.org, het adres uit de [FAQ van TMDB](https://developer.themoviedb.org/docs/faq). Je land staat erin omdat ze daarom vragen. Bewaar het antwoord, want dat is je bewijs. **Aangepast op 23 december 2026:** vraag 2 gaat nu over rondkijken zonder account, en zoekmachines zijn een eigen vraag.

Onderwerp: *API terms: website for a free film diary app*

> Hi, I'm a student in the Netherlands. I'm building Fillem, a free film diary app for iOS, with the TMDB API. It is non-commercial: no ads, no payments and no affiliate links. The app shows the TMDB logo and the required notice.
>
> I would like to add a website at fillem.nl. Your API terms mention a "destination website" as an example of commercial use, so I want to ask before I publish anything:
>
> 1. May I offer the same app in a web browser, for people who log in?
> 2. May people also look around without an account? They could search, browse lists such as this week's top 10, and open a page per film and per person. Those pages show the title, year, poster, cast, director, overview and where to watch, with the TMDB logo and notice. To rate a film or keep a watchlist you would still need a free account.
> 3. May search engines list the film pages?
>
> If any of these needs a commercial agreement, what would it cost for a project like this?

## Bronnen

Bekeken op 22 december 2026.

- TMDB: [API-voorwaarden](https://www.themoviedb.org/api-terms-of-use) (versie 20 oktober 2023, punt 2.A) en [FAQ](https://developer.themoviedb.org/docs/faq)
- Cloudflare: [kosten](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/), [beveiligingsregels](https://developers.cloudflare.com/workers/static-assets/headers/), [adressen](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/), [domein](https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/), [slot](https://developers.cloudflare.com/workers/configuration/cloudflare-access/), [betaalgegevens](https://developers.cloudflare.com/cloudflare-one/setup/), [servercode](https://developers.cloudflare.com/workers/platform/limits/) en [AI-bots weren](https://developers.cloudflare.com/ai-crawl-control/)
- Apple: [privacybeleid](https://developer.apple.com/help/app-store-connect/reference/app-information/app-information) en [hulpadres](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information). MDN: [manifest](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest)
- Squarespace: [eigen code](https://support.squarespace.com/hc/en-us/articles/205815928-Ways-to-add-custom-code-to-your-site), [nameservers](https://support.squarespace.com/hc/en-us/articles/4404183898125-Review-change-or-reset-your-domain-s-nameservers) en [.nl-domeinen](https://support.squarespace.com/hc/en-us/articles/360061572111--nl-domains)
- Cloudflare: [domein toevoegen](https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/) en [mail doorsturen](https://developers.cloudflare.com/email-routing/)
- Merkcheck: [BOIP-register](https://www.boip.int/nl/merkenregister), [EUIPO-register](https://euipo.europa.eu/eSearch/), [TMview](https://www.tmdn.org/tmview/), [KvK](https://www.kvk.nl/zoeken/), [Belgisch bedrijvenregister](https://kbopub.economie.fgov.be/kbopub/zoeknaamfonetischform.html?lang=nl), [FYLM](https://apps.apple.com/us/app/fylm/id6782536366), [BOIP over klank en spelling](https://www.boip.int/uploads/inline/21218%20230718%20BOIP%20Richtlijnen%20weigering%20EN.pdf) en [Apple over app-namen](https://developer.apple.com/help/app-store-connect/create-an-app-record/add-a-new-app/)
- [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits), [Netlify](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/), [Vercel](https://vercel.com/legal/terms)
- [WebKit over de zeven dagen](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/)

## Stand

- [x] Keuze 1, 2, 3, 4, 6 en 7 (22 december 2026)

**A. Voorbereiden**

- [ ] Bericht aan TMDB verstuurd, antwoord binnen
- [x] Merkcheck gedaan (22 december 2026)
- [x] Cloudflare-account gemaakt, fillem.nl omgezet, hallo@fillem.nl werkt (22 december 2026)
- [ ] Inloggen in twee stappen bij Squarespace en Cloudflare, en automatisch verlengen

**B. Voor jou alleen**

- [x] 1 Twee tabbladen zonder verlies (23 december 2026)
- [x] 2 Adressen en de terugknop (23 december 2026)
- [x] 3 Wat in een browser anders moet (23 december 2026)
- [ ] 4 Online, achter een slot. De code is klaar (23 december 2026); online zetten doet Laurens met [website/README.md](../website/README.md)

**C. Groot scherm**

- [x] 5 Schetsen. Film openen: A, en Ontdek: A (23 december 2026). Alle andere schermen zijn goed: [ontwerp/website](ontwerp/website/README.md)
- [ ] 6 De indeling bouwen. Gebouwd (23 december 2026, versie 13.16, en Ontdek in 13.20); alles goedgekeurd, ook de grotere [foto op Profiel](ontwerp/website/README.md#profiel) (13.21)

**D, E en F**

- [ ] Testers erbij
- [ ] Rondkijken zonder account. Gebouwd (23 december 2026, versie 13.19); online dicht tot TMDB ja zegt
- [ ] 7 Open voor iedereen
- [ ] 8 Openbare pagina's met films
