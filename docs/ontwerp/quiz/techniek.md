# De filmquiz: hoe hij technisch in elkaar zit

Het waarom en de regels staan in [plan-quiz.md](../../plan-quiz.md). Hier staat wat de server doet, welke vormen de app krijgt, en waar in de code alles staat. Server en app zijn hier allebei op gebouwd: verandert er iets, pas dan eerst dit bestand aan.

| Migratie | Bestand | Wat |
| --- | --- | --- |
| 37 | `20261225100000_gouden_stoel.sql` | De gouden stoel |
| 38 | `20261225110000_quiz_tabellen.sql` | Tabellen, tijden en instellingen; weken klaarzetten |
| 39 | `20261225120000_quiz_chat.sql` | De chat van de quizgroep, en het gesprek met Fillem |
| 40 | `20261225130000_quiz_prijs.sql` | De kaartjes, de bak in Storage en de mails |
| 41 | `20261225140000_quiz_spelen.sql` | Meedoen, spelen, de uitslag, het beheer en de geplande taak |
| 57 | `20261231170000_quiz_klein.sql` | Drie kleine verbeteringen (keuring van 29 december): nog eens afmelden mag, een vraag houdt zijn nummer, en bij een prijs staat of hij vervallen is |

## De klok

Alles hangt aan zes tijden per week, in `intern.quizzen`. De klok van de server beslist; geen enkele geplande taak hoeft op de minuut te lopen.

| Tijd | Standaard (Europe/Amsterdam) | Vanaf dan |
| --- | --- | --- |
| `open_op` | zondag 13:00, de dag vóór `maandag` | meedoen kan |
| `dicht_op` | zondag 23:59 | aanmelden dicht; er wordt beslist of hij doorgaat |
| `films_op` | maandag 12:00 | de films zijn te zien |
| `start_op` | woensdag 20:00 | vraag 1 |
| einde (`start_op` + 225 s) | woensdag 20:03:45 | eigen punten, chat open |
| `uitslag_op` | donderdag 12:00 | top 5, bericht aan de winnaar |
| `sluit_op` | donderdag 23:59 | groep en chat dicht |

`maandag` is de naam van de week (uniek). De fase volgt uit de klok: `straks`, `open`, `wacht`, `bezig`, `nakijken`, `uitslag`, `voorbij`, of `afgezegd`. De app rekent hem zelf uit (`features/quiz/klok.js`), met de klok van de server.

**Vaste maten** (in SQL en in `klok.js`; `test/quiz-klok.test.js` bewaakt dat ze gelijk zijn): 15 vragen, elke 15 s een nieuwe, 10 s om te antwoorden, 1 s marge voor het internet. Verander je ze later, dan heeft wie de app nog niet bijwerkte de oude maten en krijgt hij de meeste vragen niet te zien. De volgorde die wel goed gaat, staat in [quiz-live.md](../../quiz-live.md#als-er-iets-misgaat).

Vraag `nr` begint op `T = start_op + (nr − 1) × 15 s`.

| Vanaf | Tot | |
| --- | --- | --- |
| T | T + 10 s | `quiz_vraag` geeft de vraag |
| T | T + 11 s | `quiz_antwoord` telt |
| T + 11 s | | `quiz_uitkomst` geeft het goede antwoord. De app vraagt het op een willekeurig moment tussen 11 en 12 s, zodat niet iedereen tegelijk komt. |

**Punten:** goed = `100 + round(50 × overgebleven ms / 10.000)`, dus 150 tot en met 100. Fout, weg of niets = 0. Volgorde in de uitslag: punten, dan aantal goed, dan de minste tijd over de goede antwoorden, dan wie zich het eerst opgaf.

**Wat vastgelegd wordt** (de rest is rekenwerk): `besloten_op` (gaat hij door?), `afgezegd_op` + `afgezegd_om`, `uitslag_gemaakt_op`. Dat doet `intern.quiz_bij()`. Die draait bij elke `quiz_stand` als er iets aan de beurt is, en anders bij de taak van elke 5 minuten. Wie het eerst komt, maakt het.

- Na `dicht_op`: minder dan 5 aanmeldingen = afgezegd (`te-weinig`), voorgoed.
- Vanaf een uur voor `start_op`: geen 15 vragen, of na het verzetten geen enkele die nog telt = afgezegd (`geen-vragen`).
- Na `uitslag_op`: de punten, de plekken, het bericht in de groepschat, en het bericht aan de winnaar.

Gaat er bij dat bijwerken iets mis, dan gaan de quizpagina en het beheerscherm toch open (`quiz_probeer_bij`); de fout staat in het logboek van de database, en de taak van elke 5 minuten probeert het opnieuw.

Staat de quiz uit en doet er niemand mee, dan bestaat die week gewoon niet (`overslaan`).

## Tabellen (schema `intern`, alleen via functies)

| Tabel | Inhoud |
| --- | --- |
| `goud` | Wie een gouden stoel heeft (`user_id`, `films`, `op`). Een trigger op `public.voorkeuren` vult hem: de voorkeur `import` met minstens 50 films, én minstens 50 herkende, geziene films in het account. De server telt die films op het moment dat de voorkeur binnenkomt. De app stuurt hem daarom na de sync nog een keer (`features/import/goud.js`). Het hoogste aantal blijft staan (trigger `intern.import_hoogste`): lees je later een kleiner bestand in, op welk toestel ook, dan houd je je stoel. |
| `quizzen` | Eén rij per week: `maandag`, `genre`, `films` (TMDB-nummers), de zes tijden, `gesprek_id`, `zout` (geheim, voor de volgorde van de antwoorden), wat vastgelegd is, `kaartjes` (valt er iets te winnen?), `versie` (telt elke keer dat er iets klaargezet of verzet is), `verstuurd_op`, `winnaar`, `spelers` |
| `quiz_vragen` | `(quiz_id, nr)`, `vraag` ≤ 120, `antwoorden` (4, elk ≤ 40), `goed` 1–4, `film_id`, `bron`, `niveau`, `gezien_op` (toen de eerste speler hem kreeg), `geschrapt_op`, `gespeeld`, `goed_door` |
| `quiz_deelnemers` | `(quiz_id, user_id)`, `created_at`, `uitgesloten_op` + `reden`, en vanaf de uitslag `punten`, `goed`, `ms`, `plek` |
| `quiz_antwoorden` | `(quiz_id, user_id, nr)`, `keuze` (plek in `quiz_vragen.antwoorden`), `ms`, `weg` |
| `quiz_akkoord` | Het vinkje: `user_id`, `regels` (versie van de spelregels), `op` |
| `quiz_prijzen` | Wie de kaartjes krijgt: `quiz_id`, `winnaar`, `plek`, `gesprek_id`, `tot`, het ingevulde kaartje, `beelden`, `ingevuld_op`, `gestuurd_op`, `vervallen_op` |
| `quiz_mails` | Wat er nog gemaild moet worden (`user_id` null = de beheerder) |

Instellingen in `intern.instellingen`: `quiz` (`aan` of niet; standaard uit), `quiz_minimum` (5), `quiz_films` (50). Uit = er komen geen nieuwe weken bij en niemand kan zich opgeven. Een week die al loopt, loopt gewoon af.

**Een week zonder kaartjes** (`kaartjes: false`, voor de generale repetitie met vrienden): alles gaat zoals anders, met een top 5, maar er is geen winnaar, geen prijs en geen mail, en niemand slaat de week erna over.

## Functies voor de speler

Alle functies geven jsonb. Fouten zijn `P0001` met een sleutel. Tijden zijn ISO-teksten.

### `quiz_stand()`

```json
{
  "nu": "2027-01-10T12:05:00.123Z", "aan": true, "max": 250, "minimum": 5, "films_nodig": 50,
  "mij": { "profiel": true, "geschorst": false, "beheerder": false, "gezien": 31, "akkoord": false, "weer_vanaf": null },
  "quiz": {
    "id": "…", "maandag": "2027-01-11", "genre": "sciencefiction",
    "open_op": "…", "dicht_op": "…", "films_op": "…", "start_op": "…", "uitslag_op": "…", "sluit_op": "…", "kaartjes": true,
    "bezet": 143, "spelers": null, "afgezegd": null,
    "meedoen": true, "uitgesloten": null, "gesprek": "…",
    "films": [603, 157336],
    "punten": { "punten": 1486, "goed": 12, "van": 15 },
    "uitslag": { "top": [ { "plek": 1, "gebruikersnaam": "…", "weergavenaam": "…", "punten": 1932, "goed": 14, "jij": false } ], "plek": 23, "gewonnen": false, "van": 131 }
  },
  "volgende": [ { "id": "…", "maandag": "…", "genre": "…", "open_op": "…", "dicht_op": "…", "films_op": "…", "start_op": "…", "uitslag_op": "…", "sluit_op": "…", "kaartjes": true } ],
  "prijs": { "id": "…", "gesprek": "…", "stand": "invullen", "plek": 1, "tot": "…" }
}
```

- `quiz`: de laatste week waarvan de groep openging (niet een overgeslagen week), tot de volgende opengaat en hooguit 30 dagen. Anders `null`.
- `gezien`: hooguit `films_nodig`; `null` als je al meedoet.
- `kaartjes`: `false` = deze week valt er niets te winnen. Ook bij de weken in `volgende`.
- `weer_vanaf`: gevuld als je won en daarom de volgende week overslaat: het moment waarop je je weer kunt opgeven.
- `afgezegd`: `te-weinig`, `geen-vragen`, `zelf` of `ongeldig`. Dat laatste is een quiz die de beheerder pas na het begin afzegde: de spelers deden dan al mee, dus 'gaat niet door' klopt niet meer, en de app zegt 'Deze quiz telt niet mee'. (In `quiz_beheer` blijft dat `zelf`.) `uitgesloten`: de reden; `meedoen` is dan `false`.
- `bezet`: hoeveel mensen er nu meedoen. `spelers`: hoeveel er echt speelden, vanaf de uitslag. Dat getal ligt dan vast; `uitslag.van` daalt nog als er iemand uitgaat. Zet die twee dus niet naast elkaar.
- `gesprek`: alleen voor wie in de groep zit, tot `sluit_op`.
- `films`: `null` tot `films_op`; daarna een lijst, die leeg is zolang er niets gekozen is.
- `punten`: vanaf het einde, voor wie minstens één vraag instuurde. Anders `null`, ook als je bent uitgesloten. `van` = het aantal vragen dat telt (een geschrapte niet).
- `uitslag`: vanaf de uitslag, alleen voor deelnemers. In `top` alleen wie punten heeft. Zonder naam (`null`) = iemand met wie je een blokkade hebt. `plek` is `null` als je niet speelde. `gewonnen`: de server heeft jou als winnaar. Kijk daarnaar en niet naar `plek`: valt de winnaar weg nadat zijn kaartjes zijn verstuurd, dan schuift nummer 2 op naar plek 1, maar won die niets; en haalde niemand punten, dan won niemand. `van` = hoeveel mensen speelden.
- `volgende`: hooguit vier weken die nog opengaan, zonder overgeslagen weken.
- `prijs`: alleen voor wie de kaartjes krijgt. `plek`: 1 voor de winnaar, en lager voor wie ze doorkreeg; schrijf bij die laatste niet dat hij won. `stand`: `invullen`, `ingevuld`, `gestuurd` of `voorbij`. `voorbij` betekent niet altijd dat de tijd om is: de kaartjes kunnen ook naar een ander zijn, of de winnaar is uitgesloten of geschorst. Schrijf er dus geen reden bij; die staat in het gesprek. Heeft iemand er twee (gewonnen, en van een andere week doorgekregen), dan staat hier eerst wat nog ingevuld moet worden en het eerst verloopt, en anders de laatste. Een verstuurde prijs staat hier tot en met de gekozen dag, en minstens een week na het versturen; daarna vind je hem alleen nog in het gesprek.

### De andere

| Functie | Geeft | Fouten |
| --- | --- | --- |
| `quiz_meedoen(quiz, akkoord, versie)` | de nieuwe stand | in deze volgorde: `niet-gevonden`, `uitgesloten`, `geschorst`, `beheerder`, `geen-profiel`, `dicht`, `gewonnen`, `te-weinig-films`, `oude-app` (er zijn nieuwere spelregels dan `versie`), `geen-akkoord`, `te-veel-vandaag`, `vol` |
| `quiz_afmelden(quiz)` | de nieuwe stand. Vóór de start doe je dan niet meer mee; daarna ga je alleen uit de groepschat. Is het aanmelden net dicht, dan tel je nog mee voor het minimum. Was je al afgemeld, dan krijg je gewoon de stand: geen fout. | `niet-gevonden`, `uitgesloten` |
| `quiz_vraag(quiz, nr)` | `{nr, vraag, antwoorden: [4], over_ms, antwoord: null \| {keuze, weg}}` | `niet-gevonden`, `uitgesloten`, `afgezegd`, `ongeldig`, `te-vroeg`, `te-laat` |
| `quiz_antwoord(quiz, nr, keuze, weg)` | `{keuze, weg}`: wat er staat (het eerste antwoord telt) | dezelfde |
| `quiz_uitkomst(quiz, nr)` | `{nr, vraag, antwoorden, goed, keuze, weg, punten, geschrapt, totaal, aantal_goed, film_id}`. `film_id` (of `null`) is de film waar de vraag over ging, voor het beeld op het doek; bij `quiz_vraag` staat hij er niet, want dat verklapt het antwoord. | dezelfde |
| `quiz_prijs(gesprek)` | `{id, stand, plek, tot, eerste_dag, laatste_dag, film_id, film2_id, bioscoop, dag, dagdeel, ingevuld_op, gestuurd_op, beelden, genre, maandag}` | `niet-gevonden` |
| `quiz_kaartje(prijs, film, bioscoop, dag, dagdeel, film2)` | hetzelfde als `quiz_prijs` | `niet-gevonden`, `te-laat`, `al-ingevuld`, `dag`, `ongeldig` |
| `mijn_quiz()` | alles van jou, voor de download | |

`keuze` en `goed` zijn altijd de plek **op jouw scherm** (1 tot en met 4): elke speler ziet de antwoorden in een eigen volgorde, die uit een geheim van die week volgt. `quiz_antwoord` zegt nooit of het goed was. Bij `weg: true` is `keuze` `null`.

`dagdeel` is `middag`, `avond` of `maakt-niet-uit`. De dag ligt 3 tot 60 dagen vooruit; `eerste_dag` en `laatste_dag` zeggen welke dagen nu kunnen.

## Functies voor de beheerder

Elke functie begint met de controle (`Niet ingelogd`, `geen-toegang`). Wat iets verandert, geeft het antwoord van `quiz_beheer_week` terug.

| Functie | Doet |
| --- | --- |
| `quiz_beheer()` | `{nu, aan, minimum, films_nodig, max, genres, weken: [Week]}`: vijf weken vooruit en acht terug, en elke oudere week waarvan er nog een prijs is |
| `quiz_beheer_week(quiz)` | `{week, vragen, spelers, prijzen}` |
| `quiz_zet_aan(aan)` | de hele quiz aan of uit; geeft `quiz_beheer()` |
| `quiz_zet(quiz, genre, films, vragen, kaartjes, versie)` | wat `null` is, blijft. Genre en `kaartjes` tot de groep opengaat; films (hooguit 8) en vragen tot de start. `vragen` = een lijst van hooguit 15 (`{nr, vraag, antwoorden, goed, film_id, bron, niveau}`) en vervangt alles. Een vraag houdt het `nr` dat de app meestuurt, ook als er nog een lege vóór zit; zonder `nr` telt de volgorde. Twee keer hetzelfde nummer, of een nummer buiten 1 tot en met 15, is `ongeldig`. In het laatste uur moeten het er precies 15 zijn (`te-weinig`). `versie` = die van de week waar de app net naar keek. Veranderde een ander toestel er daarna iets, dan doet hij niets (`tussendoor`); `null` = niet nakijken. |
| `quiz_schrap(quiz, nr, aan)` | een foute vraag telt voor niemand mee; vanaf de start tot de uitslag |
| `quiz_sluit_uit(quiz, naam, reden)` | uit de uitslag en uit de groep; `reden` null = weer terug, een lege reden is `leeg`. Kan ook na de uitslag: de plekken schuiven dan op. Was het de winnaar, dan leest die in het gesprek waarom, en kan de prijs meteen worden doorgegeven. Wie terugkomt, krijgt zijn plek altijd terug: de groep kan daardoor één over het maximum gaan. Wie bij de uitslag al was uitgesloten, kan er achteraf niet meer in (`te-laat`). |
| `quiz_verzet(quiz, tijden)` | `tijden` = de tijden die veranderen (`{"start_op": "…"}`). Tot de uitslag er is. Was de quiz al begonnen, dan begint hij helemaal opnieuw: de antwoorden gaan weg, elke speler krijgt een nieuwe volgorde (nieuw `zout`), en de vragen die iemand al zag (`gezien_op`) zijn geschrapt tot `quiz_zet` nieuwe neerzet. Haalt een speler op datzelfde moment een vraag als eerste op, dan is hij of net op tijd (en telt de vraag niet meer), of hij krijgt hem niet. Lag de server er vanaf het begin uit, dan zag niemand iets en blijven alle vragen staan. `botst` = er loopt dan al een andere week, of hij springt voorbij een andere. |
| `quiz_zeg_af(quiz, af)` | afzeggen, of (`false`) toch laten doorgaan zolang de start nog moet komen. Vóór het opengaan heet dat een week overslaan. `te-weinig` is definitief. |
| `quiz_doorgeven(quiz)` | de kaartjes gaan naar de volgende plek: als de winnaar niet op tijd reageerde, is uitgesloten of geschorst, of geen account meer heeft. `te-laat` zodra ze zijn verstuurd, ook als die winnaar daarna zijn account verwijdert. |
| `quiz_stuur(prijs, tekst, beelden)` | een bericht van Fillem in dat gesprek; met `beelden` zijn het de kaartjes. `beelden` = paden in de bak, eerst zelf daarheen gestuurd, en steeds de hele lijst: wat er niet meer in staat, kan de winnaar niet meer openen. Precies hetzelfde als het laatste bericht (twee keer getikt) doet niets. Kaartjes gaan niet naar een winnaar die is uitgesloten of geschorst (`te-laat`), ook niet als dat gebeurde terwijl de plaatjes nog onderweg waren. Had die ze al, dan mogen er nog wel andere voor in de plaats komen. |
| `quiz_heropen(prijs)` | het invulkaartje mag (opnieuw) ingevuld worden: na het invullen, of als de tijd om was. Wat erin stond, blijft staan; er is minstens drie dagen de tijd. |

Fouten: `niet-gevonden`, `ongeldig`, `te-laat`, `te-vroeg`, `te-weinig`, `geen-vragen`, `botst`, `tussendoor`, `niemand`, `leeg`, `te-lang`.

- **Week:** `{id, maandag, genre, films, …de zes tijden, vragen (aantal), bezet, spelers, geteld, afgezegd, uitslag (boolean), prijs}`. `geteld`: het aanmelden is dicht en de server heeft gekeken of er genoeg waren. Dat gebeurt één keer; meldt iemand zich daarna af, dan verandert dat niets meer. `prijs` is `null` of `{stand, wacht}` (`wacht`: de winnaar schreef en jij hebt nog niet geantwoord). Heeft de winnaar geen account meer en kan een ander ze nog krijgen, dan is `stand` `voorbij` terwijl `prijzen` leeg is.
- **Vraag:** `{nr, vraag, antwoorden, goed, film_id, bron, niveau, gezien, geschrapt, gespeeld, goed_door}`. `gezien`: een speler kreeg hem al te zien; wordt de quiz daarna verzet, dan telt hij niet meer mee.
- **Speler:** `{gebruikersnaam, weergavenaam, punten, goed, ms, plek, gespeeld, weg, uitgesloten, geschorst}`, op volgorde van de uitslag. Tot die er is, is dit de voorlopige stand. `weg` = bij hoeveel vragen diegene uit de app ging.
- **Prijs:** wat `quiz_prijs` geeft, plus `{plek, gebruikersnaam, weergavenaam, vervallen, gesprek, berichten: [{id, van_fillem, tekst, kaart, film_id, created_at}]}`. `vervallen`: de kaartjes gingen al naar de volgende. Deze winnaar kan dan niets meer krijgen, ook niet als die volgende er niet meer is.

## De chat

| Soort | Leden | Lezen | Sturen |
| --- | --- | --- | --- |
| `quiz` | de deelnemers, allemaal `lid` | tot `sluit_op`; daarna bestaat hij voor niemand meer | van het einde van de quiz tot `sluit_op`, niet als hij is afgezegd |
| `fillem` | alleen de winnaar | altijd | altijd, behalve geschorst |

- `gesprekken()` geeft de quizgroep pas als de chat open is. Nieuwe kolom `quiz`: `{id, genre, maandag, open_op, sluit_op}` bij beide soorten, anders `null` (`open_op` = vanaf wanneer de chat open is; bij `fillem` zijn die twee tijden `null`). En `laatste_kaart`: de `kaart` van het laatste bericht.
- `berichten()` heeft een nieuwe kolom `kaart`: `uitslag` (in de quizgroep), `gewonnen`, `doorgegeven` of `kaartjes`, anders `null`. Een bericht van Fillem heeft geen afzender (`gebruikersnaam` null, `van_mij` false). In `tekst` staat het bericht in het Nederlands; bij een `kaart` toont de app zijn eigen tekst, in de taal van de app. Behalve bij `kaartjes`: daar kan de beheerder zelf iets geschreven hebben.
- `groep_leden()` werkt ook voor de quizgroep. Toevoegen, weghalen, hernoemen, beheerder maken en verlaten niet: daarvoor blijft `intern.moet_groepslid_zijn` alleen soort `groep` goedkeuren.
- `groep_leden()` en `gesprekken().gezichten` hebben een veld `goud`.
- Seintje `quiz` (`{g: gesprek, v: 0}`): de quiz is verzet, afgezegd of gaat toch door, of je bent uitgesloten of weer terug. De app haalt dan `quiz_stand` op.
- Een mens mag zich niet voordoen als Fillem of als wie de quiz maakt (`intern.lijkt_op_de_app`, sinds migratie 39): de quiz deelt een prijs uit aan onbekenden. `Filmquiz`, `Quizteam` en `Beheerder van de quiz` mogen dus niet, en ook niet met letters die er alleen op lijken (Cyrillisch, breed, een 1 voor een l): `intern.naam_gelezen` maakt van een naam eerst wat je erin leest. `Filmquizzer` en `Quizkoning` mogen wel. Een vriendengroep mag `Filmquiz` heten, maar geen `Fillem Quiz`.

## Mail, plaatjes en opruimen

- Eén geplande taak, `fillem-quiz`, elke 5 minuten: `intern.quiz_werk()`. Die zet weken klaar, werkt bij, zet mails klaar, ruimt op, en belt de mailfunctie als er iets ligt.
- `meldingen-mail` krijgt dan `{"quiz": true}` en doet alleen de quizmails (`quiz_mail_claim`, `quiz_mail_klaar`). Naar de beheerder: `films` (er staan er nog geen vijf), `vragen`, `vragen-gezien` (na het verzetten tellen ze niet allemaal meer mee), `te-weinig`, `ingevuld`, `schreef` (bij het eerste bericht van de winnaar sinds jouw antwoord, en daarna hooguit elk halfuur), `kopen`, `geen-reactie`. Naar de speler: `gewonnen`, `herinnering`, `kaartjes`, `gaat-niet-door` (alleen bij te weinig aanmeldingen, dus nooit een hele groep tegelijk). Lukt een mail niet, dan probeert hij het zeven keer om de 10 minuten en daarna elke twee uur, tot drie dagen. Een adres op `.invalid` (een testaccount) wordt afgevinkt zonder te versturen.
- De bak `kaartjes` in Storage is besloten: `<prijs-id>/<uuid>.png` (of jpg, webp), hooguit 10 MB en 4 per prijs. De beheerder mag alles, de winnaar alleen lezen wat echt verstuurd is. Een plaatje dat nergens meer bij hoort, haalt `ontdek-opruimen` na een dag weg (`kaartjes_weg_lijst`).
- Bewaartermijnen: deelnemers, antwoorden en de groepschat tot 30 dagen na `sluit_op`; `winnaar` tot 8 weken na `maandag`; de prijs met zijn gesprek en plaatjes tot 90 dagen na het versturen (in het gesprek kan een latere dag zijn afgesproken), of als er nooit kaartjes kwamen tot 90 dagen na de gekozen dag, en als er niets gekozen is tot 30 dagen na de laatste dag om te kiezen; een mail aan een speler 30 dagen. Vragen en genres blijven, daar staat niets van mensen in.
- **Volgorde bij het online zetten:** eerst de migraties, dan de functies `meldingen-mail` en `ontdek-opruimen`, en pas daarna de quiz aan (`quiz_zet_aan`). Stap voor stap: [quiz-live.md](../../quiz-live.md).

## De app

`core/gedeeld/quiz.js` en `core/gedeeld/quizbeheer.js` maken van elk antwoord `{ok: true, …}` of `{fout}`, met tijden in milliseconden en namen in camelCase (`openOp`, `filmsNodig`, `weerVanaf`, `aantalGoed`). De voorbeeldquiz (`features/quiz/demo/`) geeft precies dezelfde vormen.

| Bestand in `src/features/quiz/` | Wat |
| --- | --- |
| `klok.js`, `tijden.js`, `ritme.js` | Rekenwerk zonder scherm: fase, welke vraag, hoeveel tijd, punten; tijden als tekst; hoe vaak de app de stand ophaalt |
| `bron.js` | Kiest de echte server (`echt.js`) of het voorbeeld (`demo/`) |
| `logic.js`, `pagina.js` | Wat elk scherm moet tonen, uit stand en klok |
| `kaart-screen.js`, `pagina-screen.js`, `uitslag-screen.js`, `meedoen.js`, `meedoen-screen.js` | De kaart bij Groepen (en bij Vrienden, voor wie nog geen profiel heeft), de quizpagina, de top 5, het venster 'Doe mee' |
| `delen.js`, `leven.js` | De pagina bijwerken zonder dat er onder je vinger iets verspringt; aftellen en vanzelf verversen, op elk scherm waar iets van de quiz staat; onthouden of er een kaart was (`kb-quizkaart`), zodat de lijst niet verspringt als er geen quiz is |
| `spel.js`, `gordijn.js`, `spel-stand.js` | Spelen, zonder scherm: het verloop van vraag tot vraag, het gordijn dat in tien seconden dichtgaat, en wat er bij elke stand hoort |
| `spelen.js`, `aanraken.js`, `spel-screen.js`, `spel-doek.js`, `spel.css`, `spel-groot.css` | Spelen, op het scherm: een laag over alles heen, geen venster. `aanraken.js` telt wat elke vinger doet |
| `zaal.js`, `zaal.css`, `beelden.js` | De zaal van dichtbij (doek, stoelen), en de filmbeelden die tijdens het wachten al binnenkomen |
| `lokaal.js`, `oefenvragen.json` | Een quiz die op je telefoon zelf draait, met dezelfde regels als de server: het oefenen en het voorbeeld |
| `herinner.js`, `herinner-screen.js`, `agenda.js` | Welke meldingen de telefoon klaarzet; het agendabestand voor de website |

Het invulkaartje en de verstuurde kaartjes staan in `src/features/quizprijs/`, het beheerscherm in `src/features/quizbeheer/`. Met 'Speel ze zelf' speelt de beheerder de 15 vragen van een week vooraf in hetzelfde spelscherm (`openProef` in `spelen.js`): even snel als in het echt, de quiz draait dan op het toestel zelf en er wordt niets bewaard.

### Spelen

- De laag opent vanaf 15 minuten voor de start, of voor een oefening. Het kruisje, Escape en de terugknop sluiten hem; staat er een vraag open waar je nog niets koos, dan vragen ze het eerst. Uitloggen sluit meteen.
- **Aanraken:** de app volgt elke vinger zelf (`aanraken.js`). Een antwoord telt als je je vinger optilt van de rij waar je hem neerzette, bij de vraag die er toen stond. Zo legt een iPhone met twee vingers tegelijk nooit een antwoord vast dat niemand aanraakte, en telt lang indrukken gewoon mee. Past de vraag met de antwoorden niet in beeld (flink ingezoomd), dan rolt het vak ook met je vinger op een antwoord (`.qrolt`). Alleen dan: anders breekt de browser je tik af als je duim een stukje verschuift.
- **Klok:** elke stand en elke vraag meten het verschil met de server (`core/serverklok.js`). De meting met de kortste reistijd telt, en een oude meting wordt langzaam minder waard.
- **Een vraag ophalen:** op T. Zegt de server nee of valt het internet weg, dan komt er snel een nieuwe poging, zolang de vraag openstaat.
- **Antwoord:** meteen vastzetten op het scherm en versturen, tot T + 10,9 s opnieuw proberen. In de eerste 0,3 seconde dat een vraag er staat telt een tik niet (`TE_VROEG`): dan was hij nog voor de vraag ervoor. Sluit je het spel vlak na je antwoord, dan gaat het versturen stil door. Ververs je de pagina of doe je het tabblad dicht, dan maakt de browser het verzoek af (`BIJ_WEGGAAN` in `core/auth/supabase.js`).
- **Slecht bereik** (`houVol` in `spel.js`): kwam er na anderhalve seconde niets terug, dan gaat hetzelfde verzoek er nog eens achteraan, en daarna elke 2,5 seconde nog een, tot er vier onderweg zijn. Het eerste goede antwoord telt, ook als het lang onderweg was: pas na negen seconden geeft de app een verzoek op (`LIMIET.quizSpel`). Twee keer hetzelfde sturen verandert niets. Waren de laatste twee antwoorden traag, dan wacht het tweede verzoek langer: zo krijgt een drukke server er geen dubbel werk bij. Komt het internet terug, dan vraagt de app meteen opnieuw. Meedoen probeert hij zelf ook drie keer.
- **Wat je dan ziet:** staat de vraag er na 4,5 seconde nog niet, dan zegt het gordijn dat je internet hapert. Is je internet weg bij de laatste vraag, dan staat er na de quiz 'Je punten komen zo.', en niet een te laag aantal.
- **Weg:** alleen als de vraag in beeld stond en er nog niets gekozen was. Weg is: het tabblad verborgen, de app op de achtergrond, of op de website een ander venster (`opVerborgen` in `core/levensloop.js`). Het Bedieningspaneel en een batterijmelding tellen niet. Een verborgen scherm haalt nooit een vraag op; ben je op de website in een ander venster bezig, dan zegt het gordijn dat. Ververs je de pagina terwijl er een vraag openstaat, dan telt dat ook als weg.
- **Afgezegd of uitgesloten, en toch weer door:** dan speel je vanzelf verder, ook als je het spel openliet (`bijStand` in `spelen.js`). Had de server je antwoord op die vraag al, dan blijft dat staan.
- **Maten** (`spel.css` en `spel-groot.css`): op een telefoon en een tablet staan de antwoorden onder de vraag, op een laptop met zijn vieren naast elkaar, met de toets erbij. Is het venster laag (tot 440 px hoog, en vanaf 1100 px breed tot 540 px, zoals de browser op de onderste helft van je scherm), dan staat het doek links en de rest rechts. `quizscherm.mjs` meet dat allemaal na.
- Het scherm blijft aan zolang de laag open is (`core/wakker.js`).
- In de wachtruimte haalt de app elke 15 s (met wat spreiding) de stand op, zodat verzetten of afzeggen meteen te zien is.
- **Met 250 mensen tegelijk** (`tools/rooktest/quizdruk.mjs`, 24 december 2026, op de Mac van Laurens met een nagebootst traag internet): de vraag staat er na 0,25 s, voor 95% van de mensen binnen 0,5 s. De database heeft per verzoek minder dan 1 ms nodig, ook met een volle groep. Alle punten klopten, en 300 mensen die zich tegelijk opgaven gaven precies 250 plekken. De proef op het testproject, over het echte internet, moet nog.

### Het beheer

- **Laden:** `index.js` is klein en zit altijd in de app. De rest (`alles.js`) komt erbij als een beheerder Instellingen opent, of als er op dit toestel nog vragen of films staan die naar de server moeten.
- **Nog niet bewaard:** wat je klaarzet staat meteen op het toestel (`toestel.js`, onder `kb-quizvragen` en `kb-quizfilms`, per account en per week, hooguit zestig dagen) en gaat daar pas weg als de server het heeft. Lukt dat niet meteen, dan gaat het vanzelf: kort na het openen van de app, als het internet terug is, na het inloggen en voordat je uitlogt (`core/wachten.js`). Is de app open, dan ook elke minuut, en meteen als er weer een week van de server binnenkomt. Zolang er iets wacht, telt het mee in 'nog niet op je account' en zeggen de schermen wat er wacht en waarom.
- **Misschien bewaard:** kwam er op het versturen geen antwoord, dan weet de app niet wat er op de server staat. Dat telt als nog niet bewaard, ook als je je wijziging intussen terugdraaide, tot de app daar gekeken heeft.
- **Een storing:** lukte het ophalen niet, dan probeert het beheer het elke minuut opnieuw zolang het in beeld is. Is er intussen iets bewaard, dan meteen, want dan doet de server het weer.
- **Nooit stil minder:** staan er op de server vijftien vragen of vijf films, dan worden het er daar alleen minder als je er net zelf een weghaalde. Anders wacht de wijziging tot de lijst weer heel is. De spelers houden dan de oude.
- **Twee toestellen, de films:** de app haalt eerst op wat er op de server staat en past daar alleen op toe wat je hier veranderde. Zijn het er samen meer dan acht, dan wacht de rest hier tot er plek is. Staat een film daar al zoals je wilde, dan valt er niets meer te doen. Dat ziet de app pas als er niets onderweg is: een week van net ervoor zegt nog niets.
- **Twee toestellen, de vragen:** die gaan als hele lijst. Staan er op de server intussen andere vragen, dan kies je welke je houdt. Had je hier niets te bewaren, of kwam alles van hier al aan, dan neemt de app ze over zonder iets te vragen. Draai je je eigen wijziging terug, dan vervalt de keuze, behalve als het andere toestel precies diezelfde vraag veranderde: dan heb je zijn versie nog niet gezien, en kies je toch.
- **Precies tegelijk** (`kijkEnZet` in `logic.js`): kijken en bewaren zijn twee verzoeken. Bewaarde het andere toestel er net iets tussendoor, dan klopt de `versie` niet meer: de server neemt het niet aan (`tussendoor`), en de app kijkt vanzelf opnieuw, hooguit drie keer. Daarna staat er dat het niet lukte, en gaat het een minuut later vanzelf weer. Films van allebei blijven dan staan, en bij de vragen kies je als het nodig is. Een oud verzoek met vragen dat pas veel later aankomt, doet zo ook niets meer: kwam er ergens geen antwoord op, dan stuurt de app ze altijd nog een keer. Voor het genre en de kaartjes geldt dit niet: daar telt de laatste tik, en die zie je meteen.
- **De vraag die je open hebt:** verandert het andere toestel precies die, dan staat de nieuwe er meteen, ook als je in een veld staat. Wat je typt hoort dus altijd bij de vraag die je ziet. Typte je er zelf net iets bij, dan blijft jouw versie staan en kies je in de lijst. Ligt je vinger nog op het scherm, dan telt die tik niet, en verandert het scherm daarna.
- **Te laat:** kon je laatste wijziging (een vraag of een film) pas naar de server toen de quiz al begonnen was, dan vervalt hij. De app zegt dat één keer, ook als je niet bij het beheer bent.
- **'Tik nogmaals'** (`zekerKnop` en `zolang` in `delen.js`): de app onthoudt waar je eerste tik over ging. Gaat dezelfde knop intussen over iets anders, bijvoorbeeld omdat de quiz net begon of omdat je op de laptop nog iets veranderde, dan begint de vraag opnieuw. Zo bevestig je nooit iets wat je niet zag.
- **Twee tabbladen:** heeft een tabblad zelf niets meer te bewaren, dan blijft op het toestel staan wat het andere nog moet versturen.
- **De kaartjes versturen** (`prijs-actions.js`): eerst gaan de plaatjes in de bak, dan kijkt de app of de winnaar net nog iets schreef, en dan pas gaat het bericht weg. Sluit je het venster, dan gaat dat door. Plaatjes die je koos maar nog niet stuurde, horen bij die ene winnaar: gaat de prijs naar een ander, dan zijn ze weg. Is een plaatje intussen uit de bak (`ongeldig`), dan zet de app het er één keer opnieuw in.
- **Doorgeven** (`prijs-actions.js`): ook dan kijkt de app eerst of de winnaar net nog iets schreef. Zo ja, dan gebeurt er nog niets, en lees je dat bericht eerst.
- **Een berichtje dat misschien aankwam** (`praten.js`): de server kent geen nummer voor een bericht dat nog niet weg is. Kwam er geen antwoord, dan kijkt de app bij 'nog eens' eerst of het er al staat, zodat de winnaar het niet twee keer krijgt.
- **Berichten die op antwoord wachten** (`openBerichten` in `taken.js`): voor de server zijn kaartjes een antwoord op alles wat ervoor kwam. De app is strenger: kwam er iets binnen dat er bij je tweede tik nog niet stond, dan blijft dat wachten. Dat geldt ook voor een gewoon berichtje, en voor het doorgeven. Welke berichten geen antwoord nodig hebben, staat alleen op dat toestel (`stil.js`, onder `kb-quizstil`, hooguit honderd). Op een ander toestel geldt alles van meer dan tien minuten vóór de kaartjes als gelezen.

### Vlaggen

`quiz` (de quiz met de server; vraagt `vrienden`, `chat`, `groepen`, `melden` en `goud`), `quizBeheer` (jouw scherm), `quizDemo` (de voorbeeldquiz; uit vóór de App Store), `goud` (de gouden stoel met de server: pas aan als migratie 37 op het project staat).
