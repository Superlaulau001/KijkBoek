// render.mjs [begin van naam...]: maakt alle nieuwe beelden als webp.
import { chrome } from '../bouw/chrome.mjs'; import { FILMS } from './films.mjs'; import { M, mens, omslag, klassenfoto } from './mensen.mjs'; import { straat, huisbeeld, ORDE } from './straat.mjs'; import { stippen } from './kaart.mjs'; import { writeFileSync } from 'node:fs';
const S = new URL('..', import.meta.url).pathname, wil = process.argv.slice(2), A = [];
const add = (n, w, h, s, svg, q = 86, vb) => { if (!wil.length || wil.some(x => n.startsWith(x))) A.push([n, w, h, s, typeof svg === 'function' ? svg() : svg, q, vb || `0 0 ${w} ${h}`]) };
for (const [k, f] of Object.entries(FILMS)) { if (f.breed) add(`n-${k}`, 480, 270, 2.500, f.breed); if (f.hoog) add(`h-${k}`, 390, 844, 2, f.hoog, k === 'caravan' ? 70 : 84) }
for (const k of ['yara', 'teun', 'ayla', 'bo', 'ravi', 'fleur', 'kofi']) add(`p-${k}`, 120, 153, 3, `<rect x="-60" y="-64" width="120" height="153" fill="${M[k].bg}"/>` + mens(M[k]), 90, '-60 -64 120 153');
add('m-omslag', 390, 580, 2, omslag, 90); add('m-omslag-groot', 390, 580, 3.2, omslag, 88);   // -groot: voor een laptop, waar het portret veel hoger is
add('m-klas', 390, 372, 2, klassenfoto, 88);
const H = 530, uit = straat(false, { h: H }), aan = straat(true, { h: H }); add('s-uit', uit.W, H, 1.600, uit.svg, 84);
ORDE.forEach((k, i) => add(`s-${k}`, 380, H, 2, aan.svg, 86, `${45 + i * 300 - 40} 0 380 ${H}`));
// hetzelfde huis met het licht uit, los (de echte straat heeft per filmhuis een tekening aan en uit)
ORDE.forEach((k, i) => add(`uit-${k}`, 380, H, 2, uit.svg, 86, `${45 + i * 300 - 40} 0 380 ${H}`));
const HB = { was: [.8], boot: [.6], toren: [.54], trap: [.62], kas: [.88], bad: [.9] };
for (const [k, [s]] of Object.entries(HB)) add(`w-${k}`, 480, 270, 2.200, huisbeeld(k, 480, 270, { s, g: 238 }), 86);
add('h-kas', 390, 844, 2, huisbeeld('kas', 390, 844, { s: 1.220, g: 522, x: 12, st: 90 }), 84);
add('k-kaart', 375, 412, 2.400, stippen().map(([x, y]) => `<circle cx="${x + 4}" cy="${y}" r="1.900" fill="#2A3FA8"/>`).join(''), 90);
const c = await chrome({ breed: 900, hoog: 900, schaal: 2, mobiel: false, max: 240000 });
for (const [n, w, h, s, svg, q, vb] of A) { const p = `${S}proef/_t${process.pid}.html`; writeFileSync(p, `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Righteous&family=Jost:wght@400;600;700&family=Big+Shoulders+Display:wght@800&display=block"><style>body{margin:0;background:${n === 'k-kaart' ? 'transparent' : '#050A2E'}}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${vb}">${svg}</svg>`);
  await c.maat(w, h, s); await c.ga('file://' + p, 350); await c.foto(`${S}beeld/${n}.webp`, { clip: { x: 0, y: 0, width: w, height: h }, format: 'webp', quality: q, doorzichtig: n === 'k-kaart' }) }
console.log(A.length, 'beelden'); if (c.fouten.length) console.log(c.fouten.slice(0, 4)); c.sluit(); process.exit(0);
