// Het portret van Yara groter tekenen (dezelfde tekening), voor een groot scherm. Uitvoer: ../samen/demo/beeld/m-omslag-groot.webp.
import { mkdtempSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { fileURLToPath } from 'node:url';
const T = mkdtempSync(join(tmpdir(), 'omslag-')) + '/', pad = p => fileURLToPath(new URL(p, import.meta.url)), O = pad('../../../ontdek/');
const { chrome } = await import(O + 'bouw/chrome.mjs'), { omslag } = await import(O + 'teken/mensen.mjs');
const c = await chrome({ breed: 390, hoog: 580, schaal: 3.2, mobiel: false });
writeFileSync(T + 'omslag.html', `<!doctype html><meta charset="utf-8"><style>body{margin:0}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" width="390" height="580" viewBox="0 0 390 580">${omslag()}</svg>`);
await c.maat(390, 580, 3.2); await c.ga('file://' + T + 'omslag.html', 200); await c.foto(pad('../samen/demo/beeld/m-omslag-groot.webp'), { clip: { x: 0, y: 0, width: 390, height: 580 }, format: 'webp', quality: 88 }); c.sluit(); process.exit(0);
