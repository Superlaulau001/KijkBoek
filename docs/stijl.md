# Stijl: Aangeplakt

Een bioscoop plakt een strook over het affiche als er nieuws is. Hier is die strook je cijfer. Kleuren: **Openlucht**, gekozen op 21 december 2026.

## Regels

- **Muur**: één effen achtergrond. Geen kaarten, randen, schaduwen of verlopen. Ruimte en grootte maken het verschil. Uitzondering: een **vak** (`.startvak`, kleur `vlak`) voor een deel dat echt los staat van de rest, zoals 'Omdat je…' en 'Je maand' op Start. Gebruik dat spaarzaam.
- **Papier is recht, wat je indrukt is rond.** Affiches en stroken hebben rechte hoeken; knoppen, velden en keuzes zijn rond.
- **Strook** (`ui/strook.js`): jouw cijfer, geel, vanaf de linkerrand over het affiche. Hoe langer, hoe meer sterren. Er staat er alleen een op films die je zelf een cijfer gaf. Nooit een score van TMDB of van een onbekende.
- **Witte strook**: alles wat niet jouw cijfer is: het cijfer van een vriend, een datum, een melding van de app.
- **Balk bovenaan** (`ui/balk.js`): alleen knoppen, geen tekst en geen maatje. Hij schuift mee weg; de rand achter de statusbalk blijft staan. Een scherm zonder knoppen heeft alleen die rand.
- **Tabbalk** (`ui/tabbar.js`): gevulde symbolen zonder tekst; de namen zijn het label voor VoiceOver. De actieve tab heeft de kleur van de balk.
- **Letters**: Lalezar voor titels en getallen, de letter van iOS voor al het andere. Lalezar heeft één gewicht: maak hem niet vet.
- **Beweging**: alleen plakken (de strook of melding schuift vanaf links). Met 'Verminder beweging' staat alles er meteen.

## Kleuren

Alle kleuren staan als rol in `src/styles/tokens.css`. Gebruik de rol, niet de kleur: wil je later een lichte stand, dan krijgen dezelfde rollen andere waarden. `test/stijl.test.js` rekent na dat elke tekst leesbaar is (contrast minstens 4,5).

| Rol | Kleur | Waarvoor |
| --- | --- | --- |
| `achtergrond` | #272C8A | de muur |
| `vlak` | #1C2070 | knoppen en velden, tabbalk, vakken op Start |
| `balk` / `op-balk` | #FFA877 / #20246F | balk bovenaan, hoofdknop, actieve tab |
| `strook` / `op-strook` | #FFE75E / #20246F | jouw cijfer |
| `papier` / `op-papier` | #FFFFFF / #20246F | witte strook |
| `tekst` / `tekst-zacht` | #F3F4FF / #BCC0F5 | |
| `accent` | #FFA877 | links, wat aan staat |
| `fout` | #FFA3B1 | fouten en verwijderen |
