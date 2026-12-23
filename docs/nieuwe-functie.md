# Nieuwe functie toevoegen

Stappenplan voor een nieuwe feature in de basis. Volg het van boven naar beneden; voorbeeld-feature: `quiz`.
Gecontroleerd met een proef (stap 9, 9 december 2026): een lege feature volgens alleen dit document bouwt, slaagt voor alle controles en opent als sheet.

## 1. Vlag

Zet in `src/flags.js` een vlag, standaard `false`, met een korte uitleg erachter (komt hij onderaan, zet dan een komma achter de regel erboven):

```js
quiz: false,        // genrequizzen (later)
```

Commercieel (advertenties, betaalde functies, sponsoring)? Dan niet bouwen: eerst Laurens vragen (zie CLAUDE.md).

## 2. Map en bestanden

Maak `src/features/quiz/` met:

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
// Feature quiz: genrequizzen (sheet 'quiz'). Staat uit met flags.quiz.
import { flags } from '../../flags.js';
import { registerSheet, registerRoute } from '../../core/router.js';
import { registerActions } from '../../core/actions.js';
import { show } from '../../core/sheets.js';
import { addTexts } from '../../core/i18n/index.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { drawQuiz } from './screen.js';

addTexts('nl', nl, 'quiz'); addTexts('en', en, 'quiz');   // teksten heten daarna t('quiz.sleutel')
registerSheet('quiz', drawQuiz);                            // drawQuiz(desc): zie screen.js hieronder
registerRoute('quiz', () => { if (flags.quiz) show({ k: 'quiz' }) });
registerActions({ quizstart: () => { if (flags.quiz) show({ k: 'quiz' }) } });   // knop: <button data-act="quizstart">
```

- Een tab: `registerTab({ id: 'quiz', view: viewQuiz, order: 45, enabled: () => flags.quiz })` (`view` geeft HTML terug; `nav: false` = geen knop in de tabbalk).
- Knoppen met een waarde: `registerAttrs({ quizvraag: (knop, e, waarde) => … })` met `<button data-quizvraag="3">`.
- Elke naam (tab, sheet, route, actie) mag maar één keer bestaan: de router geeft anders een fout.
- Is er een account voor nodig? Op de website kun je ook rondkijken zonder. Zeg het er dan bij: `registerActions({ quizstart: … }, { account: 'cijfer' })`, of bij een tab of venster `account: 'profiel'` (welke woorden er zijn staat in `features/bezoek/nl.json` onder `kop`). De vraag om in te loggen komt dan vanzelf. Is een knop voor iedereen, zet zijn naam dan in `VRIJ` in `test/bezoek.test.js`: die test faalt zolang je niet gekozen hebt.

En `screen.js` (let op de import van `openSheet`: zonder die regel faalt `npm run check` met 'NIET GEDECLAREERD'):

```js
// Quiz: het scherm.
import { openSheet } from '../../core/sheets.js';
import { t } from '../../core/i18n/index.js';
import { quizStand } from './logic.js';

export function drawQuiz(desc) {
  const s = quizStand();
  openSheet(`<h3>${t('quiz.titel')}</h3><p>${t('quiz.vragen', { n: s.n })}</p>`);
}
```

Meld de feature aan met één regel in `src/features/index.js`:

```js
import './quiz/index.js';
```

## 4. Teksten

- Alle zichtbare tekst en (aria-)labels via `t('quiz.sleutel')`, in `nl.json` én `en.json`.
- Meervoud: geef `{n}` mee en schrijf `{ "one": "1 vraag", "other": "{n} vragen" }`.
- Variabelen: `t('quiz.score', { n, totaal })` met `"{n} van {totaal} goed"`.
- Datums en getallen via `src/core/format.js`; een moment in woorden via `fmtMoment` (in een zin) of `fmtKort` (in een lijst) uit `core/i18n` (volgen de app-taal).
- Land in een zin: `inLand()` ('in Nederland').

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
- Trilling/geluid/animatie: `feedback('quiz-goed')` en de naam toevoegen in `core/feedback/config.js` (de test eist dat beide bestaan).

## 6. Tests

- Zet pure functies (zonder DOM) in een eigen bestand, bijv. `src/features/quiz/score.js`, en test ze in `test/quiz.test.js` met `node:test`.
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

Zelf bekijken terwijl de vlag nog uit staat: zet hem tijdelijk op `true`, start `npm run dev` en typ in de console van de browser `__kb.navigate('quiz')` (`window.__kb` bestaat alleen tijdens het bouwen). Zet de vlag daarna terug.

Daarna:

- Zichtbare wijziging: `VERSION` in `src/app.config.js` ophogen.
- Grote wijziging: rooktest draaien (`tools/rooktest/README.md`), nl en `--taal=en`.
- `docs/ARCHITECTURE.md`: een regel in de tabel met features.
- Commit met een Nederlandse beschrijving.
