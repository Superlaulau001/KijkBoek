// De ene plek waar features zich aanmelden (tabs, sheets, routes, acties, teksten).
// Volgorde = volgorde van registreren. Zie docs/nieuwe-functie.md om een feature toe te voegen.
import './instellingen/index.js';
import './mijnprofiel/index.js';   // fase 2 (S1): 'Profiel' in Instellingen (flags.vrienden), boven 'Account'
import './filmpas/index.js';       // je filmpas: de kleur en je vier films (de kaart zelf: ui/pas.js)
import './vrienden/index.js';      // tab Vrienden; hier zodat 'Geblokkeerde mensen' in Instellingen onder 'Profiel' staat (S2)
import './welkom/index.js';    // website: de voorkant als je niet bent ingelogd (flags.welkom), en 'Fillem is even dicht' (de noodknop, core/dicht.js), ook in de iOS-app
import './account/index.js';   // fase 1: inlogpoort en 'Account' in Instellingen (flags.accounts)
import './bezoek/index.js';    // website: rondkijken zonder account (flags.zonderAccount)
import './dev/index.js';
import './import/index.js';
import './film/index.js';
import './reviews/index.js';   // fase 2 (S4): openbare reviews (flags.reviews + flags.vrienden)
import './chat/index.js';      // fase 2 (S7): chat 1-op-1 (flags.chat + flags.vrienden)
import './groepen/index.js';   // groepen met hun bioscoopzaal (deel Groepen in de Vrienden-tab)
import './quiz/index.js';      // de filmquiz van de week: een kaart bovenaan Groepen, de quizpagina en het spelen (flags.quiz, of flags.quizDemo bij het voorbeeld)
import './quizprijs/index.js';   // de berichten van Fillem over de filmquiz, het kaartje van de winnaar en de bioscoopkaartjes
import './melden/index.js';    // fase 2 (S6b): melden en verbergen (flags.melden)
import './beheer/index.js';    // fase 2 (S6c): meldingen afhandelen, alleen voor beheerders (flags.melden)
import './makers/index.js';    // fase 3: zelf makers op Ontdek zetten, alleen voor een beheerder (flags.makersBeheer)
import './quizbeheer/index.js';   // de filmquiz klaarzetten, nakijken en de kaartjes sturen, alleen voor een beheerder (flags.quizBeheer)
import './persoon/index.js';
import './lijsten/index.js';
import './kijklijst/index.js';
import './dagboek/index.js';
import './profiel/index.js';
import './start/index.js';
import './zoeken/index.js';
import './ontdek/index.js';
import './snelraten/index.js';
import './clips/index.js';
import './mascotte/index.js';
import './meting/index.js';     // opstartmeting bekijken en delen (flags.meten, alleen om te testen): onderaan bij de acties in Instellingen
