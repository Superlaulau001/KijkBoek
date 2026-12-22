// foto.mjs: de foto van de maker van de week, precies zo groot als bij A. Eén bron voor Keuze-Ontdek en Keuze-Maker.
import { t, img, lijntje } from './blokken.mjs'; import { MAKERS } from './data.mjs';
const y = MAKERS.yara, INKT = '#050A2E';
/** Onderaan wordt het avond: oranje, paars, donkerblauw. Zo loopt de foto over in de lucht van de straat (dezelfde kleur, dus zonder naad). */
const NACHT = `<span aria-hidden="true" style="position:absolute;left:0;right:0;bottom:-1px;height:42%;background:linear-gradient(180deg,rgba(150,34,110,0) 0%,rgba(122,30,116,.3) 34%,rgba(52,20,98,.68) 68%,rgba(12,12,56,.94) 90%,${t.bg} 100%);pointer-events:none"></span>`;
/** `terug`: links is ruimte voor de terugknop en de titel is de h1. Anders is de titel gewone tekst met een pijltje: de hele foto is dan een link. */
export const foto = ({ terug = false } = {}) => { const letter = 'margin:0;font-weight:600;font-size:22px;line-height:1.2;letter-spacing:-.01em;white-space:nowrap';
  return `${img('m-omslag', 'width:100%;height:100%;object-position:50% 100%;', `Portret van ${y.naam} met een kroket in de hand`)}${NACHT}
<span style="position:absolute;left:${terug ? 62 : 20}px;right:${terug ? 16 : 20}px;top:${terug ? 17 : 13}px;display:flex;align-items:baseline;justify-content:space-between;gap:8px;color:${INKT}">${terug ? `<h1 style="${letter}">Maker van de week</h1>` : `<span style="${letter};display:flex;align-items:center;gap:3px">Maker van de week${lijntje('<path d="m9 5 7 7-7 7"></path>', 21, 2.8)}</span>`}<span style="flex:none;white-space:nowrap;font-size:16px;font-weight:500">nog 5 dagen</span></span>
<span style="position:absolute;left:17px;bottom:12px;font-weight:600;font-size:86px;line-height:.86;letter-spacing:-.04em;color:#FFFFFF">${y.v}<br>${y.a}</span>` };
export const VAK = `position:relative;aspect-ratio:390/580;margin:0 -20px;overflow:hidden;background:linear-gradient(#FF8A5C 60%,${t.bg} 60%);`;
/** Vervangt precies één stuk; stopt als het er niet of vaker staat. Zo blijven de borden echt gelijk aan A en B. */
export const ruil = (s, van, naar) => { const n = van instanceof RegExp ? (s.match(new RegExp(van.source, van.flags + 'g')) || []).length : s.split(van).length - 1; if (n !== 1) throw new Error(`${n}x gevonden: ${String(van).slice(0, 70)}`); return s.replace(van, () => naar) };
