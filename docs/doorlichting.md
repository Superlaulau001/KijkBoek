# Doorlichting van de app (versie 13.2, 22 december 2026)

**Stand (versie 13.3):** punt 1, 2, 3, 4 en 8 zijn gedaan. De rest wacht op jouw keuze: zeg welke nummers je wilt. De tekst hieronder beschrijft versie 13.2, van vóór de aanpassingen.

## Je vraag: laadt een film langzamer dan vóór het nieuwe ontwerp?

**Het filmscherm zelf niet. Vlak na het openen van de app wel, vooral met traag internet.** Je hebt dus gelijk dat het soms langzamer is.

De titel staat er altijd meteen (rond 0,02 s). Het verschil zit in de poster en de rest.

| Tijd tot alles in beeld staat | Versie 11.10 | Nu (13.2) | Proef met punt 1 |
|---|---|---|---|
| Rustige app, snel internet (10 Mbit), film voor het eerst | 0,34 s | 0,56 s | niet gemeten |
| Rustige app, gegevens bewaard, plaatjes nog niet | 0,30 s | 0,31 s | niet gemeten |
| Film die je net al open had | 0,02 s | 0,02 s | niet gemeten |
| 1,5 s na het openen van de app, 10 Mbit | 0,35 s | 0,56 s | 0,54 s |
| 1,5 s na het openen van de app, 5 Mbit | 0,92 s | 1,29 s | **0,72 s** |
| 1,5 s na het openen van de app, 2 Mbit | 4,2 s | 5,0 s | **2,3 s** |

- **Waardoor:** bij het openen vraagt de app alle plaatjes van Start tegelijk op (ruim 80), ook die buiten beeld. De film die je dan opent, moet de verbinding met al die plaatjes delen en krijgt geen voorrang. Dat was al zo, maar nu vraagt Start wat meer op.
- **De 0,2 s verschil bij snel internet** komt doordat er nu 5 plaatjes in het eerste beeld staan in plaats van 1. De poster zelf komt even snel (0,15 s).
- **Aantal en grootte per film** zijn gelijk gebleven: 15 verzoeken, ongeveer 260 kB.
- **Met 3000 films** opent een film even snel als met weinig films.

**Hoe zeker is dit?** Gemeten met WebKit (dezelfde engine als je iPhone) op de Mac, met een nagebootste Supabase-functie en vaste internetsnelheden. Zo waren beide versies eerlijk te vergelijken. De lege plaatjescache hoort bij de eerste keer openen of bij nieuwe films op Start; zijn de plaatjes al bewaard, dan merk je dit niet. Ik kon niet op je iPhone zelf meten. De echte functie antwoordde de afgelopen 24 uur meestal in 0,26 s, 1 op de 10 keer duurde het langer dan 0,66 s en één keer 6 s. Ook dat voel je soms, en het heeft niets met het ontwerp te maken.

---

## Eerst doen

### 1. ✅ Geef de film voorrang bij het laden van plaatjes
- **Wat er mis is:** `src/core/posters.js:65` (`vul`) haalt elk plaatje meteen op, zonder volgorde. Ook plaatjes buiten beeld en van tabs die je niet ziet.
- **Wat je merkt:** een film die je vlak na het openen aantikt, laadt traag. Ook Start zelf blijft langer leeg.
- **Voorstel:** een wachtrij met een paar plaatjes tegelijk. Eerst het open venster, dan wat in beeld is, dan de rest.
- **Gemeten in een proefversie buiten je project:** zie de tabel hierboven. Ook staat het eerste scherm van Start er sneller: van 2,3 naar 0,7 s (5 Mbit) en van 5,2 naar 1,1 s (2 Mbit). Op je iPhone kan de winst anders zijn.
- **Gedaan in 13.3** (`src/core/posterrij.js`), zelf gemeten op dezelfde manier. Film vlak na het openen: 1,25 → 0,78 s (5 Mbit) en 5,0 → 2,0 s (2 Mbit). Eerste scherm van Start: 2,3 → 0,5 s en 5,2 → 0,8 s.
- **Werk:** middel. **Risico voor je gegevens:** geen.

### 2. ✅ Soms staat de poster en het verhaal van een ándere film in beeld
- **Wat er mis is:** open je na elkaar twee films waarvan de app nog niets weet, dan krijgt de tweede wel de goede titel, maar de poster, het verhaal en de acteurs van de eerste. `openSheet` (`src/core/sheets.js:43`) denkt dat er niets veranderd is, omdat beide schermen beginnen als "Onbekende film". `refreshFilm` (`src/features/film/screen.js:65` en `:68`) vult daarna alleen lege delen in.
- **Wat je merkt:** nu bijna nooit, want films uit Start of Zoeken zijn al bekend. In de proef ging het daar 6 van de 6 keer goed. Straks, met films uit chats en van vrienden, kan het vaker gebeuren. Het zat ook al in 11.10.
- **Voorstel:** het filmscherm altijd vers tekenen bij een andere film, en tijdens het laden geen "Onbekende film" tonen maar een grijs vlak.
- **Gemeten:** ja, elke keer na te doen. **Werk:** klein. **Risico voor je gegevens:** geen. Volgens de code gaat een cijfer wel naar de goede film.

### 3. ✅ 'Andere films' van een maker blijft weg na één storing
- **Wat er mis is:** lukt het ophalen één keer niet, dan onthoudt de app "geen films" tot je hem opnieuw start (`src/features/persoon/logic.js:67`).
- **Wat je merkt:** je opent een regisseur bij slecht bereik en ziet daarna de hele tijd alleen je eigen films, zonder uitleg.
- **Voorstel:** een mislukte poging niet onthouden, en een knop 'Opnieuw' tonen.
- **Gemeten:** ja, nagedaan met een storing. **Werk:** klein. **Risico voor je gegevens:** geen.

### 4. ✅ Plaatjes op je Profiel staan scheef
- **Wat er mis is:** heeft één van twee films naast elkaar een titel van twee regels, dan zakt het plaatje ernaast bijna 10 px. Dat gebeurt bij Laatst gezien (`src/features/profiel/style.css:48`), Kies je beeld (`:93`) en Lijsten (`src/features/lijsten/style.css:33`).
- **Voorstel:** alles aan de bovenkant uitlijnen, één regel per plek.
- **Gemeten:** ja, en te zien op de foto's. **Werk:** klein. **Risico voor je gegevens:** geen.

---

## Daarna

### 5. Kleinere plaatjes ophalen waar ze klein in beeld staan
- **Wat er mis is:** kleine vakjes krijgen plaatjes van 780 px breed: de lijststrook (`src/features/lijsten/screen.js:32`), Laatst gezien en de kijkstrook (`src/features/profiel/screen.js:39` en `:41`) en Kies je beeld (`src/features/profiel/kop.js:27`, tot 40 stuks).
- **Wat je merkt:** meer dataverbruik. Bij het openen met lege cache haalt de app nu 4,8 MB aan plaatjes op; dat was 1,6 MB.
- **Voorstel:** daar 300 px gebruiken. In de proef werd het 3,1 MB.
- **Let op:** dit maakt het openen van een film niet sneller. Dat dacht ik eerst wel, maar de proef liet geen verschil zien. **De scherpte** moet je zelf beoordelen op je iPhone.
- **Werk:** klein. **Risico voor je gegevens:** geen.

### 6. Toon meteen de kleine poster als de grote nog laadt
- **Wat er mis is:** je tikt op een poster die je al ziet, en op het filmscherm staat eerst een leeg vlak (`src/features/film/screen.js:31`).
- **Voorstel:** de kleine versie alvast tonen tot de scherpe er is. Dan voelt elke film sneller.
- **Zeker?** Dat het vlak leeg is, heb ik gezien; hoeveel sneller het voelt, is een vermoeden. **Werk:** klein. **Risico voor je gegevens:** geen.

### 7. Rustiger laden van het filmscherm
- **Wat er mis is:** tijdens het laden staat er alleen klein "Details laden…", daarna springt de inhoud erin en schuift 'Alle reviews' naar beneden (`src/features/film/details.js`). Stond al in later.md.
- **Voorstel:** grijze vlakken op de plek van het verhaal en de acteurs, zoals bij Zoeken.
- **Werk:** klein tot middel. **Risico voor je gegevens:** geen.

### 8. ✅ De tab 'Cijfers' op je Profiel is onvindbaar
- **Gedaan in 13.3:** de tab is weg en de inhoud staat op Profiel, op de plek van 'Zo geef je sterren'. De vijf andere tabs passen nu op een kleine iPhone; met grotere letters schuif je nog opzij.
- **Wat er mis is:** op een kleine iPhone valt de zesde tab helemaal buiten beeld en is 'Kijklijst' half afgesneden (`src/features/profiel/style.css:25`). Met grotere letters of in het Engels zie je niet eens dat er meer is.
- **Voorstel (keuze):** **a)** minder ruimte tussen de tabs en een vervaging aan de rand (mijn advies), of **b)** Cijfers onder Profiel zetten, zodat er vijf tabs overblijven.
- **Werk:** klein. **Risico voor je gegevens:** geen.

### 9. Afgeknipte tekst
- **Kijklijst, elke rij op een kleine iPhone:** "2026, toegevoegd op 29 november 2…". Voorstel: "2026, sinds 29 nov 2026".
- **Opslaan in lijst:** "Bewaar films per thema, stemming of gelege…" (`src/features/lijsten/nl.json:10`). Voorstel: de zin over twee regels laten lopen.
- **Werk:** klein. **Risico voor je gegevens:** geen.

### 10. ✅ Te kleine knoppen
- **Wat er mis is:** onze eigen regel is minstens 44 px. Kleiner zijn: het plusje op posters op Start (34), 'Terug' in vensters (29 hoog) en tekstknoppen zoals 'Meer lezen' en 'Alle makers en acteurs' (22 hoog). Zie `src/styles/oud.css:180`, `:198` en `:229`.
- **Wat je merkt:** je tikt er soms naast, of opent de film in plaats van hem op je kijklijst te zetten.
- **Voorstel:** het vlak om op te tikken groter maken; het uiterlijk blijft gelijk.
- **Gemeten:** de maten wel, het mistikken is een vermoeden. **Werk:** klein. **Risico voor je gegevens:** geen.
- **Gedaan in 13.22:** elke knop is minstens 43 tot 44 punten hoog om op te tikken; aan het uiterlijk is niets veranderd. Alleen een naam in een zin (een maker, een acteur) is lager, want daar staat een andere naam vlak onder. `tools/rooktest/smal.mjs` meet het na, ook of je niet per ongeluk de knop ernaast raakt.

### 11. Grotere letters werken niet
- **Wat er mis is:** de app luistert niet naar de tekstgrootte van je iPhone. En in mijn test met grotere letters groeiden de koppen wel, maar veel kleine tekst niet (kijklijst, knoppen, Instellingen). Die maten staan nog vast in `src/styles/oud.css`.
- **Wat je merkt:** jij misschien niets, maar mensen die slechter zien wel.
- **Voorstel:** eerst de vaste maten omzetten, daarna de iPhone-instelling volgen tot een maximum.
- **Stand (13.22):** nagemeten dat de app de iPhone nog niet volgt. Hoe het kan, en de keuze die jij dan moet maken, staat bij 'Inzoomen en grotere letters' in [later.md](later.md).
- **De eerste helft is gedaan (13.16):** 73 vaste maten zijn omgezet. Bij gewone letters is alles precies even groot gebleven. Op de website groeit nu alles mee met de letterinstelling van je browser; nagekeken met letters van 130%, op een telefoon en een laptop. De app zelf volgt de iPhone nog niet.
- **Werk:** groot, want elk scherm moet opnieuw bekeken worden. Doe dit vóór de App Store. **Risico voor je gegevens:** geen.

### 12. Keuze: cijfer 3,5 zonder dat je iets koos
- **Wat er gebeurt:** tik je op 'Ik heb hem gezien' en meteen op Opslaan, dan bewaart de app 3,5 sterren (`src/features/film/logic.js:32`). Zo was het vroeger ook.
- **Waarom het telt:** zulke cijfers tellen mee in je gemiddelde, je grafiek en straks bij vrienden.
- **Keuze:** **a)** zo laten, **b)** opslaan zonder cijfer als je de sterren niet aanraakt (mijn advies), of **c)** Opslaan pas aanzetten als je een cijfer koos.
- **Werk:** klein tot middel. **Risico voor je gegevens:** klein. Je oude cijfers blijven zoals ze zijn, maar ik test het opslaan extra.

---

## Kan wachten

### 13. ✅ Reviews van TMDB netter tonen
**Gedaan in 13.22** (`zonderOpmaak` in `src/features/film/reviewbronnen.js`). Een cijfer in de tekst van de schrijver blijft staan.

Soms zie je losse tekens zoals `_**Finding enlightenment…**` (`src/features/film/reviews.js:26`). Voorstel: die weghalen. **Keuze:** sommige schrijvers zetten een cijfer in hun tekst ("56/100"). Dat kan ik laten staan of weghalen. Werk: klein. Risico voor je gegevens: geen.

### 14. Profiel sneller openen met heel veel films
Met 3000 films kost de eerste keer openen 73 ms rekenwerk op de Mac; dat was 10 ms. Daarna is het 5 tot 8 ms. De app rekent dezelfde cijfers een paar keer uit (`src/features/profiel/`). Voorstel: één keer uitrekenen en onthouden. Op een iPhone kan het meer opvallen, maar dat heb ik niet gemeten. Werk: klein. Risico voor je gegevens: geen.

### 15. ✅ Technische regel weg uit Instellingen
**Gedaan in 13.22:** je ziet hem alleen nog zolang de testmeting aanstaat (`flags.meten`), en die moet uit vóór de App Store.

Bij Gegevens staat "Scherm 844/844 · 844+0 · balk 0px…". Handig voor ons, niet voor gebruikers. Voorstel: alleen tonen in de ontwikkelversie en dit laten bewaken door de controle vóór een App Store-build. Werk: klein. Risico voor je gegevens: geen.

### 16. Ongebruikte code opruimen
Onder andere `src/core/rating-color.js`, `src/ui/filmcard.js` en `src/ui/shelf.js` worden door de app nergens meer gebruikt (de eerste heeft alleen nog een test, die gaat dan mee). Je merkt er niets van, maar de code wordt overzichtelijker. Dit verwijdert bestanden, dus ik doe het alleen als jij ja zegt. Werk: klein. Risico voor je gegevens: geen.

### 17. ✅ Woorden gelijktrekken
**Gedaan in 13.22:** overal 'Dagboek'. De Engelse woorden waren al gelijk.

In het Engels staan "favorites" en "favourites" door elkaar, en ook "Quick rate" en "Rate quickly". In het welkomstbericht staat "logboek", terwijl het in de app Dagboek heet. Werk: klein. Risico voor je gegevens: geen.

---

## Wat goed is

- **Soepelheid, ook met 3000 films:** wisselen van tab kost meestal 5 tot 25 ms, scrollen blijft rond 60 beelden per seconde, en een hart of de kijklijst reageert in 0 tot 2 ms. Zoeken is sneller dan vroeger: 10 tot 19 ms tot je iets ziet, dat was 26 tot 38.
- **Je gegevens:** in het opslaan, synchroniseren, inloggen en importeren vond ik toen geen fouten waardoor je films kwijt kunt raken. Achteraf klopte dat niet: de grote controle van 23 december vond er wel een paar, zoals twee toestellen tegelijk en internet dat halverwege wegvalt. Die zijn opgelost in 13.22.
- **Uiterlijk:** Start, Film, Profiel, Vrienden en Zoeken lijken heel sterk op de ontwerpfoto's. Op de foto's stonden geen ontbrekende teksten in het Engels.
- **Ontdek:** geen fouten of traagheid gevonden.
- **Vrienden, chat en groepen (echte versie, met nagebootste server):** alles laadt zonder foutmeldingen, ook zonder profiel, zonder vrienden en met een geschorst account.

## Wat ik niet kon controleren

- Alles op een echte iPhone: hoe vloeiend het voelt, trillingen, toetsenbord en echt mobiel internet.
- De snelheid van het opstarten van de gebouwde app en het synchroniseren van 3000 films met de echte server.
- De code van de maatjes (`src/ui/mascotte/`) heb ik alleen vluchtig bekeken.
