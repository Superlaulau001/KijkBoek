// Maatje 'spoel' ('rond en klein'): een oude filmrol (straal 52, midden 120|154) met een staartje film.
// Mond op zijn rol; de gaten en de naaf draaien als hij blij is of praat. Zie docs/mascotte.md ('De spoel').
import { f, U, kl, diepte, randlicht } from '../hulp.js';

const gaten = (cx, cy, n, R, r, lw, start = -90) => Array.from({ length: n }, (_, i) => {
  const a = (start + i * 360 / n) * Math.PI / 180;
  return `<circle cx="${f(cx + R * Math.cos(a))}" cy="${f(cy + R * Math.sin(a))}" r="${r}" ${kl(U('film'), 'lijn')} stroke-width="${f(lw * .8)}"/>`;
}).join('');
const draai = (el, hoek, cx, cy) => el && el.setAttribute('transform', `rotate(${f((hoek || 0) % 360)} ${cx} ${cy})`);
const filmstrook = d => (lw, klein) => `<path d="${d}" ${kl('none', 'lijn')} stroke-width="${klein ? 18 : 15}" stroke-linecap="round"/><path d="${d}" ${kl('none', 'film-1')} stroke-width="${klein ? 12 : 10.5}" stroke-linecap="round"/>`
  + (klein ? '' : [-2.6, 2.6].map(o => `<path d="${d}" ${kl('none', 'strepen-licht')} stroke-width="2" stroke-dasharray="2.2 4.6" stroke-opacity=".75" transform="translate(0 ${o})"/>`).join(''));

export const spoel = {
  ogen: [[101, 95], [139, 95]], schouder: [70, 170, 165], heup: [106, 134, 201], schaduw: 52, klapPunt: [178, 128], top: 82,
  mond: [120, 172, 34, 16],
  // kaders [x, y, maat], zelfde marges rond hem als bij de klapper (hij is kleiner, dus een kleiner kader)
  vb: { ruim: [-4, -10, 250], strak: [23, 46, 194], klein: [25, 48, 190] },
  achter: filmstrook('M94 198 C82 208 66 216 50 218 S38 219 32 219'),
  lijf: (lw, klein) => {
    const schijf = st => `<circle cx="120" cy="154" r="52" ${st} stroke-width="${lw}"/>`;
    return diepte(schijf, 4, 3.5) + schijf(kl(U('zilver'), 'lijn')) + `<circle cx="120" cy="154" r="51" ${kl(U('zijkant'))}/>`
      + (klein ? '' : `<circle cx="120" cy="154" r="46" ${kl('none', 'lijn')} stroke-opacity=".2" stroke-width="1.3"/>` + randlicht('M75 136 A48 48 0 0 1 97 111'))
      + `<g class="draai">${gaten(120, 154, 5, 37, klein ? 9 : 7.5, lw)}<circle cx="120" cy="154" r="${klein ? 10.5 : 9.5}" ${kl(U('metaal'), 'lijn')} stroke-width="${f(lw * .9)}"/><rect x="117.5" y="151.5" width="5" height="5" rx="1" ${kl('lijn')}/></g>`;
  },
  knopen: svg => ({ draai: svg.querySelector('.draai') }),
  teken: (it, p, k) => draai(k.draai, it.spin, 120, 154)
};
