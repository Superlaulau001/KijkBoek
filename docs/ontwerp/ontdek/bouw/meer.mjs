// meer.mjs: ronde 3. Bovenaan de foto van de maker van de week, daaronder veel makers met hun projecten. Gegevens en gedeelde stukken.
import { t, W, KN, img, als, knop, kijk, link, rond, schuif, lijntje, KIJKLOGICA } from './blokken.mjs'; import { MAKERS } from './data.mjs'; import { CREW, NAAM, ROEP, FILMSVAN, ONDER } from './crew.mjs';
import { gezichten, spotje, crewData, van, extra as SAMEN } from './samen.mjs'; import { foto, VAK } from './foto.mjs';
export { ONDER, NAAM, ROEP, van };
const m = (naam, oud, plaats, titel, film, min, zin, zegt) => ({ naam, v: naam.split(' ')[0], a: naam.split(' ').slice(1).join(' '), oud, plaats, titel, film, min, zin, zegt });
/** Alle veertien makers uit het voorbeeld (verzonnen). */
export const MAK = { ...MAKERS,
  selma: m('Selma Karaca', 24, 'Deventer', 'Kassa zes', 'kassa', 6, 'Er is altijd één rij die sneller gaat.', 'Ik werk zelf bij kassa vier. Kassa zes gaat echt sneller.'),
  noud: m('Noud van Eck', 26, 'Helmond', 'Kip in de gang', 'kip', 5, 'De kip doet al haar eigen stunts.', 'Het hotel vond het goed, zolang de kip op de loper bleef. Dat wist de kip niet.'),
  wies: m('Wies Hamelink', 22, 'Zierikzee', 'Niks aan de hand', 'niks', 7, 'Zes minuten lang gaat alles goed. Dat is het enge.', 'Mijn oma durft de was niet meer alleen binnen te halen.'),
  idris: m('Idris Haddou', 23, 'Amersfoort', 'Weer te laat', 'laat', 12, 'Gefilmd in een echte trein met echte vertraging.', 'We hadden één middag gepland. Het werden er drie, door de vertraging.'),
  pleun: m('Pleun Boersma', 21, 'Sneek', 'Zwemles voor vaders', 'vaders', 18, 'Documentaire over acht mannen en één kurk.', 'Mijn vader is die met de rode badmuts. Hij heeft nu zijn A.'),
  tycho: m('Tycho Wolters', 19, 'Nijmegen', 'Stil, opname', 'stil', 4, 'Over iemand die nooit stil is.', 'Er zitten elf soorten chips in deze film. Je hoort ze allemaal.'),
  mina: m('Mina Petrović', 25, 'Roosendaal', 'De laatste tompouce', 'tompouce', 10, 'Twee zussen, één gebakje, geen vork.', 'We hadden twaalf tompoucen nodig voor één scène. Niemand klaagde.') };
/** Wie er meewerkten aan de zeven films zonder crewfoto. */
const MEE = { kassa: [['nel', 'speelt de caissière'], ['wies', 'deed de camera'], ['kofi', 'deed de montage']], kip: [['harm', 'bracht de kip'], ['fleur', 'deed de camera'], ['tycho', 'maakte de hotelmuziek']], niks: [['loes', 'speelt de buurvrouw'], ['idris', 'deed de camera'], ['tycho', 'maakte de muziek']], laat: [['cem', 'speelt de conducteur'], ['mina', 'deed de camera'], ['bo', 'deed het geluid']],
  vaders: [['teun', 'deed de camera onder water'], ['bo', 'deed het geluid'], ['ayla', 'deed de kleuren']], stil: [['sem', 'speelt de geluidsman'], ['ravi', 'deed de camera'], ['pleun', 'deed de kleding']], tompouce: [['loes', 'bakte twaalf tompoucen'], ['selma', 'deed het licht'], ['ravi', 'deed de montage']] };
export const MAKERVAN = Object.fromEntries(Object.entries(MAK).map(([k, x]) => [x.film, k])), FOTOFILMS = Object.keys(CREW), heeftFoto = k => FOTOFILMS.includes(MAK[k].film);
/** Iedereen die aan de film van k meewerkte, zonder k zelf: [wie, wat]. */
export const MET = Object.fromEntries(Object.entries(MAK).map(([k, x]) => [k, (CREW[x.film] || MEE[x.film]).filter(([w]) => w !== k).map(([w, wat]) => [w, wat])]));
/** Andere films waar k aan meewerkte: [film, wat]. */
export const OOK = Object.fromEntries(Object.keys(MAK).map(k => [k, [...(FILMSVAN[k] || []).filter(([f]) => f !== MAK[k].film), ...Object.entries(MEE).flatMap(([f, c]) => c.filter(([w]) => w === k).map(([, wat]) => [f, wat]))]]));
/** De volgorde onder de foto. Yara staat er al boven. */
export const ORDE = ['bo', 'selma', 'ravi', 'noud', 'teun', 'wies', 'ayla', 'kofi', 'idris', 'fleur', 'pleun', 'mina', 'tycho'];
if (ORDE.length !== 13 || new Set(ORDE).size !== 13 || ORDE.includes('yara')) throw new Error('volgorde'); for (const k of ORDE) if (!OOK[k].length) throw new Error('geen ander project: ' + k); for (const c of Object.values(MEE)) for (const [w] of c) if (!NAAM[w]) throw new Error('geen naam: ' + w);
/** De foto bovenaan is precies die van nu: één grote knop. */
export const top = () => `<section class="foto" aria-label="Maker van de week" style="${VAK}">${link('Makers-Yara', 'display:block;position:relative;height:100%;', foto(), 'Maker van de week: Yara Boumans, nog 5 dagen')}</section>`;
export const extra = SAMEN + `.foto img{transition:transform .35s}.foto:active img{transform:scale(1.025)}.foto:focus-within{outline:3px solid #86A8FF;outline-offset:-3px}\n`;
export const Kop = (s, sub = '', m = '30px 0 16px') => `<div style="margin:${m}"><h2 style="margin:0;font-weight:600;font-size:30px;line-height:1.08;letter-spacing:-.02em">${s}</h2>${sub ? `<p style="margin:6px 0 0;font-size:17px;color:${t.zacht}">${sub}</p>` : ''}</div>`;
export const neer = (v, m = 24) => `<span aria-hidden="true" style="flex:none;display:block;transform:rotate({{ ${v}.draai }}deg);transition:transform .2s">${lijntje('<path d="m6 9 6 6 6-6"></path>', m, 2.6)}</span>`;
/** Crewfoto met tikbare gezichten. */
export const crewfoto = (f, { boven = 60, hoog = 452, css = '' } = {}) => `<div style="position:relative;aspect-ratio:390/${hoog};overflow:hidden;container-type:inline-size;${css}"><img src="/_blob/${crewfoto.pl('c-' + f)}" alt="Crewfoto van ${MAK[MAKERVAN[f]].titel}" style="position:absolute;left:0;top:${(-boven / hoog * 100).toFixed(2)}%;width:100%;height:auto">${spotje('s_' + f)}${gezichten(f, (a, w) => `g_${a}_${w}`, { boven, hoog })}</div>`;
import { PL } from './plaatjes.mjs'; crewfoto.pl = k => PL[k];
/** Wie het is, onder de crewfoto. */
export const wieIsDit = (f, css = '', leeg = '') => `<div aria-live="polite" style="min-height:74px;${css}">${als(`i_${f}.leeg`, leeg || `<p style="margin:0;font-weight:600;font-size:20px;line-height:1.2">Wie deden er mee?</p><p style="margin:3px 0 0">Tik op een gezicht, dan zie je het.</p>`)}${als(`i_${f}.vol`, `<p style="margin:0;font-weight:600;font-size:20px;line-height:1.2">{{ i_${f}.n }}</p><p style="margin:3px 0 0">{{ i_${f}.w }} {{ i_${f}.z }}</p>`, false)}</div>`;
/** Zonder crewfoto: de hoofden met wat ze deden. */
export const crewlijst = k => `<h3 style="margin:0 0 4px;font-weight:600;font-size:20px;line-height:1.2">Wie deden er mee?</h3><ul style="margin:0;padding:0;list-style:none">${MET[k].map(([w, wat]) => `<li style="display:flex;align-items:center;gap:13px;padding:8px 0">${rond(w, 52)}<span style="font-size:17px;line-height:1.3"><b style="display:block;font-weight:600">${NAAM[w]}</b>${wat}</span></li>`).join('')}</ul>`;
/** De andere projecten van deze maker, om opzij te vegen. */
export const ook = (k, css = '') => `<div style="${css}"><h3 style="margin:0 0 10px;font-weight:600;font-size:20px;line-height:1.2">${MAK[k].v} werkte ook mee aan</h3>${schuif(12, OOK[k].map(([f, wat]) => `<div style="flex:none;width:158px">${img('n-' + f, 'width:158px;height:89px;border-radius:6px;')}<p style="margin:7px 0 0;font-size:16px;line-height:1.25"><b style="display:block;font-weight:600">${MAK[MAKERVAN[f]].titel}</b><span style="color:${t.zacht}">${wat}</span></p></div>`).join(''))}</div>`;
export const zegt = (k, css = '') => `<p style="${W}margin:0;font-size:21px;line-height:1.4;${css}">${MAK[k].zegt}</p>`;
export const twee = k => `<div class="twee">${kijk('f_' + MAK[k].film, KN(1) + 'padding:0 8px;')}${knop(KN() + 'padding:0 8px;', `Naar ${van(MAK[k].v)} site`)}</div>`;
/** Alles wat openklapt: wat de maker zegt, wie meededen, andere projecten, knoppen. */
export const meer = (k, { still = false, foto = true, zin = true, lijst = true } = {}) => `${still ? img('n-' + MAK[k].film, 'width:100%;aspect-ratio:16/9;border-radius:8px;margin-bottom:16px;', `Beeld uit ${MAK[k].titel}`) : ''}${zin ? `<p style="margin:0 0 12px;font-size:18px">${MAK[k].zin}</p>` : ''}${zegt(k)}<div style="margin:18px 0 0">${lijst ? twee(k) : knop(KN() + 'width:100%;', `Naar ${van(MAK[k].v)} site`)}</div>${foto ? `<div style="margin-top:24px">${heeftFoto(k) ? crewfoto(MAK[k].film, { css: 'margin:0 -20px;' }) + wieIsDit(MAK[k].film, 'margin-top:14px;') : crewlijst(k)}</div>` : ''}${ook(k, 'margin-top:22px;')}`;
export const slot = (kop = 'Sta jij hier straks ook?', sub = 'Heb je net je eerste film af? Stuur hem in. We bekijken alles, ook als het geluid nog niet goed is.', m = '40px 0 0') => `<section style="margin:${m}"><h2 style="margin:0;font-weight:600;font-size:26px;line-height:1.12;letter-spacing:-.015em">${kop}</h2><p style="margin:6px 0 0;font-size:18px">${sub}</p>${knop(KN() + 'width:100%;margin-top:16px;', 'Stuur je film in')}</section>`;
/** Eén script voor alle vijf: openklappen, kijklijst en gezichten. `D` = gegevens over de gezichten per film. */
export const script = (D = crewData(60, 452)) => `const CREW = ${JSON.stringify(D)}, MAKERS = ${JSON.stringify(ORDE)}, FILMS = ${JSON.stringify(Object.values(MAK).map(x => x.film))};
const wissel = (rij, k) => rij.includes(k) ? rij.filter(x => x !== k) : [...rij, k];
class Component extends DCLogic {
  constructor(props) { super(props); this.state = { lijst: [], open: [], wie: {} }; }
  ${KIJKLOGICA}
  renderVals() {
    const s = this.state, v = {};
    for (const f of FILMS) v['f_' + f] = { ...this.kijk(f), zet: () => this.setState(n => ({ lijst: wissel(n.lijst, f) })) };
    for (const k of MAKERS) { const open = s.open.includes(k); v['m_' + k] = { open, dicht: !open, aan: String(open), draai: open ? 180 : 0, zet: () => this.setState(n => ({ open: wissel(n.open, k) })) }; }
    for (const [f, lijst] of Object.entries(CREW)) {
      const w = lijst.find(c => c.k === s.wie[f]);
      v['i_' + f] = w ? { leeg: false, vol: true, n: w.n, w: w.w[0].toUpperCase() + w.w.slice(1) + '.', z: w.z } : { leeg: true, vol: false, n: '', w: '', z: '' };
      v['s_' + f] = w ? { aan: 1, x: w.x, y: w.y, r: w.r } : { aan: 0, x: '50%', y: '50%', r: '12cqw' };
      for (const c of lijst) v['g_' + f + '_' + c.k] = { aan: String(s.wie[f] === c.k), kies: () => this.setState(n => ({ wie: { ...n.wie, [f]: n.wie[f] === c.k ? '' : c.k } })) };
    }
    return v;
  }
}`;
