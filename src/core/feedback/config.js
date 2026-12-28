// Koppel hier per gebeurtenis een trilling, geluid en/of animatie. Leeg = niets.
//   haptic: 'licht' | 'middel' | 'zwaar' | 'selectie' | 'gelukt' | 'waarschuwing' | 'fout'
//   sound:  bestandsnaam in public/sounds/ (bijv. 'tik.mp3')
//   anim:   naam van een animatie die een feature registreert met onAnim()
export const FEEDBACK = {
  'film-beoordeeld': { haptic: 'gelukt' }, 'cijfer-bijgewerkt': { haptic: 'licht' },
  'toegevoegd-aan-kijklijst': { haptic: 'licht' },
  'van-kijklijst-gehaald': { haptic: 'licht' },
  'lijst-gewijzigd': { haptic: 'licht' },
  'film-gekozen': { haptic: 'middel' },     // 'Kies er een' in een lijst
  'rij-gepakt': { haptic: 'middel' }, 'rij-schuift': { haptic: 'selectie' },   // een film verslepen: je hebt hem vast, en elke plek die je passeert
  'ster-tik': { haptic: 'selectie' },        // vegen over de sterren: elke halve ster die je passeert
  'cijfer-los': { haptic: 'middel' },        // losgelaten: dit is je cijfer
  'cijfer-vol': { haptic: 'gelukt' },        // losgelaten op 5,0
  'tab-wissel': {},                          // hier aanzetten als je wilt
  'sheet-open': {},
  'mijlpaal': { haptic: 'gelukt' },
  'gelukt': {},
  // het maatje (features/mascotte): op het moment zelf, niet aan het begin van de actie
  'mascotte-klap': { haptic: 'licht' },      // klep (of mond van de spoel) klapt dicht
  'mascotte-landing': { haptic: 'licht' },   // landing na de sprong bij juichen
  'mascotte-klapje': { haptic: 'selectie' }, // de mini-klapjes bij juichen
  'maatje-gekozen': { haptic: 'selectie' },  // ander maatje gekozen in Instellingen
  'quiz-mee': { haptic: 'gelukt' },          // filmquiz: je doet mee
  'quiz-gekozen': { haptic: 'selectie' },    // filmquiz: je antwoord staat vast
  'quiz-vraag': { haptic: 'licht' },         // een nieuwe vraag: ook te voelen als je even niet kijkt
  'quiz-goed': { haptic: 'gelukt' }, 'quiz-fout': { haptic: 'middel' },
  'quiz-tik': { haptic: 'selectie' },        // filmquiz: de laatste drie seconden, zolang je nog niet koos
  'zaal-stoel': { haptic: 'selectie' },      // stoel gekozen in de zaal van een groep
  'gestemd': { haptic: 'selectie' },         // stem in een groep
  'ingelogd': { haptic: 'gelukt' },          // inlogpoort: ingelogd of account bevestigd
  'bericht-uit': { haptic: 'licht' },        // chat: je bericht is aangekomen op de server
  'gemeld': { haptic: 'gelukt' },            // melden: je melding is aangekomen
  'beheer-besluit': { haptic: 'licht' },    // beheer: een melding is afgehandeld
  'fout': { haptic: 'fout' }
};
