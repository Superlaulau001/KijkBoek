# Later

Verbeteringen en taken die tijdens de herbouw opvallen, maar nu bewust niet worden gedaan.

## Ontwerpfase

- **Wensen van Laurens (10 december, tijdens de accounttest):**
  - ~~De instellingen-pagina helemaal opnieuw ontwerpen (nu een lange lijst; ook het blok 'Account'). 'Alles wissen' en 'Account verwijderen' zijn nu twee rode knoppen en daardoor verwarrend: duidelijk scheiden (bijv. 'Opnieuw beginnen' en helemaal onderaan apart 'Account verwijderen').~~ Gedaan (31 december 2026, 13.59).
  - Startpagina bij de eerste keer openen (nog geen films beoordeeld): meteen aanbevelingen tonen, zonder dat je eerst iets hoeft te beoordelen (bijv. populair, nieuw en de curated NL-lijsten; filmgegevens straks via de server, fase 1 stap 7–8).
  - De mascotte wijst bij die eerste keer naar die knop ("hier kun je snel raten"); zie [mascotte.md](mascotte.md).
- Capacitor-plugins: `@capacitor/keyboard` en `@capacitor/splash-screen` zijn niet nodig: `OpeningViewController` vertelt de pagina zelf over het toetsenbord (13.58) en houdt het opstartscherm vast (13.13). `@capacitor/status-bar` staat er al (altijd lichte tekst, en tik op de statusbalk: `core/bovenaan.js`).
- Safe areas netjes afhandelen in de native app.
- Terugvegen (swipe back) in sheets en schermen.
- ~~App-icoon: een scherp bronbestand van 1024 px~~ Gedaan (22 december, 13.4): `tools/icoon/icoon.svg`, alle maten met `tools/icoon/maak.mjs`. Sinds 13.10 is het de Praatspoel (een filmspoel die ook een tekstballon is) op het blauw van de app: zie [ontwerp/icoon/README.md](ontwerp/icoon/README.md).
- **Inzoomen en grotere letters in de iOS-app.** Op de website kan inzoomen (stap 3 van [plan-website.md](plan-website.md)); in de iOS-app staat het uit (`maximum-scale=1, user-scalable=no` in `index.html`). En de app volgt de tekstgrootte van iOS níét, ook al staan de maten in rem: nagemeten op 23 december met de grootste letters blijft de basis 16 px, terwijl iOS zelf 53 px wil. Oplossing: `<html>` de grootte van `font: -apple-system-body` geven, met een maximum, en daarna elk scherm nakijken. Laurens kiest tot hoe groot.

- **Mascotte: staat uit sinds 13.12** (22 december): Laurens wil hem voor nu niet gebruiken, de code blijft bewaard (`flags.mascotte`, zie [mascotte.md](mascotte.md)). Wat hierna staat, geldt pas als hij terugkomt. Oorspronkelijke wens van Laurens (10 december): een eigen poppetje dat beweegt, zoals bij Duolingo (eigen karakter, geen kopie van hun uil). Claude maakt het: SVG in losse delen met een klein eigen 'rig' (geen dependency, past in de CSP). Stappen: (1) drie conceptschetsen om uit te kiezen (**af**: filmklapper, concept A), (2) de gekozen variant A3 uitwerken met alle stemmingen (**af**: zie [mascotte.md](mascotte.md) en `docs/mascotte-concept.html`; juichen hoort bij mijlpalen, `milestones` in `core/films.js`), (2b) een tweede maatje om uit te kiezen en altijd te kunnen wisselen (**af**: de spoel, zelfde code), (3) feature `mascotte` achter een vlag, met de keuze voor een maatje in Instellingen (lokaal en in het account bewaard) (**af**: op lege schermen en in de melding na loggen/mijlpaal; nog te doen: (4) testen op de iPhone, en eventueel denken tijdens lang laden en 1× per dag hallo), via `feedback('naam')`, pas laden als nodig, stil bij 'Verminder beweging'. De app zegt alleen 'toon blij', zodat een illustrator/Rive-versie later de tekening kan vervangen (Rive vraagt dan `'wasm-unsafe-eval'` in de CSP). Eventueel samen met de definitieve app-naam kiezen.

## Nieuw ontwerp (22 december 2026)

- ~~**Ontwerp gekozen, nog te bouwen (31 december 2026):** een nieuw account en Instellingen, zie [ontwerp/account-en-instellingen](ontwerp/account-en-instellingen/README.md).~~ Gebouwd (31 december 2026, 13.59). Wat er nog open staat: 'Filmpas en Instellingen' onderaan.
- **Nog geen eigen ontwerp:** inloggen (met 'Wachtwoord vergeten') en snel raten. Ze hebben de nieuwe kleuren, letters en koppen, maar dezelfde indeling als eerst.
- **Persoon:** het werk van een maker als affiches in plaats van rijen. **Logboek:** per maand, zoals het Dagboek op Profiel.
- ~~**Iemand uit een groep halen en een tweede beheerder maken**: de server kan het al, maar er is nog geen knop.~~ Gedaan (26 december, 13.36): zie [ontwerp/groep-beheren/README.md](ontwerp/groep-beheren/README.md). Wat nog niet kan:
  - **Een beheerder weer gewoon lid maken.** De server heeft daar nog niets voor, en de app zegt het er ook bij ('Dit kun je niet terugdraaien'). Nodig: een migratie, en een keuze van Laurens: mag dat ook bij wie de groep maakte?
  - **Iemand buiten de groep houden.** Elk lid mag eigen vrienden toevoegen. Een vriend kan wie eruit is gehaald er dus meteen weer in zetten. Idee: onthouden wie een beheerder eruit haalde, en alleen een beheerder mag diegene weer toevoegen. Nodig: een migratie, en een zin in het privacybeleid.
  - **Je eigen berichten weghalen als je niet meer in de groep zit.** De server vindt het goed (`verwijder_bericht` kijkt alleen wie het stuurde), maar de app laat de groepschat dan niet meer zien. Het privacybeleid zegt dat je berichten blijven staan 'tot je ze verwijdert'. Kiezen vóór `flags.groepen` aan gaat: een knop maken, of die zin aanpassen. Het geldt ook als je de groep zelf verlaat.
  - **Een beheerder en een lid met een blokkade ertussen**: ze zien elkaar niet in de ledenlijst (`groep_leden` slaat ze over), dus die beheerder kan dat lid niet weghalen. Een andere beheerder kan het wel.
- **Het streepje boven een klein venster** is op een telefoon ook een knop ('Sluiten'), maar hij is 40 bij 5 groot (`.grab` in `oud.css`). Ernaast tikken en omlaag vegen werken goed. Beter: hem onzichtbaar 44 hoog maken, voor alle kleine vensters tegelijk.
- **Nieuwe groep met veel mensen:** het zaaltje met wie je koos groeit mee en duwt je vriendenlijst van het scherm (bij 30 mensen is het 662 px hoog, bij 249 ruim 4.600). Idee: na drie rijen binnen zichzelf laten rollen, zoals de zaal van een groep.
- **Een volle, drukke groep** (250 mensen sinds 24 december). *Gedaan met de quizgroep:* in een groep met meer dan 30 mensen haalt een open gesprek nieuwe berichten in bundels op (elke 1 tot 3 seconden, bij iedereen op een ander moment), gaan de lijst en `gelezen` samen eens per 10 tot 15 seconden, en haalt wie het gesprek niet open heeft alleen die lijst op (`features/chat/drukte.js`). Uitgerekend voor 250 mensen en 2 berichten per seconde, met één telefoon tegen een nagebootste server (`test/chat-drukte.test.js`), maal 250: van ±1.100 naar ±140 verzoeken per seconde als iedereen het gesprek open heeft, en naar ±20 als niemand het open heeft (dat was ±260, of ±670 als iedereen het eerder die avond wel open had). Meer dan ±160 wordt het niet, ook niet bij 10 berichten per seconde. Was de app weg, of kwamen er in één keer meer dan 100 berichten bij, dan begint het gesprek opnieuw bij de nieuwste 50: één verzoek, hoeveel je ook miste. Een open gesprek doet dat ook elke minuut, in plaats van zo'n bundel: raakt het seintje weg dat iemand iets weghaalde, dan is het bericht binnen een goede minuut toch weg. *Nog te meten op het testproject, vóór de eerste quiz:* (1) of de database dit aankan terwijl er 250 mensen in de app zijn; (2) het moment dat iedereen de groep tegelijk opent (±20.04): 3 verzoeken per telefoon. De lijst na het allereerste bericht is al gespreid over 1 tot 3 seconden, voor wie de quiz geladen heeft; (3) de live-seintjes: die van `gelezen` gaan nu mee in de bundel, maar elk bericht geeft elk lid nog steeds een eigen seintje. Op de rekening telt Supabase er twee per lid (verstuurd en ontvangen), dus 500 per bericht. Telt dat ook zo voor de grens van 2.500 per seconde (Pro), dan ligt die bij 5 berichten per seconde. Daarboven verbreekt Supabase verbindingen, en dan haalt de app elke 15 seconden op. In Pro zitten 5 miljoen seintjes per maand, dus ±10.000 berichten in volle groepen; daarna $2,50 per miljoen. Knelt dat: één live kanaal per grote groep in plaats van één per lid, dat halveert het.
- **Stemmen over een film in een groepschat** staat in het ontwerp en werkt alleen in de demo. Voor echt nodig: een soort bericht met een vraag en twee of drie film-id's, en een tabel met één stem per persoon per bericht.
- **Stip op het Vrienden-icoon** in de tabbalk als er iets ongelezen is. Niet getekend; bekijken samen met de pushmeldingen.
- **Snel raten heeft alleen een knop op de quizpagina**, voor wie nog te weinig films heeft voor de filmquiz (de knop onder de Top 10 ging in 13.6 weg, op verzoek van Laurens). Kiezen of er ook een plek komt voor wie niet meedoet aan de quiz, bijvoorbeeld bij Zoeken of Profiel. Kom je er via de quiz, dan zegt het scherm niet hoeveel films je nog nodig hebt ('nog 12 tot je mee kunt doen'): dat zie je pas als je het sluit.
- **Bioscoopdatum op het filmscherm** kwam ook uit de rij "Binnenkort" op Start. Die rij is weg (13.6), dus de datum staat er alleen nog als je de film vond met het filter "Binnenkort" in Zoeken (`registerReleaseDate` in `film/logic.js`). Beter: de Nederlandse datum bij de film zelf ophalen.
- **Mensen zoeken op hun naam.** In Zoeken vind je iemand nu alleen op het begin van zijn gebruikersnaam (keuze van Laurens, 27 december). Zoeken op de weergavenaam ('Omar de Vries') kan de server nog niet. Nodig: een migratie, en een blik op het privacybeleid.
- **Lijsten** (13.55), wat er nog niet kan:
  - **De kleur en het beeld die een vriend zelf koos** (de lijsten van vrienden zijn affiches, en de app kiest allebei zelf). Sinds 13.55 kies je bij je eigen lijst geen kleur of beeld meer, dus dit heeft pas zin als dat terugkomt. Nodig: `lijsten_van`, `activiteit` en `groep_activiteit` sturen `kleur` en `beeld` uit `extra` mee, en `afficheVanAnder` in `features/lijsten/logic.js` gebruikt ze.
  - **Films weghalen uit je kijklijst op één pagina**, zoals bij een eigen lijst. Nu haal je ze er een voor een af op de filmpagina.
- **'Verborgen pa-rels'** op de tegel in Zoeken: Safari en de iOS-app breken het woord af, terwijl 'parels' op de volgende regel past (`hyphens: auto` op `.kvak b` in `features/zoeken/style.css`). Chrome doet dat niet. Idee: alleen afbreken als een woord echt niet op een regel past.
- **Zoeken op titel** heeft nog een knop 'Meer resultaten'. Bij een filter komen er sinds 13.5 vanzelf films bij als je scrolt; eventueel gelijktrekken.
- ~~**Je naam op Profiel verschijnt te laat** (alleen met `flags.vrienden` aan; gezien met `--echt`): haalt een ander scherm je profiel al op terwijl Profiel vooraf wordt getekend, dan hoort Profiel niet dat het binnen is, want `laadAlsNodig` in `vrienden/echt-logic.js` stopt dan zonder `klaar` te onthouden. De naam staat er pas als Profiel opnieuw wordt getekend. Oplossing: alle wachtende `klaar`-functies onthouden en samen aanroepen. Nodig vóór de vlag aan gaat.~~ Gedaan (`core/gedeeld/wachtend.js`: iedereen die wacht krijgt het te horen).
- ~~Openingsplaatjes van de webapp (`public/splash/*.png`) hebben nog de oude kleuren.~~ Gedaan (13.4, en opnieuw met het nieuwe icoon in 13.10): `tools/icoon/maak.mjs` maakt ze.

## Vóór de release

- ~~iOS: bij het openen is het scherm eerst even zwart.~~ Gedaan (22 december, 13.12). iOS keurde het opstartscherm af, omdat Capacitors plaatje (2732 × 2732) uitgepakt 29,9 MB is en de grens 25 MB. Het plaatje is eruit (`opstartscherm` in `tools/ios-native.mjs`). In de simulator nagemeten: vanaf het eerste beeld blauw, ook in de donkere stand.
  - De drie plaatjes in `ios/App/App/Assets.xcassets/Splash.imageset` worden niet meer gebruikt en mogen weg, als Laurens dat goedvindt.
- ~~iOS: de spoel springt bij het openen ineens in beeld.~~ Gedaan (22 december, 13.13). Het scherm was leeg blauw tot de webpagina iets getekend had (in de simulator 1,5 tot 3,4 s). Nu staat de spoel al op het opstartscherm van iOS, en blijft dat staan tot de pagina zover is. Ook als iOS de pagina op de achtergrond gestopt had, en na het kiezen van een andere taal.
  - Nog bekijken op de iPhone.
  - Voor een volgende wijziging: iOS onthoudt `Assets.car` per app zolang het onderdeel `splashboardd` draait, dus ook na een nieuwe installatie. Een plaatje daarin dat nieuw of kleiner is, ziet het opstartscherm dan niet (het logboek van `splashboardd` meldt dat). Daarom staan `Spoel@2x.png` en `Spoel@3x.png` los in de app.
- iOS: `InfoPlist.strings` (nl + en) voor toestemmingsteksten, zodra de app een toestemming vraagt (push, foto's). De talen zelf staan al in `Info.plist`.
- ~~iOS: het buildnummer (`CURRENT_PROJECT_VERSION`, nu 1) moet bij elke upload naar TestFlight omhoog: automatisch laten doen (bijv. in `tools/ios-native.mjs` of de upload-workflow).~~ Gedaan: het buildnummer is het aantal commits (`tools/ios-native.mjs`).
- ~~iOS: `UIRequiredDeviceCapabilities` staat op `armv7` (standaard van Capacitor); vóór de App Store controleren of `arm64` hoort.~~ Gedaan: `arm64` (`tools/ios-native.mjs`).
- iOS: bij een vol toestel kan iOS de opslag van de WebView wissen. Met de sync van fase 1 is dat geen verlies (lokaal is dan alleen cache); tot die tijd alleen testgebruik.
- iOS: de simulator logt veel `WEBP ... failed`-meldingen bij het laden van afbeeldingen, terwijl de posters wel zichtbaar zijn. Op de iPhone controleren of er ergens een plaatje ontbreekt.
- Apple Developer-account: als persoon of als organisatie (L.H.O. Enterprise; daarvoor is een gratis D-U-N-S-nummer nodig, en dan staat de bedrijfsnaam als verkoper in de App Store). Kiezen vóór de app in App Store Connect komt. Een bedrijf als uitgever maakt de app niet vanzelf commercieel (geen inkomsten), maar check dan de TMDB-voorwaarden.
- ~~De Edge Function voor TMDB (zie roadmap) kan `translations` op de server inkorten tot alleen en + nl: het antwoord is nu ca. 30 KB groter per film.~~ Gedaan (`supabase/functions/tmdb/compact.js`).
- Bundle-ID `nl.lhoenterprise.filmapp` (`capacitor.config.json` en het Xcode-project): ligt vast zodra de app in App Store Connect bestaat. Tot dan nog vrij te veranderen (dan wel opnieuw instellen bij Inloggen met Apple en push).
- ~~`APP_NAME` definitief kiezen~~ Gedaan (22 december, 13.4): **Fillem**. De merkcheck is ook gedaan, zie hieronder bij "Naam".
- ~~`films.json` heeft originele titels~~ Vervallen: films.json is weg (deel C3), zoeken gaat via de server met Engelse titels.
- ~~Fase 1: `films.json` vervangen door zoeken via de server~~ Gedaan (deel C, 11 december).
- ~~De Edge Function voor TMDB (fase 1) krijgt een centrale cache: die moet dezelfde 6-maandenregel volgen (`at` per record, verversen/weg na 180 dagen, net als `core/tmdb/bewaar.js`).~~ Gedaan: `tmdb_cache`, met de ophaaldatum van de server (`_at`).
- iOS, vóór de App Store: `ITSAppUsesNonExemptEncryption = false` staat er sinds 24 december 2026 in (akkoord van Laurens). Nog te doen: een privacy manifest (`PrivacyInfo.xcprivacy`) ontbreekt nog: nagaan welke 'required reason'-API's Capacitor en de plugins gebruiken. Laten zetten door `tools/ios-native.mjs`.
- App Store Connect: privacylabels eerlijk invullen (e-mail, eigen gegevens, berichten; geen tracking) en een eerlijke leeftijdsclassificatie (met chat en gebruikersinhoud waarschijnlijk 12+ of hoger; de app zelf vraagt 16+).
- Scherm 'Licenties' in Instellingen: de fonts (Kop, Tekst, Marquee: herkomst nog uitzoeken, waarschijnlijk OFL, dan moet de licentietekst mee), Capacitor (MIT) en andere open-source onderdelen.
- Gebruiksvoorwaarden: het concept staat klaar (`public/voorwaarden.html`, 23 december 2026). Nog te doen: laten nalezen, en datum en adres invullen.
- **De DSA voor een app van één persoon** (nagelezen op 23 december 2026, in een kopie van de wettekst; geen juridisch advies). Voor kleine bedrijven vervallen de zwaarste regels. Wat blijft: een contactadres, voorwaarden in gewone taal, een meldknop, en uitleg als je iets weghaalt. **Dit mist nog, en moet af zijn voordat vrienden, reviews of chat aangaan:**
  - Is je review, bericht of lijst verborgen, dan zie je dat nu nergens in de app, alleen als je je gegevens downloadt. Is je profiel verborgen of je account geschorst, dan staat er geen reden bij. (Wel sinds de keuring van 29 december: bij een verborgen profiel zegt de app dat je het nu niet kunt wijzigen, met ons mailadres erbij.) Nodig: wat er verborgen is, waarom, of een mens dat besloot, en hoe je bezwaar maakt.
  - Wie iets meldt, hoort niet wat ermee gebeurd is. Nodig: een korte melding als het besluit er is.
  - Bij een bedreiging van iemands leven of veiligheid moet je de politie waarschuwen. Dat hoort in de uitleg voor beheerders.
  - Voor de eerste twee is een databasewijziging nodig. Eerst een schets, dan samen kiezen.
- Naam: de merkcheck van Fillem is gedaan (22 december 2026). Er is geen merk, app of bedrijf met die naam gevonden; zie 'Merkcheck van de naam' in [plan-website.md](plan-website.md). Nog te doen: de naam vastleggen in App Store Connect, want pas dan weet je zeker dat hij daar vrij is, en de check herhalen vlak voor de lancering.
- Accounts beveiligen: tweestapsverificatie + herstelcodes (veilig bewaard) voor GitHub, TMDB, Supabase en Apple. Wie daar binnenkomt, kan de app overnemen.
- Jaarlijks onderhoud: nieuwe Xcode/iOS-versie (Apple eist elk voorjaar een nieuwe SDK) en Capacitor bijwerken. Een herinnering, geen handwerk tussendoor.
- Vóór elke App Store-build: `RELEASE=1 npm run regels`. Zou in de upload-workflow vanzelf moeten draaien. Voor de website is dat al zo: `npm run website:live` draait `RELEASE=website`.
- ~~iOS-app: eigen postercache met datum.~~ Gebouwd: `core/posters.js` achter `flags.posterCacheNative` (aan). Nog op de iPhone testen: posters na een paar dagen ook offline te zien, en geen ontbrekende posters.
- **Eén databasetest voor alle functies samen: niets in `public` werkt zonder account.** Nu staat dat per functie in de tests, dus bij een nieuwe functie kun je het vergeten. Op 1 januari 2027 klopte het op het testproject voor elke functie.

## Besluiten uit de TMDB-check (10 december)

- **Poster op de deelkaart (T1):** blijft voorlopig. De website-voorwaarden van TMDB verbieden afgeleide werken met hun beelden (zoals 'greeting cards'); een deelkaart met poster lijkt daarop. Bij het gesprek over een (commerciële) licentie met TMDB, of eerder als het kan, expliciet vragen of dit mag. Zegt TMDB nee, dan de kaart zonder poster (de bestaande terugval zonder poster wordt dan de standaard). Dit geldt ook voor het plaatje van een lijst dat je deelt (`features/lijsten/share.js`): daar staan sinds 13.55 hooguit zestien posters op. Vraag het dus voor allebei. Zonder beelden blijven de kleur en de naam over; dat kan de code al.
- **Stap 11 (testversie live):** de build bevat sinds 12 december geen TMDB-sleutel meer (alles via de Edge Function). De GitHub-secret `VITE_TMDB_KEY` wordt niet meer gebruikt en mag weg (Settings → Secrets and variables → Actions).
- **Clips:** blijft zoals het is (`flags.clips = false`, geen YouTube-speler). Let op: Clips koos willekeurige films uit films.json, die sinds deel C3 weg is; `clips/reels.js` heeft nu een lege `bron`, dus geen films. Gaat Clips ooit aan, dan eerst een andere bron kiezen (bijv. trending via de server).
- **Dependabot-meldingen:** aanzetten op GitHub (meldt bekende lekken in dependencies; wijzigt zelf niets).

## Gevonden tijdens de herbouw

- ~~`privacy.html` spreekt nog van volgen en volgers ('wie je volgt', 'volgers die je goedkeurt' bij een privéprofiel), terwijl vrienden wederzijds worden (CLAUDE.md). Herschrijven als het vriendenmodel vastligt (fase 2), ook wat 'privé' dan betekent.~~ Gedaan: het beleid spreekt van vrienden, en zegt wat privé betekent.

- ~~`store.exportAll()` ('Mijn gegevens downloaden') bevat sinds fase 1 deel 6 ook de accountgegevens (e-mail, datum aangemaakt, 16+-datum). Voor de AVG moet hij straks ook de swipe-'nee'-lijst en instellingen bevatten, en in fase 2 vrienden, chats en groepen.~~ Gedaan: alles zit erin (`core/store/export.js` en `core/sessie.js`).
- Wat over is van de oude opmaak (`src/styles/oud.css`, ±280 regels: knoppen, velden, rijen, vensters, Clips) gebruikt nog px en losse maten. Omzetten naar tokens en rem als je een onderdeel toch aanraakt.
- ~~Kleuren per cijfer (`core/rating-color.js`) naar tokens.css verplaatsen.~~ Gedaan in nachtwerk C2 (`--cijfer-*`, `--track`).
- ~~Onbereikbare code uit de oude app niet meegenomen in stap 5: plus/min-knoppen bij het cijfer (`data-step`), 'Regisseurs en acteurs' (`drawPeople`, `ratingsPeople`), `miniPerson`, `personScore`, `logHtml`, `peopleStats`.~~ Vervallen: die code bestaat niet meer.
- ~~Zoeken → Studio → 'A24' (snelkeuze) geeft "Geen films gevonden" (was al zo in de oude app). Waarschijnlijk kiest `resolveId('company', 'A24')` een verkeerd bedrijf; uitzoeken.~~ Gedaan: vaste id's (`features/zoeken/snelkeuzes.js`).
- ~~Teksten "Koppel je TMDB-sleutel bij Gegevens" (Zoeken, Jaaroverzicht) kloppen niet meer nu gebruikers geen eigen sleutel invullen; in de ontwerpfase vervangen door een melding 'TMDB is nu niet bereikbaar'.~~ Gedaan.
- Omzetcode v2 → v3 (`core/store/migrate.js`, de v2-tak in `local.js`, `archief.js`, `kb-v3-sinds`) pas weghalen als geen toestel meer de oude app heeft: ruim na stap 11 en na de overstap naar accounts (adopt in fase 1). Ook de rooktest-modus `--v2` kan dan weg.
- Features passen filmdocumenten nog direct aan (`d.logs.push`, `d.logs[i] = …`) en roepen daarna `store.films.put(d)` aan; de store zoekt zelf uit welke kijkbeurten nieuw, gewijzigd of weg zijn. Later eventueel een eigen API (`store.logs.put/remove`), zodat dat vergelijken niet meer nodig is.
- Lijsten worden nu gesorteerd op `created_at` (nieuwste eerst). Lijsten uit een backup-import komen daardoor op hun oorspronkelijke datum te staan, niet meer achteraan.
- ~~Reserve-opslag (localStorage, alleen als IndexedDB niet werkt): een schrijfactie over meerdere stores kan halverwege mislukken (opslag vol), zonder transactie zoals in IndexedDB. Zeldzaam; bij de sync opnieuw bekijken.~~ Gedaan (23 december, 13.24): alles of niets (`core/store/ruimte.js`).
- Na een mislukte migratie ('opslag vol') zie je alleen een korte melding en een lege app. Beter: een blijvende melding met uitleg, en de oude gegevens alleen-lezen tonen.
- ~~`node --test` geeft een ExperimentalWarning over `localStorage`.~~ Gedaan in nachtwerk C4 (`tools/test.mjs`).
- Bij films die niet Engelstalig zijn: de originele titel klein onder de Engelse titel tonen (stap 7 koos voor altijd Engelse titels).
- Als regio US aangaat (`flags.regioUS`): de standaardregio afleiden van de regio van het toestel, in plaats van altijd NL.
- Leeftijdsfilter bij Zoeken gebruikt altijd Kijkwijzer (`certification_country=NL`, `zoeken/cert.js`), ook bij regio US. Bij een echte US-lancering eventueel de Amerikaanse leeftijdsclassificatie (MPAA) per regio.
- Gekozen streamingdiensten per regio onthouden (nu één selectie; Instellingen toont alleen de diensten die in de huidige regio bestaan).
- Laden met alleen tekst ('Laden…') staat nog bij Persoon ('Andere films laden…') en Snel raten: ook plaatshouders geven (`ui/skelet.js`). Het filmscherm heeft ze al.
- `zoeken/screen.js` start zelf het laden (`brMaybeLoad` in `renderResults`); volgens de regels hoort dat in logic/index. Niet verplaatst in nachtwerk C1: `renderResults` wordt op 8 plekken aangeroepen en `brDone` roept hem na elk laadstapje opnieuw aan (dan start hij zo nodig de volgende pagina); verplaatsen kan alleen als die hele lus anders wordt opgezet. Bij de ontwerpfase rechtzetten. Zelfde voor `instellingen/screen.js` (`laadDiensten` geeft de staat terug die het scherm tekent en haalt de lijst op als die er nog niet is): splitsen in 'staat lezen' (scherm) en 'laden' (index/actions).
- ~~Rooktest: timing-ruis in Start, persoon, zoeken.~~ Gedaan in nachtwerk C4 (wachten op `tmdbRustig()`).
- 6-maandenregel, randgeval: lukt het verversen van een eigen film maandenlang niet (film verwijderd bij TMDB, of lang offline), dan blijft de titel in je eigen record staan (anders verdwijnt hij uit je dagboek). De meta zelf gaat wel weg na 180 dagen. Eventueel later een datum per eigen record (`tmdb_at`) en dan een melding.
- ~~'Raad een film aan' opent Instellingen; Clips zegt 'Vul je sleutel in'.~~ Gedaan (10 december).
- ~~Rooktest: streaminglogo's in `attributen` wisselen per run.~~ Gedaan: alt/title van TMDB-plaatjes tellen niet mee (10 december).
- ~~Rooktest: in 'Voor jou vandaag' wisselt soms één aanrader.~~ Vervallen (13.6): die rij is weg van Start.
- **Postercache in de iOS-app** (onderzoek nachtwerk E3): gebouwd op 10 december, zie `core/posters` in ARCHITECTURE. Extra gevonden: staat een poster al als gewone `<img>` in de HTTP-cache van de WebView, dan weigert `fetch` met CORS die kopie; daarom een tweede poging met `cache: 'reload'`. Niet getest: of iOS deze opslag wist als de telefoon vol raakt (mag: het is cache).
- ~~Accounts (fase 1, deel 4): het onderwerp van de mails in `config.jsonc` noemt de naam los van `APP_NAME`.~~ Gedaan (22 december, 13.4): `test/config.test.js` vergelijkt de naam in de mails en het privacybeleid met `APP_NAME`. Op beide Supabase-projecten staat hij ook (22 december).
- ~~Accounts: records van het eerste account blijven onzichtbaar staan als daarna een ander inlogt.~~ Gedaan (11 december, versie 10.40): na inloggen gaan records van andere accounts weg (`core/store/onderhoud.js`), behalve van een account met iets dat nog niet verstuurd is. Blijft over: staat er van zo'n ander account nog een kopie van vóór het overzetten, dan blijft die (hij hoort niet bij wie nu inlogt); in de praktijk alleen bij testers met lokale films.
- ~~Accounts: de ingebouwde mail van Supabase stuurt alleen naar adressen van het team en maar een paar per uur. Vóór andere testers: een eigen maildienst (zie plan-fase1, 'E-mail via een eigen dienst').~~ Gedaan: Brevo, op beide projecten.
- Accounts: de inlogsessie staat in localStorage van de WebView. Als iOS dat ooit wist, moet je opnieuw inloggen (je films staan op de server). Eventueel later `@capacitor/preferences` als opslag voor de sessie.
- ~~Accounts: na uitloggen blijft de kopie van vóór het overzetten tot 30 dagen staan.~~ Gedaan (11 december, versie 10.40): bij uitloggen meteen weg als alles verstuurd is en het account minstens zoveel heeft (`kopieBijUitloggen` in `adopt.js`).
- ~~Accounts: 'Alles wissen' is verborgen zolang je bent ingelogd (wiste ook de lokale films die apart staan, en de sync haalde het account terug). Terug in deel 6, als wissen ook op de server gebeurt.~~ Gedaan (deel 6): eerst op de server, dan op het toestel.
- Accounts (fase 1, deel 6): 'Alles wissen' zonder internet lukt met een account niet (de server moet eerst wissen, anders komt alles terug bij de volgende sync). Kan later met een 'wis-wachtrij' die bij de volgende verbinding eerst wist.
- Accounts (fase 1, deel 6): de Edge Function `account-verwijderen` staat CORS `*` toe. Dat is veilig (zonder geldige sessie gebeurt er niets), maar kan bij de release beperkt worden tot de app (`capacitor://localhost`) en de testversie.
- 'Alles wissen' met een account wist alles van het account (server, dit toestel, andere toestellen) en sinds 27 december 2026 ook je films van vóór je account die nog niet waren overgezet. Niet de instellingen van het toestel (`kb-*`, zoals taal en diensten).
- Accounts (fase 1, deel 6): 'Alles wissen' op je ene toestel, en op je andere toestel had je offline nog iets gedaan: wat je daar ná het wissen máákte, blijft (`naWissen` in `core/store/records.js`); een aanpassing aan iets van ervoor gaat mee weg. Dat is de bedoeling: gewist is gewist.
- Accounts (nagekeken op 23 december 2026): had je films van vóór de accounts, en brak het overzetten af (geen internet) terwijl je met een ánder account inlogde, dan gaan ze daarna niet mee met je eigen account (`adopt.js`, `van-ander`): dat is met opzet, want de app kan niet weten van wie ze zijn. Ze staan nog wel op het toestel, en je ziet ze niet. Zulke films bestaan alleen bij wie de app al vóór 10 december had. Komt het toch voor: opnieuw inloggen met dat eerste account zet ze alsnog over.
- Sync, bekende beperking (gevonden met een toevalsproef, 23 december 2026): haal je op het ene toestel een film weg terwijl een ander toestel, dat net in de reserve-opslag werkt, iets aan die film verandert en meteen daarna opnieuw opent of uitlogt, dan kan er een cijfer zonder kijkbeurt blijven staan. Je haalt de film dan nog een keer weg. Er gaat niets verloren, en het is zo zeldzaam dat een oplossing meer risico geeft dan het probleem.
- Import: had je op één dag twee keer dezelfde film gelogd en op Letterboxd alleen de review veranderd, dan geeft nog eens importeren één kijkbeurt te veel. En wat je in Fillem weghaalde, komt bij nog eens importeren terug.
- ~~Chat: haal je zonder internet een bericht weg en sluit je de app, dan staat het er daarna weer (dat wachten staat alleen in het geheugen).~~ Gedaan: het staat op het toestel (`core/gedeeld/bewaard.js`) en gaat de volgende keer alsnog weg. Log je eerder uit, dan zegt de app dat er nog iets weg moet.
- ~~Accounts (wens van Laurens, 10 december): alle mails in het Engels.~~ Gedaan in de code (plan-fase1-vervolg A2): sjablonen en onderwerp alleen Engels; de app-taal wordt niet meer in de metadata van het account bewaard (werd alleen voor de mailtaal gebruikt). Gaat mee met de `config push` naar het echte project (A3); het testproject heeft nog de tweetalige versie.
- **Vóór stap 5/12 (echt overzetten), uit de controle van 10 december:** de kopie van vóór het overzetten (`kb-adopt-kopie`, `core/store/accountopslag.js`) staat in localStorage, samen met de TMDB-caches (`kb-t-…`). iOS geeft ±5 MB: bij een grote bibliotheek (duizenden films en kijkbeurten) lukt die kopie niet, en dan weigert het overzetten (veilig: er gaat niets verloren, maar het account blijft leeg en de lokale films staan apart). Alleen van belang voor de huidige testers met lokale films (nieuwe gebruikers maken meteen een account). Oplossing: de kopie in IndexedDB (eigen store, DB-versie 4) of de 'lokaal'-records zelf 30 dagen laten staan met nieuwe id's voor de account-versie. Eerst meten met de echte backup hoe groot de kopie is.
- ~~Accounts: wijzigingen die de database blijvend weigert, alleen in de console.~~ Gedaan (11 december, versie 10.40): Instellingen → Account toont 'n wijziging(en) kan niet worden opgeslagen' met 'Wijziging weggooien' (tweede tik = zeker); daarna haalt de sync de versie van de server weer op.
- ~~Accounts: uitloggen kan lang hangen bij heel slecht netwerk.~~ Gedaan (11 december, versie 10.40): hooguit 10 s wachten op de sync (`UITLOG_WACHT_MS`, daarna de waarschuwing 'niet verstuurd'), en stoppen hooguit 5 s; een ronde die daarna nog antwoord krijgt, schrijft niets meer.
- ~~Accounts: records van een verwijderd account of verlopen sessie blijven staan.~~ Gedaan: zie het punt hierboven (opruimen bij inloggen).
- ~~Accounts, vóór de release: `site_url` in `supabase/config.jsonc` staat nog op `http://localhost:3000` (standaard). De mails gebruiken geen links, dus nu geen probleem; bij het echte project op een eigen adres zetten.~~ Besloten: blijft zo, want er staan geen links in de mails (staat erbij in `supabase/config.jsonc`).

## Uit deel B (TMDB via de server, 10 december)

- Functie `tmdb` zonder supabase-js (gewone fetch naar de database en zelf de handtekening van de sessie controleren): kleinere bundel, iets snellere koude start. Alleen als metingen (Server-Timing, logboeken) laten zien dat de koude start echt een probleem blijft; de sessiecontrole zelf is gevoelige code.
- ~~Functie `tmdb`: een rem per gebruiker, tegen misbruik met een gestolen sessie.~~ Gedaan op 28 december 2026 (`supabase/functions/tmdb/gebruikersrem.js`), sinds 29 december op het testproject.
- Lijsten (discover, trending) met een `Cache-Control`-header vanaf de functie, zodat de app ze zelf ook even bewaart (nu: 15 minuten in het geheugen van de app, 6 uur in `tmdb_cache`). Pas zinvol als we meten dat het nodig is (`tmdb_teller`).
- Noodknop: eigen records houden hun TMDB-titels (`films.t`, lijstfilms, namen van makers). Staat de noodknop lang aan, dan die ook leegmaken of vervangen door 'Onbekende film'. Nu bewust niet: de knop is voor een noodgeval, en eigen gegevens wissen is lastig terug te draaien.
- Na de noodknop blijven posters die al op het scherm staan zichtbaar tot het volgende scherm; eventueel meteen opnieuw tekenen.
- `min_versie` toont een balk die je kunt wegklikken (`core/nieuweversie.js`). De knop naar de App Store komt erin zodra `APP_STORE` is ingevuld. Mag een te oude app echt niet meer open, dan is er `appDicht`.


## Website (wens, 11 december)

**Uitgewerkt op 22 december 2026 in [plan-website.md](plan-website.md). Stap 1, 2 en 3 (twee tabbladen, de adressen, en wat in een browser anders moet) zijn gebouwd (23 december 2026).** De schatting hieronder was te laag: twee
tabbladen tegelijk, de terugknop en de voorwaarden van TMDB zaten er nog niet in.

- Laurens wil later misschien ook een website die precies de app is. De app is al een webapp (Capacitor verpakt hem),
  dus online zetten is weinig werk (stap 11 + eigen domein in CORS van de functie `tmdb` en de CSP).
- **In de ontwerpfase meenemen:** elk scherm ook voor een breed scherm ontwerpen (bijv. zijbalk i.p.v. tabs onderin,
  meer posters naast elkaar, film en lijst naast elkaar). Dan kost de website achteraf een paar uur in plaats van 1–3 dagen.
- ~~**Zoeken met een filter** laat steeds 21 films zien, zeven rijen van drie.~~ Gedaan (13.16): altijd zeven hele rijen, hoe breed het ook is.
- **Dezelfde film op twee toestellen veranderen voordat ze gesynchroniseerd hebben** (bijvoorbeeld een van de twee zonder internet). Je kijkbeurten blijven allemaal staan, en het cijfer volgt de laatste kijkbeurt. Maar kijklijst en favoriet, en ook een lijst of voorkeur als geheel, komen van het toestel dat het laatst verstuurt. Dat was altijd al zo; met een website erbij komt het vaker voor. Tussen twee tabbladen speelt het niet.
  Oplossing: bij het ophalen ook samenvoegen met `drieweg.js`. Dan moet het toestel per record onthouden hoe het was bij de vorige sync.
  Al wel opgelost (keuring van 29 december): een toestel dat nog nooit iets ophaalde haalt eerst op en voegt dan samen (`eerstHalen` in `core/store/sync.js`), en kozen twee toestellen samen een vijfde favoriet, dan gaat de laatst gekozen er weer af.
- ~~**De schakelaar Trillen** in Instellingen staat er ook op de website, terwijl een laptop en Safari niet kunnen trillen. Verbergen als `navigator.vibrate` ontbreekt helpt in Safari; Chrome op een laptop zegt dat hij het kan, maar doet niets.~~ Vervallen: die schakelaar staat niet meer in Instellingen, en Safari wordt niet meer om trillen gevraagd.
- **Het grootste JavaScript-bestand is 983 kB** (359 kB ingepakt, in 13.59; vóór de filmpas en de nieuwe Instellingen 904 en 331, op 23 december 575 en 208). Het meeste zit in de teksten (nl en en samen 187 kB), de opslag, de quiz, Vrienden en Zoeken. Voor een eerste bezoek aan de website kan dat kleiner: schermen die je niet meteen ziet (Snel raten, de import, Instellingen, een account maken) pas laden als je ze opent. In de iOS-app maakt het niets uit.
- ~~**Ontdek op een laptop** is nu de telefoon in het midden.~~ Gedaan (13.20): een eigen ontwerp voor tablet en laptop, zie [ontwerp/website](ontwerp/website/README.md#ontdek-a).
- **De foto bovenaan Profiel op een groot scherm** (13.21), drie kleine dingen:
  - ~~Komt je naam erin te staan (`flags.vrienden`), dan wordt de foto op een laptop ongeveer 490 punten hoog.~~ Vervallen: je naam staat sinds 13.41 in de kop.
  - ~~De donkere rand helemaal bovenaan (`.pklok`) is er voor de klok van je iPhone. In een browser heeft hij geen nut.~~ Weg sinds 13.40.
  - De foto is 1280 breed (`w1280`), en wordt op een scherp laptopscherm bijna twee keer vergroot. Dat was altijd al zo. Het enige grotere formaat van TMDB is het origineel, een veel groter bestand: kijken of dat het waard is.
- **Ontdek met echte inhoud:** de knoppen 'Kaartjes' en 'Kijk op Yara's site' zijn dan links, en krijgen een streep onder de tekst. Ook op de telefoon. In het voorbeeld zie je het niet, want daar zijn het gewone knoppen. Oplossing: `text-decoration: none` op `.btn`. Doen zodra `flags.ontdekNieuw` aangaat.
- **Een los toetsenbord aan je iPhone (bluetooth):** dan toont iOS alleen de balk met de pijltjes en het vinkje, en zegt hij dat er geen toetsenbord is. Die balk ligt dan over het schrijfvak van een gesprek. Was altijd al zo (gezien in de simulator, 31 december 2026). Oplossing: in `ios/App/App/CapacitorView.swift` ook meetellen hoe hoog die balk is.
- **Tekstveld in een venster op je telefoon** (webapp): na het typen staat alles 2 punten hoger tot je de pagina ververst (`body.scrollTop` blijft 2). Je ziet het bijna niet, en het was altijd al zo. Oplossing: in `core/viewport.js` de pagina na het typen weer op 0 zetten.
- **Melden zonder account** gaat nu per mail (hallo@fillem.nl). Een bezoeker ziet niets van andere gebruikers, dus dat is genoeg. Komen openbare reviews ooit ook zonder account in beeld, dan moet een bezoeker ze in de app kunnen melden (Europese DSA).
- **Rondkijken in de iOS-app** kan ook, als Apple ernaar vraagt: een app die weinig met een account doet, hoort zonder inlog te werken (richtlijn 5.1.1(v)). Fillem draait om je eigen films, dus verplicht inloggen mag. In `core/bezoek.js` houdt alleen `isNative()` het tegen; ook dan is eerst het akkoord van TMDB nodig.
- ~~**Een proef vraagt iets aan het echte Supabase-project.** In het logboek van 23 december 2026 staan ongeveer 80 verzoeken van de test-Chrome met een verzonnen sessie, allemaal geweigerd (401). Er kan niets mis mee gaan, maar het hoort niet. Uitzoeken welke proef het is, en die verzoeken ook nabootsen.~~ Gedaan (23 december, 13.24): de test-Chrome van de proeven kan niet meer bij het internet (`tools/rooktest/tabbladen-chrome.mjs`). Alleen `rook.mjs`, `probeer.mjs` en `meet.mjs` mogen dat nog.
- **Een proef die soms mislukt als de Mac druk is.** In `tools/rooktest/bezoek.mjs` gaat 'Bij een film: elke knop…' (of 'Op andere plekken…') soms mis als er meer proeven tegelijk lopen: een klik op een knop doet dan niets. Los gedraaid gaat hij bijna altijd goed. Het was al zo vóór 13.25 (nagemeten op 24 december 2026). Uitzoeken: klikt de proef te vroeg, of kan de app echt een klik missen als het scherm net opnieuw wordt getekend?
- ~~**'Automatisch volgt de taal van je telefoon'** in Instellingen staat er ook op een laptop.~~ Gedaan (23 december, 13.24): 'je toestel'.
- Extra bij de website: web push (fase 2, ± 1 dag), Inloggen met Apple op het web (Services ID), één zin in `privacy.html`.

## Grote bibliotheken (nacht van 11 december)

Gemeten in WebKit met 3.500 films (`tools/rooktest/webkit/`). Wat nog kan, met wat ervoor nodig is:

- **Gedaan (11 december, test- en echt project):** zoekopdrachten van de Letterboxd-import (`/search/movie` met titel en jaar, `isImportZoek` in `supabase/functions/tmdb/regels.js`) komen compact en 30 dagen in `tmdb_cache`. Veel gebruikers importeren dezelfde bekende films, dus dan hoeft alleen de eerste naar TMDB. Gewone zoekopdrachten blijven buiten de database.
- **Server, vraagt akkoord (deploy):** de rem in de functie `tmdb` (8 tegelijk naar TMDB per instantie) naar 12–16, als imports van duizenden films te lang duren. TMDB staat ongeveer 40–50 per seconde toe; de rem respecteert 429 al.
- Ter info, capaciteit: een import van 3.000 films kost ongeveer 350 aanroepen van de functie `tmdb` (zoeken en daarna filmgegevens, in bundels van 20). Supabase Free heeft 500.000 aanroepen per maand voor de hele organisatie (echt en testproject samen), Pro 2 miljoen (daarna $2 per miljoen). Met bundels van 50 zou dat ongeveer 140 zijn, maar elke aanroep doet dan meer werk (CPU-limiet van een functie): eerst meten. Houd het verbruik in de gaten zodra er echte gebruikers zijn.
- Een lijst bewaart zijn films als één jsonb (`lijsten.items`, hooguit 1 MB ≈ 25.000 films). Wordt dat ooit te klein: een eigen tabel `lijst_items`. Nu niet nodig.
- Import: zolang de app open is, pauzeert en hervat hij vanzelf. Wordt de app tijdens een import gesloten, dan blijft wat al bewaard is (per 300 films) staan en moet je het bestand nog eens kiezen; dat voegt de rest toe, zonder dubbelingen. Eventueel later: het bestand onthouden en na het openen vanzelf verdergaan.
- Eigen films hebben geen jaar. Bij nog eens importeren herkent de import een eigen film daarom alleen aan de titel; staan er twee eigen films met dezelfde titel, dan komt er een nieuwe bij. Met een jaarveld (ook in `films_v3` op de server) kan dat netjes.
- Met 10.000 films (11.667 records) bleef alles vloeiend, op één moment na: in één keer alles opslaan (backup terugzetten) zat één keer 0,24 s vast (Mac; op een iPhone langer). De eerste sync op een nieuw toestel schrijft ook alles in één keer weg (`omlaag` in `core/store/sync.js`), daar is hetzelfde te verwachten. Eventueel: schrijven in brokken met `adem()` (`core/rust`).
- `core/venster`: de afstand tussen blokken (16 px, gelijk aan de rijafstand van `.g4grid` in `oud.css`) in de ontwerpfase als token voor allebei.
- ~~**Fout, gevonden op 22 december 2026:** `core/venster` tekent blokken van 32 films, maar een rij heeft er 3. Daardoor blijft na elke 32 films één plek leeg.~~ Gedaan (13.16): blokken van 24, deelbaar door 3, 4, 6 en 8.

## Levensloop (N4, 11 december)

- Nog ±25 plekken lezen zelf `navigator.onLine` (zoeken, film, persoon, start, import, clips…). Werkt goed, maar `isOnline()` uit `core/levensloop.js` is de nette plek; omzetten als je die bestanden toch aanraakt. Wil je ooit `@capacitor/network` (betrouwbaarder op iOS), dan hoeft alleen `core/levensloop.js` te veranderen (nieuwe dependency: eerst vragen).
- In de iOS-app telt het Bedieningspaneel of de appkiezer ook als 'achtergrond': bij terugkomen synchroniseert de app meteen. Dat is goedkoop (alleen wat er veranderd is), maar wordt het ooit te vaak, dan een korte rem in `core/sessie.js`.

## Controle fase 1 (11 december, avond, versie 10.41)

Alle code van fase 1 nagelopen (server, accounts, sync, snelheid). Wat opgelost is, staat in
[stand-van-de-code.md](stand-van-de-code.md). Bewust nog niet gedaan:

- ~~**Klok van het toestel:** staat die uren verkeerd, dan ververst supabase-js de sessie te laat en volgen er 401-fouten.~~
  Gedaan (23 december, 13.24): na een 401 één keer verversen en opnieuw proberen
  (`core/auth/supabase.js` en `core/tmdb/client.js`).
- **CORS van de functie `tmdb`** staat ook `.local`-adressen toe (voor `npm run telefoon`). Bij de release beperken tot de
  app en het eigen domein, net als `account-verwijderen` (zie 'Gevonden tijdens de herbouw').
- **`account_stand`:** ingelogde gebruikers mogen hun eigen rij ook rechtstreeks maken en wijzigen (nodig omdat
  `wis_alles()` met hun eigen rechten draait). Wie zijn eigen `gewist_op` vooruitzet, laat alleen zijn eigen andere
  toestellen hun kopie wissen; op de server verandert niets. Netjes maken kan met `wis_alles()` als `security definer`
  (dan alleen nog `select`), met de gebruikelijke voorzorgen (`search_path` leeg). Nu niet nodig.
- **`store.status()`** telt bij elke aanroep alle records langs (hoeveel nog niet verstuurd). Alleen gebruikt in
  Instellingen, bij uitloggen en in tests, dus nu geen probleem; bij tienduizenden films eventueel een teller bijhouden.
- **Reviews:** het typveld op het filmscherm houdt een review op 1.000 tekens; de server staat er 20.000 toe
  (`REVIEW_MAX`). Import en backup houden langere reviews sinds 10.41 heel. Of het typveld ook langer mag, is een keuze
  voor de ontwerpfase.
- **Volgorde bij gelijke sortering:** films die tijdens een sessie van de server binnenkomen, staan in het geheugen
  achteraan in plaats van op key-volgorde (`core/store/geheugen.js`); na een herstart weer op key-volgorde. Schermen
  sorteren zelf, dus dit is alleen te zien bij precies gelijke waarden (zelfde datum en cijfer). Zo was het ook al voor
  films die je zelf toevoegt.

## Openbare reviews (S4, 12 december)

- ~~**Volgorde bij livegang:** eerst migratie 11 op het echte project, pas daarna `flags.reviews` aan.~~ Migratie 11 staat
  sinds 13 december op het echte project; `flags.reviews` blijft uit tot melden en het woordfilter er zijn.
- ~~**Moderatie vóór livegang:** melden, woordfilter en verbergen bij reviews van anderen.~~ Gebouwd in S6b/S6c (achter
  `flags.melden`).
- **Wisselen per review:** op het filmscherm kies je openbaar of privé voor je laatste kijkbeurt. Een oudere kijkbeurt
  met een review kun je nog niet apart wisselen (in de lijst 'Eerder gekeken' staat alleen 'openbaar'). Ontwerpfase.
- **Van vrienden** toont de sheet de nieuwste 50 reviews onder een film (geen 'meer'); van anderen per 20.


## Moderatie (S6, 21 december)

- ~~**Mail als vangnet:** de mail naar de beheerder gaat alleen als iemand meldt.~~ Vervangen door de dagelijkse herinnering
  (zie 'Review ronde 2' hieronder).
- **Woordfilter:** de lijst is bewust kort (nl + en). Uitbreiden als er echte meldingen binnenkomen; geen AI-filter.
- **Beheerscherm:** bewust eenvoudig (geen zoeken, geen geschiedenis van afgehandelde meldingen).

## Review ronde 2 (21 december)

- **Oude mailfuncties opruimen:** `meldingen_te_mailen` en `meldingen_gemaild` (migratie 16) zijn vervangen door
  `meldingen_claim` en `meldingen_vrijgeven` (migratie 19). De nieuwe `meldingen-mail` staat sinds 21 december
  op beide projecten, dus ze mogen weg met een kleine migratie (en hun tests in `beheer.test.sql`).
- **Lijsten melden** (punt 22): gebouwd in migratie 23 (met akkoord). Een verborgen lijst ziet alleen de eigenaar nog;
  de lijst zelf verandert niet. Later eventueel: de eigenaar laten zien dat zijn lijst verborgen is (nu alleen in zijn
  download).
- **Dagelijkse herinnering aan de beheerder** (punt 19, vervangt het 'mail als vangnet'-punt hierboven): gebouwd in
  migratie 22 (pg_cron + pg_net, adres zet de functie zelf). Nadeel bewust geaccepteerd: de functie is zonder sessie
  aan te roepen; dat geeft hooguit één herinnering per 23 uur, nooit meer mail.
- **Noodknop `tmdbUit` via de API:** de trigger `app_vlag_gewijzigd` (migratie 3) wist de cache met een `delete` zonder
  `where`. Zet je de vlag in het dashboard, dan werkt dat. Via de API weigert Supabase het. Komt er ooit een knop in de app
  die deze vlag zet, geef die `delete` dan eerst een `where true`.
- **Woordfilter app = server:** `test/woordfilter-server.test.js` vergelijkt de lijsten. Een nieuw woord = de lijst in
  `core/moderatie/woordfilter.js` aanpassen én een nieuwe migratie die `intern.tekst_toegestaan` opnieuw maakt.

## Opstartmeting (21 december, versie 10.48)

Gemeten op de iPhone (159 films) met de opstartmeting (`core/meting`, Instellingen → Opstartmeting) en in WebKit met
3.500 films (scenario `opstart`). Uitkomst: **niet onze code**. Bij elke hapering was de app zelf vrij ('app bezet 0':
de hartslag kwam op tijd); al ons werk kost een paar ms (tab opbouwen 1–8 ms, maatje ±0,2 ms per beeld).

- Gewoon openen (vanaf het beginscherm): geen haperingen tijdens het openingsscherm, het toetsenbord de eerste keer
  0,09–0,17 s, elke tik of toets binnen 20–70 ms in beeld.
- Direct na installeren via Xcode (▶): ±1,2 s stilstand tijdens het openingsscherm en ±2,7 s als het toetsenbord voor
  het eerst opent, terwijl de app vrij was. Waarschijnlijk de debugger van Xcode (die meldt elk systeemonderdeel dat iOS
  laadt, bijv. voor het toetsenbord) of de eerste start na installeren. Controle als het ooit nodig is: Xcode → Product
  → Scheme → Edit Scheme → Run → 'Debug executable' uit, dan ▶ en meten.
- Een tik op een poster in een horizontale rij wacht 54–67 ms op de 'click' (knoppen 20–30 ms): iOS kijkt eerst of je
  wilt vegen. Alleen aanpakken als het traag voelt (bijv. openen bij `pointerup` zonder beweging).
- `flags.meten` mag aan blijven tijdens het testen; uit vóór de release (`RELEASE=1 npm run regels` bewaakt dat).

Ideeën voor als bibliotheken groot worden (duizenden films). Nu niet nodig; eerst meten met het scenario `opstart`:
- `prerender` (core/shell) bouwt alle verborgen tabs na de start en na elke wijziging. Die tabs starten ook verzoeken
  (Ontdek-planken, suggesties van Zoeken, volledige gegevens van de kijklijst) en vragen posters op: 25–37% van alle
  posters is voor een tab die je niet ziet. Mogelijk: pas bouwen bij het eerste bezoek, of geen posters in een verborgen tab.
- `opRustigMoment` (core/rust) wacht op iOS een vaste tijd (geen `requestIdleCallback`), dus uitgesteld werk valt net na
  het openingsscherm.
- De open tab tekent opnieuw na elke lading TMDB-gegevens (hooguit eens per 800 ms), ook bij gegevens van de achtergrondrij.
- ~~Start rekent bij elke keer tekenen veel opnieuw (`recentFilms`, `allLogs`).~~ Vervallen (13.6): de rijen die dat deden zijn weg.
- `touchmove`-luisteraars die niet passief zijn laten iOS bij het vegen op JavaScript wachten. Ze staan nu alleen nog op het
  venster zelf (`film/stars.js`) en op een losse zegel (`start/zegel-*.js`), niet meer op de hele pagina.

## Uiterlijk: nog te doen (21 december 2026)

- Op de iPhone nog bekijken: voelen de trilling bij de sterren en het vegen door de rijen goed.
- Maatje op Start en Profiel staat niet meer in beeld; `startGroet`, `profielMaatje` en `startStemming` (met test) worden niet gebruikt. Laat ze staan: Laurens wil de code van het maatje bewaren (22 december).
- ~~Fout, ook al in 10.48: sommige gesynchroniseerde films hebben een lege titel.~~ Opgelost (22 december, 13.4): de server bewaart geen titels, en de app vulde ze alleen in als hij de film nog moest ophalen. Nu ook na elke sync en bij het openen (`vulTitels` in `core/tmdb/meta.js`), en schermen gebruiken `titelVan` uit `core/films.js`.
- ~~Genres op de filmpagina en in het jaaroverzicht staan in het Engels, op Ontdek en Zoeken in het Nederlands.~~ Gedaan (`genreNaam` in `features/zoeken/filters.js`).
- ~~Het app-icoon heeft nog de oude kleuren.~~ Gedaan (22 december, 13.4).
- **Zoeken met heel grote letters op de kleinste telefoon** (320 breed, letters van 200%): de kop 'Waar heb je zin in?' breekt per letter af, omdat 'elke week anders' ernaast blijft staan. Beter: laat die regel eronder vallen als het niet past. Gezien op 28 december, was al zo.
- Niet meer in gebruik, mag weg na akkoord van Laurens: de kleuren `--cijfer-*` in `tokens.css`. (`rating-color.js`, `filmcard.js`, `shelf.js` en de klassenfoto zijn weg sinds 24 december 2026.)

## Makers op Ontdek zetten: later

- Wat je invulde overleeft het afsluiten van de app niet. Bewust: een foto en naam van een ander horen niet op je toestel te blijven staan. Is het lastig, bewaar het dan tussendoor op de server zodra het vinkje en de naam er zijn.
- Kies je een nieuwe foto en lukt het bewaren daarna nooit meer, dan blijft die foto in de bak staan. De functie `ontdek-opruimen` neemt hem niet mee: die ruimt alleen foto's op die ooit bij een maker hoorden.

## Filmpagina: later (24 december 2026, 13.31)

- **'Ander affiche of beeld kiezen'** in het menu van een film. De server geeft nu één affiche en één beeld per film door: de functie `tmdb` moet dan ook `images` toestaan en doorgeven (`regels.js` en `compact.js`), op het testproject en het echte project. De keuze past bij de film in `extra`, net als `kop`. Met meer beelden kan de filmstrook ook langer worden.
- **Instagram rechtstreeks openen** vanuit 'Instagram-verhaal'. Nu gaat het plaatje via het deelvenster van je telefoon. Rechtstreeks kan alleen met een extra pakket in de iOS-app.
- **De sterren die openklappen na 'Gezien'** (`.fmster` in `features/film/menu.css`): de hoogte beweegt mee (`grid-template-rows`), en dat rekent de app per beeldje zelf uit. Bij het zoekveld haperde zoiets (28 december 2026, gemeten in de iPhone-simulator; zie 'Beweging' in [stijl.md](stijl.md)). Hier niet gemeten, en Laurens zei er niets over. Valt het op, laat het venster dan schuiven met `transform`.

## Browserproeven die soms misgaan (24 december 2026)

- `bezoek.mjs` ("Bij een film…", "Op andere plekken…") en één keer `breed-proef.mjs` (kleurbanen, en ook een keer de pijlen bij een rij): op een drukke Mac komt er soms één tik niet aan. Nog eens draaien is goed. Gaat ook mis zonder het makersscherm. Zoek uit of de proef te vroeg tikt, of dat de app een snelle tik negeert. Ook `tabbladen.mjs` ("Een review aanpassen en meteen verversen…") ging een keer mis toen er drie series tegelijk draaiden: hij meet of er binnen vier seconden typen al is opgeslagen.
- `bekend.mjs` ("App Store zonder makers…", telefoon) ging op 28 december één keer mis (de app vroeg twee keer of er makers zijn, in plaats van één keer) toen er vier series tegelijk draaiden. Los daarna vijf keer goed.
- ~~Bij `npm test` ging `store-onderweg` één keer mis, omdat het toestel de klok van de server schat.~~ Gedaan (27 december 2026): de server onthoudt het nummer van het laatste pakket (migratie 42). Zodra die op beide projecten staat, kan het schatten met de klok uit `core/store/onderweg.js`.
- Bij `npm test` ging ook `film-typen` ("de pagina was weg voordat de aanpassing bij je films stond…") een keer mis op een drukke Mac, en daarna weer goed. De test wacht 30 milliseconden tot de opslag open is. Beter is wachten tot de aanpassing echt bij de film staat.
- `smal.mjs` ("Kleine knoppen in Instellingen, op de Kijklijst…") ging op 25 december één van de drie keer mis: bij een willekeurige film van de Kijklijst was 'Andere kiezen' op een scherm van 320 breed 37 punten hoog te raken in plaats van 44. Waarschijnlijk hangt het af van welke film hij pakt (het raakvlak van de maker erboven). Laat de proef alle films van de Kijklijst nalopen, dan weet je bij welke.
- Bij `npm test` ging op 25 december één test over het verwijderen van je account mis ('mislukt' in plaats van 'onzeker', `account-weg` of `account`), toen de Mac heel druk was; meteen daarna weer goed. De tests wachten daar 60 milliseconden tot je bent ingelogd.
- `quizbeheer.mjs` ("kaartjes kiezen, weghalen en sturen met de toetsen") ging op 31 december één keer mis toen er zes proeven tegelijk draaiden: na het kiezen stond je op 'Haal kaartje 3 weg' in plaats van op 'Stuur'. Meteen daarna weer goed. Niet uitgezocht of het aan de proef ligt of aan de app.
- `lijsten.mjs` ("Een nieuwe lijst: de plus, de naam…") ging op 31 december één keer mis op een drukke Mac: tussen kijken en tikken kwam het antwoord van de server binnen, en stond er een andere film onder het veld. Los daarna drie keer goed. Iemand die net op dat moment tikt, kan dus ook de verkeerde film kiezen. Beter: laat de eerste film staan zolang je vinger erop is.

## Filmquiz: later (25 december 2026)

- **De kaartjes van de winnaar zonder internet.** Je bekijkt ze als plaatje van de server, en de app onthoudt ze zolang hij openstaat. Sloot iOS de app intussen en heb je bij de bioscoop geen bereik, dan zie je ze niet, tenzij je ze zelf bewaarde met de deelknop. Beter: na de eerste keer bekijken op het toestel bewaren, tot de dag na de film. Let op: weg bij uitloggen, en niet in de backup.
- **Alleen het quizbeheer laadt pas als een beheerder Instellingen opent** (`features/quizbeheer/index.js`). Het beheer van de makers kan net zo: dat scheelt iedereen bij het openen nog eens 55 kB.
- **Een agenda-afspraak loopt niet mee** als je de quiz verzet: het bestand staat dan al in iemands agenda. De meldingen van de iPhone-app gaan wel mee.
- **Een uitslag die niet lukt, zie je nergens.** Gaat er op de server iets mis bij het maken van de uitslag, dan probeert hij het elke vijf minuten opnieuw en staat de fout alleen in het logboek van de database. Op het beheerscherm staat dan nog steeds 'De uitslag komt … om 12.00', ook als dat al geweest is. Kleinste stap: een kwartier na `uitslagOp` zonder uitslag iets anders zeggen (`standKop` in `features/quizbeheer/woorden.js`), en je dan ook mailen.
- **Je inlogsessie verloopt precies tijdens een vraag, en het internet hapert dan ook nog:** de app wacht dan eerst op het verversen van de sessie, en je kunt die vraag missen. Een sessie duurt een uur, dus het is zeldzaam. Beter: de sessie verversen zodra je de zaal binnenkomt (`core/auth`).
- **Een antwoord dat in een gat van zeven seconden of meer valt:** is je internet terug, dan vraagt de app meteen de vraag opnieuw, maar een antwoord dat nog onderweg was wacht op zijn eigen volgende poging. Meestal is die op tijd. Beter: in `kijk()` (`features/quiz/spel.js`) ook het antwoord meteen nog eens sturen.
- **Drie berichten van Fillem blijven Nederlands in de Engelse app:** 'We hebben niets van je gehoord', 'Je staat niet meer in de uitslag' en 'Je staat weer in de uitslag'. Ze gaan alleen naar een winnaar, en de vragen zijn ook alleen Nederlands. Wil je dit wel, geef ze dan een eigen `kaart`, zoals de andere berichten.
- **De gouden stoel van anderen in de quizgroep:** in een gewone groep zie je wie er een gouden stoel heeft, bij de quiz alleen die van jezelf. In de top 5 kan het ook (het veld staat al in `groep_leden()`), maar daar leek het bij een proef op een prijs voor nummer 1.
- **Snel raten:** sluit je het en open je het binnen een kwart seconde weer, dan kan je laatste keuze verloren gaan (`features/snelraten/logic.js`). De film komt dan gewoon weer langs. Was al zo vóór de quiz; gelezen in de code, niet nagespeeld.
- **Makers op Ontdek, op een laptop:** mis je het vinkje voor toestemming, dan schuift de hele pagina mee in plaats van alleen het formulier (`mkrEerst` in `features/makers/index.js`, `scrollIntoView`). Schuif daar `#panel` zelf. Alleen Laurens ziet dit scherm.
- **Een gesprek met een vriend waarin nog niets staat:** ververs je de pagina daar (of open je het adres), dan zegt de app 'Dit gesprek bestaat niet (meer).' De lijst met gesprekken (`gesprekken()`) slaat een gesprek zonder berichten over, en na het verversen weet de app dus niet meer met wie het was. Beter: vraag de server dan met wie het is, en open het lege gesprek. Was al zo vóór de quiz.
- **Gelezen berichten in het quizbeheer** staan alleen op het toestel waarmee je de kaartjes stuurde (`features/quizbeheer/stil.js`). Schreef de winnaar vlak voordat je ze stuurde, dan zie je dat op een ander toestel niet meer als je het langer dan tien minuten liet liggen. Voor de server zijn kaartjes een antwoord op alles wat ervoor kwam, dus er komt ook geen mail meer over. Beter: de server laten onthouden tot welk bericht je las.
- **Je sessie kwijt, en een ander account op hetzelfde toestel:** zijn al je films verstuurd, dan ruimt de app dat account op, met de vragen en films voor de quiz die nog niet bewaard waren. Log je zelf uit, dan waarschuwt hij wel. Alleen voor jou als beheerder.
- **Een half getypte beoordeling van een ander account** gaat weg als iemand op dat toestel uitlogt (`features/film/concept.js`, bij `wis`). Het seintje zegt sinds de quiz om welk account het gaat (`e.account`), dus het kan net als in `features/quizbeheer/toestel.js`. Was al zo vóór de quiz.
- **Twee wijzigingen in dezelfde milliseconde,** terwijl de eerste onderweg is: de sync denkt dan dat er niets meer te sturen is (`updated_at` in `core/store/sync.js`). Waarschijnlijk ging daardoor de proef 'A, B en de telefoon veranderen tegelijk van alles' (`tabbladen.mjs`) één keer op de vijftig mis. Was al zo vóór de quiz.
- **Knoppen die even uitstaan terwijl er iets laadt** (`disabled`): met een toetsenbord of VoiceOver raak je dan je plek kwijt zolang het duurt. Daarna zet het venster je weer op die knop (`maakVolger` in `core/dom.js`). Beter: `bezigAttrs` (`features/instellingen/logic.js`), dan blijf je er gewoon op staan. Het gaat om `film/reviews.js`, `reviews/screen.js`, `mijnprofiel/screen.js`, `melden/screen.js`, `chat/gesprek-screen.js`, `vrienden/mensen-screen.js` en `menu-screen.js`, en de schermen van de makers en het beheer. Was al zo vóór de quiz.
- **'Lees verder' bij de reviews van een film, met een toetsenbord of VoiceOver:** tekent het venster zich opnieuw, dan sta je soms op 'Lees verder' van een andere review, of nergens. Alle knoppen zien er voor de app hetzelfde uit. Geef de knop `data-act="revopen"` in `features/film/reviews.js` ook `data-i="${r.i}"` mee: uitgeprobeerd, dan gaat het goed. Was al zo vóór de quiz.
- **De melding 'Op je kijklijst gezet' met 'Aan lijst toevoegen' (bij Activiteiten, in een groep en bij een film in een gesprek), met een toetsenbord of VoiceOver:** sluit je daarna alles, of gaat de melding vanzelf weg terwijl je op die knop staat, dan sta je nergens meer. Laat `saveBar()` in `core/savebar.js` met `onthoudFocus(document.body)` onthouden waar je stond, en laat `hideSaveBar()` je daar terugzetten als je nog in de balk staat. Is er niets onthouden, doe dan niets: anders mislukt `zegel.test.js`. Uitgeprobeerd: dan gaan alle drie de plekken goed. Was al zo vóór de quiz.
- **`flags.profielSync` aanzetten** zodra migratie 44 op het echte project staat (na 34 t/m 43). Dat kan ook op afstand, via `app_vlaggen`. Tot dan staan je profielfoto, naam en zin alleen op je toestel. `RELEASE=1 npm run regels` houdt een App Store-build tegen zolang hij uit staat.
- **Je naam en je zin staan straks op twee plekken** (fase 2): bovenaan je eigen Profiel (alleen voor jou) en bij je profiel voor vrienden (naam en bio, `features/mijnprofiel`). Je naam gebruikt nu al die van je profiel voor vrienden als je er een hebt. Voeg de zin en de bio samen zodra `flags.vrienden` aangaat.
- **Je profielfoto ook voor vrienden:** dat vraagt een opslagbak op de server en iemand die foto's nakijkt (Apple-richtlijn 1.2). Eerst overleggen, zie [roadmap.md](roadmap.md).
- **Profiel op een liggende tablet:** in het kaartje met je gemiddelde breekt 'gemiddeld' net af (Safari, venster van 1180 breed). Iets minder ruimte in de kaartjes is genoeg (`.ctegels`).
- **Een aangetikte rode stoel in een groep** (`--zaal-stoel-aan`): de naam erop heeft een contrast van 4,30, en 3,95 terwijl je rolt. Onze grens is 4,5. De gouden stoel houdt daarom zijn eigen stof en krijgt een lichte rand; dat kan bij de rode ook. Was al zo vóór de quiz.

- Wie de app al had in de opslag van vóór versie 3 (alleen als webapp, dus alleen Laurens' testopstellingen) houdt na 'Alles wissen' een onzichtbaar archief op het toestel (`core/store/local.js`).
- Website: wie rondkijkt, een account maakt en de pagina ververst voor de code is ingevuld, staat weer als bezoeker in de app. Eén tik op 'Inloggen' brengt het codescherm terug (`core/sessie.js`, `begin`).

## Filmpas en Instellingen (31 december 2026, 13.59)

- **`flags.pasSync` aanzetten** zodra migratie 58 (`20261231200000_paskleur.sql`) op het echte project staat (op het testproject sinds 1 januari 2027). Dat kan ook op afstand, via `app_vlaggen`. Tot dan staat de kleur van je pas alleen op je toestel. `RELEASE=1 npm run regels` houdt een App Store-build tegen zolang hij uit staat.
- **`flags.adresWijzigen` aanzetten** zodra de mail met de code op de server staat: [adres-live.md](adres-live.md).
- **De twee noodremmen opruimen.** Bevallen het nieuwe account en Instellingen, haal dan na een paar versies `flags.filmpas` en `flags.instellingenLijst` weg, met wat er alleen nog voor het oude scherm staat: `features/instellingen/screen.js`, het venster `services`, het oude formulier in `features/account/screen.js`, en de slots `rijen` en `acties` van `registerSettingsPart`.
- **Al tijdens het typen horen dat een gebruikersnaam bezet is.** Nu hoor je dat meteen na de code uit je mail (keuze van Laurens). Eerder kan alleen met een migratie: de server geeft dat antwoord nu alleen aan wie is ingelogd. Er hoort dan ook een rem bij, anders kan iemand er namen mee verzamelen.
- **De tabbalk op de kleinste telefoon** (320 breed): de knoppen zijn 50 hoog in een vak van 48, dus ze steken 2 punten uit. Je ziet er niets van. Was al zo vóór dit ontwerp.

## Bewegingen (31 december 2026)

- ~~**Een lijst op een laptop, met een toetsenbord:** in het naamveld van een lijst (`textarea#ln`) en in 'Typ een film om hem erbij te zetten' (`input#lerbij`) zie je niet dat je erin staat, behalve aan de knipperende streep. Geef ze dezelfde rand als de andere velden. Gevonden met `tools/rooktest/toegankelijk.mjs` (`lijst-nieuw` en `lijst-naam`); was al zo in 13.55.~~ Gedaan (`features/lijsten/groot.css`).
