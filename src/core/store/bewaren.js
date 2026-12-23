// Bewaren zonder iets van een ander kwijt te raken. Een ander tabblad (of de sync, met wat van je telefoon kwam) kan intussen dezelfde
// film veranderd hebben. Daarom, in één stap waar niemand tussen kan komen (local.wijzig): kijken wat er nu echt op het toestel staat,
// en alleen erbij zetten wat jij veranderde (drieweg.js). Waar jij van uitging staat in `basis` (geheugen.js).
// In de iOS-app is er maar één venster: daar is het geheugen gelijk aan het toestel, en hoeft er niets extra gelezen te worden.
// Alleen index.js gebruikt dit bestand, en altijd binnen zijn schrijfrij.
import * as local from './local.js';
import { films, filmRecs, logRecs, lijsten, lijstRecs, prefs, prefRecs, prefWas, basis, logsVan, filmOpnieuw, lijstZet, voorkeurZet, pasAan, recordsVan } from './geheugen.js';
import { nu, isUuid, nieuwId, docVan, levendDoc, lijstVan, kopie, isLeeg, geefIds, filmWijzigingen, filmWeg, zachtWeg, zelfdeInhoud, alsWijziging, lijstRecord, voorkeurRecord } from './records.js';
import { gelijk, filmGelijk, filmDrieweg, lijstDrieweg, waardeDrieweg } from './drieweg.js';
import { meerTabbladen, meld } from './tabbladen.js';

const los = d => JSON.parse(JSON.stringify(d));
const leeft = r => !!r && !r.deleted_at;

// ---------- waar ging je van uit? ----------
const inDeRij = new WeakMap();   // document of lijst → hoeveel keer hij nog in de schrijfrij staat
const tel = (d, n) => inDeRij.set(d, (inDeRij.get(d) || 0) + n);
/** De stand waar je van uitgaat als je verder werkt met `d`. Moet d zelf nog bewaard worden (twee tikken vlak na elkaar), dan is dat hoe hij er
 *  nu uitziet, en niet hoe hij op het toestel staat: anders leek 'aan en meteen weer uit' geen wijziging. */
const standVan = d => (!d ? {} : inDeRij.get(d) ? { doc: los(d) } : basis.get(d) || {});
/** Een document waar de opslag niets van weet (nieuw, of net gemaakt als {...d}): dan ga je uit van wat er nu in het geheugen staat. */
const onthoud = (d, inGeheugen) => { if (!basis.has(d)) basis.set(d, standVan(inGeheugen)) };
/** Vóór een schrijfactie, meteen als hij gevraagd wordt (bewaarFilms en bewaarLijsten melden hem weer af). Kijkbeurten krijgen dan ook al hun id:
 *  een kopie die intussen gemaakt wordt, kreeg anders een ander id, en dan stond die kijkbeurt er dubbel. */
export function meldAan(d, inGeheugen) { if (d.logs) geefIds(d); onthoud(d, inGeheugen); tel(d, 1) }
/** Hij komt niet meer aan de beurt (index.js: het account is van het toestel). */
export const meldAf = d => tel(d, -1);
/** Een eigen kopie om aan te werken (het filmscherm). Hij gaat uit van dezelfde stand als het origineel. */
export function kopieVan(d) { onthoud(d, films.get(d.key)); const k = los(d); basis.set(k, standVan(d)); return k }
/** Laat `d` iets anders zien dan wat er nu in het geheugen staat? Titel en tijdstip tellen niet: die veranderen vanzelf. */
export function isAnders(d) {
  const m = films.get(d.key), a = m && !isLeeg(m) ? m : null, b = isLeeg(d) ? null : d;
  return a !== b && !(a && b && filmGelijk(a, b));
}

/** {store: Map(id → record)} uit het geheugen, in dezelfde vorm als local.kijk. */
function uitGeheugen(vraag) {
  const uit = {}, kaart = l => new Map(l.filter(Boolean).map(r => [r.id, r]));
  if (vraag.films_v3) uit.films_v3 = kaart(vraag.films_v3.sleutels.map(k => filmRecs.get(k)));
  if (vraag.logs) uit.logs = kaart(vraag.logs.sleutels.flatMap(k => [...logsVan(k).values()]));
  if (vraag.lists) uit.lists = kaart(vraag.lists.ids.map(id => lijstRecs.get(id)));
  if (vraag.prefs) uit.prefs = kaart(vraag.prefs.sleutels.map(n => prefRecs.get(n)));
  return uit;
}
const idsVan = ({ schrijf = {}, weg = {} }) => {
  const uit = {};
  for (const [s, l] of Object.entries(weg)) uit[s] = [...(uit[s] || []), ...l];
  for (const [s, l] of Object.entries(schrijf)) uit[s] = [...(uit[s] || []), ...l.map(r => r.id)];
  return uit;
};
/** Eén schrijfactie: maak(stand) ziet wat er nu staat en geeft {schrijf, …} (andere namen dan `weg`: dat zijn id's om echt weg te halen). */
async function opToestel(vraag, user_id, maak) {
  if (!meerTabbladen()) { const uit = maak(uitGeheugen(vraag)); await local.wissel(uit); return uit }
  const uit = await local.wijzig(vraag, user_id, maak); meld(idsVan(uit)); return uit;
}

// ---------- het bewaren mislukte ----------
// Dan laat het geheugen weer zien wat er echt op het toestel staat. Anders stond een film in beeld die na opnieuw openen weg was. Werkte iemand
// intussen verder aan dezelfde film (die staat dan nog in de rij), dan beslist die volgende keer.
const nogVanMij = (kaart, id, x) => !inDeRij.get(x) && (kaart.get(id) === x || !kaart.has(id));
const filmsTerug = docs => docs.forEach(d => { if (nogVanMij(films, d.key, d)) filmOpnieuw(d.key) });
function lijstTerug(id) { const r = lijstRecs.get(id); if (r) lijstZet(r); else lijsten.delete(id) }
function voorkeurTerug(name) { const r = prefRecs.get(name); if (r) voorkeurZet(r); else { prefs.delete(name); prefWas.delete(name) } }

// ---------- films ----------
const filmVraag = keys => ({ films_v3: { sleutels: keys }, logs: { sleutels: keys } });
/** Per film-key: {film: record of undefined, logs: Map(id → record)}. */
function perFilm(stand) {
  const uit = new Map(), van = k => { let x = uit.get(k); if (!x) uit.set(k, x = { film: undefined, logs: new Map() }); return x };
  for (const f of stand.films_v3.values()) van(f.key).film = f;
  for (const l of stand.logs.values()) van(l.film_key).logs.set(l.id, l);
  return van;
}
const alsVol = d => (d && !isLeeg(d) ? d : null), wasVan = b => alsVol(b.doc || levendDoc(b.film, b.logs));
/** De film zoals hij er echt staat. Van een weggehaalde film staat soms alleen nog een kijkbeurt van een ander toestel (records.js, levendDoc): die mag niet weg
 *  als je de film hier opnieuw toevoegt. Een nieuw toestel kent die weggehaalde film zelf niet eens. */
const hunVan = (doc, { film, logs }) => alsVol(levendDoc(film || { key: doc.key, film_id: doc.id, rating: null, watch: false, deleted_at: true }, [...logs.values()]));
/** Is er sinds de stand waar je van uitging niets veranderd? Eerst snel kijken of het dezelfde records zijn (één tabblad, grote import). */
const onveranderd = (b, was, nu, hun) => (b.film === nu.film && !!b.film && b.logs.length === nu.logs.size && b.logs.every(l => nu.logs.get(l.id) === l)) || gelijk(was, hun);

/** Wat er met één film moet gebeuren. `nu` = {film, logs} zoals het er echt staat. → {doc, uit (het nieuwe document of null: weg), film, logs, stond}
 *  stond: hoe het document er nu uitziet, als het scherm straks zijn eigen document houdt. */
function filmPlan(doc, nu, user_id, ts, leegWeg) {
  geefIds(doc);
  const b = basis.get(doc), was = wasVan(b), hun = hunVan(doc, nu), zelfde = onveranderd(b, was, nu, hun);
  let uit = zelfde ? doc : filmDrieweg(was, doc, hun);
  if (uit && isLeeg(uit) && (leegWeg || !zelfde)) uit = null;
  return { doc, uit, nu, stond: uit === doc ? null : los(doc), ...(uit ? filmWijzigingen(uit, nu, user_id, ts) : filmWeg(nu, ts)) };
}
/** Het geheugen gelijkmaken aan wat er net geschreven is. */
function filmInGeheugen(key, { doc, uit, nu, film, logs, stond }) {
  const f = film || nu.film, l = new Map(nu.logs); logs.forEach(r => l.set(r.id, r));
  if (f) filmRecs.set(key, f); else filmRecs.delete(key);
  logRecs.set(key, l);
  if (doc && uit === doc) { basis.set(doc, { film: f, logs: [...l.values()] }); films.set(key, doc); return }
  // Het scherm houdt zijn eigen document; bij een volgende keer telt alleen wat daarna verandert. Dus zoals het was toen het plan gemaakt werd, en niet
  // zoals het nu is: tik je na het typen van een review meteen op het hart, dan komt het een erbij terwijl het ander nog geschreven wordt.
  if (doc) basis.set(doc, { doc: stond });
  filmOpnieuw(key);
}

/** Filmdocumenten bewaren (elk maar één keer in de lijst). leegWeg: een film waar niets meer in staat gaat weg (core/films.js).
 *  → {versturen: er is iets voor de server, samen: er stond iets anders dan je scherm liet zien} */
export async function bewaarFilms(docs, user_id, { leegWeg = false } = {}) {
  if (!docs.length) return { versturen: false, samen: false };
  const { plan } = await opToestel(filmVraag(docs.map(d => d.key)), user_id, stand => {
    const ts = nu(), van = perFilm(stand), plan = docs.map(d => filmPlan(d, van(d.key), user_id, ts, leegWeg));
    return { plan, schrijf: { films_v3: plan.map(p => p.film).filter(Boolean), logs: plan.flatMap(p => p.logs) } };
  }).finally(() => docs.forEach(d => tel(d, -1))).catch(e => { filmsTerug(docs); throw e });
  plan.forEach(p => filmInGeheugen(p.doc.key, p));
  return { versturen: plan.some(p => (p.film && p.film.dirty) || p.logs.length), samen: plan.some(p => p.uit ? p.uit !== p.doc : !isLeeg(p.doc)) };
}
/** Een film weghalen, met al zijn kijkbeurten (zacht). */
export async function verwijderFilm(key, user_id) {
  const { plan } = await opToestel(filmVraag([key]), user_id, stand => {
    const nuDaar = perFilm(stand)(key), plan = { doc: null, uit: null, nu: nuDaar, ...filmWeg(nuDaar, nu()) };
    return { plan, schrijf: { films_v3: [plan.film].filter(Boolean), logs: plan.logs } };
  }).catch(e => { if (!films.has(key)) filmOpnieuw(key); throw e });
  filmInGeheugen(key, plan);
}

const verstuurd = new Map();   // film-key → id van het record dat dit tabblad zelf naar de server stuurde (een ander account heeft een ander id)
const onthoudVerstuurd = l => l.forEach(r => { if (!r.dirty && filmRecs.get(r.key)?.dirty) verstuurd.set(r.key, r.id) });
let scheef = new Map();        // key → {versies}: die van de film en zijn kijkbeurten, in de vorige ronde
/** Na een sync-ronde: films waarvan het record niet klopt met je kijkbeurten, omdat twee toestellen er tegelijk iets aan veranderden.
 *  - Het bewaarde cijfer is niet dat van de laatste kijkbeurt: je telefoon veranderde het cijfer, en de website iets anders aan dezelfde film voordat hij
 *    dat wist. De film ging in zijn geheel naar de server, met het oude cijfer. Alleen rechtzetten als wij hem zelf verstuurden.
 *  - De film is weg, maar er staat nog een kijkbeurt (records.js, levendDoc). Hij moet echt terug: anders weet een nieuw toestel niet welke film het is.
 *  - Al zijn kijkbeurten zijn weg, maar het record heeft nog een cijfer. Je haalde de film weg op je laptop, en tikte op je telefoon, die dat nog niet wist,
 *    op het hartje: hij ging weer in zijn geheel naar de server. Staat er verder niets meer in, dan gaat de film alsnog weg.
 *  Rechtzetten stuurt weer de hele film, dus pas als er een ronde lang niets aan veranderde: anders is er nog iets onderweg, en zouden we een nieuwere
 *  wijziging overschrijven. */
export function teHerstellen() {
  const nu = new Map();
  for (const [key, r] of filmRecs) {
    const logs = [...logsVan(key).values()], d = films.get(key) || (!r.deleted_at && docVan(r, logs)); if (!d || r.dirty) continue;
    const anders = (r.rating ?? null) !== (d.rating ?? null); if (!(r.deleted_at || (anders && (verstuurd.get(key) === r.id || !d.logs.length)))) continue;
    nu.set(key, { d, versies: [r, ...logs].map(x => x.updated_at).join() });
  }
  const weer = [...nu].filter(([key, x]) => scheef.get(key)?.versies === x.versies).map(([, x]) => x.d); scheef = nu; return weer;
}

// ---------- lijsten en voorkeuren ----------
/** Lijsten bewaren. Een lijst zonder geldige uuid (oude id) krijgt er een. → {versturen, samen} zoals bij films */
export async function bewaarLijsten(Ls, user_id) {
  if (!Ls.length) return { versturen: false, samen: false };
  const { plan } = await opToestel({ lists: { ids: Ls.map(L => L.id) } }, user_id, stand => {
    const ts = nu(), plan = Ls.map(L => {
      const b = basis.get(L), daar = stand.lists.get(L.id), was = b.doc || (leeft(b.lijst) ? lijstVan(b.lijst) : null), hun = leeft(daar) ? lijstVan(daar) : null;
      const uit = (daar && b.lijst === daar) || gelijk(was, hun) ? L : lijstDrieweg(was, L, hun), rec = uit && lijstRecord(uit, daar, user_id, ts);
      return { L, uit, daar, stond: uit === L ? null : los(L), rec: rec && daar && zelfdeInhoud(daar, rec) ? null : rec && alsWijziging('lists', daar, rec) };
    });
    return { plan, schrijf: { lists: plan.map(p => p.rec).filter(Boolean) } };
  }).finally(() => Ls.forEach(L => tel(L, -1))).catch(e => { Ls.forEach(L => { if (nogVanMij(lijsten, L.id, L)) lijstTerug(L.id) }); throw e });
  for (const { L, uit, daar, rec, stond } of plan) {
    const r = rec || daar;
    if (uit === L) { lijstRecs.set(L.id, r); basis.set(L, { lijst: r }); lijsten.set(L.id, L); continue }
    basis.set(L, { doc: stond });   // zie filmInGeheugen
    if (r) lijstZet(r); else { lijstRecs.delete(L.id); lijsten.delete(L.id) }
  }
  return { versturen: plan.some(p => p.rec && p.rec.dirty), samen: plan.some(p => p.uit !== p.L) };
}
export async function verwijderLijst(id, user_id) {
  const { rec } = await opToestel({ lists: { ids: [id] } }, user_id, stand => {
    const r = stand.lists.get(id), rec = leeft(r) ? zachtWeg(r, nu()) : r;
    return { rec, schrijf: { lists: leeft(r) ? [rec] : [] } };
  }).catch(e => { if (!lijsten.has(id)) lijstTerug(id); throw e });
  if (rec) lijstZet(rec); else { lijstRecs.delete(id); lijsten.delete(id) }
}
export const lijstId = L => { if (!isUuid(L.id)) L.id = nieuwId(); return L.id };

const laatste = new Map();   // naam → de laatst gevraagde waarde (kan nog in de rij staan)
/** Vóór het bewaren van een voorkeur, meteen als het gevraagd wordt: de nieuwe waarde in het geheugen. → de waarde waar je van uitging */
export function voorkeurAlvast(name, value) {
  const was = prefWas.get(name); laatste.set(name, value); prefs.set(name, value); prefWas.set(name, kopie(value)); return was;
}
/** Een voorkeur bewaren. was = de waarde waar je van uitging. → {versturen, samen} zoals bij films */
export async function bewaarVoorkeur(name, value, was, user_id) {
  const { rec, v } = await opToestel({ prefs: { sleutels: [name] } }, user_id, stand => {
    const daar = [...stand.prefs.values()].find(r => r.name === name), v = waardeDrieweg(was, value, leeft(daar) ? daar.value : undefined);
    const rec = alsWijziging('prefs', daar, voorkeurRecord(name, v, daar, user_id, nu()));
    return { rec, v, schrijf: { prefs: [rec] } };
  }).catch(e => { if (laatste.get(name) === value) voorkeurTerug(name); throw e });
  if (v !== value) voorkeurZet(rec);
  else { prefRecs.set(name, rec); if (laatste.get(name) === value) { prefs.set(name, value); prefWas.set(name, rec.value) } }
  return { versturen: !!rec.dirty, samen: v !== value };
}

// ---------- de sync, en wat een ander tabblad schreef ----------
/** Records uit het geheugen, op id. */
const opId = store => new Map(recordsVan(store).map(r => [r.id, r]));
const zelfdeRecord = (a, b) => a === b || (!!a && !!b && a.updated_at === b.updated_at && a.dirty === b.dirty && zelfdeInhoud(a, b));
/** Wat er bij `ids` op het toestel anders is dan in het geheugen. → {schrijf, weg} voor pasAan, of null als alles klopt */
function verschil(stand, ids) {
  const schrijf = {}, weg = {}; let n = 0;
  for (const [s, l] of Object.entries(ids)) {
    const mijn = opId(s), echt = stand[s] || new Map();
    schrijf[s] = []; weg[s] = [];
    for (const id of new Set(l)) { const r = echt.get(id), m = mijn.get(id); if (r ? !zelfdeRecord(m, r) : m) { n++; if (r) schrijf[s].push(r); else weg[s].push(id) } }
  }
  return n ? { schrijf, weg } : null;
}
const vraagVan = ids => Object.fromEntries(Object.entries(ids).filter(([, l]) => l.length).map(([s, l]) => [s, { ids: l }]));

/** Overnemen wat een ander tabblad bij deze ids schreef. → true als er iets anders was dan in het geheugen */
export async function neemOver(ids, user_id) {
  const vraag = vraagVan(ids); if (!Object.keys(vraag).length) return false;
  const v = verschil(await local.kijk(vraag, user_id), ids); if (v) pasAan(v, user_id);
  return !!v;
}
/** Wat hier of op het toestel nog verstuurd moet worden: verschilt dat, dan heeft een ander tabblad intussen iets bewaard of verstuurd. */
export async function vuil() {
  const ids = await local.vuileIds();
  for (const s of Object.keys(ids)) ids[s] = [...new Set([...ids[s], ...recordsVan(s).filter(r => r.dirty).map(r => r.id)])];
  return ids;
}

/** Een ander tabblad was net voor: het geheugen is bijgewerkt, reken het opnieuw uit. */
export class Verouderd extends Error { constructor() { super('Een ander tabblad schreef er net tussen'); this.name = 'Verouderd' } }

/** Schrijven door de sync. Die rekent met het geheugen: klopt dat niet meer met het toestel, dan niets schrijven, het geheugen bijwerken en Verouderd gooien. */
export async function schrijfSync({ schrijf = {}, weg = {} }, user_id) {
  const ids = idsVan({ schrijf, weg }), vraag = vraagVan(ids);
  if (!Object.keys(vraag).length) return;
  if (!meerTabbladen()) { await local.wissel({ schrijf, weg }); onthoudVerstuurd(schrijf.films_v3 || []); pasAan({ schrijf, weg }, user_id); return }
  // ook op sleutel: een ander tabblad kan dezelfde film net met een ander id hebben toegevoegd
  if (vraag.films_v3) vraag.films_v3.sleutels = (schrijf.films_v3 || []).map(r => r.key);
  if (vraag.prefs) vraag.prefs.sleutels = (schrijf.prefs || []).map(r => r.name);
  const { anders } = await local.wijzig(vraag, user_id, stand => {
    const gevraagd = Object.fromEntries(Object.keys(vraag).map(s => {
      const k = new Set(vraag[s].sleutels || []), sl = s === 'films_v3' ? 'key' : 'name';
      return [s, [...ids[s], ...(k.size ? [...stand[s].values()].filter(r => k.has(r[sl])).map(r => r.id) : [])]];
    }));
    const anders = verschil(stand, gevraagd);
    return anders ? { anders } : { schrijf, weg };
  });
  if (anders) { pasAan(anders, user_id); throw new Verouderd() }
  meld(ids); onthoudVerstuurd(schrijf.films_v3 || []); pasAan({ schrijf, weg }, user_id);
}
