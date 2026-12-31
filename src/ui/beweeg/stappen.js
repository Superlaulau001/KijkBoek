// De bewegingen van Fillem als getallen: hoe lang, hoe vlot, en langs welke punten. Alles puur, dus na te rekenen in test/beweeg.test.js.
// Drie regels, zodat een iPhone een beweging helemaal zelf tekent en hij niet hapert als de app iets anders doet:
// - alleen transform en opacity (en waar het echt nodig is wat blur), nooit een breedte of een marge;
// - de vaart staat per stap, nooit over het geheel, en nooit als linear(…) met punten: die rekent WebKit in de app zelf uit;
// - begint iets later, dan wacht het in zijn eigen stappen (metWacht), niet met een delay: zo'n late start kost op iOS een beeld.

/** Hoe vlot iets begint en uitloopt. */
export const VAART = { uit: 'cubic-bezier(.2,.8,.2,1)', sterk: 'cubic-bezier(.16,1,.3,1)', inuit: 'cubic-bezier(.6,0,.35,1)', venster: 'cubic-bezier(.2,.85,.25,1)' };
/** Hoe lang iets duurt (ms). Zelf uitgekozen door Laurens op 31 december 2026, met voorbeelden die je kon afspelen. */
export const DUUR = {
  teken: 240, tekenKnop: 270, getal: 340, vak: 380, streep: 400, schakelaar: 400, woord: 340, zin: 380,
  menu: 330, menuStap: 27, zegel: 300, zegelStap: 72, pen: 420, penStap: 55, gloed: 1700, gloedKort: 1300, vlucht: 640, stoel: 560, veld: 380, vond: 150, ronde: 820,
  sluit: 380, regel: 420, leesRegel: 450,   // een ring die sluit, de regel die daarna verandert, en hoe lang je die nog kunt lezen
  toets: 383,   // even lang als het toetsenbord van iOS
  terug: 420,          // zo lang nadat je terugging: dan staat de lijst stil, en wordt het oude woord achter een regel het nieuwe
  // de filmpas die openklapt, en de vier films die daarna een voor een komen. Hij blijft eerst nog heel even dicht: een heel nieuw scherm tekenen kost een iPhone een
  // paar beeldjes, en zonder dat wachten was hij al ruim half open voor je iets zag (gemeten op iOS 27)
  pas: 460, pasWacht: 160, pasStap: 45, film: 330,
  doeTeken: 280, lees: 140, kleur: 200   // een knop die vertelt hoe ver hij is: het teken, hoe lang hij blijft staan als het gelukt is, en een kleur die wegvloeit
};

export const mix = (a, b, p) => a + (b - a) * p;

/** Zet de vaart en het wachten in de stappen zelf. Een stap zonder offset staat op zijn gelijke deel. → {stappen, duur} voor el.animate() */
export function metWacht(stappen, duur, wacht = 0, vaart = VAART.uit) {
  const n = stappen.length - 1, heel = duur + wacht;
  const rij = stappen.map((s, i) => ({ easing: vaart, ...s, offset: (wacht + (s.offset ?? i / n) * duur) / heel }));
  return { duur: heel, stappen: wacht > 0 ? [{ ...rij[0], offset: 0, easing: 'linear' }, ...rij] : rij };
}

const veer = (demping, vlot) => { const w = vlot * Math.sqrt(1 - demping * demping); return t => 1 - Math.exp(-demping * vlot * t) * (Math.cos(w * t) + demping * vlot / w * Math.sin(w * t)) };
/** Een veer: hij schiet iets door en komt dan tot rust. Geef een moment (0 tot 1), je krijgt hoe ver hij is. */
export const VEER = { los: veer(.58, 11), zacht: veer(.78, 9) };
/** Een veer als losse stappen. wat(p) → de stap als hij op p is (0 = begin, 1 = klaar, even iets meer als hij doorschiet). */
export const veerStappen = (vorm, wat, n = 24) => Array.from({ length: n + 1 }, (_, i) => ({ ...wat(i === n ? 1 : vorm(i / n)), easing: 'linear' }));

// Zo beweegt het toetsenbord van iOS: een veer die net niet doorschiet (stijfheid 555, demping 47,1), en na 0,38 seconde staat hij stil. Uitgelezen op iOS 27.
const TOETS = 23.56;
/** Hoe ver het toetsenbord nog moet als het `ms` onderweg is: 1 = alles, 0 = het staat er. */
export const toetsRest = ms => { const t = TOETS * Math.max(0, ms) / 1000; return ms >= DUUR.toets ? 0 : (1 + t) * Math.exp(-t) };
/** Iets dat gelijk met het toetsenbord van hoogte `van` naar `naar` gaat (px). Duurt DUUR.toets. */
export const toetsStappen = (van, naar = 0, n = 24) => Array.from({ length: n + 1 }, (_, i) => ({ transform: `translateY(${+(naar + (van - naar) * toetsRest(DUUR.toets * i / n)).toFixed(2)}px)`, easing: 'linear' }));

/**
 * Iets dat naar een andere plek gaat: uitgerekt onderweg, plat tegen de rand, en terug in vorm. Gerekend vanuit de plek waar het uitkomt.
 * ver = hoeveel px verderop het begint (met plus of min), b = hoe lang het is in die richting, was = hoe lang het daar was (1 = even lang),
 * staand = het gaat op en neer. lang, plat en deuk = hoe ver het uitrekt, hoe dun het dan is, en hoe kort het wordt als het aankomt.
 */
export function rekStappen({ staand = false, ...vorm }) {
  return rek(vorm).map(({ x, l, d, ...rest }) => ({ transform: staand ? `translateY(${x}px) scale(${d},${l})` : `translateX(${x}px) scale(${l},${d})`, ...rest }));
}
function rek({ ver, b, was = 1, lang = 1 + Math.min(.42, .2 + Math.abs(ver) / b * .07), plat = .84, deuk = .86 }) {
  const kant = Math.sign(-ver) || 1;
  return [
    { x: ver, l: was, d: 1, easing: 'cubic-bezier(.4,0,.7,.6)' },
    { x: ver * .48, l: lang * mix(was, 1, .52), d: plat, offset: .3, easing: 'cubic-bezier(.3,.4,.6,1)' },
    { x: kant * b * (1 - deuk) / 2, l: deuk, d: 1 + (1 - deuk) * .8, offset: .58, easing: 'ease-in-out' },
    { x: -kant * b * .012, l: 1.035, d: .975, offset: .8, easing: 'ease-in-out' },
    { x: 0, l: 1, d: 1 }
  ];
}
/** Hetzelfde, maar dan voor iets met ronde hoeken (rond px): alleen het midden rekt uit, de twee uiteinden schuiven mee. Zo blijven de hoeken rond, ook als het van
 *  een smalle naar een brede knop gaat. → stappen voor het geheel (dunner en dikker), het linker uiteinde, het midden en het rechter */
export function pilStappen({ rond, ...vorm }) {
  const { b } = vorm, punten = rek(vorm), midden = Math.max(1, b - 2 * rond), zet = fn => punten.map(p => { const { offset, easing } = p; return { transform: fn(p), ...(offset && { offset }), ...(easing && { easing }) } });
  return {
    geheel: zet(p => `scaleY(${p.d})`), links: zet(p => `translateX(${p.x + (b - p.l * b) / 2}px)`), rechts: zet(p => `translateX(${p.x - (b - p.l * b) / 2}px)`),
    midden: zet(p => `translateX(${p.x}px) scaleX(${Math.max(1, p.l * b - 2 * rond) / midden})`)
  };
}

/**
 * Een boog: opzij en op-en-neer hebben elk een eigen vaart, dus elk een eigen laag. dx, dy = waar het uitkomt. omhoog = het gaat naar boven (een vriend naar zijn
 * stoel); anders springt het eerst `hoog` px op en valt dan (een affiche naar de tabbalk). eind = hoe groot het aankomt, weg = het lost daar op,
 * pop = het komt op zijn beginplek uit het niets. → stappen voor de laag opzij, die op en neer, en die krimpt.
 */
export function boogStappen({ dx, dy, omhoog = false, hoog = 46, eind = 1, weg = false, pop = false }) {
  const s = (x, o = 1, rest = {}) => ({ transform: `scale(${x})`, opacity: o, easing: 'linear', ...rest });
  return {
    opzij: [{ transform: 'translateX(0)', easing: omhoog ? 'cubic-bezier(.55,.05,.6,.95)' : 'cubic-bezier(.35,.1,.6,.9)' }, { transform: `translateX(${dx}px)` }],
    hoogte: omhoog ? [{ transform: 'translateY(0)', easing: 'cubic-bezier(.12,.75,.3,1)' }, { transform: `translateY(${dy}px)` }]
      : [{ transform: 'translateY(0)', easing: 'cubic-bezier(.2,.7,.4,1)' }, { transform: `translateY(${-hoog}px)`, offset: .36, easing: 'cubic-bezier(.5,0,.8,.55)' }, { transform: `translateY(${dy}px)` }],
    maat: [...(pop ? [s(.72, 0), s(1.04, 1, { offset: .14 })] : [s(1)]), s(mix(1, eind, .28), 1, { offset: .4 }), s(mix(1, eind, .85), weg ? .95 : 1, { offset: .86 }), s(eind, weg ? 0 : 1)]
  };
}
