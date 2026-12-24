// Het verloop van een avond in de zaal: wat hoort er op dit moment te zien te zijn? Puur rekenwerk uit de klok (test/bioscoopavond-zaal.test.js).
import { FILM, GORDIJN, STROOK } from '../klok.js';
import { DUUR } from './maten.js';

/** Het gordijn hangt stil en dicht. */
export const DICHT = -1;
/** Zoveel seconden na de film begint het gordijn te sluiten, en zoveel later gaat het licht aan en verschijnt wie de film maakte. */
const SLUIT = 1.5, LICHT_AAN = 5, WIE = SLUIT + DUUR + 1;

/**
 * fase en sinds komen uit avond() in klok.js. zit = je zit op je stoel. na = seconden sinds jouw film klaar is, of null: wie pauzeerde, is later klaar.
 * stil = 'Verminder beweging' staat aan: dan is er geen aftelstrook, en is het gordijn in één keer open of dicht.
 * plek: 'deur', 'stoel' of 'film' (iets dichterbij). zaal en voet: hoe sterk het zaallicht en het voetlicht branden. gordijn: DICHT, 0 = begint te
 * schuiven, DUUR = open. aftel: hoe ver de aftelstrook is in seconden, of null. film: je ziet het doek met de film. tekst: er staat tekst op het gordijn.
 * tempo: hoe snel het licht verandert.
 */
export function verloop({ fase, sinds, zit, na, stil = false }) {
  const dicht = { gordijn: DICHT, aftel: null, film: false };
  // bij de deur: vóór openingstijd brandt er maar een beetje licht, en tijdens de film is het donker
  if (!zit) return { ...dicht, plek: 'deur', tekst: false, tempo: 2.5, ...(fase === 'dicht' ? { zaal: .3, voet: .5 } : fase === 'film' ? { zaal: .13, voet: .3 } : { zaal: 1, voet: 1 }) };
  if (na !== null) {
    const g = stil && na > SLUIT ? DICHT : DUUR - Math.max(0, na - SLUIT), open = g > -.7;
    return {
      plek: na < LICHT_AAN ? 'film' : 'stoel', gordijn: open ? g : DICHT, aftel: null, film: open, tekst: na > WIE, tempo: .9,
      zaal: na < SLUIT ? .012 : na < LICHT_AAN ? .3 : 1, voet: na < .5 ? 0 : 1
    };
  }
  if (fase !== 'film') return { ...dicht, plek: 'stoel', zaal: 1, voet: 1, tekst: true, tempo: 2.5 };
  const film = sinds >= FILM, g = stil ? (film ? DUUR : DICHT) : Math.min(sinds - GORDIJN, DUUR + 5);   // eerst dimt het licht, dan pas gaat het gordijn open
  return {
    plek: 'film', gordijn: Math.max(g, DICHT), film, aftel: !stil && !film && sinds >= STROOK ? sinds - STROOK : null,
    zaal: g > 1 ? .012 : .34, voet: g > 2.5 ? 0 : 1.15, tekst: false, tempo: 1
  };
}
