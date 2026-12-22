// canvas.mjs <pad naar de zojuist opgehaalde live canvas.json>: zet Keuze-Ontdek en Keuze-Maker als eigen rij onder 'Al gekozen'.
// Alles wat er al stond, blijft gelijk; anders stopt het script. Schrijft project/canvas.json. Opnieuw draaien mag.
import { readFileSync, writeFileSync } from 'node:fs'; const S = new URL('..', import.meta.url).pathname, G = 'gekozen', mag = new Set();
const oud = JSON.parse(readFileSync(process.argv[2], 'utf8')), c = structuredClone(oud);
const R = [['Keuze-Ontdek', 'Ontdek', 'd1', 'Eerst de maker van de week, daaronder begint de filmstraat. Tik op de foto.'], ['Keuze-Maker', 'Maker van de week', 'd2', 'Dit zie je als je op de foto tikt. Met terug sta je weer in Ontdek.']];
const ander = Object.entries(oud.boards).filter(([f, b]) => b.page === G && !R.some(r => r[0] + '.dc.html' === f)).map(([, b]) => b.y + b.h), Y = Math.max(...ander) + 1020;
const note = (id, n) => { mag.add(id); c.notes[id] = { ...(oud.notes[id] || {}), ...n, page: G }; if (!c.noteOrder.includes(id)) c.noteOrder.push(id) };
note('d0', { x: 0, y: Y - 780, w: 240, text: 'Ontdek, A en B samen', kind: 'title1', maxW: 1800 });
R.forEach(([n, title, id, text], i) => { const f = n + '.dc.html'; mag.add(f); c.boards[f] = { ...(oud.boards[f] || {}), x: i * 470, y: Y, w: 390, h: +readFileSync(`${S}maat/${n}.txt`, 'utf8'), title, page: G, expand: 'fill', is_interactive: true }; if (!c.order.includes(f)) c.order.push(f); note(id, { x: i * 470, y: Y - 620, w: 390, text, size: 40, fill: 'blue' }) });
mag.add('o0'); if (oud.notes.o0) c.notes.o0 = { ...oud.notes.o0, text: 'Vijf ontdekpagina’s, A en B samengevoegd bij Al gekozen' }; c.launch = { view: 'canvas', page: G };
for (const s of ['boards', 'notes']) for (const [k, v] of Object.entries(oud[s])) if (!mag.has(k) && JSON.stringify(c[s][k]) !== JSON.stringify(v)) throw new Error(s + ' veranderd: ' + k);
for (const k of Object.keys(oud)) if (!['boards', 'notes', 'order', 'noteOrder', 'launch'].includes(k) && JSON.stringify(c[k]) !== JSON.stringify(oud[k])) throw new Error('sleutel veranderd: ' + k);
const bs = Object.entries(c.boards).filter(([, b]) => b.page === G); for (const [a, x] of bs) for (const [b, y] of bs) if (a < b && x.x < y.x + y.w && x.x + x.w > y.x && x.y < y.y + y.h && x.y + x.h > y.y) throw new Error(`${a} ligt over ${b}`);
writeFileSync(S + 'project/canvas.json', JSON.stringify(c)); console.log('klaar:', Object.keys(oud.boards).length, '->', Object.keys(c.boards).length, 'borden, rij op y =', Y);
