// render.mjs [begin van naam...]: maakt alle nieuwe beelden als webp.
import { chrome } from '../bouw/chrome.mjs'; import { FILMS } from './films.mjs'; import { M, mens, omslag, klassenfoto } from './mensen.mjs'; import { straat, huisbeeld, ORDE } from './straat.mjs'; import { stippen } from './kaart.mjs'; import { FOTO, fotoSvg } from './crew.mjs'; import { groot } from './groot.mjs'; import { studio, RIJ, VAK, MARGE, SH } from './studio.mjs'; import { NACHT, opening, daken } from './nacht.mjs'; import { schets, DING } from './muur.mjs'; import * as P from './spullen.mjs'; import { MEER } from './films2.mjs'; import { verdieping, halve, dak, beneden, VOLGORDE, VH as FLAT_VH, HH as FLAT_HH, HB as FLAT_HB } from './flat.mjs'; import { writeFileSync } from 'node:fs';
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
/* Ronde 2 (23 december 2026): Ontdek voor jonge makers. c = crewfoto, g = maker schermvullend, t = studio, x = nacht op de set, z = schets, o = ding aan de muur. */
for (const k of Object.keys(FOTO)) add(`c-${k}`, 390, 580, 2.600, () => fotoSvg(k), 86);
for (const k of ['bo', 'teun', 'ravi', 'fleur', 'ayla', 'kofi']) add(`g-${k}`, 390, 580, 2, () => `<defs>${P.LAMPDEF}</defs>` + groot(k), 90);
{ const u = studio(false), a = studio(true); add('t-uit', u.W, SH, 1.500, u.svg, 82); [...RIJ, 'leeg'].forEach((k, i) => add(`t-${k}`, VAK + 80, SH, 2, a.svg, 86, `${MARGE + i * VAK - 40} 0 ${VAK + 80} ${SH}`)) }
for (const [k, n] of Object.entries(NACHT)) add(`x-${k}`, n.w, n.h, 2, n.svg, 88);
add('x-begin', 390, 470, 2, opening, 86); add('x-daken', 390, 170, 2, daken, 88);
for (const k of Object.keys(DING)) { add(`z-${k}`, 480, 270, 2, () => schets(k), 80); add(`o-${k}`, DING[k].w, DING[k].h, 2.500, DING[k].svg, 90) }
for (const k of ['noud', 'selma', 'wies', 'idris', 'pleun', 'tycho', 'mina', 'nel', 'opa', 'harm', 'loes', 'cem', 'sem']) add(`p-${k}`, 120, 153, 2.400, `<rect x="-60" y="-64" width="120" height="153" fill="${M[k].bg}"/>` + mens({ ...M[k], op: k === 'nel' ? P.koksmuts : '' }), 90, '-60 -64 120 153');
add('p-koe', 120, 153, 2.400, `<rect x="-60" y="-64" width="120" height="153" fill="#8FD3B2"/><g transform="translate(-4 4) scale(.8)">${P.koekop}</g>`, 90, '-60 -64 120 153'); add('p-teckel', 120, 153, 2.400, `<rect x="-60" y="-64" width="120" height="153" fill="#F3B8B4"/><g transform="translate(0 -8) scale(1.300)">${P.teckelkop}</g>`, 90, '-60 -64 120 153');
/* Ronde 3 (23 december 2026): meer makers op één pagina. n = de zeven andere films, q = een maker zonder achtergrond (scherp genoeg voor een laptop). */
for (const [k, v] of Object.entries(MEER)) add(`n-${k}`, 480, 270, 2.200, v, 86);
for (const k of ['yara', 'bo', 'teun', 'ravi', 'fleur', 'ayla', 'kofi', 'selma', 'noud', 'wies', 'idris', 'pleun', 'tycho', 'mina']) add(`q-${k}`, 128, 157, 6, mens(M[k]), 88, '-64 -68 128 157');
add('f-dak', 390, 170, 2, dak, 86); add('f-beneden', 390, 200, 2, () => `<defs><radialGradient id="fl-licht"><stop offset="0" stop-color="#FFF0C0" stop-opacity=".6"/><stop offset="1" stop-color="#FFF0C0" stop-opacity="0"/></radialGradient></defs>` + beneden, 86);
for (const v of VOLGORDE) v.length === 1 ? add(`f-${v[0]}`, 390, FLAT_VH, 2.400, () => verdieping(v[0]), 86) : v.forEach((k, i) => add(`f-${k}`, FLAT_HB, FLAT_HH, 2.400, () => halve(k, !i), 86));
const glas = n => n === 'k-kaart' || n.startsWith('q-') || n === 'f-dak' || n.startsWith('o-') || (n.startsWith('x-') && n !== 'x-begin');
const c = await chrome({ breed: 900, hoog: 900, schaal: 2, mobiel: false, max: 240000 });
for (const [n, w, h, s, svg, q, vb] of A) { const p = `${S}proef/_t${process.pid}.html`; writeFileSync(p, `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Righteous&family=Jost:wght@400;600;700&family=Big+Shoulders+Display:wght@800&display=block"><style>body{margin:0;background:${glas(n) ? 'transparent' : '#050A2E'}}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${vb}">${svg}</svg>`);
  await c.maat(w, h, s); await c.ga('file://' + p, 350); await c.foto(`${S}beeld/${n}.webp`, { clip: { x: 0, y: 0, width: w, height: h }, format: 'webp', quality: q, doorzichtig: glas(n) }) }
console.log(A.length, 'beelden'); if (c.fouten.length) console.log(c.fouten.slice(0, 4)); c.sluit(); process.exit(0);
