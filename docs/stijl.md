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
- **Melding**: een wit vlak met donkere letters.
- **Teksten**: kort, gewoon Nederlands, kleine letters behalve de eerste. Een knop zegt wat er gebeurt. Geen hoofdletterlabels, geen labeltjes boven koppen, geen pijltje in een knoptekst. Alles ook in het Engels.
- **Aanraken**: elk raakvlak minstens 44 bij 44.
- **Beweging**: met 'Verminder beweging' beweegt er niets.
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

De kleurtegels op Zoeken (`--kp-…` met `--kp-tekst-…`) en de zestien avatarkleuren (`--avatar-…`) staan ook in `tokens.css`.
