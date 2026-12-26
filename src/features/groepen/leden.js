// Wie er in een groep zit, in woorden en op volgorde. De regel onder de naam: 'Milan, Jip, Sara en jij', en vanaf zes mensen '23 mensen'.
import { t, lijstTekst } from '../../core/i18n/index.js';

const NAMEN_TOT = 6;
/** aantal: hoeveel het er zijn, als leden er maar een paar van zijn. */
export function ledenTekst(leden, aantal = leden.length) {
  if (aantal >= NAMEN_TOT) return t('groepen.mensen', { n: aantal });
  if (leden.length === 1 && leden[0].jij) return t('groepen.alleenJij');
  return lijstTekst([...leden.filter(p => !p.jij).map(p => p.naam), ...(leden.some(p => p.jij) ? [t('groepen.jij')] : [])]);
}

const opNaam = (a, b) => a.naam.localeCompare(b.naam) || (a.id < b.id ? -1 : 1);   // twee mensen met dezelfde naam staan altijd in dezelfde volgorde
/** De ledenlijst: jij bovenaan, dan wie er nog meer beheerder is, en dan de rest op naam. → {boven, rest} */
export function opRij(leden) {
  const boven = p => !!(p.jij || p.beheerder);
  return { boven: leden.filter(boven).sort((a, b) => !!b.jij - !!a.jij || opNaam(a, b)), rest: leden.filter(p => !boven(p)).sort(opNaam) };
}
