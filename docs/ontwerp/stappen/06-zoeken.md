# Stap 6: Zoeken

**Doel.** Zoeken A "Kleurvakken", volgens `zoeken-1`, `zoeken-2`, `zoeken-resultaten` en `zoeken-niets`.

**Lees:** de drie HTML-bestanden, `src/features/zoeken/` (`screen.js`, `logic.js`, `suggesties.js`, `filters.js`, `sheets.js`, `index.js`, `actions.js`), `test/` voor zoeken en suggesties.

## Zoekveld

**Sinds 13.50 anders** (gevraagd door Laurens, met een schermopname als voorbeeld): boven het veld staat de titel 'Zoeken', en bij een tik schuift het veld omhoog naar die plek, met 'Annuleren' ernaast en de knoppen eronder. In rust staat er "Film, vriend of maker" in. De regels staan in [stijl.md](../../stijl.md), de foto's in [zoeken/foto](../zoeken/foto/). Wat hieronder staat over de vorm van het veld en de twee knoppen erin klopt nog.

Eén veld van 52 hoog in `vlak-2`, radius 10, plaatshouder "Zoek een film of maker", met links het vergrootglas en rechts de knop `schuiven` (alle filters, `data-act="fcats"`). Zodra je typt wordt die knop een kruisje (`clearq`). Het veld blijft bovenaan staan bij het rollen, op achtergrondkleur. Staat er een filter aan, dan komt links de terugknop (`#tback`).

## Waar heb je zin in?

Rechts naast de kop: "elke week anders". Twee kolommen met tegels, gap 9, radius 10. Hoogtes links 168, 128, 128, 168 en rechts 128, 168, 168, 128 (`min-height`).

- Kleur `--kp-n` met tekst `--kp-tekst-n`; een feestdag houdt zijn eigen kleur. De naam staat linksboven, 600 op 1.3125rem, en is het enige woord op de tegel; de uitleg (`…Sub`) wordt het label voor VoiceOver.
- **Acht tegels.** Met een feestdag vooraan valt de achtste weg.
- **Poster per tegel**, 86 × 129, rechts en half buiten de tegel (de maten staan in de HTML). `voorlaadSuggesties()` haalt per tegel al de eerste pagina op; bewaar daaruit de posters in het geheugen en kies per tegel de eerste met poster die nog op geen andere tegel staat. Zolang hij er niet is, blijft de tegel leeg van kleur en verspringt er niets. Het blijft bij de bundel van nu: geen extra vragen.
- Zet het kiezen (geen poster dubbel, vaste volgorde) in een pure functie met een test.
- Zijn de posters van de week eenmaal bekend, bewaar ze dan met `cacheSet('kb-t-zoek-tegels', { at: Date.now(), … })` en lees ze met `tmdbCacheGet`. Zo staan ze de volgende keer meteen in beeld en vallen ze onder de 6-maandenregel.

## Daaronder

1. **Raad een film aan**: vlak van 112 in `helder` met het denkende maatje (`data-act="suggest"`).
2. **Genre**: twee kolommen rijen van 48 met een lijntje ertussen (`data-qg`).
3. **Uit welke tijd?**: knoppen van 48 in `vlak-2` (`data-qt`), inclusief "Jaren 70". Kijk of `query.js` dat decennium al kan.
4. Duur, "Op mijn diensten" en alle andere filters zitten achter de filterknop. Niets verdwijnt: controleer dat elke keuze uit de oude pagina in `fcats` terugkomt.

## Tijdens typen

- **Films**, eerst acht: poster 46 × 69, titel met het geraakte stuk in accent, "2026, Mira Post" eronder, rechts jouw cijfer in geel. De volgorde blijft die van `rangorde.js`. "Meer resultaten" blijft eronder.
- **Makers** (sinds 13.50 heeft dit ook een eigen knop, 'Regisseurs, acteurs of studios', met alle mensen en studio's), hooguit drie, onder de films en alleen vanaf drie letters: rond beeld 46, naam, en "maakte Dubbel zes" of "3 films, zoals Mevrouw Okapi". Nieuw: `/search/person` in dezelfde bundel als het zoeken op titel. Neem alleen regisseurs en acteurs met een bekende film. Tik = venster `person`. Mislukt deze vraag, dan staan de films er gewoon.
- Het geraakte stuk markeren gebeurt in een pure functie die accenten negeert (`norm`) en de tekst eerst onschadelijk maakt (`esc`), met tests voor `é`, `&` en een zoekwoord dat er niet in staat.
- **Wel resultaten, maar niet die ene film** (13.24): onder de laatste resultaten staat een bescheiden regel met dezelfde knop "Zelf toevoegen".
- **Niets**: het denkende maatje met "Die ken ik niet." en "Probeer minder letters.", en daaronder "Zelf toevoegen". Die opent het bestaande venster `add` met de getypte titel al ingevuld; dat venster had nog geen knop (`docs/later.md`, haal de regel daar weg).
- Laden, geen internet en fouten: dezelfde standen als nu, in de nieuwe stijl.

## Met een filter aan

Chips met kruisje bovenaan, het raster van drie, "Meer films", "Alles wissen". Indeling zoals nu.

## Klaar als

- Foto's: open pagina, vijf letters getypt, niets gevonden, filter aan, geen internet, een feestdag (zet de datum in de test).
- Tekstkleur op elke tegel klopt in alle vijf feestdagen.
- Typen blijft vloeiend: het toetsenbord blijft staan en de lijst verspringt niet als het tweede antwoord binnenkomt.
- `rook.mjs` loopt door (`[data-qg="27"]`, `fcats`, `fclear`, `suggest`).
