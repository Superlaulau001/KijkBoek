# Roadmap

Houd bij elke keuze in de basis rekening met deze functies. Bouw ze pas in hun eigen fase.
Functies in aanbouw staan achter een vlag in `src/flags.js`. Later kunnen vlaggen vanuit Supabase worden overschreven (remote config); `flags.js` geeft dan de standaardwaarden.

## Volgorde

1. **Basis** – zie [plan-basis.md](plan-basis.md)
2. **Fase 1 – Supabase:** accounts, sync, backups
3. **Fase 2 – Sociaal:** vrienden → profielen/activiteit → chat 1-op-1 → groepen → film delen → push → moderatie → filmmaatjes
4. **Fase 3 – Ontdek NL:** eigen planken met TMDB-films én makers-items, filmhuizen, festivals ([plan-ontdek.md](plan-ontdek.md))
5. **Daarna:** de filmquiz van de week (gebouwd, nog niet live, [plan-quiz.md](plan-quiz.md)), regio US, commercieel

Chat en groepen zijn hoofdfuncties, geen bijzaak: ze staan alleen achter een vlag zolang ze in aanbouw zijn.

## Fase 1 – Supabase (accounts, sync, backups)

Gebouwd (december 2026). Uitgewerkt plan: [plan-fase1.md](plan-fase1.md); wat er staat en wat nog mist: [stand-van-de-code.md](stand-van-de-code.md).

| Onderdeel | Waar |
| --- | --- |
| Verplicht account bij de eerste start: Sign in with Apple + e-mail, vanaf 16 jaar (sinds 13.59 met je geboortedatum, die we niet bewaren) | `core/auth/supabase.js`, `features/account` (inlogpoort), flag `accounts` |
| Automatische achtergrond-sync van de eigen gegevens; lokale opslag is alleen cache | `core/store/server.js`, `core/store/sync.js` (push `dirty`, pull `updated_at` > cursor; wat het laatst bij de server aankomt, wint) |
| Lokale gegevens bij de eerste login overzetten, zonder verlies | `core/store/adopt.js` |
| 'Mijn gegevens downloaden' (AVG) | `features/instellingen` via `store.exportAll()` |
| 'Account verwijderen' (Apple-eis), inclusief alle gegevens | `features/instellingen`, `core/auth.deleteAccount()`, Edge Function |
| Alle TMDB-aanroepen via een Supabase Edge Function: sleutel verborgen, centrale cache, 6-maandenregel, klaar voor commerciële licentie | `supabase/functions/tmdb`, `core/tmdb/client.js` blijft de enige plek die TMDB aanroept |
| Zoeken op titel via de server: gebouwd (11 december), anders dan eerst bedacht. Zoeken gaat rechtstreeks via de Edge Function `tmdb`, zonder eigen filmlijst; `films.json` en de maandelijkse workflow zijn weg. Nul handwerk | `features/zoeken/titels.js`, `supabase/functions/tmdb` |
| Gratis Supabase-project pauzeert na 7 dagen zonder gebruik: tijdens het bouwen rekening mee houden; bij de lancering (echte gebruikers, of Pro) speelt het niet | — |
| **Vóór de eerste andere tester: server-backups** (niet pas bij de release; besloten 11 december). Het gratis plan heeft geen backups. Gekozen op 24 december: elke nacht een eigen kopie, versleuteld en in de EU. Plan: [plan-backup.md](plan-backup.md). Hoe je er een terugzet: [terugzetten.md](terugzetten.md); eerst één keer oefenen op het testproject. Tegelijk `privacy.html` bijwerken. | [plan-backup.md](plan-backup.md), `privacy.html` |
| Bij release: `flags.devBackup = false`; backup maken en terugzetten verdwijnen | `src/flags.js`, `features/dev` |
| Databasewijzigingen alleen via migraties, RLS per tabel, Security Advisor na elke wijziging | `supabase/migrations/` |
| Server zet `updated_at` zelf via een trigger (niet de klok van het toestel), zodat 'laatste `updated_at` wint' eerlijk is | `supabase/migrations/` |
| Server vertrouwt nooit de `user_id` van de app: RLS-policies met `user_id = auth.uid()` (lezen én schrijven) | `supabase/migrations/` |
| Unieke constraint `(user_id, film_id)` op de filmtabel (lokaal: unieke index `[user_id, key]` in `films_v3`) | `supabase/migrations/`, `core/store/schema.js` |
| Zacht verwijderde records (`deleted_at`) opruimen nadat de sync ze heeft doorgegeven, lokaal en op de server | `core/store/sync.js`, `core/store/local.js` |
| 'Alles wissen' moet met accounts ook op de server wissen. Het wist nu alleen lokaal en echt (niet zacht), dus de sync merkt er niets van | `features/instellingen`, `core/store`, Edge Function |
| **E-mail via een eigen dienst** (bijv. Resend of Postmark, gratis laag): de ingebouwde e-mail van Supabase is alleen om te testen (lage limiet, alleen naar teamadressen). Nodig zodra iemand anders dan Laurens inlogt. Eenmalig instellen; afzenderadres op eigen domein. In `privacy.html` noemen (verwerker) | Supabase Auth → SMTP, `privacy.html` |
| **Gratis of Pro:** gratis tijdens het bouwen en een kleine test met vrienden. **Besloten (12 december): bij de lancering stapt Laurens over op Supabase Pro en Brevo Standard**; ontwerp daar al op (Realtime-limieten van Pro, leaked-password-bescherming, dagelijkse backups, meer mails per dag). Tot de lancering gratis; let op de limieten: database 500 MB, egress 5 GB/mnd, gelijktijdige Realtime-verbindingen (fase 2). De mail van Supabase komt pas als je eroverheen bent; daarom waarschuwt onze eigen wachter bij driekwart (functie `gezond`, [plan-drukte.md](plan-drukte.md), stap 2). Kosten zijn uitgaven, geen inkomsten (niet commercieel) | Supabase-dashboard → Usage |
| **Centrale TMDB-cache compact houden:** alleen de velden die de app gebruikt, `translations` alleen en + nl. Een volledig TMDB-antwoord is tientallen KB; 50.000 films ongefilterd vullen de gratis database al bijna. Posters altijd rechtstreeks van TMDB laden, nooit via Supabase (telt als egress) | `supabase/functions/tmdb`, migratie cachetabel |
| **Foutmeldingen zonder tracking:** fouten bij gebruikers zien zonder analytics of persoonsgegevens (alleen foutmelding, app-versie, toesteltype). Eerst samen kiezen hoe (eigen Edge Function + tabel met bewaartermijn, of een dienst in de EU), daarna in `privacy.html` | `core/fouten`, Edge Function, `privacy.html` |
| **Belastingstest vóór release:** sync met veel nep-accounts (bijv. 1.000 accounts × 500 films) op een testproject; trage query's en ontbrekende indexen opsporen (`get_advisors` performance) | `tools/`, testproject (niet de echte database) |

## Fase 2 – Sociaal (WhatsApp-achtig)

Gedeelde gegevens lopen via `core/gedeeld` (ophalen; alleen chat live via Supabase Realtime Broadcast), niet via de sync van `core/store`. Zie [ARCHITECTURE.md](ARCHITECTURE.md).

| Onderdeel | Waar |
| --- | --- |
| Vrienden: wederzijdse vriendschapsverzoeken (geen eenzijdig volgen), vrienden zoeken | `features/vrienden`, tabel friendships (RLS), flag `vrienden` |
| Profielen (standaard openbaar, optie privé) en activiteit van vrienden | `features/profiel`, tabellen profiles/activity, `core/gedeeld` |
| Reviews van andere gebruikers. Afgesproken volgorde in de sheet: eerst reviews van gebruikers van de app (jouw eigen bovenaan, dan anderen), daarna die van TMDB. De bronnenlijst staat al klaar (`film/reviewbronnen.js`: eigen → gebruikers → tmdb) | `features/film`, tabel reviews, moderatie |
| Chat 1-op-1: realtime berichten, gelezen-status, typ-indicator | `features/chat`, `core/gedeeld` (berichten live via Broadcast, 'typt…'), flag `chat` |
| Groepen: maken/beheren, beheerders, leden uitnodigen (ook via link), verlaten | `features/groepen`, router-route `groep-uitnodiging`, flag `groepen` |
| Films delen in chat als kaart (direct openen, op kijklijst zetten) | `navigate('film', {id})`, `store.films` voor de kijklijst |
| Pushmeldingen: bericht, vriendschapsverzoek, groepsuitnodiging | `@capacitor/push-notifications` (dan pas installeren), `core/push`, Edge Function die verstuurt, tik → router-route, flag `push`. Vraagt een Apple Developer-account en APNs-sleutel. |
| Melden, blokkeren, woordfilter (App Store-richtlijn 1.2) | `core/moderatie` (gedeeld door chat, groepen, reviews), tabellen reports/blocks; blokkeren ook in RLS |
| Chatberichten: bewaartermijn vastleggen, verwijderen bij account verwijderen | migratie (cascade/cron); `privacy.html` bijwerken (berichten, vriendschappen, pushtokens) |
| **Moderatie licht houden:** Apple verwacht dat meldingen binnen ongeveer een dag worden bekeken; dat doet Laurens, dus zo weinig mogelijk werk: melding per e-mail of push naar Laurens, inhoud automatisch verbergen na een paar meldingen van verschillende mensen, afhandelen met één tik (verbergen / account blokkeren) | `core/moderatie`, Edge Function, kleine beheerpagina |
| **Realtime zuinig:** alleen een Realtime-verbinding zolang de app open is (sluiten bij `pause`), één kanaal per gebruiker in plaats van per chat. Gelijktijdige verbindingen zijn de eerste limiet die met 10.000 accounts geraakt wordt | `core/gedeeld`, `core/levensloop` |
| **Belastingstest chat:** veel nep-gebruikers tegelijk in chat en groepen op een testproject, vóór release | `tools/`, testproject |
| **Filmmaatjes** (laatste onderdeel): mensen met een vergelijkbare smaak, alleen als je het zelf aanzet; vergelijking alleen op je eigen sterren, nooit TMDB-gegevens; geen dating. Zie [plan-fase2.md](plan-fase2.md) ('Filmmaatjes') | serverfunctie, `features/vrienden` of eigen feature, schakelaar in Instellingen |

**Regels voor fase 2 (uit de TMDB-check van 10 december):**

- **Alleen TMDB-id's opslaan** in chatberichten, activiteit, reviews, meldingen, groepen en curated lijsten (fase 3), nooit titels, posters of beschrijvingen. De app vult die bij het tonen aan uit zijn eigen TMDB-cache. Zo valt gedeelde opslag niet onder de 6-maandenregel en is er bij een stop van TMDB niets op te ruimen in chats. Een film delen in chat = een bericht met `{film: id}`, de kaart wordt in de app getekend, geen plaatje.
- **Geen openbare webpagina's met TMDB-inhoud zonder schriftelijk akkoord van TMDB** (geen profielpagina's of filmpagina's op het web). Uitnodigingslinks bevatten alleen een code; wie de link opent zonder app, ziet alleen 'Open in de app'. Waarom: TMDB noemt een 'destination website' als voorbeeld van commercieel gebruik, en daarvoor is een schriftelijke afspraak nodig. Laurens wil later wel openbare filmpagina's (22 december 2026): zie stap 8 in [plan-website.md](plan-website.md).
- **Geen profielfoto's die anderen zien, bij de start:** vrienden zien een letter in een kleur. Foto's van gebruikers vragen moderatie van beeld (Apple-eis), en dat is te veel handwerk. Later eventueel. Een foto op je eigen profiel kan wel (13.41), want die ziet alleen jij.
- **Spamgrenzen per account** (in de database, niet alleen in de app): vriendschapsverzoeken praktisch onbeperkt (alleen een vangnet tegen spam-accounts), max 60 berichten per minuut, max 50 eigen groepen. Te veel = vriendelijke melding. Zie [ontwerp-fase2.md](ontwerp-fase2.md).
- **TMDB-reviews kunnen melden/verbergen:** bij reviews van TMDB een knop 'Verberg deze review' (alleen voor jezelf) en 'Meld', want het is ook gebruikersinhoud in de app (Apple-richtlijn 1.2).

## Fase 3 – Ontdek NL

Uitgewerkt in [plan-ontdek.md](plan-ontdek.md). Eén Ontdek-pagina; in Nederland bepaalt de ontwikkelaar alles wat erop staat.

| Onderdeel | Waar |
| --- | --- |
| Eigen planken met ontdek-items (TMDB-films én makers-items), met de hand ingevoerd: eerst in de tabeleditor van Supabase, later eventueel een beheerpagina die met een beheerdersrol in de database (RLS) beveiligd is | gebouwd als makers, filmhuizen en een programma (migratie 25): tabellen `makers`, `makers_items`, `filmhuizen`, `vertoningen`, `maker_weken`; `features/ontdek/echt-bron.js`. Zie [plan-nieuw-ontdek.md](plan-nieuw-ontdek.md) |
| Makers-items: titel, maker, korte beschrijving, één plaatje (Supabase Storage), link naar de site van de maker; geen video. Pas online na schriftelijke toestemming van de maker | `makers_items` (`toestemming_op` verplicht), bucket `makers`; zin in `privacy.html` (staat er) en in de gebruiksvoorwaarden |
| Makers-film op je kijklijst en beoordelen; later koppelen aan TMDB, cijfers en kijkbeurten gaan mee | `films.maker_id`, functie `koppel_makers_item` (zie plan-ontdek, 'Koppelen') |
| ~~Overgang met de automatische plank~~ Vervallen: de oude Ontdek is op 22 december 2026 weggehaald (versie 13.1) | [plan-nieuw-ontdek.md](plan-nieuw-ontdek.md) |
| Pagina's voor makers/regisseurs | `features/persoon` |
| Filmhuizen (gebouwd als filmstraat op Ontdek, uit sinds 23 december 2026), festivals | `features/ontdek` (vlag `filmhuizen`), `features/festivals` (vlag `festivals`) |

## Tussendoor (klein, eerst akkoord)

| Onderdeel | Waar |
| --- | --- |
| **Kaartjesknop** op het filmscherm, alleen als de film nu in de bioscoop draait in jouw regio; link naar een overzicht van bioscooptijden, zonder verdienlink. Gebouwd met Filmladder in NL, maar **geparkeerd** (11 december): vlag uit tot Laurens de linkvorm kiest (zie [plan-ontdek.md](plan-ontdek.md), 'Kaartjesknop', met stappen om weer op te pakken) | `features/film`, TMDB `now_playing` (route mag al via de server) |

## Daarna

| Onderdeel | Waar |
| --- | --- |
| **De filmquiz van de week**: elke zondag een groep, woensdag om 20:00 samen 15 vragen, en de winnaar krijgt twee bioscoopkaartjes van Laurens. Gebouwd van 24 tot en met 26 december 2026, de server staat alleen op het testproject; hoe hij live gaat, staat in [quiz-live.md](quiz-live.md). Vervangt de losse genrequizzen, de vaste genregroepen en de prijsacties die hier eerst stonden | `features/quiz`, `features/quizprijs`, `features/quizbeheer`, `core/gedeeld/quiz.js`, vlaggen `quiz`, `quizBeheer`, `quizDemo`; plan: [plan-quiz.md](plan-quiz.md) |
| Regio US: Ontdek heeft daar nog geen inhoud (de oude planken zijn weg) | flag `regioUS` |
| **Bioscoopavond** (idee, nog niets besloten): op een vaste avond met z'n allen tegelijk een film van een jonge maker kijken. De speler komt alleen op de website, niet in de app. Van die speler, en op tablet en laptop van de zaal eromheen, is er een proef op de testserver | Eigen pagina op de website, zie [plan-bioscoopavond.md](plan-bioscoopavond.md). Pas na [plan-website.md](plan-website.md) |
| Commercieel (gesponsorde planken, donaties): eerst een commerciële TMDB-licentie, KvK, btw en nieuw privacybeleid | flags `gesponsord`/`donaties`; TMDB via de Edge Function |
