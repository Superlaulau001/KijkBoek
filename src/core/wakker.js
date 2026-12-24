// Het scherm blijft aan zolang iemand dat vraagt: tijdens de filmquiz ging je telefoon anders op zwart terwijl je op de start zit te wachten.
// Safari en de iOS-app kunnen dit vanaf iOS 16.4. Kan of mag het niet (je batterij is bijna leeg), dan gebeurt er niets.
import { opVoorgrond } from './levensloop.js';

const wie = new Set();
let slot = null, bezig = false;

async function bij() {
  if (!wie.size) { const s = slot; slot = null; try { await s?.release() } catch (e) { /* was al los */ } return }
  const lock = globalThis.navigator?.wakeLock;
  if (slot || bezig || !lock) return;
  bezig = true;
  try {
    const s = slot = await lock.request('screen');
    s.addEventListener('release', () => { if (slot === s) slot = null });   // de browser laat hem zelf los als je de app verlaat
  } catch (e) { /* mag nu niet */ } finally { bezig = false }
  if (!wie.size) bij();
}

/** naam: wie het vraagt, bijvoorbeeld 'quiz'. Het scherm mag pas weer uit als iedereen magSlapen zei. */
export const blijfWakker = naam => { wie.add(naam); return bij() };
export const magSlapen = naam => { wie.delete(naam); return bij() };
opVoorgrond(bij);
