# Vrienden: gedeelde vormen (stap 7 tot en met 11)

Eén afspraak voor alle schermen van Vrienden, zodat de voorbeeldversie en de echte versie dezelfde tekenfuncties gebruiken.

## Eén bron, twee uitvoeringen

`src/features/vrienden/bron.js` kiest: `bron()` geeft de echte bron als `echtAan()` waar is, anders de demo. Een scherm vraagt alleen aan `bron()` en weet niet welke het is.

- **Demo** (`src/features/vrienden/demo/`): leest `demo.json` (kopie van `docs/ontwerp/demo.json`) en je eigen films. Alles wat je doet, een bericht, een stem, een nieuwe groep, staat alleen in het geheugen en is weg na opnieuw openen. Er gaat niets naar de server en er wordt niets bewaard.
- **Echt** (`echt-bron.js`, stap 10): zet `core/gedeeld` om naar dezelfde vormen.

| Vraag | Geeft |
| --- | --- |
| `activiteiten()` | `{ stand, items: [Activiteit], meer, laadtMeer, fout }` |
| `gesprekken()` | `{ stand, lijst: [GesprekRij], fout }` |
| `toegang()` | `{ stand, fout }`: kun je bij Vrienden? `ok`, `laden`, `fout`, of `geen-profiel` als je nog geen gebruikersnaam hebt. In de demo altijd `ok` |
| `verzoeken()` | `[Persoon]` die vriend willen worden |
| `verstuurd()` | `[Persoon]` die jij vroeg en die nog niet antwoordden |
| `anderen()` | `{ stand, lijst: [Persoon], fout }`: wie er bij je zoekwoord hoort en nog geen vriend is. `stand` is `leeg` (nog geen drie letters), `bezig`, `ok` of `fout`. Ook bij `bezig` kan er al iemand in `lijst` staan: wie van de vorige uitkomst nog past, blijft staan |
| `vrienden()` | `{ stand, lijst: [Persoon] }` op naam |
| `gesprek(id)` | `{ stand, info: GesprekRij, kanSturen, berichten: [Bericht], meer, laadtMeer, fout, dicht, eruit }` (`dicht`: de naam van de quizgroep, als die net sloot; `eruit`: je zit niet meer in deze groep, en `info` is dan wat je er het laatst van wist) |
| `samen(persoonId)` | `{ stand, persoon, sinds, ander: [film], kijklijst: [filmId] of null, lijsten: [Lijst], reviews, fout, laadt }` (lijsten: de nieuwste eerst; `laadt`: er is al iets, en er komt een verse versie aan) |
| `lijstBekend(lijstId)` | De `Lijst` die je net in Activiteiten of in een groep zag, of `null`. Zo staat het affiche er al terwijl de rest nog laadt. Alleen in de echte bron |
| `groepen()` | `{ stand, lijst: [Groep] }` |
| `groep(id)` | `{ stand, groep: Groep, zaal: [Stoel], items: [Activiteit], meer, was, itemsMis }` (`was`: de groep waar je net nog in zat, alleen als `stand` `weg` is. `itemsMis`: de activiteit ophalen lukte nog nooit: `laden` of de soort fout; alleen als dat zo is) |
| `overFilm(filmId)` | `[Activiteit]` van vrienden, voor het filmscherm |

`stand` is `laden`, `ok`, `fout` of `weg`. Doen: `zoekMensen(q)` (begin van de gebruikersnaam, vanaf drie letters; leeg wist de uitkomst; het antwoord komt in `anderen()`), `vraag(persoonId)`, `intrekken(persoonId)`, `stuur(gesprekId, { tekst, filmId })`, `gelezen(gesprekId)`, `openMet(persoonId)` (geeft het gesprek-id), `accepteer`, `weiger`, `stem(gesprekId, berichtId, filmId)`, `maakGroep({ naam, leden })`, `voegToe(groepId, ids)`, `haalWeg(groepId, persoonId)`, `maakBeheerder(groepId, persoonId)`, `demp`, `verlaat`. Alles wat doen is, geeft `{ ok }` of `{ fout }`. Na elke verandering roept de bron `opWijziging` aan; de tab en het open venster tekenen dan alleen hun eigen stuk opnieuw.

## Vormen

```
Persoon    { id, naam, gebruikersnaam, jij, vriend, prive, goud, status, beheerder }   (beheerder: alleen bij de leden van een groep;
             status: 'binnen' = diegene vroeg jou, 'verstuurd' = jij vroeg diegene, 'vrienden', of niets)
Activiteit { id, soort: 'gezien'|'wilZien'|'lijst', wie: Persoon, moment,
             filmId, custom, titel, r, citaat, lijst: Lijst }
Lijst      { id, naam, aantal, items: [{ id, custom, titel }], films: [filmId], volg }   (items: de films die we ervan kennen, in Activiteiten
             alleen de eerste vier, en de nieuwste vooraan; films: wat iedereen kan openen van die eerste vier, daar komt het beeld van
             het affiche uit; volg: de volgorde die hij koos, alleen in `samen`. lijst-logic.js zet de films daarmee op volgorde)
GesprekRij { id, soort: 'twee'|'groep'|'quiz'|'fillem', met: Persoon, groep: Groep, moment, ongelezen, las, gedempt,
             laatste: { van: Persoon, tekst, filmId, stem, kaart, verwijderd, verborgen },
             mislukt: Bericht|null (je laatste bericht hier dat niet verstuurd is; kwam er van een nieuw gesprek nog niets aan, dan staat die rij alleen op dit toestel),
             quiz: { id, genre, maandag, openOp, sluitOp } }   (bij de quizgroep en bij Fillem)
Bericht    { id, nr, van: Persoon, tekst, filmId, stem, kaart, moment, status, fout, verwijderd, verborgen }
Stem       { vraag, opties: [{ filmId, stemmen: [Persoon] }] }
Groep      { id, naam, leden: [Persoon], beheerder, laatste: Activiteit, ongelezen, gedempt }
Stoel      { wie: Persoon, film: Activiteit | null, prive, mis }   // mis: de zaal ophalen lukte nog nooit, dus of iemand iets logde weten we niet: 'laden' of de soort fout; alleen als dat zo is
```

- `moment` is altijd een tijd in milliseconden. `r` is 10 tot 100.
- `nr` is het volgnummer van een bericht in zijn gesprek (`null` zolang het nog niet verstuurd is), en `las` het nummer tot waar je dat gesprek las. Daar komt de streep 'nieuw'.
- `Persoon.id` is in de demo `demo-…` en in het echt de gebruikersnaam: de server geeft nooit een account-id. De kleur van de avatar volgt dit id.
- Jij bent `{ id: ':jij', jij: true, naam }` (`JIJ` in `vrienden/ik.js`; de dubbele punt kan nooit in een gebruikersnaam); de naam komt uit je profiel, en zonder profiel "Jij".
- De tekst van een ander gaat bij het tonen door `esc` en het woordfilter (`maskeer`), in de demo net zo goed.

## Demo-inhoud omzetten

- Tekst van mensen staat in `demo.json` als `nl` en `en`: dat is inhoud, geen schermtekst, dus niet via `t()`. Kies met `lang()`.
- `uur` telt terug vanaf het moment dat de demo laadt, zodat tijden niet verschuiven terwijl je kijkt.
- `ik` en `jij` zijn de gebruiker. Jouw activiteit en jouw stoel komen uit je eigen films (`S.docs`): je laatste kijkbeurten van de afgelopen 30 dagen, hooguit vijf.
- Titels en posters komen uit `META`; vraag ze op met `want(id)`. Tot ze er zijn, staat de titel uit `demo.json` er.
- **Films van een vriend** voor Samen. Reken met `z = hash(persoon + ':' + film) % 100` (dezelfde hash als in `avatar.js`), dan is het elke keer hetzelfde:
  - van jouw eigen films (geen zelf toegevoegde) zag de vriend er een als `z < 40`; zijn cijfer is dan jouw cijfer plus een van `[-44, -30, -14, -6, 0, 0, 2, 6, 14, 26]` (plek `z % 10`), begrensd op 10 tot 100 en even;
  - van `samenFilms` die jij niet zag: gezien als `z < 70`, met cijfer `60 + (z % 20) * 2`; anders op zijn kijklijst;
  - van jouw kijklijst staat een film ook op de zijne als `z < 50`;
  - wat er in `doen` over de vriend staat, gaat voor.

## Tijd in woorden

Twee functies in `core/i18n`, met tests in nl en en:

- `fmtMoment(ms)` in een zin: "vannacht", "vanochtend", "vanmiddag", "vanavond", "gisteren", binnen zeven dagen de weekdag ("zondag", "on Sunday"), daarna "12 december".
- `fmtKort(ms)` in een lijst: "21.14", "gisteren", "zo", daarna "12 dec".
