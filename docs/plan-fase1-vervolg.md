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

**A3. Het echte project klaarzetten** (⚠️ akkoord nodig, per stap)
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

**A4. De app naar het echte project** (code, geen akkoord nodig; pas bouwen na A3)
- **Voorbereid:** `project.js` heeft nu beide projecten (`PROJECTEN.test` en `PROJECTEN.echt`, met de publishable key
  van het echte project); `rls-test.mjs` gebruikt altijd het testproject. A4 is daardoor: `SUPABASE = PROJECTEN.echt`
  en de twee vlaggen aan. Nog niet gedaan, want dan vraagt een tussentijdse build om in te loggen bij een leeg project.
- `src/core/auth/project.js` naar het echte project (de CSP volgt vanzelf). `flags.accounts` en `flags.overzetten` aan.
- Het testproject blijft bestaan voor latere tests (`rls:test` en `db:test` blijven daarheen wijzen).

**A5. Jouw films overzetten** (⚠️ samen, met akkoord)
1. Jij: een verse backup op je iPhone (Instellingen) en die in `backups/` zetten (vangnet).
2. Jij: `npm run ios`. Account maken op het echte project (je krijgt een Engelse mail met code), inloggen.
3. De app zet je lokale films over: eerst de kopie, dan alles in één keer. Ik tel op de server (alleen lezen) of het
   aantal films, kijkbeurten en lijsten klopt met je backup.
4. De simulator logt in met hetzelfde account: alles moet binnenkomen.

**A6. Opruimen** (⚠️ akkoord)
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

Uitgewerkt in `plan-fase1.md` ('TMDB via de server' en 'Uit de TMDB-check'). Kort:
- Edge Function `tmdb`: alleen ingelogd, vaste lijst paden, sleutel als `Authorization: Bearer` (API Read Access Token),
  batch tot 20 films per aanroep, dezelfde rem als `core/tmdb/rem.js`.
- Tabel `tmdb_cache` (compact, alleen wat de app gebruikt) + dagelijkse cron die alles ouder dan 180 dagen wist.
- Tabel `app_vlaggen` (vlaggen op afstand), met de noodknop `tmdbUit` (alle TMDB-inhoud weg, zonder app-update) en
  `min_versie` ('Werk de app bij').
- `core/tmdb/client.js` blijft de enige plek; achter `flags.tmdbServer`. Meten hoeveel aanroepen per gebruiker per dag.
- Pas als het een week goed werkt: `VITE_TMDB_KEY` uit de build.

Akkoord nodig: migratie, deploy, en jij zet de TMDB-token als secret bij Supabase (± 5 min, ik geef de opdracht; de
token komt niet in de chat).

## Deel C: zoeken via de server (stap 8)

- Tabel `filmtitels` + `pg_trgm` + `zoek_titels()`; dagelijks gevuld door een GitHub Actions-taak met het bestaande
  `tools/filmlijst.mjs`. Uitkomsten vergelijken met de huidige `catalog.test.js`.
- Daarna weg (bestanden verwijderen = akkoord): `public/films.json`, de maandelijkse stap in de workflow.

Akkoord nodig: migratie, de secret in GitHub (jij), bestanden verwijderen.

## Deel D: vóór de release (later plannen)

- Server-backups (Supabase Pro, of versleutelde `pg_dump` in de EU) en foutmeldingen zonder tracking: eerst samen kiezen.
- Belastingstest op het testproject (1.000 nep-accounts × 500 films).
- Inloggen met Apple (roadmap; vraagt een betaald Apple Developer-account, ±€99 per jaar).
- Eigen domein voor de mails en het contactadres in `privacy.html`.
- De punten uit `later.md` onder 'Accounts' (time-out bij uitloggen, records van verwijderde accounts, `site_url`,
  melding bij een geweigerde wijziging).
