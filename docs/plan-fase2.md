# Fase 2: Sociaal — voorbereiding en ontwerp

Status: **concept.** Opgesteld op 11 december, na een rondgang door alle code rond vrienden (zie 'Uitgangspunt').
Eerst de voorbereiding (N1–N9, per stap met akkoord van Laurens). De keuzes zijn op 12 december gemaakt (zie
'Keuzes'); het volledige ontwerp (N8) staat in [ontwerp-fase2.md](ontwerp-fase2.md). Elke stap die de database verandert of iets deployt vraagt apart akkoord.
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
| N8 | Dit plan aanvullen tot het volledige ontwerp (hieronder), na de keuzes | ✅ 12 december: [ontwerp-fase2.md](ontwerp-fase2.md) (concept; onderaan de kleine keuzes die Claude invulde) |
| N9 | ARCHITECTURE: bericht-id uit de app, de server bepaalt tijd en volgorde; live alleen voor chat; 'sync is een no-op' weg | ✅ 11 december |

Bewust niet nu: tabellen in de database (pas als de keuzes zijn gemaakt; elke migratie op beide projecten + Security
Advisor), uitnodigingslinks die de app openen (eigen domein of Apple Developer-account nodig), pushmeldingen (Apple
Developer-account + APNs-sleutel), de demo weghalen (blijft tot fase 2 hem vervangt; `RELEASE=1` bewaakt dat hij vóór
de App Store uit staat), echte vriendenschermen (na de ontwerpfase).

## Keuzes (besloten door Laurens op 12 december)

1. **Openbaar profiel (standaard):** iedereen met de app ziet je gebruikersnaam, weergavenaam, gekeken films, cijfers,
   openbare reviews en lijsten. Je kijklijst en je vriendenlijst zien alleen je vrienden (`privacy.html` klopt zo).
2. **Privé profiel:** alleen vrienden zien je films, cijfers en lijsten. Iedereen kan je nog vinden op gebruikersnaam en
   een vriendschapsverzoek sturen, behalve wie je hebt geblokkeerd. Je **openbare reviews blijven onder de film voor
   iedereen zichtbaar**, ook bij privé (zie 'Reviews').
3. **Elkaar vinden:** zoeken op gebruikersnaam plus een persoonlijke uitnodigingscode; nooit op e-mailadres of
   telefoonboek.
4. **Naam:** een unieke gebruikersnaam (3–20 tekens: a–z, 0–9 en _) plus een vrije weergavenaam.
5. **Activiteit:** alleen van vrienden, afgeleid van kijkbeurten, kijklijst, lijsten en openbare reviews; geen aparte
   activiteitentabel. **Geen algemene stroom** met reviews van willekeurige mensen.
6. **Berichten:** blijven tot de afzender ze verwijdert; bij account verwijderen weg, anderen zien 'verwijderd
   account'; maximaal 2.000 tekens per bericht.
7. **Alles wissen:** films, kijkbeurten, lijsten en voorkeuren; niet je profiel, vrienden en chats (`wis_alles` raakt
   de sociale tabellen niet). Account verwijderen wist alles.
8. **Groepen**, twee soorten (de database kent vanaf het begin `soort`: `vrienden` of `openbaar`):
   - **Vriendengroepen** (fase 2): maximaal **250 leden** (eerst 100; op 24 december verhoogd door Laurens, migratie 36). Het
     maximum staat op één plek in de database (`intern.groep_max()`) en één in de app (`LEDEN_MAX`); `groepen.test.js`
     bewaakt dat ze gelijk zijn. Je voegt alleen je eigen vrienden toe; leden hoeven
     niet onderling bevriend te zijn en zien elkaars weergavenaam. Geblokkeerde mensen komen nooit samen in een groep.
     Uitnodigen via een link komt later (eigen domein + Apple Developer-account).
     **Klaar in migratie 24 (22 december, op het testproject en het echte project).** Taak bij het bouwen (S8, uit review ronde 2, punt 24): `intern.mijn_berichten` (migratie 13,
     `20261213120000_chat.sql`, r. 328) koppelt elk eigen bericht aan 'de ander' via `gesprek_leden`. In een 1-op-1-gesprek
     is dat één rij, maar in een groep komt elk bericht één keer per ander lid terug (en telt het mee voor de grens van
     1.000). Bij de groepen ombouwen: per bericht één rij, met de groepsnaam in plaats van een gebruikersnaam.
   - **Openbare genregroepen** (ná fase 3, samen met de genrequizzen): vrij te joinen, per genre, met **vrije chat én
     een quiz** die Laurens elke dag of week plaatst; na een tijdje valt er iets te winnen. Vraagt zwaardere moderatie
     (melden, verbergen, iemand uit de groep zetten, eventueel moderatoren). Quizvragen vooruit schrijven en de server
     ze op tijd laten plaatsen (geen dagelijks handwerk); nooit door een AI laten maken uit TMDB-gegevens.
     **Prijzen, vóór het bouwen samen uitzoeken:** wie betaalt ze (zelf = geen inkomsten; een sponsor = commercieel,
     eerst TMDB-licentie, zie CLAUDE.md), Apple-regels voor wedstrijden (eigen spelregels in de app, gratis meedoen,
     Apple is geen sponsor), en Nederlandse regels (beste score wint = behendigheid; loten = promotioneel kansspel).

### Reviews (besloten 12 december)

- Een **review** is de tekst bij een kijkbeurt. Bij het schrijven kies je **'Openbare review'** (standaard, met de
  zin 'Iedereen kan dit zien') of **'Alleen voor mij'** (een dagboeknotitie). Alleen sterren zonder tekst is geen
  review.
- Een openbare review staat **onder de film, voor iedereen** met de app (ook bij een privé profiel; wie je hebt
  geblokkeerd ziet hem niet, en jij de zijne niet). Op de sociale pagina zie je alleen reviews van je **vrienden**.
- **Bestaande reviews** (van vóór openbare reviews, ook uit de Letterboxd-import) zijn privé. De app vraagt iedereen
  **één keer**: 'Wil je je bestaande reviews openbaar maken?'; ja of nee geldt voor alle oude reviews tegelijk. Daarna
  kun je per review wisselen. Reviews die later via een Letterboxd-import binnenkomen, zijn ook eerst privé.
- In de database: een veld `openbaar` op de kijkbeurt (standaard uit voor alles wat al bestaat). Anderen lezen
  openbare reviews alleen via een vaste serverfunctie (alleen gebruikersnaam, weergavenaam, cijfer, tekst en datum),
  nooit rechtstreeks uit `kijkbeurten`. Moderatie (melden, woordfilter, automatisch verbergen) geldt ook hier.

## Ontwerp (richting; uitgewerkt in [ontwerp-fase2.md](ontwerp-fase2.md); bij verschil geldt dat document)

### Twee soorten gedeelde gegevens

- **Ophalen** (online-first, kleine cache): profielen, vriendschappen, activiteit, reviews van anderen. Ophalen bij
  het openen van een scherm; geen live verbinding nodig.
- **Live** (Supabase Realtime): alleen chat en 'typt…'. Supabase raadt **Broadcast** aan (schaalt beter en veiliger
  dan Postgres Changes): de serverfuncties (`stuur`, `gelezen`, `verwijder_bericht`, verbergen) sturen zelf met
  `realtime.send` een seintje zonder tekst naar een privé kanaal, met RLS op `realtime.messages` (zo gebouwd in S7a;
  geen trigger met `broadcast_changes`). Eén kanaal per gebruiker, alleen zolang de app voorop staat (core/levensloop);
  op de achtergrond nemen pushmeldingen het over.
- Waarom zo zuinig: het gratis plan staat 200 verbindingen tegelijk en 100 berichten per seconde toe, Pro 10.000 en 2.500
  (Supabase-documentatie, 24 december). In de prijs van Pro zitten 500 verbindingen tegelijk en 5 miljoen berichten per maand.

### Tabellen (voorlopig)

`profielen` (gebruikersnaam, weergavenaam, openbaar/privé), `vriendschappen` (verzoek → geaccepteerd, wederzijds),
`blokkades`, `meldingen`, `gesprekken` + `gesprek_leden` (1-op-1 en groepen), `berichten`, `pushtokens`.

- **Eigen tabellen blijven strikt** (films, kijkbeurten, lijsten, voorkeuren: alleen de eigenaar). Vrienden lezen jouw
  films alleen via vaste serverfuncties (security definer) die alleen de toegestane velden teruggeven en blokkades en
  privé-instellingen respecteren. Zo lekt `extra` of iets anders nooit mee, en staat de privacyregel op één plek.
- **Berichten:** het id maakt de app (`crypto.randomUUID()`), zodat opnieuw versturen bij slecht bereik nooit een
  dubbel bericht geeft en het bericht meteen in beeld staat; de server zet tijd en volgorde. Alleen TMDB-id's in
  berichten (`{film: id}`), nooit titels of posters (roadmap, regels voor fase 2).
- **Spamgrenzen in de database**, niet alleen in de app (vriendschapsverzoeken praktisch onbeperkt, 60 berichten per
  minuut, 50 eigen groepen; zie ontwerp-fase2.md hoofdstuk 10); te veel = vriendelijke melding.
- **Indexen** voor de activiteit (bijv. kijkbeurten op `(user_id, created_at)`) en voor reviews per film.

### Wat er verandert bij bestaande functies

- **Account verwijderen:** alle nieuwe tabellen met `on delete cascade`; berichten weg, anderen zien 'verwijderd account' (keuze 6).
- **Alles wissen:** keuze 7: `wis_alles` raakt de sociale tabellen niet.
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
