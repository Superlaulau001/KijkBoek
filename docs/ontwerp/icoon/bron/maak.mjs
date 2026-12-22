// Tekent alle icoonopties opnieuw, 1 tot en met 30: node docs/ontwerp/icoon/bron/maak.mjs
import { writeFileSync } from 'node:fs';
import { svg } from './hulp.mjs';
import { iconen } from './iconen.mjs';
import { iconen2 } from './iconen2.mjs';
[...iconen, ...iconen2].forEach(([naam, , teken], i) => {
  const bestand = `${String(i + 1).padStart(2, '0')}-${naam}.svg`;
  writeFileSync(new URL('../' + bestand, import.meta.url), svg(teken()));
  console.log('  ' + bestand);
});
