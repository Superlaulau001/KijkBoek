# De bioscoopzaal van Fillem's Cinema: De loges

Overdracht van 24 december 2026. Laurens koos **De loges**: roze, crème en goud, rode gordijnen, en balkons met mensen aan de zijkanten. Er is alleen een ontwerp. **In de app en op `/bioscoopavond` is nog niets gebouwd.**

![Je zit in de zaal](zit.jpg)
![De film draait](film.jpg)

## Wat Laurens vroeg

- Vanaf **15 minuten** voor de film kun je op 'take a seat' drukken. Dan kom je in de zaal te zitten. In [plan-bioscoopavond.md](../../plan-bioscoopavond.md) staat op twee plekken nog een half uur; 15 minuten is zijn latere wens.
- Hetzelfde idee als de zaal bij de groepen (`src/features/groepen/zaal.js`), maar mooier.
- Een echte, ouderwetse, herkenbare zaal. De gordijnen zijn dicht en schuiven open als de film begint.
- Muren aan de zijkanten, zodat het voelt alsof je in een zaal zit. Decor, maar niet te veel.
- Redelijk serieus, met een blije, frisse look. Niet kinderlijk.

## Het ontwerp bekijken

```bash
cd docs/ontwerp/bioscoopzaal/pagina && python3 -m http.server 8791 --bind 127.0.0.1
```

Open `http://127.0.0.1:8791`, klik op Neem plaats en dan op 20.30. Online staan alle drie de zalen (alleen voor Laurens): [Drie paleizen](https://claude.ai/artifact/2ws2hDURZ9D6PNvtRqWxk1). De eerste ronde: [Drie bioscoopzalen](https://claude.ai/artifact/BkP3vkFi2LM95B81aK1mzt).

## Hoe het werkt

De zaal is vooraf berekend: licht en schaduw zitten al in de plaatjes. De browser legt ze in lagen achter elkaar met WebGL2 en laat alleen gordijn, licht, tekst en film bewegen.

| Bestand in `pagina/` | Wat |
| --- | --- |
| `beeldbouwer.js` | Tekent de lagen. Hier staan ook de maten: `FILMDOEK`, `stoelplek(rij, stoel)` en `DUUR` (gordijn, 6,2 seconden) |
| `gordijn.js` | De beweging van het gordijn. Moet gelijk blijven aan `bak/gordijn.js` in de bronnen, anders past hij niet op de plaatjes |
| `app.js` | De volgorde: camera, laden, licht dimmen, gordijn, film. Ook herstel als een telefoon het beeld wist |
| `film.js`, `film/perron.webp` | De verzonnen voorbeeldfilm, de tekst op het gordijn en de naamplaatjes |
| `zalen.js` | Lichtinstellingen en de zes verzonnen vrienden met hun stoel |
| `zalen/` | De plaatjes, vier sets: `achter` (bij de deur) en `zit` (op je stoel), elk ook als `hoog` voor een staand scherm (smaller dan 1,25 keer de hoogte) |

`maken/bronnen.txt` bevat alles waarmee de plaatjes zijn berekend, met uitleg bovenaan. Dat is alleen nodig om de zaal zelf te veranderen.

**Bij het overnemen weglaten:** de lichte proefbalk bovenaan, het vergelijken met het eerste ontwerp (`wissel`, `schuif`, `oudset`), `window.proef`, en de vrije hoek rechtsonder in `stijl.css` (`right: 60px` en `52px`; die was voor een knop van claude.ai).

## Getest

- Chrome op de Mac, op computer-, tablet- en telefoonmaat, ook met 'Verminder beweging', zonder WebGL2, bij mislukt laden en na het wissen van het beeld. De motor van Safari op de Mac: ook goed.
- Ongeveer 8 ms per beeld in Chrome en 58 tot 61 beelden per seconde in Safari, gemeten vlak voor de laatste versie. Ongeveer 3 MB downloaden voor je zit.
- **Niet getest:** een echte iPhone, en een echte film (`<video>`) in de zaal.

## Waar je bij het bouwen op moet letten

- `/bioscoopavond` is nu een proef, alleen op de testserver: `bioscoopavond.html`, `src/features/bioscoopavond/`, `src/core/bioscoop.js`, vlag `bioscoopavond`. Regel 11 in `tools/check-regels.mjs` houdt hem uit elke build. Laat dat zo.
- De plaatjes mogen niet in de iOS-app of in de lijst van de service worker komen. `public/` gaat mee in elke build, dus zet ze daar niet zomaar neer.
- De projectregels gelden: teksten via `t()` in nl en en, `fetch` alleen in `core/`, kleuren in `tokens.css`, hooguit ongeveer 300 regels per bestand. De ontwerpcode voldoet daar nog niet aan.
- De pagina heeft eigen beveiligingsregels (`filmCsp()` in `tools/pwa-plugin.js`). Kijk of de plaatjes daar doorheen komen.
- De voorbeeldfilm is een tekening. Zoek eerst uit hoe de echte film op het doek komt: als `<video>` precies op de plek van het doek, of als beeld in WebGL. Dat tweede vraagt toestemming (CORS) van de filmserver, en HLS in Safari moet je daarvoor eerst proberen. Ondertitels, AirPlay en volledig scherm van de bestaande speler moeten blijven werken.
- Er is nog geen klok, database of account bij de proef. Aftellen kan dus eerst alleen met een verzonnen begintijd.

## Nog niet besloten door Laurens

- Wie je in de zaal ziet. De mensen zitten vast in de plaatjes. Alleen de namen op zes stoelen in de rij vlak voor je zijn los te zetten.
- Of je na het begin in de zaal blijft kijken, of dat de film vanzelf groot wordt. In het ontwerp kies je dat met 'Film groot'.
- Of de zaal ook op een telefoon komt.

## Eerste stap

Maak een kort plan in kleine stappen en leg de open keuzes voor. Bouw daarna eerst op de testserver.
