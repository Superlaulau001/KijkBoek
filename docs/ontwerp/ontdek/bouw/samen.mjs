// samen.mjs: stukken die in meer ontwerpen van ronde 2 terugkomen: de crewfoto met tikbare gezichten, een film met knoppen, twee vragen.
import { t, W, KN, img, als, knop, kijk, rond } from './blokken.mjs'; import { MAKERS } from './data.mjs'; import { CREW, NAAM, ROEP, PLEK, VERTELT, VOLG } from './crew.mjs';
export const FB = 390, FH = 580, L = '<path d="m15 5-7 7 7 7"></path>', R = '<path d="m9 5 7 7-7 7"></path>';
export const pc = (v, heel) => `${+(v / heel * 100).toFixed(2)}%`;
/** Yara’s, Bo’s, Teuns, Fleurs. */
export const van = v => /[aeiou]$/i.test(v) ? v + '’s' : v + 's';
/** a, b en c. */
export const opsom = r => r.length < 2 ? r.join('') : `${r.slice(0, -1).join(', ')} en ${r.at(-1)}`;
/** Eén zin over de maker zelf. */
export const OVER = {
  yara: 'Yara is 23, komt uit Heerlen en werkt overdag bij een bakker.', bo: 'Bo is 19, komt uit Den Helder en leende de camera van school.', teun: 'Teun is 21, komt uit Assen en fietst elke dag langs dit stoplicht.', ravi: 'Ravi is 24, komt uit Den Haag en woont zelf op de begane grond.',
  fleur: 'Fleur is 22, komt uit Leeuwarden en staat nog elke zaterdag op doel.', ayla: 'Ayla is 26, komt uit Tilburg en is de grote zus van Cem.', kofi: 'Kofi is 25, komt uit Almere en gooit nooit een doos weg.',
};
export const knoppen = (m, css = '') => `<div class="twee" style="margin-top:16px">${kijk('f_' + m.film, KN(1) + 'padding:0 8px;')}${knop(KN() + 'padding:0 8px;' + css, `Naar ${van(m.v)} site`)}</div>`;
export const vraag = (v, a, lijn = true) => `<div style="padding:15px 0;${lijn ? `border-top:1px solid ${t.lijn};` : ''}"><h3 style="margin:0;font-weight:500;font-size:17px;line-height:1.3;color:${t.zacht}">${v}</h3><p style="${W}margin:5px 0 0;font-size:19px;line-height:1.42">${a}</p></div>`;
/** Knoppen precies op de gezichten. `naam(film, wie)` = naam van {kies, aan} in de gegevens. De doos eromheen heeft de maat van de foto (of een uitsnede vanaf `boven`, `hoog` hoog). */
export const gezichten = (f, naam, { boven = 0, hoog = FH, straal = 38 } = {}) => CREW[f].map(([k]) => { const [x, y, s] = PLEK[f][k], r = straal * s; return `<button type="button" class="gezicht" onClick="{{ ${naam(f, k)}.kies }}" aria-pressed="{{ ${naam(f, k)}.aan }}" aria-label="${NAAM[k]}" style="position:absolute;left:${pc(x - r, FB)};top:${pc(y - r - boven, hoog)};width:${pc(2 * r, FB)};aspect-ratio:1"></button>` }).join('');
/** De rest van de foto wordt donkerder; het gekozen gezicht blijft licht. De doos eromheen heeft container-type:inline-size. */
export const spotje = (v = 'spot') => `<div aria-hidden="true" style="position:absolute;inset:0;pointer-events:none;opacity:{{ ${v}.aan }};transition:opacity .2s;background:radial-gradient(circle {{ ${v}.r }} at {{ ${v}.x }} {{ ${v}.y }},rgba(5,10,46,0) 95%,rgba(5,10,46,.6) 100%)"></div>`;
/** Alles over de crew voor in het script: [wie, volledige naam, wat, zin, x%, y%, straal in cqw]. */
export const crewData = (boven = 0, hoog = FH) => Object.fromEntries(Object.entries(CREW).map(([f, c]) => [f, c.map(([k, w, z]) => { const [x, y, s] = PLEK[f][k]; return { k, n: NAAM[k], v: ROEP[k], w, z, x: pc(x, FB), y: pc(y - boven, hoog), r: +(43 * s / FB * 100).toFixed(2) + 'cqw' } })]));
/** Rijtje hoofden dat over elkaar valt. */
export const hoofden = (ks, m = 48, over = 9) => `<span style="display:flex">${ks.map((k, i) => rond(k, m, `margin-left:${i ? -over : 0}px;box-shadow:0 0 0 3px ${t.bg};`)).join('')}</span>`;
export const FILMS = VOLG.map(k => MAKERS[k].film), KOST = VERTELT;
export const extra = `.gezicht{border-radius:50%}.twee{display:flex;gap:8px}.twee>button{flex:1 1 0;white-space:nowrap}@media (max-width:374px){.twee>button{flex:1 1 auto}}\n`;
export { als };
