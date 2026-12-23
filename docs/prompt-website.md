# Prompt om verder te gaan met de website

Plak dit na `/clear` in een lege chat.

```text
Ga verder met de website van Fillem. Lees eerst docs/prompt-website.md, daar staat de stand, wat ik gekozen heb en hoe je test.

Wat ik nu wil: … (vul in).

Push niet, en zet niets online zonder mijn ja.
```

Bijvoorbeeld: iets veranderen aan Ontdek op een laptop, het testadres online zetten achter het slot, of beginnen met de openbare filmpagina's (stap 8).

## Stand op 23 december 2026

- **De foto bovenaan Profiel** is groter sinds 13.21, op verzoek van Laurens: hij loopt door tot de streep onder de knoppen, alleen op een tablet en een laptop. Laurens kijkt nog of het zo goed is. Foto's: [ontwerp/website/README.md](ontwerp/website/README.md#profiel).
- Stap 1 tot en met 6 van [plan-website.md](plan-website.md) zijn gebouwd, stap 7 is voorbereid, stap 8 (openbare filmpagina's) nog niet begonnen. Versie 13.21, branch `fase1`.
- De welkomstpagina (A) staat aan sinds 13.18.
- **Ontdek op een tablet en een laptop** heeft een eigen ontwerp sinds 13.20: A, 'de avond valt', gekozen door Laurens. Goedgekeurd door Laurens in de app. Foto's: [ontwerp/website/README.md](ontwerp/website/README.md#ontdek).
- **Rondkijken zonder account** is gebouwd (13.19), op verzoek van Laurens: alles bekijken mag, behalve je profiel en de sociale functies. Dat werkt op de testserver; in een gebouwde website blijft het dicht tot TMDB schriftelijk ja zegt. Wat vrij is en wat er nog nodig is: [plan-website.md](plan-website.md#rondkijken-zonder-account).
- Bekijken kan dus zonder in te loggen: `npm run dev`, en dan `http://localhost:5173/ontdek`.
- Gekozen op 23 december 2026: een film opent als hele pagina (A), welkomstpagina A, Ontdek A, en alle andere schermen op tablet en laptop zijn goed.
- Er staat niets online. Laurens heeft `fase1` op 23 december om 11:30 gepusht; commits van daarna staan alleen op de Mac.
- `ios/App/App.xcodeproj/project.pbxproj` staat gewijzigd in de werkmap. Dat hoort niet bij de website: laat het staan en neem het niet mee in een commit.
- De branch `controle` is van een andere sessie en niet goedgekeurd: niet samenvoegen.

## De welkomstpagina

- `welkom: true` in `src/flags.js`. Uit is de noodrem: dan begint de website weer bij het inlogscherm.
- De iOS-app begint gewoon bij inloggen; `webkit/app.mjs` controleert dat.
- Een proef die het inlogscherm nodig heeft, gaat er vanaf de welkomstpagina heen (`NAAR_INLOGGEN` in `tabbladen-chrome.mjs`).

## Ontdek op een groot scherm

**Waarom:** Laurens vond dat het beter kon. Het was de kolom van de telefoon in het midden, met links en rechts niets. Uit drie ontwerpen koos Laurens A; [hier](ontwerp/website/README.md#ontdek-a) staat ook wat er in de app beter is dan in het ontwerp.

**De code:** `src/features/ontdek/`. De opmaak staat in `groot.css`, het titelbeeld in `foto.js`, en waar je in de straat staat in `straat-stand.js` (rekenwerk in `agenda.js`). De pagina van de maker (`maker-screen.js`) gebruikt hetzelfde titelbeeld.

**Blijft staan:**

- De maker van de week en de filmstraat, met de voorbeeldinhoud (`ontdekDemo`). Doel: jonge en onbekende makers en kleine filmhuizen laten zien.
- De straat begint meteen bij de foto: geen tussenkop en geen lege ruimte.
- Alleen op een breed venster (`html.groot`, vanaf 700, 1100 en 1700). Telefoon en iOS-app blijven tot op de pixel gelijk; het grote portret laadt daar niet.
- Donkerblauw, geen maatje, geen cijfers van anderen, hooguit één opvallende knop in beeld, bediening met muis en toetsenbord, en animatie uit bij verminderde beweging.
- Geen handwerk per week: een echte foto wordt niet uitgeknipt, de app vult de ruimte ernaast zelf.
- Het werk aan echte inhoud ([plan-nieuw-ontdek.md](plan-nieuw-ontdek.md), 'Hier verder') blijft stilliggen.

**De proefbestanden** van A, B en C zijn weg, met akkoord van Laurens. Ze staan nog in de git-geschiedenis, in commit `8eff30c`.

## Testen

1. `npm run website` draait controle, tests, regels en de bouw.
2. Start een testserver met `npm run dev` en stop hem daarna weer. Hierna `U` = `http://localhost:5173/`.
3. Foto's met verzonnen films: `node tools/rooktest/breed.mjs U --uit=<map> --maat=laptop,tablet --alleen=ontdek,maker`. Nooit echte posters in git.
4. Proeven in `tools/rooktest/`: `breed-proef.mjs U`, `titelbeeld.mjs U` (Ontdek), `toegankelijk.mjs U`, `adressen.mjs U`, `tabbladen.mjs U`, `bezoek.mjs U` (zonder account), en in de motor van Safari `webkit/app.mjs`, `webkit/adressen.mjs U`, `webkit/bezoek.mjs U` en `webkit/foto.mjs U --uit=<map>`. `website.mjs` en `webkit/app.mjs` testen de gebouwde versie, dus eerst bouwen.
5. Telefoon gelijk gebleven? `breed.mjs` met `--soort=png` en maat `telefoon`, `telefoon-klein` en `telefoon-groot`, vóór en na de wijziging, en dan `pixels.mjs`.

Bekend: 'kies-beeld', 'lijst-kiezen' en 'toevoegen' schuiven soms 2 punten tussen twee keer draaien, ook zonder wijziging. De rooktest geeft zonder TMDB-gegevens een fout bij `filter-scroll`.

Uitleg: [tools/rooktest/README.md](../tools/rooktest/README.md).

## Wacht op Laurens

Niet zelf doen, wel noemen als het aan de beurt is:

- [ ] Ja voor de functie `tmdb` opnieuw online (testproject, dan echt project). Er verandert één regel: `fillem.nl` en `test.fillem.nl` erbij, GitHub Pages eruit. Zonder dit vind je op de website geen films.
- [ ] De stappen bij Cloudflare: [website/README.md](../website/README.md), vanaf 2. Eerst het slot, dan de app.
- [ ] Ja voor het weghalen van `.github/workflows/pages.yml`.
- [ ] Server-backups kiezen vóór er testers komen: 'Testers erbij' in het plan.
- [ ] Het bericht aan TMDB sturen (vraag 2 gaat sinds 23 december over rondkijken zonder account), en de voorwaarden laten nalezen.
- [ ] Zegt TMDB ja: akkoord om de functie `tmdb` ook voor bezoekers open te zetten, met een limiet per internetadres.
- [ ] Inloggen in twee stappen bij Cloudflare en Squarespace, en automatisch verlengen.
- [ ] Akkoord op databasewijzigingen in twee stappen (stap 7 in het plan).
- [ ] De noodknop een keer proberen op het echte project.
- [ ] Mag hallo@fillem.nl bij 'Stuur je film in' op Ontdek?
- [ ] Ja om te beginnen met stap 8: schetsen en een proefversie, alleen op de Mac.

Nog niet getest: Cloudflare zelf, een echte iPhone en iPad, de simulator, Firefox, Edge en luisteren met VoiceOver.
