# De bioscoopzaal van Fillem's Cinema: De loges

Laurens koos op 24 december 2026 **De loges**: roze, crème en goud, rode gordijnen, en balkons met mensen aan de zijkanten. Dezelfde dag is de zaal gebouwd op `/bioscoopavond`. Hij staat **op de testserver en op test.fillem.nl, en werkt alleen op een tablet of laptop**. In de iOS-app zit hij niet.

![Je zit in de zaal](zit.jpg)
![De film draait](film.jpg)

## De zaal bekijken

Start `npm run telefoon` en open op de Mac `http://localhost:5173/bioscoopavond`. Op een iPad: `http://<naam-van-de-Mac>.local:5173/bioscoopavond`, op hetzelfde wifi.

De testfilm draait elk heel en half uur. Met het balkje **Proef** rechtsboven spring je naar een ander moment van de avond, dus wachten hoeft niet. Op test.fillem.nl is dat balkje er niet.

## Wat Laurens koos

- Vanaf **15 minuten** voor de film kun je op Neem plaats drukken. Dan kom je in de zaal te zitten.
- Een echte, ouderwetse, herkenbare zaal. De gordijnen zijn dicht en schuiven open als de film begint. Met muren aan de zijkanten, zodat het voelt alsof je in een zaal zit.
- Redelijk serieus, met een blije, frisse look. Niet kinderlijk.
- **Wie je ziet:** het publiek is decor. Op zes stoelen voor je staan namen. Nu zijn die verzonnen, later zijn het je vrienden.
- **Na het begin** blijf je in de zaal en kijk je naar het doek. Rechtsonder zit één knop voor volledig scherm: dan zie je alleen de film. De knop 'Film groot' uit het ontwerp is daardoor vervallen.
- **Alleen tablet en laptop.** Op een telefoon blijft de gewone speler. Laurens haalt de website later van de iPhone af.
- **Geel** blijft op de knop en de naamkaartjes, zoals in het ontwerp. In de rest van de app is geel alleen van jou ([stijl.md](../../stijl.md)).

## Zo verloopt een avond

| Wanneer | Wat je ziet |
| --- | --- |
| Meer dan 15 minuten ervoor | Je staat bij de deur en kijkt een schemerige zaal in. Er staat hoe laat hij opengaat |
| Vanaf 15 minuten ervoor | Het licht is aan en de knop Neem plaats is er |
| Je neemt plaats | Je loopt naar je stoel en het menu links schuift weg. Op het gordijn staat hoe lang het nog duurt |
| De begintijd | Het licht dimt. Na 1,7 seconde begint er een aftelstrook op het doek, na 2,4 seconde schuift het gordijn open |
| 8,7 seconden later | De film begint, met geluid |
| Je komt later binnen | Het beeld wordt even zwart. Dan zit je op je stoel, en de film is waar hij op dat moment hoort te zijn |
| De film is klaar | Het gordijn gaat dicht, het licht gaat aan, en op het gordijn staat van wie de film was |

Met 'Verminder beweging' is er geen aftelstrook en loop je niet: het gordijn is in één keer open of dicht.

## Hoe het gebouwd is

De zaal is vooraf berekend: licht en schaduw zitten al in de plaatjes. De browser zet ze met WebGL2 in de diepte achter elkaar, en laat alleen gordijn, licht, tekst en film bewegen. Alles staat in `src/features/bioscoopavond/`.

| Bestand | Wat |
| --- | --- |
| `klok.js` | Hoe ver is de avond? Alles in de zaal volgt hieruit |
| `pagina.js` | Kiest: de zaal, of de gewone speler |
| `speler.js`, `actions.js` | De film en zijn knoppen. Die zijn hetzelfde met en zonder zaal |
| `zaal/actions.js` | Wat er op welk moment gebeurt: gaan zitten, de film starten, opstaan |
| `zaal/screen.js` | De deur, de balk met knoppen en de meldingen |
| `zaal/verloop.js` | Hoe licht, gordijn en camera op elk moment horen te staan |
| `zaal/zaal.js` | Beweegt daar rustig naartoe en tekent |
| `zaal/beeldbouwer.js`, `shaders.js`, `webgl.js`, `gordijn.js` | Het tekenen zelf |
| `zaal/camera.js`, `maten.js` | Waar je ogen zijn, en de maten van de zaal in meters |
| `zaal/laden.js`, `beelden/` | De plaatjes, in vier sets: `achter` (bij de deur) en `zit` (op je stoel), elk ook als `hoog` voor een staand scherm |
| `zaal/filmlicht.js` | Het licht dat de film de zaal in werpt |
| `zaal/vrienden.js`, `proef.js` | De zes verzonnen namen, en het balkje Proef |
| `src/core/plaat.js` | Haalt een plaatje op voor WebGL |

De kleuren heten `--loge-…` en `--strook-…` in `tokens.css`.

### Waarom het zo werkt

- **De film is een gewone `<video>` achter de zaal.** In de zaal zit precies op de plek van het doek een gat. Zo blijven ondertitels, AirPlay en volledig scherm gewoon werken.
- **Er wordt nooit geteld.** De pagina kijkt steeds hoe laat het is. Slaapt je laptop, of zit je in een ander tabblad, dan klopt alles meteen weer als je terugkomt.
- **Het geluid** mag alleen na een klik. Neem plaats is die klik, ook als de film pas een kwartier later begint. Chrome krijgt er een duizendste seconde stilte bij, want anders haalt hij de film niet op als je in een ander tabblad wacht.
- **Namen op de stoelen, of boven de hoofden.** Op een tablet rechtop zijn de naamplaatjes te klein om te lezen, en in een heel breed venster vallen ze onder de rand. Dan staan de namen boven de hoofden (`leesbaar` in `camera.js`).
- **Bij de deur tekent hij je stoel, de aftelstrook en het gat voor de film al een keer, zonder dat je het ziet.** De eerste keer tekenen kost tijd. Zonder deze oefening stond het beeld in de iPad-simulator een halve seconde stil toen het licht uitging.
- **Het licht van de film** komt van een piepkleine kopie van het beeld, tien keer per seconde. Mag dat niet van de browser, dan krijgt de zaal steeds hetzelfde zachte licht.
- **Lukt de zaal niet** (oude browser, geen grafische chip), dan komt de gewone speler. Komen alleen de plaatjes niet, dan staat er 'Probeer opnieuw'.

### Waar je op moet letten

- De maten in `maten.js` en de beweging in `gordijn.js` horen bij de plaatjes. Verander je daar iets, dan past het niet meer op elkaar.
- De plaatjes staan bij de code en niet in `public/`, want die map gaat mee in elke build. De website voor test.fillem.nl krijgt de pagina met een eigen build (`tools/website.mjs`); regel 11 in `tools/check-regels.mjs` houdt hem uit de app. Haal je een plaatje op, zet dan `.webp` in het adres zelf (`laden.js`): anders neemt de build hem niet mee.
- De pagina heeft eigen beveiligingsregels: `filmCsp()` in `tools/pwa-plugin.js`.
- De server van de film moet toestaan dat onze pagina hem ophaalt (CORS). `hls.js` kan niet zonder.
- Ongeveer 3 MB downloaden voor je zit. Alle plaatjes samen zijn 5,5 MB.

## Getest

Na een wijziging: `node tools/rooktest/zaal.mjs http://localhost:5173/`. Die beleeft in een halve minuut een hele avond in Chrome ([uitleg](../../../tools/rooktest/README.md)). Het rekenwerk zit in `test/bioscoopavond-klok.test.js` en `test/bioscoopavond-zaal.test.js`.

| Waar | Wat er goed ging (24 december 2026) |
| --- | --- |
| Chrome 159 op de Mac, op de maat van een laptop en een tablet | Een hele avond, ook met echt een kwartier wachten. Later binnenkomen, wachten in een ander tabblad, alleen het toetsenbord, ondertitels, 'Verminder beweging', Nederlands en Engels. Ook als het misgaat: geen internet, plaatjes die niet komen, geen grafische chip, en een browser die het beeld wist. 60 beelden per seconde; bij het lopen en het gordijn waren er samen drie die iets later kwamen (hooguit 50 milliseconden) |
| Safari in een iPad-simulator (iOS 27.2) | Rechtop en op zijn kant, de iPad draaien, ook in volledig scherm. Ondertitels, een ander tabblad en terug, en het einde van de film terwijl hij op volledig scherm staat |
| De motor van Safari op de Mac | Een hele avond met geluid, ook via het adres dat een iPad gebruikt |

**Nog niet getest:** een echte iPad, AirPlay naar een tv, en Firefox en Edge. Volledig scherm op een laptop is alleen nagebootst; echt geprobeerd is het in de iPad-simulator.

## Wat er later nog komt

- **De tijd van onze server** in plaats van de klok van je toestel, en Terug naar het moment na een pauze (stap 3 van [het plan](../../plan-bioscoopavond.md)).
- **Je echte vrienden** op de zes stoelen. Dat kan pas als er accounts bij de avond zitten (stap 4). Bedenk dan ook wat je ziet als er geen vrienden zijn.
- **De build van de website** (stap 2). Nu is de zaal er alleen op de testserver.

## Het ontwerp

Het ontwerp waaruit Laurens koos, staat er nog als losse pagina. Je hebt het alleen nodig om te vergelijken.

```bash
cd docs/ontwerp/bioscoopzaal/pagina && python3 -m http.server 8791 --bind 127.0.0.1
```

Open `http://127.0.0.1:8791`, klik op Neem plaats en dan op 20.30. Online staan alle drie de zalen (alleen voor Laurens): [Drie paleizen](https://claude.ai/artifact/2ws2hDURZ9D6PNvtRqWxk1). De eerste ronde: [Drie bioscoopzalen](https://claude.ai/artifact/BkP3vkFi2LM95B81aK1mzt).

`maken/bronnen.txt` bevat alles waarmee de plaatjes zijn berekend, met uitleg bovenaan. Dat is alleen nodig om de zaal zelf te veranderen.
