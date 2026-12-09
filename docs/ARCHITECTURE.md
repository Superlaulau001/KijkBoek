# Architectuur

Doelarchitectuur van de nieuwe basis. Tijdens de omzetting (zie [plan-basis.md](plan-basis.md)) staat de oude code nog in `src/legacy/`; die verdwijnt stap voor stap.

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

- `core/actions`: één klik-luisteraar; een feature registreert `data-act`-namen met een functie.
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
