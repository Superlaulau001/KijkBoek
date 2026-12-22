// Waar de inhoud van de nieuwe Ontdek vandaan komt. Nu alleen het voorbeeld; straks ook echte makers en filmhuizen
// (docs/plan-nieuw-ontdek.md, stap 4). Zonder bron toont de tab de oude Ontdek (screen.js).
import { flags } from '../../flags.js';
import * as demo from './demo/bron.js';

export const bron = () => (flags.ontdekDemo ? demo : null);
