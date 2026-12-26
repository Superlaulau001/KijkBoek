# De leden van een groep: ontwerp en keuzes

Gekozen door Laurens op 26 december 2026, uit [drie ontwerpen](https://claude.ai/artifact/V9i9MtKrQHX2vUUuTvTauR): ontwerp A, 'Een eigen pagina voor de leden'. In de app sinds 13.36. In het voorbeeld met verzonnen groepen kun je alles proberen. In echte groepen werkt het ook, zodra `flags.groepen` aan gaat.

## Waarvoor

- Een beheerder kan iemand uit de groep halen, en een ander ook beheerder maken.
- Iemand vinden lukt ook in een groep van 250 mensen.

## Foto's uit de app, met verzonnen mensen

| De leden | Een tik op Sara | Uit de groep halen |
| --- | --- | --- |
| ![De ledenpagina](foto/1-leden.webp) | ![Het kleine venster van Sara, met drie knoppen](foto/2-lid.webp) | ![De uitleg voor het weghalen](foto/3-weg.webp) |

| Beheerder maken | Je bent eruit gehaald |
| --- | --- |
| ![De uitleg voor het beheerder maken](foto/4-beheerder.webp) | ![Je zit niet meer in deze groep](foto/5-eruit.webp) |

Op een laptop:

![De uitleg voor het weghalen, op een laptop](foto/6-laptop.webp)

## Hoe het werkt

**De ledenpagina** open je met 'Leden' in het menu van de groep. Iedereen in de groep kan hem bekijken. Jij staat bovenaan, dan de andere beheerders, en daarna iedereen op naam. Vanaf 21 mensen staan er letters tussen en kun je zoeken, op naam en op gebruikersnaam.

**Een tik op iemand** opent voor een beheerder een klein venster met drie knoppen: 'Profiel bekijken', 'Beheerder maken' en 'Uit de groep halen'. Ben je geen beheerder, dan ga je meteen naar het profiel. In het voorbeeld hebben alleen je vrienden een profiel.

**Weghalen en beheerder maken vragen een tweede tik.** Je leest eerst wat er gebeurt. Twee tikken vlak na elkaar tellen als één, zodat je niemand per ongeluk weghaalt.

**Daarna klopt alles meteen:** de lijst, het aantal, de zaal en de regel onder de naam van de groep. De app wacht daarvoor tot de server ja zegt. Is er geen internet, dan zegt de app dat, blijft het venster staan en is er niets half gedaan.

**Wie eruit gehaald is**, krijgt geen bericht. De groep is weg uit Chat en Groepen. Stond hij nog open, dan staat er 'Je zit niet meer in deze groep.' Dit zie je alleen in echte groepen, want uit een verzonnen groep haalt niemand jou weg.

## Gekozen tijdens het bouwen (door Claude, Laurens mag ze omdraaien)

- **Een beheerder kan ieder ander lid eruit halen**, ook een andere beheerder en wie de groep maakte. Zo werkte de server al. Daarom staat er bij 'Beheerder maken' dat diegene mensen uit de groep kan halen, 'ook jou'.
- **Je ziet niet wie iemand eruit haalde.** Niemand in de groep krijgt er een bericht van.
- **Het zoekveld blijft staan** als er door het weghalen nog maar 20 mensen over zijn. Anders verspringt de lijst terwijl je bezig bent.

## Nog niet

De server kan dit nog niet. Het staat in [later.md](../../later.md).

- Een beheerder weer gewoon lid maken.
- Iemand buiten de groep houden: een vriend die in de groep zit, kan diegene meteen weer toevoegen.

## Waar het in de code zit

In `src/features/groepen/`:

| Bestand | Wat |
| --- | --- |
| `leden-screen.js`, `leden.css` | De ledenpagina en het kleine venster |
| `leden-actions.js` | Wat een tik doet, en waar je daarna verdergaat |
| `leden.js` | In welke volgorde iedereen staat |
| `weg-screen.js` | Wat je ziet als je niet meer in de groep zit (in de chat doet `chat/gesprek-screen.js` dat) |
| `echt-bron.js` | `haalWeg` en `maakBeheerder` in echte groepen. Voor het voorbeeld staan ze in `vrienden/demo/bron.js` |

Getest in `test/groep-leden.test.js` (het voorbeeld), en in `test/groep-leden-echt.test.js` en `test/echt-groepen.test.js` (echte groepen). Nieuwe foto's maak je met `tools/rooktest/breed.mjs` en `--alleen=groep-leden,groep-lid,groep-lid-weg,groep-lid-beheerder`.
