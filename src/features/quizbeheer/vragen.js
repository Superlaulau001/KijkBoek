// De vragen van een week terwijl Laurens eraan werkt. Ze staan op vijftien vaste plekken, ook als er nog een paar leeg of half zijn: 'vraag 7' blijft vraag 7.
// Wat klopt gaat vanzelf naar de server. Wat nog niet klopt neemt die niet aan; dat blijft op dit toestel staan (toestel.js), ook als iOS de app afsluit
// terwijl hij ergens anders iets opzoekt.
import { opAchtergrond } from '../../core/levensloop.js';
import { store } from '../../core/store/index.js';
import { VAN_SERVER, echtNee } from '../../core/gedeeld/quizbeheer.js';
import { VRAGEN } from '../quiz/klok.js';
import { fouten, isLeeg, legeVraag, net } from './keuring.js';
import { filmBij } from './plakken.js';
import { laatsteUur, magKlaarzetten, terugWeg } from './taken.js';
import { naarToestel, sleutel, vanToestel, wekenHier } from './toestel.js';
import { kijkEnZet, laadWeek, nu, opWeek, stand, weekVan, weken } from './logic.js';

/** Zo lang (ms) na je laatste letter staat het op het toestel, en gaat het naar de server. */
export const WACHT = { toestel: 500, server: 2000 };
const KERN = ['vraag', 'antwoorden', 'goed', 'filmId', 'bron', 'niveau'];
/** Wat de server van een vraag bewaart. afdruk = alleen wat erin staat; lijst = met de nummers erbij, zoals ze heen en weer gaan. */
const kern = v => Object.fromEntries(KERN.map(k => [k, v[k]])), afdruk = vragen => JSON.stringify(vragen.map(kern));
const lijst = vragen => JSON.stringify(vragen.map(v => ({ nr: v.nr, ...kern(v) }))), opNr = (vragen, i) => vragen.find(v => v.nr === i + 1);
/** Zoals hij naar de server gaat: geen spaties te veel. Wat je typt blijft staan zoals je het typte. */
export const schoon = v => ({ ...v, vraag: net(v.vraag), antwoorden: v.antwoorden.map(net), bron: net(v.bron) });

/** 'account:week' → {k, plekken, basis, weg, minder, anders, gezien, straks, loopt, nog, zelf, fout}. Een plek is null of {v: de vraag, was: hoe hij op de
 *  server staat, of null}. basis = lijst van wat er op de server stond toen we het laatst keken. weg = {af, plek}: wat we er daarna heen stuurden, en van
 *  welke plekken, zolang we niet weten of het aankwam. minder = hier is een vraag weggehaald die daar nog staat. anders = intussen staat daar iets anders (een
 *  ander toestel), en raakte = welke plekken je daarna hier nog veranderde. gezien = na het verzetten staan daar nog vragen die de spelers al zagen: hier zijn
 *  die plekken leeg. straks = de wekker die ze zo verstuurt. zelf: zie bewaar. */
const werk = new Map(), van = quiz => werk.get(sleutel(quiz));

// ---------- hoe staat het ervoor? ----------
/** 'leeg', 'mis' (er klopt iets niet), 'los' (klopt, maar staat nog niet op de server) of 'klaar'. */
export function standVan(p) {
  if (!p || (isLeeg(p.v) && !p.was)) return 'leeg';
  const v = schoon(p.v); return fouten(v).length ? 'mis' : p.was && afdruk([v]) === afdruk([p.was]) ? 'klaar' : 'los';
}
export const plekken = quiz => van(quiz)?.plekken || Array(VRAGEN).fill(null);
export const vraagOp = (quiz, i) => plekken(quiz)[i]?.v || legeVraag();
const inhoud = p => afdruk([schoon(p?.v || legeVraag())]);
/** Staat er op deze twee plekken dezelfde vraag? Een lege plek is een lege vraag. */
export const zelfdeVraag = (a, b) => inhoud(a) === inhoud(b);
/** De vragen die er staan, zonder de lege plekken: [{nr, …vraag}]. */
export const vraagLijst = quiz => plekken(quiz).flatMap((p, i) => (standVan(p) === 'leeg' ? [] : [{ nr: i + 1, ...schoon(p.v) }]));
/** Zoveel vragen ontbreken er nog aan de vijftien. */
const mist = w => VRAGEN - teSturen(w).length;
/** Waarom het de laatste keer niet lukte. Zijn het er intussen wel vijftien, dan is het niet meer te weinig: dan gaan ze zo mee. */
const waarom = w => (w.fout === 'te-weinig' && !mist(w) ? null : w.fout || null);
/** {fout, anders, gezien, mist} voor boven de lijst. */
export function werkStand(quiz) {
  const w = van(quiz); return { fout: w ? waarom(w) : null, anders: !!w?.anders, gezien: !!w?.gezien, mist: w ? mist(w) : VRAGEN };
}
/** Zoveel vragen heeft de server nog niet zoals ze hier staan. */
const nietDaar = w => w.plekken.filter(p => ['mis', 'los'].includes(standVan(p))).length;
/** Kwam er geen antwoord op wat we stuurden (weg), dan kan er daar iets anders staan dan hier, ook als je het intussen terugdraaide. En moet je nog kiezen
 *  (anders), dan is het ook niet klaar. */
const onbewaard = w => !!w.minder || !!w.weg || !!w.anders || nietDaar(w) > 0;
/** Weten we zeker dat deze vraag daar staat zoals hier? */
export function isDaar(quiz, i) {
  const w = van(quiz), p = w?.plekken[i], j = w?.weg ? w.weg.plek.indexOf(i) : -1; if (standVan(p) !== 'klaar') return false;
  return !w.weg || (j >= 0 && afdruk([JSON.parse(w.weg.af)[j]]) === afdruk([schoon(p.v)]));
}
/** Wat er van deze week alleen op dit toestel staat, of null als de server alles heeft. Ook na een herstart, als de week zelf nog niet is opgehaald. wat:
 *  'bezig' (het is onderweg), 'los' (dat lukte niet, of moet nog), 'weinig' (ze gaan er pas heen als het er vijftien zijn), 'anders' (kies eerst welke je
 *  houdt) of 'mis' (er klopt iets niet). los = zoveel kloppen er en moeten er nog heen, mis = de nummers die niet kloppen, mist = zoveel ontbreken er nog.
 *  nee = het ligt niet aan het internet: de server neemt het nu niet aan. */
export function alleenHier(quiz) {
  const w = van(quiz) || kopie(sleutel(quiz)); if (!w || !onbewaard(w)) return null;
  const nrs = soort => w.plekken.flatMap((p, i) => (standVan(p) === soort ? [i + 1] : [])), los = nrs('los').length;
  const fout = w.anders ? 'anders' : waarom(w) || stand().mis.get(quiz), gaat = los > 0 || w.minder || !!w.weg;
  const wat = fout === 'anders' ? fout : fout === 'te-weinig' ? 'weinig' : !gaat ? 'mis' : fout || !(w.loopt || w.straks) ? 'los' : 'bezig';
  return { wat, los, mis: nrs('mis'), mist: mist(w), nee: echtNee(fout) || isDicht(quiz) };
}
/** Zoals de spelers ze krijgen: van een vraag die hier niet klopt, de oude. */
export const voorSpelers = quiz => { const w = van(quiz); return w ? teSturen(w).map(x => x.v) : [] };
/** Moet dit op het toestel blijven staan? Ook als alles bewaard is, zolang er een gat in zit (anders schuiven de nummers op) of een film nog geen nummer heeft. */
const moetStaan = w => onbewaard(w) || w.plekken.some((p, i) => (p ? p.v.film && !p.v.filmId : w.plekken.slice(i).some(Boolean)));

// ---------- op het toestel ----------
let klok = 0;
const opToestel = ({ plekken, basis, weg = null, minder = false }) => ({ plekken, basis, weg, minder });
function schrijf() {
  clearTimeout(klok); klok = 0;
  const meer = w => ({ n: nietDaar(w) || +onbewaard(w), mee: kanWeg(w) && !echtNee(waarom(w)) });
  naarToestel('vragen', [...werk.values()].map(w => [w.k, moetStaan(w) && { ...opToestel(w), ...meer(w) }]));
}
const straks = () => { klok ||= setTimeout(schrijf, WACHT.toestel) };
/** Een oudere app bewaarde geen nummers: toen nummerde de server ze door. */
const metNr = af => JSON.stringify(JSON.parse(af).map((v, j) => ({ nr: j + 1, ...v })));
function kopie(k) {
  const m = vanToestel('vragen', k); if (m?.plekken?.length !== VRAGEN) return null;
  return { k, ...opToestel(m), basis: metNr(m.basis), weg: m.weg && { ...m.weg, af: metNr(m.weg.af) } };
}
opAchtergrond(() => { if (klok) schrijf() });
/** Uitgelogd: uit het geheugen. Van het toestel gaat het weg als ook de films daar weggaan; ben je alleen je sessie kwijt, dan niet. */
export function vergeetVragen() { if (klok) schrijf(); for (const w of werk.values()) clearTimeout(w.straks); werk.clear() }
/** Alles gewist: toestel.js haalt het van het toestel, en dan schrijven we hier niets meer terug. */
store.subscribe(e => { if (e.type === 'wis') { clearTimeout(klok); klok = 0; vergeetVragen() } });

// ---------- naast de server leggen ----------
const plekVan = v => (v ? { v: { ...legeVraag(), ...kern(v) }, was: kern(v) } : null);
/** Precies zoals het op de server staat. */
const vers = vragen => ({
  plekken: Array.from({ length: VRAGEN }, (_, i) => plekVan(opNr(vragen, i))), basis: lijst(vragen), weg: null, minder: false, anders: null, fout: null
});
/** Wat er van elke plek naar de server gaat: de vraag als hij klopt, anders hoe hij daar al stond. Een halve nieuwe vraag wacht. → [{i: de plek, v}] */
const teSturen = w => w.plekken.flatMap((p, i) => {
  if (!p) return []; const s = schoon(p.v), v = fouten(s).length ? p.was : kern(s); return v ? [{ i, v }] : [];
});
const pakket = w => { const rij = teSturen(w); return { af: lijst(rij.map(x => ({ nr: x.i + 1, ...x.v }))), plek: rij.map(x => x.i) } };
/** Is de quiz al begonnen, dan kunnen er pas weer vragen heen als hij een nieuw moment heeft. */
const isDicht = quiz => { const q = weekVan(quiz); return !!q && !magKlaarzetten(q, nu()) };
/** Is er iets te versturen? En kan dat nu ook? */
const wil = w => !!w.weg || pakket(w).af !== w.basis, kanWeg = w => !w.anders && !isDicht(w.k.split(':')[1]) && wil(w);
/** De server heeft dit pakket, en geeft het terug als vragen. Wat er intussen op een plek veranderd is, blijft staan en gaat straks. */
function bewaard(w, { af, plek }, vragen) {
  const heen = JSON.parse(af);
  plek.forEach((i, j) => {
    const p = w.plekken[i]; if (!p) return; if (afdruk([schoon(p.v)]) === afdruk([heen[j]])) Object.assign(p.v, kern(vragen[j])); p.was = kern(vragen[j]);
  });
  Object.assign(w, { basis: lijst(vragen), weg: null, minder: plek.some(i => !w.plekken[i]), anders: null, fout: null });
}
/** Op wat we stuurden kwam geen antwoord, en nu staat er daar iets anders. Wat er staat zoals we het stuurden, kwam aan. → veranderde je hier daarna nog iets,
 *  of draaide je het terug, en staat dat daar niet zo? Dan mag dat niet stil verdwijnen. */
function kwamAan(w, vragen) {
  const nu = new Map(teSturen(w).map(x => [x.i, afdruk([x.v])])), er = new Set(vragen.map(v => afdruk([v]))); let nog = false;
  JSON.parse(w.weg.af).forEach((v, j) => {
    const i = w.weg.plek[j], p = w.plekken[i], op = vragen.find(x => x.nr === v.nr), daar = afdruk(op ? [op] : []), toen = afdruk([v]), hier = nu.get(i) ?? '[]';
    // '[]' = weg. Haalde je hem hier weg en staat hij daar nog wel, misschien op een andere plek, dan komt hij niet stil terug
    if (p && daar === toen) p.was = kern(op); if (![toen, daar].includes(hier) || (hier === '[]' && er.has(toen))) nog = true;
  });
  return nog;
}
/** Terwijl er iets te kiezen viel, veranderde je deze plek nog. Zette je hem terug zoals hij was, dan is hij daar misschien toch anders. */
const raak = (w, i) => { if (w.anders) w.raakte.add(i) };
/** Leg wat er op de server staat naast wat hier staat. Staat daar iets nieuws, dan nemen we dat over als hier niets te bewaren valt. Anders kies je zelf welke
 *  je houdt (anders). */
function vergelijk(w, vragen) {
  const daar = lijst(vragen); let nog = false; if (daar === w.weg?.af) bewaard(w, w.weg, vragen); else if (w.weg) nog = kwamAan(w, vragen);
  const hier = pakket(w), wou = () => w.anders && [...tussen(w, vragen).keys()].some(i => w.raakte.has(i));
  if (daar === w.basis) w.anders = null; else if (!w.minder && !nog && !nietDaar(w) && !wou()) Object.assign(w, vers(vragen));
  else if (daar === hier.af) bewaard(w, hier, vragen); else { if (!w.anders) w.raakte = new Set(); w.anders = vragen }
}
/** Na het verzetten van een quiz die al begonnen was. De plek van een vraag die de spelers al zagen is weer leeg, tenzij er al iets anders staat: anders
 *  telde die vraag gewoon weer mee zodra er één andere bewaard werd. voor = de quiz moet nog beginnen. */
function metGezien(w, vragen, voor) {
  w.gezien = voor && vragen.some(v => v.geschrapt); if (!w.gezien) return w;
  vragen.forEach(v => { const i = v.nr - 1, p = v.geschrapt && w.plekken[i]; if (!p) return; if (standVan(p) === 'klaar') w.plekken[i] = null; else p.was = null });
  return w;
}
/** Kan deze quiz nog komen? Vóór de start, en daarna alleen als hij is afgezegd en nog naar een ander moment kan. Zo lang blijft staan waar je aan werkte. */
export const kanNog = q => magKlaarzetten(q, nu()) || terugWeg(q, nu(), stand().beheer?.minimum ?? 0, weken()) !== null;
let kwijt = () => {};
/** fn() als de quiz al begonnen was voordat je laatste wijziging er heen kon. */
export const opTeLaat = fn => { kwijt = fn };
opWeek(({ week, vragen }) => {
  const k = sleutel(week.id), w = werk.get(k) || kopie(k) || { k }, koos = !!w.anders; werk.set(k, w);   // hetzelfde ding, ook terwijl er iets loopt
  if (w.plekken) vergelijk(w, vragen); const teLaat = !!w.plekken && !kanNog(week);
  if (!w.plekken || teLaat) { const mis = teLaat && !week.afgezegd && onbewaard(w); Object.assign(w, vers(vragen)); if (mis) kwijt() }
  if (koos && !w.anders) w.fout = null;   // op het andere toestel staat weer wat er stond: er valt niets meer te kiezen
  metGezien(w, vragen, magKlaarzetten(week, nu())); schrijf(); if (onbewaard(w) && !w.loopt && !w.straks) alsnog(week.id);   // de server doet het weer
});
/** Neem over wat er op de server staat. Wat hier nog niet bewaard was, is dan weg. */
export function neemNieuwste(quiz) { const w = van(quiz), daar = w?.anders; if (daar) { metGezien(Object.assign(w, vers(daar)), daar, true); schrijf() } }
/** Houd wat hier staat: dat gaat straks over het andere heen. Een halve vraag houdt wat er stond toen hij nog klopte, en dat gaat dan mee. */
export function houdDeze(quiz) {
  const w = van(quiz); if (!w?.anders) return; const er = new Set(w.anders.map(v => afdruk([v])));
  for (const p of w.plekken) if (p?.was && !er.has(afdruk([p.was])) && !fouten(schoon(p.v)).length) p.was = null;   // daar staat hij niet meer zo
  Object.assign(w, { basis: lijst(w.anders), weg: null, minder: true, anders: null, fout: null }); schrijf();
}
/** Waarin het andere toestel verschilt van wat hier staat: Map van plek → de vraag zoals hij daar staat, of null als die plek daar leeg is. */
export function verschil(quiz) { const w = van(quiz); return w?.anders ? tussen(w, w.anders) : new Map() }
/** Hetzelfde, als tekst: zolang die gelijk blijft, gaat 'Tik nogmaals' nog over dezelfde keuze. */
export const keusNu = quiz => JSON.stringify([...verschil(quiz)]);
function tussen(w, vragen) {
  const uit = new Map();
  w.plekken.forEach((p, i) => {
    const daar = opNr(vragen, i) || null, hier = p && !isLeeg(p.v) ? afdruk([schoon(p.v)]) : null; if (hier !== (daar && afdruk([daar]))) uit.set(i, daar);
  });
  return uit;
}

// ---------- veranderen ----------
let nieuws = () => {};
/** fn(gelukt) als er iets vanzelf bewaard is, of juist niet. */
export const opBewaard = fn => { nieuws = fn };
const zorgVoor = quiz => { const k = sleutel(quiz); if (!werk.has(k)) werk.set(k, { k, ...vers([]) }); return werk.get(k) };
/** Eén veld: 'vraag', 'bron', 'goed', 'filmId', 'niveau', of 'a0' tot en met 'a3'. Een paar tellen na de laatste letter gaat het vanzelf naar de server. */
export function zetVeld(quiz, i, veld, waarde) {
  const w = zorgVoor(quiz), p = w.plekken[i] ||= { v: legeVraag(), was: null }, a = /^a([0-3])$/.exec(veld); raak(w, i);
  if (a) p.v.antwoorden = p.v.antwoorden.map((x, j) => (j === +a[1] ? waarde : x)); else p.v[veld] = waarde;
  if (veld === 'filmId') p.v.film = '';
  straks(); clearTimeout(w.straks); w.straks = setTimeout(() => bewaar(quiz), WACHT.server);
}
/** Een vraag weg. Het nummer blijft leeg staan. Op de server gaat hij ook weg, tenzij je lijst hier al wachtte tot het er weer vijftien zijn. */
export function haalWeg(quiz, i) {
  const w = zorgVoor(quiz), wacht = mist(w) > 0 && JSON.parse(w.basis).length === VRAGEN;
  w.minder ||= !!w.plekken[i]?.was; w.plekken[i] = null; schrijf(); return bewaar(quiz, !wacht);
}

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
    const { nr, ...v } = gelezen.vragen[j]; w.plekken[plek] = { v: { ...v, antwoorden: [...v.antwoorden] }, was: w.plekken[plek]?.was || null }; raak(w, plek);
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
async function stuur(quiz, w, zelf) {
  const q = weekVan(quiz), ander = w.anders; clearTimeout(w.straks); w.straks = null;
  if (ander) { vergelijk(w, ander); metGezien(w, ander, !isDicht(quiz)) }   // draaide je je eigen wijziging terug, dan valt er niets meer te kiezen
  if (w.anders) return { fout: 'anders' }; if (isDicht(quiz)) return {};
  const nuHier = pakket(w); if (!w.weg && nuHier.af === w.basis) { bewaard(w, nuHier, JSON.parse(w.basis)); return { ok: true } }
  // in het laatste uur neemt de server geen halve lijst aan. En staan er daar vijftien, dan gaat de quiz met minder niet door: dat gebeurt nooit vanzelf
  const teWeinig = (vol = false) => mist(w) > 0 && (vol || w.gezien || (!!q && laatsteUur(q, nu()))); if (teWeinig()) return { fout: 'te-weinig' };
  const r = await kijkEnZet(quiz, async (er, zet) => {
    // staan er intussen andere vragen (op de laptop geplakt), dan gaan die niet stil verloren
    vergelijk(w, er.vragen); metGezien(w, er.vragen, !isDicht(quiz)); if (w.anders) return { fout: 'anders' };
    // vorig: daar kwam geen antwoord op. Komt het toch nog aan, dan mag het niets meer veranderen. Dus ook als er nu niets te bewaren valt, sturen we
    const heen = pakket(w), vorig = w.weg; if (heen.af === w.basis && !vorig) { w.weg = heen; return er }
    if (teWeinig(!zelf && er.vragen.length === VRAGEN)) return { fout: 'te-weinig' };   // of in de tussentijd haalde je er nog een weg
    w.weg = heen; schrijf(); const uit = await zet({ vragen: JSON.parse(heen.af) });
    if (VAN_SERVER.has(uit.fout)) w.weg = vorig;   // een duidelijk nee: dit kwam er niet. Bij een andere fout weten we het niet
    return uit;
  });
  if (r.ok && w.weg) bewaard(w, w.weg, r.vragen);   // meestal deed opWeek dat al, tenzij de server er zelf iets aan veranderde
  return r;
}
/** Alles wat klopt naar de server. Verandert er intussen nog iets, dan gaat dat er meteen achteraan. Staan er daar vijftien, dan worden het er alleen minder
 *  als je daar net zelf voor koos (zelf). Anders wacht het hier tot het er ook vijftien zijn. → {ok} of {fout} */
export function bewaar(quiz, zelf = false) {
  const w = van(quiz); if (!w) return Promise.resolve({ ok: true });
  w.nog = true; w.zelf ||= zelf;
  return w.loopt ||= (async () => {
    let r; try { while (w.nog) { const mag = w.zelf; w.nog = w.zelf = false; r = await stuur(quiz, w, mag) } } finally { w.loopt = null }
    w.fout = r.fout || null; schrijf(); nieuws(!!r.ok); return r;
  })();
}
/** Wat nog niet verstuurd was (geen internet, of de app ging dicht), alsnog. Een halve vraag blijft wachten. */
export function alsnog(quiz) { const w = van(quiz); return w && kanWeg(w) ? bewaar(quiz) : Promise.resolve() }
/** Hetzelfde, voor elke week waar nog iets van op dit toestel staat. Ging de app intussen dicht, dan eerst kijken wat er nu op de server staat. Met kijk ook
 *  als het hier nergens heen lijkt te kunnen: misschien is de quiz op je andere toestel verzet, of staat daar weer wat er stond. */
export const vragenAlsnog = kijk => Promise.all(wekenHier('vragen', werk).map(async quiz => {
  const k = sleutel(quiz), w = werk.get(k); if (!w || (kijk && wil(w) && !kanWeg(w))) await laadWeek(quiz); if (werk.has(k)) return alsnog(quiz);
  const m = VAN_SERVER.has(stand().mis.get(quiz)) && vanToestel('vragen', k); if (m) naarToestel('vragen', [[k, { ...m, mee: false }]]);   // die week is er niet meer
}));
