// De vragen van een week terwijl Laurens eraan werkt. Ze staan op vijftien vaste plekken, ook als er nog een paar leeg of half zijn: 'vraag 7' blijft vraag 7.
// Wat klopt gaat vanzelf naar de server. Wat nog niet klopt neemt die niet aan; dat blijft op dit toestel staan (kb-quizvragen), ook als iOS de app afsluit
// terwijl hij ergens anders iets opzoekt.
import { cacheGet, cacheSet, cacheDel } from '../../core/cache.js';
import { onthoudenAccount } from '../../core/auth/index.js';
import { opAchtergrond } from '../../core/levensloop.js';
import { store } from '../../core/store/index.js';
import { VAN_SERVER, zetWeek } from '../../core/gedeeld/quizbeheer.js';
import { VRAGEN } from '../quiz/klok.js';
import { fouten, isLeeg, legeVraag, net } from './keuring.js';
import { filmBij } from './plakken.js';
import { laatsteUur, magKlaarzetten, terugWeg } from './taken.js';
import { nu, opWeek, stand, verander, vraagWeek, weekVan, weken } from './logic.js';

const SLEUTEL = 'kb-quizvragen', BEWAAR = 60 * 864e5;
/** Zo lang (ms) na je laatste letter staat het op het toestel, en gaat het naar de server. */
export const WACHT = { toestel: 500, server: 2000 };
const KERN = ['vraag', 'antwoorden', 'goed', 'filmId', 'bron', 'niveau'];
/** Wat de server van een vraag bewaart. */
const kern = v => Object.fromEntries(KERN.map(k => [k, v[k]])), afdruk = vragen => JSON.stringify(vragen.map(kern));
/** Zoals hij naar de server gaat: geen spaties te veel. Wat je typt blijft staan zoals je het typte. */
export const schoon = v => ({ ...v, vraag: net(v.vraag), antwoorden: v.antwoorden.map(net), bron: net(v.bron) });

/** 'account:week' → {k, plekken, basis, weg, minder, anders, gezien, loopt, nog, fout}. Een plek is null of {v: de vraag, was: hoe hij op de server staat, of
 *  null}. basis = afdruk van wat er op de server stond toen we het laatst keken. weg = {af, plek}: wat we er daarna heen stuurden, en van welke plekken, zolang
 *  we niet weten of het aankwam. minder = hier is een vraag weggehaald die daar nog staat. anders = intussen staat daar iets anders (een ander toestel).
 *  gezien = na het verzetten staan daar nog vragen die de spelers al zagen: hier zijn die plekken leeg. */
const werk = new Map();
const sleutel = quiz => `${onthoudenAccount()?.id || ''}:${quiz}`, van = quiz => werk.get(sleutel(quiz));

// ---------- hoe staat het ervoor? ----------
/** 'leeg', 'mis' (er klopt iets niet), 'los' (klopt, maar staat nog niet op de server) of 'klaar'. */
export function standVan(p) {
  if (!p || (isLeeg(p.v) && !p.was)) return 'leeg';
  const v = schoon(p.v); return fouten(v).length ? 'mis' : p.was && afdruk([v]) === afdruk([p.was]) ? 'klaar' : 'los';
}
export const plekken = quiz => van(quiz)?.plekken || Array(VRAGEN).fill(null);
export const vraagOp = (quiz, i) => plekken(quiz)[i]?.v || legeVraag();
/** De vragen die er staan, zonder de lege plekken: [{nr, …vraag}]. */
export const vraagLijst = quiz => plekken(quiz).flatMap((p, i) => (standVan(p) === 'leeg' ? [] : [{ nr: i + 1, ...schoon(p.v) }]));
/** {fout, anders, gezien, mist} voor boven de lijst. mist = zoveel vragen ontbreken er nog aan de vijftien. */
export function werkStand(quiz) {
  const w = van(quiz); return { fout: w?.fout || null, anders: !!w?.anders, gezien: !!w?.gezien, mist: VRAGEN - (w ? teSturen(w).length : 0) };
}
const onbewaard = w => !!w.minder || w.plekken.some(p => ['mis', 'los'].includes(standVan(p)));
/** Moet dit op het toestel blijven staan? Ook als alles bewaard is, zolang er een gat in zit (anders schuiven de nummers op) of een film nog geen nummer heeft. */
const moetStaan = w => onbewaard(w) || !!w.weg || w.plekken.some((p, i) => (p ? p.v.film && !p.v.filmId : w.plekken.slice(i).some(Boolean)));

// ---------- op het toestel ----------
let klok = 0;
const opToestel = ({ plekken, basis, weg = null, minder = false }) => ({ plekken, basis, weg, minder });
const naarToestel = m => (Object.keys(m).length ? cacheSet(SLEUTEL, m) : cacheDel(SLEUTEL));
function schrijf() {
  clearTimeout(klok); klok = 0; const m = cacheGet(SLEUTEL, {}), jong = Date.now() - BEWAAR;
  for (const k of Object.keys(m)) if (!(m[k].op > jong)) delete m[k];
  for (const w of werk.values()) if (moetStaan(w)) m[w.k] = { ...opToestel(w), op: Date.now() }; else delete m[w.k];
  naarToestel(m);
}
const straks = () => { klok ||= setTimeout(schrijf, WACHT.toestel) };
function vanToestel(k) { const m = cacheGet(SLEUTEL, {})[k]; return m?.plekken?.length === VRAGEN ? { k, ...opToestel(m) } : null }
opAchtergrond(() => { if (klok) schrijf() });
/** Uitgelogd: uit het geheugen. Van het toestel gaat het weg als ook de films daar weggaan; ben je alleen je sessie kwijt, dan niet. */
export function vergeetVragen() { if (klok) schrijf(); for (const w of werk.values()) clearTimeout(w.straks); werk.clear() }
store.subscribe(e => {
  if (e.type === 'wis') { vergeetVragen(); cacheDel(SLEUTEL) }
  if (e.type !== 'weg') return;
  const m = cacheGet(SLEUTEL, {}); for (const k of Object.keys(m)) if (e.accounts.includes(k.split(':')[0])) delete m[k]; naarToestel(m);
});

// ---------- naast de server leggen ----------
const plekVan = v => (v ? { v: { ...legeVraag(), ...kern(v) }, was: kern(v) } : null);
/** Precies zoals het op de server staat. */
const vers = vragen => ({
  plekken: Array.from({ length: VRAGEN }, (_, i) => plekVan(vragen[i])), basis: afdruk(vragen), weg: null, minder: false, anders: null, fout: null
});
/** Wat er van elke plek naar de server gaat: de vraag als hij klopt, anders hoe hij daar al stond. Een halve nieuwe vraag wacht. → [{i: de plek, v}] */
const teSturen = w => w.plekken.flatMap((p, i) => {
  if (!p) return []; const s = schoon(p.v), v = fouten(s).length ? p.was : kern(s); return v ? [{ i, v }] : [];
});
const pakket = w => { const rij = teSturen(w); return { af: afdruk(rij.map(x => x.v)), plek: rij.map(x => x.i) } };
/** De server heeft dit pakket, en geeft het terug als vragen. Wat er intussen op een plek veranderd is, blijft staan en gaat straks. */
function bewaard(w, { af, plek }, vragen) {
  const heen = JSON.parse(af);
  plek.forEach((i, j) => {
    const p = w.plekken[i]; if (!p) return; if (afdruk([schoon(p.v)]) === afdruk([heen[j]])) Object.assign(p.v, kern(vragen[j])); p.was = kern(vragen[j]);
  });
  Object.assign(w, { basis: afdruk(vragen), weg: null, minder: plek.some(i => !w.plekken[i]), anders: null, fout: null });
}
/** Na het verzetten van een quiz die al begonnen was. De plek van een vraag die de spelers al zagen is weer leeg, tenzij er al iets anders staat: anders
 *  telde die vraag gewoon weer mee zodra er één andere bewaard werd. voor = de quiz moet nog beginnen. */
function metGezien(w, vragen, voor) {
  w.gezien = voor && vragen.some(v => v.geschrapt); if (!w.gezien) return w;
  vragen.forEach((v, i) => { const p = v.geschrapt && w.plekken[i]; if (!p) return; if (standVan(p) === 'klaar') w.plekken[i] = null; else p.was = null });
  return w;
}
/** Kan deze quiz nog komen? Vóór de start, en daarna alleen als hij is afgezegd en nog naar een ander moment kan. Zo lang blijft staan waar je aan werkte. */
export const kanNog = q => magKlaarzetten(q, nu()) || terugWeg(q, nu(), stand().beheer?.minimum ?? 0, weken()) !== null;
opWeek(({ week, vragen }) => {
  const k = sleutel(week.id), daar = afdruk(vragen), w = werk.get(k) || vanToestel(k) || { k }; werk.set(k, w);   // hetzelfde ding, ook terwijl er iets loopt
  if (!w.plekken || !kanNog(week)) Object.assign(w, vers(vragen));
  else {
    if (daar === w.weg?.af) bewaard(w, w.weg, vragen);   // het kwam aan, alleen het antwoord raakte kwijt
    const hier = pakket(w);
    if (daar === w.basis) w.anders = null; else if (!onbewaard(w)) Object.assign(w, vers(vragen));
    else if (daar === hier.af) bewaard(w, hier, vragen); else w.anders = vragen;
  }
  metGezien(w, vragen, magKlaarzetten(week, nu())); schrijf();
});
/** Neem over wat er op de server staat. Wat hier nog niet bewaard was, is dan weg. */
export function neemNieuwste(quiz) { const w = van(quiz), daar = w?.anders; if (daar) { metGezien(Object.assign(w, vers(daar)), daar, true); schrijf() } }
/** Houd wat hier staat: dat gaat straks over het andere heen. Een halve vraag houdt wat er stond toen hij nog klopte, en dat gaat dan mee. */
export function houdDeze(quiz) {
  const w = van(quiz); if (!w?.anders) return; const er = new Set(w.anders.map(v => afdruk([v])));
  for (const p of w.plekken) if (p?.was && !er.has(afdruk([p.was])) && !fouten(schoon(p.v)).length) p.was = null;   // daar staat hij niet meer zo
  Object.assign(w, { basis: afdruk(w.anders), weg: null, minder: true, anders: null, fout: null }); schrijf();
}
/** Waarin het andere toestel verschilt van wat hier staat: Map van plek → de vraag zoals hij daar staat, of null als die plek daar leeg is. */
export function verschil(quiz) {
  const w = van(quiz), uit = new Map(); if (!w?.anders) return uit;
  // staan er daar evenveel als hier bewaard waren, dan horen ze bij dezelfde nummers, ook als er hier een nummer leeg is
  const met = w.plekken.flatMap((p, i) => (p?.was ? [i] : [])), daar = Array(VRAGEN).fill(null);
  w.anders.slice(0, VRAGEN).forEach((v, j) => { daar[met.length === w.anders.length ? met[j] : j] = v });
  w.plekken.forEach((p, i) => {
    const hier = p && !isLeeg(p.v) ? afdruk([schoon(p.v)]) : null; if (hier !== (daar[i] ? afdruk([daar[i]]) : null)) uit.set(i, daar[i]);
  });
  return uit;
}

// ---------- veranderen ----------
let nieuws = () => {};
/** fn(quiz) als er iets vanzelf bewaard is, of juist niet. */
export const opBewaard = fn => { nieuws = fn };
const zorgVoor = quiz => { const k = sleutel(quiz); if (!werk.has(k)) werk.set(k, { k, ...vers([]) }); return werk.get(k) };
/** Eén veld: 'vraag', 'bron', 'goed', 'filmId', 'niveau', of 'a0' tot en met 'a3'. Een paar tellen na de laatste letter gaat het vanzelf naar de server. */
export function zetVeld(quiz, i, veld, waarde) {
  const w = zorgVoor(quiz), p = w.plekken[i] ||= { v: legeVraag(), was: null }, a = /^a([0-3])$/.exec(veld);
  if (a) p.v.antwoorden = p.v.antwoorden.map((x, j) => (j === +a[1] ? waarde : x)); else p.v[veld] = waarde;
  if (veld === 'filmId') p.v.film = '';
  straks(); clearTimeout(w.straks); w.straks = setTimeout(() => bewaar(quiz), WACHT.server);
}
/** Een vraag weg. Het nummer blijft leeg staan. */
export function haalWeg(quiz, i) { const w = zorgVoor(quiz); w.minder ||= !!w.plekken[i]?.was; w.plekken[i] = null; schrijf(); return bewaar(quiz) }

/**
 * Waar komen de gelezen vragen? Is er nog niets, of zijn het er vijftien, dan is dit de hele lijst. Een paar vragen met een nummer gaan op die plek
 * ('Vraag 7' vervangt vraag 7), en zonder nummer op de lege plekken. → {rij: [plek per vraag], vervangt: [nummers], alles, teVeel, geenPlek}
 */
export function plaatsVoor(quiz, { vragen, echt }) {
  const er = plekken(quiz), leeg = er.flatMap((p, i) => (standVan(p) === 'leeg' ? [i] : [])), n = Math.min(vragen.length, VRAGEN);
  const opNummer = echt && vragen[vragen.length - 1].nr <= VRAGEN, alles = leeg.length === VRAGEN || n === VRAGEN;
  const rij = opNummer ? vragen.map(v => v.nr - 1) : alles ? vragen.slice(0, n).map((_, i) => i) : leeg.slice(0, n);
  const vervangt = (alles ? er.map((_, i) => i) : rij).filter(i => !leeg.includes(i)).map(i => i + 1);
  return { rij, vervangt, alles, teVeel: Math.max(0, vragen.length - VRAGEN), geenPlek: rij.length < n };
}
/** Zet de gelezen vragen neer en bewaar wat klopt. films = [{id, titels}] van deze week. */
export function neemOver(quiz, gelezen, films) {
  const w = zorgVoor(quiz), { rij, alles } = plaatsVoor(quiz, gelezen); if (alles) w.plekken = w.plekken.map(() => null);
  rij.forEach((plek, j) => {
    const { nr, ...v } = gelezen.vragen[j]; w.plekken[plek] = { v: { ...v, antwoorden: [...v.antwoorden] }, was: w.plekken[plek]?.was || null };
  });
  koppel(quiz, films); schrijf(); return bewaar(quiz);
}
/** Een vraag over 'Alien' hoort bij de film van de week met die titel. Ook later nog, als de films pas na de vragen gekozen worden. → is er iets veranderd? */
export function koppel(quiz, films) {
  const w = van(quiz); let anders = false; if (!w) return false;
  for (const p of w.plekken) if (p?.v.film && !p.v.filmId) { const id = filmBij(p.v.film, films); if (id) { p.v.filmId = id; p.v.film = ''; anders = true } }
  if (anders) schrijf(); return anders;
}

// ---------- bewaren ----------
async function stuur(quiz, w) {
  const q = weekVan(quiz); clearTimeout(w.straks);
  if (w.anders) return { fout: 'anders' };
  if (q && !magKlaarzetten(q, nu())) return {};   // dat kan pas weer als de quiz een nieuw moment heeft
  const nuHier = pakket(w); if (!w.weg && nuHier.af === w.basis) { bewaard(w, nuHier, JSON.parse(w.basis)); return { ok: true } }
  // in het laatste uur neemt de server geen halve lijst aan. En na het verzetten staan er daar nog vijftien: met minder gaat de quiz niet door
  const teWeinig = () => ((q && laatsteUur(q, nu())) || w.gezien) && teSturen(w).length < VRAGEN; if (teWeinig()) return { fout: 'te-weinig' };
  const r = await verander(async () => {
    // eerst kijken: staan er intussen andere vragen (op de laptop geplakt), dan gaan die niet stil verloren
    const er = await vraagWeek(quiz); if (!er.ok) return er; const daar = afdruk(er.vragen);
    if (daar === w.weg?.af) bewaard(w, w.weg, er.vragen);   // de vorige keer kwam het dus wel aan
    const heen = pakket(w); if (daar === heen.af) { w.weg = heen; return er }
    if (daar !== w.basis) { w.anders = er.vragen; return { fout: 'anders' } }
    if (teWeinig()) return { fout: 'te-weinig' };   // in de tussentijd haalde je er nog een weg
    w.weg = heen; schrijf(); const uit = await zetWeek(quiz, { vragen: JSON.parse(heen.af) });
    if (VAN_SERVER.has(uit.fout)) w.weg = null;   // een duidelijk nee. Bij een andere fout weten we het niet
    return uit;
  });
  if (r.ok && w.weg) bewaard(w, w.weg, r.vragen);   // meestal deed opWeek dat al, tenzij de server er zelf iets aan veranderde
  return r;
}
/** Alles wat klopt naar de server. Verandert er intussen nog iets, dan gaat dat er meteen achteraan. → {ok} of {fout} */
export function bewaar(quiz) {
  const w = van(quiz); if (!w) return Promise.resolve({ ok: true });
  w.nog = true;
  return w.loopt ||= (async () => {
    let r; try { while (w.nog) { w.nog = false; r = await stuur(quiz, w) } } finally { w.loopt = null }
    w.fout = r.fout || null; schrijf(); nieuws(quiz); return r;
  })();
}
/** Wat nog niet verstuurd was (geen internet, of de app ging dicht), alsnog. Een halve vraag blijft wachten. */
export function alsnog(quiz) { const w = van(quiz); if (w && !w.anders && !w.loopt && (w.weg || pakket(w).af !== w.basis)) bewaar(quiz) }
/** Hetzelfde, voor elke week waar je aan werkte. */
export function vragenAlsnog() { for (const k of werk.keys()) { const quiz = k.split(':')[1]; if (k === sleutel(quiz)) alsnog(quiz) } }
