# Lijsten als 'Het programma': wat er gebouwd moet worden

Gekozen door Laurens op 28 december 2026, nadat 'Het affiche' (B) al in de app zat (13.54). Dit vervangt B voor je eigen lijsten. **Gebouwd in 13.55**; hoe het nu in de app zit staat in [lijsten/README.md](../README.md). De opdracht voor een nieuwe chat staat in [prompt-lijsten.md](../../../prompt-lijsten.md).

## Wat Laurens wil, in zijn eigen woorden

> Oke ik wil toch dat mijn lijsten eruit gaan zien als C 'het programma', maar wel met wat aanpassingen en ook toevoegingen:
>
> * C1 mag hetzelfde blijven
> * C2, ik wil dat hier de posters van de films naast elkaar komen te staan in rijen van 4 zonder de titel eronder. Hier moet ook rechtsbovenin een knop (3 punten naast elkaar, als knop) op de pagina komen waarin je alle opties ziet om je lijst aan te passen, dus film verwijderen, lijst verwijderen etc. Zet hier alle knoppen in die je denkt die nodig zijn als je iets in je lijst wil aanpassen
> * C3, ik wil dat in plaats van een balk boveinin waar je een nieuwe naam van je lijst kan typen om zo een nieuwe lijst aan te maken, weggaat dus de hele pagina schuift een stuk naar boven. Wat ik wil dat er gebeurd is als je op 'lijsten' drukt in de balk helemaal bovenin, dat dan de knop met 3 punten waar je normaal je profiel veranderd, dan veranderd in een plus teken als knop en zo maak je dan een nieuwe lijst aan
> * C4, enige wat je veranderd hier is dat je dus weer de balk weghaalt waar je een nieuwe lijst typt en vervolgens weer een plus teken naast de tekst 'in welke lijst zet je ...' voor als je een nieuwe lijst daar wil aanmaken
> * C5, dit kan je soort van skippen aangezien deze functie ook bij C2 wordt gedaan

## Het ontwerp, vóór zijn aanpassingen

| C1 Je lijsten | C2 Een lijst | C3 Een nieuwe lijst | C4 Een film in een lijst | C5 Aanpassen |
| --- | --- | --- | --- | --- |
| ![C1](c1-overzicht.webp) | ![C2](c2-lijst.webp) | ![C3](c3-nieuw.webp) | ![C4](c4-erin.webp) | ![C5](c5-aanpassen.webp) |

Op het [canvas](https://claude.ai/artifact/MvgPj18JNx2qn2iAaEAp1W) kun je erop tikken. Alle maten staan in `ontwerp-c.mjs` en `basis.mjs` in deze map (naslag, geen code van de app). De foto's zijn 390 punten breed.

## Zo wordt het

**C1, je lijsten (Profiel, onderdeel Lijsten).** Zoals op de foto, maar zonder de balk 'Typ een naam voor een nieuwe lijst'. Die balk stond in C1, niet in C3: daar gaat zijn opmerking bij C3 over. De lijsten beginnen dus meteen onder de onderdelen.
- Per lijst: de naam groot (28 punten, vet), rechts het aantal in `rang-1`, daaronder één rij posters van 56 breed die rechts van het scherm loopt. Een lege lijst: 'Nog leeg'. De hele lijst is één knop, de kijklijst staat vooraan.
- De rij 'x lijsten' met '+ Nieuwe lijst' van nu gaat weg. Je favoriete makers blijven eronder staan.

**De plus rechtsboven.** Staat Lijsten open, dan zijn de drie puntjes rechtsboven een plus ('Nieuwe lijst'). Op Profiel, Dagboek en Films blijven het de puntjes van 'Profiel aanpassen'. De plus opent C3.

**C2, een lijst.** Boven een terugknop, en rechts de drie puntjes. Dan de naam groot (34 punten, links), '9 films, jij zag er 6', en de posters in rijen van 4, zonder titel en zonder nummer. Voor VoiceOver blijft de titel er wel. Het beeld, de kleur en de ronde knop gaan weg.

**Het menu van C2** komt van onder in beeld:

| Knop | Wat |
| --- | --- |
| Films erbij | Films zoeken en kiezen |
| Kies er een | Zoals nu: de app kiest, de rest wordt vaag |
| Volgorde | Zoals nu, met 'Zelf op volgorde slepen' |
| Naam wijzigen | Alleen de naam, op de pagina zelf of in een klein venster |
| Films weghalen | De pagina die er al is (`rijen-screen.js`), met kruisjes en 'Zet terug' |
| Lijst delen | Het plaatje in de nieuwe stijl |
| Lijst verwijderen | Rood, pas na een tweede tik |

De knop 'Affiche' vervalt: je eigen lijsten hebben geen kleur en beeld meer. De kijklijst houdt haar eigen menu, met 'Mijn diensten', en kun je niet hernoemen of verwijderen.

**C3, een nieuwe lijst.** Zoals op de foto. Bovenaan typ je de naam, daaronder je films, genummerd, met een kruisje. 'Maken' staat rechtsboven. Het naamveld blijft: anders krijgt een lijst geen naam.

**C4, een film in een lijst zetten.** Zoals op de foto, zonder de balk. Naast 'In welke lijst zet je …?' staat rechts een plus. Die opent C3 met deze film er al in. De plus blijft bovenaan staan, ook bij een lange titel of veel lijsten.

**C5** wordt geen eigen scherm. Alles wat daar kon, zit in het menu van C2.

## Door Claude ingevuld (Laurens mag het omdraaien)

- **De lijsten van vrienden blijven affiches.** Hij schreef 'mijn lijsten', en de affiches bij vrienden vroeg hij dezelfde dag zelf. Dus `lijstPagina`, `afficheKnop`, `afficheBreed` en `afficheMini` blijven bestaan.
- **Het eerste onderdeel van Profiel** toont je lijsten nu als kleine affiches. Die krijgen de stijl van C1.
- **De balk onderin C2, 'Typ een film om hem erbij te zetten', blijft.** Hij noemde hem niet.
- **Je cijfer staat klein op de poster**, zoals overal in de app. Het potloodrondje past niet op een poster van 81 breed.
- **Een nieuwe film komt achteraan.** Dat hoort bij C3 en bij 'Wordt nummer 10' in C4. Nu komt hij vooraan. Zie de valkuil hieronder.
- **Tablet en laptop:** meer dan 4 naast elkaar, zoals bij andere posters. Op elke telefoon precies 4.

## Valkuilen

- **Films gaan nooit kwijt.** `kleur`, `beeld` en `volg` blijven bij de lijst bewaard, ook al zie je kleur en beeld bij jezelf niet meer. Niets hernoemen of opschonen in de opslag, en geen wijziging op de server.
- **De volgorde.** `items` staat met de nieuwste vooraan (`listToggle`, `filmErop`), en geen `volg` betekent nu 'laatst toegevoegd' (`volgVan`). Vrienden krijgen de eerste vier films uit `items`, en `isVersleept` leunt er ook op. Draai `items` dus niet om. Beter: een nieuwe volgorde, 'eerst toegevoegd', die geldt als er niets gekozen is. Dan moet 'laatst' wel echt worden bewaard (`menu-actions.js` en `eigenKeus` laten hem nu weg). Staat een lijst op 'eigen', dan hoort een nieuwe film achteraan in `items`.
- **'Wordt nummer …' moet kloppen** met waar de film echt komt, ook bij een lijst op jaar, titel of cijfer. Reken het uit met dezelfde code als de pagina.
- **Een lijst van films in C3** heeft dezelfde volgorde nodig als de lijst die je daarna ziet. Bij films die tegelijk zijn toegevoegd moet `at` dus verschillen.
- **De kijklijst** gebruikt ook `lijstPagina`, `lijstMenu`-onderdelen en `registerLijstSoort` (`features/kijklijst`). Die gaat mee naar de nieuwe stijl, en houdt haar eigen volgorde.
- **Een lange naam** en grote letters (tot 200%) moeten passen, ook op 320 breed. Voor C1 geldt dat ook voor het aantal ernaast.
- **Een maker** staat alleen bij een film waarvan we alles al hebben (`META.dir`). Is hij niet bekend, toon dan alleen het jaar. Haal er niet voor elke treffer iets extra's voor op.
- **Een eigen film zonder poster** krijgt zijn vervangende vak (`phHtml`), ook heel klein in C1.
- **Heel lange lijsten:** gebruik `core/venster.js`, zoals nu.
- **Wat je half af liet** in C3 staat er nog als je terugkomt (`concept` in `maak-logic.js`).

## Waar het zit

| Wat | Bestand in `src/features/` |
| --- | --- |
| Je lijsten op Profiel | `lijsten/affiche.js` (`lijstenMuur`, `lijstenRij`), gebruikt in `profiel/screen.js` |
| De knop rechtsboven | `profiel/kop.js` (`naamRij`), met `S.cv === 'lijsten'` |
| Een lijst, het menu | `lijsten/screen.js`, `menu.js`, `menu-actions.js` |
| Een nieuwe lijst | `lijsten/maak-screen.js`, `maak-logic.js`, `maak-actions.js`, `maak.css` |
| In welke lijst | `lijsten/kies-screen.js`, `kies.css`; de actie `lnew` opent C3 al met de film erin |
| Slepen en weghalen | `lijsten/rijen-*.js`: blijft, alleen nakijken of het bij de stijl past |
| Delen | `lijsten/share.js` |
| Kijklijst | `kijklijst/screen.js`, `actions.js` |

Proeven die hierdoor veranderen: `test/lijsten*.test.js`, en in `tools/rooktest/` `lijsten.mjs`, `breed-proef.mjs`, `rook.mjs`, `smal.mjs`, `tabbladen.mjs` en `toegankelijk.mjs`.

## Stappen

- [x] 1. C1 en de plus rechtsboven, met de rij op het eerste onderdeel van Profiel
- [x] 2. C2 met het menu, ook voor de kijklijst, en de nieuwe volgorde
- [x] 3. C3, een nieuwe lijst, en 'Films erbij' en 'Naam wijzigen' in dezelfde stijl
- [x] 4. C4, in welke lijst
- [x] 5. Delen in de nieuwe stijl, en code weghalen die niemand meer gebruikt (vrienden gebruiken het affiche nog)
- [x] 6. Telefoon, tablet, laptop, grote letters, Engels, Safari en de klikdoorloop met de echte backup
- [x] 7. Documenten, nieuwe foto's en `VERSION`: [lijsten/README.md](../README.md), `stijl.md`, `ARCHITECTURE.md`, `stand-van-de-code.md`, `later.md` en `stand-voor-marketing.md`
