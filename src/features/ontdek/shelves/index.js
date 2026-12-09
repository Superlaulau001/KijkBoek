// Welke planken je ziet: per regio, en gesponsorde planken alleen met flags.gesponsord.
import { flags } from '../../../flags.js';
import nl from './nl.js';
import us from './us.js';

const PER_REGIO = { NL: nl, US: us };
export function shelvesFor(regio) {
  return (PER_REGIO[regio] || nl).filter(s => s.regios.includes(regio) && (s.bron !== 'sponsored' || flags.gesponsord));
}
export { SOURCES } from './sources.js';
