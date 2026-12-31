# core/gedeeld (fase 2)

Gegevens die je **met anderen deelt**: profielen, vriendschappen, activiteit van vrienden, reviews van anderen,
chat 1-op-1 en groepen, 'typt…' en gelezen-status. (Tot stap N5 van fase-2-voorbereiding heette deze map `core/realtime`; maar het meeste hiervan
is niet live, dus die naam klopte niet.)

## Twee soorten

| | Ophalen | Live |
| --- | --- | --- |
| Wat | Profielen, vriendschappen (verzoeken), activiteit, reviews van anderen, groepsleden | Alleen chatberichten en 'typt…' |
| Hoe | Online-first: ophalen bij het openen van een scherm (Supabase-tabellen met RLS of `security definer`-functies), hooguit een kleine leescache | Supabase Realtime **Broadcast**: de serverfuncties zelf (`stuur`, `gelezen`, `verwijder_bericht`, verbergen) sturen met `realtime.send` (via `intern.sein`) een seintje zonder tekst naar het privé kanaal van elk lid, met RLS op `realtime.messages`; de app haalt het bericht daarna op (`live.js`) |
| Verbinding | Geen vaste verbinding | **Eén kanaal per gebruiker** (niet per chat), alleen zolang de app voorop staat: aan/uit via `core/levensloop.js` (`opVoorgrond`/`opAchtergrond`). Op de achtergrond nemen pushmeldingen het over |
| Offline | Laatst opgehaalde stand tonen (leescache), met 'geen internet' | Een bericht dat nog niet verstuurd is, blijft zichtbaar als 'wordt verstuurd' en gaat mee zodra het internet terugkomt (`opOnline`), ook als je de app intussen sloot |

Waarom zo zuinig met live: gelijktijdige verbindingen zijn de eerste limiet (Supabase Free 200, Pro 10.000; berichten
per seconde 100 / 2.500). Zie `docs/plan-fase2.md` ('Ontwerp').

## Afspraken

- **Nooit mengen met `core/store`.** `core/store` = je eigen gegevens (offline-first, sync); hier staan geen eigen
  films, cijfers of lijsten, en `core/store` kent geen vrienden-, chat- of groepstabellen. `core/gedeeld` importeert
  `core/store` niet (en andersom; `npm run regels` bewaakt die kant al).
- **Berichten:** het id maakt de app (`crypto.randomUUID()`), zodat opnieuw versturen na een storing geen dubbel
  bericht geeft. De tijd en de volgorde bepaalt de server (`created_at` van de database, niet de klok van het toestel).
- **Toegang altijd in de database** (RLS, ook blokkades), nooit alleen in de app. Limieten tegen spam ook daar.
- Features (`vrienden`, `chat`, `groepen`, `profiel`) praten alleen via hun eigen `logic.js` met deze laag;
  Supabase zelf alleen in `core/`.

## Wat er al is

- `naam.js`: regels voor gebruikersnaam, weergavenaam, bio en code (puur, getest). Je vorige gebruikersnaam blijft op de server nog 30 dagen van jou (migratie 51).
- `rpc.js`: gedeelde hulp: een aanroep veilig doen en fouten omzetten in vaste soorten (`{ok}` of `{fout}`).
- `vrienden.js`: vriendschappen en blokkades (blok S2): lijst, zoeken, verzoek op naam of code, accepteren,
  verwijderen, blokkeren. Per account; je vrienden blijven ook op het toestel (`bewaard.js`); anderen alleen als gebruikersnaam + weergavenaam.
  Naar mensen zoeken kan hooguit 300 keer per dag; iemand toevoegen met een code kan daarna nog gewoon (migratie 51).
- `anderen.js`: het profiel van een ander (blok S3): profiel, films (per pagina tot een lege pagina) en lijsten,
  precies zoals de server ze geeft (die beslist wat je mag zien). Bij een lijst staat in `volg` welke volgorde de maker koos (migratie 52).
- `activiteit.js`: activiteit van vrienden (blok S5): kijkbeurten, kijklijst en nieuwe lijsten, per pagina.
- `reviews.js`: openbare reviews van anderen onder een film (blok S4), per pagina, vrienden apart van anderen. Je
  eigen review openbaar maken gaat níet hier: dat is een veld (`openbaar`) van je kijkbeurt in `core/store`.
- `profiel.js`: je eigen profiel ophalen, maken en wijzigen (blok S1). In het geheugen, per account; op het toestel blijft
  alleen hoe je heet (`bewaard.js`), zodat de app dat ook zonder internet weet. `opProfiel(fn)` seint als er iets aan
  verandert. De server-logica staat in het schema `intern` (migratie 8), zie `docs/ontwerp-fase2.md`.
- `chat.js`: chat 1-op-1 (blok S7): gesprekken, berichten per pagina (terugbladeren en bijwerken), versturen met een
  eigen id (zelfde id nog eens = nooit dubbel), gelezen, verwijderen en je eigen berichten voor de download.
- `groepen.js`: groepen (blok S8a, migratie 24; op beide projecten, vlag uit): maken, leden, zaal, activiteit, dempen, verlaten.
  Een groep is een gesprek van soort `groep`; berichten gaan via `chat.js`.
- `ontdek.js`: makers, filmhuizen en programma voor Ontdek (migratie 25 en 26; op beide projecten, vlag uit), in één keer.
  Voor iedereen hetzelfde; met een leescache op het toestel (`kb-ontdek`, hooguit 30 dagen).
- `moderatie.js`: melden (blok S6), je eigen meldingen voor de download, 'ben ik geschorst', door de beheerder verborgen
  TMDB-reviews, en voor beheerders de open meldingen, `handelAf` en `hefSchorsingOp`. `seinBeheerder` roept de Edge
  Function `meldingen-mail` aan (mail zonder inhoud).
- `quiz.js`: de filmquiz van de week (migratie 38 tot en met 41): hoe de week ervoor staat, je opgeven, een vraag ophalen, je
  antwoord sturen, de uitkomst, en de kaartjes van de winnaar. Alleen in het geheugen, per account. De klok van de server
  beslist; een verzoek tijdens het spelen dat blijft hangen, wordt na een paar seconden afgebroken en opnieuw gedaan. De
  quizgroep zelf is een gesprek van soort `quiz` en het gesprek met Fillem een van soort `fillem`: die gaan via `chat.js`.
- `quizbeheer.js`: hetzelfde voor de beheerder: de weken, films en vragen klaarzetten, nakijken, uitsluiten en de kaartjes sturen.
- `bewaard.js`: wat er per account op het toestel blijft, hooguit 30 dagen: berichten die nog niet verstuurd zijn (met aan wie), en de laatst bekende
  vrienden, gesprekken en activiteiten. Die lijsten gelden nooit als vers. Weg bij uitloggen.
- `live.js`: het enige live kanaal: privé `gebruiker:<id>`, alleen zolang de app voorop staat. Er komen alleen
  seintjes binnen (`{soort, gesprek, volgnr}`, nooit tekst); de app haalt daarna zelf op wat nieuw is. Het seintje `vriend` heeft geen gesprek: iemand
  vroeg je als vriend of zei ja (migratie 51). Er staat niet in wie; de app haalt dan je vrienden opnieuw op.
