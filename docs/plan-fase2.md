# Fase 2: Sociaal — voorbereiding en ontwerp

Status: **concept.** Opgesteld op 11 december, na een rondgang door alle code rond vrienden (zie 'Uitgangspunt').
Eerst de voorbereiding (N1–N9, per stap met akkoord van Laurens). Het bouwen van fase 2 zelf begint pas als de
open keuzes hieronder samen zijn gemaakt, en elke stap die de database verandert of iets deployt vraagt apart akkoord.
Zie ook [roadmap.md](roadmap.md) (fase 2) en [ARCHITECTURE.md](ARCHITECTURE.md) (twee gegevenslagen).

## Uitgangspunt (stand 11 december, versie 10.30)

- De tab Vrienden is alleen een voorbeeld (`features/vrienden`, nepmensen en nepchats, `flags.vriendenDemo`).
- `core/realtime` bestaat alleen als README (sinds N5: `core/gedeeld`). In de database staan alleen eigen gegevens; elke tabel is strikt
  'alleen de eigenaar'. Er is nog geen profiel (naam, gebruikersnaam, openbaar/privé).

**Wat al goed klaarstaat:**
- Eigen gegevens bewaren alleen TMDB-id's (titels alleen bij eigen films): delen met vrienden kan zonder TMDB-gegevens.
- Een kijkbeurt houdt zijn oorspronkelijke moment (`created_at` uit `at`), ook bij een Letterboxd-import: een import
  verschijnt straks niet als honderden nieuwe activiteiten.
- Account verwijderen ruimt alles op via `on delete cascade`; nieuwe tabellen doen hetzelfde.
- `controleer_grens()` (migratie 1) is herbruikbaar voor grenzen per account.
- `navigate(naam, params)` (core/router.js) voor pushmeldingen en gedeelde filmkaarten; `ui/filmcard.js`;
  de reviewvolgorde eigen → gebruikers → TMDB (`features/film/reviewbronnen.js`).
- Vlaggen op afstand (`app_vlaggen`): chat en vrienden kunnen uit zonder app-update.
- De TMDB-functie (cache, bundels) kan profielen van vrienden met duizenden films aan.
- `@capacitor/app` zit al in de iOS-app (voorgrond/achtergrond): geen nieuwe dependency nodig.

## Voorbereiding nu (N1–N9, per stap akkoord)

| Stap | Wat | Status |
| --- | --- | --- |
| N1 | Uitnodigen deelde in de iOS-app de link `capacitor://localhost/`. Nu: alleen tekst, plus `APP_LINK` (app.config.js) zodra er een echte link is | ✅ 11 december, versie 10.31 |
| N2 | Teksten: Clips een eigen tekst (leende `vrienden.bekijk`); demo neutraal ('wil {t} zien' i.p.v. zijn/haar kijklijst) | ✅ 11 december, versie 10.32 |
| N3 | `ui/avatar.js`: letter in een vaste kleur per persoon (uit het id); kleuren `--avatar-1..8` in tokens.css (vervangt `--demo-*`) | ✅ 11 december (10.33) |
| N4 | `core/levensloop.js`: één plek voor 'naar voren / naar achteren / weer online' (iOS: `@capacitor/app`, browser: visibilitychange); de 6 losse luisteraars gaan erop over | ✅ 11 december (10.34) |
| N5 | `core/realtime` → `core/gedeeld`, nieuwe README (ophalen via de server; live alleen chat); CLAUDE.md, ARCHITECTURE, roadmap, check-regels | ✅ 11 december (10.34, alleen docs) |
| N6 | check-regels: Supabase alleen in `core/`; `core/gedeeld` gebruikt `core/store` niet (nu alleen andersom bewaakt) | ✅ 11 december (regels 4 en 4b; `@supabase/` zelfs alleen in `core/auth/`) |
| N7 | privacy.html: 'volgen' → vrienden (wederzijds), profielfoto weg, gebruikersnaam '(zodra je die kiest)' | ✅ 11 december (nl + en) |
| N8 | Dit plan aanvullen tot het volledige ontwerp (hieronder), na de keuzes | later: samen met de 8 keuzes, aan het begin van fase 2 (afgesproken 11 december) |
| N9 | ARCHITECTURE: bericht-id uit de app, de server bepaalt tijd en volgorde; live alleen voor chat; 'sync is een no-op' weg | ✅ 11 december |

Bewust niet nu: tabellen in de database (pas als de keuzes zijn gemaakt; elke migratie op beide projecten + Security
Advisor), uitnodigingslinks die de app openen (eigen domein of Apple Developer-account nodig), pushmeldingen (Apple
Developer-account + APNs-sleutel), de demo weghalen (blijft tot fase 2 hem vervangt; `RELEASE=1` bewaakt dat hij vóór
de App Store uit staat), echte vriendenschermen (na de ontwerpfase).

## Open keuzes (samen bekijken als we bij fase 2 zijn)

Tussen haakjes het voorstel van Claude; nog niets besloten.

1. **Wat ziet iedereen bij een openbaar profiel?** (Gekeken films, cijfers, reviews en lijsten; de kijklijst alleen
   voor vrienden. Of je vriendenlijst zichtbaar is, staat nog open: `privacy.html` noemt hem sinds N7 niet bij 'Wat
   anderen kunnen zien'; kiezen we 'zichtbaar', dan daar bijzetten.)
2. **Wat betekent privé?** (Alleen vrienden zien je films; iedereen kan je vinden en een verzoek sturen, behalve wie je
   hebt geblokkeerd.)
3. **Hoe vind je elkaar?** (Zoeken op gebruikersnaam plus een persoonlijke uitnodigingscode; nooit op e-mailadres of
   telefoonboek.)
4. **Welke naam?** (Een unieke gebruikersnaam van 3–20 tekens, a–z, 0–9 en _, plus een vrije weergavenaam.)
5. **Waar komt de activiteit vandaan?** (Alleen van vrienden, afgeleid van kijkbeurten, kijklijst en lijsten; geen
   aparte activiteitentabel.)
6. **Hoe lang blijven berichten bewaard?** (Tot iemand ze verwijdert; bij account verwijderen weg en zien anderen
   'verwijderd account'; maximaal 2.000 tekens per bericht.)
7. **Wat doet 'Alles wissen'?** (Films, lijsten en voorkeuren; niet je profiel, vrienden en chats.)
8. **Groepen?** (Maximaal 50 leden; eerst alleen vrienden toevoegen, uitnodigen via een link later.)

## Ontwerp (richting; wordt na de keuzes precies gemaakt)

### Twee soorten gedeelde gegevens

- **Ophalen** (online-first, kleine cache): profielen, vriendschappen, activiteit, reviews van anderen. Ophalen bij
  het openen van een scherm; geen live verbinding nodig.
- **Live** (Supabase Realtime): alleen chat en 'typt…'. Supabase raadt **Broadcast** aan (schaalt beter en veiliger
  dan Postgres Changes): een trigger op de berichtentabel stuurt via `realtime.broadcast_changes()` naar een privé
  kanaal, met RLS op `realtime.messages`. Eén kanaal per gebruiker, alleen zolang de app voorop staat (core/levensloop);
  op de achtergrond nemen pushmeldingen het over.
- Waarom zo zuinig: het gratis plan staat 200 verbindingen tegelijk toe, Pro 500 (10.000 zonder bestedingslimiet);
  100 berichten per seconde gratis, 500 met Pro (Supabase-documentatie, 11 december).

### Tabellen (voorlopig)

`profielen` (gebruikersnaam, weergavenaam, openbaar/privé), `vriendschappen` (verzoek → geaccepteerd, wederzijds),
`blokkades`, `meldingen`, `gesprekken` + `gesprek_leden` (1-op-1 en groepen), `berichten`, `pushtokens`.

- **Eigen tabellen blijven strikt** (films, kijkbeurten, lijsten, voorkeuren: alleen de eigenaar). Vrienden lezen jouw
  films alleen via vaste serverfuncties (security definer) die alleen de toegestane velden teruggeven en blokkades en
  privé-instellingen respecteren. Zo lekt `extra` of iets anders nooit mee, en staat de privacyregel op één plek.
- **Berichten:** het id maakt de app (`crypto.randomUUID()`), zodat opnieuw versturen bij slecht bereik nooit een
  dubbel bericht geeft en het bericht meteen in beeld staat; de server zet tijd en volgorde. Alleen TMDB-id's in
  berichten (`{film: id}`), nooit titels of posters (roadmap, regels voor fase 2).
- **Spamgrenzen in de database**, niet alleen in de app (bijv. max 30 vriendschapsverzoeken per dag, 60 berichten per
  minuut, 20 groepen); te veel = vriendelijke melding.
- **Indexen** voor de activiteit (bijv. kijkbeurten op `(user_id, created_at)`) en voor reviews per film.

### Wat er verandert bij bestaande functies

- **Account verwijderen:** alle nieuwe tabellen met `on delete cascade`; berichten volgens keuze 6.
- **Alles wissen:** volgens keuze 7 (`wis_alles` raakt dan de sociale tabellen niet).
- **Gegevens downloaden (AVG):** ook profiel, vriendschappen, blokkades, eigen berichten en eigen meldingen
  (een serverfunctie die alles van jezelf teruggeeft).
- **Uitloggen:** pushtoken van dit toestel weghalen, zodat een volgende gebruiker op die telefoon jouw berichten niet krijgt.

### Moderatie (Apple-richtlijn 1.2)

Melden, blokkeren (ook in RLS) en een woordfilter, gedeeld door chat, groepen en reviews (`core/moderatie`). Licht voor
Laurens: melding per mail, inhoud automatisch verbergen na meldingen van een paar verschillende mensen, afhandelen met
één tik. Ook bij TMDB-reviews 'Verberg' (alleen voor jezelf) en 'Meld'.

### Testen

pgTAP voor alle tabellen en functies; `rls:test` met drie testaccounts (A, B en een door A geblokkeerde C): B ziet
alleen wat A's privacy-instelling toestaat, C ziet niets en kan niets sturen. Belastingstest chat op het testproject
vóór de release.

### Afhankelijkheden

- Apple Developer-account (±€99 per jaar) voor pushmeldingen (APNs) en uitnodigingslinks; kiezen: persoon of
  L.H.O. Enterprise (D-U-N-S-nummer, kan weken duren).
- Eigen domein voor uitnodigingslinks (de link bevat alleen een code; zonder app alleen 'Open in de app').
- De ontwerpfase (nieuwe schermen) vóór de echte vriendenschermen.

## Filmmaatjes (laatste onderdeel van fase 2, besloten 11 december)

Een *filmmaatje* is iemand met een vergelijkbare smaak (zie [GLOSSARY.md](GLOSSARY.md)): geen vriend. Het komt
**als laatste** in fase 2, na vrienden, chat, groepen, push en moderatie. Nog niet bouwen.

- **Alleen als je het zelf aanzet** (een schakelaar, standaard uit). Wie het niet aanzet, wordt nooit vergeleken en
  nooit getoond. Uitzetten haalt je meteen overal weg.
- **De vergelijking gebruikt alleen je eigen sterren**: per film jouw cijfer naast dat van de ander, alleen voor
  films die jullie allebei een cijfer gaven (bijv. minstens 20). Het filmnummer dient alleen om dezelfde film te
  herkennen. **Nooit TMDB-gegevens** (geen genres, populariteit, TMDB-scores, beschrijvingen) en **geen AI of
  machine learning**: een gewone berekening (bijv. hoe ver jullie cijfers gemiddeld uit elkaar liggen).
- De berekening gebeurt op de server, in een functie die alleen de cijfers van mensen met de schakelaar aan leest en
  alleen het resultaat teruggeeft (gebruikersnaam, % overeenkomst, aantal gedeelde films). Geen losse cijfers van
  anderen, en blokkades tellen mee (wie je blokkeerde, zie je nooit en ziet jou nooit).
- **Geen dating, niet om elkaar te ontmoeten:** geen leeftijd, woonplaats, afstand, foto's of 'ontmoeten'. Het gaat
  over films: bijv. 'Je filmmaatje gaf dit een 5'.
- Nog te kiezen als we er zijn: wat je bij een filmmaatje ziet (alleen de gedeelde films, of ook zijn of haar
  Profiel volgens de privacy-instelling) en of je vanuit een filmmaatje een vriendschapsverzoek kunt sturen.
- `privacy.html` bijwerken als het gebouwd wordt (toestemming via de schakelaar; welke cijfers vergeleken worden).
