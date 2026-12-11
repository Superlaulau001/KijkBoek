# Stand van de code (momentopname 11 december 2026, versie 10.34, branch `fase1`)

Wat er nu gebouwd is, bij welk deel van het plan het hoort, en wat nog niet bestaat. Bedoeld om de code tegen het plan
te leggen (bijv. bij een review): zo is duidelijk wat bewust nog niet gemaakt of nog niet af is.
Dit is een momentopname: na nieuwe stappen kloppen de plannen zelf ([roadmap](roadmap.md), [plan-basis](plan-basis.md),
[plan-fase1](plan-fase1.md), [plan-fase1-vervolg](plan-fase1-vervolg.md), [plan-fase2](plan-fase2.md)) beter dan dit bestand.

**Statussen:**
- ✅ af en in gebruik
- 🧪 gebouwd, maar alleen voor testen of achter een vlag die later uit moet
- 🟡 deels af
- ⬜ nog niet gemaakt; hooguit een vlag of een notitie

---

## 1. De basis ([plan-basis.md](plan-basis.md), stappen 0–10) ✅, stap 11 ⬜

De oude app (één bestand van ±260 KB) is opnieuw opgezet met Vite, de iOS-app is ingepakt met Capacitor, en de code
is per functie opgedeeld.

| Onderdeel | Waar in de code | Status |
| --- | --- | --- |
| Lagen: schermen → logica → core, met regels die automatisch gecontroleerd worden | `src/features`, `src/core`, `src/ui`, `tools/check-regels.mjs` | ✅ |
| Eigen gegevens als records (`id`, `user_id`, `updated_at`, `deleted_at`, `dirty`) in IndexedDB v3, met overzetting vanuit de oude opslag | `core/store/` (schema, records, local, migrate, archief) | ✅ |
| Taal nl + en (automatisch of zelf kiezen), regio NL | `core/i18n`, `core/settings`, een `nl.json`/`en.json` per functie | ✅ (regio US ⬜, achter `flags.regioUS`) |
| 6-maandenregel voor TMDB-gegevens | `core/tmdb/bewaar.js` | ✅ |
| iOS-app | `ios/`, `tools/ios-native.mjs`, `npm run ios` | ✅ |
| Functies: Start, Zoeken, Ontdek, Film, Persoon, Lijsten, Kijklijst, Dagboek, Cijfers, Snel raten, Instellingen, Letterboxd-import | `src/features/*` | ✅ |
| **Stap 11: testversie live** (samenvoegen met `main`, de PWA vervangen) | — | ⬜ Op `main` en GitHub Pages staat nog de **oude** app. |

**Om te weten:**
- **`features/profiel` is de tab Cijfers**, niet het sociale profiel uit fase 2. De naam is verwarrend; het sociale
  profiel bestaat nog niet.
- **Het uiterlijk is nog het oude** (`src/styles/oud.css`, één groot bestand). De ontwerpfase komt nog. Nieuwe
  onderdelen gebruiken wel al `tokens.css`.

---

## 2. Fase 1: Supabase ([plan-fase1.md](plan-fase1.md), [plan-fase1-vervolg.md](plan-fase1-vervolg.md))

| Onderdeel | Waar | Status |
| --- | --- | --- |
| Verplicht account bij de eerste start: e-mail + wachtwoord, vinkje 16+, wachtwoord vergeten met een code | `core/auth/supabase.js`, `features/account` (`flags.accounts` aan) | ✅ |
| Automatische sync van de eigen gegevens (versturen wat veranderd is, ophalen wat nieuwer is, de laatste wijziging wint) | `core/store/sync.js`, `server.js`, `servervorm.js`, `samenvoegen.js` | ✅ |
| Lokale films bij de eerste keer inloggen overzetten, met eerst een kopie | `core/store/adopt.js`, `kopie.js` (`flags.overzetten`) | ✅ De films van de ontwikkelaar (151) zijn al overgezet. |
| Uitloggen, Mijn gegevens downloaden, Account verwijderen, Alles wissen (ook op de server) | `core/sessie.js`, `core/store/export.js`, Edge Function `account-verwijderen`, `features/instellingen` + `account` | ✅ |
| Database: 5 migraties, RLS per tabel, `updated_at` gezet door de server | `supabase/migrations/` | ✅ Op het testproject en het echte project. |
| TMDB via de server (Edge Function `tmdb`, centrale cache, compact, bundels) | `supabase/functions/tmdb`, `core/tmdb/client.js` + `bundel.js` (`flags.tmdbServer`) | ✅ |
| Vlaggen op afstand + noodknop (`tmdbUit`, `min_versie`) | `core/opafstand.js`, `core/tmdb/noodknop.js`, tabel `app_vlaggen` | ✅ |
| Zoeken op titel via de server (films.json weg), slimme volgorde, wekelijkse suggesties | `features/zoeken/titels.js`, `rangorde.js`, `suggesties.js` | ✅ (deel C) |
| **TMDB-sleutel uit de app-build** (deel B5, punt 4) | `.env`, `.github/workflows/pages.yml` | ⬜ Gepland rond 18 december (eerst akkoord). Uitgelogd en in de rooktest gaat TMDB nog rechtstreeks. |
| Inloggen met Apple | — | ⬜ Vraagt een betaald Apple Developer-account. |
| E-mail via een eigen dienst en domein | — | 🟡 Nu Brevo met een Gmail-afzender; alleen goed genoeg zolang alleen de ontwikkelaar inlogt. |
| Server-backups, foutmeldingen zonder tracking, belastingstest | — | ⬜ Deel D, eerst samen kiezen. |

---

## 3. Fase 2: Sociaal ([plan-fase2.md](plan-fase2.md))

**Wat er wél is:** alleen de voorbereiding (N1–N7 en N9) en een demo.

| Onderdeel | Waar | Status |
| --- | --- | --- |
| Tab Vrienden met **nepmensen en nepchats** | `features/vrienden` (`flags.vriendenDemo` aan) | 🧪 Alleen een voorbeeld; niets komt van een server. Uit vóór de App Store; `RELEASE=1 npm run regels` controleert dat. |
| Uitnodigen via de deelknop, zonder kapotte link (N1) | `features/vrienden/index.js`, `APP_LINK` in `src/app.config.js` (nog leeg) | 🟡 Deelt alleen tekst tot er een App Store-link is. |
| Activiteitstekst zonder hij/zij (N2) | `features/vrienden/nl.json` ("wil … zien") | ✅ |
| Avatar met een vaste kleur per persoon (N3) | `ui/avatar.js` | ✅ Nu alleen gebruikt door de demo. |
| Eén plek voor voorgrond, achtergrond en internet (N4) | `core/levensloop.js` | ✅ In gebruik (sync, Start, maatje enz.). Later ook om de chatverbinding aan en uit te zetten. Nog te testen op de iPhone. |
| Afspraken voor gedeelde gegevens (N5) | `core/gedeeld/README.md` | 🟡 **Alleen een README, geen code.** |
| Regels: Supabase op één plek; eigen en gedeelde gegevens apart (N6) | `tools/check-regels.mjs` (regels 4 en 4b) | ✅ |
| Privacybeleid aangepast aan wederzijdse vrienden (N7) | `public/privacy.html` | 🟡 Concept: er staan nog invulplekken in (datum, e-mailadres, diensten). |
| ARCHITECTURE bij de tijd voor gedeelde gegevens (N9) | `docs/ARCHITECTURE.md` | ✅ |
| Volledig ontwerp (N8) | `docs/plan-fase2.md` | ⬜ Bewust uitgesteld tot de 8 open keuzes, aan het begin van fase 2. |

**Wat er nog niet is** (geen code, geen tabellen; hooguit een vlag die uit staat):
- profielen met gebruikersnaam en openbaar/privé
- echte vriendschapsverzoeken (`flags.vrienden`)
- activiteit van vrienden
- chat 1-op-1 (`flags.chat`)
- groepen (`flags.groepen`)
- pushmeldingen (`flags.push`; `@capacitor/push-notifications` is nog niet geïnstalleerd)
- melden, blokkeren en woordfilter
- reviews van andere gebruikers (alleen de volgorde van de bronnen staat klaar in `features/film/reviewbronnen.js`)
- films delen in de chat (de filmkaart `ui/filmcard.js` bestaat al)

**De 8 open keuzes** (in plan-fase2.md, nog niets besloten):
1. wat een openbaar profiel laat zien
2. wat privé betekent
3. hoe je elkaar vindt
4. gebruikersnaam en weergavenaam
5. waar de activiteit vandaan komt
6. hoe lang berichten bewaard blijven
7. wat "Alles wissen" doet
8. hoe groepen werken

---

## 4. Fase 3: Ontdek NL ([roadmap.md](roadmap.md))

| Onderdeel | Waar | Status |
| --- | --- | --- |
| Tab Ontdek met planken van kleinere films en Nieuw talent | `features/ontdek` (`shelves/nl.js`, `us.js`) | 🟡 Werkt, maar de planken worden **automatisch uit TMDB** gemaakt. |
| Eigen samengestelde lijsten die de ontwikkelaar beheert (tabel `curated_lists`) | — | ⬜ |
| Pagina's voor makers | `features/persoon` | 🟡 Er is een regisseur-/acteurscherm; nog geen speciale makerspagina. |
| Filmhuizen, festivals | — | ⬜ (`flags.filmhuizen` en `flags.festivals` uit) |

---

## 5. Daarna ([roadmap.md](roadmap.md))

| Onderdeel | Status |
| --- | --- |
| Genrequizzen (`flags.quiz`) | ⬜ |
| Prijsacties | ⬜ |
| Regio US (`flags.regioUS`; de `us.js`-planken bestaan al) | 🟡 Verstopt achter de vlag. |
| Commercieel: gesponsorde plank, donaties (`flags.gesponsord`, `flags.donaties`) | ⬜ **Bewust niet gebouwd.** Alleen een plekje in de opmaak (`.label-gesponsord` in `ui.css`); eerst een commerciële TMDB-licentie nodig. |

---

## 6. Buiten de fases (extra's en hulpmiddelen)

| Onderdeel | Waar | Status |
| --- | --- | --- |
| Het maatje (klapper of spoel) | `ui/mascotte/`, `features/mascotte` (`flags.mascotte`, `mascottePlekken`), [mascotte.md](mascotte.md) | 🧪 Aan om te testen; waar hij verschijnt is nog voorlopig. |
| Clips (trailers via YouTube) | `features/clips` (`flags.clips` uit) | 🧪 De code blijft bewaard, maar staat uit; geen YouTube-speler. |
| Backup exporteren en importeren + herinnering | `features/dev` (`flags.devBackup` aan) | 🧪 Alleen voor de ontwikkelaar tijdens het bouwen; uit bij de release. |
| Postercache in de iOS-app, lange lijsten in blokken, Content-Security-Policy | `core/posters.js`, `core/venster.js`, `tools/pwa-plugin.js` | ✅ |
| Rooktest, regelcontrole, 318 unit-tests, hook na elke bewerking | `tools/rooktest/`, `test/`, `.claude/hooks/` | ✅ |

---

## 7. Bekende open punten

1. **De echte testversie staat nog niet live.** Op `main` staat de oude app; stap 11 wacht op akkoord.
2. **Vrienden is nep.** Alles in die tab is demo-inhoud; fase 2 heeft nog geen tabellen of servercode.
3. **Release-vlaggen staan nog aan:** `devBackup` en `vriendenDemo`. Daarnaast staat de TMDB-sleutel nog in de build.
   Dat is allemaal bewust tijdens het bouwen, en `RELEASE=1 npm run regels` bewaakt het.
4. **Het privacybeleid is een concept** met invulplekken, en chat, groepen en pushtokens staan er nog niet in.
5. **Het uiterlijk is voorlopig** (oud.css). De ontwerpfase komt nog.
6. **Kleine verbeterpunten staan in [later.md](later.md)**, bijvoorbeeld de ±20 plekken die nog zelf
   `navigator.onLine` lezen in plaats van `isOnline()` uit `core/levensloop.js`.
7. **Nog niet besloten:** de 8 keuzes van fase 2 en de keuzes voor deel D (backups, foutmeldingen, Apple-inlog,
   e-maildomein).
