# Prompt om verder te gaan met de website

Plak dit na `/clear` in een lege chat.

```text
Ga verder met de website van Fillem. Lees eerst docs/prompt-website.md, daar staat de stand, wat ik gekozen heb en hoe je test.

Mijn keuzes van 23 december 2026:
- Een film opent als hele pagina (A). Dat zit al in de app.
- Welkomstpagina: A, het vel postzegels.
- Alle pagina's op tablet en laptop zijn goed, behalve de Ontdek-pagina. Die kun je nog beter ontwerpen.

Doe dit, in deze volgorde:
1. Zet welkomstpagina A aan, test hem en commit lokaal.
2. Ontwerp de Ontdek-pagina opnieuw voor tablet en laptop. Op de telefoon blijft hij zoals hij is. Laat me drie echt verschillende ontwerpen zien als foto's, op een laptop en een tablet, en zeg welke jij aanraadt. Bouw de rest pas als ik gekozen heb.

Push niet, en zet niets online zonder mijn ja.
```

## Stand op 23 december 2026

- Stap 1 tot en met 6 van [plan-website.md](plan-website.md) zijn gebouwd, stap 7 is voorbereid, stap 8 (openbare filmpagina's) nog niet begonnen. Versie 13.17, branch `fase1`.
- Er staat niets online. Laurens heeft `fase1` op 23 december om 11:30 gepusht; commits van daarna staan alleen op de Mac.
- `ios/App/App.xcodeproj/project.pbxproj` staat gewijzigd in de werkmap. Dat hoort niet bij de website: laat het staan en neem het niet mee in een commit.
- De branch `controle` is van een andere sessie en niet goedgekeurd: niet samenvoegen.

## Opdracht 1: welkomstpagina A aan

- `welkom: true` in `src/flags.js`, met een nieuwe uitleg erachter. Werk ook [ontwerp/website](ontwerp/website/README.md), [plan-website.md](plan-website.md) (stap 7), [stand-van-de-code.md](stand-van-de-code.md) en [website/README.md](../website/README.md) ('De lancering') bij.
- De iOS-app begint gewoon bij inloggen. Controleer dat met `webkit/app.mjs`.
- Sommige proeven verwachten misschien nog het inlogscherm. Pas dan de proef aan, niet de app.

## Opdracht 2: Ontdek op een groot scherm

**Wat er mis is:** Ontdek is nu de kolom van de telefoon in het midden, met links en rechts niets: [laptop](ontwerp/website/foto/laptop-ontdek.webp), [tablet](ontwerp/website/foto/tablet-ontdek.webp). Laurens zei alleen dat het beter kan. Ik vat het op als het ontwerp voor tablet en laptop, want dat van de telefoon keurde hij op 22 december goed.

**Lees:** [ontwerp/ontdek/README.md](ontwerp/ontdek/README.md) (wat hij koos en waarom), [stijl.md](stijl.md) en [ontwerp/website/README.md](ontwerp/website/README.md) (hoe de andere schermen het oplossen).

**De code:** `src/features/ontdek/` (`groot.css` is nu negen regels; schermen in `straat-screen.js` en `maker-screen.js`, opmaak in `straat.css` en `maker.css`). De pagina van de maker hoort erbij.

**Blijft staan:**

- De maker van de week en de filmstraat, met de voorbeeldinhoud (`ontdekDemo`). Doel: jonge en onbekende makers en kleine filmhuizen laten zien.
- De straat begint meteen bij de foto: geen tussenkop en geen lege ruimte.
- Alleen opmaak voor een breed venster (`html.groot`, vanaf 700, 1100 en 1700). Telefoon en iOS-app blijven tot op de pixel gelijk.
- Donkerblauw, geen maatje, geen cijfers van anderen, hooguit één opvallende knop in beeld, bediening met muis en toetsenbord, en animatie uit bij verminderde beweging.
- Het werk aan echte inhoud ([plan-nieuw-ontdek.md](plan-nieuw-ontdek.md), 'Hier verder') blijft stilliggen.

## Testen

1. `npm run website` draait controle, tests, regels en de bouw.
2. Start een testserver met `npm run dev` en stop hem daarna weer. Hierna `U` = `http://localhost:5173/`.
3. Foto's met verzonnen films: `node tools/rooktest/breed.mjs U --uit=<map> --maat=laptop,tablet --alleen=ontdek,maker`. Nooit echte posters in git.
4. Proeven in `tools/rooktest/`: `breed-proef.mjs U`, `toegankelijk.mjs U`, `adressen.mjs U`, `tabbladen.mjs U`, en in de motor van Safari `webkit/app.mjs`, `webkit/adressen.mjs U` en `webkit/foto.mjs U --uit=<map>`. `website.mjs` en `webkit/app.mjs` testen de gebouwde versie, dus eerst bouwen.
5. Telefoon gelijk gebleven? `breed.mjs` met `--soort=png` en maat `telefoon`, `telefoon-klein` en `telefoon-groot`, vóór en na de wijziging, en dan `pixels.mjs`.

Bekend: 'kies-beeld', 'lijst-kiezen' en 'toevoegen' schuiven soms 2 punten tussen twee keer draaien, ook zonder wijziging. De rooktest geeft zonder TMDB-gegevens een fout bij `filter-scroll`.

Uitleg: [tools/rooktest/README.md](../tools/rooktest/README.md).

## Wacht op Laurens

Niet zelf doen, wel noemen als het aan de beurt is:

- [ ] Ja voor de functie `tmdb` opnieuw online (testproject, dan echt project). Er verandert één regel: `fillem.nl` en `test.fillem.nl` erbij, GitHub Pages eruit. Zonder dit vind je op de website geen films.
- [ ] De stappen bij Cloudflare: [website/README.md](../website/README.md), vanaf 2. Eerst het slot, dan de app.
- [ ] Ja voor het weghalen van `.github/workflows/pages.yml`.
- [ ] Server-backups kiezen vóór er testers komen: 'Testers erbij' in het plan.
- [ ] Het bericht aan TMDB sturen, en de voorwaarden laten nalezen.
- [ ] Inloggen in twee stappen bij Cloudflare en Squarespace, en automatisch verlengen.
- [ ] Akkoord op databasewijzigingen in twee stappen (stap 7 in het plan).
- [ ] De noodknop een keer proberen op het echte project.
- [ ] Mag hallo@fillem.nl bij 'Stuur je film in' op Ontdek?
- [ ] Ja om te beginnen met stap 8: schetsen en een proefversie, alleen op de Mac.

Nog niet getest: Cloudflare zelf, een echte iPhone, de simulator, Firefox, Edge en luisteren met VoiceOver.
