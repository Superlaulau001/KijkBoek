# Begrippen

Wat de woorden in Fillem betekenen. Gebruik ze precies zo in teksten in de app, in de docs en in de code.
Alleen begrippen; waar iets in de code staat, zie [ARCHITECTURE.md](ARCHITECTURE.md).

## Films en jij

- **Film**: een film van TMDB, een eigen film of een makers-film.
- **Eigen film**: een film die je zelf toevoegt omdat hij niet op TMDB staat. Alleen jij ziet hem.
- **Cijfer**: de sterren (0,5–5,0) die je aan een film geeft. Niet de statistieken: die heten *getallen*.
- **Kijkbeurt**: één keer dat je een film hebt gezien, met de datum en eventueel een cijfer en een review.
  Een film kan meerdere kijkbeurten hebben (opnieuw gekeken).
- **Dagboek**: al je kijkbeurten op datum, per jaar. Het **jaaroverzicht** vat één jaar samen.
- **Review**: wat je bij een kijkbeurt over de film schrijft. Straks (fase 2) een **openbare review** (onder de film, voor iedereen) of **alleen voor mij** (een dagboeknotitie die niemand anders ziet); alleen sterren zonder tekst is geen review.
- **Kijklijst**: films die je nog wilt zien. Er is er één per persoon.
- **Lijst**: een eigen verzameling films met een naam die je zelf maakt (bijv. "Beste horror"). De kijklijst is
  geen eigen lijst: hij staat bij Lijsten wel altijd vooraan, maar je kunt hem niet hernoemen of verwijderen.
- **Affiche van een lijst**: hoe de lijst van een vriend eruitziet: een beeld uit een van de films, een kleur en de naam in grote letters. Je eigen lijsten hebben dat niet: daar staan de naam en de posters. Niet het affiche (de poster) van een film.
- **Eigen volgorde**: de volgorde waarin je de films van een lijst zelf hebt gesleept. Kies je een andere volgorde, dan blijft de eigen bewaard.
- **Favoriete maker**: een regisseur of acteur die je als favoriet markeert, zodat je zijn of haar films makkelijk
  terugvindt. Dit is geen vriend en geen "volgen" van iemand in de app.
- **Snel raten**: vegen door bekende films om er snel veel een cijfer te geven (of "Niet gezien"). Er is een knop op de quizpagina, voor wie nog geen 50 films heeft.
- **Profiel**: de tab met je getallen, kijklijst, lijsten, favoriete makers en jaaroverzicht. In fase 2 is dit
  ook wat vrienden (en bij een openbaar profiel iedereen) van je zien, volgens je privacy-instelling. Het is één
  begrip, geen twee.
- **Filmpagina** (in oudere stukken ook *filmscherm*): alles over één film, met een foto uit de film bovenaan.
- **Ronde knop**: de knop in het midden van een filmpagina. Je ziet erop hoe het staat tussen jou en de film (nieuw, op je kijklijst, gezien, of je
  cijfer). Een tik opent het **menu** van die film: gezien, favoriet, kijklijst, review, lijst en delen. Het menu van een lijst zit
  achter de drie puntjes rechtsboven.
- **Filmstrook**: de strook met gaatjes op een filmpagina, met het affiche en de trailer. Niet de **filmstraat** op Ontdek.
- **Cijfer op een affiche**: linksboven, een ster en een wit getal: een gekleurde ster is van jou, een witte van een vriend. Een datum op een affiche is een klein wit vlakje linksonder. Zie [stijl.md](stijl.md).
- **Balk**: de knoppen bovenaan een scherm. **Kop**: de balk met een terugknop en de naam van het scherm; die blijft staan als je rolt.
- **Naambalk**: de smalle balk bovenaan Start met alleen de naam van de app; die blijft ook staan. De twee l'en daarin zijn het **pauzeteken**. Op de andere hoofdpagina's staat op die plek de **titel** van de pagina: Ontdekken, Zoeken, Activiteiten.
- **Getallen**: de statistieken op je Profiel (aantal films, gemiddeld cijfer, enz.).
- **Filmfoto**: de brede foto uit een van je films, bovenaan je Profiel.
- **Profielfoto**: je eigen foto, in het rondje onder de filmfoto, en ook op je filmpas. Alleen jij ziet hem, behalve als je je pas deelt. Bij anderen sta je met een letter in een kleur: je **avatar**.
- **Zin**: wat je over jezelf schrijft onder je profielfoto, hooguit 40 tekens. Alleen jij ziet hem. Niet je **bio**: die hoort bij je profiel voor vrienden (fase 2).
- **Favoriete Fillems**: je vier favoriete films, op je Profiel. Het zijn dezelfde als op je filmpas.
- **Recent**: de vier films die je het laatst zag, op je Profiel onder je favorieten.

## Ontdekken

- **Ontdek**: één pagina met films die je anders niet snel vindt. In Nederland bepaalt de ontwikkelaar zelf alles
  wat erop staat.
- **Maker van de week**: de maker die bovenaan Ontdek staat, met een eigen pagina. Elke maandag een andere.
- **Filmstraat**: de getekende straat op Ontdek waar je langs kleine **filmhuizen** loopt. Waar je voor staat, gaat het licht aan.
  Staat uit sinds 23 december 2026 (vlag `filmhuizen`): Ontdek is nu alleen voor filmmakers.
- **Crew**: iedereen die aan een film heeft meegewerkt. In de app heet dat 'Wie deden er mee?'. Nu alleen bij de verzonnen makers.
- **Kleurbaan**: het stuk van één maker op Ontdek, over de hele breedte in een eigen kleur. Een tik klapt hem open.
- **Voorbeeld (op Ontdek)**: wat er in de testversie staat zolang er nog geen vier echte makers zijn. Sinds 24 december 2026 zijn dat bekende regisseurs met hun echte
  foto en films (vlag `ontdekBekend`), daarvoor verzonnen makers (vlag `ontdekDemo`). Nooit in de App Store: daar is de tab er pas als er echte makers zijn.
- **Vertoning**: een film die op een dag en tijd in een filmhuis draait. Alle vertoningen samen zijn het programma ('Wat draait er wanneer').
- **Bioscoopavond** (idee; van de speler en de zaal is er een proef): een vaste avond waarop iedereen op de website tegelijk dezelfde
  film van een jonge maker kijkt. Geen vertoning, want die is in een filmhuis. Zie [plan-bioscoopavond.md](plan-bioscoopavond.md).
- **Fillem's Cinema** (proef): de bioscoopzaal van de website, dus de pagina waar je op een Bioscoopavond kijkt. Op een laptop en tablet
  staat hij in het menu links, onder Profiel. Nu alleen op de testserver, met één testfilm. Niet de **zaal** van een groep.
- **De loges**: het ontwerp van die bioscoopzaal, met balkons aan de zijkanten. Je komt binnen **bij de deur**, en met 'Neem plaats' ga je
  naar **je stoel**. Alleen op een laptop en tablet. Zie [ontwerp/bioscoopzaal](ontwerp/bioscoopzaal/README.md).
- **Plank**: een rij films met een titel, die je opzij schuift. Op Start staan er geen meer: daar staan de Top 10 en een vel.
- **Top 10**: op Start, de tien films die deze week het meest bekeken worden op TMDB, in hun echte volgorde. Ook films die
  jij al zag; het cijfer op de poster is dan dat van jou.
- **Fillem favorites**: op Start, goede maar minder bekende films die je nog niet zag, als postzegels op een vel. We tonen
  nooit waarom of met welke score. In teksten staat de naam van de app erin via `{app}`.
- **Vel**: negen Fillem favorites van één week, drie bij drie. Elke maandag een nieuw vel; het staat de hele week vast. De acht
  weken ervoor heten **vorige vellen**.
- **Zegel**: één film op een vel, getekend als postzegel met land en jaar. Je haalt een zegel van het vel om hem een cijfer te
  geven of op je kijklijst te zetten. Op je kijklijst: de zegel is van het vel en er blijft een gat over.
- **Stempel**: de afdruk op een zegel van een film die je hebt gezien, met jouw cijfer, of met een vinkje als je geen cijfer gaf.
- **Ontdek-item**: één ding op een plank: een TMDB-film óf een makers-item.
- **Makers-item**: een film van een (jonge) maker die niet op TMDB hoeft te staan. De maker stuurt de gegevens op
  en de ontwikkelaar voert ze zelf in, pas na schriftelijke toestemming van de maker. Je kunt een makers-film op je
  kijklijst zetten en beoordelen, net als een andere film.
- **Suggesties** ("Waar heb je zin in?"): vaste ingangen op Zoeken die elke week wisselen, voor iedereen gelijk.
  Ze gaan niet over jouw smaak.

## Anderen (fase 2)

- **Vriend**: iemand met wie je wederzijds bevriend bent: jullie zeiden allebei ja. Er is nooit eenzijdig volgen.
- **Vriendschapsverzoek**: de vraag om vrienden te worden; de ander kan ja of nee zeggen.
- **Activiteiten**: de eerste knop op Vrienden: wat je vrienden (of de mensen in een groep) kijken, beoordelen en bewaren.
  Eén regel daarvan is een activiteit.
- **Samen**: de pagina over jou en één vriend: welke films jullie allebei zagen, hoe jullie sterren verschillen, en wat jullie
  samen kunnen kijken.
- **Ongelezen**: de vierde knop op Vrienden: alleen gesprekken met nieuwe berichten.
- **Chat**: berichten tussen twee vrienden, of in een groep (de **groepschat**).
- **Groep**: vrienden bij elkaar (hooguit 250 mensen), met een zaal, een groepschat en wat iedereen deed. Wie hem maakt is
  **beheerder**: die kan de naam wijzigen, iemand uit de groep halen en een ander ook beheerder maken. (De echte versie staat klaar
  achter `flags.groepen`; nu zie je het voorbeeld.)
- **Zaal**: de bioscoopzaal bovenaan een groep, met op elke stoel iemand uit de groep. **Doek**: het scherm voorin de zaal;
  daar staat de laatste film van wie je aantikt.
- **Stemming**: een vraag in een groepschat welke film jullie kijken, met twee of drie films. Alleen in het voorbeeld.
- **Filmmaatje**: iemand met een vergelijkbare smaak, berekend uit alleen jullie eigen sterren. Geen vriend en
  niet om elkaar te ontmoeten. Alleen als je het zelf aanzet.
- **Openbaar / privé profiel**: openbaar = iedereen met de app ziet je films en cijfers; privé = alleen je vrienden. In de app heet
  die keuze **Wie ziet je films**: 'Iedereen' of 'Alleen vrienden'.

## De filmquiz

- **Filmquiz**: elke week 15 vragen over films uit één genre, woensdag om 20:00 voor iedereen tegelijk. De winnaar krijgt twee
  bioscoopkaartjes. In teksten in de app heet hij 'de quiz' of 'de filmquiz', nooit een kwis of een spel.
- **Quizgroep**: de groep van die week. Je geeft je er op zondag voor op, en na de quiz kun je er met elkaar chatten, tot hij op
  donderdag om 23:59 sluit. Geen gewone groep: hij heeft geen beheerder en je kunt er niemand bij zetten.
- **Quizpagina**: alles over de quiz van deze week: opgeven, de films, de knop om te spelen en de uitslag. **De kaart** bij Groepen
  brengt je erheen.
- **Aanmelding**: iemand die zich heeft opgegeven. Bij minder dan 5 aanmeldingen gaat de quiz niet door.
- **De zaal in**: het spel openen. Dat kan vanaf een kwartier voor de quiz.
- **Uitslag**: de **top 5** met namen en punten, en je eigen plek. Die komt op donderdag om 12:00. Op woensdag zie je alleen je punten.
- **Proefronde**: een week zonder kaartjes, om te proberen of alles werkt.
- **Gesprek met Fillem**: de chat waarin de winnaar het nieuws leest en de kaartjes krijgt. De beheerder van Fillem leest hem ook.
- **Invulkaartje**: het kaartje in dat gesprek waarop de winnaar de film, de bioscoop en de dag invult. Niet de bioscoopkaartjes zelf.
- **Gouden stoel**: de stoel van wie in één keer minstens 50 films importeerde. Je zit er in elke groep op.
- **Beheerder van Fillem**: wie de vragen maakt en de kaartjes stuurt (Laurens). Niet de beheerder van een groep.

## De app zelf

- **Maatje**: het figuurtje van de app (de klapper of de spoel). Het heet **Mizo**. In teksten in de app heet het
  "maatje" of bij naam (Mizo), nooit "mascotte". Staat sinds 13.12 uit (`flags.mascotte`); de code blijft bewaard.
- **Account**: je inlog met e-mail en wachtwoord. Je films staan daardoor veilig en op elke telefoon.
- **Filmpas** (kort: **pas**): de kaart met je naam, je gebruikersnaam, een kleur en je vier favoriete films. Hij vult zich terwijl je een
  account maakt, en staat daarna achter je naam bovenaan Instellingen. Wie al een account had, kan er een maken maar hoeft dat niet. Niet
  het **invulkaartje** van de quiz.
- **Code**: twee verschillende dingen. De code uit je mail (acht cijfers) bij een nieuw account of een nieuw wachtwoord, en **jouw code** op
  je filmpas, waarmee vrienden je kunnen toevoegen (fase 2).
- **Opnieuw beginnen** (tot 13.58: 'Alles wissen'): je films, cijfers en lijsten weg. Je account blijft bestaan, met wat over jou gaat: je naam, je
  foto, je pas en je streamingdiensten.
- **Account verwijderen**: alles weg, ook het account zelf. Daarna kun je niet meer inloggen.
- **Mijn gegevens downloaden**: een bestand met alles wat de app over je bewaart (AVG).
- **Backup**: alleen voor de ontwikkelaar tijdens het bouwen. Gebruikers maken nooit zelf een backup; hun gegevens
  staan automatisch in hun account.

## De website

- **Testversie**: de app op `test.fillem.nl`, met altijd een **slot** ervoor. Dat is de inlog van Cloudflare; pas daarna zie je Fillem.
- **Welkomstpagina**: wat je op de website ziet als je nog niet bent ingelogd. Bestaat niet in de iOS-app.
- **Downloadscherm**: wat je op een telefoon ziet in plaats van de website: alleen een knop naar de App Store. Het verschijnt zodra de app daarin staat.
- **Bezoeker**: iemand die op de website rondkijkt zonder account. Een bezoeker kan alles bekijken, maar niets bewaren, en heeft geen Profiel en geen Vrienden. Bestaat niet in de iOS-app.
- **Noodknop**: een schakelaar op afstand die meteen werkt. Er zijn er drie: `websiteDicht` (de website toont alleen nog 'Fillem is even dicht'),
  `appDicht` (hetzelfde voor de iPhone-app, voor allemaal of alleen voor te oude versies) en `tmdbUit` (alle gegevens van TMDB weg).
