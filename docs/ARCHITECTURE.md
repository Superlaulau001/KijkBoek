# Architectuur

Architectuur van de nieuwe basis (zie [plan-basis.md](plan-basis.md)). Sinds stap 5 staat alle code in `src/core`, `src/ui` en `src/features`. Van de oude app is alleen de opmaak over (`src/styles/oud.css`, tot de ontwerpfase; uitgezonderd van de kleur- en lengteregels).

## Lagen

```text
schermen (features/*/screen.js)      alleen HTML via ui/, roept logic.js aan
        │
logica (features/*/logic.js)         geen DOM; berekent, filtert, roept core aan
        │
core:  store ── eigen gegevens (offline-first, sync)
       gedeeld ── met anderen gedeeld: ophalen, alleen chat live (fase 2)
       auth ── wie is ingelogd
       tmdb ── filmgegevens (enige plek met sleutel en fetch)
       netwerk ── elk verzoek met een tijdslimiet (TMDB, Supabase, posters)
       router · actions · i18n · feedback · settings
```

## Features

Elke map in `src/features/` is één functie en registreert zich in `src/features/index.js`. `src/main.js` laadt dat bestand en start daarna de app.

| Feature | Wat | Registreert |
| --- | --- | --- |
| `start` | Startpagina (tab `zoek`): Voor jou, planken, Je maand | tab, `registerHomeCard` |
| `zoeken` | Zoeken op titel, bladeren op filters, Raad een film aan (tab `browse`) | tab, sheets `fcats` `fpick` |
| `ontdek` | Planken met kleinere films (`shelves/nl.js`, `us.js`), Nieuw talent | tab, sheet `talent` |
| `vrienden` | Tab Vrienden. Met `flags.vrienden` (S2): echte vrienden zoeken op naam of code, verzoeken, ontvrienden, blokkeren (`echt-logic.js`, `echt-screen.js`; gegevens via `core/gedeeld/vrienden.js`) en 'Geblokkeerde mensen' in Instellingen; het profiel van een ander (S3: `profielvan-logic.js`, `profielvan-screen.js`; gegevens via `core/gedeeld/anderen.js`, getallen met `profiel/reken.js`); activiteit van vrienden (S5: `activiteit-logic.js`, `activiteit-screen.js`; gegevens via `core/gedeeld/activiteit.js`). Zonder de vlag: demo-inhoud (`logic.js`, `screen.js`) | tab `sociaal`, sheets `chat`, `vriend` (profiel van iemand), `lijstVan`, `vriendCode`, `geblokkeerden` |
| `reviews` | Fase 2 (S4, `flags.reviews` samen met `flags.vrienden`): openbare reviews. De keuze 'Openbare review' / 'Alleen voor mij' onder het reviewveld (in `film`), reviews van vrienden en anderen in de sheet `reviews` (gegevens via `core/gedeeld/reviews.js`), de eenmalige vraag over je oude reviews (kaart in de Vrienden-tab) en openbare reviews in het profiel van een ander. Of een review openbaar is, staat in de kijkbeurt zelf (veld `openbaar`, gaat mee met de sync) | sheet `reviewsVan` (in `vrienden`) |
| `chat` | Fase 2 (S7, `flags.chat` samen met `flags.vrienden`): chat 1-op-1 met vrienden. Segment 'Chats' in de Vrienden-tab (lijst met ongelezen), gesprek met tekst en filmkaarten, 'Gelezen', eigen bericht verwijderen, 'Chatten' op het profiel van een vriend, film delen naar een vriend. Gegevens via `core/gedeeld/chat.js`, live seintjes via `core/gedeeld/live.js`; berichten alleen in het geheugen | sheets `gesprek`, `chatKies` |
| `melden` | Fase 2 (S6b, `flags.melden`): melden van reviews, berichten, profielen en TMDB-reviews (`meldKnop`, `verbergKnop` in `screen.js`, gebruikt door `reviews`, `vrienden`, `film` en `chat`), TMDB-review zelf verbergen, melding 'geschorst'. Gegevens via `core/gedeeld/moderatie.js` | sheet `melden` |
| `beheer` | Fase 2 (S6c, `flags.melden`, alleen voor beheerders): open meldingen afhandelen (verbergen, terugzetten, laten, schorsen, schorsing opheffen); blok in Instellingen | sheet `beheer` |
| `mijnprofiel` | Fase 2 (S1, `flags.vrienden`): je profiel voor het sociale deel: gebruikersnaam, naam, bio, openbaar/alleen vrienden, uitnodigingscode (blok in Instellingen); gegevens via `core/gedeeld/profiel.js` | sheets `profielMaken`, `profielBewerken` |
| `profiel` | Tab Profiel: getallen, kijklijst, lijsten, favoriete makers, films, jaren (in fase 2 ook wat vrienden van je zien) | tab `profiel` |
| `kijklijst` | Pagina Kijklijst, Wat zal ik kijken? | tab `kijk` (geen knop) |
| `film` | Filmscherm, sterren, kijkbeurten, reviews, deelkaartje, film toevoegen | sheets `film` `reviews` `add`, route `film` |
| `persoon` | Regisseur/acteur, favoriete makers | sheet `person`, route `persoon` |
| `lijsten` | Eigen lijsten | sheets `lpick` `lmake` `list` |
| `dagboek` | Logboek per jaar, jaaroverzicht | sheets `ylog` `wrapped` |
| `snelraten` | Swipe door bekende films (laag `#swipe`) | knopje rechtsboven op Start (`#tsnel`) |
| `instellingen` | Gegevens, diensten, alles wissen | sheets `settings` `services` |
| `import` | Letterboxd-import: 20 zoekopdrachten tegelijk (één bundel), zoeken en bewaren per 300 films (`importeer`). Een tijdelijke fout wordt een minuut lang opnieuw geprobeerd; daarna pauzeert de import (nooit eigen films zonder poster door een storing) en gaat hij vanzelf verder als er weer verbinding is, of met Verder. Nog eens importeren geeft geen dubbele kijkbeurten en geen tweede eigen film | onderdeel van Instellingen |
| `dev` | Backup export/import (alleen `flags.devBackup`) | onderdeel van Instellingen en Start |
| `clips` | Trailers via YouTube, staat uit (`flags.clips`) | tab `clips` (geen knop) |
| `mascotte` | Het maatje (klapper of spoel): keuze, bewaarde voorkeur, trilmomenten (`flags.mascotte`); motor in `ui/mascotte/` | onderdeel van Instellingen |

Een feature mag `logic.js`, `parts.js` of `screen.js` van een andere feature importeren (bijv. `film/parts.js` voor posters en filmrijen, `film/actions.js` voor `openFilm`). Gaat de afhankelijkheid de andere kant op, gebruik dan een koppelpunt (hieronder).

### Koppelpunten tussen features

Zo hoeft een basisfeature (film, start, instellingen) niets te weten van de features die erop aanhaken:

- `registerPickHeader(soort, fn)` (film): kop boven een gekozen film ('Aanrader voor jou' uit zoeken, 'Gekozen uit je kijklijst' uit kijklijst).
- `registerReleaseDate(fn)` (film): bioscoopdatum uit Start ('Binnenkort') en Zoeken (filter 'Binnenkort').
- `registerHomeCard(fn, order)` (start): kaarten op Start (backup-herinnering, groet van het maatje).
- `registerSettingsPart(slot, fn)` (instellingen): rijen/knoppen in Instellingen. Wat een feature zelf in het geheugen houdt, maakt hij leeg bij het store-seintje `{type: 'wis'}` ('Alles wissen').
- `onBackupImport(fn)` (dev): wat een feature uit een backup terugzet (lijsten, makers).
- `registerTab({id, view, order, nav, refresh, enabled})` (router): `order` bepaalt de plek in de tabbalk, los van de laadvolgorde.

### Schil en sheets

- `core/shell`: de staat van de app (`S`: tab, zoekwoord, filter…), tabs opbouwen en bewaren (`built`), `render()`, `goTab()`, `onRender(fn)`. Verborgen tabs worden vooraf getekend (`prerender`), maar niet zolang er TMDB-gegevens binnenstromen.
- `core/tabstand`: hoe een tab eruitzag toen je wegging (scrollplek, horizontale rijen). `goTab()` zet dat terug als je binnen 2 minuten terugkomt; daarna begint de tab als nieuw: bovenaan, en `registerTab({reset})` zet de eigen stand terug (zoekterm, filters, onderdeel, sortering).
- `core/dom` `zetHtml(el, html)`: zo zetten schermen en sheets hun HTML. Is die gelijk aan de vorige keer, dan blijft alles staan: geen knipperende posters, het maatje loopt door, je scrollpositie blijft. Posters die al eens geladen zijn, tekent `ui/poster.js` meteen zichtbaar (`isGeladen`, geen nieuwe fade).
- `core/sheets`: schermen die van onderen openschuiven, met een stapel (terug-knop). `show(desc)`, `back()`, `closeSheet()`, `keepTop()` (opnieuw tekenen met behoud van scrollpositie) en `registerSheetRefresh(soort, fn)` voor nieuwe TMDB-gegevens terwijl een sheet open is.
- `core/venster`: lange lijsten (Profiel → Films, logboek, een lijst, kijklijst) in blokken van 32 (`vensterHtml(id, items, teken, {tag, cls})`, achter `flags.venster`). Alleen de blokken rond het scherm (1,5 schermhoogte erboven en eronder) staan echt in de pagina; een blok verder weg wordt een lege plek met precies zijn oude hoogte, en onderaan komen blokken bij zodra je in de buurt komt. Zo blijven opnieuw tekenen, geheugen en het aantal posters klein, ook met 10.000 films. Na scrollen, `render()` en elke `vensterHtml` kijkt `nakijken()` (microtask) wat er moet gebeuren; een blok boven het scherm dat anders uitvalt, schuift de scrollpositie mee terug zodat wat je ziet blijft staan.
- `core/tmdb/meta`: TMDB-gegevens per film (`META`), ophalen met `want(id, full, urgent, nu, achtergrond)`; `onMetaChange` tekent tab en sheet opnieuw (gebundeld per 180 ms; `core/shell` tekent tijdens een stroom gegevens hooguit eens per 0,8 s, de film die je opent meteen). Twee rijen met elk eigen ruimte (via de server per rij hooguit één bundel tegelijk): de voorrij voor wat een scherm nu laat zien, de achtergrondrij voor al je films (`wantAllDocs`, na een import duizenden). Vraagt een scherm een film die nog in de achtergrondrij staat, dan gaat hij naar voren: een poster in beeld wacht nooit op een hele import. `urgent` = vooraan in de rij en niet ouder dan een week (kijklijst verversen, 'Omdat je … gaf'); `nu` = meteen ophalen en meteen tekenen, alleen voor de film die je opent. Een film die al onderweg is, wordt niet nog eens gevraagd, en een film die net is opgehaald hooguit eens per 10 minuten opnieuw (geen kringetje als de klok van het toestel voorloopt). Tijdelijk mislukt (geen verbinding, server druk, antwoord halverwege afgebroken): na 3 s vanzelf opnieuw, daarna steeds twee keer zo lang (tot 2 min, hooguit 6 keer per film), ook als er niets opnieuw tekent (`OPNIEUW`). Lukt een film echt niet (bijv. 404), dan tonen de posters in `features/film/parts.js` de titel in plaats van een leeg vak. Getest in `test/tmdb-rij.test.js`.
- `core/films`: hulpjes rond filmrecords (`docFor`, `saveDoc`, `recompute`, `latest`, `milestones`).
- `core/tijd`, `core/seizoenen`, `core/tmdb/resolve`: dag/week in de tijdzone van de regio (`appDay`, `appWeek`, `appTZ`), seizoenen, naam → TMDB-id.
- `core/rust`: werk dat niet nodig is voor het eerste scherm (`opRustigMoment(fn)`) en lang rekenwerk in brokken (`await adem()`). `core/eigenzoeken`: zoeken op titel in je eigen films (meteen en offline); vult de TMDB-resultaten van Zoeken aan. (Tot deel C3 stond hier `core/catalog` met films.json.)
- `features/zoeken/titels.js`: zoeken op titel via TMDB (onze server). Na een typpauze van 250 ms één verzoek; elk antwoord blijft deze sessie in het geheugen (terug-wissen is meteen); tijdens het typen blijven de vorige treffers staan die nog passen (past niets maar typ je door op hetzelfde woord, dan de vorige lijst gedimd); 'Niets gevonden' pas na een echt antwoord; offline en bij een storing een duidelijke stand met 'Opnieuw', en na een storing niet steeds opnieuw. Een dun balkje onder het zoekveld (`.search.bezig`) laat zien dat er gezocht wordt zonder dat de lijst verspringt. 'Meer resultaten' haalt de volgende pagina (hooguit 5).
- `features/zoeken/rangorde.js`: volgorde van de zoekresultaten: bekende films eerst (stemmen + populariteit), zolang ze bij het zoekwoord passen; een precieze titel krijgt een bonus, een titel die niet past (TMDB vond hem via een andere titel) een aftrek. Per pagina, zodat 'meer' niets laat verspringen.
- `features/zoeken/suggesties.js`: wat er onder 'Waar heb je zin in?' staat: elke week (zondagnacht 00:00, Nederlandse tijd, zoals de Startpagina) 8 suggesties uit een vaste pot van 25, nooit twee weken na elkaar dezelfde, voor iedereen gelijk en los van de gebruiker. Een feestdag (`feestdagNu` in `core/seizoenen.js`: Kerst, Oud en nieuw, Valentijn, Pasen, Halloween) staat er vooraan bij, in een eigen kleur.
- TMDB-taal is altijd en-US (titels Engels). `core/tmdb/map` bewaart beide beschrijvingen in `m.ovt = {en, nl}` (uit `translations`); `beschrijving(m, taal)` kiest, met Engels als terugval. `m.wpr` is de regio van de streaminggegevens; `isGenoeg(m, {taal, regio, …})` bepaalt of opnieuw ophalen nodig is.
- `core/moderatie`: `woordfilter.js` (`maskeer`, `heeftScheldwoord`: scheldwoorden maskeren bij het tonen, nl + en) en `verborgen.js` (TMDB-reviews die je zelf verbergt, `kb-t-verborgen` met `at`, 180 dagen, max 2000).
- `core/cache`: kleine caches per toestel in localStorage (geen eigen gegevens). TMDB-caches heten `kb-t-…` en hebben de vorm `{at, …}`; lees ze met `tmdbCacheGet` (core/tmdb/bewaar).
- **6-maandenregel** (`core/tmdb/bewaar.js`, alle regels op één plek): elk bewaard TMDB-stuk heeft een ophaaldatum `at`. Na 180 dagen (of zonder datum) gaat het weg; eigen films, lijstfilms en favoriete makers worden per record gespreid tussen 120 en 150 dagen ververst (`verversNa(id)`). `loadMetaCache` ruimt bij opstart op, `startBewaarRegel` doet daarna dagelijks een bewaarronde (`onBewaarRonde`). Eigen records blijven staan, maar hun TMDB-velden (filmtitel, lijsttitel, naam en foto van makers) worden bijgewerkt bij verse gegevens (`onMetaVers`). Posters: in de service worker in bakken van 90 dagen. Nieuwe TMDB-opslag? Geef hem een `at` en laat hem onder deze regel vallen.

## Twee gegevenslagen

| | `core/store` | `core/gedeeld` |
| --- | --- | --- |
| Wat | Eigen gegevens: films, cijfers, dagboek (kijkbeurten), lijsten, voorkeuren | Gedeelde gegevens: profielen, vriendschappen, activiteit, chat, groepen, typ- en gelezen-status |
| Hoe | Offline-first: eerst lokaal (IndexedDB-cache), daarna op de achtergrond synchroniseren met Supabase | Online-first: ophalen bij het openen van een scherm, hooguit een kleine leescache (live: zie hieronder). Zie `src/core/gedeeld/README.md` |
| Records | `id` (`crypto.randomUUID()`), `user_id`, `updated_at`, `deleted_at` (zacht verwijderen), `dirty` | De server is de bron. Een bericht krijgt zijn id van de app (`crypto.randomUUID()`), zodat opnieuw versturen na een storing geen dubbel bericht geeft; de tijd (`created_at`) en de volgorde bepaalt de server, nooit de klok van het toestel |
| Conflicten | Per record wint de laatste `updated_at` | Geen: de server bepaalt tijd en volgorde; een bericht met een id dat al bestaat, telt niet nog eens |
| Live | Nee: synchroniseren bij een wijziging, bij 'weer online' en als de app weer voorop komt (`core/levensloop`) | Alleen chat en 'typt…' (Realtime Broadcast, één kanaal per gebruiker, alleen zolang de app voorop staat; op de achtergrond push). Al het andere: ophalen bij het openen van een scherm |
| Stand | Werkt: lokaal in IndexedDB, met een account (`flags.accounts`) gesynchroniseerd met Supabase (`core/store/sync.js`) | Profiel, vrienden, profiel van een ander, activiteit, reviews en chat (met live kanaal `live.js`), achter vlaggen. Afspraken in `src/core/gedeeld/README.md`, ontwerp in `docs/ontwerp-fase2.md` |

Nooit mengen: `core/store` kent geen chat-, groeps- of vriendschapstabellen, en `core/gedeeld` slaat geen eigen gegevens op.

### core/store in het kort

- `await store.init()`: opent de opslag en laadt de gegevens van de ingelogde gebruiker in de lokale cache.
- **Schrijven is async** (`await store.films.put(d)`, `remove`, `putMany`, `store.lists.put/putMany/remove`, `prefs.set`, `wisAlles`): met een account stuurt de sync het daarna naar de server. Alle schrijfacties gaan op volgorde (één rij).
- **Lezen uit de lokale cache is direct** (`store.films.get(key)`, `all()`, `store.lists.all()`, `prefs.get(naam, standaard)`): offline-first, de gegevens staan altijd lokaal klaar. Pas na `init` staan ze in de cache: lees ze dus niet al bij het laden van een module, maar luister naar `{type: 'init'}`.
- `store.subscribe(fn)`: seintje bij elke wijziging (`init`, `films`, `lists`, `prefs`, `wis`, en `sync` als er iets van de server binnenkwam); schermen tekenen zich dan opnieuw.
- Sync (fase 1, `core/store/sync.js`): de motor krijgt adapters (lokaal, server, cursors) en is zo zonder Supabase te testen (`test/hulp/nepserver.js`). `store.koppelSync(server)` start hem na inloggen; elke wijziging geeft een seintje (2 s later sync), na een sync met wijzigingen van elders volgt `{type:'sync'}`. Vertaling naar servertabellen in `servervorm.js` (TMDB-velden gaan niet mee), wie wint in `samenvoegen.js`. Weigert de database een rij (check, ongeldige waarde), dan zoekt `sync.js` die rij op door de brok te halveren: alleen die rij blijft op het toestel (dirty, in `fouten`), de rest gaat mee en het ophalen loopt door. `controleer()` in `servervorm.js` heeft dezelfde grenzen als de database, zodat dat zelden nodig is. Omlaag haalt door tot een lege pagina (niet tot een korte), zodat een lagere `max_rows` in Supabase nooit rijen laat missen. Alleen een nieuwe titel bij een TMDB-film (gaat niet naar de server) maakt een record niet dirty en start geen sync. Overzetten bij de eerste login: `store.zetOverNaar(account, server)` (`adopt.js`, eerst een kopie in een eigen IndexedDB-database `kijkboek-kopie`, zie `kopie.js`). Het geheugen van de store (`geheugen.js`: filmdocumenten, lijsten, voorkeuren en hun records) is altijd gelijk aan IndexedDB: de sync leest daaruit en past het na elke schrijfstap alleen aan voor wat veranderde (`pasAan`), dus een ronde leest niet elke keer alles van het toestel (10.41). Records en wat schermen zien delen geen lijsten of objecten (`records.js`, `kopie`): een scherm dat een document ter plekke aanpast, verandert nooit stilletjes het bewaarde record. Opstarten zonder iets om over te zetten laadt en tekent niet nog een keer.
- Onderhoud rond accounts (`core/store/onderhoud.js`, 10.40): na inloggen records van andere accounts weg (alleen als alles van dat account verstuurd is), de kopie van vóór het overzetten opruimen (na 30 dagen, of bij uitloggen meteen als het account genoeg heeft), en wijzigingen die de server blijvend weigert op verzoek weggooien (`store.gooiGeweigerdWeg`, de cursor van die tabel gaat terug zodat de serverversie terugkomt; telling in `store.status().geweigerd`). Uitloggen wacht hooguit `UITLOG_WACHT_MS` (10 s) op de sync; na `stopSync` schrijft een late ronde niets meer (ook geen cursors). De TMDB-cache van de store staat in `core/store/tmdbcache.js`.
- Server (fase 1): `supabase/` met migraties (`supabase/migrations/`, alleen zo de database wijzigen) en pgTAP-tests (`supabase/tests/`). `core/store/server.js` is de adapter voor de sync (`sync_<tabel>` om te versturen, ophalen op `(updated_at, id)`); de Supabase-client komt uit `core/auth/supabase.js` (`geefClient`). Mailsjablonen met alleen een code: `supabase/templates/`. Edge Functions: `supabase/functions/` (logica in een los `.js`-bestand, getest met `npm test`). Tests op het testproject: `npm run db:test` (pgTAP) en `npm run rls:test` (twee echte accounts via de API).
- `store.tmdbCache`: TMDB-gegevens; geen eigen gegevens, nooit gesynchroniseerd. `all`, `putMany`, `remove(ids)` (6-maandenregel); opruimen raakt nooit de eigen stores.
- `store.exportAll()` ('Mijn gegevens downloaden') en `store.status()`.
- **Opslag (stap 6):** IndexedDB `kijkboek` versie 3, vorm in `core/store/schema.js`: stores `films_v3` (unieke index `[user_id, key]`), `logs` (kijkbeurten, `film_key`), `lists`, `prefs` (uniek `[user_id, name]`) en `meta` (TMDB-cache). Elk eigen record heeft `id` (uuid), `user_id`, `created_at`, `updated_at`, `deleted_at` en `dirty` (0/1, geïndexeerd).
- **Schermen merken daar niets van:** ze krijgen filmdocumenten zoals altijd (`{key, id: TMDB-id, t, rating, watch, logs: [{id, d, r, rev, at}]}`). `core/store/records.js` zet om, en vergelijkt bij `put` welke kijkbeurten nieuw, gewijzigd of weg zijn.
- **Weghalen is zacht** (`deleted_at`); een weggehaalde film krijgt bij opnieuw opslaan zijn oude uuid terug. Uitzondering: `wisAlles()` ('Alles wissen') verwijdert echt, ook het archief en alle `kb-*`-sleutels.
- **Omzetten van v2** (`core/store/migrate.js`, aangeroepen in de upgrade-transactie van `local.js`): eerst de snapshot `kb-voor-v3`, lukt die niet dan niets omzetten (store 'niet klaar', weigert schrijven). De oude store `films` en de oude `kb-*`-sleutels blijven staan als archief. Bij het omzetten bewaart `kb-v3-sinds` de datum en de aantallen (`{at, films, logs, lists}`). `local.onderhoudArchief()` (bij elke start) ruimt het archief op na 30 dagen, maar alleen als v3 minstens zoveel records heeft (zacht verwijderde meegeteld); anders blijft het staan met een console-waarschuwing. Het besluit zelf staat puur in `core/store/archief.js`. De omzetcode blijft: toestellen met de oude app zetten pas om na stap 11.
- Reserve als IndexedDB niet werkt: dezelfde records in localStorage (`kb3-films`, `kb3-logs`, `kb3-lists`, `kb3-prefs`).

## Auth

`core/auth` geeft de huidige gebruiker: met `flags.accounts` uit altijd `{id: 'lokaal'}`, aan het account uit `kb-account` (bewaard bij inloggen, zodat de app ook offline met een verlopen sessie weet wie er is). `core/auth/supabase.js` (alleen geladen met de vlag) doet inloggen, registreren (16+-vinkje, datum in de metadata), bevestigen en wachtwoord vergeten met een code per mail; `core/auth/project.js` is het ene project (sinds deel A4 het échte project, niet meer het testproject; ook gebruikt voor de CSP). `core/sessie.js` koppelt auth en store: bij opstarten de poort (`features/account`, laag `#poort`) of meteen de sync (met een onthouden account eerst de check of Supabase nog een sessie van dat account heeft, `sessieVan`; zeker niet: de poort, er wordt niets gewist; onbekend of na 5 s geen antwoord: gewoon verder); bij inloggen overzetten (`flags.overzetten`) of `store.wisselNaar`; bij uitloggen eerst `store.syncNu()`, met een waarschuwing als er nog iets niet verstuurd is, daarna `store.wisAccount()`. 'Alles wissen' met een account: `sessie.wisAllesAccount()` → `wis_alles()` op de server → `store.leegAccount()`; andere toestellen zien `account_stand.gewist_op` in `sync.js` (`wasGewist`) en legen zichzelf. Account verwijderen: Edge Function `account-verwijderen` (`supabase/functions/`), daarna lokaal alles weg. Opslag per account (sync-cursors): `core/store/accountopslag.js`; de kopie van vóór het overzetten: `core/store/kopie.js`; het downloadbestand: `core/store/export.js`.
`core/store` werkt altijd voor de ingelogde gebruiker. Bij de eerste login zet `core/store/adopt.js` de records van 'lokaal' over naar het account.

## Navigatie

`core/router` kent benoemde routes met parameters, bijvoorbeeld `navigate('film', {id})`.
Tabs, sheets, uitnodigingslinks, pushmeldingen en gedeelde filmkaarten gebruiken allemaal dezelfde routes.

## Overige core-modules

- `core/actions`: één klik-luisteraar (`listen()` in `main.js`); een feature registreert `data-act`-namen (`registerActions`) of attributen met een waarde zoals `data-open="550"` (`registerAttrs`).
- `core/i18n`: `t('feature.sleutel', {vars})`; elke feature heeft eigen `nl.json`/`en.json`. Meervoud: geef `{n}` mee en schrijf de tekst als `{"one": …, "other": …}` (`Intl.PluralRules`). Relatieve tijd: `fmtRelative(ms)`. Land in een zin: `inLand()` ('in Nederland'). Vaste aria-labels in `index.html`: `data-t-aria="sleutel"` (`applyPageTexts`). Datums en getallen via `core/format` (Intl, in de app-taal).
- `core/feedback`: `feedback('film-beoordeeld')` en dergelijke; koppelingen (trilling, geluid, animatie) staan in `core/feedback/config.js`. Trilling gaat via Capacitor Haptics (op het web `navigator.vibrate`); nergens anders `navigator.vibrate` aanroepen (test `feedback.test.js` controleert dat, en dat elke gebruikte naam in de config staat). `ster-tik` vuurt alleen als de waarde verandert. Houdt rekening met de schakelaars in Instellingen en met 'Beweging verminderen'.
- `core/settings`: taal ('auto' = toesteltaal), regio, feedback-schakelaars. Lees de regio altijd via `regio()` (geeft 'NL' zolang `flags.regioUS` uit staat), nooit de ruwe instelling.
- `src/flags.js`: alle vlaggen; later te overschrijven vanuit Supabase. `vriendenDemo` (de demo-tab Vrienden) staat aan zolang Laurens test, ook in de iOS-app; vóór stap 11 beslissen, uit vóór de App Store (`RELEASE=1` bewaakt dat).
- `tools/check-regels.mjs` (`npm run regels`, ook in GitHub Actions): ruimt rooktest-uitvoer en testbestanden (`backups/rooktest-*.json`, `Claude outputs/`, `.playwright-mcp/`) na 180 dagen op, met een waarschuwing vanaf 150 dagen; de echte backups raakt hij nooit. Met `RELEASE=1` controleert hij ook of de app klaar is voor de App Store: `devBackup` en `vriendenDemo` uit, geen invulplekken meer in `privacy.html`.
- `core/tmdb/geheugen`: kort geheugen voor TMDB-antwoorden (15 minuten, max 150, alleen in het geheugen, dus buiten de 6-maandenregel); gelijke verzoeken tegelijk worden één verzoek. `tmdb()` gebruikt het standaard; `meta.js` niet (`{ geheugen: false }`), want die bewaart filmrecords zelf. `client.js` bouwt ook de voorverbinding (preconnect) met TMDB en de posterserver op.
- TMDB via de server (deel B, `flags.tmdbServer`, alleen ingelogd): `client.js` bundelt verzoeken (`core/tmdb/bundel.js`, tot 20) naar de Edge Function `supabase/functions/tmdb` (sleutel alleen daar, filmdetails compact). Het antwoord krijgt `_at` mee (ophaaldatum op de server); `metaOf` neemt die over, zodat de 6-maandenregel vanaf TMDB telt. Zonder vlag of uitgelogd: rechtstreeks met `VITE_TMDB_KEY`, maar alleen op de testserver (`import.meta.env.DEV`); in een build zit de sleutel niet, dan eerst inloggen.
- De functie zoekt in drie lagen: het geheugen van de instantie (`instantiegeheugen.js`, hooguit 16 miljoen tekens, een instantie leeft een paar minuten), dan `tmdb_cache` (in groepjes, `inGroepjes`, want de vraag gaat als URL), dan TMDB (twee aanroepen tegelijk voor hetzelfde: één keer). Zoekopdrachten komen niet in de database (`inDatabase`), behalve die van de Letterboxd-import (titel + jaar, `isImportZoek`): die komen bij veel gebruikers terug en worden compact 30 dagen bewaard. Inpakken (gzip) doet Supabase zelf al. Tellingen (`tmdb_teller`) per instantie gebundeld, hooguit eens per 10 s. `Server-Timing` laat zien waar de tijd zit (sessie, cache, tmdb, totaal).
- `core/opafstand`: vlaggen op afstand (tabel `app_vlaggen`). `main.js` importeert hem als eerste: de laatst bekende waarden (`kb-vlaggen`) gelden voor alle modules; nieuwe waarden vanaf de volgende start. Commerciële en bouwvlaggen (`ALLEEN_UIT`) kunnen op afstand alleen uit. Uitzonderingen meteen: `tmdbUit` → `core/tmdb/noodknop.js` (alle TMDB-gegevens op het toestel weg, eigen gegevens blijven) en `min_versie` → melding 'Werk de app bij'.
- `core/tmdb/rem`: elke TMDB-aanroep gaat door een rem van max 6 tegelijk. Bij 429 (te veel verzoeken) wacht hij (`Retry-After`, anders 1, 2, 4 s) en probeert het tot 3 keer opnieuw. Tijdelijke fouten (429, 5xx, offline, een antwoord dat halverwege afbreekt) krijgen `e.tijdelijk`; `meta.js` zet zo'n film dan niet op de mislukt-lijst. Titels met `adult: true` worden weggefilterd (cast/regie, aanbevelingen, 'lijkt op').
- `core/cache`: is localStorage vol, dan gooit `cacheSet` eerst de oudste helft van de `kb-t-…`-caches weg (op `at`) en probeert het één keer opnieuw. Andere sleutels raakt hij nooit.
- `ui/mascotte.js` + `ui/mascotte/`: het maatje. Schermen zetten hem neer met `mascotte({staat, actie})`; de motor laadt pas als er een poppetje op het scherm komt. Zie [mascotte.md](mascotte.md).
- `ui/avatar`: `avatar(naam, id)` — rondje met de eerste letter in een vaste kleur per persoon (`--avatar-1..8`), berekend uit het id (straks het account-id), dus gelijk op elk toestel en na een naamswijziging. Versiering (`aria-hidden`): de naam staat er altijd naast.
- `ui/skelet`: plaatshouders tijdens het laden (`skeletRaster`, `skeletLijst`) in de vorm van de echte kaarten. Zoeken houdt bij een gewijzigd filter de vorige films gedimd in beeld (`BR.oud`, klasse `verouderd`) tot de nieuwe er zijn; Zoeken haalt bij openen de eerste pagina van alle suggesties alvast op (`voorlaadSuggesties`, in één bundel; opnieuw na 12 minuten), zodat elk kaartje even snel opent.
- `core/levensloop`: de enige plek die weet of de app voor- of achtergrond is en of er internet is: `opVoorgrond(fn)`, `opAchtergrond(fn)`, `opOnline(fn, {eenmalig})`, `opOffline(fn)` (elk geeft een afmeld-functie), `isVoorgrond()`, `isOnline()`. Bronnen: `visibilitychange`, `pageshow` (terug uit de paginacache), `online`/`offline`, en in de iOS-app `appStateChange` van `@capacitor/app` (ook het Bedieningspaneel); dubbele seinen van twee bronnen worden één. Gebruikt door de sync (`core/sessie`), de bewaarronde, de service-worker-update, het viewport-herstel, het maatje, de nieuwe dag op Start en de import. `npm run regels` (5d) bewaakt dat niemand zelf naar die gebeurtenissen luistert. Straks: de live verbinding voor chat aan/uit (fase 2).
- `core/platform`: `isNative()` (true in de iOS-app). Alleen gebruiken als iets echt anders moet in de app, zoals de service worker (`core/pwa`, alleen op het web) en de postercache (`core/posters`, alleen in de app).
- `core/posters` + `core/posterbakken`: posters bewaren. Op het web doet de service worker dat, in de iOS-app `core/posters` (achter `flags.posterCacheNative`): `ui/poster.js` zet daar `data-pc` in plaats van `src`, de module vult een blob-URL in uit de Cache API. Hooguit 300 blob-URL's in het geheugen, maar nooit een vrijgeven die een poster in de pagina nog gebruikt (WebKit laadt een vrijgegeven blob-URL niet meer, dus een poster verderop in een lijst bleef dan leeg); laadt een poster toch niet, dan nog eens uit de cache en daarna van TMDB (`bijLaadfout`). Beide gebruiken dezelfde bakken per 90 dagen uit `core/posterbakken.js` (nooit ouder dan 180 dagen); `tools/pwa-plugin.js` zet die regels in `sw.js`.
- `core/bovenaan`: tik op de statusbalk in de iOS-app = soepel naar boven (open sheet `#panel`, anders `#scroller`). De plugin `@capacitor/status-bar` stuurt daarvoor de gebeurtenis `statusTap` naar `window`; achter `flags.tikBovenaan`.
- Content-Security-Policy (`csp()` in `tools/pwa-plugin.js`, als meta-tag in `index.html`): alleen scripts van de app zelf, verbinding alleen met TMDB en het Supabase-project uit `core/auth/project.js` (https, en wss voor Realtime). Geen inline JavaScript in HTML (`onload="…"`): `check-regels` (5c) bewaakt dat. Laden/fout van plaatjes regelt één luisteraar in `core/shell.js` (`img.fi` krijgt `ok`, `data-weg-bij-fout` verdwijnt bij een fout).

## iOS-app (Capacitor)

- `ios/` is het Xcode-project (in git; de gekopieerde build in `ios/App/App/public` niet). Plugins via Swift Package Manager, geen CocoaPods.
- `npm run ios` / `npm run ios:sim`: web-build, dan `tools/ios-native.mjs`, dan `cap sync`. Dat script zet naam en versie (`app.config.js`), achtergrondkleur (`tokens.css`, donker thema), icoon (`public/icons`), talen nl + en en alleen staand in het Xcode-project. `test/ios-native.test.js` controleert dat `ios/` gelijk loopt.
- Alleen iPhone (geen iPad-versie). De app laadt vanaf `capacitor://localhost`: een veilige context, dus `crypto.randomUUID` en IndexedDB werken gewoon. Geen service worker: posters bewaart `core/posters` zelf in de Cache API (zie hierboven).
- De iOS-app is een aparte app naast de PWA: eigen opslag. Gegevens overzetten gaat via de dev-import (backup), straks via het account.

## Uiterlijk

Alle kleuren, fonts, lettergroottes (rem), afstanden, radius en animatieduur staan als CSS-variabelen in `src/styles/tokens.css` (licht + donker).
Componenten in `src/ui/` gebruiken alleen die variabelen, en labels via `t()`.

## Gegevensstroom (voorbeeld: film beoordelen)

1. De gebruiker tikt op een ster. `actions` roept de actie van `features/film` aan.
   (Bij een film die je al gekeken hebt is er geen knop: `automatisch(c)` in `film/logic.js`; `film/actions.js` bewaart cijfer, datum en review vanzelf kort na de laatste wijziging.)
2. `features/film/logic.js` past het filmdocument aan (kijkbeurt erbij) en roept via `core/films.js` `store.films.put(d)` aan, plus `feedback('film-beoordeeld')`.
3. `core/store` geeft de nieuwe kijkbeurt een uuid, schrijft film- en kijkbeurt-record in één transactie naar IndexedDB (`dirty: 1`), en meldt de wijziging via `subscribe()`.
4. De schermen die meeluisteren tekenen zich opnieuw. Later stuurt `sync.js` de wijziging naar Supabase.
