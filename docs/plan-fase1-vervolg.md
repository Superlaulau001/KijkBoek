# Fase 1, vervolg: van testaccount naar echt gebruik

Status: **concept, wacht op akkoord van Laurens.** Opgesteld op 10 december, na deel 4–6 (inloggen, sync, account
verwijderen; getest op iPhone + simulator, zie `fase1-akkoord.md`). Volgt de stappen 5 en 7–12 uit `plan-fase1.md`.

## Volgorde en waarom

| Deel | Wat | Waarom nu | Schatting (Claude / Laurens) |
| --- | --- | --- | --- |
| **A** | Accounts echt in gebruik: echte project klaarzetten, jouw films overzetten (stap 5 + 12) | Het fundament. Jij gebruikt de sync dan elke dag, terwijl we B en C bouwen: zo vinden we problemen vroeg | 2–3 u / 30 min |
| **B** | TMDB via de server (stap 7) + vlaggen op afstand + noodknop | Verplicht vóór de App Store: de TMDB-sleutel mag niet in de app | 3 u / 15 min |
| **C** | Zoeken via de server (stap 8), `films.json` weg | Verplicht vóór de App Store (geen films.json in de app) | 2 u / 15 min |
| **D** | Vóór de release: backups, foutmeldingen, belastingstest, Inloggen met Apple, eigen domein | Pas nodig als anderen de app gebruiken | later plannen |

Elk deel begint pas na jouw akkoord, en binnen elk deel vraag ik apart akkoord vóór alles wat de echte database
verandert, iets deployt of bestanden verwijdert.

## Deel A: accounts echt in gebruik

**A1. Kopie bij overzetten robuust maken** (code, geen akkoord nodig) — ✅ af (10 december)
- Nu staat de kopie van vóór het overzetten in localStorage (±5 MB, gedeeld met de TMDB-caches). Eerst meten met je
  echte backup hoe groot hij wordt. Daarna de kopie naar IndexedDB (eigen store, databaseversie 4), zodat ook een
  grote bibliotheek past. Tests + rooktest (de upgrade naar versie 4 met je echte backup, nl/en/v2).
  Uitgevoerd: jouw kopie is ±88 KB (154 films); bij 5.000 films ±2,8 MB tekst, te veel voor localStorage. Gekozen
  voor een eigen kleine IndexedDB-database `kijkboek-kopie` (`core/store/kopie.js`) in plaats van versie 4 van de
  hoofddatabase: dan hoeft niemands database te upgraden. In de browser getest met een kopie van 6,2 MB (past niet in
  localStorage, wel hierin); rooktest nl + v2 zonder fouten.

**A2. Alle mails in het Engels** (code, geen akkoord nodig) — ✅ af (10 december)
- Sjablonen `bevestigen.html` en `herstellen.html` alleen Engels, Engels onderwerp in `config.jsonc` (jouw wens).
  Daardoor wordt de app-taal niet meer bij het account bewaard (werd alleen daarvoor gebruikt); `privacy.html` bijgewerkt.

**A3. Het echte project klaarzetten** — ✅ af (10 december, met akkoord)
- Uitgevoerd: `config push` (16 eigenschappen), `db push` met alleen migratie 1 en 2 (migratie 3 tijdens de push even
  apart gezet, want `db push` heeft geen 'tot hier'), functie `account-verwijderen` gedeployd. Gecontroleerd (alleen
  lezen): 5 tabellen met RLS, 19 policies en de cron-taak, gelijk aan het testproject; 0 accounts.
- Security Advisor: twee WARN over `public.rls_auto_enable()`. Die is niet van ons: Supabase maakte hem bij het
  aanmaken van dit project (optie 'RLS automatisch aan', een event trigger; het testproject heeft hem niet). Hij geeft
  `event_trigger` terug, dus aanroepen via de API mislukt altijd; in de praktijk ongevaarlijk. Netjes oplossen =
  `revoke execute` voor anon en authenticated in een kleine migratie (⚠️ akkoord, kan samen met B5).
- **Voorbereid (10 december, alleen gelezen):** het echte project is leeg en actief (geen tabellen, migraties of
  functies; Postgres 17, eu-central-1). `config diff` toont precies de 13 bedoelde verschillen (dezelfde als bij het
  testproject, nu met Engelse onderwerpen en Brevo). `db push --dry-run` bewust niet gedaan: de CLI maakt daarvoor een
  tijdelijke inlogrol in de database aan, en dat is al een wijziging. De opdrachten, op volgorde (pas na akkoord):
  ```
  npx supabase config push --remote=ksqfctahbxokhbykkuwu --yes
  npx supabase db push --remote=ksqfctahbxokhbykkuwu --yes
  npx supabase functions deploy account-verwijderen --remote=ksqfctahbxokhbykkuwu --use-api --no-verify-jwt --yes
  npx supabase db advisors --remote=ksqfctahbxokhbykkuwu --level warn
  ```
  Daarna alleen lezen: tabellen, policies en de cron-taak controleren via de Supabase-koppeling.
- Het echte project is `ksqfctahbxokhbykkuwu` (Frankfurt). Eerst alleen lezen: wat staat er nu op?
  - `config push`: dezelfde instellingen als het testproject, met Brevo en de Engelse mails;
  - `db push`: migratie 1 en 2;
  - de functie `account-verwijderen` deployen;
  - daarna de Security Advisor.
- De pgTAP- en RLS-tests draaien we niet op het echte project: de scripts weigeren dat bewust. Ze zijn op het
  testproject met precies dezelfde migraties geslaagd.
- `supabase/.env` (Brevo) geldt voor beide projecten; je hoeft niets nieuws in te vullen.

**A4. De app naar het echte project** — ✅ af (10 december): `SUPABASE = PROJECTEN.echt`, `flags.accounts` en
`flags.overzetten` aan. De CSP wijst naar het echte project. Gevolgen tot B5: de app vraagt `app_vlaggen` op, die
tabel bestaat daar nog niet (één 404 per start, verder onschuldig). De rooktest loopt nu tegen de inlogpoort aan:
aanpassen (met de vlag uit draaien) vóór de volgende rooktest.
- **Voorbereid:** `project.js` heeft nu beide projecten (`PROJECTEN.test` en `PROJECTEN.echt`, met de publishable key
  van het echte project); `rls-test.mjs` gebruikt altijd het testproject. A4 is daardoor: `SUPABASE = PROJECTEN.echt`
  en de twee vlaggen aan. Nog niet gedaan, want dan vraagt een tussentijdse build om in te loggen bij een leeg project.
- `src/core/auth/project.js` naar het echte project (de CSP volgt vanzelf). `flags.accounts` en `flags.overzetten` aan.
- Het testproject blijft bestaan voor latere tests (`rls:test` en `db:test` blijven daarheen wijzen).

**A5. Jouw films overzetten** — iPhone ✅ (11 december): backup `kijkboek-backup-2026-12-10.json` (151 films, 148
kijkbeurten, 3 op de kijklijst, 0 lijsten). Account gemaakt op het echte project (eerst mislukt: Brevo weigerde de
verwijderde SMTP-sleutel, `535 Authentication failed`; nieuwe sleutel in `supabase/.env`, `config push` naar beide
projecten). Op de server geteld: 1 account (bevestigd), 151 films, 148 met cijfer, 3 op de kijklijst, 148 kijkbeurten,
0 lijsten, voorkeuren `diensten` + `mascotte`, niets zacht verwijderd: precies gelijk aan de backup.
Simulator ✅: ingelogd met hetzelfde account, alles kwam binnen, en een gewijzigd cijfer kwam op de iPhone aan.
1. Jij: een verse backup op je iPhone (Instellingen) en die in `backups/` zetten (vangnet).
2. Jij: `npm run ios`. Account maken op het echte project (je krijgt een Engelse mail met code), inloggen.
3. De app zet je lokale films over: eerst de kopie, dan alles in één keer. Ik tel op de server (alleen lezen) of het
   aantal films, kijkbeurten en lijsten klopt met je backup.
4. De simulator logt in met hetzelfde account: alles moet binnenkomen.

**A6. Opruimen** — data ✅ (11 december): op het testproject staan al geen films, kijkbeurten, lijsten of voorkeuren
meer (nagekeken, alleen lezen). De oude Brevo-sleutel is weg (nieuwe in `supabase/.env`). Nog voor Laurens: het
wachtwoord van het testaccount dat in de chat stond vervangen (en elders, als je het daar ook gebruikt).
- De kopie van je films op het testproject weghalen (in de app 'Alles wissen' met je testaccount, of met de hand).
- Jij: oude Brevo-sleutel weg, wachtwoord testaccount nieuw (als dat nog niet is gebeurd).

**A7. Een week gewoon gebruiken.** Ondertussen bouwen we B. Problemen gaan eerst.

**Beslissingen voor jou bij deel A**
1. Akkoord voor deel A in deze volgorde?
2. Afzender van de mails blijft voorlopig je Gmail-adres via Brevo (alleen jij logt in). Vóór andere testers een eigen
   domein (deel D). Goed zo?
3. De PWA-testversie (plan-basis stap 11) is nog niet live; met A4 vraagt de iOS-app om in te loggen. Gaat de
   PWA later live, dan doet die dat ook. Goed zo?

## Deel B: TMDB via de server (stap 7)

Uitgewerkt in `plan-fase1.md` ('TMDB via de server' en 'Uit de TMDB-check').

**Code af (10 december), alles uit of nog niet op een project.** Vier commits (B1–B4):
- **B1** migratie 3 `20261210230000_tmdb_server.sql`: `tmdb_cache` (alleen service role; `geldig_tot` hooguit 180
  dagen na `at`, afgedwongen met een check), `app_vlaggen` (iedereen lezen, met `tmdbUit` en `min_versie`; gaat
  `tmdbUit` aan, dan wist een trigger meteen de hele cache), `tmdb_teller` (totalen per dag, geen user_id) en een
  dagelijkse cron die verlopen cache wist. pgTAP `tmdb_server.test.sql`: 22/22 in PGlite (1 en 2 nog 32/32 en 17/17).
- **B2** Edge Function `supabase/functions/tmdb` (logica in `functie.js`, `regels.js`, `compact.js`): alleen ingelogd
  (`getClaims`), vaste lijst paden en parameters, token als `Authorization: Bearer`, bundel tot 20, eerst de cache.
  Filmdetails compact; geldigheid: zonder extra's precies `verversNa(id)` (120–150 dagen, gelijk met de app), met
  extra's (streaming, cast) 6 dagen, de rest 6 uur. CORS alleen voor de iOS-app, de dev-server en de website (fillem.nl en test.fillem.nl; het GitHub-adres is eruit).
  `config.jsonc`: `verify_jwt` uit voor `tmdb` (de functie controleert zelf). 14 tests.
- **B3** `core/tmdb/client.js` achter `flags.tmdbServer` (uit): ingelogd → gebundeld naar de functie
  (`core/tmdb/bundel.js`), anders rechtstreeks zoals nu. De app neemt de ophaaldatum van de server over (`_at` →
  `metaOf`), zodat de 6-maandenregel telt vanaf het moment dat de server het bij TMDB haalde.
- **B4** vlaggen op afstand (`core/opafstand.js`, alleen met `flags.accounts`): laatst bekende waarden gelden vanaf de
  start, nieuwe vanaf de volgende start; `devBackup`, `vriendenDemo`, `gesponsord` en `donaties` kunnen op afstand
  alleen uit. Noodknop (`core/tmdb/noodknop.js`): wist op het toestel `kb-t-…`, `store.tmdbCache`, META, posters en
  `films.json`; eigen films en cijfers blijven. In de browser getest. `min_versie` → melding 'Werk de app bij'.
- `privacy.html`: filmgegevens via onze server, kort bewaard zonder koppeling aan je account, alleen dagtotalen.
- Rooktest nl: 0 verschillen met de commit ervóór; en: alleen de bekende TMDB-volgorde. `npm test` 251 geslaagd.

**⚠️ Let op voor A3:** migratie 3 staat nu in `supabase/migrations/`. Een `db push` naar het echte project zet dus
migratie 1, 2 én 3 erop. Mijn voorstel: eerst migratie 3 op het testproject (B5 hieronder), dan pas A3, zodat het echte
project precies krijgt wat op het testproject getest is.

**B5. Op het testproject** (⚠️ akkoord nodig, per stap)
1. Jij: in TMDB (Settings → API) de **API Read Access Token** kopiëren (de lange, niet de korte API Key) en als secret
   zetten. Niet in de chat; de opdracht vraagt hem verborgen:
   ```
   read -s -p "TMDB-token: " T && printf 'TMDB_TOKEN=%s\n' "$T" > /tmp/kb-tmdb.env && unset T
   npx supabase secrets set --env-file /tmp/kb-tmdb.env --remote=ozdkidllkamoddzpiedu; rm -f /tmp/kb-tmdb.env
   ```
2. Ik (na akkoord): migratie 3 + de functie op het testproject, daarna tests en Security Advisor:
   ```
   npx supabase db push --remote=ozdkidllkamoddzpiedu --yes
   npx supabase functions deploy tmdb --remote=ozdkidllkamoddzpiedu --use-api --no-verify-jwt --yes
   npm run db:test
   npx supabase db advisors --remote=ozdkidllkamoddzpiedu --level warn
   ```
   Verwacht in de Advisor: alleen INFO 'RLS zonder policy' voor `tmdb_cache` en `tmdb_teller` (bewust).
3. Samen: een build met `flags.tmdbServer` aan (ingelogd op het testproject), rooktest en op je iPhone. Ik kijk in
   `tmdb_teller` hoeveel aanroepen het zijn en in de logboeken van de functie of er fouten zijn.
4. Een week zo gebruiken, dan `VITE_TMDB_KEY` uit de build (de rechtstreekse route blijft alleen voor de rooktest
   zonder account) en de vlag standaard aan.

**B5 stand (11 december):** migratie 3 en de functie staan op het testproject (met akkoord), secret `TMDB_TOKEN` gezet
door Laurens. `npm run db:test` 17 + 32 + 22; Advisor: alleen de verwachte INFO plus 'leaked password protection'
(alleen in Pro, zie deel D). `npm run tmdb:test` met een testaccount: alles ✓ (eerste keer 453 ms, uit de cache 127 ms).
Op de server: teller telt, een volledig filmrecord is 4,5 KB, geldigheid 6 dagen (film met extra's) en 6 uur (lijst),
cron staat, geen fouten in de logboeken. Rooktest werkt weer (accounts uit via `kb-vlaggen`); alleen verschillen door
het tijdstip (begroeting, 'Voor jou vandaag').
**B6. Op het echte project (11 december, met akkoord):** migratie 3 en 4 erop (4 ook op het testproject, doet daar
niets), functie `tmdb` gedeployd. Gecontroleerd: 4 migraties, 8 tabellen met RLS, cron `kijkboek-tmdb-cache` en
`kijkboek-tombstones`, vlaggen uit, `rls_auto_enable()` afgeschermd (event trigger werkt nog), jouw 151 films en 148
kijkbeurten ongemoeid. Advisor: de twee WARN over `rls_auto_enable` weg; over blijft 'leaked password protection'
(alleen Pro). Secret `TMDB_TOKEN` gezet (Laurens); `flags.tmdbServer` aan. Zonder sleutel in de app en niet ingelogd
is TMDB nu 'tijdelijk niet' in plaats van 'sleutel kapot'. Rooktest (rechtstreeks, zonder account): 0 verschillen.
Volgende: een week zo gebruiken (meten in `tmdb_teller`), dan `VITE_TMDB_KEY` uit de build. **Gedaan op 12 december**
(eerder, akkoord Laurens): alleen achter `import.meta.env.DEV`, niet meer in `pages.yml`; regel in `check-regels.mjs`.
**B7. Sneller en klaar voor veel gebruikers (11 december):** na 'het laden duurt langer' (Laurens op de iPhone) en een
grondige controle van de hele keten.
- App (`meta.js`): de film die je opent gaat meteen en wordt meteen getekend (`want(…, nu)`); de kijklijst-verversing
  en 'Omdat je … gaf' staan weer gewoon vooraan in de rij (in 2a593aa tekende die per film, bij een grote kijklijst
  tientallen keren achter elkaar). Geen dubbele verzoeken voor een film die al onderweg is. Geen kringetje meer als de
  klok van het toestel voorloopt (de test liet zien dat de oude code dan eindeloos bleef vragen): hooguit eens per 10
  minuten per film. Start: de twee pagina's 'Binnenkort' tegelijk.
- Functie: geheugen per instantie (populaire films en lijsten zonder databasevraag), twee gelijke verzoeken tegelijk =
  één keer naar TMDB, zoekopdrachten niet meer in de database (kwamen zelden terug en zouden de gratis 500 MB snel vullen),
  film zonder extra's nog korter (alleen wat de poster nodig heeft: ±250 tekens in plaats van ±700), databasevraag in
  groepjes (een lange URL weigert de server), geldigheid film zonder extra's een dag korter dan de app hem bewaart,
  tellen gebundeld. Inpakken (gzip) hoeft niet: dat doet Supabase al voor elk antwoord als de app erom vraagt (gemeten).
- Koude start (gemeten in de logboeken van het echte project): Supabase start ongeveer elke 75 seconden een nieuwe
  instantie; de eerste aanroep daarop kostte 0,4-1,5 s, de volgende ±0,2 s. De publieke sleutels voor de sessiecontrole
  komen nu uit `SUPABASE_JWKS` in plaats van eerst opgehaald te worden: sessiecontrole bij een koude start 92 → 2 ms.
  De rest van een koude start (±0,3 s) zit bij Supabase zelf; met meer gebruikers zijn instanties vaker al warm.
- **Migratie 5** `20261211120000_tmdb_schaal.sql`: `tel_tmdb` met `p_aanroepen` (zonder: telt 1, dus de oude functie
  blijft werken) en opruimen elk uur, alleen op `geldig_tot` (via de index). pgTAP 26/26 in PGlite.
- Tests: `test/tmdb-rij.test.js` (5, falen op de oude code), `tmdb-functie.test.js` 27. `npm test` 269. Rooktest nl en
  v2: 0 verschillen; en: alleen tijdstip/dag.
- Uitrollen (akkoord nodig): (1) migratie 5 op het testproject, (2) functie op het testproject, `npm run tmdb:test`
  (laat nu ook gzip, zoeken, het verzoek zoals de app en de tijden op de server zien), (3) migratie 5 op het echte project, (4) dan pas de
  functie op het echte project, (5) `npm run ios` en op de iPhone testen. Volgorde 3 → 4: zonder migratie 5 lukt
  alleen het tellen niet.
- Grenzen van het gratis plan om in de gaten te houden (`tmdb_teller`): 500.000 aanroepen van functies per maand,
  5 GB dataverkeer, 500 MB database. Vanaf ±16.000 aanroepen per dag (bij 30 per gebruiker: ±500 gebruikers per dag)
  is Pro nodig.

**Nog na te gaan bij B5:** (SUPABASE_JWKS staat in de secrets, dus waarschijnlijk asymmetrisch) of het project asymmetrische JWT-sleutels heeft (dan controleert `getClaims` de sessie
zonder extra verzoek; anders vraagt hij het de Auth-server, dat werkt ook maar is iets trager).

## Deel C: zoeken via de server (stap 8)

**Gekozen route (11 december, akkoord Laurens): geen tabel `filmtitels`, alleen TMDB-zoeken via de functie `tmdb`.**
Waarom: geen database-ruimte, geen geheime sleutel van Supabase in GitHub, geen dagelijkse taak die stuk kan gaan, en ook
Engelse titels ('Parasite'). Nadeel: resultaten na ±0,3 s in plaats van direct (je eigen films blijven direct).
- **C1 ✅ (11 december, versie 10.28):** `flags.filmlijst` (uit); `features/zoeken/titels.js` (typpauze 250 ms, geheugen per
  sessie, voorlopige of gedimde vorige treffers, geen 'Niets gevonden' tussendoor, offline/storing met 'Opnieuw', meer
  pagina's); laadbalkje onder het zoekveld; films.json niet meer in de offline-lijst van de service worker. Gevonden en
  opgelost: zonder filmlijst wachtte `catalogReady()` eeuwig (de Letterboxd-import zou blijven hangen). Getest:
  `test/zoeken-titels.test.js`, in Chrome met de echte backup (resultaten ±0,2–0,4 s na de laatste toets, terug-wissen
  meteen), rooktest nl + en zonder fouten.
- **C2 ✅ (11 december):** Laurens testte 10.28 op de iPhone: alles werkt.
- **Daarna, op verzoek (versie 10.29):** zoekvolgorde met bekende films eerst (`features/zoeken/rangorde.js`); alle
  suggesties in Zoeken vooraf geladen (even snel); elke week nieuwe suggesties uit een pot van 25 met de feestdag
  vooraan (`features/zoeken/suggesties.js`, `feestdagNu`); 'Jouw smaak' weg.
- **C3 ✅ (11 december, versie 10.30, akkoord Laurens):** weg: `public/films.json`, `tools/filmlijst.mjs`, de pre-scripts en
  `npm run filmlijst`, de maandelijkse run + `levend-houden` in `pages.yml`, de leeftijdscontrole in `check-regels`,
  `flags.filmlijst`, de films.json-code in bewaar/noodknop/pwa-plugin/import/films/Clips en de oude teksten. `core/catalog.js`
  heet nu `core/eigenzoeken.js` en zoekt alleen in je eigen films. `tools/rooktest/groot.mjs` haalt zijn films zelf uit het
  exportbestand van TMDB (alleen in het geheugen). Getest: alle tests, rooktest nl + en + v2 (alleen het versienummer anders).

Oorspronkelijk plan (niet gekozen):

- Tabel `filmtitels` + `pg_trgm` + `zoek_titels()`; dagelijks gevuld door een GitHub Actions-taak met het bestaande
  `tools/filmlijst.mjs`. Uitkomsten vergelijken met de huidige `catalog.test.js`.
- Daarna weg (bestanden verwijderen = akkoord): `public/films.json`, de maandelijkse stap in de workflow.

Akkoord nodig: migratie, de secret in GitHub (jij), bestanden verwijderen.

## Deel D: vóór de eerste andere tester en de release (later plannen)

- **Server-backups moeten er zijn vóór de eerste andere tester** (niet pas bij de release; besloten 11 december):
  gekozen op 24 december voor elke nacht een eigen kopie, versleuteld en in de EU. Plan: [plan-backup.md](plan-backup.md).
- Foutmeldingen zonder tracking: eerst samen kiezen.
- Stap 11 (de nieuwe testversie live op GitHub Pages) schuift op naar dit deel: pas met een eigen domein en een eigen
  maildienst. Tot dan staat er niets op Pages en start de Pages-workflow alleen met de hand.
- **Branches en Pages (11 december):** Pages stond op 'deploy from a branch' (`main`, map `/`): GitHub zet de
  bestanden van `main` dan zonder bouwstap online, dus met de nieuwe code op `main` zou er een kapotte pagina staan.
  Besluit Laurens: de oude app mag helemaal weg (na 10 december is er niets meer in gedaan; de code blijft in de
  git-geschiedenis, commit `2f3c497`). Volgorde, met akkoord: Pages uitzetten, dan `main` (= `fase1`) pushen.
  In deel D: Pages weer aan met bron 'GitHub Actions' en de workflow met de hand starten (typ `JA`).
  De workflow `pages.yml` start nooit meer vanzelf bij een push.
- Gebruiksvoorwaarden schrijven (o.a. regels voor gebruikersinhoud en makers-items met toestemming, zie
  [plan-ontdek.md](plan-ontdek.md)).
- Belastingstest op het testproject (1.000 nep-accounts × 500 films).
- Inloggen met Apple (roadmap; vraagt een betaald Apple Developer-account, ±€99 per jaar).
- Eigen domein voor de mails en het contactadres in `privacy.html`.
- De punten uit `later.md` onder 'Accounts' (time-out bij uitloggen, records van verwijderde accounts, `site_url`,
  melding bij een geweigerde wijziging).
- **Realtime alleen met privé kanalen** (review ronde 2, punt 25; op beide projecten, eerst het testproject). De app
  gebruikt al alleen een privé kanaal (`private: true` in `core/gedeeld/live.js`, met RLS op `realtime.messages`), maar
  zolang de projectinstelling openbare kanalen toestaat, kan iemand met de publishable key zelf een openbaar kanaal
  openen en daar berichten over sturen. De schakelaar: Dashboard → Realtime → Settings → 'Allow public access' uit
  (Channel restrictions: alleen privé). Zonder klikken kan het via de Management API: `PATCH
  /v1/projects/{ref}/config/realtime` (eerst `GET` op dezelfde URL om de veldnaam te zien), met een persoonlijk
  toegangstoken dat een klein script uit de macOS-sleutelhanger leest (nooit via chat of opdrachtregel). Let op: elke
  wijziging verbreekt even alle Realtime-verbindingen. Vraagt akkoord van Laurens (projectinstelling).
