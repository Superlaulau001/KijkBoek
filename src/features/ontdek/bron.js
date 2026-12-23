// Waar de inhoud van Ontdek vandaan komt: echte makers (flags.ontdekNieuw) zodra er genoeg zijn, anders het voorbeeld
// (flags.ontdekDemo). Filmhuizen staan er alleen bij met flags.filmhuizen. Zonder allebei staat er een korte uitleg (insturen.js).
import { flags } from '../../flags.js';
import * as demo from './demo/bron.js';
import * as echt from './echt-bron.js';

export const bron = () => (echt.klaar() ? echt : flags.ontdekDemo ? demo : null);
