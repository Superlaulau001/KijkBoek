# Stap 4: Film

**Let op:** sinds 13.31 is de filmpagina helemaal nieuw, zie [film/](../film/README.md). Hieronder staat hoe de pagina daarvoor gebouwd is. De tijdlijn van je kijkbeurten en de invoer komen daar nog vandaan.

**Doel.** Het filmscherm volgens `film-1` en `film-2`. Alles wat er nu kan, blijft kunnen.

**Lees:** `docs/ontwerp/schermen/film.html`, `src/features/film/` (`screen.js`, `actions.js`, `logic.js`, `stars.js`, `tint.js`, `style.css`), `src/features/reviews/screen.js`, `src/features/mascotte/screen.js`. De rooktest gebruikt `#srow`, `#rev`, `[data-act="save"]`, `[data-act="watch"]`, `[data-act="reviews"]` en de knoptekst met "gezien": houd die.

`screen.js` wordt te lang. Splits: `screen.js` (kop en volgorde), `kijkbeurten.js` (tijdlijn en invoer), `details.js` (over de film, streamen, lijkt hierop).

**Venster:** `openSheet(html, { kaal: true, tabs: true })`; de tabbalk blijft staan. De gekleurde tint achter de poster (`applyTint`, `.veld`, `.fband`) vervalt: het scherm is gewoon donkerblauw.

## Volgorde

1. **Knoppenrij**, zonder balk eronder: links terug; rechts favoriet (hart, geel als het aan staat) en delen. Heb je de film al gezien, dan staat links van het hart ook het bladwijzer-icoon voor je kijklijst.
2. **Kop.** Poster 138 × 207 links, tik = poster groot zoals nu. Rechts onder de titel (600, 3rem, regelhoogte .96), jaar, duur ("1 uur en 44 minuten"), "Van …" (tik = maker). Een lange titel wordt kleiner: vanaf 18 tekens 2.25rem, vanaf 34 tekens 1.75rem, en breekt netjes af (`overflow-wrap: anywhere`, `hyphens: auto`). Daaronder, alleen als het er is: originele titel en "In de bioscoop vanaf …".
3. **Jouw kijkbeurten**, zie hieronder.
4. **Je vrienden schreven**: cijfer en tekst van vrienden. Leeg: het blok weg. Maak nu het blok en een haakje `registerVriendenVanFilm(fn)` in `logic.js` (net als `registerReleaseDate`); stap 7 hangt de demo eraan, stap 10 de echte reviews. Een tik op iemand opent Samen vanaf stap 8.
5. **Over de film**: beschrijving (vier regels, "Meer lezen"), "Met … en …" als links, en "Alle makers en acteurs" dat de huidige lijst openklapt.
6. **Kijken**: één rij per ding dat je kunt doen, in `vlak`, radius 8:
   - "Te streamen op een van je diensten" met "Bron: JustWatch". Tik = de volledige lijst met logo's (streamen, gratis, huren, kopen) klapt open. Niet op je diensten: "Te streamen op Netflix". Nergens: "Nu niet te streamen in Nederland".
   - Trailer: opent YouTube buiten de app, zoals nu. Geen trailer: rij weg.
   - "Alle reviews": het venster `reviews`.
   - Bioscoopkaartjes: alleen met `flags.kaartjes`.
7. **Lijkt hierop**: posters 92 breed, zonder titels.
8. Alleen bij een zelf toegevoegde film: "Film verwijderen", twee tikken.

## Jouw kijkbeurten

Kwam je hier via "Raad een film aan" of "Kies voor mij", dan staat de bestaande kop met "Een andere" (`pickHeader`) hier als eerste.

**Nog niet gezien.** Geen tijdlijn. Eén grote knop in accent, "Ik heb hem gezien" (`data-act="seen"`), met eronder een rustige knop "Zet op je kijklijst" of "Staat op je kijklijst" (`data-act="watch"`).

**Invoer** (na die tik, na "Vandaag weer gezien" of na "Aanpassen"): vijf grote sterren (`#srow`) in geel met het cijfer ernaast en het maatje dat meekijkt (`sterrenMaatje`), datum, tekstvak ("Wat vond je?"), de keuze openbaar of alleen voor jezelf (`keuzeHtml`), en "Opslaan" met "Annuleren".

Na "Opslaan" blijf je op dit scherm: de invoer klapt dicht, de nieuwe kijkbeurt staat bovenaan de tijdlijn en het maatje reageert. (Nu gaat het scherm dicht.) De korte melding blijft alleen bij een mijlpaal.

**Gezien.** De knop "Vandaag weer gezien" en daaronder de tijdlijn, nieuwste eerst: een gele stip bij de laatste, open rondjes bij eerdere, een lijn ertussen, datum, vijf sterren met cijfer in geel, jouw tekst als `.citaat`. Bij de laatste staat "Aanpassen".

- "Vandaag weer gezien" opent de invoer voor een nieuwe kijkbeurt met de datum van vandaag. Er wordt pas iets bewaard na "Opslaan".
- "Aanpassen" opent de laatste kijkbeurt op zijn plek. Het bewaren gaat automatisch zoals nu (`automatisch(c)`); de knop heet dan "Klaar".
- Een oudere kijkbeurt: tik op de datum toont "Aanpassen" en "Verwijderen" (twee tikken, zoals nu met `data-dl`).
- Meer dan vier kijkbeurten: de eerste vier en "Toon alle 9".
- Geen datum: "Datum onbekend". Openbare review: een klein "openbaar" achter de datum.

**Maatje.** Eén zin in een ballon onder de tijdlijn, uit een vaste volgorde: hoger dan de vorige keer ("Tweede keer, en 0,4 ster erbij!"), lager ("Deze keer 0,6 ster minder."), net bewaard ("Staat in je dagboek."), 5,0 ("Een favoriet!"). Past er niets, dan geen maatje. Eerbiedig de instelling die het maatje uitzet.

## Klaar als

- Alle standen hebben een foto: niet gezien, op kijklijst, invoer, één kijkbeurt, vijf kijkbeurten, zelf toegevoegd, zonder poster, heel lange titel, zonder internet.
- Er gaat niets verloren: test in de browser nieuwe kijkbeurt, aanpassen, review bewaren, verwijderen, herladen. Een half getypte review blijft staan als er nieuwe gegevens binnenkomen (`hertekenAls`).
- `rook.mjs` loopt door met de nieuwe stappen, in nl en en.
