# Mascotte: de klapper en de spoel (stijlgids)

> **Staat uit sinds 22 december 2026 (versie 13.12).** Laurens wil het maatje voor nu niet gebruiken. Hij staat nergens meer in de app, ook niet in Instellingen of bij de eerste start. De code, de tekeningen en de keuze die iemand al maakte, blijven bewaard.
>
> - **Weer aan:** zet `mascotte` op `true` in `src/flags.js`. Dan komt hij op alle plekken hieronder terug. De twee vlaggen `maatjeGroet` en `mascottePlekken` staan nog aan, maar doen niets zolang `mascotte` uit staat.
> - **Zolang hij uit staat:** gebruik hem niet in nieuwe schermen of ontwerpen. Elk scherm moet er zonder maatje goed uitzien. Zonder maatje staat je cijfer vlak naast de sterren (`features/film/style.css`) en zegt Zoeken "Niets gevonden." in plaats van "Die ken ik niet."
> - **Het app-icoon** (de Praatspoel) hoort niet bij het maatje en blijft.

Twee levende maatjes die bij Fillem horen zoals een uil bij een taalapp: ze reageren op wat je doet, maar staan nooit in de weg. De gebruiker kiest zelf welk maatje hij wil (de klapper of de spoel) en kan altijd wisselen. Dit document legt vast hoe ze eruitzien en bewegen, zodat elke pose, animatie en latere hertekening (bijv. door een illustrator) bij elkaar past.
Stand: stap 3 af (10 december 2026): ingebouwd in `src/ui/mascotte/` en feature `mascotte`, achter `flags.mascotte` (stond aan om te testen, nu uit), met de keuze voor een maatje in Instellingen en een keuzescherm bij de eerste start. Om te testen staat hij ook op Start en Cijfers (`flags.mascottePlekken`, voorlopige plekken). Volgende: stap 4, testen op de iPhone. Plan: zie 'Ontwerpfase' in [later.md](later.md).
De werkende uitwerking staat in [mascotte-concept.html](mascotte-concept.html) (open in een browser; bovenaan wissel je van maatje). De code daarin is één losse module (`Mascottes`) met dezelfde API als straks in de app (zie 'Techniek') en is het startpunt voor stap 3.

## Naam: Mizo

Het maatje heet **Mizo** (besloten 11 december), welk figuurtje je ook kiest (klapper of spoel). De naam staat op één
plek: `MAATJE_NAAM` in `src/app.config.js`. In teksten schrijf je `{maatje}`; `t()` vult de naam vanzelf in (net als
`{app}` voor de app-naam), dus een andere naam later = één regel aanpassen. `npm run regels` (5f) houdt tegen dat de
naam los in code of teksten komt. Waar Mizo in de app verschijnt (welkom, groet, Instellingen, VoiceOver-labels),
bepalen we in de ontwerpfase; nu staat de naam nog nergens in beeld.

## Keuze

- **De klapper: concept A3 'rond en kort'** (december 2026). De ogen staan bovenop de klep en de klep is zijn mond (concept A), met een korter bord en ronde hoeken. Met armpjes en beentjes, stijl 'zacht', en onder 64 px vanzelf een eenvoudiger tekening.
  Afgevallen: B (gezicht op het bord), C (krijtgezicht) en de A-varianten met grote ogen, steeltjes, app-kleuren en lachje.
- **De spoel: 'rond en klein'** (10 december 2026). Een oude filmrol met een staartje film. Hetzelfde idee als A3: kleiner ten opzichte van zijn ogen, zodat hij schattig is. Gekozen uit vijf kandidaten (spoel, filmblik, camera, studiolamp en hengelmicrofoon) en daarna uit vijf spoelversies (zacht met blosjes, vol film, dik, app-kleuren, kwispelstaart), naast het origineel.
- **Familie**: beide maatjes hebben dezelfde ogen bovenop, dezelfde armpjes en beentjes, dezelfde stijl en precies dezelfde bewegingen. Alleen het lijf en de mond verschillen.

## Persoonlijkheid

- Een enthousiaste filmliefhebber op de set: een beetje theatraal, altijd blij dat je er bent, trots als je een film logt.
- Vriendelijk en eerlijk, nooit sarcastisch of zeurderig. Geen schuldgevoel ('je hebt al 3 dagen niets gelogd') zoals sommige leer-apps doen.
- Speelt de hoofdrol in kleine momenten (openen, mijlpaal, eerste film), maar nooit midden in een handeling van de gebruiker.

## Bouw (anatomie)

```text
        ●  ●            ogen bovenop de klep (met oogleden, in rust onzichtbaar)
   ╔═╱╱╱╱╱╱╱╱╱╱╗        klep = bovenkaak, scharnier links
   ●═╲╲╲╲╲╲╲╲╲╲╝        vaste lat met strepen; open klep = mond met tong
   ╭────────────╮
   │ ─── ─┬─┬── │       bord = lijf, met krijtvakken
   ╰────────────╯
     ╰╯    ╰╯           rubberen armpjes en beentjes
```

- **Maten** (viewBox 240×240, voeten op y 222): bord 140×80, hoeken r 24, linksboven op (50, 124). Latten 20 hoog: onder 148 breed op y 104, klep 150 breed op y 84, ronde hoeken r 8. Scharnier op (52, 104). Ogen r 18 op (98, 69) en (142, 69): ze steken net boven de klep uit. Schouders op (52 | 188, 160), heupen op (103 | 137, 198).
- **De klep** is het belangrijkste expressiemiddel: openen = verwachting of praten, dichtklappen = actie ('klap!'). De strepen staan op klep en lat in tegengestelde richting, zodat ze dicht een V vormen, zoals bij een echte klapper. Open klep: donkere mond met keel en tong.
- **Ogen**: wit met grote pupil en twee glimlichtjes. Oogleden (lichtgrijs, met donkere rand) zijn in rust weg en komen alleen bij knipperen, denken, verdrietig en slapen. Dicht oog = grijs ooglid met een plooi op een derde. Blij = dichtgeknepen halve maantjes die op de klep rusten.
- **Geen tekst op het poppetje** (geen 'SCENE', 'TAKE'): dan hoeft er niets vertaald te worden.
- **Armpjes en beentjes**: 'rubber hose' zoals oude tekenfilms: zonder ellebogen, één zachte boog, ronde handschoentjes.
- **Klein (< 64 px)**: geen lijntjes op het bord, geen glans, dikkere randen (3,6 in plaats van 2,5), dikkere armpjes en grotere handen.

## De spoel (anatomie)

```text
        ●  ●            ogen bovenop de rol, dichter bij elkaar dan bij de klapper
      ╭──────╮
     │ ●    ● │         zilveren rol met vijf gaten (je ziet de bruine film erdoor)
     │   ◎    │         naaf in het midden
     │  ╰──╯  │         mond op de rol: lacht, treurt en klapt dicht
      ╰──────╯
  ▒▒▒▒  ╰╯ ╰╯           staartje film (met perforatie) en dezelfde armpjes en beentjes
```

- **Maten** (viewBox 240×240, voeten op y 222): rol met straal 52 en midden (120, 154). Vijf gaten met straal 7,5 op afstand 37 van het midden, naaf met straal 9,5. Ogen r 18 op (101, 95) en (139, 95). Mond op (120, 172), 34 breed. Schouders op (70 | 170, 165), heupen op (106 | 134, 201). Het staartje film loopt van achter de rol linksonder naar (32, 219).
- **De mond** gaat open en dicht op precies dezelfde momenten als de klep van de klapper (hetzelfde getal `lid`). In rust is het een klein lachje, zodat hij ook op een donker lijf zichtbaar is. Lachen of treuren volgt vanzelf uit `happy` en de oogleden (`tilt`, `oolD`): verdrietig = mondhoeken omlaag, denken = scheef mondje.
- **Zijn eigen trekje**: de gaten en de naaf draaien rond als hij blij is of praat. Bij 'Verminder beweging' staan ze stil.
- **Ogen** draaien niet mee (er is geen klep). Ze veren een klein beetje omhoog als zijn mond opengaat.
- **Klein (< 64 px)**: geen binnenring en geen glans, grotere gaten en naaf, een dikker staartje zonder perforatie, dikkere randen.

## Kleur

| Rol | Kleur | Waarom |
| --- | --- | --- |
| Bord | antraciet `#363E4E` → `#191D25` (verloop) | zwart leest als 'klapper', iets lichter dan zwart blijft zichtbaar op de donkere app |
| Strepen | gebroken wit `#F3F0E8` en zwart `#15181E` | krijtwit in plaats van fel wit: rustiger, filmischer |
| Oogwit / ooglid | `#FFFFFF` → `#C3CCD9` / `#E6EBF2` → `#AEB8C7` | een dicht oog blijft zichtbaar op de donkere app |
| Randlicht | app-accent `#7FB4FF` (dark) | 'licht van het scherm' linksboven: houdt het silhouet los van `#0D1828` |
| Warm accent | goudgeel `#FFC857` | klapstreepjes en confetti: het feestelijke tegenwicht van het blauw |
| Mond binnen / tong | `#2A0811` → `#7A2033` / `#F0646E` | warm en levendig, niet bloederig |
| Traan | `#CFEAFF` → `#6FB6F2` | alleen bij verdrietig, één keer |
| Lijn | `#0A0D12`, 2,5 px (klein 3,6 px) | zichtbaar op de lichte achtergrond, valt weg op donker (daar doet het randlicht het werk) |
| Spoel: rol | zilver `#DCE2EA` → `#8A95A7` | licht metaal: steekt af tegen de donkere app en de klapper, zodat de twee maatjes niet op elkaar lijken |
| Spoel: film | bruin `#4A3428` → `#1F140E` | in de gaten en het staartje: echte filmkleur, warm naast het zilver |

De code noemt alleen namen (`var(--mascotte-bord-1)` enz., geen hexcodes). In het concept staan de waarden in een `:root`-blok; in de app gaan ze naar `src/styles/tokens.css`, met een lichte variant zodra het lichte thema er is.

## Licht en vorm

- Eén lichtbron linksboven. Elke vorm krijgt een basiskleur, een schaduwkant (rechtsonder), een lichte rand (linksboven) en een platte slagschaduw op de grond.
- Stijl 'zacht': verlopen tussen twee buurkleuren, glans op ogen en latten, een smalle donkere band onder de vaste lat (contactschaduw).

## Beweging

- **Altijd een beetje leven** (rust): ademen (±1,5 % hoogte, 3,2 s), knipperen om de 2,5–6 s (soms dubbel, met de oogleden), af en toe rondkijken, heel soms een klein klep-trekje.
- **Animatieprincipes**: aanloop (even inzakken vóór een sprong of klap), indrukken en uitrekken (squash & stretch), naslingeren (armpjes en beentjes hangen aan veren), overdrijving bij juichen. Nooit lineair: altijd ease-in/out of overshoot.
- **Duur**: acties 1,1–2 s; daarna terug naar de stemming, nooit blijven herhalen.
- **Volgt je vinger**: de pupillen kijken naar waar je wijst (alleen in rust, en in de app alleen waar dat logisch is).
- **'Verminder beweging'** (iOS): geen ademen, springen, draaien of deeltjes; alleen gezicht, klep en armpjes veranderen (rustig).

## Stemmingen en acties

Een **stemming** blijft staan tot de app een andere zet. Een **actie** speelt één keer, begint waar hij is en eindigt weer in zijn stemming. Stemmingen lopen in ~0,7 s vloeiend in elkaar over (ook midden in een actie).

| Naam | Soort | Wat hij doet | Moment in de app (stap 3) | Trilmoment |
| --- | --- | --- | --- | --- |
| rust | stemming | ademen, knipperen, rondkijken | waar hij in beeld is | – |
| denken | stemming | ogen omhoog, één ooglid scheef, hand aan zijn kin, tikt met de klep, denkbelletjes | zoeken zonder resultaat (Zoeken, bladeren, Ontdek); laden bij Snel raten en 'Andere films' van een maker; cijfer 1,6–2,9 ster (test) | – |
| slapen | stemming | ogen dicht, mond gaat open op zijn adem, zzz | lege kijklijst, lijst, dagboek, Cijfers en reviews; 's nachts (0–6 uur) op Start (test) | – |
| verdrietig | stemming | oogleden scheef, kijkt omlaag, armpjes hangen, af en toe een zucht | laden mislukt (Ontdek, reviews); cijfer tot 1,5 ster en 'Ik mis je' op Start na 7 dagen zonder film (test) | – |
| hallo | actie | hupje, zwaaien, klep praat mee | **groet** (`flags.maatjeGroet`, `features/mascotte/groet.js`): bij elke volledige start (app helemaal gesloten en weer geopend), en als je terugkomt uit de achtergrond alleen de eerste keer op een nieuwe dag; op elk scherm, even bovenaan in beeld met 'Goedemorgen!' enz. Niet over een sheet of de inlogpoort heen (dan de volgende keer). Beweging verminderen: hij zwaait niet en schuift niet in beeld. De eerste start telt het keuzescherm als groet. Verder bij kiezen in Instellingen. Met de vlag aan zwaait hij niet meer op Start (testplek en lege Start) | – |
| klap | actie | aanloop, klap, klapstreepjes, blije ogen | film gelogd: in de melding onderin (niet bij alleen bijwerken) | `mascotte-klap` |
| juich | actie | sprong, armen omhoog, confetti, twee mini-klapjes | mijlpaal (1e film, 10, 50, 100 …): in de melding onderin | `mascotte-landing`, `mascotte-klapje` |

Vanzelf bij het wisselen: **gaap** (naar slapen), **wakker** (uit slapen: knippert zich wakker en kijkt rond), **traantje** (naar verdrietig, één keer).

## Techniek (voor in de app, stap 3)

### Gebruik (werkt al zo in het concept)

```js
startMascottes()                          // één keer bij het opstarten, zoals startPosterCache()
mascotte({ staat: 'slapen', maat: 120 })  // HTML-tekst voor in elk scherm
el.dataset.mascotte = 'rust'              // andere stemming (loopt vloeiend over)
await mascotteVan(el).speel('klap')       // actie; de Promise is klaar als hij terug is in zijn stemming
speelAlle('juich')                        // alle poppetjes die nu in beeld zijn
kiesFiguur('spoel')                       // ander maatje voor de hele app: 'klapper' | 'spoel'
```

- **Wisselen van maatje**: `kiesFiguur()` tekent alle poppetjes die nu bestaan opnieuw (meestal 1 tot 3), in dezelfde stemming en met een hupje (actie `wissel`). Dat kost 1 à 2 ms en gebeurt alleen op de telefoon; de server doet niets. Gemeten: 200 keer snel achter elkaar wisselen gaf geen fouten en liet niets achter.
  - In de app bewaart Instellingen de keuze, zowel lokaal (zodat hij bij het opstarten meteen het goede maatje tekent, zonder eerst de klapper te laten zien) als in het account (zodat de keuze meekomt naar een nieuwe telefoon).
  - Een element met `data-mascotte-figuur` houdt altijd dat ene maatje, bijvoorbeeld in het keuzescherm.

- **Vanzelf**: elk element met `data-mascotte` krijgt een poppetje (MutationObserver, net als de postercache), ook in schermen die later getekend worden. Verdwijnt het element, dan ruimt het poppetje zichzelf op. Een scherm hoeft dus niets te starten of te stoppen en maakt alleen HTML, precies wat de regel voor `screen.js` vraagt. `el` is het element met `data-mascotte`.
- **Opties** als attribuut, of via `mascotte({ … })`:
  - `data-mascotte-actie`: speelt één keer als hij verschijnt.
  - `-kader`: `strak` | `klein` | `ruim`.
  - `-klein`: `1` of `0`; zonder dit attribuut kiest hij vanzelf de kleine tekening onder 64 px.
  - `-volg`: kijkt naar je vinger.
  - `-label`: tekst voor VoiceOver, via `t()`. Zonder label is hij versiering (`aria-hidden`).
  - `-figuur`: vast maatje voor dit element (`klapper` | `spoel`); zonder dit attribuut volgt hij de keuze van de gebruiker.
- **Robuust**:
  - Onbekende namen worden genegeerd, zonder fout.
  - Een actie buiten beeld wordt niet getekend, maar de Promise is na de duur van de actie toch klaar (`await` blijft nooit hangen).
  - Begint hij verborgen (maat 0, bijvoorbeeld op een verborgen tab), dan meet hij zichzelf opnieuw zodra hij in beeld komt.
  - Komt hij pas later in beeld, dan verdeelt hij zijn knippermomenten opnieuw, zodat niet alle poppetjes tegelijk knipperen.
- **Momenten voor trillen**: hij stuurt het event `mascotte:moment` (bubbelt) met `detail.naam`, op het moment dat het gebeurt en niet aan het begin van de actie (anders trilt de telefoon een halve seconde te vroeg).
  - `klap`: de klep (of de mond van de spoel) klapt dicht, 0,53 s na de start.
  - `landing`: na de sprong.
  - `klapje`: de mini-klapjes bij juichen.

  In de app roept één luisteraar (features/mascotte) `feedback('mascotte-klap')`, `'mascotte-landing'` of `'mascotte-klapje'` aan, met de trillingen in `core/feedback/config.js`. Alleen poppetjes in beeld sturen seintjes, ook bij 'Verminder beweging'.

### In de app (stap 3)

- **Schermen** gebruiken `mascotte({ … })` uit `src/ui/mascotte.js` (klein bestand). Bij `flags.mascotte` uit geeft dat `''`. Extra optie `eenKeer: 'naam'`: de actie speelt maar één keer per keer dat de app open is, want schermen worden vaak opnieuw getekend.
- **Pas laden als nodig**: `startMascottes()` kijkt of er een `[data-mascotte]` verschijnt en laadt dan pas de motor (`src/ui/mascotte/`, een eigen bestand van ~11 KB gzip; de service worker bewaart het voor offline).
- **Lege schermen**: het poppetje staat bovenaan `.empty` (96 px, `--mascotte-leeg`).
- **Melding**: `toast(tekst, { voor: mascotte({ actie: 'klap' }) })` zet hem klein (44 px) vóór de tekst. Na het verdwijnen wordt de melding leeggemaakt, zodat het poppetje stopt.
- **Keuze** (features/mascotte): Instellingen → 'Je maatje', twee knoppen met elk hun eigen maatje (`figuur` vast). Bewaard als voorkeur `mascotte` in `core/store`: lokaal (IndexedDB, dus bij het opstarten meteen het goede maatje, vóór het eerste scherm) en straks via sync in het account. Zit ook in 'Mijn gegevens downloaden' (`exportAll().mascotte`). Na 'Alles wissen' weer de klapper.
- **Keuzescherm bij de eerste start**: sheet `maatje-kies`, opent na het openingsscherm (±2,5 s), één keer per toestel (`kb-maatje-welkom` in `core/cache`). Wegvegen = de klapper blijft; 'Klaar' bewaart de keuze. In fase 1 wordt dit deel van het welkom na het inloggen. De rooktest zet `kb-maatje-welkom` vooraf, zodat het scherm de test niet stoort.
- **Testplekken** (`flags.mascottePlekken`, voorlopig; Laurens kiest later de echte plekken):
  - Sinds de stijl Aangeplakt (11.2) staan de twee plekken hieronder op Start en Cijfers niet meer in beeld; de code is er nog (`startGroet`, `profielMaatje`).
  - Bovenaan Start, met een tekstballon, een stemming die bij je situatie past (`startStemming`): 's nachts slapen, vandaag al gelogd = juichen, 7 dagen niets = verdrietig ('Ik mis je!'), anders zwaaien met een groet naar het uur van de dag. De actie 1× per keer dat de app open is.
  - Bovenaan Cijfers: 'N films gezien' (juicht 1×).
  - Filmscherm, naast de sterren: leeft mee met je cijfer (`cijferStemming`): tot 1,5 ster verdrietig, tot 3 denken, daarna rust; 4,5 = klap, 5 = juich. Alleen als jij het cijfer verandert (`bijZetten` in `film/stars.js`), niet bij het oprollen bij openen; een actie alleen als de groep verandert.
  - Tik op het maatje op Start of Cijfers = de volgende emotie (`TIKKEN`): hallo, klap, juich, denken, slapen, verdrietig, dan terug. Kaarten met `order < 0` in `registerHomeCard` staan boven 'Voor jou vandaag'.
- **Kleuren en maten** staan in `src/styles/tokens.css` (`--mascotte-*`), los van het thema.

### Opbouw in de app (`src/ui/mascotte/`, elk bestand < 300 regels)

- `hulp.js`: rekenen, easing, `minder()` ('Verminder beweging') en de kleurnamen (`K`, `U`, `kl`).
- `deeltjes.js`: klapstreepjes, confetti, denkbelletjes, zzz, traan en `moment()`.

- `rig.js`: de gedeelde SVG-delen (`DEFS`, ogen, armpjes, beentjes, de twee soorten mond, `bouwRig`) en `teken()`, dat de getallen erop zet:
  - `y, rot, sx, sy` (lijf);
  - `lid` (klephoek bij de klapper, hoe ver de mond open is bij de spoel);
  - `lx, ly` (kijkrichting);
  - `blink, ool, oolD, tilt` (oogleden);
  - `happy`;
  - `armL, armR, legL, legR`.
- `bewegingen.js`: `STATEN` en `ACTIES`.
  - **Nieuwe stemming**: één item in `STATEN` met `pose` (de getallen die anders zijn dan rust), `kijkt` (0–1, rondkijken), `knipper` (0–1) en eventueel `loop(it, t, w, b)` voor een kleine herhaling (ademen, tikken).
  - **Nieuwe actie**: één item in `ACTIES` met `dur` (seconden), `tr` (per getal een tijdlijn `[tijd, waarde, easing]`; `null` = waar hij was, `'B'` = zijn stemming) en `ev` (`[tijd, functie]` voor deeltjes en `moment()`).
  - Zet een nieuwe stemming of actie daarna ook in de tabel hierboven.
- `figuren/klapper.js` en `figuren/spoel.js`: één object per maatje (elk zo'n 20 regels). Een figuur geeft:
  - `lijf(lw, klein)`: de tekening van het lijf, en eventueel `achter` (achter de beentjes, zoals het staartje film), `klepDeel` (draait mee met de klep) en `voor` (zoals het scharnier);
  - de mond: `klep: { hinge, L, eind, tong }` (een deel draait open) óf `mond: [x, y, breedte, diepte]` (een gezicht-mond op het lijf);
  - de vaste punten `ogen`, `schouder`, `heup` en `schaduw`, plus `klapPunt` (waar de klapstreepjes beginnen) en `top` (waar de confetti begint);
  - `vb`: de eigen kaders (`ruim`, `strak`, `klein`), met dezelfde marges rond hem als bij de andere maatjes;
  - eventueel `knopen(svg)` en `teken(it, p, k)` voor iets eigens, zoals de draaiende gaten van de spoel (`it.spin` loopt vanzelf op als hij blij is of praat).
  - Denkbelletjes, zzz en de traan volgen vanzelf de ogen.
  - **Nieuw maatje**: één figuur-bestand en zijn kleuren in `tokens.css`. De bewegingen, deeltjes, trilmomenten en de API blijven ongewijzigd.
- `motor.js`: `tick()` (mengt stemmingen, legt de actie erover, veren voor armpjes en beentjes, deeltjes), `Poppetje` (één poppetje), de klok en de gekozen figuur (`keuze`).
- `index.js`: `startMascottes()`, `mascotteVan()`, `speelAlle()` en `kiesFiguur()`. Wordt geladen door `src/ui/mascotte.js` (achter `flags.mascotte`).

### Zuinig en netjes

- **Eén klok** (`requestAnimationFrame`) voor alle poppetjes.
  - Alleen poppetjes in beeld (IntersectionObserver, 80 px marge) worden getekend.
  - Is er geen enkel poppetje in beeld, of staat de app op de achtergrond, dan staat de klok helemaal stil.
  - Tekentempo: 60× per seconde tijdens een actie, overgang of deeltjes, anders 30×. Een iPhone met ProMotion zou anders 120× vragen.
- **Kaders**:
  - Klapper: in de app is de viewBox `10 20 220 220` (`strak`; onder 64 px `14 24 212 212`, `klein`). Denkbelletjes en zzz blijven daarbinnen, zodat een kaart of lijst ze niet afknipt. Alleen de korte sprong en de confetti gaan even over de rand (`overflow: visible`).
  - Op een afgesloten podium gebruik je het ruime kader `-16 -36 272 272` (`ruim`).
  - Spoel: `23 46 194 194` (`strak`), `25 48 190 190` (`klein`) en `-4 -10 250 250` (`ruim`). Hij is kleiner, dus zijn kader ook: zo vult hij zijn vak net zoals de klapper.
- **SVG-defs** (verlopen en klemmen) zet hij zelf één keer per pagina neer (`#mascotte-defs`, id's `mascotte-*`). Elk poppetje krijgt eigen `clipPath`-id's (een teller), want er kunnen er meerdere tegelijk op het scherm staan.
- **Geen dependency** (geen Rive of Lottie) en geen inline JavaScript, dus hij past in de CSP. Inline `style`-attributen mogen wel: `style-src 'unsafe-inline'`.
- **Formaten**:
  - 150–200 px: openingsscherm.
  - 96–120 px: melding of lege lijst.
  - 48–72 px: in een rij of naast een zoekveld.
  - Onder 32 px niet gebruiken.

## Geschiedenis

- Stap 1: drie concepten (A klep-mond, B bord-gezicht, C krijt-gezicht); keuze A.
- Ronde 2: vijf varianten op A (grote ogen, steeltjes, rond en kort, app-kleuren, lachje); keuze A3.
- Stap 2: A3 uitgewerkt met oogleden, halve-maan-ogen, zeven stemmingen, overgangen en een kleine tekening.
- Eindcontrole stap 2: de code is één losse module geworden, met dezelfde API als straks in de app. Hij verschijnt en ruimt op vanzelf, gebruikt kleur-tokens in plaats van hexcodes en stuurt een event voor trilmomenten. De klok slaapt als niemand in beeld is. Daarnaast vangnetten voor verborgen schermen en acties buiten beeld. De tekening is ongewijzigd.
- Tweede maatje (10 december 2026), op de wens dat de gebruiker kiest en altijd kan wisselen:
  - Ronde 1 had vijf kandidaten; keuze de spoel. Ronde 2 bood vijf spoelversies, ronde 3 het origineel tegenover 'rond en klein'; keuze 'rond en klein'.
  - De motor kreeg figuren: de klapper is er één van, de spoel de tweede. Ook nieuw: `kiesFiguur()`, `data-mascotte-figuur`, eigen kaders per figuur, en denkbelletjes, zzz en traan die de ogen volgen.
  - De klapper is hierdoor niet veranderd. Gecontroleerd met dezelfde willekeur en klok: in 11 situaties waren alle 22 poppetjes teken voor teken gelijk aan de versie ervoor.
- Stap 3 (10 december 2026): ingebouwd. De motor kwam ongewijzigd uit het concept, alleen opgesplitst. Het maatje staat op lege schermen en in de melding na een gelogde film of mijlpaal; de keuze staat in Instellingen. Rooktest nl, en en v2: 0 fouten.
- Testplekken (10 december 2026): keuzescherm bij de eerste start, groet op Start, regel op Cijfers, tikken voor bewegingen. Achter `flags.mascottePlekken`. Rooktest nl, en en v2: 0 fouten.
- Emoties op plekken die je echt ziet (10 december 2026): stemming op Start naar je situatie, meeleven met je cijfer in het filmscherm, denken bij laden, tikken voor alle emoties. Rooktest nl, en en v2: 0 fouten.
