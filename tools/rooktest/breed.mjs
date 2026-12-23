// Foto's van de app op een groot scherm (en ter vergelijking op een telefoon), met verzonnen films en getekende posters (nepfilms.mjs), dus ze mogen
// in git. Ingelogd op een nagebootste server; er gaat niets naar buiten. Nodig: een dev-server (npm run dev).
//   node tools/rooktest/breed.mjs http://localhost:5173/ --uit=<map> [--maat=laptop,tablet] [--alleen=start,film] [--taal=en] [--vlaggen=naam,naam] [--letters=130] [--soort=webp]
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { startChrome } from './tabbladen-chrome.mjs';
import { SCHERMEN, foto, klaarzetten, naarScherm } from './breed-schermen.mjs';

const args = process.argv.slice(2), url = args.find(a => !a.startsWith('--')), optie = (naam, anders = '') => (args.find(a => a.startsWith(`--${naam}=`)) || `--${naam}=${anders}`).slice(naam.length + 3);
const maten = optie('maat', 'laptop').split(','), alleen = optie('alleen').split(',').filter(Boolean), uit = resolve(optie('uit', 'Claude outputs/breed')), taal = optie('taal', 'nl'), soort = optie('soort', 'webp'), letters = +optie('letters', '0');
const vlaggen = optie('vlaggen').split(',').filter(Boolean).map(naam => ({ naam: naam.replace(/^!/, ''), aan: !naam.startsWith('!') }));
mkdirSync(uit, { recursive: true });

const schermen = SCHERMEN.filter(([n]) => !alleen.length || alleen.includes(n.replace(/^-/, '')));

const { opstelling, sluit } = await startChrome(url, {}), mis = [];
await Promise.all(maten.map(async m => {
  const o = await opstelling({ account: true, een: true, films: true, vlaggen }); await klaarzetten(o, m, taal); if (letters) await o.A.ev(`document.documentElement.style.fontSize='${letters}%'`);
  for (const s of schermen) {
    try { if (await naarScherm(o, s)) writeFileSync(`${uit}/${m}-${s[0]}.${soort}`, await foto(o, soort)) } catch (e) { mis.push(`${m} ${s[0]}: ${e.message}`) }
  }
  mis.push(...[...new Set(o.A.fouten)].map(f => `${m}: ${f}`)); await o.weg();
}));
await sluit(); console.log(`foto's in ${uit}${mis.length ? '\n' + mis.join('\n') : ''}`); process.exit(mis.length ? 1 : 0);
