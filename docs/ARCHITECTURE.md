# Architectuur

Architectuur van de nieuwe basis (zie [plan-basis.md](plan-basis.md)). Sinds stap 5 staat alle code in `src/core`, `src/ui` en `src/features`. Van de oude app is alleen de opmaak over (`src/legacy/app.css`, tot de ontwerpfase).

## Lagen

```text
schermen (features/*/screen.js)      alleen HTML via ui/, roept logic.js aan
        │
logica (features/*/logic.js)         geen DOM; berekent, filtert, roept core aan
        │
core:  store ── eigen gegevens (offline-first, sync)
       realtime ── gedeelde live gegevens (fase 2)
       auth ── wie is ingelogd
       tmdb ── filmgegevens (enige plek met sleutel en fetch)
       router · actions · i18n · feedback · settings
```

## Features

Elke map in `src/features/` is één functie en registreert zich in `src/features/index.js`. `src/main.js` laadt dat bestand en start daarna de app.

| Feature | Wat | Registreert |
| --- | --- | --- |
| `start` | Startpagina (tab `zoek`): Voor jou, planken, Je maand | tab, `registerHomeCard` |
| `zoeken` | Zoeken op titel, bladeren op filters, Raad een film aan (tab `browse`) | tab, sheets `fcats` `fpick` |
| `ontdek` | Planken met kleinere films (`shelves/nl.js`, `us.js`), Nieuw talent | tab, sheet `talent` |
| `vrienden` | Tab Vrienden, nu demo-inhoud (fase 2: `core/realtime`) | tab `sociaal`, sheet `chat` |
| `profiel` | Tab Cijfers: getallen, films, jaren | tab `cijfers` |
| `kijklijst` | Pagina Kijklijst, Wat zal ik kijken? | tab `kijk` (geen knop) |
| `film` | Filmscherm, sterren, kijkbeurten, reviews, deelkaartje, film toevoegen | sheets `film` `reviews` `add`, route `film` |
| `persoon` | Regisseur/acteur, favoriete makers | sheet `person`, route `persoon` |
| `lijsten` | Eigen lijsten | sheets `lpick` `lmake` `list` |
| `dagboek` | Logboek per jaar, jaaroverzicht | sheets `ylog` `wrapped` |
| `snelraten` | Swipe door bekende films (laag `#swipe`) | kaart op Start |
| `instellingen` | Gegevens, diensten, alles wissen | sheets `settings` `services` |
| `import` | Letterboxd-import | onderdeel van Instellingen |
| `dev` | Backup export/import (alleen `flags.devBackup`) | onderdeel van Instellingen en Start |
| `clips` | Trailers via YouTube, staat uit (`flags.clips`) | tab `clips` (geen knop) |

Een feature mag `logic.js`, `parts.js` of `screen.js` van een andere feature importeren (bijv. `film/parts.js` voor posters en filmrijen, `film/actions.js` voor `openFilm`). Gaat de afhankelijkheid de andere kant op, gebruik dan een koppelpunt (hieronder).

### Koppelpunten tussen features

Zo hoeft een basisfeature (film, start, instellingen) niets te weten van de features die erop aanhaken:

- `registerPickHeader(soort, fn)` (film): kop boven een gekozen film ('Aanrader voor jou' uit zoeken, 'Gekozen uit je kijklijst' uit kijklijst).
- `registerReleaseDate(fn)` (film): bioscoopdatum uit Start ('Binnenkort') en Zoeken (filter 'Binnenkort').
- `registerHomeCard(fn, order)` (start): kaarten op Start (snel raten, backup-herinnering).
- `registerSettingsPart(slot, fn)`, `onWipe(fn)` (instellingen): rijen/knoppen in Instellingen en wat 'Alles wissen' moet leegmaken.
- `onBackupImport(fn)` (dev): wat een feature uit een backup terugzet (lijsten, makers).
- `registerTab({id, view, order, nav, refresh, enabled})` (router): `order` bepaalt de plek in de tabbalk, los van de laadvolgorde.

### Schil en sheets

- `core/shell`: de staat van de app (`S`: tab, zoekwoord, filter…), tabs opbouwen en bewaren (`built`), `render()`, `goTab()`, `onRender(fn)`.
- `core/sheets`: schermen die van onderen openschuiven, met een stapel (terug-knop). `show(desc)`, `back()`, `closeSheet()`, `keepTop()` (opnieuw tekenen met behoud van scrollpositie) en `registerSheetRefresh(soort, fn)` voor nieuwe TMDB-gegevens terwijl een sheet open is.
- `core/tmdb/meta`: TMDB-gegevens per film (`META`), ophalen met `want(id)`; `onMetaChange` tekent tab en sheet opnieuw.
- `core/films`: hulpjes rond filmrecords (`docFor`, `saveDoc`, `recompute`, `latest`, `milestones`).
- `core/tijd`, `core/seizoenen`, `core/tmdb/resolve`: NL-dag/-week, seizoenen, naam → TMDB-id.
- `core/cache`: kleine caches per toestel in localStorage (geen eigen gegevens).

## Twee gegevenslagen

| | `core/store` | `core/realtime` |
| --- | --- | --- |
| Wat | Eigen gegevens: films, cijfers, dagboek (kijkbeurten), lijsten, voorkeuren | Gedeelde, live gegevens: vriendschappen, activiteit, chat, groepen, typ- en gelezen-status |
| Hoe | Offline-first: eerst lokaal (IndexedDB-cache), daarna op de achtergrond synchroniseren met Supabase | Online-first via Supabase Realtime (kanalen, presence), hooguit een kleine leescache |
| Records | `id` (`crypto.randomUUID()`), `user_id`, `updated_at`, `deleted_at` (zacht verwijderen), `dirty` | Server is de bron; berichten krijgen hun id en tijd van de server |
| Conflicten | Per record wint de laatste `updated_at` | Geen: de server bepaalt de volgorde |
| Nu | Werkt lokaal, sync is een no-op | Alleen een README; code in fase 2 |

Nooit mengen: `core/store` kent geen chat-, groeps- of vriendschapstabellen, en `core/realtime` slaat geen eigen gegevens op.

### core/store in het kort

- `await store.init()`: opent de opslag en laadt de gegevens van de ingelogde gebruiker in de lokale cache.
- **Schrijven is async** (`await store.films.put(d)`, `remove`, `putMany`, `clear`, `prefs.set`): straks zit er sync achter.
- **Lezen uit de lokale cache is direct** (`store.films.get(key)`, `all()`, `prefs.get(naam, standaard)`): offline-first, de gegevens staan altijd lokaal klaar.
- `store.subscribe(fn)`: seintje bij elke wijziging (straks ook als er sync binnenkomt); schermen tekenen zich dan opnieuw.
- `store.tmdbCache`: TMDB-gegevens; geen eigen gegevens, nooit gesynchroniseerd.
- `store.exportAll()` ('Mijn gegevens downloaden') en `store.status()`.
- Nu nog bovenop de oude opslag (IndexedDB `kijkboek` v2 + `kb-*`). Stap 6 voegt `id`, `user_id`, `updated_at`, `deleted_at`, `dirty` toe en maakt kijkbeurten en lijsten eigen records.

## Auth

`core/auth` geeft de huidige gebruiker. Nu is dat altijd `{id: 'lokaal'}`. In fase 1 wordt dat de Supabase-sessie (Apple + e-mail).
`core/store` werkt altijd voor de ingelogde gebruiker. Bij de eerste login zet `core/store/adopt.js` de records van 'lokaal' over naar het account.

## Navigatie

`core/router` kent benoemde routes met parameters, bijvoorbeeld `navigate('film', {id})`.
Tabs, sheets, uitnodigingslinks, pushmeldingen en gedeelde filmkaarten gebruiken allemaal dezelfde routes.

## Overige core-modules

- `core/actions`: één klik-luisteraar (`listen()` in `main.js`); een feature registreert `data-act`-namen (`registerActions`) of attributen met een waarde zoals `data-open="550"` (`registerAttrs`).
- `core/i18n`: `t('feature.sleutel')`; elke feature heeft eigen `nl.json`/`en.json`.
- `core/feedback`: `feedback('film-beoordeeld')` en dergelijke; koppelingen (trilling, geluid, animatie) staan in `core/feedback/config.js`. Houdt rekening met de schakelaars in Instellingen en met 'Beweging verminderen'.
- `core/settings`: taal, regio, feedback-schakelaars.
- `src/flags.js`: alle vlaggen; later te overschrijven vanuit Supabase.

## Uiterlijk

Alle kleuren, fonts, lettergroottes (rem), afstanden, radius en animatieduur staan als CSS-variabelen in `src/styles/tokens.css` (licht + donker).
Componenten in `src/ui/` gebruiken alleen die variabelen, en labels via `t()`.

## Gegevensstroom (voorbeeld: film beoordelen)

1. De gebruiker tikt op een ster. `actions` roept de actie van `features/film` aan.
2. `features/film/logic.js` roept `store.logs.put(...)` aan en `feedback('film-beoordeeld')`.
3. `core/store` schrijft naar IndexedDB, zet `dirty`, en meldt de wijziging via `subscribe()`.
4. De schermen die meeluisteren tekenen zich opnieuw. Later stuurt `sync.js` de wijziging naar Supabase.
