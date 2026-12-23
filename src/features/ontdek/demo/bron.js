// De voorbeeldversie van Ontdek (flags.ontdekDemo): verzonnen makers, films en filmhuizen uit demo.json,
// en wie er aan elke film meededen uit crew.json.
// De datums tellen vanaf vandaag, zodat het voorbeeld niet veroudert. Wat je op je kijklijst zet, staat alleen in het geheugen:
// verzonnen films komen nooit in je echte gegevens (core/store) en gaan nooit naar de server.
import demo from './demo.json' with { type: 'json' };
import crew from './crew.json' with { type: 'json' };
import { iso, toDate } from '../../../core/format.js';
import { appDay } from '../../../core/tijd.js';
import { lang } from '../../../core/i18n/index.js';
import { VOORBEELD } from '../agenda.js';

const zeg = x => (!x ? '' : typeof x === 'string' ? x : x[lang()] ?? x.nl);
const beeld = k => new URL(`./beeld/${k}.webp`, import.meta.url).href;
const leeg = new URL('../beeld/leeg-aan.webp', import.meta.url).href;
const plus = (dag, n) => { const d = toDate(dag); d.setDate(d.getDate() + n); return iso(d) };

const film = k => { const f = demo.films[k]; return { id: k, titel: f.t, min: f.min, zin: zeg(f.zin), beeld: beeld('n-' + k), kijk: true, link: VOORBEELD } };
const maker = k => { const m = demo.makers[k]; return { id: k, voornaam: m.v, achternaam: m.a, naam: `${m.v} ${m.a}`, oud: m.oud, plaats: m.plaats, zegt: zeg(m.zegt), foto: beeld('p-' + k), film: film(m.film), link: VOORBEELD,
  portret: k === demo.week.maker ? '' : beeld('q-' + k), crew: crewVan(m.film), ook: ookVan(k, m.film) } };
/** Films met een crewfoto hebben per persoon een plek op die foto; bij de andere staan er hoofden. */
const crewVan = f => ({ foto: crew.films[f][0].x ? beeld('c-' + f) : '', mensen: crew.films[f].map(p => ({ ...p, naam: naamVan(p.id), wat: zeg(p.wat), zin: zeg(p.zin), foto: p.x ? '' : beeld('p-' + p.id) })) });
const naamVan = k => crew.namen[k] || `${demo.makers[k].v} ${demo.makers[k].a}`;
const ookVan = (k, eigen) => Object.entries(crew.films).filter(([f]) => f !== eigen).flatMap(([f, c]) => c.filter(p => p.id === k).map(p => ({ titel: demo.films[f].t, beeld: beeld('n-' + f), wat: zeg(p.wat) })));

/** Alles voor Ontdek in één keer, in de app-taal. De echte bron (echt-bron.js) geeft dezelfde vorm. */
export function haal(vandaag = appDay()) {
  const huizen = demo.huizen.map(h => ({ id: h.id, naam: h.naam, plaats: h.plaats, stoelen: zeg(h.stoelen), zin: zeg(h.zin), kort: zeg(h.kort),
    licht: beeld('s-' + h.id), maker: maker(h.maker), datum: plus(vandaag, h.over), tijd: h.tijd, kaartjes: VOORBEELD, erbij: zeg(h.erbij) }));
  const w = demo.week;
  return {
    straat: { donker: beeld('s-uit'), leeg }, huizen, makers: Object.keys(demo.makers).map(maker),
    week: { maker: maker(w.maker), omslag: beeld('m-omslag'), omslagGroot: beeld('m-omslag-groot'), over: zeg(w.over), huis: huizen.find(h => h.maker.id === w.maker),
      vragen: w.vragen.map(q => ({ vraag: zeg(q.v), antwoord: zeg(q.a), beeld: q.beeld ? beeld(q.beeld) : '', alt: q.alt || '' })) }
  };
}

const lijst = new Set();
export const opLijst = id => lijst.has(id);
/** Op of van de kijklijst van het voorbeeld. Geeft terug of hij er nu op staat. */
export const wissel = id => { if (lijst.delete(id)) return false; lijst.add(id); return true };
/** Het voorbeeld opnieuw beginnen (bij uitloggen en in de tests). */
export const vergeet = () => lijst.clear();
