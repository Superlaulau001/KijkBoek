# Stijl: Nachtblauw

Blauw, maar bijna zwart, gekozen op 24 december 2026 (versie 13.28) omdat het felle donkerblauw van daarvoor te wild aanvoelde. (13.27 was even Leisteen: blauwgrijs.) De kleur komt van de posters; de app zelf blijft rustig. Indeling en onderdelen zijn die van 22 december; de letters zijn sinds 27 december (13.39) die van de iPhone zelf. (13.38 was even Filmblad, met Bronserif en Hanken; die letters staan nog in [ontwerp/letters/](ontwerp/letters/).) De schermen staan als HTML en foto in [ontwerp/](ontwerp/README.md), nog in het oude blauw en met de oude letters: gebruik ze voor de indeling, en de kleuren en letters van hier; hoe het gebouwd wordt in [plan-nieuw-ontwerp.md](plan-nieuw-ontwerp.md).

## Regels

- **Achtergrond**: één effen kleur voor het scherm, de balken en de tabbalk. Een vlak heeft een reden: zet niet elk onderdeel in een eigen kaart met ronde hoeken.
- **Letters**: de letters die al in de iPhone zitten. Op een ander toestel komt er een vervanger, zoals Segoe UI op Windows.
  - **SF Pro** (`--font-tekst`, en `--font-kop` is dezelfde) voor alles: titels, namen, getallen, knoppen, uitleg en gesprekken. Titels zijn vet (700).
  - **New York** (`--font-mens`, klasse `.citaat`, rechtop) alleen voor wat mensen over een film schrijven, en voor een citaat van een maker. Nooit voor titels, knoppen of berichten.
- **Lettergroottes**: alleen de acht maten in `tokens.css`: 13, 15, 17, 20, 22, 28, 34 en 48 punten, bijna allemaal maten die Apple zelf gebruikt. 13 is de kleinste, en alleen voor een bijschrift. Vanaf 20 (`--tekst-xl`) is het een titel: dan altijd `--font-kop`, met `--gewicht-…` en `--spatie-…` van dezelfde maat. Maten zijn rem; een vak met tekst krijgt een `min-height`.
- **Uitzonderingen**: wat meegroeit met een tekening of een vak (de bijschriften op een postzegel, de naamplaatjes in de zaal, de naam over een foto) rekent met `min()` of `clamp()`, met een van de acht maten als grens. `vel.js` en `ontdek/agenda.js` hebben een tabel met letterbreedtes (die van `agenda.js` geldt ook voor de naam op een lijst): kies je ooit een andere letter, meet die dan opnieuw.
- **Laden**: er wordt geen letter geladen, dus er verspringt ook niets. Houd dat zo: geen `@font-face` en geen letterbestanden (`test/letters.test.js` let daarop).
- **Geel is van jou**: je cijfer (ook op de ronde knop van een film), je sterren, je avatar. Nergens anders. Het cijfer van een ander is wit. Eén uitzondering: in de bioscoopzaal van Fillem's Cinema zijn de knop Neem plaats en de naamkaartjes geel, zoals in [het ontwerp van die zaal](ontwerp/bioscoopzaal/README.md).
- **Cijfer op een poster** (`ui/affiche.js`): klein linksboven, wit op een doorzichtig vlak. De ster is `ster` bij jouw cijfer en wit bij dat van een ander. Nooit een score van TMDB of van onbekenden: sorteren erop mag, tonen niet.
- **Beoordelen** (`ui/stars.js`): vijf sterren; tikken = halve sterren, vegen = stapjes van 0,1.
- **Een gesprek is groen** (`features/chat`): wat jij stuurt is `bericht`, wat een ander stuurt is `bericht-ander`, hetzelfde groen maar bijna zwart. Nergens anders.
- **De stoelen in de zaal zijn rood** (`features/groepen`): `zaal-stoel`, donkerder als iemand zijn films niet deelt, helderder als je op die stoel tikte.
- **Een gouden stoel** (vlag `goud`) is voor wie minstens 50 films meenam uit een andere app, en staat zo in elke groep. Het is oud goud, met een glans bovenaan en plooien in de stof: `zaal-goud`, nooit een geel vlak, want geel is van jou. Er komt geen nummer of kroon op.
- **Het rode gordijn is de klok** (`features/quiz/gordijn.js`): open als een vraag begint, na tien seconden dicht, en open op de film. Alleen in de filmquiz, en nooit als versiering. Rood zegt daar niets over goed of fout: goed is wit met een vinkje, fout is donker met een kruisje.
- **Rijen** (`.hscroll`) rollen vrij uit: geen `scroll-snap`. Een veeg opent nooit een film (`core/tik.js`).
- **Balk bovenaan** (`ui/balk.js`) en **tabbalk** (`ui/tabbar.js`): geen maatje, geen tekst in de tabbalk; de namen zijn er voor VoiceOver.
- **Naam van de app** (`naamBalk` in `ui/balk.js`): een smalle balk, alleen bovenaan Start. Hij blijft staan en er staat verder niets in, behalve 'Inloggen' als je op de website rondkijkt zonder account. De twee l'en zijn een pauzeteken in `accent`.
- **Titel van een hoofdpagina** (`titelBalk` in `ui/balk.js`; keuze van Laurens, 28 december 2026): bovenaan elke hoofdpagina staat wat het is, in dezelfde smalle balk als op Start: 'Ontdekken', 'Zoeken', en in de tab Vrienden het deel dat open is (je begint bij 'Activiteiten'). In het midden, 22 punten, en hij blijft staan bij het rollen. Op Start staat de naam van de app, en op Profiel je eigen naam. Op een groot scherm staat hij links, in 28, en rolt hij mee.
- **Het zoekveld schuift omhoog** (`features/zoeken/veld.js`; keuze van Laurens, 28 december 2026): tik je erin, dan schuift het in 0,2 seconde over de titel heen (eerst 0,3; Laurens wilde het vlotter en soepeler), samen met het toetsenbord, komt 'Annuleren' er rechts naast, en verschijnen de knoppen op de plek waar het stond. De kop blijft precies even hoog, dus de pagina eronder verspringt nooit. Moeten er ergens anders keuzes bij een veld komen, doe het dan net zo.
- **Kop van Profiel** (`.pbalk` in `features/profiel`): bovenaan en dicht, ook het stukje achter de klok. Eerst een rij met het tandwiel, je naam en drie puntjes, dan de onderdelen in vakken van 29 hoog; elk raakvlak is 44. De foto van je film begint er precies onder, en vervaagt boven en onder in de achtergrond.
- **Je profielfoto** (`rondeFoto` in `ui/avatar.js`): een rondje van 75 met een dunne rand, en zonder foto een grijs poppetje. Alleen je eigen foto, op je eigen profiel. Een ander is altijd een letter in een kleur (`avatar`).
- **Je eigen lijst is een programma** (`features/lijsten/overzicht.js` en `screen.js`; keuze van Laurens, 28 december 2026): de naam groot en links, met het aantal in `rang-1` ernaast of klein eronder, en daaronder alleen posters, zonder titel. Op Profiel is dat één rij die rechts van het scherm loopt, en op de pagina van een lijst zijn het rijen van 4. Alles om een lijst aan te passen zit achter de drie puntjes rechtsboven. Een plus rechtsboven, of naast een vraag, maakt iets nieuws. Meer in [ontwerp/lijsten](ontwerp/lijsten/README.md).
- **De lijst van een vriend is een affiche** (`features/lijsten/affiche.js`): boven een breed beeld uit een van de films, eronder een vlak in een kleur, met de naam in het midden, zo groot als past. Een woord breekt alleen af (met een streepje) als het zelfs in de kleinste maat niet past, en met heel grote letters wordt het affiche hoger. Heeft geen film een breed beeld, dan staan er hooguit drie posters als een waaier. Staand naast elkaar, liggend over de hele breedte in Activiteiten, heel klein zonder tekst tussen de posters van een groep, en op zijn eigen pagina tot de rand van het scherm. De app kiest de kleur (`lijst-2` t/m `lijst-8`), op elk scherm dezelfde.
- **Slepen** (`features/lijsten/rijen-sleep.js`): aan de twee streepjes rechts, of na even vasthouden. Wat je vasthoudt is `helder` met een schaduw en volgt je vinger precies, de rest schuift op, en de nummers blijven staan. Hetzelfde moet ook met de pijltjestoetsen kunnen.
- **Koppen op Profiel** zijn klein: zo groot als gewone tekst, zodat de posters opvallen.
- **Randje om een poster** (`--poster-rand`, in `ui/ui.css`): elke poster heeft een lijntje van 0,7 punt in één vaste, dichte kleur (keuze van Laurens, 28 december 2026: niet doorzichtig, en rustig: je ziet dat het er is, maar het valt niet op). Op de kleurtegels van Zoeken is het iets lichter (`--poster-rand-tegel`), anders valt het daar weg. Het is een echte rand met het plaatje erbinnen, dus de buitenmaat blijft gelijk. Knipt een ouder met ronde hoeken de poster af, geef de poster dan dezelfde hoek, anders valt de rand daar weg. Een brede foto uit een film en een leeg vak zijn geen poster en krijgen er geen. Sinds 13.46.
- **Geen titel onder een poster**, nergens. Naast een poster mag wel, zoals in het dagboek en bij Zoeken. De titel staat er altijd voor VoiceOver (`.vo`), en een poster zonder plaatje toont hem in het vak zelf. Een datum of een aantal eronder mag.
- **App-icoon** (`tools/icoon/icoon.svg`): een filmspoel die ook een tekstballon is, gebroken wit (#FFF1D8, alleen hier) op `achtergrond`. De achtergrond is altijd die van de app. Verandert `achtergrond`, draai dan `node tools/icoon/maak.mjs` en daarna `node tools/ios-native.mjs`.
- **Melding** onderin: een wit vlak met donkere letters. Een vaste mededeling in een scherm (`.notice`) is een rustig vlak.
- **Account nodig**: zeg het van tevoren, op de plek zelf, en maak de knop niet grijs. Tik je toch, dan komt de vraag van `features/bezoek`, met altijd 'Niet nu' erbij.
- **Vensters**: een korte vraag is een half venster (`openSheet`). Lange inhoud vult het scherm, met een kop met terugknop die blijft staan en de tabbalk eronder (`openScherm` in `ui/scherm.js`).
- **Knoppen**: `vlak-2`, met hoeken van 8. Hooguit één knop in accentkleur in beeld: wat je hier het liefst doet.
- **Teksten**: kort, gewoon Nederlands, kleine letters behalve de eerste. Een knop zegt wat er gebeurt. Geen hoofdletterlabels, geen labeltjes boven koppen, geen pijltje in een knoptekst. Alles ook in het Engels.
- **Aanraken**: elk raakvlak minstens 44 bij 44.
- **Beweging**: met 'Verminder beweging' beweegt er niets. Gebruik wat er al is (zie [Bewegingen](#bewegingen)) en verzin er geen bij zonder het te vragen. Na één tik beweegt er nooit meer dan één ding dat opvalt, het duurt ongeveer een halve seconde of korter, en je kunt altijd meteen verder tikken. Laat iets alleen schuiven of vervagen (`transform` en `opacity`), zonder wachttijd ervoor (`transition-delay`): dat blijft soepel, ook als de app het druk heeft. Een breedte, hoogte of marge die meebeweegt, hapert op een iPhone. Komt er een toetsenbord bij, laat de beweging dan daarmee gelijk lopen: begin op het seintje van `visualViewport`, en laat bij de tik zelf al iets zien, zoals de blauwe rand (keuze van Laurens bij het zoekveld, 28 december 2026).
- **Groot scherm** (website, vanaf 700 breed): dezelfde schermen met extra opmaak, nooit een eigen scherm. Het menu staat links, een rooster heeft 4, 6 of 8 posters per rij, en een korte vraag is een klein venster in het midden over de pagina waar je was. Lopende tekst en lijsten worden niet breder dan prettig leest. Foto's en maten: [ontwerp/website](ontwerp/website/README.md).
- **Statusbalk**: altijd lichte tekst. Een scherm met een foto bovenaan legt daar een donker verloop overheen.

## Kleuren

Alle kleuren staan als rol in `src/styles/tokens.css`. Gebruik de rol, niet de kleur. `test/stijl.test.js` rekent na dat elke tekst leesbaar is (contrast minstens 4,5).

| Rol | Kleur | Waarvoor |
| --- | --- | --- |
| `achtergrond` | #0A0E18 | het hele scherm, de balken |
| `vlak` | #111726 | rustig vlak: verzoek, invoerbalk |
| `vlak-2` | #1B2336 | knoppen, velden |
| `helder` | #30426B | een vlak dat mag opvallen, staafjes |
| `jij-op-bericht` | #FAE3A6 | jouw cijfer in een groen bericht: lichter geel, zodat je het kunt lezen |
| `bericht` / `bericht-ander` | #386D54 / #263A33 | alleen in een gesprek: wat jij stuurt / wat een ander stuurt |
| `lijn` / `rand` | #232D44 / #66769A | dunne lijn / bolletje om aan te vinken |
| `tekst` / `tekst-zacht` | #E8ECF5 / #98A5C0 | |
| `accent`, `balk`, `ster` | #9DB4E3 | hoofdknop, links, wat aan staat, ster op een poster |
| `jij` | #E9C268 | alles van jou |
| `ander` | #FFFFFF | het cijfer van een ander |
| `ster-leeg` | #475679 | een ster die nog niet gevuld is |
| `papier` / `op-papier` | #E8ECF5 / #0A0E18 | melding van de app |
| `fout` | #F28B80 | fouten en verwijderen |
| `rang-1` t/m `rang-3` | #5B70A9, #52669B, #4B5D90 | alleen de grote cijfers van de Top 10 |
| `zaal-stoel`, `-dicht`, `-aan` | #933D46, #5C2E34, #BB535D | alleen de stoelen in de zaal van een groep |
| `zaal-…`, `zaaltje-…` | zie `tokens.css` | de rest van die zaal |
| `loge-…`, `strook-…` | zie `tokens.css` | alleen de bioscoopzaal van Fillem's Cinema: de knoppen, teksten en namen, en de aftelstrook vlak voor de film |
| `lijst-1` t/m `lijst-8` | zie `tokens.css` | alleen het affiche van de lijst van een vriend, met `tekst` en `tekst-op-helder` erop. `lijst-1` was die van je eigen kijklijst en is nu vrij |
| `pas-1` t/m `pas-7` | zie `tokens.css` | alleen de filmpas: zeven van die lijstkleuren. Met `pas-vak` (een lege plek voor een film) en `pas-zacht` (wat je nog niet invulde) |
| `schaduw` | zie `tokens.css` | alleen onder iets dat boven het scherm zweeft: de ronde knop van een film, een film die je versleept, en een poster die op een affiche ligt |
| `avond-…`, `waas-…` | zie `tokens.css` | verlopen over een foto. Maak ze niet dunner: `titelbeeld.mjs` en `breed-proef.mjs` meten of witte letters leesbaar blijven |
| `zaal-goud`, `-dicht` | #8B6120, #62471A | alleen een gouden stoel. Tik je hem aan, dan houdt hij dezelfde stof en krijgt hij een lichte rand |
| `goud-…` | zie `tokens.css` | de rand, de glans en de plooien van die stoel |
| `gordijn` | zie `tokens.css` | alleen het gordijn van de filmquiz, in het rood van een dichte stoel |
| `zegel-papier`, `zegel-inkt`, `zegel-inkt-zacht` | #E8ECF5, #0A0E18, #455270 | licht papier met donkere inkt: alleen de postzegels op Start en het bioscoopkaartje van de quiz |
| `zegel-vlak`, `zegel-waas` | zie `tokens.css` | `vlak`: een poster die nog laadt, en bij het bioscoopkaartje ook een leeg vak, een knop die niet aanstaat, het achterste kaartje en een kaartje dat niet meer geldt; `waas`: de donkere laag achter een losse zegel |

De kleurtegels op Zoeken (`--kp-…` met `--kp-tekst-…`) en de zestien avatarkleuren (`--avatar-…`) staan ook in `tokens.css`. Tegels en banen (`--baan-…`) zijn gedempt en donker, met lichte tekst.

## Bewegingen

Gekozen door Laurens op 31 december 2026, uit dertig voorbeelden die je kon afspelen. Ze staan in `src/ui/beweeg/`, en gaan allemaal op dezelfde manier: onthoud wat er staat, teken gewoon het nieuwe scherm, en laat daarna een laagje van het oude naar het nieuwe gaan. Het scherm klopt dus al vanaf je tik, en een schermlezer merkt er niets van. Hoe lang iets duurt staat op één plek: `DUUR` in `stappen.js`. Uit met `flags.bewegingen` (noodrem).

| Wat je ziet | Waar | Code in `ui/beweeg` |
| --- | --- | --- |
| Een teken wordt een ander teken | de plus op een poster (vinkje), 'Zet op kijklijst' bij een zegel en in een gesprek, filters en kruisje bij Zoeken, rechtsboven op Profiel, het oog op je filmpas (slot) en het oog bij een wachtwoord | `onthoudTeken` in `teken.js` |
| Een knop wordt een andere knop | de ronde knop bij een film (ligt het menu erover, dan zodra dat weggaat) | `onthoudGezicht` in `teken.js` |
| Een getal draait door | het aantal films van een lijst, de teller van Snel raten | `onthoudGetal` in `teken.js` |
| Een woord wordt een ander woord | de titel op Vrienden en van een pagina in Instellingen, inloggen en opslaan ('Even inloggen…'), 'Vraag' en 'Intrekken', de vraag bij elke stap van een nieuw account, wat er boven een veld nog mist, en in Instellingen het woord achter een regel als je terugkomt | `onthoudWoord`, `onthoudKnop`, `tekenWoorden` in `woord.js`; een knop die vertelt hoe ver hij is: `ui/doeknop.js` |
| Het gekozen vak gaat naar je nieuwe keuze | de delen van Profiel en Vrienden, de keuzes bij Zoeken en bij een review, een pil met keuzes (`ui/pil.js`), en de ring om de kleur van je filmpas (`kiesKleur` in `ui/pas.js`) | `onthoudVak`, `kiesKnop` in `vak.js` |
| De streep bij de open tab gaat mee, een schakelaar gaat om | de tabbalk (en het menu links op een groot scherm), de meldingen van de quiz. De streep boven een nieuw account loopt door naar de volgende stap (`features/account/maken-screen.js`) | `onthoudStreep`, `schakel` in `vak.js` |
| Dingen komen vlak na elkaar | het menu van een film, de pen in Chat (`features/chat/pen.js`), een nieuw vel op maandag (`features/start/neerleggen.js`), de uitslag van een import | `naElkaar` in `basis.js` |
| Een ring wordt een vinkje | een import, een vriend accepteren (`features/vrienden/verzoek.js`), vrienden aanvinken, een veld dat klopt (`ui/invulveld.js`), een keuze in Instellingen (`ui/instelrij.js`) | `ring.js` |
| Iets vliegt in een boog | een affiche naar Profiel als je hem op je kijklijst zet (`features/film/vlucht.js`), een vriend naar zijn stoel (`features/groepen/plaatsnemen.js`) | `vlieg` in `boog.js` |
| Een gloed langs de rand van het scherm | je films laden na het inloggen (`core/onderweg.js`), 'Raad een film aan' | `gloed` in `gloed.js` |
| Een loep wordt een zoekveld | je films op Profiel, je gesprekken op Vrienden | `zoekveld.js`, via `ui/loep.js` |
| Je filmpas klapt open | als je account klaar is, en in Instellingen als je pas er net is. Wat eronder staat schuift mee, en daarna komen de vier films vlak na elkaar | `onthoudPas` in `pas.js` |
| Je veld gaat mee met het toetsenbord | elk venster met een tekstveld en de inlogschermen. De pagina zelf blijft staan: alleen wat achter het toetsenbord zou verdwijnen gaat mee omhoog, en later weer omlaag (gevraagd door Laurens op 31 december 2026) | `toetsStappen` in `stappen.js`; dit gaat overal vanzelf (`core/toetsenbord.js`) |

Gemeten op een iPhone, en makkelijk te vergeten:

- **Een toetsenbord dat erbij komt:** vraag daar pas om als de pagina op zijn plek staat. `focus()` breekt een pagina die nog soepel naar boven rolt halverwege af, en dan verspringt hij (`typ` in `ui/loep.js`).
- **Zelf naar een ander veld gaan** ('volgende' op het toetsenbord, of een veld dat niet klopt): gebruik `naarVeld(veld)` uit `core/toetsenbord.js`, geen `focus()`. Anders rolt de browser ook nog een stuk, en schiet de pagina door.
- **Snel doortypen:** gaat de focus naar een ander veld, dan wisselt iOS even van toetsenbord en telt een tik van dat moment niet. Laat iemand die snel typt daarom niet halverwege van veld wisselen (`ui/datumvak.js`).
- **Een beweging op een heel nieuw scherm** begint voor de telefoon al 60 tot 100 ms voordat jij iets ziet. Daarom blijft de pas eerst 0,16 seconde dicht (`DUUR.pasWacht`). Dat wachten zit in de stappen van de beweging zelf, nooit in een `delay`.

### Bij iets nieuws

Maak je een nieuwe pagina, een venster, een onderdeel of een ontwerp, dan horen de bewegingen er vanaf het begin bij (afgesproken op 31 december 2026).

1. Loop alles na wat op het scherm verandert na een tik of als er iets binnenkomt, en zoek het op in de tabel hierboven. Staat het erin, gebruik dan die beweging. Zo voelt hetzelfde overal hetzelfde.
2. Niet alles hoeft te bewegen. Beweeg alleen iets als je er beter door ziet wat er veranderde, en houd het bij één ding dat opvalt per tik. De gloed en de boog zijn voor bijzondere momenten: vraag het eerst als je ze ergens nieuw wilt.
3. Zet in het ontwerp of plan per scherm welke beweging waar komt, en ook waar bewust niets beweegt. In een schets die je kunt aanklikken, speel je ze af.
4. Past er niets uit de tabel? Verzin er dan geen bij, maar leg Laurens een voorstel voor.
5. Bekijk het ook met 'Verminder beweging' aan, en zet de nieuwe plek in de tabel.

Laurens koos bewust niet voor: een venster dat in een knop wordt gezogen (het genie-effect), en een cijfer dat meerolt met je vinger bij de sterren.

## Onderdelen

Gebruik deze in plaats van zelf iets te maken. De foto laat zien hoe het eruit hoort te zien.

| Onderdeel | Code | Voorbeeld |
| --- | --- | --- |
| Kop boven een deel, met een link rechts | `sectieKop` in `ui/balk.js` | [start-2](ontwerp/fotos/start-2.webp) |
| Kop met terugknop | `kopBalk` in `ui/balk.js`, meestal via `openScherm` | [gesprek](ontwerp/fotos/gesprek.webp) |
| Knoppen of keuzes bovenaan | `balk`, `balkKeuze` in `ui/balk.js` | [vrienden-chat](ontwerp/fotos/vrienden-chat.webp) |
| Naam van de app, alleen op Start | `naamBalk` in `ui/balk.js` | [0-balk](ontwerp/start/foto/0-balk.webp) |
| Titel van een hoofdpagina | `titelBalk` in `ui/balk.js` | [1-rust](ontwerp/zoeken/foto/1-rust.webp) |
| Een loep die uitklapt tot een zoekveld, over de regel waar hij in staat | `maakLoep`, `loepHtml`, `zetLoep` in `ui/loep.js` | nog geen foto |
| Zoekveld met knoppen, en 'Annuleren' | `kopHtml` in `features/zoeken/veld.js` | [2-open](ontwerp/zoeken/foto/2-open.webp), [3-makers](ontwerp/zoeken/foto/3-makers.webp) |
| Tabbalk | `ui/tabbar.js` | [start-1](ontwerp/fotos/start-1.webp) |
| Poster met cijfer | `affiche` in `ui/affiche.js` | [profiel-3](ontwerp/fotos/profiel-3.webp) |
| Cijfer in een rij | `cijferTekst` in `ui/stars.js` | [vrienden-activiteiten-1](ontwerp/fotos/vrienden-activiteiten-1.webp) |
| Sterren geven | `ui/stars.js` | [3-gezien](ontwerp/film/foto/3-gezien.webp) |
| Ronde knop van een film: hoe het staat, en een tik opent het menu | `rondeKnop` in `features/film/knop.js`, klasse `.frond` | [1-film](ontwerp/film/foto/1-film.webp) |
| Menu van een film, van onder in beeld | `features/film/menu.js` | [2-menu](ontwerp/film/foto/2-menu.webp), [4-cijfer](ontwerp/film/foto/4-cijfer.webp) |
| Je lijsten onder elkaar, met een rij posters | `lijstenOverzicht`, `lijstenKort` in `features/lijsten/overzicht.js` | [1-overzicht](ontwerp/lijsten/foto/1-overzicht.webp) |
| De lijst van een vriend als affiche | `afficheHtml`, `afficheKnop` in `features/lijsten/affiche.js` | [11-vrienden-lijsten](ontwerp/lijsten/foto/11-vrienden-lijsten.webp) |
| Hetzelfde affiche liggend, over de hele breedte, en heel klein | `afficheBreed`, `afficheMini` in `features/lijsten/affiche.js` | [10-vrienden-activiteiten](ontwerp/lijsten/foto/10-vrienden-activiteiten.webp) |
| De pagina van een lijst, ook van de kijklijst | `programmaPagina` in `features/lijsten/screen.js` | [2-lijst](ontwerp/lijsten/foto/2-lijst.webp) |
| De pagina van de lijst van een vriend | `lijstPagina` in `features/lijsten/affiche-pagina.js` | [12-vrienden-lijst](ontwerp/lijsten/foto/12-vrienden-lijst.webp) |
| Een film typen en erbij zetten | `typVeld`, `vondstHtml` in `features/lijsten/erbij-screen.js`, met `registerErbij` | [4-nieuw](ontwerp/lijsten/foto/4-nieuw.webp) |
| Kiezen uit rijen, met rechts hoe het staat | `features/lijsten/kies-screen.js` | [5-erin](ontwerp/lijsten/foto/5-erin.webp) |
| Menu van een lijst, ook van de kijklijst | `menuVenster`, `vak`, `rij` in `features/lijsten/menu.js` | [3-menu](ontwerp/lijsten/foto/3-menu.webp) |
| Rijen die je versleept | `features/lijsten/rijen-screen.js` en `rijen-sleep.js` | [6-slepen](ontwerp/lijsten/foto/6-slepen.webp) |
| Een plaatje om te delen | `nieuwDoek`, `deelDoek` in `ui/deelkaart.js` | [7-delen](ontwerp/lijsten/foto/7-delen.webp) |
| Filmstrook | klasse `.strook` in `features/film/style.css` | [1-film](ontwerp/film/foto/1-film.webp) |
| Avatar en groepsteken | `avatar`, `groepsTeken` in `ui/avatar.js` | [vrienden-groepen](ontwerp/fotos/vrienden-groepen.webp) |
| Tekst van een mens | klasse `.citaat` in `styles/base.css` | [vrienden-activiteiten-2](ontwerp/fotos/vrienden-activiteiten-2.webp) |
| Kleurvakken | `features/zoeken/open.js` | [zoeken-1](ontwerp/fotos/zoeken-1.webp) |
| Zaal van een groep | `features/groepen/zaal.js` | [groep-zaal-1](ontwerp/fotos/groep-zaal-1.webp) |
| Gouden stoel | `goudenStoel` in `features/groepen/zaal.js` | [12-goud](ontwerp/quiz/foto/12-goud.webp) |
| Het doek en de voorste rij van de filmquiz, met jou in het midden | `doek`, `voorsteRij` in `features/quiz/zaal.js` | [1-opgeven](ontwerp/quiz/foto/1-opgeven.webp), [7-punten](ontwerp/quiz/foto/7-punten.webp) |
| Het gordijn dat de tijd laat zien | `features/quiz/gordijn.js` | [4-vraag](ontwerp/quiz/foto/4-vraag.webp), [5-goed](ontwerp/quiz/foto/5-goed.webp) |
| Een ranglijst, met de cijfers van de Top 10 | `topVijf` in `features/quiz/uitslag-screen.js` | [8-uitslag](ontwerp/quiz/foto/8-uitslag.webp) |
| Een kaartje van papier, met een scheurrand | `kaartHtml` in `features/quizprijs/kaart-screen.js` | [11-kaartje](ontwerp/quiz/foto/11-kaartje.webp) |
| Vel met postzegels, stempel | `velHtml`, `zetZegels`, `stempel` in `features/start/vel.js` | [2-vel](ontwerp/start/foto/2-vel.webp) |
| Een zegel los van het vel | `features/start/zegel.js` | [3-zegel](ontwerp/start/foto/3-zegel.webp), [4-zegel-gezien](ontwerp/start/foto/4-zegel-gezien.webp) |
| Een regel met een icoon, en rechts wat er gekozen is | `instelRij` in `ui/instelrij.js` | [1a](ontwerp/account-en-instellingen/foto/1a-Instellingen.webp) |
| Eén antwoord kiezen, of er een paar aanvinken | `keuzeLijst` en `vinkRij` in `ui/instelrij.js` | [1b](ontwerp/account-en-instellingen/foto/1b-Wie-ziet-je-films.webp), [1d](ontwerp/account-en-instellingen/foto/1d-Streamingdiensten.webp) |
| Een schakelaar | `schakelRij` in `ui/instelrij.js` | [1c](ontwerp/account-en-instellingen/foto/1c-Meldingen.webp) |
| Of iets al veilig is, met een ring of een vinkje | `instelStand` in `ui/instelrij.js` | [1e](ontwerp/account-en-instellingen/foto/1e-Films-en-gegevens.webp) |
| Een half venster voor iets dat niet terug kan: wat weggaat, wat blijft, en een tweede tik | `bevestigVenster` in `ui/bevestig.js` | [1g](ontwerp/account-en-instellingen/foto/1g-Opnieuw-beginnen.webp) |
| Een invulveld: de naam erboven, en een rondje dat een vinkje wordt. Wat er mist komt op de plek van de naam | `invulVeld`, `zetGoed`, `zetVeldNaam` in `ui/invulveld.js`; een half venster met zulke velden: `invulVenster` | [C2](ontwerp/account-en-instellingen/foto/C2-Naam.webp), [C4](ontwerp/account-en-instellingen/foto/C4-Inloggen.webp) |
| Vakjes voor de code uit je mail | `codeVak` in `ui/codevak.js` | [C5](ontwerp/account-en-instellingen/foto/C5-Code.webp), in het echt acht vakjes |
| Een datum in drie vakjes | `datumVak` in `ui/datumvak.js` | [C3](ontwerp/account-en-instellingen/foto/C3-Geboren.webp) |
| Een pil met een paar keuzes, en eronder wat je keuze betekent | `pilKeuze` in `ui/pil.js` | [C3](ontwerp/account-en-instellingen/foto/C3-Geboren.webp) |
| Een knop die vertelt hoe ver hij is | `doeKnop`, `zetDoe`, `zetKlaar` in `ui/doeknop.js` | [C4](ontwerp/account-en-instellingen/foto/C4-Inloggen.webp) |
| De filmpas, dicht en open, en de zeven kleuren | `pas`, `pasFilm`, `kleurKeuze` in `ui/pas.js`. Een lange naam krijgt kleinere letters, en anders twee regels (`ui/breedte.js` schat hoe breed hij is) | [C2](ontwerp/account-en-instellingen/foto/C2-Naam.webp), [C6](ontwerp/account-en-instellingen/foto/C6-Klaar.webp) |
| Een account maken in stappen: de pas en de streep blijven staan, wat eronder staat wisselt | `features/account/maken-screen.js` | [C1](ontwerp/account-en-instellingen/foto/C1-Leeg.webp) |
