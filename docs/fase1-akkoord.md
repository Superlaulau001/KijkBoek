# Fase 1, deel 5 en 6: akkoord en testverslag

Alles hieronder gebeurt alleen op het **testproject** `kijkboek-test` (ref `ozdkidllkamoddzpiedu`). Het echte project blijft
onaangeroerd, en `flags.overzetten` blijft uit: je echte films gaan niet naar de server.
Klaargezet op 10 december (Claude, zonder akkoord alleen wat niets verandert: code, tests, proefruns die alleen lezen).

## Al gedaan zonder akkoord

| Wat | Uitkomst |
| --- | --- |
| `npx supabase config diff` (leest alleen) | eerst ook verschillen die niet bedoeld waren (o.a. `otp_length`, poolgrootte); `config.jsonc` aangepast zodat er alleen de 6 bedoelde overblijven (zie stap 1) |
| `npx supabase db push --dry-run` (leest alleen) | alleen `20261210190000_alles_wissen.sql` zou meegaan |
| `npm run rls:test -- --anoniem` (leest alleen) | 8/8: niet ingelogd zie je niets en kun je niets (migratie 2 en de functie staan er nog niet, dat meldt het script) |
| Migratie 2 + pgTAP in PGlite (lokaal) | 17/17, en migratie 1 nog steeds 32/32 |
| Edge Function, sessie, schermen | 225 tests in `npm test`, waaronder 5 voor de functie en 16 voor de sessie |

## Uitgevoerd op 10 december (met akkoord)

- Stap 1–3 hieronder: config push (eerst geweigerd: eigen mailsjablonen kunnen op een gratis project alleen met een
  eigen maildienst; daarom Brevo ingesteld, zie `config.jsonc` → `auth.email.smtp`, waarden in `supabase/.env`),
  migratie 2 (17/17 + 32/32), functie (anoniem 401). `config diff`: 0 verschillen. Security Advisor: niets.

## Getest op 10 december (iPhone + simulator, met Laurens): alles geslaagd

| Stap | Uitkomst |
| --- | --- |
| Account maken + code | eerst 'Geen internet': Brevo blokkeerde onbekende IP-adressen (in Brevo uitgezet). Daarna mail in het Nederlands, in de inbox, account gemaakt. De foutmelding was misleidend: nu 'Er ging iets mis bij de server' als het toestel online is |
| Films, kijklijst, lijst → server | 5 films, 4 kijkbeurten, 1 lijst op de server; 'Alles bijgewerkt' |
| Tweede toestel (simulator) | alles komt binnen, wijzigingen gaan heen en weer |
| Offline wijzigen | '1 wijziging wacht', na online 'Alles bijgewerkt', komt op het andere toestel |
| Gegevens downloaden | bestand bewaard, met account en films |
| Alles wissen | server leeg (`gewist_op` gezet), simulator leegt zichzelf, daarna gewoon verder synchroniseren |
| Uitloggen (offline + online) | waarschuwing offline; online meteen de poort, e-mailadres niet meer ingevuld |
| Wachtwoord vergeten | mail (Nederlands), code + nieuw wachtwoord, ingelogd |
| Account verwijderen (B) | functie verwijderde B, 0 rijen van B over; inloggen als B lukt niet meer |
| RLS met twee accounts (`npm run rls:test`) | 34/34 ✓, opgeruimd |

Daarna `flags.accounts` weer uit. Wensen uit de test (alle mails Engels, ontwerp instellingen/eerste start) staan in `later.md`.

## Oorspronkelijke lijst (zoals klaargezet)

### 1. Instellingen van het inloggen naar het testproject (`config push`)
```
npx supabase config push --remote=ozdkidllkamoddzpiedu --yes
```
Precies deze 6 wijzigingen (gecontroleerd met `config diff`):
- geen GraphQL meer (`api.schemas`: alleen `public`);
- wachtwoord minstens 8 tekens (nu 6), met letters en cijfers (nu geen eis);
- `secure_password_change` aan (wachtwoord wijzigen vraagt een recente login);
- onderwerp van de twee mails (code bij account maken, code bij wachtwoord vergeten), met de sjablonen uit `supabase/templates/`.

Daarna: `npx supabase config diff --remote=ozdkidllkamoddzpiedu` moet 0 verschillen geven.
Let op: of de *inhoud* van de sjablonen meegaat, laat `config diff` niet zien; dat blijkt bij de eerste echte mail (stap 6).

### 2. Migratie 2 naar het testproject (`db push`)
```
npx supabase db push --remote=ozdkidllkamoddzpiedu --yes
npm run db:test                      # beide testbestanden, alles teruggedraaid
npx supabase db advisors --remote=ozdkidllkamoddzpiedu --level warn
```
Tot dit gedaan is, faalt `npm run db:test` op `alles_wissen.test.sql` (de tabel bestaat daar nog niet). Dat is verwacht.

### 3. Edge Function `account-verwijderen` naar het testproject
```
npx supabase functions deploy account-verwijderen --remote=ozdkidllkamoddzpiedu --use-api --no-verify-jwt --yes
npm run rls:test -- --anoniem        # moet nu 401 geven in plaats van 404
```
`--use-api`: bundelen bij Supabase (geen Docker nodig). `--no-verify-jwt`: de functie controleert zelf wie het is
(nieuwe API-sleutels, zie `verwijder.js`). De secret key zit al in de omgeving van de functie; niets in git of in de app.

### 4. Account B (Laurens, ±1 minuut)
Supabase-dashboard → project kijkboek-test → Authentication → Users → Add user → e-mail bijv. `testb@voorbeeld.nl`,
een **testwachtwoord** (8+ tekens, letters en cijfers), vinkje *Auto confirm user*.

### 5. RLS met twee echte accounts (Laurens draait, met testwachtwoorden)
Account A maak je in stap 6 in de app (met je eigen e-mailadres). Daarna:
```
KB_A_EMAIL=… KB_A_WW=… KB_B_EMAIL=testb@voorbeeld.nl KB_B_WW=… npm run rls:test
```
Het script zet een testfilm, -kijkbeurt en -lijst van A op de server, laat B proberen ze te lezen, te wijzigen, te
wissen en te overschrijven, en ruimt daarna alles op.

### 6. Op je iPhone en in de simulator (samen)
**Mails:** via Brevo (eigen maildienst, afzender Laurens' Gmail-adres, tot 30 per uur). Omdat de afzender een
Gmail-adres is, kan de mail in de spammap belanden: kijk daar ook.

1. **Eerst een verse backup** van je iPhone (Instellingen → backup).
2. Claude zet `flags.accounts` tijdelijk aan (`flags.overzetten` blijft uit). Jij: `npm run ios`, ▶ in Xcode.
3. iPhone: **Account maken** met je eigen e-mailadres, vinkje 16+. Mail met code (8 cijfers): in welke taal? Code invullen.
4. Je ziet een leeg account. Beoordeel 2 à 3 films, zet er één op je kijklijst, maak een lijst.
5. Claude kijkt mee op de server (alleen aantallen tellen, niets veranderen).
6. Simulator (`npm run ios:sim`): inloggen met hetzelfde account → komen de films binnen? Wijzig iets op het ene
   toestel, open de app op het andere opnieuw (of wacht ±2 s) → staat het er?
7. **Offline:** iPhone in vliegtuigmodus, een film beoordelen, Instellingen → Account: '1 wijziging wacht'. Vliegtuigmodus
   uit → 'Alles bijgewerkt'.
8. **Mijn gegevens downloaden** (Instellingen → Account): bestand bewaren, kijken of je e-mailadres en films erin staan.
9. **Alles wissen op de iPhone** (Instellingen, twee keer tikken) → leeg. Simulator opnieuw openen → ook leeg.
   Daarna een film beoordelen op de simulator → komt op de iPhone.
10. **Uitloggen** op de iPhone, één keer in vliegtuigmodus (waarschuwing, niet doorzetten) en één keer online.
11. **Wachtwoord vergeten** met je eigen adres (tweede mail): code + nieuw wachtwoord → ingelogd.
12. **Account verwijderen** met account **B** in de simulator: inloggen als B, Instellingen → Account → Account
    verwijderen (twee keer tikken). Je ziet de poort met 'Je account is verwijderd'. Claude controleert op de server
    dat er niets van B over is.
13. Claude zet `flags.accounts` weer uit; jij bouwt opnieuw. Je eigen films staan er dan gewoon weer.

## Daarna (niet in deel 5/6)
- Stap 12 van het plan (je echte films naar een account) pas na een nieuwe vraag, en dan op het echte project.
- Eigen maildienst (Resend/Postmark/Brevo) vóór andere testers.

## Na de test (10 december)
Laurens heeft daarna, ingelogd op de iPhone, zijn backup teruggezet (dev-backup). Daardoor staan zijn echte films
(152 films, 149 kijkbeurten) op het **testproject**, bij zijn testaccount. Niets verloren: de import voegt alleen toe,
de lokale films op de iPhone staan er los van. Gekozen: terug naar lokaal (opnieuw bouwen met `flags.accounts` uit).
**Vóór stap 12 (echt overzetten, op het echte project):** deze kopie op het testproject weghalen (in de app 'Alles
wissen' met dat account, of het testaccount verwijderen), zodat er geen tweede versie van zijn gegevens blijft staan.
**Nagekeken 11 december:** op het testproject staan bij geen enkel account nog films, kijkbeurten, lijsten of
voorkeuren (ook geen zacht verwijderde): de kopie is al weg. Niets meer te doen.
