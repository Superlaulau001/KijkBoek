# Supabase

De database en de serverfuncties van Fillem. Achtergrond: [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md) ('Server').

| Map of bestand | Wat |
| --- | --- |
| `migrations/` | Alle wijzigingen aan de database, op volgorde. Alleen zo verandert hij, nooit door te klikken in het dashboard. |
| `tests/database/` | Tests van de database (pgTAP): wie mag wat zien en veranderen. |
| `functions/` | De serverfuncties: `tmdb` (filmgegevens), `account-verwijderen`, `meldingen-mail`, `ontdek-opruimen` en `backup` (elke nacht een versleutelde kopie, [docs/plan-backup.md](../docs/plan-backup.md)). |
| `templates/` | De mails met een code. `adres.html` en `adres-veranderd.html` staan nog niet op de server: [docs/adres-live.md](../docs/adres-live.md). |
| `config.jsonc` | De instellingen van het project. |

- **Eerst op je eigen Mac proberen:** `node tools/db-lokaal.mjs <map>` draait alle migraties en databasetests, zonder iets online te veranderen (welke map: zie bovenin dat bestand). Draai na een nieuwe migratie ook `node tools/backup-proef.mjs <map>`: is een backup van deze versie nog terug te zetten?
- **Elke `update` en `delete` krijgt een `where`**, ook in een functie en ook als de tabel maar één rij heeft (`where true` mag). Komt hij via de API, dan weigert Supabase hem anders. Lokaal, in het dashboard en vanuit de cron merk je dat niet. `tests/database/rechten.test.sql` bewaakt het.
- **Dan het testproject, dan pas het echte project**, en alleen met akkoord van Laurens. Daarna de Security Advisor nakijken.
- **De volgorde:** eerst de database, dan de functies, dan de website, als laatste de app ([website/README.md](../website/README.md)).
- **Is de database stuk of is er iets kwijt?** [docs/terugzetten.md](../docs/terugzetten.md): een backup terugzetten, stap voor stap.
- **Geheimen** (de secret key, het wachtwoord van de database) staan nooit in deze map in git.
