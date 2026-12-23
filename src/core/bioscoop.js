// De bioscoopzaal (de knop onder Profiel in het menu links): een losse pagina van de website, los van de app. Hier staat alleen waar hij is en of hij er is.
// De pagina zelf is een proef en hoort niet bij de app: zie docs/plan-bioscoopavond.md en regel 11 in tools/check-regels.mjs.
import { flags } from '../flags.js';

export const ZAAL = '/bioscoopavond';
/** Op de testserver is de pagina er altijd. In een build zit hij nog niet; komt hij daar later in, dan gaat hij open met de vlag. */
export const zaalOpen = () => !!(import.meta.env?.DEV || flags.bioscoopavond);
