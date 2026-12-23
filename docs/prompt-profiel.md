# Prompt: de foto bovenaan Profiel groter

> **Gedaan op 23 december 2026 (versie 13.21).** Zo is het geworden: [Profiel](ontwerp/website/README.md#profiel). Hieronder staat de opdracht, en hoe het dáárvoor werkte.

Plak dit na `/clear` in een lege chat.

```text
Ga verder met de website van Fillem. Lees eerst docs/prompt-profiel.md, daar staat hoe het nu werkt, waar je op moet letten en hoe je test. Begin daarna meteen.

Ontdek is goed. Wat ik wil dat je aanpast:

Als je naar de profielpagina gaat, wil ik dat de foto van de film die je bovenin ziet groter wordt. Daar bedoel ik vooral mee dat de balk (met alles eronder) een klein beetje naar onder gaat. Ik wil ook dat de foto een stukje langer zichtbaar is. Nu begint de foto een klein stukje boven de knoppen, maar kan je het zo maken dat de foto begint bij de streep onder de knoppen Profiel, Dagboek enzovoort? Dan staan die knoppen dus ook in de foto, maar dat is prima. Ik wil zien hoe dat eruitziet.

Doe dit op tablet en laptop. De telefoon en de iOS-app blijven gelijk.

Bouw het in de app, test het, laat me foto's zien op een laptop en een tablet, en commit lokaal. Push niet, en zet niets online zonder mijn ja.
```

De zin over tablet en laptop is een aanname van Claude: Laurens keek op dat moment naar de website. Wil Laurens het ook op de telefoon, dan past Laurens die zin aan.

## Wat Laurens bedoelt

- **Balk omlaag:** de balk met Profiel, Dagboek, Films, Lijsten en Kijklijst, en alles eronder, zakt een klein beetje.
- **Foto tot de streep:** nu houdt de foto op aan de bovenkant van de balk. Straks loopt hij door tot de streep eronder, en staan de knoppen en het tandwiel in de foto.
- **Langer zichtbaar:** de foto wordt nu al ver boven de balk donker. Laat die overgang later beginnen, zodat je meer van de foto ziet.

## Hoe het nu werkt

Gemeten op 23 december 2026 (versie 13.20), in punten vanaf de bovenkant:

| | Venster | Foto | Balk, tot en met de streep |
| --- | --- | --- | --- |
| Laptop | 1440 × 900 | 0 tot 250 | 250 tot 305 |
| Heel breed | 1920 × 1080 | 0 tot 250 | 250 tot 305 |
| Tablet | 820 × 1180 | 0 tot 250 | 250 tot 305 |
| Telefoon | 390 × 844 | 0 tot 318 | 318 tot 373 (blijft zo) |

Zo ziet het er nu uit: [laptop](ontwerp/website/foto/laptop-profiel.webp), [tablet](ontwerp/website/foto/tablet-profiel.webp).

Alles staat in `src/features/profiel/`:

- `screen.js` (vanaf regel 78) zet drie blokken onder elkaar: `.phouder` met de kop, dan `.pbalk`, dan `.pdeel` met de inhoud. De balk staat dus naast de foto in de code, niet erin.
- `kop.js` maakt de foto: `.pkop.met` > `.pbeeld` > `img` (TMDB, `w1280`), en `.pklok` voor de donkere rand bovenaan.
- `style.css` regel 5 tot 19 is de opmaak voor elk scherm. `groot.css` regel 4 tot 6 zet voor een breed venster de hoogte (`padding-top: 250px`), de hoogte van de foto (350px) en waar het donker begint (`.pbeeld::after`, vanaf 110px).

## Waar je op moet letten

- **Alleen `groot.css`** als het kan, onder `html.groot` en vanaf 700. Dan kan er op de telefoon niets veranderen.
- **De foto stopt bij de kop:** `.pbeeld` heeft `max-height: 100%`. De foto komt pas achter de balk als de kop daar ook doorloopt.
- **De kop ligt boven de balk** (`z-index` 6 tegen 4). Schuift de foto achter de balk, dan moet dat andersom, anders zie je de knoppen niet en kun je er niet op klikken.
- **De balk blijft bovenaan plakken** als je rolt, en heeft daarom een dichte achtergrond. In de foto moet hij doorzichtig zijn, maar zodra hij plakt weer dicht, anders lopen de films door de knoppen heen. Op de makerpagina van Ontdek gebeurt zoiets al (`zetBalk` in `src/features/ontdek/maker-screen.js`, klasse `aan`).
- **Zonder foto** (nog geen films): `.pkop` zonder `met`. Dan blijft de balk gewoon dicht.
- **Leesbaar op elke foto**, ook op een heel lichte: 4,5 op 1 voor de knoppen en het tandwiel. Houd dus een donker verloop onder de knoppen. `toegankelijk.mjs` slaat tekst over een foto over; meet het zoals `titelbeeld.mjs` dat doet.
- **Wisselen van onderdeel:** `grens()` in `actions.js` neemt de onderkant van `.pkop` als de plek waar de balk gaat plakken. Loopt de kop straks door achter de balk, dan klopt dat niet meer en verspringt de pagina 55 punten.
- **Je naam** komt later over de onderkant van de foto te staan, zodra vrienden aanstaan (`.pwie`). Die mag niet onder de knoppen vallen.
- De bron is 1600 × 900 of kleiner: kijk op 1920 breed of de foto scherp blijft en of er geen hoofden afvallen (`object-position`).

Kleuren alleen uit `tokens.css` (`--waas-0`, `--waas-1`, `--waas-2`). Verhoog `VERSION` in `src/app.config.js`.

## Testen

1. Start een eigen testserver op een vrije poort. Op 5173 draait misschien die van Laurens: laat die staan.
2. Foto's: `node tools/rooktest/breed.mjs U --uit=<map> --maat=laptop,tablet,groot --alleen=profiel,profiel-onder,profiel-films`.
3. Proeven: `breed-proef.mjs U`, `toegankelijk.mjs U`, `npm run check`, `npm test`, `npm run regels`, en daarna `npm run build` met `website.mjs` en `webkit/app.mjs`. Kijk ook met `webkit/foto.mjs U` in de motor van Safari.
4. Telefoon gelijk gebleven: `breed.mjs` met `--maat=telefoon,telefoon-klein,telefoon-groot --soort=png`, vóór en na, en dan `pixels.mjs`.
5. Zelf proberen: rollen tot de balk plakt, elk onderdeel aanklikken (boven en verder gerold), en Tab door de knoppen.

Uitleg: [tools/rooktest/README.md](../tools/rooktest/README.md).

## Daarna

- Nieuwe foto's in `ontwerp/website/foto/` (`laptop-profiel`, `tablet-profiel`, `laptop-profiel-films`, `laptop-profiel-dagboek`) en de tekst bij Profiel in [ontwerp/website/README.md](ontwerp/website/README.md) bijwerken.
- Laurens laten kijken. Bevalt het, dan gaat de website verder met [prompt-website.md](prompt-website.md): daar staan de hele stand, de afspraken en wat er op Laurens wacht. De volgende stap is het testadres online.
- `ios/App/App.xcodeproj/project.pbxproj` staat gewijzigd in de werkmap: laat het staan en neem het niet mee in een commit.
