# Ontdek: ontwerp A en B samenvoegen

Gemaakt op 22 december 2026 als startpunt voor een nieuwe chat. De opdracht om te plakken staat in [prompt-ontdek.md](../../prompt-ontdek.md).

## Wat Laurens koos

Uit vijf schetsen (A tot en met E) koos hij een combinatie van **A Maker van de week** en **B De filmstraat**:

1. Bovenaan Ontdek staat de foto van de maker van de week, **even groot als bij A**.
2. Tik je op die foto, dan opent de **hele pagina** die nu "A Maker van de week" is.
3. Direct onder de foto begint **de hele pagina B**, op dezelfde pagina. Je ziet dus eerst de foto en rolt zo de filmstraat in.

Doel en sfeer van Ontdek: jonge en onbekende filmmakers en onbekendere filmhuizen promoten.

## Stand

- [x] 1. De combinatie als schets op het canvas (22 december 2026, rij "Ontdek, A en B samen" bij Al gekozen)
- [x] 2. Akkoord van Laurens (22 december 2026)
- [ ] 3. Plan en bouw in de app: het plan staat in [plan-nieuw-ontdek.md](../../plan-nieuw-ontdek.md), stap 1 daarvan (voorbeeldversie) staat in de app
- [x] 4. Tablet en laptop (de website): een eigen ontwerp, 'de avond valt', gekozen op 23 december 2026 en in de app sinds 13.20. Alles daarover staat in [website/README.md](../website/README.md#ontdek-a). Het portret staat er scherper in: `m-omslag-groot`, uit `teken/render.mjs`

## Nieuwe richting: alleen filmmakers (23 december 2026)

Laurens vond dat de filmstraat de nadruk te veel op de filmhuizen legde. Ontdek is vooral voor jonge filmmakers. Zijn wensen:

- Bovenaan de maker van de week met alleen een foto om op te tikken, zoals nu.
- Daaronder meerdere, verschillende filmmakers met hun project(en).
- Voor nu geen filmhuizen in de app.
- 'De klas van 2026' wordt 'wie aan de film heeft meegewerkt', en mag in elk ontwerp.

**Ronde 2** (`bouw/1.mjs` tot en met `5.mjs`) viel af: daar stond alleen Yara op. **Ronde 3** staat op het canvas (https://claude.ai/artifact/TjJF9sCqy3hD2zdqQ5uvKt#page-ontdek3). **Laurens koos op 23 december 2026 `Makers-1`, Kleurbanen**, ook voor de website. In de app sinds 13.23:

| Bord | Bron | Wat er onder de foto staat |
| --- | --- | --- |
| `Makers-1` Kleurbanen | `r1.mjs` | Elke maker een baan over de hele breedte in een eigen kleur; een tik klapt hem open |
| `Makers-2` De flat | `r2.mjs` | Een flat met op elke verdieping één maker en de crew aan het werk; tik op iemand om te zien wie het is |
| `Makers-3` Filmstroken | `r3.mjs` | Per maker een strook die je opzij schuift: portret, film, crew en de films waar die maker aan meehielp |
| `Makers-4` De groepsfoto's | `r4.mjs` | Van elke film een groepsfoto van de crew, met gezichten om op te tikken |
| `Makers-5` De line-up | `r5.mjs` | Grote namen onder elkaar, zoals op een festivalposter |
| `Makers-Yara` | `r6.mjs` | Na een tik op de foto: de pagina van de maker zonder filmhuis, met de crew in plaats van de klas |

De veertien makers, hun films en wie waaraan meewerkte staan in `bouw/meer.mjs`; de tekeningen in `teken/crew.mjs`, `films2.mjs` en `flat.mjs`. Bouwen: `node bouw/bouw.mjs r1 r2 r3 r4 r5 r6`. Nakijken: `keur.mjs Makers-1`, met `BREED=360,390` ervoor als één keer te lang duurt. Op het canvas: `canvas3.mjs`. Alles is alleen voor de telefoon getekend; de indeling voor tablet en laptop is meteen in de app gemaakt, zie [website/README.md](../website/README.md#kleurbanen).

**Zo zit het in de app** (`src/features/ontdek/`): `makers.js` tekent de banen, `banen.js` onthoudt welke open staan, `crew.js` tekent de crewfoto of de hoofden, en `banen.css` doet de opmaak. De inhoud staat in `demo/demo.json` en `demo/crew.json`. De dertien kleuren zijn `--baan-1` tot en met `--baan-13` in `tokens.css`; een test meet of de tekst erop leesbaar is. Een maker krijgt de kleur van zijn plek in de rij, dus bij echte makers gaat dat vanzelf. Heeft een maker geen uitgeknipt portret, dan vult de gewone foto de helft van de baan.

**Met echte foto's (13.26, 24 december 2026).** In de testversie staan nu bekende regisseurs, zodat Laurens ziet hoe de pagina met echte foto's wordt. Zo'n foto is niet uitgeknipt en heeft een eigen achtergrond. Daarom:

- vult de foto de helft van de baan en loopt hij over in de kleur van die baan. De naam begint er altijd naast;
- staan er in een open baan films om opzij te schuiven, op de plek van het citaat en de crew;
- ligt de schaduw achter 'Maker van de week' op een groot scherm links en rechts, en niet over het gezicht.

**Voor echte makers nodig:** een portret, één beeld uit de film, een groepsfoto met wie waar staat, en een paar antwoorden. De flat kan dat niet vanzelf vullen: echte gezichten tekenen gaat niet automatisch.

## Zo is stap 1 gemaakt

`bouw/ontdek.mjs` en `bouw/maker.mjs` leiden hun bord af van B en A. De foto staat één keer, in `bouw/foto.mjs`. Verandert er iets in A of B waardoor een stuk niet meer past, dan stopt de bouw met een melding.

Door Claude ingevuld, en met het ontwerp goedgekeurd:

- **Overgang:** onderaan de foto wordt het avond (oranje, paars, donkerblauw), in precies de kleur van de lucht boven de straat.
- **Pijltje** achter "Maker van de week", zodat je ziet dat je op de foto kunt tikken.
- **Terug** op Maker: een ronde knop linksboven. Rolt de naam onder de rand, dan wordt het een balk met de naam erin. De Ontdek-tab gaat ook terug.
- **Agenda:** een tik gaat naar de straat, niet naar de foto.

De Ontdek-tab op de andere gekozen borden (Start, Film en zo) doet nog niets; die borden zijn niet aangepast.

## Stap 1: de schets

Twee borden:

| Bestand | Wat |
| --- | --- |
| `Keuze-Ontdek` | Foto uit A, daaronder heel B |
| `Keuze-Maker` | Heel A, met bovenaan een knop terug naar `Keuze-Ontdek` |

Zo zien A en B er nu uit: `voorbeeld/a.png` en `voorbeeld/b.png` (lange pagina's, in stukken naast elkaar). De bron is `bouw/a.mjs` en `bouw/b.mjs`; samen 14 KB, lees ze allebei helemaal.

**Aanpak.** Maak `bouw/ontdek.mjs` en `bouw/maker.mjs` met dezelfde vorm als `a.mjs` (`{ naam, titel, extra, html(), logica() }`, met als `naam` `Keuze-Ontdek` en `Keuze-Maker`). Haal de foto uit A naar één gedeelde functie, zodat hij op beide borden gelijk is. Laat `a.mjs` en `b.mjs` zelf staan: die horen bij de vijf schetsen.

**Let hierop:**

- De foto is het `<section>` met `aspect-ratio:390/580` bovenin A: 580 hoog op 390 breed, met "Maker van de week", "nog 5 dagen" en de grote naam erop.
- De hele foto is één link: `link('Keuze-Maker', …)`. Geen knop in die link.
- In B springt een tik in de agenda naar boven met `window.scrollTo({ top: 0 })` (in `naar()`). Met de foto erboven moet dat **naar de straat** zijn, anders kom je bij de foto uit.
- A en B hebben allebei een `<h1>`. Op Ontdek mag er maar één zijn.
- Beide gebruiken `state.lijst` voor de kijklijst. `KIJKLOGICA` hoort maar één keer in de klasse.
- De straat begint nu bij De Fuik (`START = 1`). Dat past goed: Yara van de foto draait in De Wasserette, het huis ernaast.
- De overgang van de oranje foto naar de donkerblauwe lucht moet er bedoeld uitzien. Laurens wil dat de straat **gelijk** na de foto begint, dus geen tussenkop en geen lege ruimte.

## Bouwen en nakijken

Vanuit de hoofdmap van het project. Alles draait zonder extra pakketten; alleen Google Chrome is nodig.

```bash
node docs/ontwerp/ontdek/bouw/bouw.mjs ontdek maker
```

Dat maakt `project/<naam>.dc.html` (voor het canvas), `proef/<naam>.html` (om lokaal te openen), `foto/<naam>.png` en `maat/<naam>.txt` (de hoogte).

| Script in `bouw/` | Wat |
| --- | --- |
| `snij.mjs Keuze-Ontdek 1100` | Knipt een lange foto in stukken: `foto/Keuze-Ontdek-stuk.png` |
| `keur.mjs Keuze-Ontdek` | Overloop, contrast, tikvlakken en tekst buiten zijn vak, op vier breedtes. |
| `standen.mjs Keuze-Ontdek` | Foto's na echt tikken en vegen; meldt per stap op welke pagina en bij welk filmhuis je staat. |
| `maten.mjs`, `opbeeld.mjs` | Kleine en grote iPhone; contrast van tekst op een tekening. Allebei met namen erachter, bijvoorbeeld `Keuze-Ontdek Keuze-Maker`. |
| `canvas.mjs <live canvas.json>` | Zet beide borden als eigen rij onder "Al gekozen" en stopt als er iets anders zou veranderen |

`keur.mjs` meldt bij A altijd: contrast 2,32 en "afgeknipt" bij de grote naam, en een knop op twee regels op 360 breed. Bij `Keuze-Ontdek` en `Keuze-Maker` meldt hij ook contrast 1,00 bij "Maker van de week" en "nog 5 dagen" (hij ziet het kleurverloop achter de foto niet; `opbeeld.mjs` meet 8,3) en "past niet in knop" bij de naam. Dat klopt niet of telt niet: de naam staat op de blauwe jas (gemeten 3,6 of beter) en de app is er alleen voor iPhone, vanaf 375 breed.

De beelden in `beeld/` staan al op het canvas; `bouw/nieuw.json` koppelt namen aan adressen. Nieuwe beelden: tekenen in `teken/`, `node …/teken/render.mjs <naam>`, uploaden, en het adres in `nieuw.json` zetten. Draai `render.mjs` gerust in delen tegelijk.

Ontbreekt `proef/support.js` (staat niet in git)? Dat is `artifact-type/dc-runtime.js` van het canvas.

## Op het canvas zetten

Canvas: "Vier ontwerpen voor de film-app", `d8757872-c74a-4b6b-be92-e458b0f41b7b`, https://claude.ai/artifact/TjJF9sCqy3hD2zdqQ5uvKt

1. Lees `SKILL.md` van het canvas en roep `list_files` aan (nodig vóór `publish_files`).
2. Haal vlak voor het verzenden `project/canvas.json` op met `read_file` en `paths`. Geef dat pad aan `canvas.mjs`.
3. Verstuur met `publish_files`, `mode: "patch"`: de twee borden en `canvas.json`, met de nieuwste `base_version`.
4. Lees ze terug en vergelijk met `cmp`.
5. Geef Laurens de link met `#page-gekozen` erachter. Zeg "bijgewerkt", niet "gepubliceerd".

De ingebouwde browser is niet ingelogd bij claude.ai. Lokaal testen is genoeg: `support.js` is dezelfde motor.

## Stap 3: bouwen in de app

Uitgewerkt in [plan-nieuw-ontdek.md](../../plan-nieuw-ontdek.md). Dit waren de aandachtspunten:

- **Wat er nu op Ontdek staat en niet in het ontwerp:** snel raten, "Voor jou" (dagelijkse top 10), "Net uit en binnenkort" en "Nieuw talent". Vraag Laurens of die verhuizen of verdwijnen.
- **Waar de inhoud vandaan komt.** [plan-ontdek.md](../../plan-ontdek.md) heeft al tabellen voor makers-items, maar nog niets voor filmhuizen, hun programma en de maker van de week.
- **Regels die blijven:** één beeld per film en geen video, pas online na schriftelijke toestemming, geen verdienlinks ("Kaartjes" gaat gewoon naar de site van het filmhuis), nl en en.
- **Privacy:** foto, leeftijd en woonplaats van een maker zijn persoonsgegevens; `privacy.html` moet mee.
- **Tekeningen:** elk filmhuis in de straat heeft een eigen tekening nodig (licht aan en uit), zie `teken/straat.mjs`.
- Alle makers, films en filmhuizen in de schets zijn verzonnen en mogen niet in de echte app.
