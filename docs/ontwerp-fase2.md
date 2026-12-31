# Fase 2: Sociaal — volledig ontwerp (N8)

Status: **concept, 12 december.** Uitwerking van de keuzes in [plan-fase2.md](plan-fase2.md) ('Keuzes' en 'Reviews').
Dit document is alleen een plan: er verandert nog niets aan de database of de app. Elke migratie gaat eerst naar het
testproject en pas na akkoord van Laurens naar het echte project (CLAUDE.md, Supabase-regels).
Kleine keuzes die Claude zelf heeft ingevuld, staan onderaan bij 'Ingevuld door Claude': Laurens kan ze nog omgooien.

## 1. Uitgangspunten

- **Twee lagen blijven gescheiden.** Eigen gegevens (`films`, `kijkbeurten`, `lijsten`, `voorkeuren`) blijven strikt
  'alleen de eigenaar' en synchroniseren zoals nu (`core/store`). Alles wat je met anderen deelt, staat in nieuwe
  tabellen of komt uit vaste serverfuncties, en loopt in de app via `core/gedeeld`.
- **Anderen lezen jouw films nooit rechtstreeks uit je tabellen.** Alleen via serverfuncties (`security definer`) die
  precies de toegestane velden teruggeven en blokkades, privé en moderatie op één plek toepassen. `extra` lekt zo nooit mee.
- **Geen profiel = onzichtbaar.** Wie nog geen gebruikersnaam heeft gekozen, bestaat voor anderen niet (geen reviews
  onder films, niet vindbaar). Een profiel maak je zelf, de eerste keer dat je iets sociaals doet.
- **Alleen TMDB-id's** in alles wat gedeeld wordt (berichten, activiteit, reviews, meldingen). De app tekent titels en
  posters zelf uit zijn eigen TMDB-cache.
- **Grenzen en toegang in de database**, niet alleen in de app (RLS, triggers, grenzen per account).
- **Alles achter vlaggen** (`vrienden`, `reviews`, `chat`, `groepen`, `push`), ook op afstand aan en uit te zetten via
  `app_vlaggen`. Bij de lancering van een blok krijgt de rij de versie mee waarin het af is (`aan`, met in `waarde`
  bijvoorbeeld `14.0`): in oudere apps blijft het dan uit. `min_versie` is alleen een melding en houdt niets tegen.

## 2. Tabellen

Alle nieuwe tabellen: RLS aan, bewuste policies, `grant` alleen wat nodig is, `on delete cascade` naar `auth.users`.

### profielen

| Kolom | Type | Regel |
| --- | --- | --- |
| `user_id` | uuid, primaire sleutel | verwijst naar `auth.users`, cascade |
| `gebruikersnaam` | text, uniek | `^[a-z0-9_]{3,20}$`; niet in de lijst met gereserveerde namen (admin, fillem, support…) en niet in het woordfilter |
| `weergavenaam` | text | 1–40 tekens, woordfilter |
| `bio` | text, mag leeg | hooguit 160 tekens, woordfilter (privacy.html noemt 'een korte tekst') |
| `openbaar` | boolean | standaard `true` (keuze 1) |
| `code` | text, uniek | persoonlijke uitnodigingscode, 8 tekens zonder verwarrende letters (geen 0/O, 1/l); opnieuw te maken |
| `reviews_gevraagd` | boolean | of de eenmalige vraag over oude reviews al is gesteld |
| `created_at`, `updated_at` | timestamptz | |

Lezen: alleen je eigen rij rechtstreeks; anderen via `zoek_profiel` en `profiel_van` (hieronder). Gebruikersnaam
wijzigen mag, hooguit één keer per 30 dagen (anders kan iemand zich snel als een ander voordoen).

### vriendschappen

Eén rij per paar: `a` en `b` (uuid's, `a < b`, primaire sleutel `(a, b)`), `aangevraagd_door`, `status`
(`verzoek` of `vrienden`), `created_at`, `geaccepteerd_at`.
Lezen: alleen rijen waarin je zelf `a` of `b` bent. Schrijven alleen via functies (`vraag_vriend`, `accepteer_vriend`,
`verwijder_vriend`), zodat blokkades en grenzen altijd gelden.

### blokkades

`blokker`, `geblokkeerd` (primaire sleutel samen), `created_at`. Lezen: alleen je eigen blokkades (de ander ziet nooit
dat hij geblokkeerd is). Blokkeren verwijdert meteen de vriendschap of het verzoek tussen jullie, in beide richtingen.

### kijkbeurten: twee nieuwe kolommen

- `openbaar boolean not null default false`. Alles wat al bestaat en alles wat een oudere app-versie stuurt, blijft
  dus privé. De app zet hem op `true` bij 'Openbare review'.
- Index voor reviews per film: `(film_key, created_at desc) where openbaar and rev is not null and deleted_at is null`.
- Index voor activiteit: `(user_id, created_at desc) where deleted_at is null`.
- `core/store/servervorm.js` krijgt `openbaar` in de kolommen van `logs`; verder synchroniseert alles zoals nu.

Een openbare review kan alleen als je een profiel hebt (de app vraagt eerst om een gebruikersnaam).

### gesprekken, gesprek_leden, berichten

**gesprekken:** `id` (uuid), `soort` (`twee`, `groep`, en sinds migratie 39 `quiz` en `fillem`; de quizgroep kwam in plaats van de genregroepen), `naam` (alleen groepen,
1–60 tekens, woordfilter), `gemaakt_door`, `created_at`. Voor `twee` bestaat per paar hooguit één gesprek.

**gesprek_leden:** `gesprek_id`, `user_id` (primaire sleutel samen), `rol` (`lid`, `beheerder`), `gelezen_tot`
(volgnummer van het laatst gelezen bericht), `gedempt` (boolean), `created_at`. `vanaf` (migratie 24: wie later bij een
groep komt, ziet alleen berichten vanaf dat moment). Het maximum per groep (250, keuze 8; tot
migratie 36 was het 100) staat in één functie, `groep_max()`, en in de app in `LEDEN_MAX`.

**berichten:**

| Kolom | Regel |
| --- | --- |
| `id` uuid | gemaakt door de app (`crypto.randomUUID()`); nog een keer versturen = geen dubbel bericht (`on conflict do nothing`) |
| `gesprek_id`, `afzender` | afzender verwijst naar `auth.users`, cascade (keuze 6: account weg = berichten weg) |
| `volgnr` bigint | door de server gezet (oplopend); bepaalt de volgorde en 'gelezen tot' |
| `created_at` | door de server gezet, nooit de klok van het toestel |
| `tekst` | hooguit 2.000 tekens (keuze 6) |
| `film_id` | een gedeelde film (alleen het TMDB-id, of het id van een eigen film) |
| `verwijderd_at` | bij verwijderen wordt de tekst meteen leeg gemaakt; anderen zien 'Bericht verwijderd' |

Minstens `tekst` of `film_id`. Lezen en schrijven alleen als je lid bent van het gesprek; in een `twee`-gesprek alleen
zolang jullie vrienden zijn en niet geblokkeerd (oude berichten blijven leesbaar).

### meldingen en verborgen

**meldingen** (schema `intern`): `id`, `melder`, `soort` (`review`, `bericht`, `profiel`, `tmdb_review`, `lijst` (migratie 23),
`groep` (migratie 24, nog niet op een database)), `doel`, `doel_user`, `film_id` (alleen bij een TMDB-review), `reden` (vaste lijst: spam, haat,
seksueel, geweld, anders), `toelichting` (hooguit 500 tekens), `inhoud` (kopie van wat er gemeld werd, voor de
beheerder; sinds migratie 18), `status` (`open`, `afgehandeld`), `besluit`, `gemaild_at`, `created_at`. Lezen alleen
via functies: je eigen meldingen (`mijn_meldingen`), meldingen over jouw inhoud zonder melder (`mijn_moderatie`).
Maximaal 20 meldingen per dag per account.

**verborgen** (schema `intern`): wat door moderatie verborgen is (`soort`, `doel`, `doel_user`, `reden`: `automatisch`
of `beheer`, `oud`: de oude naam en bio van een verborgen profiel). Zodra **3 verschillende mensen** met een profiel van
minstens 7 dagen oud iets melden dat nog open staat, verbergt `meld` het meteen voor iedereen tot Laurens kijkt (geen
trigger: de functie `intern.verberg` doet het, en stuurt bij een bericht zelf het seintje 'verborgen'). Alle
leesfuncties slaan verborgen inhoud over.

### pushtokens (pas in blok S8)

`user_id`, `token`, `toestel_id`, `updated_at`. Bij uitloggen haalt de app het token van dit toestel weg.

### beheerders

Eén rij: Laurens' user_id (schema `intern`). Alleen de functies voor afhandelen van meldingen kijken hiernaar. Geen
policies en geen rechten voor de app. Vullen met de hand (één regel SQL per project, niet in git, want het id is
persoonlijk).

## 3. Serverfuncties (wat de app aanroept)

Alle functies `security definer`, `set search_path = ''`, alleen voor `authenticated`, met blokkades in beide richtingen.
**Waar ze staan (sinds migratie 8):** de logica in het schema `intern` (niet via de API bereikbaar), in `public` alleen
een dun doorgeefluik (`security invoker`, zelfde naam en parameters) dat de app aanroept. Ook tabellen die alleen de
server leest (zoals `woordfilter`) staan in `intern`. Zo blijft de Security Advisor schoon (lint 0029), zodat een echte
waarschuwing opvalt; een test in `profielen.test.sql` bewaakt dat er geen `security definer` in `public` staat.

| Functie | Wat hij doet |
| --- | --- |
| `maak_profiel(naam, weergavenaam)` | eerste keer: profiel + code maken |
| `zoek_profiel(tekst)` | zoeken op gebruikersnaam (begint met…; hooguit 20 resultaten); nooit op e-mail |
| `profiel_van(gebruikersnaam)` | naam, weergavenaam, bio, getallen en jullie relatie (vrienden, verzoek, niets) |
| `films_van(gebruikersnaam)` | als openbaar of vriend: films (id, cijfer, favoriet, eigen titel bij eigen films), datums van kijkbeurten en openbare reviews; kijklijst alleen voor vrienden (keuze 1) |
| `lijsten_van(gebruikersnaam)` | als openbaar of vriend: de lijsten |
| `vraag_vriend(gebruikersnaam of code)` | verzoek sturen; geen grens die je merkt (alleen een vangnet tegen spam-accounts, zie hoofdstuk 10); geen verzoek als een van beiden blokkeert |
| `accepteer_vriend`, `verwijder_vriend` | accepteren; weigeren, intrekken of ontvrienden |
| `vrienden()` | je vrienden en open verzoeken (in en uit) |
| `blokkeer`, `deblokkeer` | blokkeren haalt de vriendschap weg |
| `activiteit(voor, aantal)` | activiteit van vrienden (keuze 5): kijkbeurten, cijfers, openbare reviews, nieuwe lijsten en kijklijst, nieuwste eerst, per pagina |
| `reviews_van_film(film_key, voor, aantal)` | openbare reviews onder een film: eerst van vrienden, dan van anderen; geblokkeerd en verborgen overslaan |
| `open_gesprek(gebruikersnaam)` | het 1-op-1-gesprek met een vriend (maakt het als het er nog niet is) |
| `maak_groep(id, naam, leden)`, `voeg_toe`, `haal_weg`, `verlaat_groep`, `hernoem_groep`, `maak_beheerder`, `demp` | groepen beheren (alleen eigen vrienden toevoegen; weghalen, hernoemen en beheerder maken alleen door een beheerder). **Migratie 24, nog niet op een database** |
| `groep_leden(gesprek)`, `groep_zaal(gesprek)`, `groep_activiteit(gesprek, voor, aantal)` | wie erin zit, van elk lid de laatste kijkbeurt, en wat iedereen deed; wat je van een lid ziet bepaalt `intern.kijkrecht`, net als buiten de groep. Migratie 24 |
| `mijn_groepen()` | voor 'Mijn gegevens downloaden' (AVG). Migratie 24 |
| `gesprekken()` | je gesprekken met het laatste bericht en het aantal ongelezen; sinds migratie 24 ook je groepen (één rij, ook zonder bericht) |
| `berichten(gesprek, voor_volgnr, aantal)` | berichten per pagina (50) |
| `stuur(id, gesprek, tekst, film_id)` | bericht versturen (grens 60 per minuut en 2.000 per 24 uur) |
| `gelezen(gesprek, volgnr)`, `verwijder_bericht(id)` | gelezen tot; eigen bericht verwijderen |
| `meld(soort, doel, reden, toelichting, film_id)` | melden (review, bericht, profiel, TMDB-review, lijst of de naam van een groep); een verborgen lijst ziet alleen de eigenaar nog |
| `ben_ik_geschorst()`, `verborgen_tmdb_reviews(ids)` | je eigen schorsing; welke TMDB-reviews de beheerder verborg |
| `mijn_berichten`, `mijn_meldingen`, `mijn_moderatie` | voor 'Mijn gegevens downloaden' (AVG), samen met je profiel, vriendschappen en blokkades (`core/gedeeld/profiel.js`, `mijnSocialeGegevens`): je berichten, je meldingen, en wat de moderatie over jou bewaart (schorsing, wat er van jou verborgen is, meldingen over jouw inhoud zonder melder of toelichting) |
| `ben_ik_beheerder()`, `open_meldingen()`, `handel_af(soort, doel, besluit)`, `hef_schorsing_op(naam)` | alleen voor beheerders: open meldingen met een kopie van wat er gemeld werd; verbergen, terugzetten, laten of schorsen |
| `moderatie_overzicht()`, `maak_zichtbaar(soort, doel)` | alleen voor beheerders: alles wat nu verborgen of geschorst is (ook zonder open melding), en dat weer zichtbaar maken (migratie 18) |
| `meldingen_claim()`, `meldingen_vrijgeven(ids)` | alleen voor de Edge Function `meldingen-mail` (service_role): hooguit één mail per open stapel; mislukt de mail, dan weer vrijgeven (migratie 19) |
| `meldingen_herinnering_claim()`, `meldingen_herinnering_vrijgeven(ids)`, `zet_project_url(url)` | alleen voor `meldingen-mail`: de dagelijkse herinnering (hooguit één per 23 uur, alle open meldingen) en het eigen adres van het project. Elke ochtend roept `intern.herinner_beheerder()` (pg_cron + pg_net) de functie aan, alleen als er iets ligt (migratie 22) |

## 4. Live (chat)

- **Groepen** (migratie 24): `gelezen` seint in een groep alleen naar jezelf, niet naar elk lid. Een andere naam of andere leden geeft het seintje `groep`.
- **Eén vast privé kanaal per gebruiker** (`gebruiker:<id>`), alleen zolang de app voorop staat (`core/levensloop`).
  De functies zelf (`stuur`, `gelezen`, `verwijder_bericht`, verbergen) sturen met `realtime.send` een seintje zonder
  tekst (gesprek en volgnummer) naar het kanaal van elk lid (`intern.sein`); de app haalt het bericht daarna op. In een groep van
  250 zijn dat 250 seintjes per bericht, en nog eens 250 als iedereen de chat open heeft: wie het bericht leest, krijgt een seintje
  naar zijn eigen andere toestellen. Supabase Pro kan er 2.500 per seconde aan, dus ongeveer 5 berichten per seconde als iedereen
  de chat open heeft, het gratis plan maar 100. Een groep van meer dan 30 leden doet het daarom rustig aan
  (`features/chat/drukte.js`): een open gesprek haalt eens per 1 tot 3 seconden op, de lijst eens per 10 tot 15 seconden. Bij de lancering gaat Laurens over op Pro (besloten 12 december), daarom
  kon de grens op 24 december van 100 naar 250 (keuze 8, migratie 36).
- **'Typt…'** gaat via een tweede kanaal per gesprek (`gesprek:<id>`), alleen zolang dat gesprek open is.
- RLS op `realtime.messages`: je mag alleen je eigen kanaal lezen, en een gesprekskanaal alleen als je lid bent.
- Gemist terwijl de app dicht was? Bij openen haalt de app `gesprekken()` en de nieuwe berichten op. Live is alleen
  een versneller, nooit de enige weg.

## 5. Moderatie (Apple-richtlijn 1.2)

- **Melden** kan bij elke review, elk bericht, elk profiel en elke groep (`core/moderatie`, gedeeld door alle features).
- **Blokkeren** vanaf elk profiel en in elke chat; werkt in de database (RLS en functies).
- **Woordfilter:** bij het tonen maskeert de app scheldwoorden in reviews, berichten, lijstnamen en eigen filmtitels
  van anderen (`core/moderatie/woordfilter.js`, nl + en). Een weergavenaam of bio met zulke woorden weigert de server
  bij het opslaan met dezelfde lijsten (`intern.tekst_toegestaan`, migratie 21; een weergavenaam is iets strenger).
  Gebruikersnamen controleert de server strenger: een grof woord mag nergens in de naam staan.
- **Voor Laurens:** bij een nieuwe melding stuurt een Edge Function een mail (via Brevo, dat al de inlogmails
  verstuurt), met alleen aantallen. Afhandelen gebeurt in Instellingen in de app (`features/beheer`, alleen zichtbaar
  voor beheerders, achter `flags.melden`): 'verbergen', 'terugzetten', 'laten' of 'schorsen', en in een overzicht
  alles wat nu verborgen of geschorst is, met 'weer zichtbaar' en 'schorsing opheffen'.
- **TMDB-reviews:** 'Verberg' (alleen voor jezelf, lokaal) en 'Meld' (naar Laurens).

## 6. Wat er verandert aan bestaande functies

- **Profiel-tab:** de rekenfuncties in `features/profiel/logic.js` krijgen de films als invoer in plaats van ze zelf uit
  `S.docs` te halen. Zo tekent hetzelfde scherm ook het profiel van een ander (uit `films_van`).
- **Review schrijven:** keuze 'Openbare review' / 'Alleen voor mij', met 'Iedereen kan dit zien'. Zonder profiel
  vraagt de app eerst een gebruikersnaam.
- **Filmscherm:** onder de film eerst je eigen review, dan reviews van vrienden, dan van anderen, dan TMDB
  (volgorde die al in `features/film/reviewbronnen.js` klaarstaat).
- **Eenmalige vraag** (zodra reviews live zijn): 'Wil je je bestaande reviews openbaar maken?' Ja zet `openbaar` op al
  je kijkbeurten met tekst, via de gewone sync; het antwoord komt in `profielen.reviews_gevraagd`.
- **Letterboxd-import:** reviews komen binnen met `openbaar = false`.
- **Alles wissen:** raakt profiel, vrienden en chats niet (keuze 7). Je kijkbeurten gaan wel weg, en daarmee ook je
  openbare reviews (een review hoort bij een kijkbeurt).
- **Account verwijderen:** alles cascade. In gesprekken staat daarna 'verwijderd account'.
- **Mijn gegevens downloaden:** plus je sociale gegevens (`mijnSocialeGegevens` in `core/gedeeld/profiel.js`: profiel met je vorige gebruikersnaam, vriendschappen, blokkades met hoe diegene toen heette, `mijn_berichten`, `mijn_meldingen`, `mijn_moderatie`).
- **Uitloggen:** pushtoken van dit toestel weg; live kanaal dicht; alle sociale geheugens in de app gewist (`vergeetSociaal` en `bijUitloggen` in `core/sessie.js`).
- **Vrienden-tab:** de demo (`flags.vriendenDemo`) verdwijnt pas als de echte tab er staat.
- **privacy.html:** per blok bijwerken (profiel, vriendschappen, blokkades, meldingen, berichten, pushtokens).

## 7. Schermen (de vormgeving komt in de ontwerpfase)

- **Profiel kiezen:** gebruikersnaam (meteen zien of hij vrij is) en weergavenaam; uitleg wat openbaar is.
- **Vrienden-tab** met twee onderdelen, zoals de demo: **Activiteit** (vrienden bovenaan, uitnodigen, wat je vrienden
  kijken en reviewen) en **Chats** (gesprekken en groepen).
- **Vrienden zoeken:** op gebruikersnaam, of code invullen; je eigen code delen via het deelmenu.
- **Verzoeken:** binnengekomen en verstuurd.
- **Profiel van een ander:** zelfde opbouw als je eigen Profiel, plus knoppen vriend worden, chatten, blokkeren, melden.
- **Chat:** berichten, film delen als kaart (direct openen of op je kijklijst zetten), gelezen, 'typt…'.
- **Groep:** naam, leden, beheerders, dempen, verlaten.
- **Instellingen:** profiel openbaar/privé, je code, geblokkeerde mensen.
- **Beheer** (alleen Laurens): open meldingen.

## 8. Bouwblokken S1–S9

Elk blok: migratie → testproject (akkoord) → pgTAP-tests en `rls:test` → Security Advisor → app-code achter de vlag →
rooktest en iPhone → pas daarna (akkoord) het echte project.

| Blok | Wat | Hangt af van |
| --- | --- | --- |
| **S1** | Profielen: tabel, `maak_profiel`, `zoek_profiel`, profiel kiezen, Instellingen openbaar/privé. **S1a** (12 december): migratie 7 `profielen` + woordfilter (op het testproject, met akkoord) en migratie 8 (logica naar schema `intern`, na de Advisor), allebei op het testproject; 49 pgTAP-tests. **S1b**: `core/gedeeld/profiel.js` + `features/mijnprofiel` (Instellingen: profiel maken/bewerken, openbaar/alleen vrienden, code delen/vernieuwen; download met profiel), achter `flags.vrienden` | — |
| **S2** | Vriendschappen en blokkades: verzoeken, code, accepteren, blokkeren; Vrienden-tab met echte vrienden. **S2a**: migratie 9 (`vriendschappen`, `blokkades`, teller voor het vangnet in `intern`; `vraag_vriend(naam, code)` met twee aparte parameters, omdat een naam van 8 tekens op een code kan lijken; wie geblokkeerd is, krijgt 'niet-gevonden'; `geblokkeerden()` voor de lijst in Instellingen); 69 pgTAP-tests. **S2b**: tab Vrienden met echte vrienden (zoeken, code, verzoeken, ontvrienden, blokkeren), 'Geblokkeerde mensen' in Instellingen, download met vrienden en blokkades; achter `flags.vrienden` | S1 |
| **S3** | Profiel van een ander: `profiel_van`, `films_van`, `lijsten_van`; Profiel-logica met invoer. **S3a**: migratie 10 (`intern.kijkrecht` op één plek: geen, profiel, films of alles; `films_van` per pagina van 1.000 films, want de API geeft standaard hooguit 1.000 rijen; kijkbeurten alleen datum + cijfer, reviewtekst pas in S4; de getallen rekent de app zelf uit); 41 pgTAP-tests. **S3b**: de sheet 'vriend' is het profiel van iemand (kop, knoppen uit S2, getallen, lijsten, films per 60); het rekenwerk van je eigen Profiel staat in `features/profiel/reken.js` en rekent ook voor een ander; achter `flags.vrienden` | S2 |
| **S4** | Reviews: kolom `openbaar`, review schrijven met keuze, `reviews_van_film`, eenmalige vraag. **S4a**: migratie 11 (kolom `openbaar` standaard `false`; een sync zonder `openbaar`, van een oudere app, laat de waarde op de server staan; `reviews_van_film(film_key, vrienden, voor_moment, voor_id, aantal)` alleen voor TMDB-films, nieuwste eerst, per pagina met (tijd, id) zodat gelijke tijden niets overslaan; nooit je eigen, geblokkeerden (beide kanten op), mensen zonder profiel, privé of lege tekst; wel van een privé profiel, want de keuze 'openbaar' geldt per review; `films_van` geeft `rev` alleen bij een openbare review); 30 pgTAP-tests. **S4b**: feature `reviews` achter `flags.reviews` (samen met `flags.vrienden`). Standaard 'Openbare review' als je een profiel hebt; zonder profiel opent 'Openbare review' eerst 'Kies je profiel'. Een gekozen review krijgt `openbaarGekozen` (in `extra` op de server), zodat de eenmalige vraag alleen echte oude reviews raakt. De vraag staat als kaart bovenaan de Vrienden-tab. Een Letterboxd-import die een review vervangt, maakt hem privé | S1 |
| **S5** | Activiteit van vrienden (`activiteit`). **S5a**: migratie 12, geen nieuwe tabel: `activiteit(voor_moment, voor_id, aantal)` geeft van vrienden (ook met een privé profiel; niet bij een blokkade) drie soorten: `kijkbeurt` (moment = `created_at`, dus een import houdt zijn oude data; reviewtekst alleen als hij openbaar is), `kijklijst` (moment = `watch_at`) en `lijst` (nieuwe lijst, met aantal en de eerste vier films). Nieuwste eerst, per pagina op (moment, id); per vriend en soort hooguit één pagina via drie nieuwe indexen; momenten meer dan een dag in de toekomst tellen niet. 27 pgTAP-tests. **S5b**: in de Vrienden-tab onder je vrienden het blok 'Wat je vrienden kijken' (`features/vrienden/activiteit-*.js`, gegevens via `core/gedeeld/activiteit.js`), per 30 met 'Meer'; het blok tekent zichzelf los bij (zodat typen in het zoekveld doorgaat); na ontvrienden of blokkeren is iemands activiteit meteen weg | S2, S4 |
| **S6** | Moderatie: melden, verborgen (3 meldingen), woordfilter, mail en beheerscherm. **S6a** (13 december): migratie 15. Tabellen `meldingen`, `verborgen`, `geschorst` en `beheerders` in schema `intern`. `meld(soort, doel, reden, toelichting, film_id)` voor een review, bericht, profiel (op gebruikersnaam) of TMDB-review: hooguit één open melding per persoon over hetzelfde (sinds migratie 29 mag het na afhandelen opnieuw, maar alleen als er iets anders staat), 20 per 24 uur, niet je eigen spullen, alleen wat je kunt zien. 3 verschillende melders met een open melding = automatisch verborgen (een TMDB-review alleen door een beheerder). Verborgen: review weg onder de film, in de activiteit en in het profiel (cijfer blijft); bericht leeg met `verborgen` (seintje 'verborgen'); profiel krijgt de gebruikersnaam als naam en een lege bio (oude waarden bewaard voor terugzetten). Beheer: `open_meldingen()`, `handel_af(soort, doel, besluit)` met verbergen / terugzetten / laten / schorsen, `hef_schorsing_op(naam)`; de server kijkt in `beheerders` (nog leeg; jezelf toevoegen komt in S6c). Schorsen: `blokkade_tussen` telt een geschorst account als geblokkeerd voor iedereen, dus alle leesfuncties en de chat slaan hem over; hij kan nog inloggen, downloaden en zijn account verwijderen (AVG). `mijn_meldingen()` voor de download, `ben_ik_geschorst()`, `verborgen_tmdb_reviews(ids)`. `films_van` geeft bij een openbare review nu ook het id (om te melden). Afgehandelde meldingen gaan na 180 dagen weg (cron). 80 pgTAP-tests, breuktest 13/13; op het testproject (db:test 449/449, Advisor alleen INFO). **S6b** (21 december): melden en woordfilter in de app (`features/melden`, `core/moderatie`, `core/gedeeld/moderatie.js`, achter `flags.melden`). Het woordfilter maskeert bij het tonen (eerste letter blijft, rest •) in reviews en berichten van anderen; samenstellingen als 'kankerlijer' wel, gewone woorden als 'kankeronderzoek' of 'kleren' niet. Een TMDB-review kun je ook alleen voor jezelf verbergen (op het toestel, 180 dagen). Je meldingen zitten in de download. **S6c** (21 december): migratie 16 en `features/beheer`. Beheerders zien in Instellingen 'Meldingen afhandelen' met de inhoud (onverbloemd) en de toelichtingen, niet wie meldde. Na een nieuwe melding roept de app de Edge Function `meldingen-mail` aan; die mailt (Brevo) alleen de aantallen per soort van nog niet gemailde meldingen en zet daarna `gemaild_at`. Mislukt de mail, dan blijft alles staan voor de volgende keer. 15 pgTAP-tests; op het testproject (db:test 464/464, Advisor niets nieuws, proefmail gelukt). **Review ronde 2** (21 december): migratie 17 (verborgen profiel niet zelf terugzetten; geschorst = geen verzoeken; `reviews_van_film` zonder toekomstdatums en sneller; verbergen zonder botsing; 7-dagenregel voor automatisch verbergen), 18 (kopie bij een melding, `moderatie_overzicht`, `maak_zichtbaar`), 19 (`meldingen_claim`/`meldingen_vrijgeven`: één mail per stapel), 20 (`mijn_moderatie` in de download), 21 (woordfilter naam en bio = app). Lokaal getest in PGlite; nog niet op het testproject | S1–S5 (vóór chat live gaat) |
| **S7** | Chat 1-op-1: gesprekken, berichten, live kanaal, film delen, gelezen. Op verzoek van Laurens (13 december) vóór S6 gebouwd, achter `flags.chat`; S6 komt vóór de chat live gaat. **S7a**: migratie 13. De tabellen staan in schema `intern` (niet via de API, alleen via de functies; strenger dan RLS; de Advisor geeft alleen INFO 'RLS zonder policy', zoals bij `woordfilter`). Migratie 14: indexen op `paar_b` en `gemaakt_door` (Performance Advisor). `open_gesprek(naam)`, `gesprekken()` (alleen met minstens één bericht; laatste bericht, ongelezen, `kan_sturen`, hoe ver de ander las), `berichten(gesprek, voor_volgnr, na_volgnr, aantal)` (altijd oud → nieuw; terugbladeren of bijwerken), `stuur(id, gesprek, tekst, film_id)` (zelfde id nog eens = zelfde antwoord), `gelezen`, `verwijder_bericht` (meteen leeg), `mijn_berichten` (download). De functies sturen zelf het seintje (`realtime.send`, privé): alleen `{g, v}`, nooit tekst, omdat Supabase broadcasts 3 dagen bewaart. Policy op `realtime.messages`: alleen je eigen kanaal `gebruiker:<id>`. Is niemand meer lid, dan gaat het gesprek weg. Zonder partitie van vandaag in `realtime.messages` (Realtime nog niet gebruikt) slikt `realtime.send` het seintje; de seintje-tests worden dan overgeslagen. 74 pgTAP-tests. **S7b**: de app (`features/chat`, `core/gedeeld/chat.js` en `live.js`). Berichten alleen in het geheugen (niet op het toestel); een seintje of 'weer voorop' haalt alleen op wat nieuw is; mislukte berichten door het netwerk gaan vanzelf opnieuw met hetzelfde id; fouten van de server (blokkade, te snel) niet. In de download: je eigen verstuurde berichten | S2, S6 |
| **S8** | **S8a** Groepen (vrienden, max 250 sinds migratie 36, eerst 100): 22 december geschreven en lokaal getest (migratie 24, `groepen.test.sql` met 125 tests, breuktest 31/32), sinds 22 december op het testproject en het echte project. Vastgelegd: geblokkeerde mensen komen niet samen in een groep; zaten ze er al samen in, dan blijven ze lid maar zien ze niets van elkaar. Ga je als laatste beheerder weg, dan wordt wie er het langst in zit beheerder. Een verborgen groepsnaam wordt 'Groep'. **S8b** pushmeldingen: nog niets | S7; push vraagt een Apple Developer-account |
| **S9** | Filmmaatjes (zie plan-fase2.md) | alles hierboven |

Tussen S5 en S6 kan de eerste echte test met een paar vrienden (zonder chat).
Vóór de App Store: belastingstest chat op het testproject.

## 9. Testen

- **pgTAP** (`npm run db:test`) per blok: elke functie, elke grens, elke policy.
- **`rls:test`** met drie testaccounts op het testproject: A (openbaar of privé), B (wel of geen vriend) en C (door A
  geblokkeerd). B ziet precies wat keuze 1 en 2 toestaan; C ziet niets van A en kan A niets sturen; niemand leest
  `extra`, de kijklijst van een niet-vriend of 'Alleen voor mij'-reviews.
- **Rooktest:** nieuwe stappen per scherm, met de vlag aan op het testproject.

## 10. Ingevuld door Claude (zeg het als je het anders wilt)

1. **Chatten alleen met vrienden.** Na ontvrienden blijft het gesprek leesbaar, maar je kunt niets meer sturen.
2. **Vrienden worden meteen toegevoegd aan een groep** (net als WhatsApp), zonder uitnodiging om te accepteren;
   iedereen kan een groep zelf verlaten.
3. **Verwijderde berichten** worden meteen leeggemaakt; anderen zien 'Bericht verwijderd'.
4. **Gebruikersnaam wijzigen** hooguit één keer per 30 dagen.
5. **Automatisch verbergen** na meldingen van 3 verschillende mensen. Voorbeeld: iemand zet een scheldpartij als
   review onder een film. Zodra 3 verschillende gebruikers die review melden, verdwijnt hij meteen voor iedereen,
   ook als jij slaapt of op vakantie bent. Jij krijgt een mail en kijkt later: was het terecht, dan blijft hij weg
   (en kun je het account blokkeren); was het onterecht, dan zet je hem met één tik terug. Waarom 3 en niet 1: met 1
   kan één boos iemand elke review van een ander laten verdwijnen; met 3 moeten er echt meerdere mensen last van
   hebben. Eén persoon kan iets maar één keer melden, en een melding van iemand die je hebt geblokkeerd telt gewoon
   mee. Apple eist dat je 'tijdig' reageert op meldingen; dit zorgt dat het ergste al weg is vóór je kijkt.
6. **Geen profiel = onzichtbaar**, en een openbare review vraagt eerst om een profiel.
7. **Bio** van hooguit 160 tekens (mag leeg blijven).
8. **Beheer in de app** (alleen voor Laurens) in plaats van een aparte website. Meldingen afhandelen moet ergens
   gebeuren. Optie 1 (gekozen): een extra scherm in de app zelf, dat alleen verschijnt als jij bent ingelogd (de
   server kijkt in de tabel `beheerders`, dus niemand anders kan het openen, ook niet door met de app te knoeien).
   Daar zie je de open meldingen, met de gemelde tekst, en tik je 'verbergen', 'terugzetten' of 'account blokkeren'.
   Optie 2 zou een aparte beheerwebsite zijn: dan moet er een tweede site gebouwd, beveiligd en onderhouden worden,
   met een eigen inlog. Optie 3 is in het Supabase-dashboard met de hand rijen aanpassen: foutgevoelig en niet met
   één tik. Optie 1 is het minste werk en werkt gewoon op je iPhone, ook onderweg.
9. **Woordfilter maskeert bij het tonen**, zodat 'Alleen voor mij'-notities en de sync nooit worden geweigerd.
10. **Grenzen** (in de database, te veel = een vriendelijke melding):
    - **Vriendschapsverzoeken: praktisch onbeperkt** (besloten door Laurens, 12 december). Wie de app nieuw
      installeert en meteen 60 of 200 vrienden toevoegt, merkt nergens een grens. Alleen een vangnet tegen
      spam-accounts: hooguit 1.000 verzoeken per dag en hooguit 500 verzoeken tegelijk die nog niet beantwoord zijn.
      Verzoeken via iemands persoonlijke code tellen niet mee (die heb je van de ander zelf gekregen).
    - **Groepen: hooguit 50 die je zelf maakt** (besloten door Laurens, 12 december; een groep die je verliet telt niet meer mee, migratie 30). Lid zijn van groepen die
      anderen maakten: geen grens die je merkt (vangnet 500). Dat kost niets extra, want de app heeft één live kanaal
      per gebruiker, niet per groep.
    - 60 berichten per minuut en 2.000 per 24 uur, 200 wijzigingen aan groepen per dag (een vangnet tegen scripts: elk bericht en elke
      wijziging geeft alle leden een seintje, en die tellen mee voor het maandtegoed bij Supabase), 20 meldingen per dag.
