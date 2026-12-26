# Plan: het nieuwe ontwerp bouwen

Opgesteld op 22 december 2026. Laurens koos het uiterlijk; dit plan zet het om in de app. Het is geschreven om in één keer door te werken, ook als het gesprek tussendoor automatisch wordt samengevat.

**Gekozen:** extreem donkerblauw (sinds 24 december 2026 Nachtblauw, zie [stijl.md](stijl.md)), Start met een Top 10 en Fillem favorites, film en profiel zoals getekend, Zoeken met kleurvakken, en Vrienden met vier knoppen (Activiteiten, Chat, Groepen, Ongelezen), een pagina Samen per vriend en een bioscoopzaal per groep.

Dit plan gaat voor op oudere docs waar die iets anders zeggen over uiterlijk ([stijl.md](stijl.md) tot stap 1 klaar is, [ontwerp-fase2.md](ontwerp-fase2.md) voor de indeling van Vrienden). Voor gegevens, privacy en database blijven die docs gelden.

## Zo werk je

1. Lees dit bestand en [ontwerp/README.md](ontwerp/README.md). Kijk bij **Stand** welke stap de eerste zonder vinkje is.
2. Lees van die stap alleen het stapbestand, de foto en HTML van dat scherm, en de code die erin genoemd wordt. Lees geen andere stappen vooruit en nooit `src/styles/oud.css` in zijn geheel.
3. Bouw de stap. Ruim op wat je vervangt: oude klassen in `oud.css`, ongebruikte teksten, functies zonder gebruiker. Zoek elke klasse eerst op met `grep`; andere schermen gebruiken ze soms ook. Een heel bestand dat niemand meer gebruikt: `git rm` als dat mag (zie hieronder), anders laten staan en bij **Voor Laurens** zetten.
4. Controleer (zie hieronder), en vergelijk elk scherm met de ontwerpfoto.
5. Zet het vinkje bij **Stand** met de versie, schrijf eigen keuzes op bij **Eigen keuzes**, en commit.
6. Begin meteen aan de volgende stap.

Is het gesprek samengevat, of begin je opnieuw? Lees dan dit bestand weer, kijk naar `git log --oneline -15` en `git status --short`, en ga verder bij de eerste stap zonder vinkje. Half werk in `src/` hoort bij die stap.

Wordt een opdracht geweigerd (door Laurens of door de automatische controle), doe hem dan niet op een andere manier: zet hem bij **Voor Laurens** en ga door met de rest.

Loop je vast op iets kleins, kies dan de eenvoudigste oplossing die bij het ontwerp past en schrijf haar op. Lukt een onderdeel echt niet, laat dan de oude werkende versie staan, zet het bij **Voor Laurens** en ga door met de rest. Stop pas na stap 12.

## Mag en mag niet

| Mag zonder te vragen | Mag niet: zet het bij **Voor Laurens** |
| --- | --- |
| Lokaal committen op `fase1` | `git push` |
| De zes lettertypebestanden uit stap 1 downloaden, als Laurens dat in de opdracht goedkeurde | Andere downloads, nieuwe dependencies |
| Testserver op poort 5173, Chrome zonder venster, de iOS-simulator | `supabase db push`, SQL of functies op het testproject of het echte project |
| `node tools/ios-native.mjs` | Vlaggen op afstand, of `vrienden`, `chat`, `groepen`, `reviews`, `melden` aanzetten in `src/flags.js` |
| De twee PGlite-pakketten in de kladmap (stap 11, zie `tools/db-lokaal.mjs`) | Andere bestanden verwijderen, ook niet met een script. Uitzondering: tijdelijke bestanden die je zelf maakte in de kladmap |
| Vervangen bronbestanden in `src/` en de oude lettertypen in `public/fonts/` weghalen met `git rm`, als Laurens dat in de opdracht goedkeurde. Ze blijven in de git-geschiedenis. | |

Verder gelden alle regels uit [CLAUDE.md](../CLAUDE.md). De belangrijkste hier: gegevens ophalen, bewaren en rekenen nooit in een scherm; tekst altijd via `t()` in nl en en; kleuren en maten alleen in `tokens.css`; hooguit 300 regels per bestand; nooit een TMDB-score tonen; TMDB-logo, de TMDB-zin en "Bron: JustWatch" blijven; geen YouTube-speler; `.env` niet lezen; echte gegevens en foto's daarvan alleen in `backups/` of `Claude outputs/` (allebei niet in git).

## Controleren

Na elke bewerking in `src/`, `test/` of `tools/` met Edit of Write draaien check, tests en regels vanzelf. Na wijzigingen via de shell draai je ze zelf. Vóór elke commit, tegelijk:

```bash
npm run check & npm test & npm run regels & npm run build & wait
```

Per scherm:

1. **Naast elkaar.** Maak foto's van de app (zie [ontwerp/README.md](ontwerp/README.md)) en leg ze naast de ontwerpfoto. Let op volgorde, maten, kleuren, lettergewicht en witruimte. Voeg nieuwe schermen toe aan `tools/rooktest/schermen.mjs`.
2. **Twee talen.** Foto's ook met `--taal=en`: niets valt weg, geen melding "Tekst ontbreekt".
3. **Randgevallen.** Leeg (nieuwe gebruiker), laden, geen internet, lange titel, film zonder poster, zelf toegevoegde film, `--breed=375`, `--breed=430`, en `--letters=130`.
4. **Aanraken.** Vegen door een rij opent niets; raakvlakken minstens 44; terug komt uit waar je was, op dezelfde hoogte.
5. **Rooktest.** Pas in `tools/rooktest/rook.mjs` de stappen aan van het scherm dat je veranderde. Draai hem na stap 4, 6, 9 en 12: 0 fouten en waarschuwingen. Teksten verschillen nu met opzet van de referentie; kijk of elk verschil bij het ontwerp hoort.

Draai losse controles tegelijk en foto's in delen (`ALLEEN=…`), dan blijft een ronde rond een minuut.

**Versie en commit.** Stap 1 is versie `12.0`; elke volgende stap die je in de app ziet één hoger (`12.1`, `12.2` …). Verhoog `VERSION` in `src/app.config.js`, draai `node tools/ios-native.mjs` en neem `ios/` en `capacitor.config.json` mee in de commit, net als bij eerdere versies. (Het projectbestand in `ios/` stond al gewijzigd: alleen een buildnummer van `npm run ios`.) Een grote stap mag meer commits hebben, als elke commit werkt.

## Vaste keuzes

Deze zijn genomen. Vraag er niet opnieuw naar.

| Onderwerp | Keuze |
| --- | --- |
| Vrienden openen | Op **Activiteiten**, de eerste van de vier knoppen. Eén constante (`EERSTE_DEEL`) maakt er Chat van. |
| Weg naar een vriend | Gesprek → tik op de kop → Samen. Ook vanaf een naam bij Activiteiten en in een groep. |
| Weg naar een groep | Groepen → groep → zaal met daaronder de activiteit van de groep. De knop **Groepschat** opent het gesprek; de kop van dat gesprek leidt terug naar de zaal. |
| Zaal | Hooguit drie rijen van vijf in beeld. Bij meer mensen rolt de zaal binnen zijn eigen vak; de activiteit eronder blijft staan. Eerst wie het laatst keek. |
| Cijfer op een poster | Klein, doorzichtig, **linksboven**. |
| Top 10 | De echte volgorde van TMDB deze week, ook films die je al zag. Het cijfer op de poster is dat van jou. |
| Fillem favorites | Gemiddeld minstens 3,5 ster, 150 tot 1.500 stemmen, geen grote studio's, niets dat je al zag. De score zie je nergens. |
| "Laatst gezien" | Weg van Start. Staat op Profiel. |
| Demo of echt | De tekenfuncties zijn voor allebei dezelfde. De demo (`flags.vriendenDemo`) laat alles zien; de echte versie blijft achter `flags.vrienden`, `flags.chat` en `flags.groepen`. Laurens test in de iOS-app, dus niets alleen in `DEV`. |
| Stemmen in een groepschat | Alleen in de demo. Voor echt: `docs/later.md`. |
| Echte groepen | Migratie en code worden geschreven en lokaal getest, niet uitgerold. |
| Openingsplaatjes van de webapp | `public/splash/*.png` blijven zoals ze zijn; opschrijven in `docs/later.md`. |
| Oude lettertypebestanden | Weg in stap 1 als Laurens dat in de opdracht goedkeurde. Anders blijven ze staan. |

## Stappen

| Stap | Wat | Bestand |
| --- | --- | --- |
| 1 | Kleuren, letters, statusbalk, iOS-kleur, `docs/stijl.md` | [01-stijl](ontwerp/stappen/01-stijl.md) |
| 2 | Tabbalk, balken, iconen, avatars, vensters met tabbalk | [02-onderdelen](ontwerp/stappen/02-onderdelen.md) |
| 3 | Start | [03-start](ontwerp/stappen/03-start.md) |
| 4 | Film | [04-film](ontwerp/stappen/04-film.md) |
| 5 | Profiel | [05-profiel](ontwerp/stappen/05-profiel.md) |
| 6 | Zoeken | [06-zoeken](ontwerp/stappen/06-zoeken.md) |
| 7 | Vrienden: vier knoppen, Activiteiten, Chat, Ongelezen | [07-vrienden](ontwerp/stappen/07-vrienden.md) |
| 8 | Gesprek, nieuw gesprek, Samen | [08-gesprek-en-samen](ontwerp/stappen/08-gesprek-en-samen.md) |
| 9 | Groepen: zaal, activiteit, groepschat, nieuwe groep | [09-groepen](ontwerp/stappen/09-groepen.md) |
| 10 | De echte versie achter de vlaggen | [10-echt](ontwerp/stappen/10-echt.md) |
| 11 | Echte groepen: migratie en code, alleen lokaal getest | [11-groepen-echt](ontwerp/stappen/11-groepen-echt.md) |
| 12 | Ontdek en de overige schermen, docs, eindcontrole | [12-afronden](ontwerp/stappen/12-afronden.md) |

## Stand

Zet per stap een vinkje met versie en datum.

- [x] 1 Stijl (12.0, 22 december 2026)
- [x] 2 Onderdelen (12.1, 22 december 2026)
- [x] 3 Start (12.2, 22 december 2026)
- [x] 4 Film (12.3, 22 december 2026)
- [x] 5 Profiel (12.4, 22 december 2026)
- [x] 6 Zoeken (12.5, 22 december 2026)
- [x] 7 Vrienden (12.6, 22 december 2026)
- [x] 8 Gesprek en Samen (12.7, 22 december 2026)
- [x] 9 Groepen (12.8, 22 december 2026)
- [x] 10 Echte versie (12.8, 22 december 2026)
- [x] 11 Echte groepen (12.8, 22 december 2026)
- [x] 12 Afronden (12.9, 22 december 2026)

## Eigen keuzes

Wat de bouwer zelf invulde omdat het niet getekend was. Eén regel per keuze, met de stap ervoor.

- 1: een datum op een poster (Ontdek, Binnenkort) is een klein wit vlakje linksonder in plaats van een scheve strook.
- 1: in een rij (niet op een poster) zijn ster en getal van jou allebei geel, van een ander allebei wit.
- 2: in een groep van drie is het eerste vakje van het groepsteken dubbel breed, zoals op de foto (het stapbestand zei het derde).
- 3: "jij gaf 5,0" bij Lijkt op … is geel, zoals het stapbestand zegt (op de foto is het grijs).
- 4: een tik op het affiche toont hem groot. Dat bestond nog niet (het stapbestand dacht van wel), dus het is klein nieuw gemaakt.
- 4: terug, favoriet en delen blijven bovenaan staan als je verder leest, in de kleur van het scherm.
- 4: een titel met een lang woord (vanaf 9 letters) staat ook kleiner, zodat hij niet midden in een woord breekt. Genres staan bij "Alle makers en acteurs".
- 4: "Verwijderen" van de nieuwste kijkbeurt staat in de invoer, naast "Klaar".
- 5: op de foto staat geen tekst meer. Laurens wilde eerst "Jouw films" weg en daarna ook de regel met je films, dit jaar en je kijklijst; de onderdelen staan nu op die plek. De getallen staan nog lager op Profiel, bij je cijfers. Je naam en zinnetje komen op de foto zodra vrienden echt aanstaan, ook dan zonder getallen. De foto is even groot gebleven, maar stopt waar de onderdelen beginnen.
- 5: wissel je van onderdeel terwijl je beeld nog in zicht is, dan blijft het scherm staan. Ben je verder gerold, dan kom je terug waar je in dat onderdeel was.
- 5: op het eerste onderdeel staan hooguit vier lijsten, met daaronder "Alle … lijsten".
- 5: gewone knoppen hebben nu overal hoeken van 8 in plaats van helemaal rond, zoals in het ontwerp.
- 6: op een kleurvak staat de gewone naam ("Lichte komedie"); de foto gebruikt soms de uitleg. Met een feestdag vooraan verschuiven de kleuren zo dat er geen twee bijna gelijke vakken naast elkaar staan.
- 6: onder een maker staat "maakte …" of "speelde in …" met hooguit twee bekende films. "3 films, zoals …" kan niet: TMDB geeft bij het zoeken het echte aantal niet.
- 6: de regisseur onder een zoekresultaat verschijnt als je even stopt met typen; tot dan staat alleen het jaar er. Films op je kijklijst houden hun label.
- 6: de knop naar je kijklijst naast het zoekveld is weg; je kijklijst staat in Profiel.
- 6: keuzeknoppen (pillen) hebben ook hoeken van 8.
- 6: bij een filter zie je steeds hele rijen: eerst 21 films, en als je naar beneden scrolt komen er vanzelf 21 bij (wens van Laurens; op de foto stond nog een knop "Meer films"). "Alles wissen" staat aan het einde van de lijst, en "Bron: JustWatch" erboven.
- 7: in Chat staat een vriendverzoek onder de ongelezen gesprekken, zoals op de foto (het stapbestand zei bovenaan).
- 7: tijden in de lijst zijn 'Gisteren' en 'Zondag', zoals op de foto (de afspraak zei 'gisteren' en 'zo').
- 7: groepen staan in dezelfde volgorde als bij Chat: waar het laatst iets gezegd is, staat bovenaan.
- 8: letters tussen de vrienden in Nieuw gesprek komen er pas vanaf 21 vrienden; bij minder staan ze er niet, zoals op de foto.
- 8: bij een film in een gesprek opent het beeld de film; een tik op de titel laat de tijd en "Verwijderen" of "Melden" zien.
- 8: "Begin over Get Out" zet de film klaar boven het tekstvak. Hij gaat pas weg als je op versturen tikt.
- 8: de rij met vrienden in Samen begint met wie je koos. Kies je daarna een ander, dan blijft de volgorde staan, zodat de rij niet verspringt.
- 8: delen vanaf het filmscherm opent in het voorbeeld meteen het gewone deelvenster van de telefoon, want sturen naar een verzonnen vriend heeft geen zin.
- 9: jouw stoel laat altijd je laatste film zien, ook als die langer dan 30 dagen geleden is. Anders stond er "Jij hebt nog niets gelogd", en dat klopt dan niet.
- 9: in het groepsmenu is dempen een gewone regel met een vinkje, en staan de leden onderaan. Daar was geen ontwerpfoto van. Sinds 13.36 hebben de leden een eigen pagina ([ontwerp/groep-beheren](ontwerp/groep-beheren/README.md)).
- 9: iemand blokkeren doet in het voorbeeld hetzelfde als ontvrienden.
- 10: lukt versturen niet, dan staat "Niet verstuurd" met "Opnieuw sturen" bij het bericht zelf, niet als melding bovenaan.
- 10: lees je verderop en komt er iets binnen, dan blijft je plek staan en verschijnt de knop "Nieuw bericht".
- 10: staan vrienden aan maar chat nog niet, dan is de tab alleen Activiteiten, met een knop om een vriend toe te voegen.
- 10: "Kijkt het liefst op de eerste rij." (iemands zinnetje) staat boven de cirkels van Samen. In het voorbeeld heeft niemand er een.
- 10: het echte werk is getest met een nepserver (`--echt`), niet met het testproject: dat mocht niet veranderd worden.
- 11: geblokkeerde mensen die al samen in een groep zaten, blijven lid maar zien niets van elkaar.
- 11: wie later bij een groep komt, ziet de eerdere berichten niet.
- 11: gaat de laatste beheerder weg, dan wordt wie er het langst in zit beheerder.
- 11: in een groep kun je op ieders naam tikken, ook als je geen vrienden bent; zo kun je iemand vragen.
- 11: iemand uit de groep halen of beheerder maken kan de server. Sinds 13.36 zijn er ook knoppen voor ([ontwerp/groep-beheren](ontwerp/groep-beheren/README.md)).
- 12: Instellingen, je diensten, een lijst, een maker, reviews, het jaaroverzicht en het logboek zijn een heel scherm met een kop en de tabbalk eronder, net als Samen. Een knop "Klaar" of "Sluiten" is daar weg: terug doet hetzelfde.
- 12: het hart van een maker staat rechtsboven in de kop, net als bij een film.
- 12: heb je een account, dan staat bij Instellingen "Je films staan veilig op je account."
- 12: is een venster open, dan slaat VoiceOver het scherm eronder over.
- na stap 12 (13.3, gekozen door Laurens): Profiel heeft vijf onderdelen in plaats van zes. De inhoud van Cijfers staat op Profiel zelf, met de lage grafiek zonder getallen boven de staafjes.

## Voor Laurens

Wat akkoord of een blik van Laurens vraagt. Vul aan tijdens het bouwen.

- `git push` van branch `fase1`.
- Echte groepen uitrollen: migratie 24 en de Edge Function `meldingen-mail` (kent nu ook "groep"), eerst op het testproject en dan op het echte, en pas daarna de vlaggen.
- Ontdek, Instellingen, inloggen en snel raten hebben alleen de nieuwe kleuren en letters. Wil Laurens daar ook ontwerpen voor?
- Mogen deze ongebruikte bestanden weg: `src/core/rating-color.js` (met test en de kleuren `--cijfer-*`), `src/ui/filmcard.js` en `src/ui/shelf.js`?
- Geblokkeerde mensen in dezelfde groep: goed zo, of moet een van de twee de groep uit?

## Eindverslag

Sluit af met één bericht, kort en in gewone taal:

1. Wat er nu in de app zit, per tab één of twee zinnen, en hoe Laurens het op zijn iPhone bekijkt (`npm run ios`).
2. Wat niet lukte of niet getest kon worden, eerlijk en met de reden.
3. De eigen keuzes waar Laurens iets van moet vinden (hooguit vijf).
4. De lijst **Voor Laurens**, met de eerste stap als vraag aan het eind.
