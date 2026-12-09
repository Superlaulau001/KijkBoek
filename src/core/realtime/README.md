# core/realtime (fase 2)

Gedeelde, live gegevens via Supabase Realtime: vriendschappen, activiteit van vrienden, chat 1-op-1 en groepen,
typ-indicator en gelezen-status.

- **Niet** via `core/store`: die is voor de eigen gegevens van de gebruiker (offline-first, sync).
- Online-first: de server bepaalt volgorde, id's en tijden van berichten; hooguit een kleine leescache.
- Features (`chat`, `groepen`, `vrienden`) praten alleen via hun eigen `logic.js` met deze laag.

Nog geen code: die komt in fase 2 (zie `docs/roadmap.md`).
