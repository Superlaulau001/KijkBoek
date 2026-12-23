# De website online zetten

Voor Laurens. De code staat klaar; hier staat wat alleen jij kunt doen, op [dash.cloudflare.com](https://dash.cloudflare.com). Houd de volgorde aan: **eerst het slot, dan pas de app.** De testversie praat met het echte Supabase-project. Zonder slot kan iedereen die het adres raadt een account maken.

De namen van de knoppen komen uit de uitleg van Cloudflare van 23 december 2026. Ik heb ze niet zelf kunnen aanklikken. Ziet iets er anders uit, maak dan een foto en vraag het.

| Adres | Wat er staat | Waar het vandaan komt |
| --- | --- | --- |
| `test.fillem.nl` | De app, achter het slot | `wrangler.jsonc`, branch `fase1` |
| `fillem.nl` | 'Fillem komt eraan', tot de lancering | `website/komt-eraan/`, branch `fase1` |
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

**Kun je de branch hier niet kiezen, stop dan en vraag het.** Op `main` staat nog een oude versie van de app, en die mag niet online.

Zet daarna bij **Settings → Build → Branch control** het vinkje bij **Enable Preview Builds** uit.

`npm run website` draait eerst alle tests en regels, en bouwt dan de app. Gaat er iets mis, dan komt de nieuwe versie er niet op.

**Controleer meteen het slot:** open `https://test.fillem.nl` in een privévenster. Je moet het inlogscherm van Cloudflare zien, niet de app. Zie je de app wel, zet hem dan uit met **Settings → Domains & Routes** en vraag het.

## 5. 'Fillem komt eraan'

Nog een keer **Create application → GitHub**, met dezelfde repository:

| Veld | Waarde |
| --- | --- |
| Naam | `fillem` |
| Git branch | `fase1` |
| Root directory | `website/komt-eraan` |
| Build command | leeg laten |
| Deploy command | `npx wrangler deploy` |

Ook hier **Enable Preview Builds** uit.

## 6. www

1. **DNS → Records → Add record:** type `AAAA`, naam `www`, adres `100::`, met het oranje wolkje aan. Dat adres bestaat niet echt; het zorgt er alleen voor dat Cloudflare het verzoek krijgt.
2. **Rules → Overview → Create rule → Redirect Rule.** Kies **Wildcard pattern**, met **Request URL** `https://www.*`, **Target URL** `https://${1}`, **Status code** `301`, en **Preserve query string** aan. Dan **Deploy**.

## 7. Nakijken

- [ ] `test.fillem.nl` op je laptop: eerst het slot, dan het inlogscherm van Fillem, dan je eigen films.
- [ ] Hetzelfde op je telefoon. Zet hem ook op je beginscherm.
- [ ] Zoek een film. Lukt dat niet, dan staat de functie `tmdb` nog niet opnieuw online (die moet het nieuwe adres kennen).
- [ ] Iemand anders ziet op `test.fillem.nl` alleen het slot.
- [ ] `fillem.nl` toont 'Fillem komt eraan', en `www.fillem.nl` ook.
- [ ] **Web Analytics** staat uit bij Cloudflare. Onze beveiligingsregels houden die teller ook tegen, maar uit is beter: het privacybeleid belooft geen tracking.
- [ ] Een mail aan hallo@fillem.nl komt nog aan.

## Goed om te weten

- **Bijwerken gaat vanzelf:** elke push naar `fase1` zet een nieuwe testversie klaar. In de app zie je dan 'Er is een nieuwe versie'.
- **Is het slot na een maand verlopen**, dan merkt de testversie dat zelf en laat hij het slot weer zien. Je films blijven staan.
- **Gratis:** 3.000 minuten bouwen per maand en 20.000 bestanden per site. We gebruiken er ongeveer zeventig.
- **Bij de lancering** (stap 7 van het [plan](../docs/plan-website.md)) komt de app op `fillem.nl`, vanaf `main`.
