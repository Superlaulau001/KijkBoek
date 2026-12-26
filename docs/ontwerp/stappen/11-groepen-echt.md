# Stap 11: echte groepen, alleen lokaal

**Doel.** De database en de app klaarmaken voor echte groepen, achter `flags.groepen` (uit). Alles lokaal getest, niets uitgerold: `supabase db push` staat bij **Voor Laurens**.

**Lees:** `docs/plan-fase2.md` keuze 8, `docs/ontwerp-fase2.md` (gesprekken, functies, hoofdstuk 4 en 10), `supabase/migrations/20261213120000_chat.sql`, en van deze functies de nieuwste versie: `gesprekken` en `berichten` in `…_moderatie.sql`, `meld`, `meldingen_kopie` en `activiteit` in `…_lijsten_melden.sql`, `kijkrecht` in `…_profiel_van_een_ander.sql`. Laad eerst de skill `supabase-postgres-best-practices`.

## Migratie `supabase/migrations/20261223100000_groepen.sql`

Zelfde opzet als eerdere migraties: tabellen in schema `intern` zonder policies, logica in `intern` (`security definer`, `set search_path = ''`), in `public` alleen een doorgeefluik (`security invoker`), rechten expliciet ingetrokken en gegeven. `profielen.test.sql` bewaakt al dat er in `public` geen `security definer` staat; test zelf de rechten van elke nieuwe functie met `has_function_privilege`, zoals in `vriendschappen.test.sql`.

**Tabel.** `intern.gesprekken` krijgt `naam` (1 tot 60 tekens, verplicht bij `groep`, leeg bij `twee`; woordfilter zoals bij een weergavenaam). `rol` en `gedempt` bestaan al.

**Grenzen,** elk op één plek: `intern.groep_max()` geeft 100 leden (250 sinds migratie 36, 24 december); 50 groepen die je zelf maakte; lid van hooguit 500.

**Nieuwe functies:**

| Functie | Regels |
| --- | --- |
| `maak_groep(id, naam, leden)` | Het id komt van de app; nog eens hetzelfde id geeft dezelfde groep. Alleen eigen vrienden. Maker is beheerder. |
| `voeg_toe(gesprek, namen)` | Elk lid mag eigen vrienden toevoegen. Wie een blokkade heeft met een lid gaat er niet in; de fout zegt niet met wie. |
| `haal_weg`, `hernoem_groep`, `maak_beheerder` | Alleen een beheerder. De knoppen voor weghalen en beheerder maken kwamen in 13.36: [groep-beheren](../groep-beheren/README.md). |
| `verlaat_groep(gesprek)` | De laatste beheerder weg: het langst aanwezige lid wordt beheerder. Ook als een account wordt verwijderd (trigger). |
| `demp(gesprek, aan)` | Alleen voor jezelf; ook voor een 1-op-1-gesprek. |
| `groep_leden(gesprek)` | Gebruikersnaam, weergavenaam, rol, relatie, films zichtbaar. |
| `groep_zaal(gesprek)` | Per lid de laatste kijkbeurt, als jij die mag zien. |
| `groep_activiteit(gesprek, voor_moment, voor_id, aantal)` | Zoals `activiteit`, maar voor leden. |
| `mijn_groepen()` | Voor "Mijn gegevens downloaden". |

**Wat je van een lid ziet** bepaalt `intern.kijkrecht`: `alles` (vriend of jezelf) geeft kijkbeurten, kijklijst en lijsten; `films` (open profiel) geeft kijkbeurten en lijsten; `profiel` alleen de naam (privé); `geen` (blokkade) niets. Reviewtekst alleen als hij openbaar is en niet verborgen.

**Bestaande functies die mee moeten:**

- `mag_sturen`: in een groep mag elk lid sturen dat niet geschorst is.
- `gesprekken()` geeft bij een groep nu één rij per ander lid. Dat wordt één rij per gesprek, met `naam`, `leden`, `gedempt` en `laatste_van`. Een groep zonder bericht hoort er ook in, met `created_at` als moment. De uitvoer verandert, dus eerst `drop function` in `public` en `intern`, daarna opnieuw maken en de rechten opnieuw zetten. De app van nu moet blijven werken: laat bestaande kolommen staan.
- `mijn_berichten()`: één rij per bericht, met de groepsnaam in `aan`.
- `gelezen()`: stuur in een groep het seintje alleen naar je eigen kanaal. Nu krijgt elk lid er een, en dat zijn er in een groep van 100 honderd per keer lezen.
- `berichten()`: tekst van iemand met wie je een blokkade hebt, komt terug als verborgen.
- `meld`, `meldingen_kopie`, `handel_af`, `verberg`, `maak_zichtbaar` en de check op `soort`: erbij `groep` (doel = id, alleen voor leden). Verborgen: de naam wordt "Groep".

**Blokkeren als je al samen in een groep zit.** Afspraak: geblokkeerde mensen komen nooit samen in een groep. Daarbij ingevuld: wie er al samen in zit, blijft lid, maar ziet niets meer van de ander. Zet dit in het eindverslag als vraag.

## Testen

```bash
node tools/db-lokaal.mjs <map met de pakketten>
```

Bovenin dat script staat hoe je de twee pakketten in de kladmap zet. Het draait alle 629 bestaande tests in tien seconden.

Nieuw `supabase/tests/database/groepen.test.sql`, met minstens: maken en opnieuw maken, alleen vrienden, alle drie de grenzen, blokkade bij toevoegen en achteraf, beheerder of niet, laatste beheerder weg, niet-lid ziet niets, elk kijkrecht in zaal en activiteit, privé tekst, één rij per gesprek, groep zonder bericht, ongelezen, seintjes tellen bij sturen en lezen, melden en verbergen, account verwijderen, rechten voor `anon`. Laat daarna een paar regels in de migratie expres stuk gaan en kijk of een test dat merkt.

## App

- `src/core/gedeeld/groepen.js`: de aanroepen, elk `{ ok, … }` of `{ fout }`. `naarGesprek` in `chat.js` kent `soort: 'groep'` en een gesprek zonder bericht.
- `src/features/groepen/echt-bron.js`: `groepen()`, `groep(id)` en de acties, in dezelfde vormen als de demo.
- `groepenAan()`: `flags.groepen`, chat aan en een account. Kent de server de functies niet, dan verdwijnt de knop Groepen.
- "Mijn gegevens downloaden" krijgt je groepen erbij. `public/privacy.html` noemt groepen: de naam, wie erin zit, en wat leden van elkaar zien.
- Stemmen blijft in de demo. Wat er voor echt nodig is, staat al in `docs/later.md`.
- Breid de nepserver uit met de nieuwe functies en maak de foto's van stap 9 nog eens met `--echt`.

## Klaar als

- `tools/db-lokaal.mjs` is groen, met de nieuwe tests erbij.
- `docs/ontwerp-fase2.md`, `docs/stand-van-de-code.md` en `docs/GLOSSARY.md` kloppen, met "nog niet op een database" erbij.
- De vlag staat uit en de app is met de vlag uit niet veranderd.
