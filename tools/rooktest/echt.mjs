// Vrienden met de echte bron in de test-Chrome: ingelogd bij een nagebootste server (webkit/nepvrienden.js en nepserver.js), zoals probeer.mjs --echt. Er gaat niets naar buiten.
import { readFileSync } from 'node:fs';

const lees = p => readFileSync(new URL(p, import.meta.url), 'utf8');
/** stand = wat er bijzonder is: '' (gewoon), 'geen-profiel', 'zonder-chat'… (webkit/nepvrienden.js). pas(demo) past de verzonnen mensen en wat ze deden aan voordat de server begint. */
export async function maakEcht({ A }, stand = '', pas = demo => demo) {
  const vlaggen = [...['accounts', 'vrienden', ...(stand === 'zonder-chat' ? [] : ['chat', 'groepen'])].map(naam => ({ naam, aan: true, waarde: null })), { naam: 'overzetten', aan: false, waarde: null }];
  await A.doe('Page.addScriptToEvaluateOnNewDocument', { source: `window.__nep=${JSON.stringify({ stand, vlaggen, demo: pas(JSON.parse(lees('../../docs/ontwerp/demo.json'))) })};localStorage.setItem('kb-vlaggen',JSON.stringify({at:Date.now(),rijen:window.__nep.vlaggen}));` });
  for (const p of ['./webkit/nepvrienden.js', './webkit/nepserver.js']) await A.doe('Page.addScriptToEvaluateOnNewDocument', { source: lees(p) });
  await A.herlaad();
}
