// Waar de inhoud van Ontdek vandaan komt: echte makers en filmhuizen (flags.ontdekNieuw) zodra er genoeg zijn, anders het
// voorbeeld (flags.ontdekDemo). Zonder allebei staat er een korte uitleg (insturen.js).
import { flags } from '../../flags.js';
import * as demo from './demo/bron.js';
import * as echt from './echt-bron.js';

export const bron = () => (echt.klaar() ? echt : flags.ontdekDemo ? demo : null);
