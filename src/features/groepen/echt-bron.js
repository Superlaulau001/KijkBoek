// De echte groepen (flags.groepen, samen met chat en een account), in dezelfde vormen als het voorbeeld (vrienden/demo/bron.js).
// Naam, ongelezen en gedempt komen uit de lijst met gesprekken (chat/logic.js); leden, zaal en activiteit haalt dit bestand op.
// Alleen in het geheugen, per account. Een vraag start het ophalen als dat nodig is en geeft meteen wat er al is.
import { flags } from '../../flags.js';
import { onthoudenAccount } from '../../core/auth/index.js';
import { isMijnNaam as jijBent } from '../../core/gedeeld/profiel.js';
import * as G from '../../core/gedeeld/groepen.js';
import * as C from '../chat/logic.js';
import { naarItem, metRest, vanafBoven } from '../vrienden/activiteit-logic.js';
import { kijkt, ververs } from '../vrienden/kijkt.js';
import { persoonVan, activiteitVan, kent, rijVan } from '../vrienden/echt-vormen.js';
import { ikPersoon } from '../vrienden/ik.js';
import { zaalVan } from './logic.js';

export const VERS_MS = 60_000;
/** Van zoveel groepen (nieuwste eerst) staat de laatste film op de kaart; daarna haalt een groep hem pas op als je hem opent. */
const KAARTEN_MET_FILM = 20;

/** gevraagd: elke groep die je hier maakte, met alle namen die je ervoor vroeg. maakt: de laatste waar (nog) geen antwoord op kwam. Zie maakGroep. */
const leeg = van => ({ van, kan: undefined, g: new Map(), gevraagd: new Map(), maakt: null });
let st = leeg(null), klaar = () => {};
const wie = () => onthoudenAccount()?.id || null;
function stand() { if (st.van !== wie()) st = leeg(wie()); return st }
export const opWijziging = fn => { klaar = fn };

/** Zijn er groepen? Kent de server ze (nog) niet, dan verdwijnt de knop: dat vragen we één keer per account. */
export function groepenAan() {
  if (!flags.groepen || !C.chatAan()) return false;
  const s = stand();
  if (s.kan === undefined) { s.kan = true; G.mijnGroepen().then(r => { if (stand() === s && r.fout === 'niet-beschikbaar') { s.kan = false; klaar() } }) }
  return s.kan;
}

/** Een groep in het geheugen. laatste: de nieuwste film, voor op de kaart. zaalOp: wanneer we die voor het laatst ophaalden, los of met de hele zaal.
 *  nr: telt op bij elk lid dat jij hier verandert; een antwoord dat toen al onderweg was, is dan oud. */
function van(id) {
  const s = stand();
  if (!s.g.has(id)) s.g.set(id, { leden: null, zaal: null, laatste: null, items: [], meer: false, fout: null, weg: false, ledenOp: 0, zaalOp: 0, laadt: false, loopt: null, nogEens: false, laadtMeer: false, nr: 0, misItems: false });
  return s.g.get(id);
}
const vers = op => Date.now() - op < VERS_MS;

const nieuwste = zaal => [...zaal].sort((a, b) => b.moment - a.moment)[0] || null;
/** De laatste film van elk lid (voor de zaal). */
async function laadZaal(id) {
  const s = stand(), g = van(id);
  g.zaalOp = Date.now(); const nr = g.nr;
  const r = await G.haalZaal(id); if (stand() !== s) return null;
  g.misLaatste = !!r.fout; if (!r.fout && nr === g.nr) { g.zaal = r.zaal.map(naarItem); g.laatste = nieuwste(g.zaal) }
  return r;
}
/** De laatste film van deze groepen (voor de kaarten), in één vraag. Kent de server die vraag nog niet, dan per groep de hele zaal. */
async function laadLaatste(ids) {
  const s = stand(), nu = ids.map(id => ({ id, g: van(id) })).filter(({ g }) => !g.zaalOp || (!vers(g.zaalOp) && kijkt())).map(x => ({ ...x, nr: x.g.nr }));
  if (!nu.length) return;
  for (const { g } of nu) g.zaalOp = Date.now();
  const r = s.los ? { fout: 'niet-beschikbaar' } : await G.haalLaatste(nu.map(x => x.id)); if (stand() !== s) return;
  if (r.fout === 'niet-beschikbaar') { s.los = true; await Promise.all(nu.map(x => laadZaal(x.id))) }
  else for (const { id, g, nr } of nu) { if (r.fout) g.misLaatste = true; else if (nr === g.nr) { const f = r.films.get(id); g.laatste = f ? naarItem(f) : null; g.misLaatste = false } }
  if (stand() === s) klaar();
}
/** Alles van één groep: leden, zaal en activiteit (zo ver als je al was). Verandert er iets terwijl hij laadt, dan daarna nog eens. Klaar (await) als alles er is. */
export function laadGroep(id, { opnieuw = true } = {}) {
  const g = van(id);
  if (g.loopt) { if (opnieuw) g.nogEens = true; return g.loopt }
  if (!opnieuw && vers(g.ledenOp)) return Promise.resolve();
  return (g.loopt = haalGroep(id, g, stand()));
}
async function haalGroep(id, g, s) {
  try {
    do {
      g.nogEens = false; g.laadt = true; g.ledenOp = Date.now(); const nr = g.nr;
      const [l, z, a] = await Promise.all([G.haalLeden(id), laadZaal(id), vanafBoven(o => G.haalGroepActiviteit(id, o), g.items.length)]);
      if (stand() !== s) return;
      if (nr !== g.nr) continue;   // intussen haalde je iemand weg: hierin zit hij nog. De volgende ronde staat al klaar (metLid)
      g.fout = [l, z, a].map(r => r?.fout).find(Boolean) || null; g.weg = l.fout === 'niet-gevonden'; g.misItems = !!a.fout;
      if (!l.fout) g.leden = l.leden;
      if (!a.fout) Object.assign(g, metRest(a.items, a.meer, g));
      g.laadt = g.nogEens; klaar();
    } while (g.nogEens);
  } finally { g.loopt = null; g.laadt = false }
}
/** De volgende pagina activiteit erbij, zodra er n of meer in beeld moeten staan. */
export async function meerGroep(id, n) {
  const s = stand(), g = van(id), l = g.items[g.items.length - 1]; if (g.laadtMeer || !g.meer || !l || itemsVan(g).length >= n) return;
  g.laadtMeer = true;
  const r = await G.haalGroepActiviteit(id, { na: { id: l.id, moment: l._moment } }); if (stand() !== s) return;
  g.laadtMeer = false;
  if (!r.fout) { const al = new Set(g.items.map(a => a.id)); g.items.push(...r.items.map(naarItem).filter(a => !al.has(a.id))); g.meer = r.meer }
  klaar();
}

// ---------- vormen ----------
/** Je eigen stoel is goud als de server dat zegt, of als het hier al klopt: na een import ben je niet pas goud als de ledenlijst weer eens opgehaald is. */
const ik = p => { const j = ikPersoon(); return { ...j, goud: j.goud || !!p.goud } };
const lid = p => (p.relatie === 'jezelf' ? { ...ik(p), beheerder: p.rol === 'beheerder' }
  : { ...persoonVan({ ...p, status: p.relatie || null }), goud: !!p.goud, prive: !p.films_zichtbaar, beheerder: p.rol === 'beheerder' });
/** Wie een item deed: het lid zoals het in de lijst staat (met jullie relatie), of alleen de naam. */
const doener = (g, a) => { const l = g.leden?.find(p => p.gebruikersnaam === a.gebruikersnaam); return l ? lid(l) : jijBent(a.gebruikersnaam) ? ikPersoon() : persoonVan(a) };
const item = (g, a) => ({ ...activiteitVan(a), wie: doener(g, a) });
/** Van jezelf alleen wat je zag, zoals in het voorbeeld: je kijklijst en lijsten ken je al. */
const itemsVan = g => g.items.filter(kent).map(a => item(g, a)).filter(a => !a.wie.jij || a.soort === 'gezien');

/** Wat er in al je groepen gebeurde, voor zover we dat al hebben. */
export const alleItems = () => [...stand().g.values()].flatMap(g => g.items);

/** De gezichten op een rij of kaart, zolang de ledenlijst er nog niet is. */
const gezichten = x => (x.gezichten || []).map(p => (jijBent(p.gebruikersnaam) ? ik(p) : { ...persoonVan(p), goud: !!p.goud }));
/** x = een rij uit de lijst met gesprekken. → Groep */
export function groepVan(x) {
  const g = van(x.id), leden = g.leden ? g.leden.map(lid) : gezichten(x), film = g.laatste;
  return { id: x.id, naam: x.naam, leden, aantal: g.leden ? leden.length : x.leden, beheerder: !!g.leden?.some(p => p.relatie === 'jezelf' && p.rol === 'beheerder'), mijnNaam: !!g.leden?.some(p => p.naam_zelf),
    laatste: film ? item(g, film) : null, ongelezen: x.ongelezen, gedempt: x.gedempt, gesprek: x.id };
}
const rijen = () => C.gesprekkenStand().lijst.filter(x => x.soort === 'groep');
/** Een groep waar je niet meer in zit, zoals we hem het laatst zagen: dan weet je nog welke het was. null = nooit gezien (een oud adres). */
const was = id => { const i = C.infoVan(id); return i?.soort === 'groep' ? groepVan({ ...i, id }) : null };

// ---------- vragen ----------
export function groepen() {
  C.laadGesprekken(ververs());
  const s = C.gesprekkenStand(), lijst = rijen();
  laadLaatste(lijst.slice(0, KAARTEN_MET_FILM).map(x => x.id));
  return { ...s, lijst: lijst.map(groepVan) };
}
export function groep(id) {
  C.laadGesprekken(); laadGroep(id, { opnieuw: false });
  const s = C.gesprekkenStand(), x = rijen().find(r => r.id === id), g = van(id), niets = { groep: null, zaal: [], items: [], meer: false, was: null };
  // staat hij niet in de lijst, dan is hij er niet (meer). Lukte het ophalen daarvan net niet, dan weten we dat niet: misschien maakte je hem net
  if (g.weg || (s.stand === 'ok' && !s.oud && !s.fout && !x && !g.laadt)) return { stand: 'weg', ...niets, was: was(id) };
  if (!x || !g.leden) return { stand: !g.laadt && !(!x && s.laadt) && (g.fout || s.fout) ? 'fout' : 'laden', fout: g.fout || s.fout, ...niets };
  const films = new Map(g.zaal?.map(a => item(g, a)).map(a => [a.wie.id, a])), zaal = zaalVan(g.leden.map(lid), p => films.get(p.id));   // één keer opzoeken: er kunnen 250 mensen in zitten
  const items = itemsVan(g), waarom = g.laadt ? 'laden' : g.fout || 'onbekend';
  if (!g.zaal) for (const s of zaal) if (!s.prive) s.mis = waarom;   // nooit opgehaald: dan weten we niet of iemand iets logde
  return { stand: 'ok', groep: groepVan(x), zaal, items, meer: g.meer, ...(g.misItems && !g.items.length && { itemsMis: waarom }) };
}
/** De rij van een groep in de lijst met gesprekken; het laatste bericht is van wie de server zegt. */
export const groepRij = x => rijVan(x, null, { groep: groepVan(x), van: x.laatste && zender(x.laatste) });
/** Van wie een bericht in een groep is. Zonder naam: iemand van wie je niets ziet (blokkade). */
export const zender = b => (b.vanMij ? ikPersoon() : persoonVan({ ...b, zonderNaam: 'chat.iemand' }));

// ---------- doen ----------
/** De lijst met gesprekken (naam, aantal) en de groep opnieuw. */
export async function vernieuw(id) { await Promise.all([C.laadGesprekken({ opnieuw: true }), laadGroep(id)]); klaar() }
/** Je zit er niet meer in, die persoon niet, of je bent geen beheerder meer: dan is oud wat wij hebben. */
const isOud = r => r.fout === 'niet-gevonden' || r.fout === 'geen-beheerder';
/** Na een verandering: eerst alles opnieuw, en dan pas klaar. */
async function daarna(id, werk) { const r = await werk; if (!r.fout || isOud(r)) await vernieuw(id); return r }
/** Bij deze fouten kan het toch gelukt zijn, of nog lukken: het antwoord kwam niet aan. */
const MISSCHIEN = new Set(['offline', 'server', 'onbekend']);
/**
 * Een groep maken. Kwam er op een eerdere poging geen antwoord, dan kan de groep er al zijn, of er nog aankomen. Daarom hoort het id bij de groep en niet bij één keer
 * proberen: hetzelfde id geeft op de server nooit een tweede groep. Hij geeft dan de groep zoals die al was, en die maken we gelijk aan wat je nu koos. Ging je daar
 * intussen alweer uit, dan wordt het een nieuwe, met een nieuw id. → {ok of fout, id}: het id waarmee je verdergaat.
 */
export async function maakGroep({ id = crypto.randomUUID(), naam: ruw, leden }) {
  const s = stand(), naam = ruw.trim(), eerder = s.gevraagd.get(id);
  s.gevraagd.set(id, { namen: new Set([...(eerder?.namen || []), naam]), leden: new Set([...(eerder?.leden || []), ...leden]) }); s.maakt = { id, naam, leden };
  let r = await G.maakGroep({ id, naam, leden }); if (stand() !== s) return r;
  if (!r.fout && eerder) r = await maakGelijk(id, naam, leden, eerder);
  if (r.fout === 'niet-gevonden' && stand() === s) return maakGroep({ naam, leden });
  if (r.fout && (eerder || MISSCHIEN.has(r.fout))) { C.laadGesprekken({ opnieuw: true }).then(() => klaar()); return { ...r, id } }   // is hij er toch, dan staat hij zo in je lijst
  if (s.maakt?.id === id) s.maakt = null;
  if (!r.fout) await vernieuw(id);
  return r.fout ? { ...r, id } : { ok: true, id };
}
async function maakGelijk(id, naam, leden, eerder) {
  const l = await G.haalLeden(id); if (l.fout) return l;
  const erin = new Set(l.leden.map(p => p.gebruikersnaam)), bij = leden.filter(n => !erin.has(n)), eruit = [...eerder.leden].filter(n => erin.has(n) && !leden.includes(n));   // alleen wie jij er zelf in zette
  const doen = [...eruit.map(n => () => G.haalWeg(id, n)), ...(bij.length ? [() => G.voegToe(id, bij)] : []), ...([...eerder.namen].some(n => n !== naam) ? [() => G.hernoemGroep(id, naam)] : [])];
  for (const stap of doen) { const r = await stap(); if (r.fout) return r }
  return { ok: true };
}
/** De groep waar nog geen antwoord op kwam: 'Nieuwe groep' gaat daarmee verder, als dezelfde groep. Stond hij intussen in je lijst (lijstBinnen), dan is hij er, en begin
 *  je weer leeg. */
export function nogTeMaken() { const m = stand().maakt; return m && { nieuwId: m.id, naam: m.naam, leden: [...m.leden] } }
export const voegToe = (id, namen) => daarna(id, G.voegToe(id, namen));
export const hernoem = (id, naam) => daarna(id, G.hernoemGroep(id, naam.trim()));
/** Iets met één lid. Zegt de server ja, dan klopt het hier meteen, en verversen gaat vanzelf: is het internet traag of weg, dan zie je toch wat je deed. Zegt hij
 *  dat het niet (meer) kan, dan verversen we eerst. Ook na een fout onderweg halen we de groep nog eens op: misschien was het toch gelukt. */
async function metLid(id, werk, pas) {
  const s = stand(), r = await werk; if (stand() !== s) return r;   // intussen een ander account
  if (!r.fout) { const g = van(id); g.nr += 1; pas(g) }
  const ronde = !r.fout || isOud(r) ? vernieuw(id) : laadGroep(id); if (isOud(r)) await ronde;
  klaar(); return r;
}
/** Iemand uit de groep (naam = zijn gebruikersnaam). Was hij er al uit, dan is het ook goed. */
export const haalWeg = (id, naam) => metLid(id, G.haalWeg(id, naam), g => { for (const k of ['leden', 'zaal', 'items']) g[k] = g[k] && g[k].filter(x => x.gebruikersnaam !== naam); if (g.laatste?.gebruikersnaam === naam) g.laatste = nieuwste(g.zaal || []) });
export const maakBeheerder = (id, naam) => metLid(id, G.maakBeheerder(id, naam), g => { g.leden = g.leden && g.leden.map(p => (p.gebruikersnaam === naam ? { ...p, rol: 'beheerder' } : p)) });
export async function demp(id, aan) { const r = await G.demp(id, aan); if (!r.fout) { const x = rijen().find(g => g.id === id); if (x) x.gedempt = !!aan; klaar() } else if (isOud(r)) vernieuw(id); return r }
export async function verlaat(id) { const r = await G.verlaatGroep(id); if (r.fout) { if (isOud(r)) vernieuw(id); return r } stand().g.delete(id); C.vergeetGesprek(id); klaar(); return r }
export function groepenOpnieuw() { for (const g of stand().g.values()) g.zaalOp = 0; C.laadGesprekken({ opnieuw: true }); klaar() }
/** Na (de)blokkeren zie je iets anders van die persoon: van elke groep alles opnieuw, zodra je hem ziet. */
export function groepenVers() { stand().g.clear() }
/** Het internet is terug: wat niet lukte, mag meteen opnieuw. */
export function naFout() { for (const g of stand().g.values()) { if (g.fout && !g.laadt) g.ledenOp = 0; if (g.misLaatste) g.zaalOp = 0 } }
/** Een seintje dat er iets aan een groep veranderde (naam, leden). */
export const groepVeranderd = id => { const g = stand().g.get(id); if (g?.leden) laadGroep(id) };
/** Er is een nieuwe lijst met gesprekken. Zitten er in een groep andere mensen dan wij dachten, dan kwam het seintje niet aan (de app was even weg): die groep opnieuw.
 *  Eén keer per verandering, anders vraagt hij dat bij elk bericht. */
export function lijstBinnen(lijst) {
  const s = stand(); if (lijst.some(x => x.id === s.maakt?.id)) s.maakt = null;
  for (const x of lijst) {
    const g = stand().g.get(x.id); if (x.soort !== 'groep' || !g?.leden || g.laadt) continue;
    const erin = new Set(g.leden.map(p => p.gebruikersnaam)), wie = x.gezichten.map(p => p.gebruikersnaam), nu = [x.leden, ...wie].join();
    if (g.lijstWas === nu || (x.leden === g.leden.length && wie.every(n => erin.has(n)))) continue;
    g.lijstWas = nu; laadGroep(x.id).then(() => { if (g.fout) g.lijstWas = null });
  }
}
/** Alleen voor tests. */
export function vergeetGroepen() { st = leeg(null) }
