# Veilig wijzigen en terugdraaien

Mensen updaten hun app niet meteen. Op iemands iPhone kan nog maanden een oude versie staan, en die moet blijven werken. Dit zijn de afspraken en de hulpmiddelen daarvoor (stap 4 van [plan-drukte.md](plan-drukte.md)).

## De afspraak: in twee stappen

1. **Eerst komt het nieuwe erbij.** Een nieuwe kolom, een nieuwe functie, of een extra gegeven dat je weg mag laten. Het oude blijft gewoon werken.
2. **Het oude gaat pas weg als niemand het meer gebruikt.** Eerst gaat `min_versie` omhoog, dan wachten we acht weken, en dan pas verdwijnt het uit de database.

`npm run regels` houdt een migratie tegen die iets in `public` weghaalt, hernoemt of verplicht maakt. Kan het echt geen kwaad, dan staat er in de migratie een regel boven met de reden: `-- oude apps: <waarom>`.

## Voordat er een versie naar de App Store gaat

- `node tools/contract.mjs <map> --bewaar` legt vast wat deze versie van de server verwacht (`supabase/contract/<versie>.json`). Zonder dat bestand faalt `RELEASE=1 npm run regels`.
- Vanaf dan kijkt `node tools/db-lokaal.mjs <map>` bij elke nieuwe migratie of die versie blijft werken.
- Gebruikt niemand een oude versie meer, dan mag zijn bestand weg.

## Elke keer dat er iets op een project gaat

1. **`npm run serverstand`**: welke migraties en functies lopen daar achter? Dit leest alleen. Staat er 'niet na te kijken', dan weet je het dus niet. Meestal helpt opnieuw inloggen: `npx supabase login`.
2. **Eerst het testproject**, met alle tests. Pas daarna het echte project. Allebei met akkoord van Laurens.
3. **Een extra kopie van het echte project**, vlak voor de migratie: `select intern.backup_extra();`. Een halve minuut later moet `klaar_at` gevuld zijn: `select extra, klaar_at, fout from intern.backups order by begonnen_at desc limit 1;`. Dit kan zodra migratie 45 en de functie `backup` er staan.
4. **De volgorde:** eerst de database, dan de functies, dan de website, als laatste de app ([website/README.md](../website/README.md)).
5. **Daarna:** de Security Advisor, en nog een keer `npm run serverstand`.

## Terugdraaien

| Onderdeel | Zo ga je terug | Hoe snel |
| --- | --- | --- |
| Website | Bij Cloudflare: **Workers & Pages → `fillem` → Deployments →** de drie puntjes achter een oudere versie **→ Rollback** ([website/README.md](../website/README.md)) | Meteen |
| Een functie in de app | Zijn vlag op afstand uit, in de tabel `app_vlaggen` | De noodknoppen (`tmdbUit`, `websiteDicht`, `appDicht`, `min_versie`) meteen, de rest bij de volgende start van de app |
| Een functie van Supabase | De vorige versie uit git opnieuw plaatsen, zie hieronder | Een paar minuten |
| Database | Niet terug, maar een nieuwe migratie die het herstelt. Zijn er gegevens kwijt, dan [terugzetten.md](terugzetten.md) | Hangt ervan af |
| De iOS-app | Kan niet. Alleen een nieuwe versie, en die moet eerst langs Apple. Zet dus eerst de vlag uit | Dagen |

**Een functie van Supabase terugzetten.** Zoek de laatste goede commit, en plaats de functie vanuit een losse map, zodat het werk in de projectmap blijft zoals het is:

```bash
git log --oneline -5 -- supabase/functions/tmdb
```

```bash
git worktree add ~/Developer/KijkBoek-controle/terug <commit>
```

Dan vanuit die map, eerst op het testproject:

```bash
npx supabase functions deploy tmdb --remote=ozdkidllkamoddzpiedu --use-api --no-verify-jwt --yes
```

Dit is nog niet geoefend. Doe dat één keer op het testproject vóór de lancering.
