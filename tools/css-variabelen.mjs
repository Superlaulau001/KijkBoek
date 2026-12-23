// Krijgt een css-variabele op de ene plek een kleur en op de andere een maat? Dan gaat het stil mis: met --rand: 32px is 'border: 2px solid var(--rand)'
// geen geldige rand meer, en de browser laat hem weg zonder iets te melden. Voor check-regels.mjs (regel 10) en test/css-variabelen.test.js.
const KLEUR = /^(#[0-9a-f]{3,8}|(rgb|hsl)a?\(.*|(hwb|oklab|oklch|lab|lch|color|color-mix)\(.*|transparent|currentcolor|white|black)$/i;
const MAAT = /(^|[\s(,])-?[\d.]+(px|r?em|ch|ex|[dsl]?v(w|h|min|max)|cq(w|h|i|b)|%)(?![\w-])|\benv\(/i;

/** Commentaar en tekst tussen aanhalingstekens weg; wat overblijft staat nog op dezelfde regel. */
const kaal = css => css.replace(/\/\*[^]*?\*\/|"[^"\n]*"|'[^'\n]*'/g, s => s.replace(/[^\n]/g, ' '));
/** Elke plek waar een variabele een waarde krijgt. */
const plekken = ([pad, css]) => [...kaal(css).matchAll(/(^|[{;\s])(--[\w-]+)\s*:([^;{}]*)/g)]
  .map(m => ({ naam: m[2], waarde: m[3].trim(), pad, regel: css.slice(0, m.index + m[1].length).split('\n').length }));

/**
 * De variabelen die zowel een kleur als een maat krijgen. bestanden = [[pad, css]] → [{naam, plekken: [{pad, regel, soort}]}]
 * Verwijst een variabele naar een andere (var(--kleur-rand)), dan telt wat die andere is. Een lettertype, tijd of los getal telt niet mee.
 */
export function dubbelGebruikt(bestanden) {
  const alle = bestanden.flatMap(plekken);
  const soort = (waarde, gehad = []) => {
    const naar = waarde.match(/^var\(\s*(--[\w-]+)\s*(,.*)?\)$/)?.[1];
    if (naar) return gehad.includes(naar) ? null : alle.filter(p => p.naam === naar).map(p => soort(p.waarde, [...gehad, naar])).find(Boolean) || null;
    return KLEUR.test(waarde) ? 'kleur' : MAAT.test(waarde) ? 'maat' : null;
  };
  const met = alle.map(p => ({ ...p, soort: soort(p.waarde) })).filter(p => p.soort);
  return [...new Set(met.map(p => p.naam))].map(naam => ({ naam, plekken: met.filter(p => p.naam === naam) })).filter(v => new Set(v.plekken.map(p => p.soort)).size > 1);
}
