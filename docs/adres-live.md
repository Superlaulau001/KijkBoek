# Je e-mailadres veranderen: aanzetten

Het venster 'Ander e-mailadres' (Instellingen → Account) is klaar en getest met een nagebootste server. Het staat uit (`adresWijzigen` in `src/flags.js`), omdat de server de mail nog niet kent. Zonder die mail stuurt Supabase zijn eigen Engelse mail met een link, en daar kan de app niets mee.

Je wachtwoord veranderen werkt al wel: daar is geen mail voor nodig.

## Zo werkt het

1. Je vult je nieuwe adres en je wachtwoord in. Het wachtwoord staat niet in het ontwerp. Het is erbij gekomen omdat je met een ander adres een heel account kunt overnemen: een telefoon die open op tafel ligt, is dan niet genoeg.
2. Er gaat een code naar het nieuwe adres. Tot je die invult, blijft je oude adres gewoon werken.
3. De code klopt: vanaf dan log je in met het nieuwe adres. Je blijft ingelogd, ook op je andere toestellen.

## Eerst kiezen: één code of twee

De server staat nu op twee (`double_confirm_changes`): een code naar het nieuwe én een naar het oude adres. De app kan het allebei.

| | Eén code (zoals in het ontwerp) | Twee codes (zoals het nu staat) |
| --- | --- | --- |
| Voor wie het gebruikt | Eén keer je mail openen | Twee keer, in twee mailboxen |
| Kun je niet meer bij je oude mail? | Dan lukt het gewoon | Dan lukt het niet, en moet je ons mailen |
| Steelt iemand je sessie? | Dan kan die je adres veranderen. Je oude adres krijgt er wel een mail over | Dan lukt dat niet zonder je oude mailbox |

Advies: één code, met een mail naar het oude adres als het veranderd is. Dat is wat de meeste apps doen, en niemand komt vast te zitten.

## Stappen

Claude vraagt vóór elke stap met een 🔒 of het mag.

1. Zet dit in `supabase/config.jsonc`, onder `auth.email`. Het staat er expres nog niet in: anders gaat het bij een andere `config push` ongemerkt mee.

   ```jsonc
   "double_confirm_changes": false,   // Eigen keuze: alleen een code naar het nieuwe adres; het oude krijgt bericht (notification hieronder)
   "template": {
     "email_change": { "subject": "Your Fillem code", "content_path": "./supabase/templates/adres.html" }
   },
   "notification": {
     "email_changed": { "enabled": true, "subject": "Your Fillem email address was changed", "content_path": "./supabase/templates/adres-veranderd.html" }
   }
   ```

   Kies je twee codes, laat `double_confirm_changes` dan op `true` staan.
2. 🔒 Naar het testproject (`npx supabase config push`). Kijk eerst met `config diff` of er alleen dit verandert.
3. Proberen met een testaccount en een adres waar je zelf bij kunt: de code, het bericht op het oude adres, en daarna opnieuw inloggen met het nieuwe.
4. 🔒 Naar het echte project.
5. `adresWijzigen` op `true` in `src/flags.js`, met een nieuwe versie. Het kan ook zonder nieuwe versie: een rij in de tabel `app_vlaggen`, met als `waarde` de versie waarin dit venster voor het eerst zit (13.59). Oudere apps doen er dan niets mee.
6. `public/privacy.html` (nl en en), onder 'Jouw rechten': daar staat nu nog dat je ons mailt voor een ander e-mailadres.
