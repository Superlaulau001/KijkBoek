# Stap 10: de echte versie achter de vlaggen

**Doel.** Dezelfde schermen, gevuld door de server, zodra `flags.vrienden` aanstaat en er een account is. De vlaggen blijven uit, dus in de app van Laurens verandert er niets en de versie blijft gelijk.

**Lees:** [vrienden-vormen.md](vrienden-vormen.md), `src/core/gedeeld/README.md`, `src/features/vrienden/` (`echt-logic.js`, `echt-screen.js`, `activiteit-logic.js`, `profielvan-logic.js`, `profielvan-screen.js`), `src/features/chat/logic.js`, `src/features/reviews/logic.js`.

## Omzetten

`vrienden/echt-bron.js` geeft de vormen uit vrienden-vormen. De logica voor ophalen, bewaren in het geheugen en opnieuw proberen bestaat al; roep die aan en schrijf hem niet opnieuw.

| Vraag | Bron nu | Let op |
| --- | --- | --- |
| `activiteiten()` | `activiteitStand`, `laadActiviteit`, `meerActiviteit` | `kijkbeurt` wordt `gezien`, `kijklijst` wordt `wilZien`. Neem in `naarItem` ook `lijst_items` mee: de server geeft de eerste vier films van een lijst al. `rev` is alleen gevuld bij een openbare review en wordt `citaat`. |
| `gesprekken()` | `gesprekkenStand` | Alleen gesprekken met een bericht. Naam null = "Verwijderd account". De kleine poster in een rij: alleen als het laatste bericht een film is, want meer stuurt de server niet. |
| `gesprek(id)` | `berichtenStand`, `infoVan` | `kanSturen === false`: in plaats van de invoer staat waarom. |
| `verzoeken()`, `vrienden()` | `tabStand` | `binnen`, `verstuurd`, `vrienden`. |
| `samen(naam)` | `profielVanStand`, `laadProfielVan` | Pas rekenen als `compleet`. Voeg `docsVan(naam)` toe voor de films. Kijklijst alleen als `kijklijst_zichtbaar`. |
| `overFilm(id)` | `haalReviews(filmKey, { vrienden: true })` | Alleen met `reviewsAan()`. |

- De regel onder de naam in een gesprek ("52 films allebei gezien") vraagt alle films van die vriend. Toon hem alleen als dat profiel al geladen is, en anders @gebruikersnaam. Hetzelfde geldt voor cijfer en zin op een filmkaart.
- `core/gedeeld` en `core/store` blijven gescheiden. Vergelijken mag in `features/vrienden/samen-logic.js`, dat van allebei de films als gegevens binnenkrijgt.
- Alles wat een ander typte gaat door `maskeer`; melden kan bij elk profiel, bericht, review en lijst.

## Waar de oude onderdelen blijven

Niets uit `viewEcht` verdwijnt:

| Nu op de Vrienden-tab | Straks |
| --- | --- |
| Nog geen profiel, profiel maken | De hele tab, in plaats van de vier knoppen |
| Vraag over oude reviews (`vraagKaart`), "je account is geschorst", foutmelding | Smalle melding onder de knoppen, in elk deel |
| Verzoeken aan jou | Bovenaan Chat en in Ongelezen. Zonder chat: bovenaan Activiteiten |
| Verzoeken van jou | Zoeken, onder de knop Vrienden: "Verstuurd", met "Intrekken" |
| Zoeken op naam | Zoeken, onder de knop Vrienden: eerst je vrienden, en vanaf drie letters ook "Andere mensen" met "Vraag" |
| Code invullen, eigen code delen | Zoeken, onder de knop Vrienden |
| Lijst met vrienden | Nieuw gesprek en de rij in Samen |

Welke knoppen er zijn: zonder `chatAan()` alleen Activiteiten, zonder knoppenrij en met rechtsboven een knop `ikplus` naar Zoeken, met Vrienden al gekozen (kop dan "Vrienden"). Met chat maar zonder `flags.groepen`: Activiteiten, Chat, Ongelezen.

Tot 13.37 stond het toevoegen van vrienden in Nieuw gesprek. Met `flags.zoekVrienden` uit is dat weer zo.

## Samen met een echt mens

- **Laden:** kop en twee lege cirkels in `vlak-2`; de rest komt als alles binnen is.
- **Vrienden:** zoals de tekening. De bio staat onder de kop in gewone letters.
- **Geen vriend, open profiel:** hetzelfde scherm, met boven de cirkels de knop die bij jullie relatie hoort (vragen, accepteren en weigeren, intrekken). "Samen kijken" valt weg en schrijven kan niet.
- **Privé:** kop, bio, die knop en "De films van Vera zijn privé".
- **Weg, fout, geen internet:** de bestaande teksten, met "Opnieuw".
- **Jezelf:** ga naar de tab Profiel.

## Live

De bestaande aanpak blijft: een seintje, daarna ophalen, daarna alleen het eigen stuk tekenen. Wat je aan het typen was blijft staan, de plek in de lijst ook. Een nieuw bericht terwijl je omhoog leest, geeft onderaan een knop "Nieuw bericht" en springt niet.

## Testen zonder server

Er gaat niets naar het testproject. Breid `tools/rooktest/webkit/nepserver.js` uit met antwoorden op de functies `vrienden`, `zoek_profiel`, `profiel_van`, `films_van`, `lijsten_van`, `activiteit`, `reviews_van_film`, `gesprekken`, `berichten`, `open_gesprek`, `stuur`, `gelezen` en `ben_ik_geschorst`, en op de tabellen `profielen` en `app_vlaggen`, gevuld met `docs/ontwerp/demo.json`. Nu geeft hij op die functies `null`. Geef `probeer.mjs` een optie `--echt` die dit bestand vóór de app laadt en de vlaggen `vrienden`, `reviews`, `chat` en `melden` aanzet (nu zet het de accounts uit). Zoek de precieze vorm van elk antwoord op in `core/gedeeld/`.

## Klaar als

- Dezelfde foto's als in stap 7 en 8, nu met `--echt`, plus: geen profiel, geen vrienden, geschorst, verzoek binnen en verstuurd, privé, geen vriend, geblokkeerd, geen internet.
- Tests voor elke omzetting, met rijen zoals de server ze geeft.
- Met de vlaggen uit is alles precies als na stap 9.
- Oude schermfuncties en hun klassen zijn weg.
