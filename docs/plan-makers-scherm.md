# Plan: zelf makers op Ontdek zetten, in de app

Laurens zei op 24 december 2026: "Ja, bouw het scherm voor eigen makers maar". Eerder: "dan wil ik dat de pagina heel makkelijk te maken is". Laurens koos op 24 december uit de schetsen **A, één blad**: alles op één scherm, en wat meestal leeg blijft onder 'Meer'.

## Stand (13.30)

- [x] Migratie 33: elke geplaatste maker komt mee. Staat sinds 24 december 2026 op het testproject (alle 1030 databasetests daar goed) en op het echte project, beide met ja van Laurens.
- [x] `core/gedeeld/makers.js`: ophalen, bewaren, foto's opsturen, plaatsen en weghalen. Valt een willekeurig verzoek weg, dan ziet niemand iets halfs en geeft opnieuw proberen niets dubbel.
- [x] De schermen (`features/makers`), achter de vlag `makersBeheer` (aan sinds 13.30). Browserproef: `tools/rooktest/makers.mjs`.
- [x] De zin waarom de app je camera gebruikt (`tools/ios-native.mjs`).
- [x] Het scherm met een ingelogde beheerder op het echte Supabase-project: door Laurens, op zijn iPhone (24 december 2026). Daarna stond er geen maker en geen beeld meer in de database.
- [x] `makersBeheer` aan (13.30, met ja van Laurens op 24 december 2026).
- [x] Laurens probeerde het op zijn iPhone: het werkt.
- [x] `ontdekNieuw` aan (13.33, met ja van Laurens op 24 december 2026). Vanaf een maker van de week en in totaal vier makers met een film staan alleen eigen makers op Ontdek; tot dan de bekende regisseurs.
- [ ] Vier echte makers erop zetten, en dan op de iPhone kijken of Ontdek er goed uitziet.

Goed om te weten:

- **Van Ontdek halen of verwijderen.** Weghalen bewaart alles, maar de foto blijft te openen voor wie het adres kent. Trekt iemand de toestemming in, kies dan Verwijderen: dan gaan ook de foto's en de teksten weg.
- **Wat je invult staat alleen in het geheugen** tot je op 'Bewaar voor later' of 'Zet op Ontdek' tikt. Een scherm wegvegen kan geen kwaad, de app afsluiten wel.

## Wat het wordt

Een scherm in Instellingen, alleen zichtbaar voor een beheerder (Laurens). Daar kan hij:

1. zien welke makers er zijn, en of ze klaarstaan of gepubliceerd zijn;
2. een maker toevoegen of wijzigen: toestemming, naam, foto, citaat en een film met beeld;
3. publiceren, en ook weer uitzetten (bijvoorbeeld als iemand de toestemming intrekt);
4. kiezen wie op welke maandag maker van de week wordt.

Zo weinig mogelijk velden tegelijk. Verplicht om te publiceren: toestemming, voornaam, achternaam, foto en citaat van de maker; titel, minuten en beeld van de film. Al het andere (Engels, leeftijd, woonplaats, link, zin over de maker, drie vragen) staat onder 'Meer'.

## Wat er al is

- Tabellen `makers`, `maker_vragen`, `makers_items` en `maker_weken` (migratie 25), en de openbare bak `ontdek` voor plaatjes (migratie 26). Een beheerder mag erin schrijven; de server controleert dat zelf (RLS). Beide migraties staan op het testproject en het echte project.
- `core/gedeeld/ontdek.js` (ophalen, `beeldAdres`), `features/ontdek/echt-bron.js` (tonen), `features/beheer/` (meldingen afhandelen; hier hoort het scherm bij).
- Nagebootste inhoud: `tools/rooktest/webkit/nepontdek.mjs`.

## Nagezocht: hier gaat het anders mis

1. **De server stuurt niet alle makers.** `intern.ontdek_op` geeft alleen wie dit jaar al maker van de week was, of een vertoning in een filmhuis heeft. Lokaal bewezen: vier gepubliceerde makers met een film en één ingevulde week geeft **één** maker, en na nieuwjaar begint het opnieuw. De tab verschijnt pas bij vier (`MIN_MAKERS`). "Vier makers en de tab komt vanzelf" klopt dus nog niet. Voorstel: migratie 33 (`create or replace function intern.ontdek_op`) die elke zichtbare maker meestuurt. Bestaande tests in `ontdek.test.sql` nalopen. Een maker zonder week staat dan gewoon tussen de Kleurbanen.
2. **Het blok 'Beheer' is nu onzichtbaar.** `isBeheerder` in `features/beheer/logic.js` geeft altijd nee zolang `flags.melden` uit staat, en die blijft uit. Haal de vraag 'ben je beheerder' los van die vlag, zonder dat het meldingenscherm tevoorschijn komt.
3. **Er moet ook een maker van de week zijn.** Zonder rij in `maker_weken` op of vóór deze maandag toont de app niets. Het scherm moet dat zeggen of meteen regelen.
4. **Toestemming komt eerst.** `toestemming_op` is verplicht bij elke rij, ook bij een maker die nog niet gepubliceerd is, en apart bij de film. Een foto in de bak is meteen voor iedereen te openen die het adres kent: upload dus pas na het vinkje.
5. **Foto's.** Grens: 2 MB; webp, jpg of png. Nodig: `foto` staand, minstens 1170 × 1740, en `foto_klein` 360 × 459 (het gezicht). De app moet dus zelf verkleinen en uitsnijden (canvas), want een iPhone-foto is te groot. Controleer of Safari webp kan maken; anders jpg. Pad: kleine letters, bijvoorbeeld `makers/<uuid>.jpg`, elke keer een nieuwe naam.
6. **Foto kiezen op de iPhone.** iOS biedt bij een bestandsveld ook de camera aan. `NSCameraUsageDescription` ontbreekt in Info.plist, en zonder die zin kan iOS de app afsluiten. Toevoegen via `tools/ios-native.mjs` (nl en en), nooit met de hand in `ios/`. Uitproberen in de simulator en op de iPhone.
7. **Volgorde bij opslaan.** Eerst de plaatjes, dan de maker en de film ongepubliceerd, en publiceren als laatste. Valt het internet weg, dan staat er nooit iets half. Vaste id's vooraf met `core/uuid.js`, zodat opnieuw proberen geen dubbele maker geeft. Kijk na of de tijdslimiet in `core/auth/supabase.js` lang genoeg is voor een upload.
8. **Na publiceren** de bewaarde stand (`kb-ontdek`) vernieuwen, anders ziet Laurens zijn maker pas later. Bij uitzetten: andere toestellen verversen als ze Ontdek openen, en een toestel zonder internet houdt de maker hooguit 30 dagen.
9. **Privacy.** Leeftijd, woonplaats en foto zijn persoonsgegevens van de maker. Leg de velden naast 'Makers op Ontdek' in `privacy.html` (nl en en) en zeg het Laurens als er iets bij moet. Leeftijd alleen vanaf 16.

De proef bij punt 1 staat in `/Users/laurens/Developer/KijkBoek-controle/ontdek-beheer/proef-makers.sql`; de kop zegt hoe je hem draait.

## Volgorde

1. Eerst kort het scherm beschrijven en een schets laten zien (stijl: `docs/stijl.md`). Dat is een nieuw scherm, dus Laurens kiest.
2. Migratie 33 met een test die eerst faalt. Alleen lokaal draaien (`node tools/db-lokaal.mjs /Users/laurens/Developer/KijkBoek-controle/pg ontdek`). Naar het testproject en het echte project: elke keer eerst vragen.
3. `core/gedeeld/`: makers lezen, bewaren, uploaden, publiceren. Tests met een nagebootste server.
4. Scherm in een eigen map of in `features/beheer/`, achter een nieuwe vlag. Laurens test in de iOS-app, dus daar moet hij het kunnen zien; de iOS-app praat met het **echte** project.
5. Browserproef op telefoon, tablet en laptop, en de iPhone-simulator met een echte foto.
6. Op het testproject als beheerder proberen (`?project=test` op de testserver), met verzonnen makers, en daarna opruimen: na ja van Laurens.
7. Docs en `VERSION`, en in `fase1` zetten.

**Klaar als** Laurens op zijn iPhone een maker toevoegt, publiceert, op Ontdek ziet staan en weer uitzet. `ontdekNieuw` ging aan na zijn ja (13.33). Tot er vier makers zijn, houdt de testversie het voorbeeld met bekende regisseurs.
