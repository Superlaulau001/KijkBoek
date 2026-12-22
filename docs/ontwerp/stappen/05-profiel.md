# Stap 5: Profiel

**Doel.** De Profiel-tab volgens `profiel-1` tot en met `profiel-3`, met zes onderdelen: Profiel, Dagboek, Films, Lijsten, Kijklijst, Cijfers.

**Lees:** `docs/ontwerp/schermen/profiel.html`, `src/features/profiel/` (alles), `src/features/kijklijst/`, `src/features/dagboek/`, `src/features/lijsten/screen.js`, `src/features/mijnprofiel/logic.js`, `src/core/tabstand.js`.

## Kop

- Breed filmbeeld van 420 hoog tot achter de statusbalk, met onderin het verloop uit de HTML en bovenin een verloop van `rgba(5,10,46,.55)` naar niets over `--veilig-boven` plus 24px, zodat de klok leesbaar blijft.
- **Welk beeld:** jouw keuze; anders het brede beeld van je eerste favoriet, je hoogst beoordeelde film, je laatst geziene film, in die volgorde. Is er niets, dan geen beeld: de kop begint dan 24 onder de statusbalk op de achtergrondkleur.
- **Pen** opent een venster "Kies je beeld": brede beelden van je favorieten en je films met 4 sterren of meer, twee naast elkaar, tot 40, en "Automatisch" om je keuze te wissen.
- **Bewaren** doe je op de film zelf: `doc.kop = Date.now()` en `saveDoc(doc)`; haal `kop` weg bij de vorige keuze. Je beeld is de film met de nieuwste `kop`. Zo'n extra veld gaat vanzelf mee in de sync (kolom `extra`). Gebruik er geen nieuwe voorkeur voor: `voorkeuren_naam` in de database laat alleen vier vaste namen toe. Test heen en terug via `naarServer` en `vanServer`.
- **Tandwiel** (`#tset`) opent Instellingen. Sinds 13.7 staat het in de balk naast Kijklijst; een ander beeld kiezen gaat via Instellingen.
- **Naam en zinnetje** komen uit `huidigProfiel()` van `mijnprofiel`: weergavenaam (3.5rem, kleiner bij meer dan 14 tekens) en bio. Alleen met `flags.vrienden` en een account. Zonder profiel staat er "Jouw films" en geen zinnetje. Verzin nooit een naam.
- **Getallen:** films, dit jaar, en vrienden als er echte vrienden zijn. Zonder echte vrienden staat daar het aantal op je kijklijst. Elk getal is een knop: Films, Dagboek, en Vrienden of Kijklijst.

## Onderdelen

Een rij knoppen die opzij rolt, met een streep van 3px onder het actieve. `S.cv` wordt `profiel | dagboek | films | lijsten | kijk | cijfers` (`data-cv`), begin `profiel`. De rij blijft boven in beeld bij het rollen. Nog eens op de tab Profiel tikken gaat terug naar het eerste onderdeel (`thuis`). Elk onderdeel onthoudt zijn plek zolang je op de tab bent.

**Profiel** (het getekende scherm):

1. Vier favorieten. Minder dan vier: de lege plekken zijn gestippelde vakken met een plus, met "Tik bij een film op het hart". Geen: alleen die zin.
2. Laatst gezien: de laatste groot met breed beeld 16:9, titel, cijfer, en je tekst als `.citaat`; daaronder vier rijen met een klein breed beeld. "Hele dagboek" gaat naar Dagboek.
3. Zo geef je sterren: tien staafjes van 0,5 tot 5; de twee hoogste in accent, de rest in `helder`; rechts je gemiddelde in geel. Rond elk cijfer af op een halve ster, 1 tot 10. Minder dan drie cijfers: het blok weg. Zet het rekenwerk in `reken.js`, met een test.
4. Kijklijst: strook van vier brede beelden, op het laatste "+23". Tik = onderdeel Kijklijst. Leeg: blok weg.
5. Lijsten: per rij drie kleine beelden, naam, aantal; "Nieuwe lijst" (`data-act="lmake"`). Geen lijsten: "Maak een lijst voor een filmavond, een thema of een vriend".

**Dagboek:** alle kijkbeurten, nieuwste eerst, per maand onder een kop "december 2026". Rij: dag, kleine poster, titel, cijfer, "herkeken" als dat zo is, eerste regel van je tekst. Gebruik `vensterHtml`, want dit worden er duizenden. Bovenaan een rij jaren (`data-ylog`) en "Jouw 2026" (`data-wrapped`). De bestaande vensters `ylog` en `wrapped` blijven, in de nieuwe stijl.

**Films:** zoals nu: raster van drie, `#psort`, `vensterHtml('profiel-films', …)`, aantal en gemiddelde erboven.

**Lijsten:** `listsGrid()`, "Nieuwe lijst", daaronder je favoriete makers.

**Kijklijst:** de inhoud van `viewWatch`: "Kies er een voor mij" (`data-act="pick"`), de schakelaar voor je diensten, de rijen en "Bron: JustWatch". De losse tab `kijk` en `S.kijkFrom` vervallen. `goTab('kijk')` en de route `tab/kijk` leiden dan naar dit onderdeel; hij komt nu voor in `shell.js` (`render`, `goTab`), `kijklijst/index.js` en `lijsten/logic.js` (`touchLists`).

**Cijfers:** de tegels uit `profileStats`, de staafjes groot met per halve ster het aantal, je mijlpalen (`recentMilestones`), en per jaar het aantal (`data-wrapped`).

## Andere standen

- Nog geen film: kop zonder beeld, daaronder het slapende maatje met "Nog geen films" en een knop "Zoek je eerste film". De knoppenrij blijft staan.
- Geen internet of TMDB uit: titels en cijfers blijven, beelden worden plaatshouders.

## Klaar als

- Foto's van alle zes onderdelen, en van een lege gebruiker.
- Met `backups/rooktest-groot-3000.json` rollen Dagboek en Films vloeiend en staat er nooit een leeg stuk in beeld.
- `rook.mjs` gebruikt de nieuwe onderdelen in plaats van `data-cv="jaren"`.
