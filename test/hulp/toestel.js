// Een toestel zonder iets van de vorige keer: de bewaarde lijsten en berichten weg (core/gedeeld/bewaard.js). vergeetChat() en zo wissen alleen het geheugen,
// zoals wanneer je de app sluit.
import { cacheDel, cacheKeys } from '../../src/core/cache.js';
export const leegToestel = () => { for (const p of ['kb-soc-', 'kb-post-']) cacheKeys(p).forEach(cacheDel) };
