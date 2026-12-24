# De website online zetten

Voor Laurens. De code staat klaar; hier staat wat alleen jij kunt doen, op [dash.cloudflare.com](https://dash.cloudflare.com). Houd de volgorde aan: **eerst het slot, dan pas de app.** De testversie praat met het echte Supabase-project. Zonder slot kan iedereen die het adres raadt een account maken.

De namen van de knoppen komen uit de uitleg van Cloudflare van 23 december 2026. Ik heb ze niet zelf kunnen aanklikken. Ziet iets er anders uit, maak dan een foto en vraag het.

| Adres | Wat er staat | Waar het vandaan komt |
| --- | --- | --- |
| `test.fillem.nl` | De app, achter het slot | `wrangler.jsonc`, branch `fase1` |
| `fillem.nl` | 'Fillem komt eraan', tot de lancering | `website/komt-eraan/`, branch `fase1` |
| `fillem.nl` na de lancering | De app, zonder slot | `website/live/`, branch `main` |
| `www.fillem.nl` | Stuurt door naar `fillem.nl` | Een regel bij Cloudflare |

## 1. De code naar GitHub

Push `fase1`. Cloudflare haalt de code daar vandaan.

## 2. De oude regels van Squarespace weg

**fillem.nl → DNS → Records.** Haal deze zes weg met **Edit → Delete**:

- vier keer type `A` met de naam `fillem.nl`
- `CNAME` met de naam `www`
- `CNAME` met de naam `_domainconnect`

Laat alle regels met `MX` en `TXT` staan: die zijn voor hallo@fillem.nl.

## 3. Het slot

1. Open **Zero Trust**. De eerste keer kies je een teamnaam (bijvoorbeeld `fillem`) en het gratis pakket. Cloudflare vraagt je betaalgegevens, maar het gratis pakket kost niets.
2. **Integrations → Identity providers → Add new identity provider → One-time PIN.** Dan log je in met een code per mail.
3. **Access controls → Applications → Create new application → Self-hosted and private → Add public hostname.** Vul in: subdomein `test`, domein `fillem.nl`. Het pad blijft leeg, want het slot moet op alles zitten.
4. Maak de regel wie erin mag: **Action** `Allow`, **Include** `Emails`, en daarachter alleen jouw e-mailadres. Kies niet voor `Login Methods` of `Everyone`: dan komt iedereen erin.
5. **Session Duration:** `1 month`. Dan hoef je maar één keer per maand een code in te vullen.

Open nu `https://test.fillem.nl`. Er is nog geen app, dus zie je een foutmelding. Dat hoort zo.

## 4. De testversie

**Workers & Pages → Create application → GitHub.** Geef Cloudflare alleen toegang tot deze ene repository, en vul in:

| Veld | Waarde |
| --- | --- |
| Naam | `fillem-test` |
| Git branch | `fase1` |
| Build command | `npm run website` |
| Deploy command | `npx wrangler deploy` |

**Zet Enable Preview builds hier al uit.** De branch kun je op deze pagina niet kiezen (gezien op 24 december 2026): de eerste bouw pakt `main`, een oude versie van de app, en die mag niet online. Klik dus na **Deploy** meteen op **Cancel build**. Zet daarna bij **Settings → Build** de branch op `fase1`, en push iets.

`npm run website` draait eerst alle tests en regels, en bouwt dan de app met Fillem's Cinema erbij (`tools/website.mjs`). Gaat er iets mis, dan komt de nieuwe versie er niet op.

**Let op: 'Retry build' bouwt altijd de branch van die oude bouw**, ook als je de branch daarna verandert. Koos je eerst per ongeluk `main`, verander dan de branch bij **Settings → Build** en push iets naar `fase1`. Kijk na het bewaren of alles er echt staat: verander je de naam tegelijk met de rest, dan bewaart Cloudflare alleen de naam (gezien op 24 december 2026).

**Controleer meteen het slot:** open `https://test.fillem.nl` in een privévenster. Je moet het inlogscherm van Cloudflare zien, niet de app. Zie je de app wel, zet hem dan uit met **Settings → Domains & Routes** en vraag het.

## 5. 'Fillem komt eraan'

Nog een keer **Create application → GitHub**, met dezelfde repository:

| Veld | Waarde |
| --- | --- |
| Naam | `fillem` |
| Git branch | `fase1` |
| Root directory (onder **Advanced settings**, heet daar **Path**) | `website/komt-eraan` |
| Build command | leeg laten |
| Deploy command | `npx wrangler deploy` |

Ook hier **Enable Preview builds** uit, de eerste bouw stoppen en de branch op `fase1` zetten.

## 6. www

1. **DNS → Records → Add record:** type `AAAA`, naam `www`, adres `100::`, met het oranje wolkje aan. Dat adres bestaat niet echt; het zorgt er alleen voor dat Cloudflare het verzoek krijgt.
2. **Rules → Overview → Create rule → Redirect Rule.** Kies **Wildcard pattern**, met **Request URL** `http*://www.fillem.nl/*`, **Target URL** `https://fillem.nl/${2}`, **Status code** `301`, en **Preserve query string** aan. Dan **Deploy**. Cloudflare waarschuwt dat de regel misschien niet werkt; kies **Ignore and deploy rule anyway**. (Met `https://www.*` krijgt wie `http://www.fillem.nl` intikt een foutmelding.)

## 7. Nakijken

- [ ] `test.fillem.nl` op je laptop: eerst het slot, dan de welkomstpagina van Fillem, en na het inloggen je eigen films.
- [ ] Hetzelfde op je telefoon. Zet hem ook op je beginscherm. (Dit geldt tot de app in de App Store staat. Daarna zie je op een telefoon [alleen de knop](#op-een-telefoon-alleen-de-app).)
- [ ] Zoek een film. Lukt dat niet, dan staat de functie `tmdb` nog niet opnieuw online (die moet het nieuwe adres kennen).
- [ ] Iemand anders ziet op `test.fillem.nl` alleen het slot.
- [ ] `fillem.nl` toont 'Fillem komt eraan', en `www.fillem.nl` ook.
- [ ] **Web Analytics** staat uit bij Cloudflare. Onze beveiligingsregels houden die teller ook tegen, maar uit is beter: het privacybeleid belooft geen tracking.
- [ ] Een mail aan hallo@fillem.nl komt nog aan.

## Goed om te weten

- **Bijwerken gaat vanzelf:** elke push naar `fase1` zet een nieuwe testversie klaar. In de app zie je dan 'Er is een nieuwe versie'.
- **Is het slot na een maand verlopen**, dan merkt de testversie dat zelf en laat hij het slot weer zien. Je films blijven staan.
- **Gratis:** 3.000 minuten bouwen per maand en 20.000 bestanden per site. We gebruiken er ongeveer tweehonderd.

## De lancering (stap 7, later)

Pas doen als alles in stap 7 van het [plan](../docs/plan-website.md) is afgevinkt.

**Eerst in de code.** Dit doe ik, na jouw ja:

1. `vriendenDemo`, `ontdekDemo`, `devBackup` en `meten` uit, in `src/flags.js`. (De welkomstpagina staat al aan.)
2. `APP_LINK` wordt `https://fillem.nl` en `APP_STORE` krijgt de link naar de App Store, in `src/app.config.js`. Vanaf dan zie je op een telefoon alleen nog de knop daarheen. Gaat de website eerder live dan de app, dan zet ik `telefoonApp` zolang uit.
3. De gele plekken in `public/privacy.html` en `public/voorwaarden.html` invullen.
4. Alles naar `main` en pushen.

Met `RELEASE=website npm run regels` zie je wat er nog mist. Cloudflare draait die controle zelf ook, vóór elke nieuwe versie. Is er iets niet klaar, dan komt de app er niet op.

**Dan bij Cloudflare**, bij de site `fillem` → **Settings → Build**:

| Veld | Was | Wordt |
| --- | --- | --- |
| Git branch | `fase1` | `main` |
| Root directory | `website/komt-eraan` | leeg |
| Build command | leeg | `npm run website:live` |
| Deploy command | `npx wrangler deploy` | `npx wrangler deploy --config website/live/wrangler.jsonc` |

**Daarna nakijken:**

- [ ] `fillem.nl` toont de welkomstpagina, ook in een privévenster.
- [ ] Inloggen, een film zoeken en een cijfer geven werkt.
- [ ] Op een iPhone zie je op `fillem.nl` alleen de knop 'Download in de App Store', en die opent Fillem in de App Store. `fillem.nl/privacy` is daar nog wel te lezen.
- [ ] Op een iPad zie je gewoon de website. Dit is nog nooit op een echte iPad geprobeerd.
- [ ] De support-URL in App Store Connect is `https://fillem.nl/privacy`. Apple wil daar zien hoe je ons bereikt, en op een telefoon staat op `fillem.nl` alleen de knop.
- [ ] `test.fillem.nl` vraagt nog steeds om het slot.
- [ ] De noodknop hieronder werkt: één keer aan en weer uit.

## Op een telefoon: alleen de app

Zodra de link naar de App Store in de code staat, zie je op een telefoon niet meer de website, maar alleen een knop om de app te downloaden. Dat geldt ook voor `test.fillem.nl`. Op een tablet en een laptop blijft alles hetzelfde. Meer uitleg staat in het [plan](../docs/plan-website.md#op-een-telefoon-alleen-de-app).

**Toch de website op telefoons?** Voer dit uit bij Supabase, in het echte project, bij **SQL Editor**:

```sql
insert into public.app_vlaggen (naam, aan, waarde) values ('telefoonApp', false, null)
on conflict (naam) do update set aan = excluded.aan, waarde = excluded.waarde;
```

Wie de knop al zag, krijgt de website bij het volgende bezoek vanzelf. Met `true` in plaats van `false` komt de knop terug.

## De noodknop

Voor als er iets goed mis is, bijvoorbeeld als films kwijtraken. De website laat dan alleen nog 'Fillem is even dicht' zien. De app start niet, dus er kan ook niets meer stuk. Ieders films blijven staan. De iPhone-app heeft een eigen noodknop: zie hieronder.

**Aan:** ga naar Supabase, open het echte project (`kijkboek`), kies **SQL Editor** en voer uit:

```sql
insert into public.app_vlaggen (naam, aan) values ('websiteDicht', true)
on conflict (naam) do update set aan = excluded.aan;
```

**Uit, na een reparatie.** Zet eerst de goede versie online. Hij staat er als hij bij Cloudflare bovenaan staat bij **Deployments**. Dan pas gaat de knop uit, met het versienummer van die goede versie erbij (`VERSION` in `src/app.config.js`):

```sql
insert into public.app_vlaggen (naam, aan, waarde) values ('websiteDicht', false, '13.30')
on conflict (naam) do update set aan = excluded.aan, waarde = excluded.waarde;
```

Vergeet dat nummer niet. Een browser bewaart de website, zodat hij ook zonder internet opent. Wie pas later terugkomt, krijgt daardoor eerst nog één keer de kapotte versie. Met het nummer erbij merkt die versie dat hij te oud is, en haalt hij meteen de nieuwe op. Was er niets te repareren (je probeerde de knop alleen), dan mag `waarde` `null` zijn.

- Wie de website opent, ziet het meteen. Staat hij al ergens open, dan merkt dat tabblad het binnen ongeveer tien minuten, of anders zodra je er weer naartoe gaat. Ben je net aan het typen, dan wacht hij tot je even stopt.
- Gaat hij weer uit, dan opent de app vanzelf bij het volgende bezoek. Een tabblad dat nog dicht staat, merkt het ook binnen ongeveer tien minuten.
- Het geldt voor `test.fillem.nl` ook, want die praat met hetzelfde project.

### Voor de iPhone-app

De iPhone-app heeft zijn eigen knop: `appDicht`. Gebruik hem alleen als een versie echt films kwijtmaakt. Wie die versie heeft, kan er dan niet meer in tot hij de app heeft bijgewerkt, en een nieuwe versie moet eerst langs de controle van Apple. Dat duurt meestal een dag.

```sql
insert into public.app_vlaggen (naam, aan, waarde) values ('appDicht', true, '14.2')
on conflict (naam) do update set aan = excluded.aan, waarde = excluded.waarde;
```

| `aan` | `waarde` | Wat er gebeurt |
| --- | --- | --- |
| `true` | `'14.2'` | Apps ouder dan 14.2 gaan dicht. Versie 14.2 en nieuwer merken er niets van. |
| `true` | `null` | Alle iPhone-apps gaan dicht. |
| `false` | `null` | Weer open. |

Wie de app dan opent, leest dat hij hem moet bijwerken in de App Store, en dat zijn films gewoon bewaard zijn. Zodra de app nieuw genoeg is, gaat hij vanzelf weer open.

### Alleen vragen om bij te werken

Is een oude app niet gevaarlijk, maar werkt er iets niet meer goed in? Gebruik dan `min_versie`:

```sql
insert into public.app_vlaggen (naam, aan, waarde) values ('min_versie', true, '14.2')
on conflict (naam) do update set aan = excluded.aan, waarde = excluded.waarde;
```

In apps ouder dan 14.2 staat dan bovenaan een balk 'Werk de app bij'. De app blijft gewoon werken, en je kunt de balk wegklikken. De knop naar de App Store staat erin zodra `APP_STORE` is ingevuld.

## Een functie aan- of uitzetten zonder nieuwe versie

Elke vlag uit `src/flags.js` kan ook op afstand aan of uit. Dat geldt voor de website én voor de iPhone-app, vanaf de volgende keer dat iemand Fillem opent. Zet er een versie bij:

```sql
insert into public.app_vlaggen (naam, aan, waarde) values ('chat', true, '14.0')
on conflict (naam) do update set aan = excluded.aan, waarde = excluded.waarde;
```

| `aan` | `waarde` | Wat er gebeurt |
| --- | --- | --- |
| `true` | `'14.0'` | Aan vanaf versie 14.0. In oudere apps verandert er niets. |
| `false` | `'14.1'` | Uit in elke versie vóór 14.1, bijvoorbeeld omdat er in 14.0 een fout zit. |
| `false` | `null` | Uit voor iedereen. |
| `true` | `null` | Aan voor iedereen, ook in oude apps. |

**Zet een nieuwe functie nooit aan zonder versie.** Op iemands iPhone kan nog een app van een half jaar oud staan. Die heeft alleen de onaffe code van toen, en doet dan ineens half mee.

## In welke volgorde iets nieuws online gaat

Komt er iets bij, dan altijd in deze volgorde: **eerst de database, dan de functies van Supabase, dan de website, en als laatste de app.** Wat later komt, heeft nodig wat eerder kwam. Andersom vraagt de website om iets dat er nog niet is.

Gaat er iets weg, dan is het precies andersom: eerst gebruikt geen enkele app het meer, en dan pas gaat het uit de database. Op iemands iPhone kan nog maanden een oude app staan. Daarom zet ik eerst `min_versie` hoger, en wachten we acht weken (zie [plan-website.md](../docs/plan-website.md)).

## Terug naar de vorige versie

Werkt een nieuwe versie niet goed? Dan kan de vorige terug zonder dat er code verandert:

**Workers & Pages → `fillem` → Deployments →** de drie puntjes achter een oudere versie **→ Rollback.** Je kunt terug naar een van de laatste honderd versies.

Dit zet alleen de website terug, niet de database. Is de database stuk of zijn er gegevens kwijt, gebruik dan [terugzetten.md](../docs/terugzetten.md). De volgende push zet er weer een nieuwe versie op, dus laat mij daarna meteen de fout oplossen.

## Bots

- **Nepaccounts:** maakt een bot massaal accounts, zet nieuwe accounts dan even uit. Dat kan bij Supabase: **Authentication → Sign In / Providers → Allow new users to sign up**. Wie al een account heeft, merkt niets. Nieuwe mensen zien 'Nieuwe accounts maken kan nu even niet'.
- **AI-bots:** kies bij Cloudflare **Security → Settings**, filter op **Bot traffic**, en zet bij **AI Crawler and Agent access policies** de regel **Training** op **Block**. Dit hoeft pas bij de openbare filmpagina's (stap 8): gegevens van TMDB mogen niet voor AI gebruikt worden.
