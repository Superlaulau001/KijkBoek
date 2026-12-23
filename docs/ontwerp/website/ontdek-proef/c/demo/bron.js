// De voorbeeldversie van Ontdek (flags.ontdekDemo): verzonnen makers, films en filmhuizen uit demo.json.
// De datums tellen vanaf vandaag, zodat het voorbeeld niet veroudert. Wat je op je kijklijst zet, staat alleen in het geheugen:
// verzonnen films komen nooit in je echte gegevens (core/store) en gaan nooit naar de server.
import demo from './demo.json' with { type: 'json' };
import { iso, toDate, today } from '../../../core/format.js';
import { lang } from '../../../core/i18n/index.js';
import { VOORBEELD } from '../agenda.js';

const zeg = x => (!x ? '' : typeof x === 'string' ? x : x[lang()] ?? x.nl);
const hier = import.meta.url, beeld = k => new URL('./beeld/' + k + '.webp', hier).href;
const leeg = new URL('../beeld/leeg-aan.webp', import.meta.url).href;
const plus = (dag, n) => { const d = toDate(dag); d.setDate(d.getDate() + n); return iso(d) };

const film = k => { const f = demo.films[k]; return { id: k, titel: f.t, min: f.min, zin: zeg(f.zin), beeld: beeld('n-' + k), kijk: true, link: VOORBEELD } };
const maker = k => { const m = demo.makers[k]; return { id: k, voornaam: m.v, achternaam: m.a, naam: `${m.v} ${m.a}`, oud: m.oud, plaats: m.plaats, zegt: zeg(m.zegt), foto: beeld('p-' + k), film: film(m.film), link: VOORBEELD } };

/** Alles voor Ontdek in één keer, in de app-taal. De echte bron (echt-bron.js) geeft dezelfde vorm. */
export function haal(vandaag = today()) {
  const huizen = demo.huizen.map(h => ({ id: h.id, naam: h.naam, plaats: h.plaats, stoelen: zeg(h.stoelen), zin: zeg(h.zin), kort: zeg(h.kort),
    licht: beeld('s-' + h.id), los: beeld('c-' + h.id), maker: maker(h.maker), datum: plus(vandaag, h.over), tijd: h.tijd, kaartjes: VOORBEELD, erbij: zeg(h.erbij) }));
  const w = demo.week, k = demo.klas;
  return {
    straat: { donker: beeld('s-uit'), leeg, nacht: beeld('c-uit'), voor: beeld('c-voor'), leegLos: beeld('c-leeg'), wand: beeld('c-wand'), wandvoor: beeld('c-wandvoor') }, huizen, makers: Object.keys(demo.makers).map(maker),
    week: { maker: maker(w.maker), omslag: beeld('m-omslag'), over: zeg(w.over), huis: huizen.find(h => h.maker.id === w.maker),
      vragen: w.vragen.map(q => ({ vraag: zeg(q.v), antwoord: zeg(q.a), beeld: q.beeld ? beeld(q.beeld) : '', alt: q.alt || '' })) },
    klas: { jaar: +vandaag.slice(0, 4), foto: beeld('m-klas'), kop: zeg(k.kop), mensen: k.mensen.map(p => ({ ...p, zin: zeg(p.zin) })) }
  };
}

const lijst = new Set();
export const opLijst = id => lijst.has(id);
/** Op of van de kijklijst van het voorbeeld. Geeft terug of hij er nu op staat. */
export const wissel = id => { if (lijst.delete(id)) return false; lijst.add(id); return true };
/** Het voorbeeld opnieuw beginnen (bij uitloggen en in de tests). */
export const vergeet = () => lijst.clear();
