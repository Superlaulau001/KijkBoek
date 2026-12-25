// Een antwoord aanraken. De app telt hier zelf wat elke vinger doet, en wacht niet op de klik van de browser. Een iPhone maakt namelijk van twee vingers tegelijk
// één klik, precies ertussenin: dan lag er een antwoord vast dat niemand aanraakte. Van een halve seconde drukken maakt hij geen klik, en je allereerste klik
// komt soms pas na een paar seconden. Hier telt een antwoord zodra een vinger (of de muis) die erop neerkwam, er ook weer loslaat.

/** Zoveel pixels verschuift een vinger vanzelf. Verder, en niet meer op dezelfde rij: dan bedacht je je. */
const SPELING = 20;
/** Zo lang (ms) na het loslaten hoort een klik nog bij die vinger. Ruim: op een drukke iPhone-simulator kwam hij pas na 2,7 seconden. Tikte je net voor de volgende
 *  vraag al op een rij, dan zou die klik hem alsnog beantwoorden. */
const KLIK = 5000;
const rijVan = el => el?.closest('.qantw');

/**
 * el: de laag. kies(nr): dit antwoord is het. hoort(): waar een aanraking nu bij hoort (bij elke vraag iets anders), of null als hij niets doet. Is dat bij het
 * loslaten anders dan bij het neerkomen, dan telt hij niet. Zo beantwoordt een vinger die er al lag, nooit de volgende vraag.
 */
export function volgVingers(el, hoort, kies) {
  const liggen = new Map();   // elke vinger die nu op een antwoord ligt: {rij, bij, x, y}
  let los = -KLIK;
  el.addEventListener('pointerdown', e => {
    const rij = rijVan(e.target), bij = hoort(); liggen.delete(e.pointerId);
    if (rij && bij && !e.button) liggen.set(e.pointerId, { rij, bij, x: e.clientX, y: e.clientY });   // button: alleen de gewone muisknop
  });
  for (const soort of ['pointerup', 'pointercancel']) el.addEventListener(soort, e => {
    const v = liggen.get(e.pointerId); liggen.delete(e.pointerId); los = performance.now();
    if (soort === 'pointercancel' || !v || v.bij !== hoort()) return;
    if (Math.hypot(e.clientX - v.x, e.clientY - v.y) < SPELING || rijVan(document.elementFromPoint(e.clientX, e.clientY)) === v.rij) kies(+v.rij.dataset.quizKies);
  });
  // De klik die de browser er daarna van maakt, telt niet nog een keer. Van VoiceOver en het toetsenbord komt er alleen een klik: die gaat gewoon door.
  el.addEventListener('click', e => { if (e.detail && performance.now() - los < KLIK && rijVan(e.target)) e.stopPropagation() }, true);
}
