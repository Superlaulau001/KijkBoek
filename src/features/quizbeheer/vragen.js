// De vragen van een week terwijl Laurens eraan werkt. Ze staan op vijftien vaste plekken, ook als er nog een paar leeg of half zijn: 'vraag 7' blijft vraag 7.
// Wat klopt gaat vanzelf naar de server. Wat nog niet klopt neemt die niet aan; dat blijft op dit toestel staan (kb-quizvragen), ook als iOS de app afsluit
// terwijl hij ergens anders iets opzoekt.
import { cacheGet, cacheSet, cacheDel } from '../../core/cache.js';
import { onthoudenAccount } from '../../core/auth/index.js';
import { opAchtergrond } from '../../core/levensloop.js';
import { store } from '../../core/store/index.js';
import { haalWeek, zetWeek } from '../../core/gedeeld/quizbeheer.js';
import { VRAGEN } from '../quiz/klok.js';
import { fouten, isLeeg, legeVraag, net } from './keuring.js';
import { filmBij } from './plakken.js';
import { laatsteUur, magKlaarzetten } from './taken.js';
import { nu, opWeek, verander, weekVan } from './logic.js';

const SLEUTEL = 'kb-quizvragen', BEWAAR = 60 * 864e5;
/** Zo lang (ms) na je laatste letter staat het op het toestel, en gaat het naar de server. */
export const WACHT = { toestel: 500, server: 2000 };
const KERN = ['vraag', 'antwoorden', 'goed', 'filmId', 'bron', 'niveau'];
/** Wat de server van een vraag bewaart. */
const kern = v => Object.fromEntries(KERN.map(k => [k, v[k]])), afdruk = vragen => JSON.stringify(vragen.map(kern));
/** Zoals hij naar de server gaat: geen spaties te veel. Wat je typt blijft staan zoals je het typte. */
export const schoon = v => ({ ...v, vraag: net(v.vraag), antwoorden: v.antwoorden.map(net), bron: net(v.bron) });

/** 'account:week' → {k, plekken, basis, anders, gezien, loopt, nog, fout}. Een plek is null of {v: de vraag, was: hoe hij op de server staat, of null}.
 *  basis = afdruk van wat er op de server stond toen we het laatst keken. anders = intussen staat daar iets anders (een ander toestel). gezien = na het
 *  verzetten staan daar nog vragen die de spelers al zagen: hier zijn die plekken leeg. */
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
/** {fout, anders, gezien, mist} voor boven de lijst. mist = zoveel vragen ontbreken er nog aan de vijftien. */
export function werkStand(quiz) {
  const w = van(quiz); return { fout: w?.fout || null, anders: !!w?.anders, gezien: !!w?.gezien, mist: VRAGEN - (w ? teSturen(w).length : 0) };
}
const onbewaard = w => w.plekken.some(p => ['mis', 'los'].includes(standVan(p)));
/** Moet dit op het toestel blijven staan? Ook als alles bewaard is, zolang er een gat in zit (anders schuiven de nummers op) of een film nog geen nummer heeft. */
const moetStaan = w => onbewaard(w) || w.plekken.some((p, i) => (p ? p.v.film && !p.v.filmId : w.plekken.slice(i).some(Boolean)));

// ---------- op het toestel ----------
let klok = 0;
function schrijf() {
  clearTimeout(klok); klok = 0; const m = cacheGet(SLEUTEL, {}), jong = Date.now() - BEWAAR;
  for (const k of Object.keys(m)) if (!(m[k].op > jong)) delete m[k];
  for (const w of werk.values()) if (moetStaan(w)) m[w.k] = { plekken: w.plekken, basis: w.basis, op: Date.now() }; else delete m[w.k];
  if (Object.keys(m).length) cacheSet(SLEUTEL, m); else cacheDel(SLEUTEL);
}
const straks = () => { klok ||= setTimeout(schrijf, WACHT.toestel) };
function vanToestel(k) { const m = cacheGet(SLEUTEL, {})[k]; return m?.plekken?.length === VRAGEN ? { k, plekken: m.plekken, basis: m.basis } : null }
opAchtergrond(() => { if (klok) schrijf() });
/** Uitgelogd: uit het geheugen. Van het toestel gaat het weg als ook de films daar weggaan; ben je alleen je sessie kwijt, dan niet. */
export function vergeetVragen() { if (klok) schrijf(); for (const w of werk.values()) clearTimeout(w.straks); werk.clear() }
store.subscribe(e => {
  if (e.type === 'wis') { vergeetVragen(); cacheDel(SLEUTEL) }
  if (e.type !== 'weg') return;
  const m = cacheGet(SLEUTEL, {}); for (const k of Object.keys(m)) if (e.accounts.includes(k.split(':')[0])) delete m[k]; cacheSet(SLEUTEL, m);
});

// ---------- naast de server leggen ----------
const plekVan = v => (v ? { v: { ...legeVraag(), ...kern(v) }, was: kern(v) } : null);
const vers = (k, vragen) => ({ k, plekken: Array.from({ length: VRAGEN }, (_, i) => plekVan(vragen[i])), basis: afdruk(vragen) });
/** Wat er van elke plek naar de server gaat: de vraag als hij klopt, anders hoe hij daar al stond. Een halve nieuwe vraag wacht. → [{p, v}] */
const teSturen = w => w.plekken.filter(Boolean).map(p => { const v = schoon(p.v); return { p, v: fouten(v).length ? p.was : kern(v) } }).filter(x => x.v);
/** De server heeft ze: rij ging erheen, vragen kwam terug. */
function bewaard(w, rij, vragen) {
  rij.forEach(({ p, v }, i) => { if (afdruk([schoon(p.v)]) === afdruk([v])) Object.assign(p.v, kern(vragen[i])); p.was = kern(vragen[i]) });
  Object.assign(w, { basis: afdruk(vragen), anders: null, fout: null });
}
/** Na het verzetten van een quiz die al begonnen was. De plek van een vraag die de spelers al zagen is weer leeg, tenzij er al iets anders staat: anders
 *  telde die vraag gewoon weer mee zodra er één andere bewaard werd. voor = de quiz moet nog beginnen. */
function metGezien(w, vragen, voor) {
  w.gezien = voor && vragen.some(v => v.geschrapt); if (!w.gezien) return w;
  vragen.forEach((v, i) => { const p = v.geschrapt && w.plekken[i]; if (!p) return; if (standVan(p) === 'klaar') w.plekken[i] = null; else p.was = null });
  return w;
}
opWeek(({ week, vragen }) => {
  const k = sleutel(week.id), daar = afdruk(vragen); let w = werk.get(k) || vanToestel(k);
  if (!w || !magKlaarzetten(week, nu()) || (daar !== w.basis && !onbewaard(w))) w = Object.assign(vers(k, vragen), w && { loopt: w.loopt });
  else if (daar === w.basis) w.anders = null;
  else {   // staat daar precies wat we stuurden, dan raakte alleen het antwoord kwijt
    const rij = teSturen(w); if (daar === afdruk(rij.map(x => x.v))) bewaard(w, rij, vragen); else w.anders = vragen;
  }
  werk.set(k, metGezien(w, vragen, magKlaarzetten(week, nu()))); schrijf();
});
/** Neem over wat er op de server staat. Wat hier nog niet bewaard was, is dan weg. */
export function neemNieuwste(quiz) { const w = van(quiz); if (w?.anders) { werk.set(w.k, metGezien(vers(w.k, w.anders), w.anders, true)); schrijf() } }
/** Houd wat hier staat: dat gaat straks over het andere heen. */
export function houdDeze(quiz) {
  const w = van(quiz); if (!w?.anders) return;
  w.basis = afdruk(w.anders); w.anders.slice(0, VRAGEN).forEach((v, i) => { if (w.plekken[i]) w.plekken[i].was = kern(v) });
  Object.assign(w, { anders: null, fout: null }); schrijf();
}

// ---------- veranderen ----------
let nieuws = () => {};
/** fn(quiz) als er iets vanzelf bewaard is, of juist niet. */
export const opBewaard = fn => { nieuws = fn };
const zorgVoor = quiz => { const k = sleutel(quiz); if (!werk.has(k)) werk.set(k, vers(k, [])); return werk.get(k) };
/** Eén veld: 'vraag', 'bron', 'goed', 'filmId', 'niveau', of 'a0' tot en met 'a3'. Een paar tellen na de laatste letter gaat het vanzelf naar de server. */
export function zetVeld(quiz, i, veld, waarde) {
  const w = zorgVoor(quiz), p = w.plekken[i] ||= { v: legeVraag(), was: null }, a = /^a([0-3])$/.exec(veld);
  if (a) p.v.antwoorden = p.v.antwoorden.map((x, j) => (j === +a[1] ? waarde : x)); else p.v[veld] = waarde;
  if (veld === 'filmId') p.v.film = '';
  straks(); clearTimeout(w.straks); w.straks = setTimeout(() => bewaar(quiz), WACHT.server);
}
/** Een vraag weg. Het nummer blijft leeg staan. */
export function haalWeg(quiz, i) { zorgVoor(quiz).plekken[i] = null; schrijf(); return bewaar(quiz) }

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
  const rij = teSturen(w), lijst = rij.map(x => x.v), af = afdruk(lijst), q = weekVan(quiz); clearTimeout(w.straks);
  if (af === w.basis) return { ok: true };
  if (w.anders) return { fout: 'anders' };
  // in het laatste uur neemt de server geen halve lijst aan. En na het verzetten staan er daar nog vijftien: met minder gaat de quiz niet door
  if (((q && laatsteUur(q, nu())) || w.gezien) && lijst.length < VRAGEN) return { fout: 'te-weinig' };
  return verander(async () => {
    // eerst kijken: staan er intussen andere vragen (op de laptop geplakt), dan gaan die niet stil verloren
    const er = await haalWeek(quiz); if (!er.ok) return er;
    const daar = afdruk(er.vragen); if (daar !== w.basis && daar !== af) { w.anders = er.vragen; return { fout: 'anders' } }
    const r = daar === af ? er : await zetWeek(quiz, { vragen: lijst }); if (r.ok) bewaard(w, rij, r.vragen); return r;
  });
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
export function alsnog(quiz) { const w = van(quiz); if (w && !w.anders && !w.loopt && afdruk(teSturen(w).map(x => x.v)) !== w.basis) bewaar(quiz) }
/** Hetzelfde, voor elke week waar je aan werkte. */
export function vragenAlsnog() { for (const k of werk.keys()) { const quiz = k.split(':')[1]; if (k === sleutel(quiz)) alsnog(quiz) } }
