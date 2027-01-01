# Nieuw account en Instellingen: keuze en bouwplan

Gekozen door Laurens op 31 december 2026: **C, 'Je filmpas'**, voor een nieuw account en **1, 'De lijst'**, voor Instellingen. Gebouwd op 31 december 2026, in versie 13.59; wat er in de app anders is dan in de schets staat [onderaan](#anders-dan-in-de-schets). De opdracht om te bouwen staat in [prompt-account-en-instellingen.md](../../prompt-account-en-instellingen.md).

Wat hij vroeg: bij een nieuw account alles wat je verwacht (gebruikersnaam, leeftijd en zo), maar het mag niet lang duren. En een menu voor Instellingen dat gebruiksvriendelijker is.

- Aanklikbaar, met de andere ontwerpen erbij: [nieuw account](https://claude.ai/artifact/LU8PTUAYoUU8JDAkb5jzcM) en [Instellingen](https://claude.ai/artifact/EKfHnxkvcwfppHgf9xvg38). Alleen Laurens kan ze openen. De tweede pagina daar heet 'Zo is het nu'.
- Bron voor maten, kleuren, teksten en gedrag: [schetsen/C-filmpas.dc.html](schetsen/C-filmpas.dc.html) en [schetsen/1-lijst.dc.html](schetsen/1-lijst.dc.html). In elk bestand zit het hele ontwerp, ook de vensters en de fouten. Lees ze als code: los openen in een browser werkt niet. Neem de maten over in klassen met variabelen uit `tokens.css`, geen inline stijlen.
- Noor Visser, haar code en de films zijn verzonnen. In de schets vult de knop een voorbeeld in als er niets staat; dat hoort niet in de app.

## C. Je filmpas

| 1. Naam en kleur, leeg | 1. Ingevuld | 2. Leeftijd en wie je films ziet |
| --- | --- | --- |
| ![De pas is nog leeg](foto/C1-Leeg.webp) | ![Naam en gebruikersnaam staan op de pas](foto/C2-Naam.webp) | ![Geboortedatum, en wie je films ziet](foto/C3-Geboren.webp) |

| 3. Hoe je inlogt | De code | Klaar |
| --- | --- | --- |
| ![E-mailadres en wachtwoord](foto/C4-Inloggen.webp) | ![De code uit je mail](foto/C5-Code.webp) | ![De pas is open, met plek voor vier films](foto/C6-Klaar.webp) |

De pas staat steeds bovenaan en vult zich terwijl je typt.

| Stap | Wat je invult | Wat er kan gebeuren |
| --- | --- | --- |
| 1. Van wie is deze pas? | Naam, gebruikersnaam (volgt je naam tot je hem zelf verandert), een van zeven kleuren | '@noor is al bezet'. Onderaan: 'Al een account? Inloggen' |
| 2. Wanneer ben je geboren? | Dag, maand, jaar. En wie je films ziet: Iedereen (staat aan) of Alleen vrienden | 'Deze datum klopt niet'. Jonger dan 16: 'Fillem is er vanaf 16 jaar. Op 14 maart 2028 ben je welkom.', en er wordt niets bewaard |
| 3. Hoe log je in? | E-mailadres en wachtwoord, met een oog om het te bekijken | 'Nog 3 tekens', 'Zet er ook een cijfer in'. Boven de knop staan de voorwaarden en het privacybeleid |
| Check je mail | Acht cijfers (in de schets zes: onze server stuurt er acht); de laatste verstuurt vanzelf | 'Stuur opnieuw', 'Ander e-mailadres' |
| Je pas is klaar | Vier favoriete films, mag later | 'Deel je pas met vrienden', 'Neem je films mee van Letterboxd', 'Naar Fillem' |

**Bewust niet gevraagd:** telefoonnummer, adres, geslacht, je wachtwoord twee keer. Een foto en vrienden komen pas als je binnen bent. Inloggen met Apple komt later.

**De geboortedatum bewaren we niet.** Hij wordt op het toestel nagekeken en gaat nergens heen. Naar de server gaat alleen `leeftijd16_op`, net als nu.

### Wat er beweegt

| Waar | Beweging |
| --- | --- |
| De vraag en de knop | Woord wordt woord |
| Een veld dat klopt | Rondje wordt vinkje |
| Kleur kiezen, en wie je films ziet | De ring en het vak gaan naar je keuze; op de pas wordt het oog een slot |
| De streep bovenaan | Loopt door naar de volgende stap |
| De hoofdknop | Vertelt hoe ver hij is: 'Account maken…', 'Code controleren…' |
| Aan het eind | **Nieuw:** de pas klapt open (460 ms). Dit was een voorstel bij het ontwerp dat Laurens koos |

Bewust stil: je naam op de pas, die komt er letter voor letter bij. Geen gloed en geen boog.

## 1. De lijst

| Instellingen | Wie ziet je films | Meldingen | Streamingdiensten |
| --- | --- | --- | --- |
| ![Het hoofdscherm](foto/1a-Instellingen.webp) | ![Wie ziet je films](foto/1b-Wie-ziet-je-films.webp) | ![Meldingen](foto/1c-Meldingen.webp) | ![Streamingdiensten](foto/1d-Streamingdiensten.webp) |

| Je films en gegevens | Account | Opnieuw beginnen | Over Fillem |
| --- | --- | --- | --- |
| ![Je films en gegevens](foto/1e-Films-en-gegevens.webp) | ![Account](foto/1f-Account.webp) | ![Wat weggaat en wat blijft](foto/1g-Opnieuw-beginnen.webp) | ![Over Fillem](foto/1h-Over-Fillem.webp) |

Alles op één scherm. Rechts staat wat er gekozen is, en elke regel opent een eigen pagina.

| Regel | Wat erin zit | Waar dat nu staat |
| --- | --- | --- |
| Je naam, met een pen | Profiel aanpassen | `features/mijnprofiel` |
| Wie ziet je films | Iedereen of Alleen vrienden, en geblokkeerde mensen | `mijnprofiel` (`zetOpenbaar`), `vrienden/mensen-screen.js` |
| Meldingen | De twee herinneringen van de filmquiz | `features/quiz/index.js` (`herinnerBlok`) |
| Streamingdiensten | Aanvinken wat je hebt, met de JustWatch-regel | sheet `services` |
| Taal | Automatisch, Nederlands, English | `instellingen/screen.js` |
| Jouw code | Groot in beeld, delen, nieuwe code na een tweede tik | `mijnprofiel` (`mijnCode`, `vernieuwCode`) |
| Je films en gegevens | Aantallen, of alles op je account staat, Letterboxd, downloaden, **Opnieuw beginnen** | `instellingen`, `import`, `account` |
| Account | E-mailadres en wachtwoord veranderen (nieuw), en onderaan **Account verwijderen** | `account` |
| Over Fillem | TMDB-logo en de verplichte zin, privacybeleid, voorwaarden, versie | `instellingen`, `account` |
| Uitloggen | Met de waarschuwing als er nog iets niet verstuurd is | `account` |
| Beheer (staat niet in de schets) | Backup, opstartmeting, Makers op Ontdek, filmquiz beheren. Alleen voor Laurens | `dev`, `meting`, `makers`, `quizbeheer`, `beheer` |

'Opnieuw beginnen' (nu 'Alles wissen') en 'Account verwijderen' staan expres op twee verschillende pagina's. Allebei vertellen ze eerst wat weggaat en wat blijft, bieden ze aan je gegevens te downloaden, en vragen ze een tweede tik.

### Wat er beweegt

De titel wordt de naam van de pagina, en de pagina schuift van opzij. Het rondje wordt een vinkje, een schakelaar gaat om. Kom je terug, dan verandert het woord achter de regel. Er is niets nieuws nodig. De rest van de lijst staat stil.

## Nagekeken in de code: hier gaat het anders mis

1. **Of een gebruikersnaam vrij is, kan de app nu alleen vragen als je bent ingelogd.** `gebruikersnaam_vrij` en `maak_profiel` zijn er alleen voor `authenticated` (migratie 7 en 8), en stap 1 komt vóór het account. Gekozen: in stap 1 kijkt de app alleen naar de vorm, en meteen na de code naar de echte naam. Is hij bezet, dan kies je daar een andere. Zo hoeft de database niet te veranderen. Wil Laurens 'is al bezet' al tijdens het typen, dan is er een migratie nodig, met een rem op hoe vaak je het mag vragen.
2. **iOS kan de app sluiten terwijl je je mail opent.** `core/auth/poortstand.js` onthoudt alleen het scherm en het e-mailadres. Naam, gebruikersnaam, kleur en wie je films ziet moeten daarbij. Het wachtwoord nooit, en de geboortedatum ook niet.
3. **Lukt het profiel maken niet** (geen internet, naam bezet), dan heb je al wel een account. Dat moet later afgemaakt kunnen worden, zonder dat je vastzit. Oude accounts, ook dat van Laurens, hebben geen pas: die mogen gewoon door en maken er een als ze willen.
4. **`flags.vrienden` staat uit**, en `aan()` in `mijnprofiel/logic.js` hangt daaraan. Zonder aanpassing zijn de regels 'Wie ziet je films' en 'Jouw code' er dus niet. Toon een regel alleen als hij echt iets doet.
5. **De kleur van je pas heeft nog geen plek op de server.** `voorkeuren` neemt alleen namen aan die in de check staan (migratie 44). Bewaar hem eerst op het toestel, zoals `profielfoto` met `profielSync` uit. De migratie schrijven en lokaal testen mag, op een project zetten niet zonder akkoord.
6. **Er zijn nu twee namen:** `profielnaam` (eigen voorkeur, bovenaan Profiel) en `weergavenaam` (tabel `profielen`). Vul ze bij een nieuw account met dezelfde naam.
7. **E-mailadres veranderen bestaat nog niet** in `core/auth/supabase.js`. Het vraagt een code op het nieuwe adres en een eigen mailsjabloon naast `bevestigen.html` en `herstellen.html` in `supabase/templates`. De instelling op de server zetten vraagt akkoord.
8. **Wachtwoord veranderen:** `secure_password_change` staat aan, dus de server wil een verse login. Vraag het oude wachtwoord en log daarmee eerst opnieuw in.
9. **`public/privacy.html` moet mee**, in het Nederlands en het Engels. §7 zegt dat je je leeftijd 'bevestigt'; dat wordt 'je vult je geboortedatum in, en die bewaren we niet'. Bij je rechten staat 'Gegevens → Mijn gegevens downloaden', en die plek verandert. De kleur is een nieuw gegeven.
10. **Veel bestanden kennen het venster `settings`** (onder andere `makers`, `quiz`, `quizbeheer`, `beheer`, `dev`): die tekenen zichzelf opnieuw met `topS()?.k === 'settings'`. Zoek daarop voordat je de indeling verandert. De onderdelen komen binnen via `registerSettingsPart`.
11. **De website heeft ook Instellingen**: met eigen adressen (`flags.adressen`), op een laptop, en voor wie rondkijkt zonder account (dan alleen Taal en Over Fillem).
12. **Een tik in een tekstveld op iOS** heeft eigen regels voor soepel bewegen: zie 'Bewegingen' in [stijl.md](../../stijl.md#bewegingen). Test de stappen met het toetsenbord open; de pas mag het veld niet wegdrukken.

## Door Claude ingevuld, en door Laurens bevestigd in zijn opdracht van 31 december 2026

- De pas krijgt daarna een vaste plek achter je naam bovenaan Instellingen, met 'Deel je pas'. Profiel zelf blijft zoals het is.
- De vier films op de pas zijn dezelfde als je favorieten op Profiel, dus geen tweede lijst.
- Of een naam bezet is, hoor je na de code (punt 1 hierboven).
- De pas klapt open aan het eind.

## Anders dan in de schets

Gekozen tijdens het bouwen, door Claude. Laurens mag ze omdraaien.

**Een nieuw account**

- **De code uit je mail heeft acht cijfers**, niet zes: zo staat onze server ingesteld.
- **Klopt een veld niet, dan staat eronder in woorden wat er mist**, en de cursor staat er al. Het schudt niet.
- **Op het toetsenbord gaat 'volgende' naar het volgende veld.** Bij je geboortedatum gaat dat vanzelf na twee cijfers, en ook als je snel tikt raakt er geen cijfer kwijt.
- **Geen mail gekregen?** Onder de code staat dat je bij je spam kunt kijken, en dat er niets komt als er al een account met dit adres is. De server zegt dat zelf niet, want dan kan iedereen nagaan wie er een account heeft.
- **Valt het internet weg vlak na de code, of sluit je de app:** je bent gewoon binnen, met de melding 'Je account is er. Je filmpas maakt de app vanzelf af.'
- **De pas blijft aan het eind heel even dicht** (0,16 seconde) voor hij openklapt, anders is het begin op een iPhone niet te zien.

**De pas**

- **Je profielfoto staat erop** als je er een hebt.
- **Een lange naam** krijgt kleinere letters of twee regels.
- **Bovenaan Instellingen** opent je naam de pas, en de pen Profiel aanpassen.
- **Een film kiezen** begint met je films met de meeste sterren. Een tik op een film op je pas haalt alleen het hartje weg: de film en je cijfer blijven.
- **Jouw code** staat al op je eigen pas, net als in de schets. In het plaatje dat je deelt komt hij pas als vrienden aan staan (`flags.vrienden`), en de regel 'Jouw code' in Instellingen ook: tot dan kan niemand er iets mee.
- **De kleur** heeft een eigen vlag (`flags.pasSync`) en migratie 58. Die staat sinds 1 januari 2027 op het testproject, nog niet op het echte. Tot dan blijft de kleur op je toestel.

**Instellingen**

- **Na 'Opnieuw beginnen'** houd je je account, je naam, je foto, je zin, je pas en je streamingdiensten. Het venster noemt alleen wat er bij jou echt is.
- **Bij 'Account verwijderen'** is een zin gebleven: 'Haal de app ook van je andere toestellen: tot dan blijft daar een kopie staan.'
- **Je wachtwoord veranderen:** daarna log je op je andere toestellen opnieuw in. **Een ander e-mailadres** vraagt eerst je wachtwoord.

## Bouwplan

Instellingen eerst: daar verandert niets aan de server, en de pas heeft er daarna een plek. Elke stap eindigt met een groene controle, een vinkje hier en een lokale commit.

- [x] **1. Hoofdscherm van Instellingen**, achter een nieuwe vlag, met de lijst en wat er gekozen is.
- [x] **2. De pagina's erachter**: wie ziet je films, meldingen, streamingdiensten, taal, jouw code, over Fillem, en Beheer.
- [x] **3. Je films en gegevens, en Account**: opnieuw beginnen en verwijderen met het venster dat vertelt wat weggaat.
- [x] **4. Wachtwoord en e-mailadres veranderen.** Het e-mailadres blijft uit tot het mailsjabloon op de server staat: [docs/adres-live.md](../../adres-live.md).
- [x] **5. De pas als onderdeel**, los van het account maken: leeg, ingevuld, open, met de zeven kleuren.
- [x] **6. Account maken in drie stappen**, met de code, onthouden waar je was, te jong, en een bezette naam na de code.
- [x] **7. De pas is klaar**: vier films, delen, Letterboxd, en de vaste plek in Instellingen.
- [x] **8. Afronden**: laptop en tablet, Engels, VoiceOver, 'Verminder beweging', privacybeleid, proeven in `tools/rooktest`, `stijl.md`, `stand-van-de-code.md`, `later.md` en `VERSION`. Foto's uit de app naast de foto's hierboven leggen.
