# Stijl: Aangeplakt

> Dit is het uiterlijk tot en met versie 11.10. Laurens koos op 22 december 2026 een nieuw ontwerp: zie [plan-nieuw-ontwerp.md](plan-nieuw-ontwerp.md) en [ontwerp/README.md](ontwerp/README.md). Stap 1 van dat plan herschrijft dit bestand.

Een wand vol affiches, zoals bij een bioscoop. Kleuren: **Openlucht**, gekozen op 21 december 2026.

## Regels

- **Muur**: één effen achtergrond. Geen kaarten, randen, schaduwen of verlopen. Ruimte en grootte maken het verschil. Uitzondering: een **vak** (`.startvak`, kleur `vlak`) voor een deel dat echt los staat van de rest, zoals 'Omdat je…' en 'Je maand' op Start. Gebruik dat spaarzaam.
- **Papier is recht, wat je indrukt is rond.** Affiches en stroken hebben rechte hoeken; knoppen, velden en keuzes zijn rond.
- **Cijfer** (`ui/affiche.js`): linksboven op het affiche, een ster en een getal, klein en op een doorzichtig vlak zodat de poster zichtbaar blijft. Het getal is wit. De ster heeft de kleur van de balk bij jouw cijfer en is wit bij dat van een vriend. Er staat er alleen een op films die je zelf een cijfer gaf. Nooit een score van TMDB of van een onbekende. (In 11.0–11.7 was dit een strook met sterren over het affiche; Laurens vond dat niet mooi.)
- **Beoordelen** (`ui/stars.js`): vijf gewone sterren; tikken = halve sterren, vegen = stapjes van 0,1.
- **Witte strook**: een datum op een affiche of een melding van de app.
- **Rijen** (`.hscroll`) schuiven alleen opzij en rollen vrij uit: geen `scroll-snap`, want dan klikt een rij vast op een film. Begin je op een rij omhoog te vegen, dan schuift de pagina. Een veeg opent nooit een film (`core/tik.js`).
- **Balk bovenaan** (`ui/balk.js`): alleen knoppen, geen tekst en geen maatje. Hij schuift mee weg; de rand achter de statusbalk blijft staan. Een scherm zonder knoppen heeft alleen die rand.
- **Tabbalk** (`ui/tabbar.js`): gevulde symbolen zonder tekst; de namen zijn het label voor VoiceOver. De actieve tab heeft de kleur van de balk.
- **Letters**: Lalezar voor titels en getallen, de letter van iOS voor al het andere. Lalezar heeft één gewicht: maak hem niet vet.
- **Beweging**: alleen plakken (een melding schuift vanaf links). Met 'Verminder beweging' staat alles er meteen.

## Kleuren

Alle kleuren staan als rol in `src/styles/tokens.css`. Gebruik de rol, niet de kleur: wil je later een lichte stand, dan krijgen dezelfde rollen andere waarden. `test/stijl.test.js` rekent na dat elke tekst leesbaar is (contrast minstens 4,5).

| Rol | Kleur | Waarvoor |
| --- | --- | --- |
| `achtergrond` | #272C8A | de muur |
| `vlak` | #1C2070 | knoppen en velden, tabbalk, vakken op Start |
| `balk` / `op-balk` | #FFA877 / #20246F | balk bovenaan, hoofdknop, actieve tab |
| `cijfer` op `cijfer-vlak` | #FFFFFF op donkerblauw, 60% | het getal van een cijfer |
| `ster` | #FFA877 | gevulde ster |
| `ster-leeg` | #7479C9 | een ster die nog niet gevuld is |
| `papier` / `op-papier` | #FFFFFF / #20246F | witte strook |
| `tekst` / `tekst-zacht` | #F3F4FF / #BCC0F5 | |
| `accent` | #FFA877 | links, wat aan staat |
| `fout` | #FFA3B1 | fouten en verwijderen |
