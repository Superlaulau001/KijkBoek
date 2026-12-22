# Stap 2: tabbalk, balken, iconen, avatars en vensters

**Doel.** De bouwstenen die elk scherm hierna gebruikt. Alles in `src/ui/`, met opmaak in `src/ui/ui.css`.

**Lees:** `src/ui/tabbar.js`, `balk.js`, `icon.js`, `avatar.js`, `affiche.js`, `stars.js`, `src/core/sheets.js`, `src/core/shell.js` (`goTab`), `oud.css:178-200` en `:232-245`. In het ontwerp: de onderkant van `start.html` en de kop van `gesprek.html`.

## Tabbalk

- Lijniconen: `svg(naam, 1.9)`, 25px, in plaats van `vol()`. Geen tekst (labels blijven voor VoiceOver).
- Achtergrond `achtergrond`, bovenrand 1px `lijn`. Elke knop is 50 hoog en trekt 1px over die rand.
- Actief: tekstkleur, met een streep van 3px in accent boven de knop. Anders `tekst-zacht`.
- `--tabbalk-hoog` blijft zoals hij is.

## Balk bovenaan

Twee soorten, allebei achtergrondkleur:

1. **`balk(html)`** voor de knoppen op een tab (Ontdek, Kijklijst). Geen gekleurd vlak meer; knoppen in `vlak-2`.
2. **`kopBalk({ terug, teken, titel, onder, attr, rechts })`**, nieuw, voor gesprek, Samen, groep, groepschat, nieuw gesprek en nieuwe groep. Blijft staan bij het rollen (`position: sticky`), 1px `lijn` eronder, padding `5px 6px` plus `--veilig-boven`, gap 2.
   - Terugknop 44 bij 48. Teken (avatar of groepsteken) 44. Titel 600 op 1.25rem, regel eronder .9375rem in `tekst-zacht`, allebei op één regel met drie puntjes.
   - Met `attr` is teken en titel samen één knop, met een pijltje (`chev`, 18px) achter de titel.
   - `rechts`: knop met `punten`, 44 bij 48.

## Iconen

Nieuw in `icon.js`: `punten`, `pen`, `filmplus`, `stuur`, `groepplus`, `ikplus`, `schuiven`. Neem de tekeningen over uit de `<symbol>`-regels onderaan `gesprek.html`, `nieuw-gesprek.html`, `profiel.html` en `zoeken.html`. `down` staat er dubbel in; houd er één.

`vol()` en `VOL` verdwijnen zodra niemand ze meer gebruikt (Start en Zoeken gebruiken ze nog tot stap 3 en 6).

## Mensen

- `avatar(naam, id, { maat, jij })`: `jij` geeft het gele rondje (`--kleur-jij`). Letter 600. De letter schaalt mee met de maat; kleine maten (28, 32, 46) staan als klasse of variabele, niet inline.
- `groepsTeken(leden, maat)`, nieuw: vier vakjes in een vierkant met ronde hoeken (54: radius 15; 44: radius 12), de eerste vier leden met jou altijd als vierde. Met drie leden is het derde vak dubbel breed.
- Je eigen letter: de eerste van je weergavenaam, en zonder profiel de J van "Jij". Eén hulpje, `ikPersoon()`, in `src/features/vrienden/`.

## Cijfers en citaten

- `cijferTekst(r, { jij, groot })`, nieuw: ster plus cijfer naast elkaar, 600, cijfers even breed (`tabular-nums`). Geel voor jou, wit voor een ander. Maten: gewoon (ster 16), groot (ster 20, 1.5rem).
- `.citaat`: Literata cursief.
- `sectieKop(titel, rechts)`: titel 600 op 1.375rem, `letter-spacing: -.01em`, marge `28px 0 11px`, met rechts een rustige tekst of een link. Vervangt `h2.sec` op de nieuwe schermen.

## Vensters waar de tabbalk bij blijft staan

Film, Samen, een groep, nieuw gesprek en nieuwe groep zijn vensters (`openSheet`), maar de tabbalk blijft zichtbaar. In een gesprek en een groepschat is hij weg, daar staat het invoerveld.

- `openSheet(html, { kaal: true, tabs: true })` zet klasse `met-tabs` op `#sheet`: `bottom: var(--tabbalk-hoog)`. Zonder `tabs` gaat de klasse er weer af. `aria-modal` is dan `false`.
- `goTab(id)` sluit eerst het venster (`closeSheet`). Tik je op de tab die al open is terwijl er een venster over staat, dan gaat alleen het venster weg en blijft de tab op dezelfde plek; de volgende tik gaat naar boven. `goTab` staat in `shell.js`, dat `sheets.js` al inlaadt.
- De meldingen `.toast` en `.savebar` staan boven de tabbalk. `.insheet` hoort dan alleen bij vensters zonder tabbalk.
- Omlaag vegen sluit het venster, behalve als je in iets begint dat zelf rolt: voeg `.zaal` toe aan de lijst in `initSheetSwipe`.
- **Heen en terug.** `naar(desc)`, nieuw in `sheets.js`: is het scherm onder het bovenste al ditzelfde scherm (zelfde `k` en zelfde `id` of `naam`), dan `back()`, anders `show(desc)`. Zo stapelen gesprek en Samen, of groep en groepschat, niet eindeloos.
- Een scherm mag naast `sc` ook zelf een plek onthouden in zijn `desc` (de zaal doet dat in stap 9).

Zet Film nog niet om; dat is stap 4.

## Klaar als

- De tabbalk is gelijk aan de foto `start-3`, op 375, 390 en 430 breed.
- Er is een test voor `naar()` (terug in plaats van stapelen), voor `groepsTeken` bij 2, 3, 4 en 23 leden, en voor `goTab` met een open venster.
- Alle oude schermen werken nog: open vanaf elke tab een venster, sluit het met vegen, met Terug en met een tik op een andere tab.
