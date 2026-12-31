# Nieuwe functie toevoegen

Stappenplan voor een nieuwe feature in de basis. Volg het van boven naar beneden; voorbeeld-feature: `weetjes` (die bestaat niet echt).
Gecontroleerd met een proef (stap 9, 9 december 2026): een lege feature volgens alleen dit document bouwt, slaagt voor alle controles en opent als sheet.

## 1. Vlag

Zet in `src/flags.js` een vlag, standaard `false`, met een korte uitleg erachter (komt hij onderaan, zet dan een komma achter de regel erboven):

```js
weetjes: false,     // weetjes over films (voorbeeld)
```

Commercieel (advertenties, betaalde functies, sponsoring)? Dan niet bouwen: eerst Laurens vragen (zie CLAUDE.md).

## 2. Map en bestanden

Maak `src/features/weetjes/` met:

| Bestand | Inhoud |
| --- | --- |
| `index.js` | Aanmelden: teksten, tab/sheet/route, acties. Geen logica. |
| `logic.js` | Gegevens lezen/opslaan en berekenen, via `src/core/` (store, tmdb, cache). |
| `screen.js` | HTML maken met `t()` en componenten uit `src/ui/`; een sheet tonen met `openSheet(html)` uit `core/sheets.js`. Nooit ophalen, opslaan of rekenen. |
| `actions.js` | (optioneel) klik-acties, als `index.js` anders te vol wordt. |
| `nl.json`, `en.json` | Alle teksten, met precies dezelfde sleutels. |
| `style.css` | (optioneel) alleen met variabelen uit `src/styles/tokens.css`; importeren in `index.js`. |

Max ~300 regels per bestand: splits anders op (bijv. `parts.js`).

## 3. index.js

```js
// Feature weetjes: weetjes over films (sheet 'weetjes'). Staat uit met flags.weetjes.
import { flags } from '../../flags.js';
import { registerSheet, registerRoute } from '../../core/router.js';
import { registerActions } from '../../core/actions.js';
import { show } from '../../core/sheets.js';
import { addTexts } from '../../core/i18n/index.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { drawWeetjes } from './screen.js';

addTexts('nl', nl, 'weetjes'); addTexts('en', en, 'weetjes');   // teksten heten daarna t('weetjes.sleutel')
registerSheet('weetjes', drawWeetjes);                            // drawWeetjes(desc): zie screen.js hieronder
registerRoute('weetjes', () => { if (flags.weetjes) show({ k: 'weetjes' }) });
registerActions({ openWeetjes: () => { if (flags.weetjes) show({ k: 'weetjes' }) } });   // knop: <button data-act="openWeetjes">
```

- Een tab: `registerTab({ id: 'weetjes', view: viewWeetjes, order: 45, enabled: () => flags.weetjes })` (`view` geeft HTML terug; `nav: false` = wel een pagina, maar geen knop in de tabbalk; geeft `enabled` onwaar, dan is er geen knop en geen adres).
- Knoppen met een waarde: `registerAttrs({ weetje: (knop, e, waarde) => … })` met `<button data-weetje="3">`.
- Elke naam (tab, sheet, route, actie) mag maar één keer bestaan: de router geeft anders een fout.
- Is er een account voor nodig? Op de website kun je ook rondkijken zonder. Zeg het er dan bij: `registerActions({ openWeetjes: … }, { account: 'cijfer' })`, of bij een tab of venster `account: 'profiel'` (welke woorden er zijn staat in `features/bezoek/nl.json` onder `kop`). De vraag om in te loggen komt dan vanzelf. Is een knop voor iedereen, zet zijn naam dan in `VRIJ` in `test/bezoek.test.js`: die test faalt zolang je niet gekozen hebt.

En `screen.js` (let op de import van `openSheet`: zonder die regel faalt `npm run check` met 'NIET GEDECLAREERD'):

```js
// Weetjes: het scherm.
import { openSheet } from '../../core/sheets.js';
import { t } from '../../core/i18n/index.js';
import { weetjesStand } from './logic.js';

export function drawWeetjes(desc) {
  const s = weetjesStand();
  openSheet(`<h3>${t('weetjes.titel')}</h3><p>${t('weetjes.aantal', { n: s.n })}</p>`);
}
```

Meld de feature aan met één regel in `src/features/index.js`:

```js
import './weetjes/index.js';
```

## 4. Teksten

- Alle zichtbare tekst en (aria-)labels via `t('weetjes.sleutel')`, in `nl.json` én `en.json`.
- Meervoud: geef `{n}` mee en schrijf `{ "one": "1 weetje", "other": "{n} weetjes" }`.
- Variabelen: `t('weetjes.gelezen', { n, totaal })` met `"{n} van {totaal} gelezen"`.
- Datums en getallen via `src/core/format.js`; een moment in woorden via `fmtMoment` (in een zin) of `fmtKort` (in een lijst) uit `core/i18n` (volgen de app-taal).
- Land in een zin: `inLand()` ('in Nederland').

## Bewegingen

Verandert er iets op je scherm (een knop, een keuze, een getal, een lijst die opengaat)? Neem dan de bewegingen van de app mee: [stijl.md](stijl.md#bewegingen), 'Bij iets nieuws'. Ze staan klaar in `src/ui/beweeg/`. De meeste werken zo:

```js
const erna = onthoudTeken(knop);   // vóór het tekenen: onthoud wat er staat
zetHtml(vak, nieuweHtml);          // teken gewoon het nieuwe
erna(nieuweKnop);                  // laat het oude in het nieuwe overgaan
```

## 5. Gegevens

| Soort | Waar | Regels |
| --- | --- | --- |
| Eigen gegevens (worden gesynchroniseerd) | `core/store` | Een nieuwe soort record (nieuwe store) vraagt een schemawijziging: eerst Laurens vragen. Nieuwe id's met `crypto.randomUUID()`. |
| Gedeelde gegevens (vrienden, chat) | `core/gedeeld` (fase 2) | Nooit mengen met `core/store`. |
| TMDB | `core/tmdb/client.js` (`tmdb()`), `core/tmdb/meta.js` (`want()`, `META`) | Bewaar je TMDB-gegevens, geef ze een ophaaldatum `at`; in localStorage onder `kb-t-…` (zie `core/tmdb/bewaar.js`, 6-maandenregel). |
| Kleine toestel-instellingen of caches | `core/cache.js` | Geen eigen gegevens. |

- `localStorage`, `indexedDB` en `fetch` alleen in `src/core/` (`npm run regels` controleert dat).
- Supabase nooit zelf importeren: `@supabase/…` staat alleen in `src/core/auth/`, de rest gaat via core (bijv. `supabase()` uit `core/auth/index.js`). Ook dat controleert `npm run regels`.
- Nieuwe persoonsgegevens? Zeg het, zodat `privacy.html` wordt bijgewerkt.
- Trilling/geluid/animatie: `feedback('weetje-bewaard')` en de naam toevoegen in `core/feedback/config.js` (de test eist dat beide bestaan).

### Een veld erbij bij eigen gegevens

Er lopen altijd oude en nieuwe versies van de app door elkaar: iemand werkt zijn telefoon pas weken later bij. Een oude app mag dan nooit leegmaken wat een nieuwe invulde.

- **Hoeft de database er niets mee?** Zet het veld dan gewoon op het record. Het gaat vanzelf mee in het vak `extra`, zonder migratie.
- **Wordt het een kolom?** Eerst de migratie op de server, dan pas de app. En:
  1. De kolom heet precies zoals het veld in de app. Een oude app stuurt een veld dat hij niet kent namelijk onder zijn eigen naam terug (`naarServer` in `core/store/servervorm.js`).
  2. Mist de naam in wat de app stuurt, dan laat de functie `sync_<tabel>` staan wat er stond. Voorbeeld: `openbaar` in `sync_kijkbeurten`. Mag het veld ook leeg zijn, kijk dan of de naam er staat (`rij ? 'veld'`), want met `coalesce` kan een nieuwe app hem niet meer leegmaken.
  3. Een kolom die niet leeg mag zijn, krijgt een standaardwaarde, ook in de functie.
  4. Zet in `supabase/tests/database/` een test met een rij zoals een oude app hem stuurt: zonder het nieuwe veld.
- **Een veld bij één film in een lijst, of bij één favoriete maker?** Zet het in het vak `eigen` (`{ id, at, eigen: { noot: '…' } }`). Alleen dat vak blijft bewaard als een oude app de lijst aanpast.
- **De database op het toestel** (`DB_VERSIE` in `core/store/schema.js`) mag alleen omhoog om iets toe te voegen, nooit om iets weg te halen of te veranderen. De website kan teruggezet worden naar een oudere versie, en die moet er dan nog mee verder kunnen.

## 6. Tests

- Zet pure functies (zonder DOM) in een eigen bestand, bijv. `src/features/weetjes/kies.js`, en test ze in `test/weetjes.test.js` met `node:test`.
- Importeer in tests geen `logic.js` die `core/shell.js` of `core/sheets.js` laadt: die hebben `document` nodig en falen in Node.
- Opslag testen: `fake-indexeddb/auto` en een nep-`localStorage` (zie `test/archief.test.js`).

## 7. Controleren

```sh
npm run check   # niet-gedeclareerde variabelen
npm test        # alle tests
npm run regels  # architectuurregels
npm run build   # bouwt de app
```

De hook draait `check`, `test` en `regels` vanzelf na elke bewerking in `src/`, `test/` of `tools/`.

Zelf bekijken terwijl de vlag nog uit staat: zet hem tijdelijk op `true`, start `npm run dev` en typ in de console van de browser `__kb.navigate('weetjes')` (`window.__kb` bestaat alleen tijdens het bouwen). Zet de vlag daarna terug.

Daarna:

- Zichtbare wijziging: `VERSION` in `src/app.config.js` ophogen.
- Grote wijziging: rooktest draaien (`tools/rooktest/README.md`), nl en `--taal=en`.
- `docs/ARCHITECTURE.md`: een regel in de tabel met features.
- Commit met een Nederlandse beschrijving.
