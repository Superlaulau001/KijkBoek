# Plan: fase 1, Supabase (accounts, sync, server)

Status: **in uitvoering** op branch `fase1`. Deel 2 af (10 december): `supabase/` (CLI 3.6, `config.jsonc`), migratie `supabase/migrations/20261210172301_eigen_gegevens.sql`, pgTAP-tests `supabase/tests/database/eigen_gegevens.test.sql` (32 tests) en de server-adapter `core/store/server.js`. Nog niets op een echte database: de migratie en de tests zijn gedraaid in PGlite (Postgres 17 in WASM, met een nagebootst auth-schema en rollen), alle 32 geslaagd, plus de grens per account. Deel 3 af (10 december): testproject `kijkboek-test` (gratis, Frankfurt, ref `ozdkidllkamoddzpiedu`) aangemaakt, de CLI eraan gekoppeld en migratie 1 met `db push` alleen daarheen gezet. Op het testproject 32 van 32 tests geslaagd, alles teruggedraaid (geen accounts of rijen achtergebleven); Security Advisor zonder waarschuwingen (alleen INFO 'ongebruikte index', normaal bij een lege database). Testen: `npm run db:test` (`tools/db-test.mjs`). `supabase test db --remote` vraagt Docker; dit script draait elk testbestand via `supabase db query` en eindigt met een bewuste fout die de tellers meegeeft en alles terugdraait. Het weigert het echte project. Deel 4 af (10 december, alleen code; de vlag staat uit): `core/auth/supabase.js` + `project.js`, `core/sessie.js`, `features/account` (poort met inloggen, account maken met 16+-vinkje, code uit de mail, wachtwoord vergeten met code; 'Account' + uitloggen in Instellingen), `store.wisselNaar`/`wisAccount`/`syncNu`, CSP met het project, mailsjablonen met alleen een code (`supabase/templates/`, nog niet op het testproject: `config push` in deel 5, met akkoord), `privacy.html` bijgewerkt. Extra vlag `flags.overzetten` (uit): zo kan Laurens in deel 5 inloggen zonder dat zijn echte films naar het testproject gaan. Tests: `test/account.test.js` (poort → inloggen → sync → uitloggen met nep-Supabase). Nagelopen (10 december): uitloggen wacht nu een lopende sync-ronde af (die schreef anders records terug na het wissen), wachtwoord herstellen kan opnieuw als de code al gebruikt is, het privacybeleid opent binnen de app (in de iOS-app deed de link niets), 'Alles wissen' verborgen zolang je bent ingelogd, dubbel tikken op Uitloggen kan geen kwaad, en het e-mailadres blijft na uitloggen niet in de poort staan. Voor deel 5: de ingebouwde mail van Supabase stuurt maar een paar mails per uur, en of de taalkeuze in de mailsjablonen werkt, zien we pas aan een echte mail. Deel 6 (code) af en deel 5 klaargezet (10 december): 'Alles wissen' werkt nu ook met een account (`wis_alles()` in migratie 2 `20261210190000_alles_wissen.sql`, met tabel `account_stand.gewist_op`; andere toestellen zien dat bij de volgende sync en legen zichzelf). Afwijking van het plan: `gewist_op` staat in een eigen tabel in plaats van in de metadata van het account, omdat gebruikers hun metadata zelf kunnen wijzigen en RLS dan niets beschermt. Account verwijderen via de Edge Function `supabase/functions/account-verwijderen` (id alleen uit de sessie), gegevens downloaden met accountgegevens (`store/export.js`). RLS-test met twee echte accounts: `npm run rls:test` (`tools/rls-test.mjs`). `config.jsonc` gelijkgetrokken met het testproject: `config diff` toont alleen de 6 bedoelde wijzigingen. Deel 5 af (10 december, met Laurens): config, migratie 2 en de functie staan op het testproject; eigen maildienst Brevo (stap 9 naar voren gehaald, want een gratis project zonder eigen SMTP staat geen eigen sjablonen toe); test op iPhone + simulator en de RLS-test met twee accounts allemaal geslaagd, zie `docs/fase1-akkoord.md`. `flags.accounts` staat weer uit. Volgende: stap 5 van het plan (adopt met de echte gegevens) of stap 7 (TMDB via de server), eerst akkoord.
Afwijkingen van het concept: vier functies `sync_<tabel>(rijen)` in plaats van alleen `sync_films` (één vorm voor de sync; botsing op key/naam houdt het server-id), `clock_timestamp()` in plaats van `now()` (elke rij een eigen tijd), grens per account als statement-trigger (één telling per insert), en de TMDB-regel ook als check in de database (geen titel bij TMDB-films, in lijsten alleen bij eigen films, makers alleen met id). In `config.jsonc` (lokaal; het echte project pas met akkoord): geen GraphQL, wachtwoord minstens 8 met letters en cijfers, e-mail eerst bevestigen.
Deel 1 af (10 december): `servervorm.js`, `samenvoegen.js`, `sync.js` (getest tegen een nep-server, `test/hulp/nepserver.js`) en `adopt.js` (ook gecontroleerd met een kopie van de echte backup: 154 films, 149 kijkbeurten, niets kwijt, 0 TMDB-titels op de server). Oorspronkelijk concept, geschreven in de nacht van 10 op 11 december 2026 (nachtwerk G1). Nog niets goedgekeurd, nog niets gebouwd.
Er is niets aan Supabase gevraagd of veranderd voor dit plan. Of er al een project in Frankfurt bestaat, staat er dus niet in.
Zie ook [roadmap.md](roadmap.md) (fase 1), [plan-basis.md](plan-basis.md) (de vorm van dit plan) en [ARCHITECTURE.md](ARCHITECTURE.md).

## Doel

Na fase 1 heeft iedereen een account. Alle eigen gegevens (films, kijkbeurten, lijsten, voorkeuren) staan op de server
en synchroniseren vanzelf. De lokale opslag is dan alleen nog een cache voor offline gebruik. Nieuwe telefoon: inloggen, en alles is terug.
TMDB loopt via de server (sleutel niet meer in de app), en zoeken op titel ook (films.json verdwijnt).
De schermen veranderen bijna niet: alleen een inlogpoort en twee knoppen bij Instellingen.

## Wat al klaarstaat (uit de basis)

- Records hebben al `id` (uuid), `user_id`, `created_at`, `updated_at`, `deleted_at` en `dirty` (`core/store/records.js`, `schema.js`).
- Kijkbeurten hebben een eigen id en verwijzen naar de film via `film_key`, niet via de uuid van de film. Daardoor overleeft een kijkbeurt het als de film-uuid verandert (zie 'Dezelfde film op twee toestellen').
- `core/auth` (nu altijd `lokaal`), `core/store/sync.js` en `adopt.js` bestaan als lege plekken. `flags.accounts` staat uit.
- Alle TMDB-aanroepen gaan door `core/tmdb/client.js`; de 6-maandenregel staat in `core/tmdb/bewaar.js`.
- `store.exportAll()` is compleet (D2), backup-import is robuust (D3).

## Besluiten die al vastliggen (CLAUDE.md, roadmap)

Supabase in Frankfurt. Migraties alleen in `supabase/migrations/`. RLS op elke tabel, GRANT per tabel, Security Advisor na elke wijziging.
In de app alleen de publishable key. Geen `supabase db push` zonder akkoord van Laurens. RLS testen met twee accounts.
De server zet `updated_at` zelf. De laatste wijziging wint. De server vertrouwt nooit de `user_id` van de app.

## Tabellen (eigen gegevens)

Vier tabellen, één per lokale store. Elke tabel heeft dezelfde vaste kolommen:

| Kolom | Type | Waarom |
| --- | --- | --- |
| `id` | `uuid primary key` | gemaakt door de app (`crypto.randomUUID()`), zodat offline maken kan |
| `user_id` | `uuid not null default auth.uid() references auth.users on delete cascade` | account weg = alles weg |
| `created_at` | `timestamptz not null` | van de app (oorspronkelijke datum blijft, ook na overzetten) |
| `updated_at` | `timestamptz not null` | **altijd door de server gezet** (trigger, `now()`): klok van het toestel telt niet |
| `deleted_at` | `timestamptz` | zacht verwijderen, zodat andere toestellen het merken |
| `extra` | `jsonb not null default '{}'` | velden die de app wel heeft maar die (nog) geen kolom zijn: niets gaat verloren |

`dirty` staat niet op de server: dat is alleen 'nog niet verstuurd' op het toestel.

| Tabel | Eigen kolommen | Regels |
| --- | --- | --- |
| `films` | `key text`, `film_id bigint` (TMDB-id, of een tijdstempel bij een eigen film), `custom bool`, `t text` (titel, alleen bij eigen films), `rating smallint`, `watch bool`, `watch_at bigint`, `upd bigint`, `fav bigint` (favoriet: volgorde, max 4) | uniek `(user_id, key)`; `rating` leeg of 10–100 even; `t` max 300 tekens |
| `kijkbeurten` | `film_key text`, `d date` (leeg bij snel raten zonder datum), `r smallint`, `rev text`, `at bigint` | `r` zoals `rating`; `rev` max 20.000 tekens |
| `lijsten` | `name text`, `items jsonb` (`[{id, t, at}]`), `at bigint`, `upd bigint` | `name` max 200 tekens; `items` een array, max ±1 MB |
| `voorkeuren` | `name text`, `value jsonb` | uniek `(user_id, name)`; alleen bekende namen (`diensten`, `mensen`, `swipeNee`, `mascotte`, en sinds migratie 37 `import`); max ±1 MB |

Indexen: `(user_id, updated_at)` op elke tabel (voor het ophalen van wijzigingen), `(user_id, film_key)` op kijkbeurten.
De lokale namen blijven (`films_v3`, `logs`, `lists`, `prefs`); de vertaling naar servernamen en kolommen staat op één plek (`core/store/servervorm.js`, puur en getest).

**Instellingen** (taal, regio, trillen, geluid) blijven per toestel en gaan niet naar de server. Dat past bij de keuze in D2.

### TMDB-gegevens in eigen records (6-maandenregel)

Filmtitels (`films.t`, `lijsten.items[].t`) en namen/foto's van makers (`voorkeuren.mensen`) komen van TMDB.
Op het toestel worden ze ververst (stap 8). Maar op de server zouden ze blijven staan als iemand de app maanden niet opent.
**Voorstel (aanbevolen):** de server bewaart bij TMDB-films geen titel en bij makers alleen het TMDB-id. De app vult die velden aan uit de TMDB-cache.
Alleen bij eigen films (`custom = true`) staat de titel op de server, want die is van de gebruiker zelf.
Alternatief: een dagelijkse cron die TMDB-velden leegmaakt in records die langer dan 180 dagen niet zijn bijgewerkt. Dat is meer code en lastiger te testen.
→ **Akkoordpunt 1: gekozen (10 december) voor het voorstel.** Gebouwd in `core/store/servervorm.js` (weghalen vóór versturen) en `core/store/samenvoegen.js` (`vulTmdbAan`: terugzetten uit de lokale versie).

## RLS per tabel

Voor alle vier tabellen hetzelfde, bewust per tabel uitgeschreven in de migratie:

```sql
alter table public.films enable row level security;
revoke all on public.films from anon;
grant select, insert, update, delete on public.films to authenticated;

create policy films_lezen    on public.films for select to authenticated using ((select auth.uid()) = user_id);
create policy films_maken    on public.films for insert to authenticated with check ((select auth.uid()) = user_id);
create policy films_wijzigen on public.films for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy films_wissen   on public.films for delete to authenticated using ((select auth.uid()) = user_id);
```

- `(select auth.uid())` in plaats van `auth.uid()`: dan rekent Postgres het één keer uit per query (de Performance Advisor waarschuwt anders).
- `with check` bij wijzigen: je kunt een record niet aan iemand anders geven.
- `anon` (niet ingelogd) krijgt niets. Er zijn geen openbare eigen gegevens in fase 1. Openbare profielen komen in fase 2, in eigen tabellen.
- Triggerfuncties krijgen `set search_path = ''` (anders waarschuwt de Security Advisor).
- **Tests:** pgTAP-tests in `supabase/tests/` (`supabase test db`). Account A maakt films; account B ziet ze niet, kan ze niet wijzigen of wissen, en kan geen record met de `user_id` van A maken. Niet ingelogd ziet niemand iets. Draaien op een lokale Supabase (`supabase start`, vraagt Docker) of op een apart testproject, **nooit eerst op de echte database**.
- Misbruik: een grens per account (bijvoorbeeld max 50.000 films en 200 lijsten) via een trigger, zodat één account de gratis database niet kan vullen. Klein; meenemen in dezelfde migratie. Sinds migratie 28 telt ook hoeveel tekst erin staat, en ook bij wijzigen: alleen rijen tellen hield één groot verzoek niet tegen.

## Sync (`core/store/sync.js`)

Alleen voor de eigen gegevens. Chat, vrienden en groepen gaan in fase 2 via `core/gedeeld` (heette eerst `core/realtime`).

1. **Wanneer:** bij inloggen, bij het starten, ±2 s na een wijziging (samengevoegd), als de verbinding terugkomt (`online`) en als de app weer naar voren komt (`@capacitor/app`, al geïnstalleerd). Niet met een vaste timer op de achtergrond.
2. **Eerst omhoog (push):** alle records met `dirty = 1`, in brokken van 500 per tabel. Films eerst, dan kijkbeurten, lijsten en voorkeuren. Lukt een brok, dan krijgen die records `dirty = 0` en de `updated_at` van de server. Is een record in de tussentijd opnieuw gewijzigd, dan blijft het `dirty`.
3. **Dan omlaag (pull):** per tabel alles met `updated_at > cursor`, in pagina's van 1000, gesorteerd op `(updated_at, id)`. De cursor is altijd een **servertijd** en wordt per account en tabel bewaard (alleen in `core/store`).
   Ophalen gaat met 5 minuten overlap: een transactie die net vóór de cursor begon maar later klaar was, wordt zo niet gemist. Dubbel binnenkomen kan geen kwaad.
4. **Samenvoegen:** een binnenkomend record vervangt het lokale, behalve als het lokale `dirty` is (die gaat bij de volgende push omhoog). Daarna een seintje `{type: 'sync'}` via `store.subscribe()`, zodat de schermen opnieuw tekenen. De samenvoegregels komen in een puur bestand (`core/store/samenvoegen.js`), met tests.
5. **Laatste wint, met de serverklok:** wie het laatst bij de server aankomt, wint. Dat is eerlijk, want de klok van een toestel kan verkeerd staan. Nadeel: een wijziging die offline is gedaan en pas later aankomt, overschrijft een nieuwere van een ander toestel. Voor één persoon met meestal één telefoon is dat acceptabel. Kijkbeurten hebben een eigen id, dus twee kijkbeurten van twee toestellen blijven allebei bestaan.
   **Een herhaling is geen nieuwe aankomst** (13.24): kwam iets wel aan maar het antwoord niet (telefoon meteen vergrendeld), dan kijkt het toestel de volgende keer eerst wat de server heeft. Is daar een versie van ná het versturen, dan telt die, ook als je hem intussen op je laptop aanpaste of weghaalde (`core/store/onderweg.js`).
   **Ontvangstbewijs** (migratie 42): elk pakket krijgt een nummer, en de server onthoudt per toestel het laatste dat aankwam (`intern.aangekomen`, 90 dagen). Zo weet het toestel het zeker, ook als zijn klok verkeerd staat. Staat die migratie nog niet op een project, dan schat het toestel het zoals eerst, met de klok.
6. **Dezelfde film op twee toestellen** (offline toegevoegd, dus twee uuid's voor dezelfde `key`): de server houdt er één (uniek `(user_id, key)`). Films gaan daarom omhoog via een kleine databasefunctie `sync_films(records)` (`security invoker`, dus RLS geldt). Die doet bij een botsing op `key` een update van alles behalve `id` en `created_at`, en geeft de server-id terug. De app neemt die id over. Kijkbeurten hangen aan `film_key` en blijven dus gewoon goed. Voorkeuren werken net zo op `(user_id, name)`.
7. **Zacht verwijderde records opruimen:** op het toestel weg zodra de server ze heeft (push gelukt) en ze ouder zijn dan 30 dagen. Op de server weg na 90 dagen (dagelijkse `pg_cron`). Een toestel dat langer dan 90 dagen niet synchroniseerde, doet één keer een volledige vergelijking: wat lokaal niet `dirty` is en op de server ontbreekt, gaat lokaal weg.
   Een film die weggehaald is terwijl er nog een kijkbeurt van bestaat (op een ander toestel gelogd), blijft in beeld en wordt na een paar rustige rondes vanzelf weer rechtgezet (`teHerstellen` in `core/store/bewaren.js`). Andersom ook: zijn alle kijkbeurten van een film weg, dan heeft hij geen cijfer meer, en staat er verder niets in, dan gaat hij weg. Een film die je weghaalt, gaat pas naar de server als zijn kijkbeurten daar ook weg zijn.
8. **Sessie verlopen of offline:** gewoon doorwerken op de cache. Een verlopen sessie is nooit een reden om lokale gegevens te wissen. De sync wacht tot de sessie ververst is.
9. **Status:** `store.status()` krijgt `{ nietVerstuurd, laatsteSync }`. In de ontwerpfase kan daar een klein icoontje bij (niet in fase 1 zelf).

## Overzetten bij de eerste login (`core/store/adopt.js`)

Bestaande gebruikers (PWA, iOS-testapp) hebben records met `user_id = 'lokaal'`. Die moeten zonder verlies naar het account.

1. **Eerst een kopie:** alle lokale records als `kb-voor-adopt` (zoals `kb-voor-v3` in stap 6). Lukt die niet, dan wordt er niets overgezet en blijft de app lokaal werken, met een melding.
2. **Leeg account op de server** (de normale situatie): alle records krijgen `user_id = <account>` en `dirty = 1`, waarna de sync ze omhoog stuurt. Uuid's en `created_at` blijven gelijk.
3. **Account heeft al gegevens** (bijvoorbeeld eerst op de iPhone-app ingelogd, daarna in de PWA): eerst alles van de server ophalen, dan samenvoegen.
   - Films met dezelfde `key`: de nieuwste `upd` bepaalt cijfer, kijklijst en titel.
   - Kijkbeurten: allebei houden. Dubbele (zelfde film, datum, cijfer en `at`; dat gebeurt als beide toestellen uit dezelfde backup komen) worden één.
   - Lijsten met dezelfde id: de nieuwste. Voorkeuren: `diensten`, `mensen` en `swipeNee` worden samengevoegd (niets kwijt).
   - Server-gegevens worden bij het overzetten **nooit** gewist.
4. Archief: een record heeft één id, dus de 'lokaal'-versie kan niet naast de account-versie blijven staan. Daarom is de kopie van punt 1 (`kb-adopt-kopie`, met aantallen) het archief: 30 dagen bewaren, daarna weg, maar alleen als het account minstens zoveel levende films, kijkbeurten en lijsten heeft (`kopieBesluit` in `adopt.js`). Overzetten zelf gebeurt in één transactie (`local.wissel`): nooit half.
5. **Test:** met een kopie van de echte backup en een nep-server in het geheugen (dezelfde functies als de echte sync). Daarna met twee testaccounts op het testproject. Geen echte gegevens van Laurens op de server vóór akkoord.

## Inloggen (`core/auth/supabase.js`, `features/account`)

- Pakket `@supabase/supabase-js` (**nieuwe dependency: akkoord nodig**). Alleen gebruikt in `core/auth` en `core/store`. Het alternatief, alles zelf met `fetch`, is veel meer code voor sessies en verversen.
- **E-mail + wachtwoord (aanbevolen)** in plaats van alleen een e-mailcode. Reden: Apple wil bij de review een testaccount met wachtwoord. `privacy.html` noemt al een wachtwoord. Wachtwoord vergeten gaat met een **code per e-mail** (OTP) in plaats van een link, zodat er geen deep links of universal links nodig zijn (die vragen een Apple-account en een eigen domein).
- Bij registreren: vinkje '16 jaar of ouder' (verplicht). Datum van bevestigen in de metadata van het account (`leeftijd16_op`), geen extra tabel.
- Inloggen met Apple: later, als er een Apple Developer-account is (kost $99 per jaar). Zolang de app alleen e-mail aanbiedt, eist Apple dat niet.
- De inlogpoort staat achter `flags.accounts`. Met de vlag uit werkt alles zoals nu (`lokaal`).
- Uitloggen: eerst versturen wat nog niet verstuurd is. Lukt dat niet (offline), dan een waarschuwing met het aantal wijzigingen. Daarna wordt de lokale cache van dat account gewist (gedeelde telefoon).
- **Nieuwe persoonsgegevens:** e-mailadres, wachtwoord (alleen als hash bij Supabase), en alle eigen gegevens nu ook op de server. → `privacy.html` bijwerken (staat er grotendeels al in).

## TMDB via de server (Edge Function `tmdb`)

- `supabase/functions/tmdb`: de app stuurt pad + parameters, de functie voegt de sleutel toe (secret, nooit in de app) en vraagt het aan TMDB.
- **Alleen ingelogd** (JWT verplicht): zo kan niemand anders de sleutel via de functie gebruiken. Alleen een vaste lijst paden (`/movie/…`, `/discover/movie`, `/search/…`, `/person/…`, `/trending/…`, `/watch/providers/…`, `/configuration`).
- **Centrale cache:** tabel `tmdb_cache (sleutel text primary key, data jsonb, at timestamptz)`. Sleutel = pad + gesorteerde parameters.
  Filmdetails 120–150 dagen geldig (gespreid, zoals `verversNa`), lijsten (discover, trending) 1 dag. Een dagelijkse `pg_cron` wist alles wat ouder is dan 180 dagen: de 6-maandenregel geldt ook hier.
- **Compact:** alleen de velden die `core/tmdb/map.js` gebruikt, `translations` alleen en + nl. Een volledig antwoord is tientallen KB; zonder filter is de gratis database met ±50.000 films al bijna vol.
- RLS aan op `tmdb_cache`, **geen policies en geen GRANT** voor `anon`/`authenticated`: alleen de functie (service role) leest en schrijft. Security Advisor meldt dan 'RLS zonder policy' als info; dat is hier bewust.
- Posters blijven rechtstreeks van `image.tmdb.org` komen, nooit via Supabase (dat zou egress kosten).
- `core/tmdb/client.js` blijft de enige plek: met de nieuwe vlag `tmdbServer` gaat `tmdb()` naar de functie in plaats van naar TMDB. Het korte geheugen en de wachtrij blijven in de app.
- CORS: de functie staat `capacitor://localhost` en het adres van de testversie op GitHub Pages toe.
- Daarna verdwijnt `VITE_TMDB_KEY` uit de build (de sleutel staat dan alleen nog als secret in Supabase en in GitHub Actions voor de filmlijst).

## Zoeken op titel via de server (films.json weg)

- Tabel `filmtitels (id bigint primary key, titel text, populariteit real, at date)` met de ±120.000 populairste films. Extensie `pg_trgm` met een trigram-index op `titel`.
- Databasefunctie `zoek_titels(q text, n int)`: beste overeenkomst eerst, daarna de populairste. Alleen voor `authenticated`. Zelfde uitkomst als nu in `core/catalog.js` (vergelijken met de bestaande `catalog.test.js`).
- **Vullen:** een dagelijkse GitHub Actions-taak met de bestaande `tools/filmlijst.mjs` (die werkt al en heeft geen sleutel nodig). Hij schrijft via de service role (secret in GitHub, nooit in de app). Een Edge Function met cron kan ook, maar het uitpakken van het hele exportbestand (±1 miljoen regels) loopt daar tegen de rekentijdgrens aan.
  Let op: GitHub zet geplande taken uit na 60 dagen zonder activiteit in de repository. De bestaande keepalive-commit lost dat op.
- 6-maandenregel: de tabel wordt dagelijks vervangen. Is `at` ouder dan 180 dagen (cron kapot), dan geeft `zoek_titels` niets terug en zoekt de app via TMDB-search (dat werkt nu ook al als films.json te oud is).
- **Offline:** zoeken op titel werkt dan niet meer zonder internet (nu wel). Je eigen films blijven wel doorzoekbaar, want die staan lokaal. De App Store-versie levert sowieso nooit een films.json mee (roadmap).
- Daarna weg (**bestanden verwijderen = akkoord**): `public/films.json`, `tools/filmlijst.mjs` (of omgebouwd), de maandelijkse stap in `pages.yml`, `core/catalog.js` wordt een dunne laag om `zoek_titels`.

## Account verwijderen, alles wissen, gegevens downloaden

- **Account verwijderen** (Apple-eis): Edge Function `account-verwijderen`. Die controleert de JWT en verwijdert de gebruiker met de admin-API. Door `on delete cascade` gaan alle eigen records mee (later ook chat, vrienden en groepen). Daarna wist de app alles lokaal (`wisAlles`) en toont de inlogpoort.
  In de app een duidelijke bevestiging (twee stappen). Werkt alleen online; offline een melding.
- **Alles wissen** met accounts: wist ook op de server (alle eigen records van dit account, echt). Andere toestellen moeten dat merken: de server bewaart `gewist_op` in de metadata van het account. Ziet een toestel bij het synchroniseren een nieuwere `gewist_op`, dan wist het zijn cache en begint opnieuw. Zonder dit zou een tweede telefoon alles gewoon terugsturen.
- **Gegevens downloaden** (AVG): eerst synchroniseren, dan `store.exportAll()` zoals nu, plus het e-mailadres en de aanmaakdatum van het account. Offline: de lokale kopie, met een melding dat die misschien niet compleet is.

## E-mail via een eigen dienst

De ingebouwde e-mail van Supabase is alleen om te testen (een paar mails per uur, alleen naar teamadressen).
Vóór de eerste andere gebruiker: SMTP van een eigen dienst (Resend, Postmark of Brevo, gratis laag), in te stellen bij Supabase Auth.
Daarvoor is **een eigen domein nodig** (± €10–15 per jaar, ook handig voor `privacy.html` en het contactadres).
Mails in nl + en (Supabase-sjablonen). De dienst in `privacy.html` noemen als verwerker. → **Akkoordpunt (Laurens kiest dienst en domein).**

## Uit de TMDB-check (10 december)

Aanvullingen na het doorlezen van de TMDB-voorwaarden en een rondgang door de hele app. Elk punt hoort bij een stap hieronder.

- **Noodknop `tmdbUit` (stap 7):** een vlag op afstand. Staat hij aan, dan doet de app geen TMDB-aanroepen meer en wist hij alle TMDB-caches (`kb-t-…`, `store.tmdbCache`, posters, het geheugen); eigen films en cijfers blijven. Waarom: als TMDB de toegang stopt, moeten we volgens de voorwaarden (§1.D) alle TMDB-inhoud weghalen. Dat moet dan met één schakelaar kunnen, zonder app-update. De server wist tegelijk `tmdb_cache` en `filmtitels`.
- **Vlaggen op afstand (stap 7):** tabel `app_vlaggen (naam text primary key, aan boolean, at timestamptz)`, lezen voor iedereen, schrijven alleen via een migratie of de service role. De app haalt ze bij het opstarten op en bewaart ze lokaal; ze overschrijven `src/flags.js`. Zo kan chat bij misbruik uit, of een kapotte functie, zonder een nieuwe App Store-versie.
- **Minimale app-versie (stap 7):** in dezelfde tabel een `min_versie`. Is de app ouder, dan een vriendelijke melding 'Werk de app bij' (nl + en) in plaats van fouten. Nodig zodra de server iets verandert waar oude versies niet tegen kunnen.
- **Sleutel in een header (stap 7):** de Edge Function stuurt de TMDB-sleutel als `Authorization: Bearer …` (de 'API Read Access Token'), niet als `api_key` in de URL. Zo komt hij niet in logboeken van servers en proxy's terecht.
- **Batch (stap 7):** één aanroep van de functie voor meerdere films (`/batch?ids=…`, max 20), want elke aanroep telt mee voor de limiet van Supabase.
- **Volume-schatting (stap 7, meten bij stap 11):** 1.000 actieve gebruikers × ±100 TMDB-verzoeken per dag ≈ 3 miljoen per maand. Dat is meer dan Pro (2 miljoen Edge Function-aanroepen). Daarom: batch, het korte geheugen in de app (blijft), lange cache op het toestel (blijft), en lijsten (trending, discover) van de server met een `Cache-Control`-header. Doel: onder 30 aanroepen per gebruiker per dag. Ook naar TMDB toe blijft de rem (max ±40 per seconde, 429 respecteren) nodig: op de server dezelfde aanpak als `core/tmdb/rem.js`.
- **Letterboxd-import (later, na fase 1):** eerst op titel + jaar zoeken in `filmtitels` (eigen database, geen TMDB-aanroep), alleen bij twijfel TMDB-search. Een import van 2.000 films zou anders 2.000 aanroepen in één keer zijn.

## Kosten

Stand van mijn kennis (eind 2026), **controleren bij het akkoord**, want prijzen veranderen:

| | Gratis | Pro ($25 per maand) |
| --- | --- | --- |
| Database | 500 MB | 8 GB |
| Egress | 5 GB per maand | 250 GB per maand |
| Edge Functions | 500.000 aanroepen per maand | 2 miljoen |
| Actieve gebruikers | 50.000 | 100.000 |
| Backups | geen | dagelijks, 7 dagen |
| Pauzeren | na 7 dagen zonder gebruik | nooit |

- Tijdens het bouwen en een kleine test met vrienden: **gratis**. De pauze na 7 dagen is dan alleen lastig als niemand de app gebruikt; je kunt het project weer aanzetten in het dashboard.
- Schatting: per gebruiker met 500 films ±0,5 MB eigen gegevens (met indexen). De centrale TMDB-cache, compact gehouden, ±2–5 KB per film. De filmtitels-tabel met trigram-index ±30–50 MB. Gratis is dus genoeg tot ruim 500 actieve gebruikers. Daarna Pro.
- **Vóór de lancering toch Pro, of een eigen dagelijkse backup:** het gratis plan heeft geen backups. Alternatief: een dagelijkse `pg_dump` via GitHub Actions, versleuteld, in de EU, nooit als gewoon artifact (roadmap).
- Supabase mailt als limieten in de buurt komen; dat is genoeg, geen handwerk.
- Kosten zijn uitgaven, geen inkomsten: de app blijft niet-commercieel.

## Stappen

Elke stap is een commit (of een paar) op een nieuwe branch `fase1`. Na elke stap werkt de app, met `flags.accounts` uit precies zoals nu.
**Akkoord** = Laurens zegt eerst ja. Niets raakt de echte database zonder akkoord.

| # | Stap | Akkoord | Schatting |
| --- | --- | --- | --- |
| 0 | Dit plan bespreken: akkoordpunt 1 (TMDB-velden), e-mail + wachtwoord, `@supabase/supabase-js`, Supabase CLI (via `npx supabase`, ook een dependency), testen lokaal (Docker) of op een testproject | **ja** | 30 min |
| 1 | `supabase init` (map `supabase/`, `config.toml`), `.env.example` uitbreiden met `VITE_SUPABASE_URL` en `VITE_SUPABASE_PUBLISHABLE_KEY`. Nog geen project gekoppeld. | nee | 20 min |
| 2 | Migratie 1: de vier tabellen, trigger `updated_at`, RLS + GRANT per tabel, grenzen per account, `sync_films`, cron voor tombstones. pgTAP-tests met twee accounts, lokaal of op het testproject. | **ja, vóór `db push`** + Security Advisor | 2 u |
| 3 | `core/auth/supabase.js` + `features/account` (inlogpoort, registreren met 16+-vinkje, wachtwoord vergeten met code), achter `flags.accounts`. Teksten nl + en. `privacy.html` bijwerken. | ja (ontwerp van de poort is minimaal; echte vormgeving in de ontwerpfase) | 2 u |
| 4 | Sync: `servervorm.js`, `samenvoegen.js` (puur, getest), `sync.js` (push/pull/cursor/remap/tombstones), seintje `sync`. Tests met een nep-server. Daarna met twee testaccounts op twee toestellen (iPhone + simulator). | nee (testproject) | 3 u |
| 5 | Adopt: kopie, overzetten, samenvoegen met bestaand account, archief van 30 dagen. Test met een kopie van de echte backup. | **ja, vóór Laurens' eigen gegevens naar de server gaan** | 1,5 u |
| 6 | Account verwijderen (Edge Function), alles wissen met `gewist_op`, gegevens downloaden met accountgegevens. | **ja, vóór deploy van de functie** | 1,5 u |
| 7 | TMDB via de Edge Function + `tmdb_cache` + cron (6-maandenregel), vlag `tmdbServer`, CORS, sleutel in een header, batch, vlaggen op afstand met `tmdbUit` en `min_versie` (zie 'Uit de TMDB-check'). Meten: snelheid en aantal aanroepen. Daarna `VITE_TMDB_KEY` uit de build. | **ja, vóór deploy** | 2 u |
| 8 | Zoeken via de server: `filmtitels` + `pg_trgm` + `zoek_titels`, GitHub Actions dagelijks, `core/catalog.js` om. Daarna films.json en het oude script weg. | **ja (deploy, secret in GitHub, bestanden verwijderen)** | 2 u |
| 9 | E-mail via eigen dienst (SMTP), sjablonen nl + en. | **ja (Laurens kiest dienst en domein, eenmalig ± 20 min instellen)** | 30 min |
| 10 | Server-backups (Pro of versleutelde `pg_dump`), foutmeldingen zonder tracking (eerst samen kiezen hoe). | **ja** | 1–2 u |
| 11 | Belastingstest op een testproject (1.000 nep-accounts × 500 films), Performance Advisor, ontbrekende indexen. | nee (testproject) | 1 u |
| 12 | Aanzetten in de testversie: `flags.accounts = true`, Laurens logt als eerste in (adopt met zijn echte gegevens, na een verse backup). | **ja** | 30 min |

Totaal ongeveer 18–20 uur. `flags.devBackup` gaat pas uit bij de release (niet in fase 1).

## Risico's

- **Gegevensverlies bij adopt of sync:** kopie vooraf, 'lokaal'-records 30 dagen bewaren, op de server nooit wissen bij overzetten, tests met de echte backup (kopie). Hetzelfde patroon als stap 6.
- **RLS-fout = gegevens van anderen zichtbaar:** pgTAP-tests met twee accounts in elke migratie die een tabel raakt; Security Advisor na elke wijziging.
- **Offline-wijziging overschrijft een nieuwere:** bekend nadeel van 'laatste aankomst wint' (zie Sync punt 5). Kan later per veld als het in de praktijk misgaat.
- **Gratis project pauzeert:** tijdens het bouwen kan de app na een week stilte niet synchroniseren. Lokaal blijft alles werken.
- **Edge Function plat = geen filmgegevens:** de app toont dan de melding uit A3 en werkt verder met de cache.
- **Twee bronnen voor de waarheid tijdens de overgang** (PWA zonder account, iOS-app met): adopt voegt samen, dus dubbel inloggen kan geen kwaad.
- `core/store` en `core/gedeeld` blijven gescheiden: geen vriendschaps- of chattabellen in deze migraties.

## Open vragen voor Laurens

1. Akkoordpunt 1: TMDB-titels niet op de server bewaren (aanbevolen) of een opruim-cron?
2. E-mail + wachtwoord (aanbevolen) of alleen een e-mailcode?
3. Lokaal testen met Docker (`supabase start`), of een tweede, gratis testproject? (Het gratis plan geeft 2 projecten.)
4. Welk domein en welke e-maildienst?
5. Bij de lancering Pro, of gratis met een eigen versleutelde backup?
6. Vlaggen op afstand: alleen aan/uit per vlag (aanbevolen, simpel), of ook per groep gebruikers (bijv. eerst alleen testers)?
