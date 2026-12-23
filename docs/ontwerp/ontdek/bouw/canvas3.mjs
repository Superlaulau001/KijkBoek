// canvas3.mjs <pad naar de zojuist opgehaalde live canvas.json>: zet Makers-1 … Makers-5 en de makerpagina op een eigen tabblad 'Ontdek, ronde 3'.
// Alles wat er al stond, blijft gelijk; anders stopt het script. Schrijft project/canvas.json. Opnieuw draaien mag.
import { readFileSync, writeFileSync } from 'node:fs'; const S = new URL('..', import.meta.url).pathname, G = 'ontdek3', mag = new Set();
const oud = JSON.parse(readFileSync(process.argv[2], 'utf8')), c = structuredClone(oud);
const R = [
  ['Makers-1', '1 Kleurbanen', 'Elke maker krijgt een eigen kleur, met portret, naam en film groot in beeld.'],
  ['Makers-2', '2 De flat', 'Op elke verdieping maakt iemand een film, met de hele crew. Tik op iemand om te zien wie het is.'],
  ['Makers-3', '3 Filmstroken', 'Elke maker is een strook film. Veeg opzij voor de crew en de andere films.'],
  ['Makers-4', '4 De groepsfoto’s', 'De crewfoto is het belangrijkst. Tik op een gezicht om te zien wat diegene deed.'],
  ['Makers-5', '5 De line-up', 'Grote namen, zoals op een festivalaffiche. De kortste pagina van de vijf.'],
  ['Makers-Yara', 'Na een tik op de foto', 'Deze pagina opent bij alle vijf. Zonder filmhuis, en met de crewfoto in plaats van de klas.'],
];
if (!c.pages.some(p => p.id === G)) c.pages.splice(1, 0, { id: G, name: 'Ontdek, ronde 3' });
const note = (id, n) => { if (oud.notes[id] && oud.notes[id].page !== G) throw new Error('briefje bestaat al: ' + id); mag.add(id); c.notes[id] = { ...(oud.notes[id] || {}), ...n, page: G }; if (!c.noteOrder.includes(id)) c.noteOrder.push(id) };
note('q0', { x: 0, y: -780, w: 240, text: 'Eerst de maker van de week, daaronder alle andere makers', kind: 'title1', maxW: 2740 });
R.forEach(([n, title, text], i) => { const f = n + '.dc.html'; mag.add(f); c.boards[f] = { ...(oud.boards[f] || {}), x: i * 470, y: 0, w: 390, h: +readFileSync(`${S}maat/${n}.txt`, 'utf8'), title, page: G, expand: 'fill', is_interactive: true }; if (!c.order.includes(f)) c.order.push(f); note('q' + (i + 1), { x: i * 470, y: -620, w: 390, text, size: 40, fill: 'blue' }) });
c.launch = { view: 'canvas', page: G };
for (const s of ['boards', 'notes']) for (const [k, v] of Object.entries(oud[s])) if (!mag.has(k) && JSON.stringify(c[s][k]) !== JSON.stringify(v)) throw new Error(s + ' veranderd: ' + k);
if (JSON.stringify(c.pages.filter(p => p.id !== G)) !== JSON.stringify(oud.pages.filter(p => p.id !== G))) throw new Error('tabbladen veranderd');
for (const k of Object.keys(oud)) if (!['boards', 'notes', 'order', 'noteOrder', 'launch', 'pages'].includes(k) && JSON.stringify(c[k]) !== JSON.stringify(oud[k])) throw new Error('sleutel veranderd: ' + k);
writeFileSync(S + 'project/canvas.json', JSON.stringify(c)); console.log('klaar:', Object.keys(oud.boards).length, '->', Object.keys(c.boards).length, 'borden,', oud.pages.length, '->', c.pages.length, 'tabbladen');
