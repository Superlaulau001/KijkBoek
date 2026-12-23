# WebKit-proef (grote bibliotheken)

Meet hoe de app zich houdt met duizenden films, in dezelfde engine als de iOS-app (WKWebView), maar dan op de Mac. Zo zie je of
scrollen, importeren en het binnenkomen van filmgegevens vloeiend blijven, en of posters nooit leeg blijven of knipperen.

Er gaat niets naar buiten: `nepserver.js` beantwoordt elk verzoek naar Supabase (inloggen, sync, functie `tmdb`), TMDB en de
posterserver met verzonnen gegevens. De pagina denkt dat hij in de iOS-app draait en ingelogd is.

## Eenmalig bouwen

```bash
swiftc tools/rooktest/webkit/wkprobeer.swift -o /tmp/wkprobeer
```

(Het gebouwde programma hoort niet in git.)

## Gebruiken

1. Testgegevens maken. Ze komen in `backups/` en gaan nooit in git; `npm run regels` ruimt ze na 180 dagen vanzelf op.

   ```bash
   node tools/rooktest/groot.mjs 3000
   ```

   Je krijgt dan een backup (`backups/rooktest-groot-3000.json`) en een Letterboxd-export (`backups/rooktest-groot-3000-letterboxd.json`).
2. Start de dev-server met `npm run telefoon` (poort 5173).
3. Kies een scenario en draai het:

   ```bash
   node tools/rooktest/webkit/stappen.mjs groot > /tmp/stappen.json
   /tmp/wkprobeer http://localhost:5173/ tools/rooktest/webkit/nepserver.js /tmp/stappen.json backups/rooktest-groot-3000.json > /tmp/uit.json
   ```

   Het laatste argument is het bestand dat de stappen gebruiken (de backup, of voor `lb` en `pauze` de Letterboxd-export). Elke stap
   schrijft zijn uitkomst ook meteen naar stderr, zodat je de voortgang ziet. Na 280 seconden stopt de proef met `{"fout":"TIMEOUT"}`.
   Voor langere scenario's (`groot`, `lb`, `pauze`) zet je er bijvoorbeeld `WK_TIMEOUT=900` voor.

De scenario's staan bovenaan `stappen.mjs`:

| Scenario | Wat het meet |
| --- | --- |
| `groot` | Import, tabs, Cijfers doorscrollen, logboek, lijst van 1500 en kijklijst |
| `venster` | Lege plekken tijdens het scrollen |
| `knipper` | Knipperende posters terwijl gegevens binnenkomen |
| `lb` | Letterboxd-import |
| `zaal` | Rollen door de zaal van een groep (voorbeeldgroep Filmclub): hoe lang een beeldje duurt, en of het verkleinen naar het doek toe aan staat |
| `pauze` | De import bij een storing (server weg, toestel offline) |
| `sync` | De sync met een grote bibliotheek: versturen na de import, de koude start, en vijf keer een cijfer aanpassen (haperingen, en hoeveel records elke ronde van IndexedDB leest: `recordsGelezen`) |
| `opstart` | De eerste 30 seconden na het openen, terwijl je meteen tikt en typt: de opstartmeting van de app (`flags.meten`, zie `core/meting`) met haperingen en het werk dat toen liep, en per tik hoe laat de app eraan toekwam (`tikken`: `teLaat`, `totBeeld`) |

## Twee tabbladen in de motor van Safari

```bash
node tools/rooktest/webkit/twee.mjs http://localhost:5173/
```

Dit opent twee pagina's die dezelfde opslag delen, zoals twee tabbladen in Safari, en kijkt of ze niets van elkaar kwijtraken en elkaar
bijwerken. Het duurt ongeveer 15 seconden en bouwt het programma (`twee.swift`) zelf; daar is Xcode voor nodig. Alle situaties, ook met een
account en een telefoon, staan in `../tabbladen.mjs` (Chrome).

`adressen.mjs` werkt net zo, en kijkt naar de adressen en de terugknop (alle situaties: `../adressen.mjs`). `bezoek.mjs` ook, voor rondkijken zonder
account (alle situaties: `../bezoek.mjs`). Het gedeelde deel staat in `draai.mjs`.

`foto.mjs` (met `foto.swift`) maakt foto's van alle schermen; uitleg in de [rooktest](../README.md). Hij zet een doorgeefluik voor de dev-server, dat Supabase en de
posters nabootst. Daarom gaat er niets naar buiten.

## Uitkomsten lezen

- `vast` geeft aan hoe lang de pagina vastzat. Elke 20 ms tikt er een klok; een tik die meer dan 50 ms te laat komt, is een hapering.
  `boven100` en `boven250` tellen de haperingen die je echt voelt.
- `p` zegt hoeveel posters er in de pagina staan en hoeveel daarvan in beeld zijn en geladen.
- `dom` is het aantal elementen in de pagina. Hoe minder, hoe sneller en zuiniger.

## Let op

- Pas tijdens een meting niets aan in `src/`. Vite herlaadt dan de pagina en de stap breekt af met de melding "Completion handler …
  no longer reachable".
- Het venster staat buiten beeld. macOS remt zulke vensters normaal af (App Nap en trage timers), en dat geeft nep-haperingen van
  ongeveer 1 seconde. `wkprobeer.swift` zet dat uit; haal die regels dus niet weg.
- De Mac is sneller dan een iPhone. Vergelijk metingen daarom met elkaar (voor en na een wijziging), niet met de telefoon. Echt
  voelen doe je op de iPhone (`npm run ios`).
