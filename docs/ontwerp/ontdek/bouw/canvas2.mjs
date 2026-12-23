// canvas2.mjs <pad naar de zojuist opgehaalde live canvas.json>: zet Ontdek-1 … Ontdek-5 op een eigen tabblad 'Ontdek, ronde 2'.
// Alles wat er al stond, blijft gelijk; anders stopt het script. Schrijft project/canvas.json. Opnieuw draaien mag.
import { readFileSync, writeFileSync } from 'node:fs'; const S = new URL('..', import.meta.url).pathname, G = 'ontdek2', mag = new Set();
const oud = JSON.parse(readFileSync(process.argv[2], 'utf8')), c = structuredClone(oud);
const R = [
  ['Ontdek-1', '1 Van één naar iedereen', 'Eén maker groot in beeld. Tik op Iedereen en je zoomt uit naar de hele crew.'],
  ['Ontdek-2', '2 De studio', 'Veeg langs zeven filmsets. Tik op iemand en je ziet wat diegene deed.'],
  ['Ontdek-3', '3 Eén nacht', 'Scroll door de draainacht van Yara. De maan is de klok en loopt mee.'],
  ['Ontdek-4', '4 De muur', 'Elke maker heeft een eigen muur. Tik op de tekening voor het echte beeld.'],
  ['Ontdek-5', '5 Via via', 'Tik op iemand van de crew en je komt bij de volgende film van diegene.'],
];
if (!c.pages.some(p => p.id === G)) c.pages.splice(1, 0, { id: G, name: 'Ontdek, ronde 2' });
const note = (id, n) => { if (oud.notes[id] && oud.notes[id].page !== G) throw new Error('briefje bestaat al: ' + id); mag.add(id); c.notes[id] = { ...(oud.notes[id] || {}), ...n, page: G }; if (!c.noteOrder.includes(id)) c.noteOrder.push(id) };
note('m0', { x: 0, y: -780, w: 240, text: 'Vijf ontdekpagina’s voor jonge makers', kind: 'title1', maxW: 2270 });
R.forEach(([n, title, text], i) => { const f = n + '.dc.html'; mag.add(f); c.boards[f] = { ...(oud.boards[f] || {}), x: i * 470, y: 0, w: 390, h: +readFileSync(`${S}maat/${n}.txt`, 'utf8'), title, page: G, expand: 'fill', is_interactive: true }; if (!c.order.includes(f)) c.order.push(f); note('m' + (i + 1), { x: i * 470, y: -620, w: 390, text, size: 40, fill: 'blue' }) });
c.launch = { view: 'canvas', page: G };
for (const s of ['boards', 'notes']) for (const [k, v] of Object.entries(oud[s])) if (!mag.has(k) && JSON.stringify(c[s][k]) !== JSON.stringify(v)) throw new Error(s + ' veranderd: ' + k);
if (JSON.stringify(c.pages.filter(p => p.id !== G)) !== JSON.stringify(oud.pages.filter(p => p.id !== G))) throw new Error('tabbladen veranderd');
for (const k of Object.keys(oud)) if (!['boards', 'notes', 'order', 'noteOrder', 'launch', 'pages'].includes(k) && JSON.stringify(c[k]) !== JSON.stringify(oud[k])) throw new Error('sleutel veranderd: ' + k);
writeFileSync(S + 'project/canvas.json', JSON.stringify(c)); console.log('klaar:', Object.keys(oud.boards).length, '->', Object.keys(c.boards).length, 'borden,', oud.pages.length, '->', c.pages.length, 'tabbladen');
