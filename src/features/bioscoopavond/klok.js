// De klok van een avond: puur rekenwerk, zonder browser (test/bioscoopavond-klok.test.js).
// Wat er in de zaal gebeurt, volgt altijd uit hoe laat het is. Er wordt dus nooit geteld: ga je even naar een ander tabblad, of slaapt je laptop,
// dan klopt alles meteen weer als je terugkomt. Nu is het nog de klok van het toestel; bij samen kijken komt de tijd van de server.
import { pad } from '../../core/format.js';

/** Zoveel seconden voor het begin gaat de zaal open. */
export const OPEN = 15 * 60;
/** Wat er na de begintijd gebeurt, in seconden: eerst dimt het licht, dan komt de aftelstrook, dan schuift het gordijn open, en dan begint de film. */
export const STROOK = 1.7, GORDIJN = 2.4, FILM = 8.7;
const HALF_UUR = 30 * 60e3;

/**
 * Hoe ver is de avond? nu en begin zijn tijdstippen in milliseconden, duur is de lengte van de film in seconden.
 * fase: 'dicht', 'open' (je kunt gaan zitten), 'film' (vanaf de begintijd: licht, gordijn en film) of 'na'
 * tot: seconden tot het begin, daarna 0. sinds: seconden na het begin, daarvoor negatief. film: waar de film nu is, in seconden; negatief = nog niet begonnen
 */
export function avond({ nu, begin, duur }) {
  const sinds = (nu - begin) / 1000, film = sinds - FILM;
  return { fase: sinds < -OPEN ? 'dicht' : sinds < 0 ? 'open' : film < duur ? 'film' : 'na', tot: Math.max(0, -sinds), sinds, film };
}

/** De proeffilm draait elk heel en half uur. Dit is het begin van de voorstelling die nu bezig is, en anders van de volgende. */
export function volgendBegin(nu, duur) {
  const vorige = Math.floor(nu / HALF_UUR) * HALF_UUR;
  return avond({ nu, begin: vorige, duur }).fase === 'film' ? vorige : vorige + HALF_UUR;
}

/** De tijd die nog rest, zoals hij op het gordijn staat: '14:32'. */
export const aftelTijd = tot => { const s = Math.ceil(tot); return Math.floor(s / 60) + ':' + pad(s % 60) };
/** Hele minuten om te lezen, minstens 1. */
export const minuten = sec => Math.max(1, Math.round(sec / 60));
