# Naar Pro: de overstap vlak voor de lancering

Stap 9 en 10 van [plan-drukte.md](plan-drukte.md), in de volgorde waarin het moet. Wat al in de code zit, staat onderaan. Bij elke stap staat wie hem doet. Alles wat Claude op een project doet, gebeurt pas na akkoord van Laurens.

## 1. Betalen (Laurens)

1. **Het testproject in een eigen gratis organisatie zetten.** Dan betaal je alleen voor het echte project ($ 25 per maand in plaats van $ 35, zonder btw), en kan het testproject het echte nooit op slot zetten.
2. **Supabase Pro** aanzetten voor de organisatie met het echte project. Laat de kostenrem (spend cap) aan staan: dan komt er geen onverwachte rekening.
3. **Brevo Standard** nemen, zodat er meer dan 300 mails per dag weg kunnen.

## 2. Het echte project groter maken (Laurens)

In het dashboard van Supabase, bij de instellingen van het project onder 'Compute': van Nano naar **Micro**. Dat gaat niet vanzelf en kost op Pro niets extra. De app is een paar minuten weg, dus doe het op een rustig moment.

## 3. De schakelaars

| Wat | Waar | Wie |
| --- | --- | --- |
| 'Leaked password protection' aan | Dashboard, bij Authentication | Laurens |
| 'Allow public access' uit bij Realtime. De app gebruikt alleen privékanalen. Alle live verbindingen vallen één keer weg en komen vanzelf terug | Dashboard, Realtime → Settings. Eerst op het testproject | Laurens |
| Mails per uur van 30 naar 200: `email_sent`. Pas na Brevo Standard | `supabase/config.jsonc`, dan `config push` | Claude, na akkoord |
| Aanmelden en inloggen per internetadres van 30 naar 150 per vijf minuten: `sign_in_sign_ups`. Op een school of bij een mobiele aanbieder delen veel mensen één adres | `supabase/config.jsonc`, dan `config push` | Claude, na akkoord |

Deze twee getallen staan nog niet in `config.jsonc`. Anders gaan ze bij een eerdere `config push` per ongeluk mee, terwijl Brevo nog op 300 mails per dag staat.

## 4. De wachter vertellen dat er meer mag (Claude, na akkoord)

De functie `gezond` waarschuwt bij driekwart van wat mag, en rekent tot nu toe met het gratis plan. Alleen op het echte project:

```sql
insert into intern.instellingen (sleutel, waarde) values ('database_mb', '8000'), ('functies_maand', '2000000')
on conflict (sleutel) do update set waarde = excluded.waarde;
```

## 5. De dag erna kijken

- Staat er in het dashboard bij Database → Backups een kopie van Supabase zelf? Die komt er op Pro elke dag bij, naast onze eigen kopie bij Cloudflare.
- Geeft het adres `/functions/v1/gezond/alles` nog steeds `{"goed":true}`?
- De Security Advisor.

## 6. De belastingstest

De proef doet na dat veel mensen tegelijk de app openen, bij Vrienden en Groepen kijken en een gesprek openen. Hij draait alleen op het testproject.

1. **Laurens:** zet het testproject een paar dagen in de betaalde organisatie, ook op Micro. Dat kost per uur. Een gratis project heeft maar de helft van het geheugen, dus dan zegt de uitkomst niets.
2. **Claude, na akkoord:** vult het testproject met verzonnen mensen en films, zodat de database ongeveer zo groot is als met 1.000 gebruikers.
3. De proef zelf, met de testaccounts (de gegevens staan nooit in het project):

```bash
node tools/rooktest/drukte.mjs --test --stappen=60,300,1000 --stuur
```

4. **Zo lees je het.** Per stap staat er hoeveel mensen per minuut de app openden, en na hoeveel tijd alles in beeld stond. Goed = hooguit 2% mislukt, en 95% ziet alles binnen 5 seconden. Gaat het mis, dan stopt hij vanzelf. Kijk tegelijk in het dashboard naar processor en geheugen.
5. **Wat dan?** Gaat 300 per minuut goed, dan is Micro genoeg om te beginnen. Zo niet, dan eerst kijken welke vraag traag is, en anders Small (ongeveer $ 5 per maand extra). Dat kan altijd later nog.
6. De proef van de quiz over het echte internet ([quiz-live.md](quiz-live.md), stap 5).
7. De verzonnen gegevens weer weg, en het testproject terug naar de gratis organisatie.

De proef eerst op je eigen Mac draaien kan altijd: `node tools/rooktest/drukte.mjs <map>` (de map van `tools/db-lokaal.mjs`). Daar zie je of het script nog klopt en hoeveel verzoeken één keer openen kost, niet hoeveel mensen de server aankan.

## Al klaar in de code

- **De rem per account op filmgegevens** (`supabase/functions/tmdb/gebruikersrem.js`): 600 aanroepen achter elkaar en daarna 2 per seconde. Een grote import merkt er niets van. Gaat mee zodra de functie `tmdb` opnieuw geplaatst wordt.
- **De wachter** (functie `gezond`) en **de belastingstest** (`tools/rooktest/drukte.mjs`).
