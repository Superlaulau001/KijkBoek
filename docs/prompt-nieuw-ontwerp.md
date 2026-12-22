# Prompt om het nieuwe ontwerp te bouwen

Plak dit na `/clear` in een lege chat. Wil je iets uit de lijst "Dit mag je zonder te vragen" niet, haal die regel dan weg.

```text
Bouw het nieuwe ontwerp van de app volgens docs/plan-nieuw-ontwerp.md. Werk stap 1 tot en met 12 af, in één keer door, in deze chat.

Lees eerst het plan en docs/ontwerp/README.md. Begin bij de eerste stap zonder vinkje. Lees per stap alleen het stapbestand, de ontwerpfoto's en de HTML van dat scherm, en de code die je aanpast.

Zo werk je:
- Het moet eruitzien als de ontwerpfoto's in docs/ontwerp/fotos. Maak van elk scherm foto's van de app, bekijk ze naast het ontwerp en verbeter tot ze gelijk zijn. Verschillen mogen alleen als het plan dat zegt.
- Alles wat nu werkt, blijft werken. Mijn films, cijfers en lijsten mogen nooit kapotgaan.
- Na elke stap: check, tests, regels en build groen, vinkje in het plan, een lokale commit, en meteen door met de volgende stap.
- Stel geen tussenvragen. Twijfel je, kies dan wat het best bij het ontwerp past en schrijf het op bij Eigen keuzes.
- Lukt iets niet of wordt een opdracht geweigerd, zet het dan bij Voor Laurens en ga door met de rest.
- Is het gesprek tussendoor samengevat, lees dan het plan opnieuw en ga verder waar je was.
- Stop pas als stap 12 is afgevinkt en de eindcontrole klopt.

Dit mag je zonder te vragen:
- lokaal committen op branch fase1, ook ios/ en capacitor.config.json;
- de zes lettertypebestanden uit stap 1 downloaden: Jost en Literata van cdn.jsdelivr.net en hun licenties van raw.githubusercontent.com, samen ongeveer 91 KB;
- de testserver, Chrome zonder venster en de iOS-simulator starten, en node tools/ios-native.mjs draaien;
- @electric-sql/pglite 0.6.3 en @electric-sql/pglite-pgtap 0.1.3 van npm in je eigen kladmap zetten (ongeveer 27 MB), dus niet in het project;
- bestanden in src/ en oude lettertypen in public/fonts/ die door dit werk vervangen zijn, weghalen met git rm.

Dit mag niet, zet het bij Voor Laurens:
- git push;
- iets veranderen op het testproject of het echte Supabase-project (geen db push, SQL of Edge Functions);
- de vlaggen voor vrienden, chat, groepen, reviews of melden aanzetten;
- andere bestanden verwijderen, of nieuwe dependencies in het project zetten.

Sluit af met het eindverslag zoals het plan het beschrijft.
```
