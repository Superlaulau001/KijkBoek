// Foto's van de app op een groot scherm (en ter vergelijking op een telefoon), met verzonnen films en getekende posters (nepfilms.mjs), dus ze mogen
// in git. Ingelogd op een nagebootste server; er gaat niets naar buiten. Nodig: een dev-server (npm run dev).
//   node tools/rooktest/breed.mjs http://localhost:5173/ --uit=<map> [--maat=laptop,tablet] [--alleen=start,film] [--taal=en] [--vlaggen=naam,naam] [--letters=130] [--soort=webp] [--naam="Noor Visser"]
//   --naam: zo heet je, met een profiel op de nagebootste server (gebruikersnaam en code; zie je met --vlaggen=vrienden,!vriendenDemo). Meldingen kunnen dan ook, net als in de iOS-app.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { LAURA, startChrome } from './tabbladen-chrome.mjs';
import { nepLeden } from './nepleden.mjs';
import { MET_PROFIEL, MET_VRIENDEN, SCHERMEN, ZONDER_PROFIEL, foto, klaarzetten, naarScherm } from './breed-schermen.mjs';

const args = process.argv.slice(2), url = args.find(a => !a.startsWith('--')), optie = (naam, anders = '') => (args.find(a => a.startsWith(`--${naam}=`)) || `--${naam}=${anders}`).slice(naam.length + 3);
const maten = optie('maat', 'laptop').split(','), alleen = optie('alleen').split(',').filter(Boolean), uit = resolve(optie('uit', 'Claude outputs/breed')), taal = optie('taal', 'nl'), soort = optie('soort', 'webp'), letters = +optie('letters', '0');
const vlaggen = optie('vlaggen').split(',').filter(Boolean).map(naam => ({ naam: naam.replace(/^!/, ''), aan: !naam.startsWith('!') }));
mkdirSync(uit, { recursive: true });

const naam = optie('naam'), leden = !naam ? null : nepLeden({ profielen: { [LAURA.id]: { gebruikersnaam: naam.toLowerCase().replace(/[^a-z0-9]/g, ''), weergavenaam: naam, bio: null, openbaar: true, code: 'kx4p7tqm', reviews_gevraagd: false, created_at: '2026-12-31T10:00:00Z' } }, geblokkeerd: [{ gebruikersnaam: 'daan_kijkt', weergavenaam: 'Daan de Wit' }] });
const echt = naam && vlaggen.some(v => v.naam === 'vrienden' && v.aan), nietNu = [...(naam ? ZONDER_PROFIEL : MET_PROFIEL), ...(echt ? [] : MET_VRIENDEN)];
const schermen = SCHERMEN.filter(([n]) => (alleen.length ? alleen.includes(n.replace(/^-/, '')) : !nietNu.includes(n)));

const { opstelling, sluit } = await startChrome(url, {}), mis = [];
await Promise.all(maten.map(async m => {
  const o = await opstelling({ account: true, een: true, films: true, vlaggen, leden }); await klaarzetten(o, m, taal, naam); if (letters) await o.A.ev(`document.documentElement.style.fontSize='${letters}%'`);
  for (const s of schermen) {
    try { if (await naarScherm(o, s)) writeFileSync(`${uit}/${m}-${s[0]}.${soort}`, await foto(o, soort)) } catch (e) { mis.push(`${m} ${s[0]}: ${e.message}`) }
  }
  mis.push(...[...new Set(o.A.fouten)].map(f => `${m}: ${f}`)); await o.weg();
}));
await sluit(); console.log(`foto's in ${uit}${mis.length ? '\n' + mis.join('\n') : ''}`); process.exit(mis.length ? 1 : 0);
