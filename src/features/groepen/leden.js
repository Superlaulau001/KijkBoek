// De regel onder de naam van een groep: 'Milan, Jip, Sara en jij', en vanaf zes mensen '23 mensen'.
import { t, lijstTekst } from '../../core/i18n/index.js';

const NAMEN_TOT = 6;
export function ledenTekst(leden) {
  if (leden.length >= NAMEN_TOT) return t('groepen.mensen', { n: leden.length });
  if (leden.length === 1 && leden[0].jij) return t('groepen.alleenJij');
  return lijstTekst([...leden.filter(p => !p.jij).map(p => p.naam), ...(leden.some(p => p.jij) ? [t('groepen.jij')] : [])]);
}
