# Plan: Ontdek met makers-items (fase 3) en de kaartjesknop

Opgesteld 11 december 2026 op basis van de keuzes van Laurens. **Nog niet bouwen**: Ontdek hoort bij fase 3. De
kaartjesknop is gebouwd maar **geparkeerd** (onderaan). Begrippen: zie [GLOSSARY.md](GLOSSARY.md).

**Ontwerp (22 december 2026):** Laurens koos een combinatie van 'Maker van de week' en 'De filmstraat'. Zie
[ontwerp/ontdek/README.md](ontwerp/ontdek/README.md). Het bouwplan, met de tabellen voor filmhuizen en hun
programma, staat in [plan-nieuw-ontdek.md](plan-nieuw-ontdek.md).

## Uitgangspunten (besloten)

- Er is **één Ontdek-pagina**. In Nederland bepaalt Laurens zelf alles wat erop staat: TMDB-films én makers-items
  (samen: *ontdek-items*).
- **Makers** sturen Laurens hun gegevens; hij voert ze met de hand in. Eerst in de tabeleditor van Supabase, later
  eventueel een beheerpagina in de app. Die is beveiligd met een **beheerdersrol in de database (RLS)**, niet
  alleen met een verborgen knop.
- Een **makers-item** heeft: titel, naam van de maker, korte beschrijving, één plaatje (Supabase Storage) en een
  link naar de eigen pagina van de maker (website, Vimeo). **Geen video in de app** (nog niet). Een idee voor films
  kijken op de website staat in [plan-bioscoopavond.md](plan-bioscoopavond.md).
- Een makers-item gaat **pas online na schriftelijke toestemming** van de maker. Laurens bewaart die mail zelf.
  In `privacy.html` staat hier een zin over (sinds 11 december); in de (toekomstige) gebruiksvoorwaarden ook.
- Een makers-film kun je **op je kijklijst zetten en beoordelen**, net als een eigen film. Komt hij later op TMDB,
  dan koppelt Laurens hem aan het TMDB-nummer en **gaan bestaande cijfers en kijkbeurten mee** (zie 'Koppelen').
- **Overgang in NL:** tot de eerste eigen lijst klaar is, blijft de automatische plank ('Net uit en binnenkort', TMDB
  zonder grote studio's) staan. Daarna verdwijnt hij in NL helemaal.
- **In de VS** (achter `flags.regioUS`): de huidige automatische plank met kleinere films blijft; geen gewone
  populaire films.

## Gegevens

### Tabellen (fase 3, via een migratie; eerst op het testproject)

> Bijgewerkt 22 december 2026: gebouwd in migratie 25, met een andere indeling. Wat er echt is, staat in [plan-nieuw-ontdek.md](plan-nieuw-ontdek.md) (stap 3). De planken zijn vervallen.

| Tabel | Kolommen (voorlopig) | Toegang (RLS) |
| --- | --- | --- |
| `beheerders` | `user_id` | Niemand via de API; alleen te lezen via de functie `is_beheerder()` (security definer) |
| `makers_items` | `id uuid`, `titel`, `maker_naam`, `beschrijving` (max ±500 tekens), `plaatje` (pad in Storage), `link` (alleen https), `toestemming_op date not null`, `gepubliceerd bool`, `tmdb_id bigint null` (na koppelen), `created_at`, `updated_at` | Lezen: iedereen, alleen `gepubliceerd`. Schrijven: alleen `is_beheerder()` |
| `ontdek_planken` | `id`, `regio` ('NL'), `titel_nl`, `titel_en`, `volgorde`, `gepubliceerd` | Zelfde als hierboven |
| `ontdek_items` | `plank_id`, `volgorde`, óf `tmdb_id` óf `makers_item_id` (precies één, met een check) | Zelfde als hierboven |

- **TMDB-items bewaren alleen het TMDB-nummer** (regel uit de roadmap): geen titel, poster of beschrijving van TMDB
  in deze tabellen. De app vult dat aan uit zijn eigen TMDB-cache. Makers-items zijn geen TMDB-gegevens; hun titel
  en beschrijving mogen dus wel in de database.
- **Plaatjes**: bucket `makers` in Supabase Storage. Lezen openbaar, schrijven alleen `is_beheerder()` (RLS op
  `storage.objects`). Eén plaatje per item, jpg of webp, max ±500 KB. De CSP (`img-src`) krijgt het Storage-adres.
- `toestemming_op` is verplicht: zonder datum kan een item niet bestaan (dus ook niet online). De mail zelf staat
  niet in de database.

### Een makers-film in je eigen gegevens

Nu heeft een film in je account een sleutel: `m<TMDB-nummer>` of `m<tijdstempel>` (eigen film), en op de server
`film_id bigint not null`. Een makers-film krijgt:

- een eigen soort sleutel, `mk<uuid van het makers-item>`, die nooit botst met een TMDB-nummer of eigen film;
- op de server een nieuwe kolom `films.maker_id uuid null` (verwijst naar `makers_items.id`); `film_id` mag dan 0
  zijn. Een check zorgt dat een film óf TMDB, óf eigen, óf makers is;
- kijkbeurten verwijzen er gewoon naar met `film_key`; in lijsten staat het item met dezelfde sleutel.

Zo werken kijklijst, cijfers, kijkbeurten, dagboek, lijsten, de sync en 'Mijn gegevens downloaden' zonder
uitzondering. Je cijfer voor een makers-film is jouw gegeven, geen TMDB-gegeven.

### Koppelen aan TMDB (als de film later op TMDB komt)

Laurens vult `makers_items.tmdb_id` in en start de functie `koppel_makers_item(item, tmdb_id)` (security definer,
alleen voor `is_beheerder()`). In één transactie, voor iedereen die de film heeft:

1. **Nog geen TMDB-record van die film:** het record krijgt de TMDB-sleutel (`m<tmdb_id>`, `film_id`, `maker_id`
   leeg). De kijkbeurten (`film_key`) en de lijsten gaan mee naar de nieuwe sleutel.
2. **Wel al een TMDB-record** (je had hem ook via TMDB toegevoegd): samenvoegen. De kijkbeurten gaan naar het
   TMDB-record, het nieuwste cijfer wint, kijklijst/favoriet blijven als één van beide aan stond; het makers-record
   wordt zacht verwijderd (`deleted_at`).
3. De server zet `updated_at` op alles wat veranderde, dus **de gewone sync** brengt het naar elk toestel: geen
   aparte code in de app nodig, behalve dat de lokale opslag een sleutelwissel bij hetzelfde record-id aankan.
4. **Een toestel dat offline nog een oude wijziging heeft** (sleutel `mk…`): `sync_films` op de server herkent een
   gekoppeld makers-item en schrijft die wijziging naar het TMDB-record in plaats van de oude sleutel terug te zetten.
5. Het makers-item blijft bestaan met `tmdb_id`, zodat oude links in de app naar het TMDB-filmscherm gaan.

Testen: pgTAP met twee accounts (wel/geen TMDB-record, offline wijziging erna), en de rooktest met een backup waarin
een makers-film staat.

**Trekt een maker zijn toestemming in:** het item gaat offline. Wie hem al beoordeelde, houdt hem als eigen film
(alleen de titel), zodat niemand cijfers of kijkbeurten kwijtraakt.

## In de app

> Bijgewerkt 22 december 2026: de oude Ontdek met planken (`shelves/`) is weggehaald. Wat hieronder over planken in de app staat, geldt niet meer; zie [plan-nieuw-ontdek.md](plan-nieuw-ontdek.md).

- `features/ontdek`: de bron `curated` leest `ontdek_planken` +
  `ontdek_items`. Een makers-item krijgt een eigen kaart (plaatje, titel, maker) en een eigen scherm (beschrijving,
  knop naar de site van de maker, kijklijst en cijfer). De link opent buiten de app.
- **De automatische plank in NL verdwijnt vanzelf**: zodra er minstens één gepubliceerde NL-plank in de database
  staat, toont de app de automatische plank in NL niet meer. Geen handwerk, geen nieuwe app-versie nodig.
- In de VS blijft `shelves/us.js` zoals hij is.
- De uitleg voor makers ('Nieuw talent' op Ontdek) zegt sinds versie 10.38 precies dit: afbeelding, korte
  beschrijving, link, kijklijst en cijfer, schriftelijke toestemming. Geen trailer, geen meldingen of cijfers voor
  makers (die waren eerder beloofd, maar zijn niet gepland).
- Later eventueel: een beheerpagina in de app (alleen zichtbaar én alleen werkend voor `is_beheerder()`).

## Kaartjesknop (geparkeerd, 11 december)

**Geparkeerd door Laurens (11 december).** De code blijft staan, de vlag `flags.kaartjes` blijft uit. Zolang de vlag
uit staat doet de code niets: geen knop en ook geen ophalen van de bioscooplijst (`laadBioscoop` stopt meteen).

**Weer oppakken (zo gaat het snel):**
1. Laurens kiest de linkvorm: (a), (b) of (c) hieronder (advies: (b), klopt altijd).
2. Pas alleen `SITES` in `src/features/film/kaartjes.js` aan (één regel per regio) en de test `test/kaartjes.test.js`.
3. Controleer de links met een handvol films die nu draaien, zet `flags.kaartjes` aan, hoog `VERSION` op.
4. Teksten staan al klaar (`film.inBioscoop`, `film.kaartjes`, `film.kaartjesBron`, nl + en); pas `kaartjesBron`
   aan als de link geen Filmladder-filmpagina meer is.

**Wat:** een knop 'Kaartjes en tijden' op het filmscherm, alleen als de film **nu in de bioscoop draait in jouw
regio**. Hij opent een overzicht van bioscooptijden op een andere site. Geen verdienlink, geen affiliate.

**Wanneer tonen:** als de film in TMDB's lijst 'nu in de bioscoop' voor jouw regio staat (`/movie/now_playing`,
`region=NL`). Die lijst haalt de app hooguit één keer per dag op (een paar pagina's, alleen de nummers), met
ophaaldatum, dus binnen de 6-maandenregel. Deze route mag al via onze server-functie `tmdb`: **geen nieuwe deploy**.

**Welke site (voorstel):**
- **Nederland: Filmladder** (filmladder.nl). Onafhankelijk overzicht van speeltijden in heel Nederland, ook van veel
  filmhuizen, met per film een pagina met de bioscopen. Nog uit te zoeken vóór het bouwen: hoe we betrouwbaar op de
  juiste filmpagina landen (hun adressen bevatten titel en jaar; anders hun zoekpagina met de titel).
- Terugval als dat niet betrouwbaar lukt: een zoekopdracht "‹titel› bioscoop" bij een zoekmachine. Werkt altijd,
  maar stuurt mensen naar die zoekmachine.
- **VS** (`flags.regioUS`): later kiezen; tot dan geen knop in de VS.

**Gebouwd (11 december, met akkoord), maar de vlag staat uit** (`flags.kaartjes`, `features/film/kaartjes.js`): de
lijst 'nu in de bioscoop' (1× per dag, 100 films in NL) en de knop werken. **Probleem:** Filmladder heeft geen zoekadres,
en het adres `filmladder.nl/film/<engelse-titel>-<jaar>` klopte in een proef met 12 films die nu draaien maar 7 keer.
3 keer een foutpagina (Filmladder gebruikt bijv. 'ramayana-2026' of 'disney-s-hexed-nl-2026'), en 1 keer een **andere
film** ('scene-2026'). Keuzes voor Laurens:
- (a) toch het filmadres (vaak goed, soms fout of een andere film);
- (b) Filmladders lijst van alle films die nu draaien (`filmladder.nl/films`): klopt altijd, maar je zoekt de film zelf;
- (c) een zoekopdracht bij DuckDuckGo ('filmladder ‹titel› ‹jaar›'): de juiste Filmladder-pagina staat bijna altijd
  bovenaan, één tik extra, en DuckDuckGo volgt je niet.
De linkvorm staat op één plek (`SITES` in `kaartjes.js`); daarna de vlag aan.

**Wanneer bouwen (oorspronkelijk voorstel):** als kleine losse stap (±1–2 uur) direct na de afronding van fase 1, vóór fase 2: hij
hangt niet af van accounts of nieuwe tabellen. Filmhuizen als eigen onderdeel (programma's, eigen planken) blijven
in fase 3.

**Privacy en geld:** de app stuurt zelf niets; pas als je op de knop tikt, opent de site met alleen de titel in het
adres. Wij verdienen er niets aan. Verkoopt die site zelf kaartjes, dan is dat hun zaak, niet onze inkomsten.
