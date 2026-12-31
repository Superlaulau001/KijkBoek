// Alle vlaggen op één plek. Nieuwe functies staan uit tot ze af zijn.
// Dit zijn de standaardwaarden. Op afstand kan een vlag aan of uit (tabel app_vlaggen), voor iedereen of vanaf een versie: core/opafstand.js.
export const flags = {
  clips: false,       // trailers via YouTube: uit, geen YouTube-speler in de app (code blijft bewaard)
  venster: true,     // lange lijsten in blokken (core/venster.js): alleen wat rond het scherm staat, ook met duizenden films. Uit = alles in één keer
  tabbladen: true,   // website: meer tabbladen naast elkaar raken niets van elkaar kwijt en werken elkaar bij (core/store/tabbladen.js en bewaren.js).
                      // Doet niets in de iOS-app: daar is maar één venster. Uit = noodrem, dan werkt elk tabblad alsof het alleen is
  adressen: true,    // website: elk scherm een eigen adres, en de terugknop van de browser gaat één stap terug (core/adres.js).
                      // Doet niets in de iOS-app: daar is geen adresbalk. Uit = noodrem, dan opent elk adres gewoon Start
  grootScherm: true, // website: op een tablet of laptop het menu links en elk scherm over de hele breedte (core/groot.js en groot.css per onderdeel).
                      // Doet niets op een telefoon en niet in de iOS-app. Uit = noodrem, dan staat alles in een smalle strook in het midden
  welkom: true,      // website: een welkomstpagina vóór het inloggen, met het vel postzegels (features/welkom). Aan sinds 23 december 2026 (keuze A van Laurens).
                      // Doet niets in de iOS-app: die begint bij inloggen. Uit = noodrem, dan begint de website daar ook
  zonderAccount: true, // website: rondkijken zonder account (core/bezoek.js). Alles bekijken mag; voor je eigen films, je profiel en je vrienden vraagt de
                      // app om een account. Werkt alleen waar TMDB zonder account kan, en dat is nu alleen de testserver op de Mac. In een build staat de
                      // inlogpoort er gewoon voor, tot TMDB schriftelijk ja zegt (docs/plan-website.md). Doet niets in de iOS-app. Uit = noodrem
  telefoonApp: true, // website: op een telefoon zie je alleen een knop naar de App Store, niet de website (core/telefoon.js). Keuze van Laurens, 24 december 2026.
                      // Gaat vanzelf aan zodra APP_STORE is ingevuld (app.config.js). Doet niets op een tablet of laptop en niet in de iOS-app. Uit = noodrem
  websiteDicht: false, // website: noodknop, alleen op afstand (app_vlaggen): aan = je ziet alleen nog 'Fillem is even dicht' (core/dicht.js). Doet niets in de iOS-app
  appDicht: false,   // hetzelfde voor de iOS-app. Staat er een versie bij, dan alleen voor apps die ouder zijn. Doet niets op de website
  bewegingen: true,  // de overgangen die Laurens op 31 december 2026 koos (src/ui/beweeg): tekens die wisselen, het vak dat naar je keuze gaat, de gloed, en de rest.
                      // Met 'Verminder beweging' op het toestel staan ze vanzelf uit. Uit = noodrem, dan verspringt alles gewoon, zoals daarvoor
  instellingenLijst: true, // Instellingen als lijst (ontwerp 'De lijst', keuze van Laurens op 31 december 2026): alles op één scherm, rechts wat er gekozen is, en elke
                      // regel een eigen pagina (features/instellingen/lijst.js). Uit = noodrem, dan staat het oude scherm 'Gegevens' er weer
  filmpas: true,      // een account maken in drie korte stappen, waarin je filmpas zich vult (ontwerp 'Je filmpas', keuze van Laurens op 31 december 2026), en die pas
                      // achter je naam in Instellingen (features/account/maken-*.js en features/filmpas). Uit = noodrem, dan staat het oude formulier er weer
  adresWijzigen: false, // je e-mailadres veranderen (Instellingen → Account): een code naar het nieuwe adres. Aan zodra de mail met die code op de server staat en Laurens
                      // zegt hoe streng het moet: docs/adres-live.md. Tot dan staat je adres er alleen. Je wachtwoord veranderen kan altijd
  penKeuze: true,     // Chat: de pen waaiert open met een nieuw gesprek, een nieuwe groep en een vriend toevoegen (features/chat/pen.js).
                      // Uit = noodrem, dan opent de pen meteen Nieuw gesprek, zoals daarvoor
  zoekInEigen: true,  // een loep op Profiel bij Films (zoek in je eigen films) en bij Chat (zoek een gesprek): ui/loep.js. Uit = noodrem, dan staan ze er niet
  posterCacheNative: true, // iOS-app: posters zelf bewaren (core/posters.js), op het web doet de service worker dat; aan om te testen op de iPhone
  tikBovenaan: true,  // iOS-app: tik op de statusbalk = naar boven (core/bovenaan.js, via @capacitor/status-bar)
  mascotte: false,   // het maatje van de app (klapper of spoel, kiezen in Instellingen): UIT sinds 22 december 2026, Laurens wil hem voor nu niet
                      // gebruiken. De code blijft bewaard; true = overal terug, met de twee vlaggen hieronder. Zie docs/mascotte.md
  maatjeGroet: true,  // (alleen als mascotte aan staat) het maatje groet bij elke volledige start, en bij terugkomen de eerste keer op een nieuwe dag (features/mascotte/groet.js)
  mascottePlekken: true,   // (alleen als mascotte aan staat) test: maatje op Start en Cijfers (tik = beweging); plekken zijn voorlopig
  devBackup: true,    // backup-export/import: alleen tijdens het bouwen, uit bij de release
  meten: true,        // opstartmeting (core/meting, Instellingen → Opstartmeting): alleen om te testen, uit vóór de App Store (RELEASE=1 bewaakt dat)
  accounts: true,     // verplicht inloggen bij de eerste start (fase 1); praat met het project in core/auth/project.js (sinds A4: het echte)
  overzetten: true,   // bij het eerste inloggen je lokale films naar het account zetten (fase 1; aan sinds A4 met akkoord, 10 december).
                      // Eerst een kopie (core/store/kopie.js), dan alles in één keer (core/store/adopt.js)
  tmdbServer: true,   // TMDB via de Edge Function tmdb (sleutel alleen op de server; alleen als je bent ingelogd). Aan sinds
                      // 11 december (functie + TMDB_TOKEN op het echte project). Sinds 12 december zit de sleutel niet meer in de
                      // build: alleen de testserver (rooktest, uitgelogd) gaat nog rechtstreeks met VITE_TMDB_KEY
  tmdbUit: false,     // noodknop, alleen op afstand (app_vlaggen): aan = alle TMDB-gegevens weg en geen TMDB meer (core/tmdb/noodknop.js)
  kaartjes: false,    // GEPARKEERD (zie docs/plan-ontdek.md). Filmscherm: knop 'Kaartjes en speeltijden' als de film nu in de bioscoop draait in NL (features/film/kaartjes.js).
                      // Uit: de link naar Filmladder klopte in de proef maar bij 7 van 12 films (zie plan-ontdek, 'Kaartjesknop'); eerst de linkvorm kiezen
  vrienden: false,    // echte vrienden i.p.v. de huidige demo (fase 2)
  zoekVrienden: true, // Zoeken: in hetzelfde veld ook vrienden zoeken, met een knop onder het veld (features/zoeken/waar.js), en daar ook vrienden toevoegen.
                      // Doet alleen iets als de tab Vrienden er is. Uit = noodrem, dan zoek en vraag je mensen weer in Nieuw gesprek
  lijstSlepen: true,  // Lijsten: je films zelf op volgorde slepen (features/lijsten/rijen-sleep.js). Uit = noodrem: dan is die keuze er niet, en haal je op die pagina alleen films weg.
  zoekMakers: true,   // Zoeken: in hetzelfde veld ook regisseurs, acteurs en studio's zoeken (features/zoeken/makers-logic.js). Uit = noodrem, dan is die knop er niet.
                      // Staan ze allebei uit, dan komen er geen knoppen, en schuift het veld niet omhoog
  reviews: false,     // openbare reviews (fase 2, S4): keuze bij het schrijven, reviews van anderen onder de film, eenmalige vraag.
                      // Werkt alleen samen met vrienden (een openbare review vraagt een profiel). Op afstand pas aan vanaf versie 13.57, en eerst migratie 50 op het
                      // project: een oudere app stuurt niet mee dat je zelf voor openbaar koos, en dan blijft je review privé
  vriendenDemo: true, // de demo-tab Vrienden (nepmensen, nepchats): aan zolang Laurens test (ook in de iOS-app); vóór stap 11 beslissen, uit vóór de App Store (RELEASE=1 bewaakt dat)
  ontdekDemo: true,   // de nieuwe Ontdek met verzonnen makers en filmhuizen (features/ontdek/demo): aan zolang Laurens test (ook in de iOS-app),
                      // uit vóór de App Store (RELEASE=1 bewaakt dat). Staan alle drie de vlaggen van Ontdek uit, dan is de tab er niet. Zie docs/plan-nieuw-ontdek.md
  ontdekBekend: true, // Ontdek met bekende regisseurs: echte foto's en films van TMDB (features/ontdek/bekend). Gaat vóór de verzonnen makers van ontdekDemo. Alleen voor
                      // de testversie: deze mensen doen niet mee met Fillem, dus uit vóór de App Store (RELEASE=1 bewaakt dat). Wie erop staat: bekend/lijst.js
  ontdekNieuw: true,  // Ontdek met echte makers en filmhuizen uit de database (migratie 25, 26 en 33, op beide projecten). Gaat vóór het voorbeeld
                      // zodra er een maker van de week en drie andere makers zijn (met filmhuizen aan: drie filmhuizen). Zijn dat er in de App Store te weinig, dan
                      // is de tab er niet; hij verschijnt vanzelf (teZien in features/ontdek/bron.js). Zie docs/plan-nieuw-ontdek.md, stap 4
  makersBeheer: true, // Instellingen → Makers op Ontdek: zelf makers toevoegen, plaatsen en weer weghalen (features/makers). Alleen een beheerder ziet het, en de server
                      // controleert dat bij elk verzoek zelf. Werkt met de tabellen van migratie 25 en 26. Zie docs/plan-makers-scherm.md
  chat: false,        // chat 1-op-1 (fase 2, S7): Chats in de Vrienden-tab, 'Chatten' op een profiel, film sturen. Werkt alleen
                      // samen met vrienden; op het echte project pas aan na S6 (moderatie)
  melden: false,      // melden en verbergen (fase 2, S6): 'Melden' bij reviews, berichten en profielen van anderen en bij
                      // TMDB-reviews, 'Verberg' bij TMDB-reviews, en Instellingen → Meldingen voor beheerders. Moet aan zodra
                      // vrienden, reviews of chat aan staan (Apple 1.2; RELEASE=1 bewaakt dat); eerst migratie 15 + 16 op het project
  groepen: false,     // groepen met chat (fase 2)
  push: false,        // pushmeldingen (fase 2)
  festivals: false,   // fase 3
  filmhuizen: false,  // Ontdek: de filmstraat met filmhuizen, het programma en 'Zie hem in een filmhuis' bij de maker. UIT sinds 23 december 2026: Laurens wil
                      // op Ontdek voor nu alleen jonge filmmakers. De code blijft bewaard; true = de straat is terug
  bioscoopavond: true, // de knop naar Fillem's Cinema in het menu links (core/bioscoop.js), op de website: een proef met onze eigen filmspeler op de losse pagina
                      // /bioscoopavond (docs/plan-bioscoopavond.md). Doet alleen iets op test.fillem.nl, want alleen in die build zit de pagina (tools/website.mjs).
                      // Dus niets in de iOS-app en niet op fillem.nl. Uit = noodrem voor de knop; op de testserver op de Mac staat hij er altijd
  quiz: false,        // de filmquiz van de week met de server (features/quiz, docs/plan-quiz.md). Werkt alleen samen met vrienden, chat, groepen, melden en goud, en pas als
                      // migratie 37 t/m 41 op het project staan. Zet je hem uit terwijl er een quiz loopt, dan ziet niemand die meer: zet dan liever in het
                      // beheerscherm 'Quiz aan' uit, dan loopt de week gewoon af
  quizBeheer: false,  // Instellingen → Filmquiz: genre, films, vragen, uitslag en kaartjes (features/quizbeheer). Alleen een beheerder ziet het, en de server controleert
                      // dat bij elk verzoek zelf. Aan zodra migratie 38 t/m 41 op het project staan
  quizDemo: true,     // de voorbeeldquiz bij het voorbeeld van Vrienden (features/quiz/demo): een week die je zelf doorloopt. Aan zolang Laurens test (ook in de
                      // iOS-app), uit vóór de App Store (RELEASE=1 bewaakt dat)
  goud: false,        // de gouden stoel: onthouden dat je minstens 50 films importeerde (voorkeur 'import'). Aan zodra migratie 37 op het project staat: eerder weigert de
                      // server die voorkeur. In het voorbeeld van Vrienden zie je de gouden stoelen altijd
  profielSync: false, // je profielfoto, je naam en je zin bovenaan je profiel (features/profiel/mij-logic.js) ook op je account bewaren. Aan zodra migratie 44 op het
                      // project staat: eerder kent de server ze niet. Zolang hij uit staat, staan ze alleen op dit toestel; daarna gaan ze vanzelf mee
  pasSync: false,     // hetzelfde voor de kleur van je filmpas (features/filmpas). Aan zodra migratie 58 op het project staat
  fouten: true,       // foutmeldingen uit de app tellen op de server (core/fouten.js, migratie 48): geen naam, geen account, geen titels. Kent de server het nog
                      // niet, dan gebeurt er niets. Uit = noodrem
  regioUS: false,     // regio-keuze US (later)
  gesponsord: false,  // gesponsorde plank op Ontdek: commercieel, eerst TMDB-licentie nodig
  donaties: false     // commercieel, eerst TMDB-licentie nodig
};
