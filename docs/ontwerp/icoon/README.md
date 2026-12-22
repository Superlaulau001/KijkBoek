# App-icoon: dertig opties en de keuze

**Gekozen op 22 december 2026: nummer 16, de Praatspoel, in het blauw van de app.** Hij staat in de app sinds versie 13.10. Zie "Zo zit het icoon in de app".

De dertig opties zijn gemaakt in twee rondes. De eerste tien vielen af; dat waren plaatjes met veel kleine dingen. De twintig nieuwe (11 tot en met 30) zijn getekend zoals grote apps het doen.

Bekijken en uitproberen op een iPhone kan op het canvas "Fillem app-icoon": https://claude.ai/artifact/9cJs5sFEC1DGC3rCZWcJKf.

## Wat grote apps doen

Van 52 bekende apps uit de App Store hebben er 29 één teken, 10 één letter, 7 hun naam en 6 een gezicht of figuur. Bijna allemaal: één vorm, heel groot, met weinig kleuren.

Van 100 apps over films en series is bijna de helft zwart, en ongeveer 1 op de 6 heeft een afspeeldriehoek. Een felle kleur en een eigen vorm vallen daar dus op. Alles is op het oog geteld.

## De twintig nieuwe

### Eén letter, zoals bij Netflix en Pinterest

| Bestand | Idee |
| --- | --- |
| `11-klapletter.svg` | De bovenste balk van de F is de klap van een klapbord |
| `12-filmletter.svg` | De F heeft de gaatjes van een strook film |
| `13-de-knip.svg` | De F is doorgeknipt, zoals je film knipt; in twee stukken: Fil en lem |
| `14-strepen.svg` | Vier strepen uit de jaren zeventig vormen samen een F |
| `15-lampletter.svg` | Een letter met lampen, zoals boven de ingang van een oude bioscoop |

### Twee dingen in één teken, zoals bij WhatsApp en Twitch

| Bestand | Idee |
| --- | --- |
| `16-praatspoel.svg` | Een filmspoel die ook een tekstballon is: films, en erover praten |
| `17-hartcamera.svg` | Een filmcamera met twee spoelen, en samen een hart |
| `18-filmplaneet.svg` | Een planeet met een ring van film |
| `19-pauze.svg` | Het pauzeteken is ook een gezicht; de twee strepen zijn de l’en van Fillem |
| `20-filmslak.svg` | Een slak met een filmspoel als huisje: neem de tijd voor een film |

### Een gezicht, zoals bij Duolingo en Reddit

| Bestand | Idee |
| --- | --- |
| `21-3d-bril.svg` | Een gezicht met een 3D-bril uit de bioscoop |
| `22-lach-en-traan.svg` | De ene film laat je lachen, de andere laat je huilen |
| `23-sterrenogen.svg` | Grote ogen in een donkere zaal, met sterren erin |
| `24-klaplach.svg` | De tanden zijn de strepen van een klapbord; familie van Mizo |
| `25-filmster.svg` | Een ster met een zonnebril: een echte filmster |

### Eén ding, heel groot, zoals bij YouTube en Instagram

| Bestand | Idee |
| --- | --- |
| `26-popcornbak.svg` | Het icoon zelf is de bak popcorn, met één ster erin |
| `27-aftellen.svg` | De aftelklok van oude films, met een F in plaats van een cijfer |
| `28-achterste-rij.svg` | Twee hoofden dicht bij elkaar, één film |
| `29-vallende-ster.svg` | Een ster met een staart van film |
| `30-kijkoog.svg` | Een oog met een filmspoel als iris |

Het advies was 16 (films en erover praten in één vorm, ook heel klein nog duidelijk), daarna 19 (hoort bij de naam) en 24 (een gezicht, past bij Mizo).

Dit lijkt op iets anders:

- 12: de app FlickFocus heeft ook een witte F op rood.
- 16: MovieBuddy heeft ook een witte filmspoel, op roze en zonder tekstballon.
- 22: een gezicht in twee helften doet denken aan de Finder op de Mac.
- 30: KIJK heeft ook een oog, met witte lijnen op paars.

## De eerste tien

| Bestand | Idee |
| --- | --- |
| `01-fil-lem.svg` | De naam in twee lettergrepen, geknipt uit papier zoals oude filmposters |
| `02-lichtbundel.svg` | Een F waarvan de armen licht uit een projector zijn |
| `03-vier-films.svg` | Een western, een walvis, een ufo en een spook vormen samen een F |
| `04-klapper.svg` | Mizo de klapper van dichtbij, dezelfde tekening als in de app |
| `05-spoel.svg` | Mizo de spoel, met zijn staartje film |
| `06-postzegel.svg` | Een zegel van het vel op Start, afgestempeld met jouw ster |
| `07-trapgevel.svg` | Een grachtenpand als filmhuis; de ramen die branden, vormen een F |
| `08-jouw-stoel.svg` | Een blauwe zaal met één gele stoel die al openstaat: geel is van jou |
| `09-maan.svg` | Een knipoog naar de maan uit de film van Méliès (1902), met een ster in zijn oog |
| `10-vijf-sterren.svg` | Vijf sterren in elkaar; de gele in het midden is die van jou |

Alle dertig zijn 512 bij 512, vullen het hele vlak, hebben geen doorzichtige randen en geen letters als tekst. De ronde hoeken maakt iOS zelf.

## Zo zit het icoon in de app

De tekening is `tools/icoon/icoon.svg`: de spoel van nummer 16, in gebroken wit (#FFF1D8), op een effen vlak in de achtergrondkleur van de app (`--kleur-achtergrond`, #050A2E). Bestand 16 in deze map is het voorstel, nog in een lichter blauw.

Waarom effen, en precies die kleur:

- Icoon, openingsscherm en app zijn dan één blauw. Op het openingsscherm zie je geen vierkant om de spoel.
- In de iOS-app staat de spoel er vanaf je tik op het icoon. Hij groeit mee met het openen, blijft staan tot de app klaar is en lost dan op (13.13). iOS en de webpagina laten daarvoor dezelfde spoel zien, op dezelfde plek en even groot.
- iOS haalt de spoel zelf los van een effen vlak. De donkere, de getinte en de doorzichtige versie zijn daardoor goed zonder eigen tekening.

Verandert het blauw van de app, of komt er een andere tekening:

1. Pas `icoon.svg` aan. Het vlak met `id="achtergrond"` krijgt vanzelf de kleur uit `src/styles/tokens.css`.
2. Draai `node tools/icoon/maak.mjs` (alle maten, het openingsscherm en de losse spoel voor iOS) en daarna `node tools/ios-native.mjs` (het Xcode-project).
3. Hoog `VERSION` op in `src/app.config.js`.

`test/config.test.js` controleert dat het blauw van het icoon gelijk is aan dat van de app.

Nagekeken in de simulator (iPhone 17, iOS 27.2): beginscherm met een lichte en een donkere achtergrond, zoeken, het openingsscherm, en de donkere, getinte en doorzichtige stijl van iOS.

## Opnieuw tekenen

`node docs/ontwerp/icoon/bron/maak.mjs` schrijft alle dertig bestanden opnieuw. De eerste tien staan in `bron/iconen.mjs`, de twintig nieuwe in `bron/iconen2.mjs`. Mizo (4 en 5) komt rechtstreeks uit `src/ui/mascotte/`: verandert het maatje in de app, dan verandert het icoon mee zodra je dit draait.
