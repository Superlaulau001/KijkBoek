# Stand van de code (momentopname 24 december 2026, versie 13.25, branch `fase1`)

Wat er nu gebouwd is, bij welk deel van het plan het hoort, en wat nog niet bestaat. Bedoeld om de code tegen het plan
te leggen (bijv. bij een review): zo is duidelijk wat bewust nog niet gemaakt of nog niet af is.
Dit is een momentopname: na nieuwe stappen kloppen de plannen zelf ([roadmap](roadmap.md), [plan-basis](plan-basis.md),
[plan-fase1](plan-fase1.md), [plan-fase1-vervolg](plan-fase1-vervolg.md), [plan-fase2](plan-fase2.md), [plan-ontdek](plan-ontdek.md))
beter dan dit bestand. Begrippen: [GLOSSARY.md](GLOSSARY.md).

**Statussen:**
- ✅ af en in gebruik
- 🧪 gebouwd, maar alleen voor testen of achter een vlag die later uit moet
- 🟡 deels af
- ⬜ nog niet gemaakt; hooguit een vlag of een notitie

---

## 1. De basis ([plan-basis.md](plan-basis.md), stappen 0–10) ✅, stap 11 ⬜ (opgeschoven naar deel D)

De oude app (één bestand van ±260 KB) is opnieuw opgezet met Vite, de iOS-app is ingepakt met Capacitor, en de code
is per functie opgedeeld.

| Onderdeel | Waar in de code | Status |
| --- | --- | --- |
| Lagen: schermen → logica → core, met regels die automatisch gecontroleerd worden | `src/features`, `src/core`, `src/ui`, `tools/check-regels.mjs` | ✅ |
| Eigen gegevens als records (`id`, `user_id`, `updated_at`, `deleted_at`, `dirty`) in IndexedDB v3, met overzetting vanuit de oude opslag | `core/store/` (schema, records, local, migrate, archief) | ✅ |
| Taal nl + en (automatisch of zelf kiezen), regio NL | `core/i18n`, `core/settings`, een `nl.json`/`en.json` per functie | ✅ (regio US ⬜, achter `flags.regioUS`) |
| 6-maandenregel voor TMDB-gegevens | `core/tmdb/bewaar.js` | ✅ |
| iOS-app | `ios/`, `tools/ios-native.mjs`, `npm run ios` | ✅ |
| Functies: Start, Zoeken, Ontdek, Film, Persoon, Lijsten, Kijklijst, Dagboek, Profiel, Snel raten, Instellingen, Letterboxd-import | `src/features/*` | ✅ |
| Nergens een TMDB-score tonen (sorteren/filteren erop mag) | `features/zoeken/screen.js`, regel 5e in `check-regels` | ✅ (10.35) |
| **Het nieuwe ontwerp** (12.0–12.9): extreem donkerblauw, letters Jost en Literata, en een nieuwe indeling van Start (Top 10; daaronder sinds 13.6 het vel met postzegels), Film (tijdlijn van je kijkbeurten), Profiel (foto bovenaan, vijf onderdelen er meteen onder; sinds 13.3 staat Cijfers op Profiel zelf), Zoeken (kleurvakken) en Vrienden (Activiteiten, Chat, Groepen, Ongelezen) | [stijl.md](stijl.md), [plan-nieuw-ontwerp.md](plan-nieuw-ontwerp.md), `ui/balk.js`, `ui/scherm.js`, `ui/affiche.js`, `features/*` | 🧪 Getest in de browser (rooktest nl, en, v2), in WebKit en in de iOS-simulator; nog op de iPhone voelen. Ontdek, Instellingen, inloggen en snel raten hebben de nieuwe kleuren en letters, maar geen eigen ontwerp |
| **Start met postzegels** (13.6): onder de Top 10 één vel met negen Fillem favorites, elke maandag een nieuw vel. Een zegel van het vel halen geeft een cijfer of zet de film op je kijklijst; daarna een stempel of een leeg plekje. Vorige vellen: de acht weken ervoor. De andere rijen op Start zijn weg, en ook de knop van Snel raten | [ontwerp/start](ontwerp/start/README.md), `features/start/` (`vel.js`, `vellen.js`, `zegel.js`, `vorige.js`) | 🧪 Getest in de browser en in de iOS-simulator; nog op de iPhone voelen. Het land op de zegel komt van de functie `tmdb`, die daarvoor op 22 december is bijgewerkt op het testproject en het echte project |
| **Naam van de app op Start** (13.9): een smalle balk bovenaan die blijft staan, met de twee l'en als pauzeteken | [ontwerp/start](ontwerp/start/README.md), `naamBalk` in `ui/balk.js` | 🧪 Getest in de browser en in de iOS-simulator; nog op de iPhone voelen |
| **Stap 11: testversie live** (de PWA vervangen) | `.github/workflows/pages.yml` | ⬜ **Opgeschoven naar deel D** (eigen domein en maildienst). De Pages-workflow start alleen nog met de hand (typ `JA`). De oude app gaat van Pages af (besluit 11 december). |

**Om te weten:**
- **Profiel** is één begrip (zie GLOSSARY): de tab met je films, je getallen, kijklijst, lijsten, favoriete makers en
  jaaroverzicht, en in fase 2 ook wat anderen van je zien. Intern heet de tab sinds 11 december ook `profiel`
  (was `cijfers`).
- **Oude opmaak:** in `src/styles/oud.css` staat nog wat meer schermen delen (knoppen, velden, rijen, vensters). Wat bij
  één functie hoort, staat in de `style.css` van die functie.

---

## 2. Fase 1: Supabase ([plan-fase1.md](plan-fase1.md), [plan-fase1-vervolg.md](plan-fase1-vervolg.md))

| Onderdeel | Waar | Status |
| --- | --- | --- |
| Verplicht account bij de eerste start: e-mail + wachtwoord, vinkje 16+, wachtwoord vergeten met een code | `core/auth/supabase.js`, `features/account` (`flags.accounts` aan) | ✅ |
| Automatische sync van de eigen gegevens (versturen wat veranderd is, ophalen wat nieuwer is, de laatste wijziging wint) | `core/store/sync.js`, `server.js`, `servervorm.js`, `samenvoegen.js` | ✅ |
| Lokale films bij de eerste keer inloggen overzetten, met eerst een kopie | `core/store/adopt.js`, `kopie.js` (`flags.overzetten`) | ✅ De films van de ontwikkelaar (151) zijn al overgezet. |
| Uitloggen, Mijn gegevens downloaden, Account verwijderen, Alles wissen (ook op de server) | `core/sessie.js`, `core/store/export.js`, Edge Function `account-verwijderen`, `features/instellingen` + `account` | ✅ |
| Afronding accounts (10.40): uitloggen hangt niet bij slecht netwerk, records van een ander account en de kopie van vóór het overzetten worden opgeruimd, geweigerde wijzigingen zichtbaar in Instellingen met 'weggooien' | `core/sessie.js`, `core/store/onderhoud.js`, `features/account` | 🧪 Getest met tests; nog op de iPhone proberen. |
| Controle fase 1 (10.41): elk verzoek met een tijdslimiet; de sync leest uit het geheugen in plaats van elke ronde alles van het toestel (WebKit, 3.500 films: 36.760 → 0 gelezen records per ronde, opstarten 48.140 → 7.440); sessiecheck bij het opstarten; overzetten tot een lege pagina; lange reviews heel bij import en backup; twee fouten opgelost (lijst aanvullen bij het terugzetten van een backup werd niet bewaard; opruimen kon een net weer toegevoegde film weghalen). Bewust uitgesteld: zie [later.md](later.md), 'Controle fase 1' | `core/netwerk.js`, `core/store/geheugen.js`, `core/store/sync.js`, `core/sessie.js`, `core/store/adopt.js` | 🧪 Getest met tests, rooktest en WebKit-proef; nog op de iPhone proberen. |
| Database: 6 migraties, RLS per tabel, `updated_at` gezet door de server | `supabase/migrations/` | ✅ Alle 6 op het testproject en het echte project (migratie 6, index voor het nachtelijke opruimen: 12 december, `db:test` 80/80, Advisor alleen de bekende melding over 'leaked password protection'). |
| TMDB via de server (Edge Function `tmdb`, centrale cache, compact, bundels) | `supabase/functions/tmdb`, `core/tmdb/client.js` + `bundel.js` (`flags.tmdbServer`) | ✅ |
| Vlaggen op afstand + noodknop (`tmdbUit`, `min_versie`) | `core/opafstand.js`, `core/tmdb/noodknop.js`, tabel `app_vlaggen` | ✅ |
| Zoeken op titel via de server (films.json weg), slimme volgorde, wekelijkse suggesties | `features/zoeken/titels.js`, `rangorde.js`, `suggesties.js` | ✅ (deel C) |
| Bladeren op genre en andere filters: steeds 21 films, en bij het scrollen vanzelf 21 erbij (13.5) | `features/zoeken/bladeren.js` | 🧪 Getest in de browser en in WebKit; nog op de iPhone voelen |
| **TMDB-sleutel uit de app-build** (deel B5, punt 4) | `src/core/tmdb/client.js`, `.github/workflows/pages.yml` | ✅ 12 december (eerder dan gepland, akkoord Laurens): de sleutel wordt alleen gelezen achter `import.meta.env.DEV`, dus alleen de testserver op de Mac (rooktest, uitgelogd) gaat nog rechtstreeks. In de build zit hij niet meer; `npm run regels` bewaakt dat. |
| Inloggen met Apple | — | ⬜ Vraagt een betaald Apple Developer-account. |
| E-mail via een eigen dienst en domein | — | 🟡 Nu Brevo met een Gmail-afzender; alleen goed genoeg zolang alleen de ontwikkelaar inlogt. |
| Server-backups | — | ⬜ Deel D, **vóór de eerste andere tester** (besloten 11 december). Eerst samen kiezen hoe. |
| Foutmeldingen zonder tracking, belastingstest, gebruiksvoorwaarden | — | ⬜ Deel D. |

---

## 3. Fase 2: Sociaal ([plan-fase2.md](plan-fase2.md))

**Wat er wél is:** de voorbereiding (N1–N9), de keuzes en het ontwerp ([ontwerp-fase2.md](ontwerp-fase2.md)), een demo, en de blokken S1–S7 en S8a (profielen, vrienden en blokkeren, profiel van een ander, openbare reviews, activiteit, moderatie en beheer, chat 1-op-1, groepen) achter hun vlaggen (`vrienden`, `reviews`, `melden`, `chat`, `groepen`; allemaal uit). Daarna een review van S1–S6 in twee rondes (hieronder 'Review ronde 2').

| Onderdeel | Waar | Status |
| --- | --- | --- |
| Tab Vrienden in het nieuwe ontwerp, met **verzonnen mensen**: Activiteiten, Chat, Groepen, Ongelezen, Samen en de zaal | `features/vrienden/demo/` en `demo/bron.js` (`flags.vriendenDemo` aan) | 🧪 Alleen een voorbeeld; niets komt van een server. Uit vóór de App Store; `RELEASE=1 npm run regels` controleert dat. |
| Uitnodigen via de deelknop, zonder kapotte link (N1) | `features/vrienden/index.js`, `APP_LINK` in `src/app.config.js` (nog leeg) | 🟡 Deelt alleen tekst tot er een App Store-link is. |
| Activiteitstekst zonder hij/zij (N2) | `features/vrienden/nl.json` ("wil … zien") | ✅ |
| Avatar met een vaste kleur per persoon (N3) | `ui/avatar.js` | ✅ |
| Eén plek voor voorgrond, achtergrond en internet (N4) | `core/levensloop.js` | ✅ In gebruik (sync, Start, maatje enz.). Later ook om de chatverbinding aan en uit te zetten. Nog te testen op de iPhone. |
| Afspraken voor gedeelde gegevens (N5) | `core/gedeeld/README.md` | ✅ Sinds S1 ook code: `profiel.js`, `naam.js`. |
| Regels: Supabase op één plek; eigen en gedeelde gegevens apart (N6) | `tools/check-regels.mjs` (regels 4 en 4b) | ✅ |
| Privacybeleid aangepast aan wederzijdse vrienden (N7) | `public/privacy.html` | 🟡 Concept: er staan nog invulplekken in (datum, e-mailadres, diensten). |
| ARCHITECTURE bij de tijd voor gedeelde gegevens (N9) | `docs/ARCHITECTURE.md` | ✅ |
| Volledig ontwerp (N8) | `docs/ontwerp-fase2.md` | ✅ 12 december, na de keuzes. |
| **S1 Profielen** (gebruikersnaam, naam, bio, openbaar/alleen vrienden, uitnodigingscode) | migratie 7 + 8 (`profielen`, schema `intern`), `core/gedeeld/profiel.js`, `features/mijnprofiel` | 🟡 Op het **testproject** (db:test 129/129, Advisor schoon, RLS-test anoniem goed); app-code achter `flags.vrienden` (uit). Sinds 13 december ook op het **echte project** (Security Advisor zonder nieuwe meldingen). |
| **S2a Vriendschappen en blokkades** (verzoek op naam of code, accepteren, weigeren, ontvrienden, blokkeren; vangnet 1.000/dag en 500 open) | migratie 9 (`vriendschappen`, `blokkades`, `intern.verzoek_teller`), `vriendschappen.test.sql` (69 tests) | 🟡 Op het **testproject** (db:test 198/198, Advisor schoon, RLS-test anoniem goed). Sinds 13 december ook op het **echte project** (Security Advisor zonder nieuwe meldingen). |
| **S2b Vrienden in de app** (tab Vrienden met zoeken, code, verzoeken in/uit, accepteren, weigeren, intrekken, ontvrienden, blokkeren; 'Geblokkeerde mensen' in Instellingen; download met vrienden en blokkades) | `core/gedeeld/vrienden.js`, `core/gedeeld/rpc.js`, `features/vrienden/echt-*.js`, `test/vrienden.test.js` | 🟡 Achter `flags.vrienden` (uit); visueel nagelopen met nagebootste serverantwoorden. Op 13 december met echte testaccounts op het testproject getest (`rls:test` en in de app als test_anna: verzoek, accepteren, blokkeren, deblokkeren). |
| **S3a Profiel van een ander** (database: `profiel_van`, `films_van` per 1.000, `lijsten_van`; wie ziet wat volgens keuze 1 en 2) | migratie 10, `profiel_van_een_ander.test.sql` (41 tests) | 🟡 Op het **testproject** (db:test 239/239, Advisor zonder nieuwe meldingen, RLS-test anoniem goed). Sinds 13 december ook op het **echte project** (Security Advisor zonder nieuwe meldingen). |
| **S3b Profiel van een ander in de app** (tik op iemand: bio, relatie, knoppen, getallen, kijklijst voor vrienden, lijsten, films per 60; privé = alleen kop) | `core/gedeeld/anderen.js`, `features/vrienden/profielvan-*.js`, `features/profiel/reken.js` (rekenwerk met invoer, ook voor je eigen Profiel), `test/profielvan.test.js` | 🟡 Achter `flags.vrienden` (uit); visueel nagelopen met nagebootste serverantwoorden. |
| **S4a Openbare reviews** (database: kolom `kijkbeurten.openbaar`, standaard privé; `reviews_van_film` met vrienden apart, per pagina; `films_van` toont alleen openbare reviewtekst) | migratie 11, `reviews.test.sql` (30 tests) | 🟡 Op het **testproject** (db:test 269/269, Advisor alleen INFO ongebruikte index `kijkbeurten_reviews`, RLS-test anoniem goed). Sinds 13 december ook op het **echte project** (Security Advisor zonder nieuwe meldingen). |
| **S4b Openbare reviews in de app** (keuze 'Openbare review' / 'Alleen voor mij', zonder profiel eerst een gebruikersnaam; reviews van vrienden en anderen onder de film; eenmalige vraag over oude reviews; openbare reviews in het profiel van een ander; Letterboxd-import blijft privé) | `features/reviews/`, `core/gedeeld/reviews.js`, `openbaar` in `core/store/servervorm.js`, aanpassingen in `features/film` en `features/vrienden`, `test/reviews.test.js` | 🟡 Achter `flags.reviews` (uit, werkt alleen samen met `flags.vrienden`); visueel nagelopen met nagebootste serverantwoorden. |
| **S5a Activiteit van vrienden** (database: `activiteit` met kijkbeurten, kijklijst en nieuwe lijsten van vrienden, per pagina; geen aparte tabel) | migratie 12, `activiteit.test.sql` (27 tests) | 🟡 Op het **testproject** (db:test 296/296, Advisor alleen INFO ongebruikte index `kijkbeurten_activiteit`, RLS-test anoniem goed). Sinds 13 december ook op het **echte project** (Security Advisor zonder nieuwe meldingen). |
| **S5b Activiteit in de app** (Vrienden-tab: 'Wat je vrienden kijken' onder je vrienden; gekeken met cijfer en openbare review, kijklijst, nieuwe lijsten; per 30 met 'Meer'; tik op poster = film, op avatar = profiel) | `core/gedeeld/activiteit.js`, `features/vrienden/activiteit-*.js`, `test/activiteit.test.js` | 🟡 Achter `flags.vrienden` (uit); visueel nagelopen met nagebootste serverantwoorden; op 13 december in de app getest met echte testaccounts op het testproject (activiteit, profiel van een ander, review onder de film). |
| **S6a Moderatie** (database: melden van reviews, berichten, profielen en TMDB-reviews; één keer per persoon, 20 per dag; na 3 verschillende melders automatisch verborgen; beheer: verbergen, terugzetten, laten, schorsen; geschorst = voor anderen onzichtbaar, zelf nog downloaden en verwijderen) | migratie 15, `moderatie.test.sql` (80 tests), moderatiedeel in `tools/rls-test.mjs` | 🟡 Op het **testproject** (13 december; db:test 449/449, RLS-test met accounts goed, Security Advisor alleen INFO 'RLS zonder policy' voor de `intern`-tabellen, Performance alleen INFO ongebruikte indexen). Breuktest 13/13. In de app sinds S6b/S6c (hieronder). |
| **S6b Melden en woordfilter in de app** ('Melden' bij reviews van anderen, onder de film, in de activiteit en op een profiel, bij een chatbericht van een ander en bij een TMDB-review; reden kiezen plus optionele toelichting; daarna 'Blokkeer @naam'; scheldwoorden in reviews en berichten van anderen gemaskeerd (k••••); TMDB-review zelf verbergen (alleen op dit toestel, 180 dagen) en door de beheerder verborgen TMDB-reviews weg; verborgen bericht toont 'Bericht verborgen'; melding 'Je account is geschorst' op de Vrienden-tab; je meldingen in de download van je gegevens) | `features/melden/`, `core/moderatie/woordfilter.js` en `verborgen.js`, `core/gedeeld/moderatie.js`, aanpassingen in `features/reviews`, `vrienden`, `film` en `chat`, `test/moderatie.test.js` | 🟡 Achter `flags.melden` (uit, werkt alleen samen met `flags.accounts`; `RELEASE=1 npm run regels` eist hem zodra vrienden, reviews of chat aan staan). Visueel nagelopen met nagebootste serverantwoorden (21 december). `privacy.html` bijgewerkt. |
| **S6c Beheer en mail** (blok 'Meldingen afhandelen' in Instellingen, alleen voor beheerders; per melding de inhoud, redenen en toelichtingen, met verbergen / terugzetten / laten / schorsen (eerst 'Zeker?') / schorsing opheffen; bij een nieuwe melding een mail naar de beheerder met alleen aantallen per soort, nooit inhoud of namen) | migratie 16 (`gemaild_at`, `ben_ik_beheerder`, `meldingen_te_mailen`, `meldingen_gemaild`), `beheer.test.sql` (15 tests), Edge Function `meldingen-mail` (Brevo), `features/beheer/`, `test/meldingen-mail.test.js` | 🟡 Op het **testproject** (21 december): migratie 16 (db:test 464/464, Security Advisor niets nieuws, alleen INFO), functie `meldingen-mail` uitgerold met de geheimen (`BREVO_API_KEY`, `BEHEER_EMAIL`, `MAIL_AFZENDER`, `APP_NAAM`; zonder geheimen doet hij niets). Proefmelding als test_anna: mail via Brevo verstuurd, melding als gemaild gemarkeerd, daarna opgeruimd. Laurens is beheerder op het testproject (één regel in `intern.beheerders`, niet in git). |
| **S7a Chat 1-op-1** (database: gesprekken, leden en berichten in schema `intern`, alleen via functies; chatten alleen met vrienden zonder blokkade, oude berichten blijven leesbaar; 2.000 tekens, 60 per minuut; geen dubbel bericht bij opnieuw versturen; live seintje zonder tekst op je eigen privé kanaal) | migratie 13 + 14 (indexen), `chat.test.sql` (74 tests), chatdeel in `tools/rls-test.mjs` (met echt live kanaal) | 🟡 Migratie 13 op het **testproject** (RLS-test met accounts en live kanaal goed, Advisor alleen INFO 'RLS zonder policy' zoals bij de andere `intern`-tabellen). Migratie 14 ook (db:test 369/369, Performance Advisor alleen INFO ongebruikte nieuwe indexen). Blok S6 (moderatie) komt vóór de chat live gaat. |
| **S7b Chat in de app** (Vrienden-tab: segment 'Chats' met ongelezen; gesprek met dagen, tekst en filmkaarten; meteen in beeld als 'Wordt verstuurd…', bij storing 'Opnieuw' met hetzelfde id; 'Gelezen'; eigen bericht verwijderen; 'Chatten' op het profiel van een vriend; film delen naar een vriend of 'Delen via…'; live alleen zolang de app voorop staat; na een blokkade gaat het invoerveld dicht; berichten in de download van je gegevens) | `features/chat/`, `core/gedeeld/chat.js`, `core/gedeeld/live.js`, aanpassingen in `features/vrienden` en `features/film`, `test/chat.test.js` | 🟡 Achter `flags.chat` (uit, werkt alleen samen met `flags.vrienden`). Op 13 december in de app getest met testaccounts op het testproject: sturen, live ontvangen, ongelezen, gelezen, verwijderen, film delen, blokkade. `privacy.html` noemt berichten. |
| **Review ronde 2** (21 december; gaten uit de review van S1–S6). Database: een verborgen profiel kan zijn eigenaar niet zelf terugzetten; geschorst = geen vriendschapsverzoeken; `reviews_van_film` zonder toekomstdatums en sneller voor vrienden; verbergen zonder botsing bij twee melders tegelijk; automatisch verbergen telt alleen melders met een profiel van 7 dagen of ouder; beheer ziet een kopie van wat er gemeld werd, alles wat nu verborgen of geschorst is (`moderatie_overzicht`) en kan het terugzetten (`maak_zichtbaar`); de meldingenmail gaat hooguit één keer per open stapel (`meldingen_claim`, `meldingen_vrijgeven`); 'Mijn gegevens downloaden' bevat wat de moderatie over je bewaart (`mijn_moderatie`); woordfilter voor naam en bio gelijk aan de app (`tekst_toegestaan`); een dagelijkse herinnering aan de beheerder (pg_cron + pg_net); lijsten van anderen melden. App: uitloggen wist ook alle sociale geheugens (`bijUitloggen`); chat mist geen bericht dat tijdens het laden binnenkomt en haalt de lijst gebundeld op; lijstnamen en eigen filmtitels van anderen door het woordfilter; geschorst/beheerder na een fout later opnieuw gevraagd. | migratie 17–23 (`moderatie_gaten`, `beheer_overzicht`, `meldingen_mail_rem`, `mijn_moderatie`, `woordfilter_tekst`, `meldingen_herinnering`, `lijsten_melden`) met pgTAP-tests (33 + 24 + 11 + 10 + 36 + 26 + 24), `core/sessie.js`, `features/beheer`, `features/chat`, `features/melden`, `features/vrienden`, `supabase/functions/meldingen-mail`, `test/woordfilter-server.test.js` | 🟡 Migratie 17–23 op het **testproject** (21 december, db:test 629/629; Security Advisor alleen INFO 'RLS zonder policy', ook voor de nieuwe `intern.instellingen` en `intern.mail_stand`, bewust). `meldingen-mail` met herinnering daar uitgerold; proef gelukt (zonder inlog bereikbaar, de functie zette zelf het adres, pg_net kreeg HTTP 200; geen mail want niets open). Op 21 december ook migratie 13–23 op het **echte project** (Security Advisor gelijk aan het testproject, alleen INFO en de bekende WARN; leescontrole: geen `security definer` in `public` behalve het afgeschermde `rls_auto_enable`, anon mag geen functie, 4 cron-taken, policy op `realtime.messages`). `meldingen-mail` daar ook uitgerold (21 december, `verify_jwt` uit); Laurens is beheerder op het echte project (één regel in `intern.beheerders`, niet in git). De geheimen voor de mail staan daar ook (21 december). Op 22 december één keer aangeroepen, dus de dagelijkse herinnering kent nu zijn adres. |

| **S8a Groepen** (maken, vrienden toevoegen, hernoemen, dempen, verlaten, melden; per groep een zaal met ieders laatste film, wat iedereen deed, en de groepschat; groepen in de download van je gegevens) | migratie 24 (`20261223100000_groepen.sql`), `groepen.test.sql` (125 tests), `core/gedeeld/groepen.js`, `features/groepen/`, `test/groepen.test.js`, `test/echt-groepen.test.js` | 🟡 Op het **testproject** (22 december, db:test 851/851) en sinds 22 december ook op het **echte project** (Security Advisor zonder nieuwe waarschuwingen). In de app getest met een nagebootste server (`--echt`). Achter `flags.groepen` (uit, werkt alleen samen met `flags.chat`). Iemand uit een groep halen en beheerder maken kan de server al; daar is nog geen knop voor. |

**Wat er nog niet is** (geen code, geen tabellen; hooguit een vlag die uit staat):
- pushmeldingen (`flags.push`; `@capacitor/push-notifications` is nog niet geïnstalleerd)

**Filmmaatjes** (mensen met een vergelijkbare smaak, alleen op je eigen sterren, alleen als je het aanzet): ⬜ gepland
als laatste onderdeel van fase 2 (plan-fase2, 'Filmmaatjes').

**De keuzes** zijn op 12 december gemaakt: zie plan-fase2.md ('Keuzes' en 'Reviews').

---

## 4. Fase 3: Ontdek NL ([plan-ontdek.md](plan-ontdek.md))

| Onderdeel | Waar | Status |
| --- | --- | --- |
| **De nieuwe Ontdek, voorbeeldversie** (13.0): foto van de maker van de week, de filmstraat, het programma en de pagina van de maker, met **verzonnen** makers en filmhuizen | `features/ontdek` (`straat-screen.js`, `maker-screen.js`, `demo/`), `flags.ontdekDemo` | 🧪 Stap 1 van [plan-nieuw-ontdek](plan-nieuw-ontdek.md). Laurens keurde hem goed op 22 december. De oude pagina is weg (13.1); 'Voor jou vandaag' staat op Start. Echte inhoud komt in stap 3 tot en met 6. |
| **Ontdek alleen met filmmakers** (13.23): onder de foto van de maker van de week staan de Kleurbanen, dertien andere makers met hun film. Een baan klapt open met citaat, crew en ander werk. Tablet en laptop hebben een eigen indeling. De filmstraat, het programma en 'Zie hem in een filmhuis' staan uit | `features/ontdek/makers.js`, `banen.js`, `crew.js`, `banen.css`; `flags.filmhuizen` uit | 🧪 Ontwerp gekozen door Laurens (23 december), met verzonnen makers. Hij moet het in de app nog bekijken. Crew van echte makers bestaat nog niet. De straat wordt nog getest met de vlag aan. |
| **Database voor Ontdek**: makers, vragen, films, filmhuizen, programma en maker van de week; de app leest alles met `ontdek()` | migratie 25 (`20261223110000_ontdek.sql`), `ontdek.test.sql` (68 tests) | 🟡 Op het **testproject** (22 december, db:test 851/851) en sinds 22 december ook op het **echte project**, nog zonder inhoud (Advisor geen nieuwe waarschuwingen). |
| **Ontdek leest echte inhoud** (13.2): ophalen, offline-stand, en terugval op het voorbeeld of de uitleg | `core/gedeeld/ontdek.js`, `features/ontdek/echt-bron.js`, `flags.ontdekNieuw` uit | 🟡 Stap 4 van [plan-nieuw-ontdek](plan-nieuw-ontdek.md). Getest met een nagebootste server en met het testproject (22 december), nog niet op de iPhone. |
| **Beelden van Ontdek** in Storage, met vanzelf opruimen | migratie 26 (`20261223120000_ontdek_beelden.sql`), Edge Function `ontdek-opruimen` | 🟡 Op het **testproject** (22 december; opslaan, tonen en vanzelf opruimen geprobeerd met 27 plaatjes) en sinds 22 december ook op het **echte project** (functie uitgerold en één keer aangeroepen; de bak is nog leeg). |
| Makers-films op je kijklijst, koppelen aan TMDB | — | ⬜ Stap 5 van plan-nieuw-ontdek. |
| Kaartjesknop op het filmscherm (alleen als de film nu in de bioscoop draait) | `features/film/kaartjes.js` (`flags.kaartjes` uit) | 🟡 Gebouwd en getest, **geparkeerd** (11 december); vlag uit tot de linkvorm gekozen is (directe Filmladder-links klopten bij 7 van 12 films, zie plan-ontdek). |
| Pagina's voor makers | `features/persoon` | 🟡 Er is een regisseur-/acteurscherm; nog geen speciale makerspagina. |
| Festivals | — | ⬜ (`flags.festivals` uit) |

---

## 5. Daarna ([roadmap.md](roadmap.md))

| Onderdeel | Status |
| --- | --- |
| Genrequizzen (`flags.quiz`) | ⬜ |
| Prijsacties | ⬜ |
| Regio US (`flags.regioUS`; Ontdek heeft voor de VS nog geen inhoud, de oude planken zijn in 13.1 weggehaald) | 🟡 Verstopt achter de vlag. |
| Commercieel: gesponsorde plank, donaties (`flags.gesponsord`, `flags.donaties`) | ⬜ **Bewust niet gebouwd.** Alleen een plekje in de opmaak (`.label-gesponsord` in `ui.css`); eerst een commerciële TMDB-licentie nodig. |

---

## 6. Buiten de fases (extra's en hulpmiddelen)

| Onderdeel | Waar | Status |
| --- | --- | --- |
| Het maatje (klapper of spoel) | `ui/mascotte/`, `features/mascotte` (`flags.mascotte`, `mascottePlekken`), [mascotte.md](mascotte.md) | 🧪 De code blijft bewaard, maar staat uit sinds 13.12 (22 december): Laurens wil hem voor nu niet gebruiken. Weer aan met `flags.mascotte`. |
| Groet van het maatje: bij elke volledige start, en bij terugkomen de eerste keer op een nieuwe dag; stil bij Beweging verminderen | `features/mascotte/groet.js` (`flags.maatjeGroet`) | 🧪 Uit, samen met het maatje. |
| Naam van de app: **Fillem** (13.4), op één plek | `APP_NAME` in `src/app.config.js`; los daarvan `public/privacy.html` en `supabase/config.jsonc` (`test/config.test.js` vergelijkt ze) | 🟡 In de app klaar. Op beide Supabase-projecten gezet op 22 december: afzender en onderwerp van de inlogmails, en het geheim `APP_NAAM`. Migratie 27 (gebruikersnaam 'fillem' gereserveerd) staat op het testproject (db:test 852/852) en sinds 22 december op het echte project. Nog te doen: één echte mail bekijken (Wachtwoord vergeten). Merkcheck: zie [later.md](later.md). |
| App-icoon: de **Praatspoel** (13.10), een filmspoel die ook een tekstballon is, op het blauw van de app; ook op het openingsscherm | `tools/icoon/icoon.svg`; `tools/icoon/maak.mjs` maakt alle maten en neemt het blauw over uit `tokens.css` (`test/config.test.js` controleert dat). Keuze en de andere opties: [ontwerp/icoon](ontwerp/icoon/README.md) | ✅ |
| Naam van het maatje: **Mizo**, op één plek, in teksten `{maatje}` | `MAATJE_NAAM` in `src/app.config.js`, `core/i18n` | 🟡 Klaargezet; het maatje staat uit, dus de naam staat nergens in beeld. |
| Openen zonder zwart moment (13.12) en zonder sprong (13.13): de spoel staat al op het opstartscherm van iOS en blijft daar tot de webpagina haar eigen spoel getekend heeft. Daarna lost hij op en komt het eerste scherm zacht naar voren | `LaunchScreen.storyboard` en `Spoel@…x.png` (uit `tools/ios-native.mjs`), `OpeningViewController` in `CapacitorView.swift`, `core/opening.js`, `styles/opening.css`; `test/ios-native.test.js` en `test/opening.test.js` bewaken het | ✅ In de simulator. Nog bekijken op de iPhone. |
| Clips (trailers via YouTube) | `features/clips` (`flags.clips` uit) | 🧪 De code blijft bewaard, maar staat uit; geen YouTube-speler. |
| Backup exporteren en importeren + herinnering (elke week) | `features/dev` (`flags.devBackup` aan) | 🧪 Alleen voor de ontwikkelaar tijdens het bouwen; uit bij de release. |
| Opstartmeting: de eerste 30 s na het openen (momenten, haperingen met het werk dat toen liep, tikken en typen), te bekijken en delen in Instellingen; per hapering of de app zelf bezet was of iOS (hartslag, 10.48) | `core/meting`, `features/meting` (`flags.meten` aan), WebKit-scenario `opstart` | 🧪 Alleen om te testen (10.47); uit bij de release. |
| Nachtwerk (automatische nachtelijke sessies) | `docs/nachtwerk.md` | Afgesloten (11 december): automatische start en script weg; het document blijft als geschiedenis. |
| Postercache in de iOS-app, lange lijsten in blokken, Content-Security-Policy | `core/posters.js`, `core/venster.js`, `tools/pwa-plugin.js` | ✅ |
| **Website, stap 1: twee tabbladen naast elkaar** raken niets van elkaar kwijt en werken elkaar bij. In- en uitloggen geldt voor allemaal | `core/store/` (`bewaren.js`, `drieweg.js`, `tabbladen.js`, `overnemen.js`), `flags.tabbladen` (aan; doet niets in de iOS-app) | ✅ Getest in Chrome en in de motor van Safari, ook met een echt account op het testproject en een nagebootste telefoon ernaast ([plan-website.md](plan-website.md), stap 1) |
| **Website, stap 2: adressen en de terugknop.** Elk scherm heeft zijn eigen adres en titel; terug, vooruit en verversen brengen je op de goede plek | `core/adres.js`, `core/adressen.js`, `flags.adressen` (aan; doet niets in de iOS-app) | ✅ Getest in Chrome en in de motor van Safari ([plan-website.md](plan-website.md), stap 2) |
| **Website, stap 3: wat in een browser anders moet.** Snel open, goede hoogte als je hem installeert, inzoomen mag, en het privacybeleid is een gewone pagina | `core/opening.js`, `core/viewport.js`, `src/pwa/sw.template.js` | ✅ Getest op een nagebootste laptop, Android-telefoon en iPhone. De iOS-app verandert niet ([plan-website.md](plan-website.md), stap 3) |
| **Website, stap 4: klaargezet voor Cloudflare.** De testversie op test.fillem.nl achter een slot, en 'Fillem komt eraan' op fillem.nl | `wrangler.jsonc`, `website/`, `hostRegels()` in `tools/pwa-plugin.js` | 🟡 Getest met een nagebootste host. Nog niet online: dat doet Laurens met [website/README.md](../website/README.md). De functie `tmdb` moet eerst opnieuw online |
| **Website, stap 5 en 6: indeling voor tablet en laptop** (13.16). Het menu links, elk scherm over de hele breedte, een gesprek naast je gesprekken, korte vragen als klein venster, en alles met muis en toetsenbord. Ontdek heeft er een eigen ontwerp (13.20): de maker van de week als titelbeeld, met daaronder de straat | `core/groot.js`, `core/muis.js`, `groot.css` in `src/styles/` en per onderdeel, `flags.grootScherm` (aan; doet niets op een telefoon en in de iOS-app) | 🟡 Getest in Chrome en in de motor van Safari. Goedgekeurd, ook de grotere foto bovenaan Profiel (13.21): [ontwerp/website](ontwerp/website/README.md#profiel) |
| **Website, stap 7: klaargezet voor iedereen.** Een welkomstpagina, een noodknop op afstand ('Fillem is even dicht'), de gebruiksvoorwaarden als concept, en een controle vóór elke versie op fillem.nl | `features/welkom/`, `core/dicht.js`, `public/voorwaarden.html`, `website/live/`, `npm run website:live`; `flags.welkom` (aan sinds 13.18) en `flags.websiteDicht` (uit); allebei doen ze niets in de iOS-app | 🟡 Getest in Chrome en in de motor van Safari. De voorwaarden moeten nagelezen worden ([plan-website.md](plan-website.md), stap 7) |
| **Website: rondkijken zonder account** (13.19). Films, makers, Zoeken en Ontdek zijn vrij. Voor alles wat van jou is en voor Vrienden komt er een korte vraag, en op Profiel en Vrienden staat de uitleg op de plek zelf. Van een bezoeker wordt niets bewaard | `core/bezoek.js`, `features/bezoek/`, de optie `account` bij knoppen, tabs en vensters; `flags.zonderAccount` (aan; doet niets in de iOS-app) | 🟡 Getest in Chrome en in de motor van Safari. **Werkt alleen op de testserver:** online blijft het dicht tot TMDB schriftelijk ja zegt en de functie `tmdb` bezoekers toelaat ([plan-website.md](plan-website.md#rondkijken-zonder-account)) |
| **De grote controle** (13.24): de hele app van begin tot eind nagelopen op wat er niet goed werkt. Vooral: niets kwijt als internet wegvalt, als je twee toestellen tegelijk gebruikt of als de opslag vol of weg is; schermen die vanzelf herstellen na een storing; importeren zonder dubbele films; knoppen die goed te raken zijn. Bijna elke oplossing heeft een test die zonder de oplossing mislukt. Het verslag, met de keuzes voor Laurens: [grote-controle.md](grote-controle.md) | bijna overal; database: migratie 28–32 (grenzen per account, melden en namen, chat en groepen, plaatjes van Ontdek, nooit bevestigde accounts) en alle vier de Edge Functions | ✅ In `fase1`. **Migratie 28–32 en de vier vernieuwde functies staan sinds 24 december 2026 op het testproject én het echte project** (databasetests op het testproject 1019 van 1019, `rls:test` zonder account goed, Security Advisor op beide alleen bekende meldingen, eigen gegevens voor en na precies gelijk). |
| **Bioscoopavond: een proef met onze eigen filmspeler.** Een losse pagina met één testfilm, alleen op de testserver: 'Fillem's Cinema' in het menu links, onder Profiel (laptop en tablet), of `http://localhost:5173/bioscoopavond` | `bioscoopavond.html`, `features/bioscoopavond/`, `core/bioscoop.js` (de knop), `filmCsp()` in `tools/pwa-plugin.js`; `flags.bioscoopavond` (uit) | 🧪 Om te beoordelen of een eigen speler goed genoeg is. Zit in geen enkele build (regel 11 in `tools/check-regels.mjs`). Wat er getest is: [plan-bioscoopavond.md](plan-bioscoopavond.md) |
| Rooktest en proeven in Chrome en in de motor van Safari, regelcontrole, tests van de code (`npm test`, ongeveer 9 seconden) en van de database (`tools/db-lokaal.mjs`), hook na elke bewerking | `tools/rooktest/`, `test/`, `supabase/tests/`, `.claude/hooks/` | ✅ |

---

## 7. Bekende open punten

1. **De nieuwe testversie staat nog niet live** en gaat pas in deel D online. De oude app gaat van Pages af en `main` wordt
   gelijk aan `fase1` (zie plan-fase1-vervolg, deel D).
2. **Vrienden is nep** zolang `flags.vrienden` uit staat: dan is alles in die tab demo-inhoud. Van fase 2 bestaan S1–S7 en S8a (zie hierboven); de database daarvan (migratie 7–24) staat op het testproject én op het echte project, op de verbeteringen uit migratie 29 en 30 na; alle vlaggen staan nog uit. De echte versie van Vrienden gebruikt dezelfde schermen als het voorbeeld en is getest met een nepserver (`probeer.mjs --echt`), niet met echte accounts.
3. **Release-vlaggen staan nog aan:** `devBackup`, `vriendenDemo`, `ontdekDemo` en `meten`. Dat is allemaal bewust tijdens het bouwen, en `RELEASE=1 npm run regels` bewaakt het.
4. **Het privacybeleid is een concept** met invulplekken. Profielen, vrienden, reviews, activiteit, chat, groepen en moderatie staan erin; pushtokens nog niet.
5. **Drie schermen hebben nog geen eigen ontwerp:** Instellingen, inloggen en snel raten. Ze hebben wel de nieuwe kleuren en letters.
6. **Kleine verbeterpunten staan in [later.md](later.md)**, bijvoorbeeld de ±25 plekken die nog zelf
   `navigator.onLine` lezen in plaats van `isOnline()` uit `core/levensloop.js`.
7. **Nog niet besloten:** de keuzes voor deel D (backups, foutmeldingen, Apple-inlog, e-maildomein). De 8 keuzes van
   fase 2 zijn op 12 december gemaakt.
