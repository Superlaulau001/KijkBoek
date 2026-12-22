# Plan: de nieuwe Ontdek-pagina in de app

Opgesteld 22 december 2026, na akkoord van Laurens op het ontwerp. Op dezelfde dag akkoord op dit plan en de vier voorstellen; stap 1 is gebouwd (versie 13.0).

- Ontwerp: [ontwerp/ontdek/README.md](ontwerp/ontdek/README.md) (borden `Keuze-Ontdek` en `Keuze-Maker`).
- Makers-items, koppelen aan TMDB en toestemming: [plan-ontdek.md](plan-ontdek.md). Dat blijft gelden; dit plan voegt filmhuizen, hun programma en de maker van de week toe.

## In het kort

Eerst de pagina's met voorbeeldinhoud, zodat Laurens ze op zijn iPhone kan proberen. Daarna pas de database en de echte inhoud. De oude Ontdek is op 22 december 2026 weggehaald, op verzoek van Laurens.

## Keuzes voor Laurens

| # | Vraag | Voorstel |
| --- | --- | --- |
| 1 | Mogen de verzonnen makers en filmhuizen tijdelijk in de testversie? | Ja, achter een eigen vlag `ontdekDemo`, net als bij Vrienden. `RELEASE=1 npm run regels` gaat een App Store-build tegenhouden zolang hij aan staat. |
| 2 | Waar blijft wat nu op Ontdek staat? | **Snel raten:** weg van Ontdek, het staat al onder de Top 10 op Start. **Voor jou vandaag:** naar Start, onder de andere rijen. **Net uit en binnenkort:** verdwijnt in Nederland zodra er echte inhoud is (al besloten op 11 december). **Nieuw talent:** wordt de knop "Stuur je film in", met dezelfde uitleg. |
| 3 | Wie tekent de filmhuizen? | Claude, in de stijl van de straat, naar een foto van het filmhuis. Per huis één tekening met licht aan en één met licht uit. Het filmhuis keurt hem goed. |
| 4 | De klassenfoto is één tekening van veertien mensen. Hoe doen we dat met echte makers? | Een raster van hun eigen foto's, dat elke week één gezicht groeit. Tikken werkt hetzelfde. Elke week een groepstekening overdoen is te veel werk. |

## Stappen

Elke stap eindigt met `npm test`, `npm run regels`, de rooktest (nl en en), een hogere `VERSION` en een lokale commit.

### 1. Ontdek met voorbeeldinhoud (vlag `ontdekDemo`)

- `features/ontdek` krijgt losse bestanden: `foto.js` (de foto, één keer), `straat-screen.js`, `maker-screen.js`, `agenda.js`, plus `demo/` met de inhoud en de beelden uit het ontwerp.
- De foto opent de makerpagina als venster over het hele scherm, met de tabbalk eronder. De terugknop staat op de foto en wordt verderop een balk met de naam, zoals in het ontwerp (dus niet `openScherm`). Terug brengt je op dezelfde plek in Ontdek.
- De straat: vegen, pijlen, licht aan bij het huis waar je voor staat. Een tik in de agenda rolt naar de straat.
- Alle teksten in nl en en; nieuwe kleuren (de avondlucht onder de foto) in `tokens.css`.
- De knop Kijklijst werkt in het voorbeeld alleen zolang de app open is. Verzonnen films mogen nooit in je echte gegevens komen.
- **Klaar als** Laurens het op zijn iPhone heeft geprobeerd en goed vindt.

### 2. Opruimen van de oude Ontdek

- "Voor jou vandaag" staat op Start, net boven "Je maand". De oude pagina is helemaal weg, ook "Net uit en binnenkort" en de planken voor regio US (Laurens: "die ga ik toch niet meer gebruiken"). Hij staat nog in git, tot en met commit `c54224d`.
- Is er geen inhoud, dan toont Ontdek een korte uitleg met de knop "Stuur je film in" (`insturen.js`).
- De nieuwe Ontdek is goedgekeurd zoals hij is: niet veranderen zonder dat Laurens erom vraagt.

### 3. Database, alleen lokaal (gebouwd op 22 december 2026)

Migratie 25 (`supabase/migrations/20261223110000_ontdek.sql`), 68 tests in `ontdek.test.sql`. **Nog op geen enkel project.**

| Tabel | Wat erin staat |
| --- | --- |
| `makers` | Naam, foto, leeftijd en woonplaats (allebei mag leeg), citaat, zin over de maker, link, toestemming |
| `maker_vragen` | De drie vragen met antwoord, elk een eigen rij. Gaat een antwoord over een bekende film, dan alleen het TMDB-nummer |
| `makers_items` | De films van een maker: titel, minuten, zin, beeld, link, toestemming |
| `filmhuizen` | Naam, plaats, stoelen, zin, tekening aan en uit, plek in de straat, link, toestemming |
| `vertoningen` | Filmhuis, film, datum en tijd, link naar kaartjes, "Yara is erbij" |
| `maker_weken` | De maandag waarop de week begint, en de maker |

- **Lezen** kan alleen met één functie, `ontdek()`. Die geeft de hele pagina in één keer, en alleen wat gepubliceerd is. Concepten, de datum van de toestemming en makers van komende weken krijgt niemand te zien.
- **Schrijven** kan alleen een beheerder, of Laurens in de tabeleditor van Supabase.
- **Publiceren kan pas als het af is:** een maker met foto en citaat, een film met beeld en minuten, een filmhuis met twee tekeningen, stoelen en een zin. Zonder datum van toestemming kan een rij niet bestaan.
- Teksten die de lezer ziet, hebben een nl- en een en-veld. Is er één leeg, dan staat daar de andere.
- **Gaat vanzelf:** de maker wisselt op maandag, een voorbije vertoning verdwijnt (vandaag telt nog mee) en in januari begint een nieuwe klas. Laurens kan weken vooruit klaarzetten. Staat er niets klaar, dan blijft de laatste maker staan, zonder aftellen (`week.loopt` is dan `false`).
- **Toestemming ingetrokken:** `gepubliceerd` uit, dan is alles van die maker of dat filmhuis weg. Verwijderen neemt ook films, vertoningen en weken mee.
- Anders dan eerst gepland: geen `ontdek_planken` en `ontdek_items`, want de planken hoorden bij de oude pagina. Het koppelen aan TMDB (`tmdb_id` bij een film) komt in stap 5.

### 4. De app leest de echte inhoud

- `core/gedeeld/ontdek.js` haalt alles in één keer op en bewaart de laatste stand, zodat Ontdek ook zonder internet iets toont.
- Beelden in Supabase Storage: een bucket met rechten in een nieuwe migratie (de tabellen bewaren nu al alleen het pad). Verwijder je een maker, dan moeten zijn plaatjes ook weg. Het adres daarvan komt in `img-src` in `tools/pwa-plugin.js`.
- Vlag `ontdekNieuw`. Is er geen maker of zijn er minder dan drie filmhuizen, dan zie je de korte uitleg uit stap 2.

### 5. Makers-films op je kijklijst en beoordelen

- Zoals in plan-ontdek (`mk` plus een uuid als sleutel, later koppelen aan TMDB). Dit is de lastigste stap: hij raakt de sync, en kijkbeurten staan in de database nu alleen sleutels als `m123` toe.
- Tot dit af is, staat de knop Kijklijst niet bij echte makers-films.

### 6. Uitrollen (elke keer eerst akkoord)

- `tools/rls-test.mjs` uitbreiden met de nieuwe tabellen en `ontdek()`.
- Migratie 24 (groepen) staat ook nog nergens; die gaat dan mee, want migraties gaan op volgorde.
- Eerst het testproject, dan het echte. Daarna de Security Advisor.
- `privacy.html`: naast naam en afbeelding ook foto, leeftijd, woonplaats en antwoorden van makers noemen, en de gegevens van filmhuizen.

## Wat Laurens zelf moet doen

- Makers en filmhuizen vragen, en hun **schriftelijke toestemming** bewaren. Om te starten: één maker en drie filmhuizen.
- Per maker een staande foto van minstens 1170 bij 1740 pixels, met rust bovenin en onderin, want daar staat tekst.
- Het programma van de filmhuizen en nieuwe makers invoeren, eerst in de tabeleditor van Supabase. Dit handwerk blijft terugkomen. Een beheerpagina in de app kan het later makkelijker maken.
- Een mailadres kiezen voor "Stuur je film in". Tot die tijd zegt de knop dat insturen binnenkort kan.

## Regels die blijven

Eén beeld per film en geen video, geen verdienlinks ("Kaartjes" gaat gewoon naar de site van het filmhuis), geen TMDB-teksten of -posters in deze tabellen, en niets online zonder toestemming.

## Stand

- [x] 1 Voorbeeldversie (13.0), goedgekeurd door Laurens op 22 december 2026
- [x] 2 Oude Ontdek weggehaald, "Voor jou vandaag" op Start (13.1)
- [x] 3 Database, lokaal gebouwd en getest op 22 december 2026 (migratie 25, nog op geen enkel project)
- [ ] 4 Echte inhoud lezen
- [ ] 5 Kijklijst en cijfers voor makers-films
- [ ] 6 Uitrollen
