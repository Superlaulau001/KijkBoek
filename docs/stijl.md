# Stijl: Donkerblauw

Extreem donkerblauw met verschillende tinten, gekozen op 22 december 2026. De schermen staan als HTML en foto in [ontwerp/](ontwerp/README.md); hoe het gebouwd wordt in [plan-nieuw-ontwerp.md](plan-nieuw-ontwerp.md).

## Regels

- **Achtergrond**: één effen kleur voor het scherm, de balken en de tabbalk. Een vlak heeft een reden: zet niet elk onderdeel in een eigen kaart met ronde hoeken.
- **Letters**: Jost (400, 500, 600) voor alles van de app. Literata cursief (klasse `.citaat`) alleen voor wat mensen over een film schrijven, nooit voor knoppen, uitleg of berichten. Maten zijn rem; een vak met tekst krijgt een `min-height`.
- **Geel is van jou**: je cijfer, je sterren, je avatar. Nergens anders. Het cijfer van een ander is wit.
- **Cijfer op een poster** (`ui/affiche.js`): klein linksboven, wit op een doorzichtig vlak. De ster is `ster` bij jouw cijfer en wit bij dat van een ander. Nooit een score van TMDB of van onbekenden: sorteren erop mag, tonen niet.
- **Beoordelen** (`ui/stars.js`): vijf sterren; tikken = halve sterren, vegen = stapjes van 0,1.
- **Rijen** (`.hscroll`) rollen vrij uit: geen `scroll-snap`. Een veeg opent nooit een film (`core/tik.js`).
- **Balk bovenaan** (`ui/balk.js`) en **tabbalk** (`ui/tabbar.js`): geen maatje, geen tekst in de tabbalk; de namen zijn er voor VoiceOver.
- **Naam van de app** (`naamBalk` in `ui/balk.js`): een smalle balk, alleen bovenaan Start. Hij blijft staan en er staat verder niets in, behalve 'Inloggen' als je op de website rondkijkt zonder account. De twee l'en zijn een pauzeteken in `accent`.
- **App-icoon** (`tools/icoon/icoon.svg`): een filmspoel die ook een tekstballon is, gebroken wit (#FFF1D8, alleen hier) op `achtergrond`. Het blauw is altijd dat van de app. Verandert `achtergrond`, draai dan `node tools/icoon/maak.mjs` en daarna `node tools/ios-native.mjs`.
- **Melding** onderin: een wit vlak met donkere letters. Een vaste mededeling in een scherm (`.notice`) is een rustig vlak.
- **Account nodig**: zeg het van tevoren, op de plek zelf, en maak de knop niet grijs. Tik je toch, dan komt de vraag van `features/bezoek`, met altijd 'Niet nu' erbij.
- **Vensters**: een korte vraag is een half venster (`openSheet`). Lange inhoud vult het scherm, met een kop met terugknop die blijft staan en de tabbalk eronder (`openScherm` in `ui/scherm.js`).
- **Knoppen**: `vlak-2`, met hoeken van 8. Hooguit één knop in accentkleur in beeld: wat je hier het liefst doet.
- **Teksten**: kort, gewoon Nederlands, kleine letters behalve de eerste. Een knop zegt wat er gebeurt. Geen hoofdletterlabels, geen labeltjes boven koppen, geen pijltje in een knoptekst. Alles ook in het Engels.
- **Aanraken**: elk raakvlak minstens 44 bij 44.
- **Beweging**: met 'Verminder beweging' beweegt er niets.
- **Groot scherm** (website, vanaf 700 breed): dezelfde schermen met extra opmaak, nooit een eigen scherm. Het menu staat links, een rooster heeft 4, 6 of 8 posters per rij, en een korte vraag is een klein venster in het midden over de pagina waar je was. Lopende tekst en lijsten worden niet breder dan prettig leest. Foto's en maten: [ontwerp/website](ontwerp/website/README.md).
- **Statusbalk**: altijd lichte tekst. Een scherm met een foto bovenaan legt daar een donker verloop overheen.

## Kleuren

Alle kleuren staan als rol in `src/styles/tokens.css`. Gebruik de rol, niet de kleur. `test/stijl.test.js` rekent na dat elke tekst leesbaar is (contrast minstens 4,5).

| Rol | Kleur | Waarvoor |
| --- | --- | --- |
| `achtergrond` | #050A2E | het hele scherm, de balken |
| `vlak` | #0B1450 | rustig vlak: verzoek, invoerbalk |
| `vlak-2` | #131F6B | knoppen, velden, berichten van een ander |
| `helder` | #2B3FB0 | je eigen berichten, een vlak dat mag opvallen |
| `lijn` / `rand` | #22327F / #6C7DD0 | dunne lijn / bolletje om aan te vinken |
| `tekst` / `tekst-zacht` | #EEF2FF / #9DACE3 | |
| `accent`, `balk`, `ster` | #86A8FF | hoofdknop, links, wat aan staat, ster op een poster |
| `jij` | #FFD45E | alles van jou |
| `ander` | #FFFFFF | het cijfer van een ander |
| `ster-leeg` | #3A4DB0 | een ster die nog niet gevuld is |
| `papier` / `op-papier` | #FFFFFF / #050A2E | melding van de app |
| `fout` | #FF8F80 | fouten en verwijderen |
| `rang-1` t/m `rang-3` | #566FF0, #4F67E6, #4A62E0 | alleen de grote cijfers van de Top 10 |
| `zaal-…`, `zaaltje-…` | zie `tokens.css` | alleen de zaal van een groep |
| `zegel-papier`, `zegel-inkt`, `zegel-inkt-zacht` | #EEF2FF, #0A1240, #4A5796 | alleen de postzegels op Start: licht papier met donkere inkt |
| `zegel-vlak`, `zegel-waas` | zie `tokens.css` | een poster die nog laadt, en de donkere laag achter een losse zegel |

De kleurtegels op Zoeken (`--kp-…` met `--kp-tekst-…`) en de zestien avatarkleuren (`--avatar-…`) staan ook in `tokens.css`.

## Onderdelen

Gebruik deze in plaats van zelf iets te maken. De foto laat zien hoe het eruit hoort te zien.

| Onderdeel | Code | Voorbeeld |
| --- | --- | --- |
| Kop boven een deel, met een link rechts | `sectieKop` in `ui/balk.js` | [start-2](ontwerp/fotos/start-2.webp) |
| Kop met terugknop | `kopBalk` in `ui/balk.js`, meestal via `openScherm` | [gesprek](ontwerp/fotos/gesprek.webp) |
| Knoppen of keuzes bovenaan | `balk`, `balkKeuze` in `ui/balk.js` | [vrienden-chat](ontwerp/fotos/vrienden-chat.webp) |
| Naam van de app, alleen op Start | `naamBalk` in `ui/balk.js` | [0-balk](ontwerp/start/foto/0-balk.webp) |
| Tabbalk | `ui/tabbar.js` | [start-1](ontwerp/fotos/start-1.webp) |
| Poster met cijfer | `affiche` in `ui/affiche.js` | [profiel-3](ontwerp/fotos/profiel-3.webp) |
| Cijfer in een rij | `cijferTekst` in `ui/stars.js` | [vrienden-activiteiten-1](ontwerp/fotos/vrienden-activiteiten-1.webp) |
| Sterren geven | `ui/stars.js` | [film-1](ontwerp/fotos/film-1.webp) |
| Avatar en groepsteken | `avatar`, `groepsTeken` in `ui/avatar.js` | [vrienden-groepen](ontwerp/fotos/vrienden-groepen.webp) |
| Tekst van een mens | klasse `.citaat` in `styles/base.css` | [vrienden-activiteiten-2](ontwerp/fotos/vrienden-activiteiten-2.webp) |
| Kleurvakken | `features/zoeken/open.js` | [zoeken-1](ontwerp/fotos/zoeken-1.webp) |
| Zaal van een groep | `features/groepen/zaal.js` | [groep-zaal-1](ontwerp/fotos/groep-zaal-1.webp) |
| Vel met postzegels, stempel | `velHtml`, `zetZegels`, `stempel` in `features/start/vel.js` | [2-vel](ontwerp/start/foto/2-vel.webp) |
| Een zegel los van het vel | `features/start/zegel.js` | [3-zegel](ontwerp/start/foto/3-zegel.webp), [4-zegel-gezien](ontwerp/start/foto/4-zegel-gezien.webp) |
