# Plan: de basis van KijkBoek opnieuw opzetten

Status: goedgekeurd op 9 december 2026. Werkbranch: `basis`.
Zie ook [roadmap.md](roadmap.md) (wat hierna komt) en [ARCHITECTURE.md](ARCHITECTURE.md) (hoe het in elkaar zit).

## Waarom

De huidige app is één `index.html` van ruim 3000 regels (259 KB). Elke wijziging kost veel tokens en raakt alles tegelijk.
Na deze basis volgt een ontwerpfase van 2–3 weken waarin het uiterlijk voortdurend verandert.
De app moet dus klein per functie te lezen zijn, met logica en uiterlijk strikt gescheiden.

Het doel is een iOS-app (Capacitor). De PWA op GitHub Pages is alleen de testversie tijdens het bouwen.

## Doelmodel van de uitgebrachte app

- Iedere gebruiker heeft een account (Sign in with Apple + e-mail, verplicht bij de eerste start).
- Alle gegevens worden automatisch met Supabase gesynchroniseerd. De lokale opslag is alleen een cache voor offline gebruik.
- Sync gebeurt op de achtergrond zodra er verbinding is. Nieuwe telefoon of herinstallatie: inloggen, en alles is terug.
- Gebruikers maken nooit zelf een backup. In de release blijven alleen 'Mijn gegevens downloaden' (AVG), de Letterboxd-import en 'Account verwijderen' (Apple-eis).
- Backup-export/import is alleen voor de ontwikkelaar (`features/dev`, achter `flags.devBackup`).

## Prioriteiten

1. **Basis:** account, films beoordelen, zoeken, opslaan en terugzien (dagboek), in het Nederlands en Engels.
2. **Hoofdfunctie A, Sociaal (WhatsApp-achtig):** wederzijdse vriendschappen, profielen, activiteit, chat 1-op-1 en groepen, films delen, push, moderatie.
3. **Hoofdfunctie B, Ontdek:** plankensysteem; in NL eigen curated lijsten (kleine films, jonge makers, filmhuizen, festivals).
4. Al het andere daarna.

## Besluiten

- Vite + Capacitor, gewone JavaScript met ES-modules, geen framework (sluit aan op de huidige tekst-templates).
- Pakketten: `vite`, `@capacitor/core`, `@capacitor/cli`, `@capacitor/ios`, `@capacitor/haptics`, `@capacitor/app`. Testen met `node --test`.
- Bouwen op branch `basis`. GitHub Pages blijft op dezelfde URL, zodat bestaande gegevens daar bewaard blijven.
- Taal (nl/en) en regio (NL/US) zijn aparte instellingen. US staat achter `flags.regioUS`. TMDB-regio volgt de regio. TMDB-taal is altijd en-US (titels Engels); de beschrijving komt in de app-taal via `translations` (variant A, stap 7b).
- Eén TMDB-app-sleutel `VITE_TMDB_KEY` in `.env` (nooit in git; `.env.example` wel), alleen gelezen in `src/core/tmdb/client.js`. Gebruikers vullen geen sleutel meer in. Vite zet de sleutel in de gebouwde JS; dat is acceptabel voor de testversie. Vóór release gaat alles via een Supabase Edge Function (zie roadmap).
- Nieuwe id's altijd via `crypto.randomUUID()`.
- `capacitor.config.json` appId voorlopig `nl.oegema.filmapp`. `APP_NAME` blijft een placeholder.
- Clips blijft uit (`flags.clips = false`), de code blijft bewaard. TMDB- en JustWatch-vermeldingen blijven.

## Mappenstructuur

```text
index.html                 klein skelet + <script type="module" src="./src/main.js">
vite.config.js             base '/' (sinds stap 2 van plan-website.md; werkt ook in Capacitor)
capacitor.config.json      appId, appName (uit APP_NAME), webDir 'dist'
public/                    fonts/ icons/ splash/ films.json manifest.webmanifest privacy.html sw.js
src/
  main.js                  start: auth → (login-poort als flags.accounts) → store → migraties → features → render
  app.config.js            APP_NAME, VERSION, TMDB-standaarden
  flags.js                 alle vlaggen (standaard uit, behalve wat nu al bestaat)
  core/
    auth/                  getSession, getUser, onAuthChange, signOut, deleteAccount; nu altijd gebruiker 'lokaal'
    store/                 async API voor de eigen gegevens: films, logs, lists, prefs, subscribe, exportAll, status
                           local.js (IndexedDB-cache), sync.js (nu no-op), adopt.js (lokaal → account bij eerste login)
    gedeeld/               alleen README.md: gedeelde gegevens (fase 2; heette eerst realtime/)
    tmdb/                  client.js (enige plek met sleutel en fetch), queue.js, images.js, map.js
    router.js              tabs, sheets en benoemde routes met parameters
    actions.js             één delegatie-luisteraar; features registreren data-act → functie
    i18n/                  t(), apparaattaal, Intl; gedeelde teksten in nl.json/en.json
    feedback/              feedback('gebeurtenis') + config.js (trilling/geluid/animatie), reduced-motion
    settings.js            taal, regio, feedback-schakelaars
    format.js  rating-color.js  viewport.js  pwa.js (alleen web)  toast.js  savebar.js
  ui/                      icon button card row sheet tabbar poster stars chip shelf filmcard (+ css, alleen tokens)
  styles/                  tokens.css (licht + donker, rem-lettergroottes) · base.css
  features/<naam>/         logic.js · screen.js · actions.js · nl.json · en.json · style.css · index.js
    start ontdek(+shelves/) zoeken film persoon kijklijst lijsten dagboek profiel snelraten vrienden clips
    instellingen           incl. 'Mijn gegevens downloaden' (later ook 'Account verwijderen')
    import                 Letterboxd-import
    dev                    backup-export/import (ook oude v2-backups) + backup-herinnering; alleen bij flags.devBackup
  features/index.js        de ene plek om features te registreren (route + tab)
test/                      node --test
docs/                      ARCHITECTURE · nieuwe-functie · later · roadmap · plan-basis
backups/                   (niet in git) echte backups om mee te testen
.github/workflows/pages.yml
```

## Regels

- Max ~300 regels per bestand.
- `screen.js` haalt nooit data op, slaat niets op en rekent niets uit: het roept `logic.js` aan.
- `logic.js` gebruikt alleen `core/store`, `core/gedeeld`, `core/auth` en `core/tmdb`, nooit `localStorage`, `indexedDB` of `fetch` direct.
- Schermen gaan er nooit van uit dat gegevens compleet lokaal zijn: ze reageren op `store.subscribe()`.
- Alle zichtbare tekst en alle (aria-)labels via `t('feature.sleutel')`.
- Kleuren, fonts, afstanden, radius en animatieduur alleen in `tokens.css`.
- Nieuwe functies achter een vlag in `flags.js`.

## Stappen

Elke stap is een commit op `basis`. Na elke stap werkt de app.

| # | Stap | Schatting |
| --- | --- | --- |
| 0 ✓ | Docs (dit plan, roadmap, ARCHITECTURE, later, CLAUDE.md). Daarna toolchain: Node, Vite, huidige code ongewijzigd naar `src/legacy/`, statische bestanden naar `public/`. | 1 u |
| 1 ✓ | Build, offline (sw.js met build-bestandenlijst, alleen op het web), Capacitor-init, Pages-workflow, `APP_NAME` op één plek. | 1 u |
| 2 ✓ | Core, mechanisch: format, tmdb (taal/regio als parameter, app-sleutel uit `.env`), viewport, pwa, toast, icon, `flags.js`. | 1–1,5 u |
| 3 ✓ | Store-API + auth volgens het doelmodel, bovenop de huidige opslag. De gegevens zelf veranderen nog niet. | 2 u |
| 4 ✓ | Raamwerk: router, actions, i18n, settings, feedback, tokens, ui-componenten. | 2–2,5 u |
| 5 ✓ | Features, één per commit: instellingen → dev + import → film → persoon → lijsten → kijklijst → dagboek → profiel → start → zoeken → ontdek (planken) → snelraten → vrienden → clips. TMDB-sleutelveld verdwijnt uit Instellingen. | 5–6 u |
| 6 ✓ | Opslagmigratie (goedgekeurd 9 december, plan versie 2): IndexedDB v2 → v3, records krijgen `id`, `user_id`, `created_at`, `updated_at`, `deleted_at`, `dirty` (0/1); kijkbeurten een eigen id; lijsten en voorkeuren naar IndexedDB; zacht verwijderen, behalve 'Alles wissen' (echt, ook archief en `kb-*`, behalve `kb-fix-*`). Eerst een snapshot `kb-voor-v3` (mislukt die, dan niets omzetten), oude store en sleutels blijven staan. Getest met fake-indexeddb en de rooktest in v2-modus. Commits 6a–6c (6b en 6c uit het plan samengevoegd: store en aanroepers moesten tegelijk om). | 2 u |
| 7 ✓ | Taal en regio (goedgekeurd per deelstap). 7a: taal 'automatisch' (toestel; anders dan nl/en wordt en) of zelf kiezen, herladen bij wissel; meervoud, relatieve tijd en datums via `Intl`. 7b (variant A): titels altijd Engels, beschrijving in de app-taal via `append_to_response=translations` met Engels als terugval; beide beschrijvingen in de cache. 7c: regio op één plek (`regio()`, NL; US achter `flags.regioUS`), streaming en 'dag/week' per regio, teksten met lidwoord ('in Nederland' / 'in the United States'); leeftijdsfilter blijft altijd Kijkwijzer (`certification_country=NL`); bij diensten alleen wat in de regio beschikbaar is. 7d: tekstcontrole (rooktest in het Engels incl. aria-label/title/placeholder/alt, statische zoektocht in `src/`, nl/en-sleutels vergelijken). | 1,5 u |
| 8 ✓ | 6-maandenregel (goedgekeurd 9 december, 8a–8d in één keer): ophaaldatum op elk TMDB-stuk, weg na 180 dagen of zonder datum, eigen films/lijstfilms/makers gespreid verversen tussen 120 en 150 dagen; TMDB-velden in eigen records (titels, makers) worden mee bijgewerkt. Kleine caches als `kb-t-*` met datum, posters in bakken van 90 dagen, films.json na 180 dagen niet meer gebruiken (online zoeken; build faalt dan alleen bij CI/`RELEASE=1`). Regels in `core/tmdb/bewaar.js`. | 1 u |
| 9 ✓ | Afronden (goedgekeurd 9 december, 9a–9e in één keer). 9a: `src/legacy/app.js` weg, de opmaak naar `src/styles/oud.css`. 9b: herstelacties (`fixes.js`, `kb-fix-*`, oude-lijsten-herstel) weg; het v2-archief wordt 30 dagen na het omzetten opgeruimd, alleen als v3 minstens zoveel films/kijkbeurten/lijsten heeft als bij het omzetten (aantallen in `kb-v3-sinds`). Directe omzetting naar v3 rondt cijfers af op halve sterren. 9c: trillen via `feedback()` (sterren alleen bij een andere waarde, opslaan, kijklijst, lijsten, tabs, sheets, fouten). 9d: opruimen (oude worktree, testbestanden). 9e: docs, `docs/nieuwe-functie.md` (getest met een proeffunctie), eindcontrole. | 1,5 u |
| 10 ✓ | iOS (goedgekeurd 10 december). 10a: `cap add ios` (Swift Package Manager), bundle-ID `nl.lhoenterprise.filmapp`, alleen iPhone, `npm run ios` en `ios:sim`. 10b: `tools/ios-native.mjs` zet naam, versie, achtergrondkleur, icoon, talen (nl + en) en alleen staand vanuit de web-app; geen service worker in de app (`core/platform.js`). Getest in de simulator (iOS 27.2): opstarten zonder wit scherm, Nederlands bij een Nederlandse iPhone, TMDB laadt, opslag blijft na herstarten. Op Laurens' iPhone getest (10 december): alles werkt, inclusief import/export, links en trillen. Minimale iOS-versie vast op 16.0 (`MIN_IOS`), niet Xcode's 'aanbevolen' waarde. | 1 u |
| 10f ✓ | Sneller en soepeler laden (goedgekeurd 10 december): kort geheugen voor TMDB-lijsten (15 min), voorverbinding met TMDB, plaatshouders in Zoeken en Ontdek, vorige resultaten gedimd tot de nieuwe er zijn, seizoensfilter (Kerst) voorgeladen bij openen van Zoeken (eerste tik ca. 35 ms in plaats van een netwerkvraag). Ook opgelost: Zoeken tekende pas opnieuw als de films binnen waren. | 1 u |
| 10g ✓ | Filmscherm eenvoudiger (verzoek Laurens, 10 december): bij een al gekeken film bewaren cijfer, datum en review zichzelf (geen knop 'Cijfer bijwerken'; ±0,6 s na de laatste wijziging, ook als je het scherm sluit), knop 'Bewerken' bij kijkbeurten weg (oudere kijkbeurten alleen nog verwijderen), 'Nieuwe kijkbeurt' blijft bij 'Opnieuw gekeken'. | 30 min |
| 11 | *Vervangen door stap 4 van [plan-website.md](plan-website.md): de testversie komt op test.fillem.nl.* Testversie live (*vooraf vragen*). **Opgeschoven naar deel D** (11 december, besluit Laurens): pas met een eigen domein en maildienst, zie `plan-fase1-vervolg.md`. De oude app gaat van Pages af (besluit 11 december). Eerste deelstap: backup exporteren uit de live app op Laurens' iPhone en in `backups/` zetten, vóór het samenvoegen. Daarna: samenvoegen met main, Pages op Actions, push. Eenmalig door Laurens (± 10 min): Settings → Pages → Source 'GitHub Actions', repo-secret `VITE_TMDB_KEY`. Daarna ververst de workflow films.json elke maand vanzelf (met keepalive-commit). | 20 min |

Totaal ongeveer 19–22 uur. Na stap 5 werkt alles zoals nu; stap 6–8 zijn de bewuste gedragswijzigingen.

## Ontdek-planken

Een plank is `{id, titel (t-sleutel), bron, regio's}`. Bronnen: `tmdb` (query), `curated` (later uit Supabase) en `sponsored` (altijd met label 'Gesponsord', alleen bij `flags.gesponsord`; geen betaal- of advertentiefunctie).
`ontdek/shelves/nl.js` en `us.js` bevatten nu allebei de huidige planken.

## Gegevens van de ontwikkelaar overzetten

Backup-export in de huidige PWA, daarna import via `features/dev`. Die accepteert ook de oude v2-vorm en zet die om naar het nieuwe recordformaat.
Getest met de echte backup in `backups/` (staat in `.gitignore`). Zodra Supabase er is, zet `adopt.js` alles bij de eerste login in het account.

## Testlijst per stap

App opent, alle tabs, film openen + cijfer geven + sterren slepen, kijklijst, lijsten, zoeken + filter, Ontdek-planken, Letterboxd-import, (dev) backup export/import, offline. Plus de specifieke punten van die stap.

## Risico's

- Realtime en sync niet door elkaar halen: `core/store` kent nooit chat-, groeps- of vriendschapstabellen.
- Sync-conflicten: per record wint de laatste `updated_at`. Kijkbeurten hebben een eigen id, zodat ze niet als geheel worden overschreven.
- De PWA-gegevens komen niet vanzelf in de iOS-app (andere herkomst): via dev-import of Supabase/adopt.
- Stap 6 herschrijft gegevens: snapshot, oude sleutels laten staan, testen met een kopie van de echte backup.
- `films.json` wordt gemaakt door `tools/filmlijst.mjs` (niet in git): vanzelf vóór `npm run dev`/`build` als hij ouder is dan 30 dagen, en elke maand in GitHub Actions. De datum staat in het bestand; na 180 dagen gebruikt de app hem niet meer.
- Het omzetten van de grote klik-afhandelaar naar acties per feature heeft de meeste kans op kleine gedragsfouten: per feature testen.

## Verificatie

- Na elke JS-wijziging: `npm run build` en `node --test`. `npm run regels` controleert de grep-regels hieronder automatisch (ook via de hook na elke bewerking).
- `npm run preview`: service worker, offline herladen, console zonder fouten. Vanaf stap 10 ook in de iOS-simulator.
- grep-controles: geen `api.themoviedb.org` buiten `core/tmdb`; geen `localStorage`/`indexedDB` buiten `core/store` en `core/settings`; geen hex-kleuren buiten `tokens.css` (behalve `oud.css`); geen `navigator.vibrate` buiten `core/feedback`; `flags.clips` uit; geen `CLIPS_AAN`; geen bestand boven ~300 regels (behalve `oud.css`); TMDB-logo + zin en JustWatch-vermelding zichtbaar; rooktest nl + en; backup-import alleen in `features/dev`.
