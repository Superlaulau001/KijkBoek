// Twee kanten veranderden hetzelfde (twee tabbladen, of een ander toestel via de sync): samenvoegen in plaats van overschrijven.
// Puur: geen opslag, geen netwerk. Er zijn steeds drie standen:
//   was  = waar jij van uitging (wat je scherm liet zien)
//   mijn = wat jij ervan maakte
//   hun  = wat er nu echt op het toestel staat
// Alleen wat jij veranderde (mijn anders dan was) gaat over `hun` heen; de rest blijft zoals het daar staat. null = bestaat niet (meer).
import { cijferVan } from './records.js';

const opNaam = (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v);
/** Zelfde inhoud, ongeacht de volgorde van velden. */
export const gelijk = (a, b) => a === b || JSON.stringify(a, opNaam) === JSON.stringify(b, opNaam);
const niets = v => v === undefined || v === null || v === false;
const zelfdeVeld = (a, b) => (niets(a) && niets(b)) || gelijk(a, b);   // geen cijfer is geen cijfer, of er nu null staat of niets
const kaart = (l, sleutel) => new Map((l || []).map(x => [sleutel(x), x]));
const zet = (o, k, v) => { if (v === undefined) delete o[k]; else o[k] = v };

/** Wat vanzelf verandert (de titel komt van TMDB, upd is een tijdstip). Dat haalt nooit iets terug wat ergens anders is weggehaald. */
const VANZELF = new Set(['t', 'upd']);
/** De velden die jij veranderde. `zonder`: het veld met de losse onderdelen (kijkbeurten, films in een lijst), dat gaat apart. */
const veranderd = (was, mijn, zonder) => [...new Set([...Object.keys(was), ...Object.keys(mijn)])].filter(k => k !== zonder && !zelfdeVeld(was[k], mijn[k]));

const opId = l => l.id;
/** Zelfde kijkbeurt? Leeg is leeg: de server vult soms `false` of een lege tekst in waar hier niets stond. */
const zelfdeLog = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].every(k => (!a[k] && !b[k]) || gelijk(a[k], b[k]));
/** Zelfde kijkbeurten, ongeacht de volgorde. */
function zelfdeLogs(a, b) {
  const m = kaart(b, opId);
  return a.length === b.length && a.every(l => m.has(l.id) && zelfdeLog(l, m.get(l.id)));
}
/** Kijkbeurten: wat jij toevoegde, aanpaste of weghaalde, bovenop wat daar gebeurde. */
function logsSamen(was, mijn, hun) {
  const w = kaart(was, opId), h = kaart(hun, opId), m = kaart(mijn, opId), uit = [];
  for (const l of mijn) {
    const oud = w.get(l.id), nu = h.get(l.id);
    if (oud && nu) { const x = { ...nu }; for (const k of new Set([...Object.keys(oud), ...Object.keys(l)])) if (!gelijk(oud[k], l[k])) zet(x, k, l[k]); uit.push(x) }
    else if (!oud || !gelijk(oud, l)) uit.push(l);   // nieuw van jou; of daar weggehaald terwijl jij hem net aanpaste: dan komt hij terug
  }
  for (const l of hun) if (!w.has(l.id) && !m.has(l.id)) uit.push(l);   // nieuw van daar
  return uit;
}

/** Zelfde film, op de titel en het tijdstip na (die veranderen vanzelf)? */
export const filmGelijk = (a, b) => veranderd(a, b, 'logs').every(k => VANZELF.has(k)) && zelfdeLogs(a.logs, b.logs);

const GEEN_FILM = { rating: null, watch: false, logs: [] };
/** Wat jij van een film vindt. De rest (titel, eigen film, …) zegt welke film het is, en komt mee als een weggehaalde film terugkomt. */
const VAN_JOU = new Set(['rating', 'watch', 'watchAt', 'fav', 'logs', 'upd']);
/** Filmdocumenten samenvoegen. → het nieuwe document, of null: de film is daar weggehaald en jij veranderde niets aan hem. */
export function filmDrieweg(was, mijn, hun) {
  const w = was || GEEN_FILM, { logs: hunLogs, ...uit } = hun || GEEN_FILM;
  const velden = veranderd(w, mijn, 'logs'), beurten = !zelfdeLogs(w.logs, mijn.logs);
  if (!hun && was && !beurten && velden.every(k => VANZELF.has(k))) return null;
  for (const k of velden) zet(uit, k, mijn[k]);
  if (velden.includes('watch') || velden.includes('watchAt')) { zet(uit, 'watch', mijn.watch); zet(uit, 'watchAt', mijn.watchAt) }   // horen bij elkaar
  uit.logs = logsSamen(w.logs, mijn.logs, hunLogs);
  if (beurten || !zelfdeLogs(w.logs, hunLogs)) uit.rating = cijferVan(uit.logs);   // het cijfer is dat van de laatste kijkbeurt
  if (!hun) for (const k of Object.keys(mijn)) if (!VAN_JOU.has(k) && !(k in uit)) uit[k] = mijn[k];
  uit.key = mijn.key; uit.id = mijn.id;
  if (niets(uit.t)) zet(uit, 't', mijn.t);
  zet(uit, 'upd', Math.max(mijn.upd || 0, (hun && hun.upd) || 0) || undefined);
  return uit;
}

/** Een rij met losse onderdelen (films in een lijst, makers, diensten): jouw volgorde, zonder wat daar wegging en met wat daar bij kwam. Veranderde alleen
 *  daar de volgorde, dan die van daar: anders maakt een film erbij zetten het slepen op je andere apparaat ongedaan. */
function reeksSamen(was, mijn, hun, sleutel) {
  const w = kaart(was, sleutel), m = kaart(mijn, sleutel), h = kaart(hun, sleutel), overal = x => [w, m, h].every(l => l.has(sleutel(x))), volg = l => l.filter(overal).map(sleutel).join('\n');
  let uit = mijn.filter(x => h.has(sleutel(x)) || !w.has(sleutel(x))).map(x => { const k = sleutel(x), nu = h.get(k); return nu !== undefined && gelijk(w.get(k), x) ? nu : x });
  // daar versleept en hier niet: dan telt de volgorde van daar, en blijven alleen de plekken van wat jij toevoegde
  if (volg(mijn) === volg(was) && volg(hun) !== volg(was)) { const van = kaart(uit, sleutel), daar = hun.filter(overal); uit = uit.map(x => (overal(x) ? van.get(sleutel(daar.shift())) : x)) }
  const nieuw = x => !w.has(sleutel(x)) && !m.has(sleutel(x)), eerste = hun.findIndex(x => !nieuw(x)), grens = eerste < 0 ? hun.length : eerste;
  return [...hun.slice(0, grens), ...uit, ...hun.slice(grens).filter(nieuw)];   // daar vooraan toegevoegd: ook hier vooraan
}

const filmId = x => String(x.id);
/** Lijsten samenvoegen. → de nieuwe lijst, of null: daar weggehaald en jij veranderde niets. Veranderde je wel iets, dan komt hij heel terug. */
export function lijstDrieweg(was, mijn, hun) {
  const w = was || { items: [] }, velden = veranderd(w, mijn, 'items'), films = x => x.items.map(filmId).join();
  if (!hun) return was && films(was) === films(mijn) && velden.every(k => VANZELF.has(k)) ? null : { ...mijn };
  const uit = { ...hun };
  for (const k of velden) zet(uit, k, mijn[k]);
  uit.items = reeksSamen(w.items, mijn.items, hun.items || [], filmId);
  zet(uit, 'upd', Math.max(mijn.upd || 0, hun.upd || 0) || undefined);
  return uit;
}

/** Een voorkeur: rijen (makers, diensten, overgeslagen films) samenvoegen, bij één keuze (het maatje) telt de laatste. */
export function waardeDrieweg(was, mijn, hun) {
  if (gelijk(was, hun) || !Array.isArray(mijn) || !(Array.isArray(hun) || niets(hun))) return mijn;
  return reeksSamen(Array.isArray(was) ? was : [], mijn, hun || [], x => String(x && typeof x === 'object' ? x.id : x));
}
