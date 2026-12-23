// Ontwerp C: één straat, met de maker van de week als muurschildering op het eerste huis en de filmhuizen op volgorde van datum.
// Zelfde tekeningen als docs/ontwerp/ontdek/teken/straat.mjs, maar los en doorzichtig. Uitvoer: ../c/demo/beeld/.
//   node docs/ontwerp/website/ontdek-proef/teken/straat-c.mjs [c-uit c-toren …]   (zonder namen: alles)
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { fileURLToPath } from 'node:url';
const T = mkdtempSync(join(tmpdir(), 'straat-c-')) + '/', pad = p => fileURLToPath(new URL(p, import.meta.url)), O = pad('../../../ontdek/');
writeFileSync(T + 'straat-los.mjs', readFileSync(O + 'teken/straat.mjs', 'utf8').replace("'./hulp.mjs'", `'${O}teken/hulp.mjs'`).replace(/^const (hex|verf|G|mensje|lantaarn) = /gm, 'export const $1 = '));
const { G, verf, mensje, lantaarn, DEFS } = await import(T + 'straat-los.mjs'), { rng, n1, verloop, sterren } = await import(O + 'teken/hulp.mjs'), { chrome } = await import(O + 'bouw/chrome.mjs');
const H = 530, g = 472, BEGIN = 430, uit = verf(false), aan = verf(true), D = pad('../c/demo/beeld/');

const defs = (W, tot) => `<defs>${DEFS}${verloop('lucht', [[0, '#050A2E'], [.5, '#0A1452'], [1, '#1A2A86']])}
  <linearGradient id="schemer" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${tot}" y2="0"><stop offset="0" stop-color="#FF9A62"/><stop offset=".3" stop-color="#E8687A" stop-opacity=".9"/><stop offset=".58" stop-color="#8A3E98" stop-opacity=".55"/><stop offset="1" stop-color="#2B2E9A" stop-opacity="0"/></linearGradient>
  <linearGradient id="hm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000"/><stop offset=".3" stop-color="#2b2b2b"/><stop offset=".62" stop-color="#8a8a8a"/><stop offset=".89" stop-color="#fff"/></linearGradient><mask id="hoogte"><rect width="${W}" height="${H}" fill="url(#hm)"/></mask>
  ${verloop('kegel', [[0, '#FFF6DC', .62], [.55, '#FFF1CC', .16], [1, '#FFF1CC', 0]])}</defs>`;
const lucht = (W, tot) => { const r = rng(4); let sky = ''; for (let x = -10; x < W; x += 26 + r() * 30) { const h = 60 + r() * 130; sky += `<path d="M${n1(x)} ${g}v${n1(-h)}h${n1(24 + r() * 30)}V${g}z"/>` }
  return `<rect width="${W}" height="${H}" fill="url(#lucht)"/><rect width="${W}" height="${H}" fill="url(#schemer)" mask="url(#hoogte)"/>${sterren(Math.round(W / 17), W - tot * .45, 170, 6, '#DCE6FF', 92).replace(/cx="([\d.]+)"/g, (_, x) => `cx="${n1(+x + tot * .45)}"`)}<g fill="#141A5E" opacity=".72">${sky}</g>
  <rect y="${g}" width="${W}" height="${H - g}" fill="#080F3E"/><path d="M0 ${g}h${W}v7H0z" fill="#1B2C8C"/><path d="M0 ${H - 10}h${W}" stroke="#141F63" stroke-width="3" stroke-dasharray="34 24"/>` };
/** De blinde muur van het hoekhuis: baksteen, een lijst bovenaan en een plint. Het geschilderde vlak zelf is de foto (html). */
const muur = b => { const r = rng(11); let steen = ''; for (let y = 46, i = 0; y < g - 24; y += 11, i++) for (let x = -8 + (i % 2) * 13; x < b - 48; x += 26) if (r() > .32) steen += `M${n1(x)} ${y}h${n1(14 + r() * 8)}`;
  return `<path d="M0 ${g}V30H${b}V${g}z" fill="#7C3B4A"/><path d="${steen}" stroke="#602B45" stroke-width="2" opacity=".75"/><path d="M${b - 26} ${g}V30h26V${g}z" fill="#5E2A47"/>
  <path d="M0 16h${b + 10}v9H0z" fill="#F2E2C6"/><path d="M0 25h${b + 5}v8H0z" fill="#CDB993"/><path d="M0 ${g - 18}h${b}v18H0z" fill="#3B1D45"/><path d="M${b - 13} 33v${g - 40}" stroke="#2A1A3E" stroke-width="6"/><path d="M${b - 18} ${120}h10M${b - 18} ${260}h10M${b - 18} ${390}h10" stroke="#2A1A3E" stroke-width="4"/>` };
const lampen = xs => xs.map(x => `<path d="M${x} 24v14" stroke="#1A1236" stroke-width="5"/><path d="M${x - 19} 56q0-20 19-20t19 20z" fill="#1A1236"/><ellipse cx="${x}" cy="56" rx="14" ry="3.500" fill="#FFF3CF"/>`).join('');
/** Elke maandag een nieuwe maker, dus een schilder op een ladder met een roller en een blik verf. */
const schilder = (x, y) => `<g stroke="#D8A25E" stroke-width="5" stroke-linecap="round"><path d="M${x + 18} ${g + 4}L${x - 14} ${y - 92}M${x + 42} ${g + 4}L${x + 8} ${y - 92}"/><path stroke-width="4" d="${Array.from({ length: Math.floor((g - y + 80) / 20) }, (_, i) => { const yy = g - 12 - i * 20, f = (g + 4 - yy) / (g + 4 - y + 92); return `M${n1(x + 18 - 32 * f)} ${yy}h24` }).join('')}"/></g>
  <path d="M${x + 27} ${y + 34}h22l-3 20h-16z" fill="#9DB0D8"/><path d="M${x + 27} ${y + 34}h22l-1 6h-20z" fill="#FF8A5C"/><path d="M${x + 28} ${y + 34}q10-15 20 0" fill="none" stroke="#9DB0D8" stroke-width="2"/>
  ${mensje(x + 14, y, '#F4F7FA', '#1FA7A8', '#C98A64', 1.12, `<path d="M-5-38Q-20-40-27-55" fill="none" stroke="#F4F7FA" stroke-width="7" stroke-linecap="round"/><circle cx="-28" cy="-57" r="4" fill="#C98A64"/><path d="M-28-56l-5-15h-7" fill="none" stroke="#3A2A4A" stroke-width="2.600"/><rect x="-60" y="-78" width="24" height="12" rx="4" fill="#E8643C"/><path d="M-60-78h24" stroke="#C94F2B" stroke-width="2"/><path d="M-10-54q-3-13 10-13t10 13z" fill="#1FA7A8"/><path d="M-10-55h-6" stroke="#1FA7A8" stroke-width="3" stroke-linecap="round"/><path d="M-4-20l9-2M2-30l5 1" stroke="#FF8A5C" stroke-width="2.500" stroke-linecap="round"/>`)}`;

const ORDE = ['toren', 'was', 'boot', 'trap', 'kas', 'bad', 'leeg'], W = BEGIN + 7 * 300 + 45, X = i => BEGIN + i * 300;
const zet = (k, i, v) => `<g transform="translate(${X(i)} ${g})">${G[k](v)}</g>`, paal = (x, v = aan) => `<g transform="translate(0 ${g})">${lantaarn(v, x)}</g>`;
const straat = `${defs(W, 1500)}${lucht(W, 1500)}${ORDE.map((k, i) => zet(k, i, uit)).join('')}${paal(X(4))}${paal(X(6))}${muur(400)}`;
const voor = `${defs(BEGIN, 1500)}${lampen([80, 193, 306])}${schilder(376, 330)}`;
// de makerpagina: dezelfde muur, maar dan breed, met ernaast het filmhuis waar de film draait
const WM = 1760, wand = `${defs(WM, 1900)}${lucht(WM, 1900)}<g transform="translate(812 ${g})">${G.was(aan)}</g><g transform="translate(1112 ${g})">${G.boot(uit)}</g><g transform="translate(1412 ${g})">${G.trap(uit)}</g>${muur(748)}`;
const wandvoor = `${defs(820, 1500)}${lampen([110, 270, 430, 590])}${schilder(724, 330)}`;

const beelden = [['c-uit', W, 1.7, straat, 84], ['c-voor', BEGIN + 40, 2, voor, 88, 1], ['c-wand', WM, 1.7, wand, 84], ['c-wandvoor', 820, 2, wandvoor, 88, 1], ...ORDE.map(k => [`c-${k}`, 380, 2, `<defs>${DEFS}</defs><g transform="translate(40 ${g})">${G[k](aan)}</g>`, 86, 1])];
const wil = process.argv.slice(2), c = await chrome({ breed: 900, hoog: 900, schaal: 2, mobiel: false, max: 100000 });
for (const [n, w, s, svg, q, open] of beelden) { if (wil.length && !wil.includes(n)) continue;
  writeFileSync(T + 'c.html', `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Righteous&family=Big+Shoulders+Display:wght@800&display=block"><style>body{margin:0;background:transparent}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${H}" viewBox="0 0 ${w} ${H}">${svg}</svg>`);
  await c.maat(w, H, s); await c.ga('file://' + T + 'c.html', 350); await c.foto(`${D}${n}.webp`, { clip: { x: 0, y: 0, width: w, height: H }, format: 'webp', quality: q, doorzichtig: !!open }) }
if (c.fouten.length) console.log(c.fouten.slice(0, 4)); c.sluit(); console.log('klaar'); process.exit(0);
