// De voorbeeldversie van Vrienden (flags.vriendenDemo): verzonnen mensen uit demo.json, samen met je eigen films.
// Geeft dezelfde vormen als de echte bron (docs/ontwerp/stappen/vrienden-vormen.md). Alles wat je hier doet, staat alleen in
// het geheugen: er gaat niets naar de server, er wordt niets bewaard, en na opnieuw openen begint het voorbeeld opnieuw.
import demo from './demo.json' with { type: 'json' };
import { store } from '../../../core/store/index.js';
import { docOf } from '../../../core/films.js';
import { iso, toDate } from '../../../core/format.js';
import { lang } from '../../../core/i18n/index.js';
import { normaliseerNaam } from '../../../core/gedeeld/naam.js';
import { META, want } from '../../../core/tmdb/meta.js';
import { zaalVan } from '../../groepen/logic.js';
import { quizNaam } from '../../quiz/genres.js';
import { FILLEM, fillemPersoon, ikPersoon, JIJ } from '../ik.js';
import { lijstVorm } from '../echt-vormen.js';
import { filmsVan } from './samen.js';

/** Het is een voorbeeld: er gaat niets naar iemand anders. */
export const voorbeeld = true;
const UUR = 36e5, MIN = 6e4, DAG = 24 * UUR, PER = 10, MIJN_DAGEN = 30, MIJN_AANTAL = 5, FILM_IN_LAATSTE = 12, ZOEK_VANAF = 3;
const MENSEN = new Map([...demo.mensen, demo.verzoek].map(p => [p.id, p])), OP_NAAM = new Map([...MENSEN.values()].map(p => [p.naam, p.id]));
const TITELS = new Map(Object.values(demo.films).map(f => [f.id, f.t]));
const idVan = naam => (naam === 'ik' || naam === 'jij' ? JIJ : OP_NAAM.get(naam));
const film = k => (k ? demo.films[k].id : null);
/** Tekst van een mens: {nl, en} uit het voorbeeld, of wat je zelf typte. */
const zeg = x => (!x ? '' : typeof x === 'string' ? x : x[lang()] ?? x.nl ?? '');

let st = null;
const luisteraars = [];
/** fn(wat) na elke verandering. wat = 'persoon' als jullie relatie veranderde, zoals in het echt. */
export const opWijziging = fn => { luisteraars.push(fn) };
const klaar = (uit = {}, wat) => { luisteraars.forEach(f => f(wat)); return { ok: true, ...uit } };
const relatieAnders = uit => klaar(uit, 'persoon');

/** Berichten met een tijd: het laatste op `eind`, de rest er een paar minuten voor. */
function berichten(rij, eind) {
  let t = eind;
  return rij.map((b, i) => [b, rij[i + 1]]).reverse().map(([b, na]) => {
    if (na) t -= (na.van === b.van ? 1 : 3) * MIN;
    return { id: crypto.randomUUID(), van: idVan(b.van), tekst: b.nl ? { nl: b.nl, en: b.en } : '', filmId: film(b.film), moment: t,
      stem: b.stem ? { vraag: { nl: b.stem.nl, en: b.stem.en }, opties: b.stem.opties.map(([f, wie]) => ({ filmId: film(f), stemmen: wie.map(idVan) })) } : null };
  }).reverse();
}
function begin() {
  const start = Date.now(), op = uur => start - uur * UUR;
  return {
    start, dicht: new Map(), getoond: PER, verzoeken: [demo.verzoek.id], verstuurd: [], geblokkeerd: [], zoekwoord: '', vrienden: new Map(demo.mensen.filter(p => p.vriend).map(p => [p.id, p.sinds])),
    doen: demo.doen.map((a, i) => ({ id: 'doen-' + i, soort: a.soort, wie: idVan(a.wie), moment: op(a.uur), filmId: film(a.film), r: a.r || null,
      citaat: a.soort === 'gezien' ? a : '', lijst: a.soort === 'lijst' ? { naam: a, films: a.films.map(film) } : null })),
    groepen: demo.groepen.map(g => ({ id: 'groep-' + g.id, naam: g.naam, leden: g.leden.map(idVan), beheerders: [idVan(g.leden[0])], gedempt: false })),
    gesprekken: demo.gesprekken.map(g => ({ id: g.id, met: g.met ? idVan(g.met) : null, groep: g.groep ? 'groep-' + g.groep : null, nieuw: g.nieuw, gemaakt: 0,
      b: [...(g.eerder || []).flatMap(e => berichten(e.b, op(e.uur))), ...berichten(g.b, op(g.uur))] }))
  };
}
const nu = () => (st ??= begin());
/** Het voorbeeld opnieuw beginnen, zoals na het opnieuw openen van de app (ook bij uitloggen en in de tests). */
export function vergeet() { st = null }

// ---------- omzetten naar de gedeelde vormen ----------
/** Hoe jullie ervoor staan: 'vrienden', 'binnen' (diegene vroeg jou), 'verstuurd' (jij vroeg diegene) of null. */
const relatie = id => { const s = nu(); return s.vrienden.has(id) ? 'vrienden' : s.verzoeken.includes(id) ? 'binnen' : s.verstuurd.includes(id) ? 'verstuurd' : null };
export const persoon = id => {
  if (id === JIJ) return ikPersoon();
  if (id === FILLEM) return fillemPersoon();
  const p = MENSEN.get(id), status = p && relatie(id);
  return p && { id, naam: p.naam, gebruikersnaam: p.gebruikersnaam, vriend: status === 'vrienden', status, prive: !!p.prive, goud: !!p.goud };
};
/** Titel van een film: van TMDB of uit je eigen films, en tot die er is die uit het voorbeeld. */
export function titelVan(id) { want(id, false); return META.get(id)?.t || docOf(id)?.t || TITELS.get(id) || '' }

const activiteit = a => ({ id: a.id, soort: a.soort, wie: persoon(a.wie), moment: a.moment, filmId: a.filmId, custom: false, titel: a.filmId ? titelVan(a.filmId) : '', r: a.r,
  citaat: zeg(a.citaat), lijst: a.lijst && lijstVorm({ id: a.id, name: zeg(a.lijst.naam), items: a.lijst.films.map(id => ({ id })), volg: 'eigen' }) });
const nieuwsteEerst = (a, b) => b.moment - a.moment;

/** Jouw laatste kijkbeurten (30 dagen, hooguit vijf; de allerlaatste altijd), in dezelfde vorm. */
function mijnActiviteit() {
  const vanaf = nu().start - MIJN_DAGEN * DAG, ik = ikPersoon();
  return store.films.all().flatMap(d => d.logs.filter(l => l.d).map((l, i) => {
    const moment = l.at && iso(new Date(l.at)) === l.d ? l.at : toDate(l.d).getTime() + 12 * UUR;   // op een andere dag ingevuld: het midden van die dag
    return { id: 'jij-' + d.id + '-' + i, soort: 'gezien', wie: ik, moment, filmId: d.id, custom: !!d.custom, titel: d.t || titelVan(d.id), r: l.r || null, citaat: l.rev || '', lijst: null };
  })).sort(nieuwsteEerst).filter((a, i) => !i || a.moment >= vanaf).slice(0, MIJN_AANTAL);
}
/** Wat deze mensen deden, nieuwste eerst. */
function doenVan(ids) {
  const uit = nu().doen.filter(a => ids.has(a.wie) && !MENSEN.get(a.wie)?.prive).map(activiteit);
  return (ids.has(JIJ) ? [...uit, ...mijnActiviteit()] : uit).sort(nieuwsteEerst);
}

const ledenVan = g => g.leden.map(id => ({ ...persoon(id), beheerder: g.beheerders.includes(id) }));
function groepVan(g) {
  const items = doenVan(new Set(g.leden)).filter(a => a.soort === 'gezien'), zaal = zaalVan(ledenVan(g), p => items.find(a => a.wie.id === p.id));
  const c = nu().gesprekken.find(x => x.groep === g.id);
  return { groep: { id: g.id, naam: zeg(g.naam), leden: zaal.map(s => s.wie), aantal: zaal.length, beheerder: g.beheerders.includes(JIJ), mijnNaam: false, laatste: items[0] || null, ongelezen: c?.nieuw || 0, gedempt: g.gedempt, gesprek: c?.id }, zaal };
}
const stemVan = s => s && { vraag: zeg(s.vraag), opties: s.opties.map(o => ({ filmId: o.filmId, titel: titelVan(o.filmId), stemmen: o.stemmen.map(persoon) })) };
/** Wat deze persoon van een film vond, als dat bekend is (bij een film in een gesprek). */
function kijkVan(wie, filmId) {
  if (!filmId) return null;
  if (wie === JIJ) { const d = docOf(filmId); return d?.logs.length && d.rating ? { r: d.rating, citaat: '' } : null }
  const a = nu().doen.find(x => x.wie === wie && x.filmId === filmId && x.soort === 'gezien');
  return a ? { r: a.r, citaat: zeg(a.citaat) } : null;
}
const bericht = (b, i) => ({ kijk: kijkVan(b.van, b.filmId), id: b.id, nr: i + 1, van: persoon(b.van), tekst: zeg(b.tekst), filmId: b.filmId, titel: b.filmId ? titelVan(b.filmId) : '', stem: stemVan(b.stem), moment: b.moment, status: 'ok', fout: null, verwijderd: false, verborgen: false, kaart: b.kaart || null });
/** De laatste film waar het in dit gesprek over ging: gestuurd, of vooraan bij een stemming. */
function filmIn(b) {
  for (const x of b.slice(-FILM_IN_LAATSTE).reverse()) {
    if (x.filmId) return { id: x.filmId, titel: titelVan(x.filmId) };
    if (x.stem) { const o = x.stem.opties.reduce((a, c) => (c.stemmen.length > a.stemmen.length ? c : a)); return { id: o.filmId, titel: titelVan(o.filmId) } }
  }
  return null;
}
/** Tot en met welk nummer je het las: daarna komen nog c.nieuw berichten van anderen. */
function lasTot(c) { let i = c.b.length; for (let n = c.nieuw; i && n;) if (c.b[--i].van !== JIJ) n--; return i }
/** De quizgroep ziet er in de chat uit als een groep, maar je kunt er niets aan veranderen. */
const quizGroep = c => ({ id: c.id, naam: quizNaam(c.quiz.genre), leden: c.leden.map(persoon), aantal: c.aantal, beheerder: false, mijnNaam: false, laatste: null, ongelezen: c.nieuw, gedempt: false, gesprek: c.id });
function rij(c) {
  const g = c.groep && nu().groepen.find(x => x.id === c.groep), l = c.b[c.b.length - 1];
  return { id: c.id, soort: c.soort || (g ? 'groep' : 'twee'), met: c.met ? persoon(c.met) : null, groep: g ? groepVan(g).groep : c.soort === 'quiz' ? quizGroep(c) : null, moment: l?.moment || c.gemaakt,
    ongelezen: c.nieuw, las: lasTot(c), gedempt: !!g?.gedempt, laatste: l ? bericht(l, c.b.length - 1) : null, mislukt: null, film: filmIn(c.b), quiz: c.quiz || null };
}

// ---------- vragen ----------
export const kan = () => ({ chat: true, groepen: true });
export const toegang = () => ({ stand: 'ok' });
export function activiteiten() {
  const s = nu(), alle = doenVan(new Set(s.vrienden.keys()));
  return { stand: 'ok', items: alle.slice(0, s.getoond), meer: alle.length > s.getoond, laadtMeer: false, fout: null };
}
/** Alle gesprekken met een bericht, en elke groep (ook een lege). */
export const gesprekken = () => ({ stand: 'ok', lijst: nu().gesprekken.filter(c => c.b.length || c.groep || c.soort === 'quiz').map(rij).sort(nieuwsteEerst), fout: null });
/** Een gesprek van de voorbeeldquiz erbij zetten of bijwerken (quiz/demo/bron.js): {id, soort: 'quiz' | 'fillem', met, leden, aantal, quiz, nieuw, gemaakt, b}. */
export function zetGesprek(c) { const s = nu(), i = s.gesprekken.findIndex(x => x.id === c.id); if (i < 0) s.gesprekken.push(c); else s.gesprekken[i] = c; s.dicht.delete(c.id); klaar() }
/** Uit de lijst. Van de quizgroep onthouden we dat hij dicht is: wie hem nog open heeft staan, leest dat dan. */
export function haalGesprekWeg(id) {
  const s = nu(), c = s.gesprekken.find(x => x.id === id); if (!c) return;
  s.gesprekken = s.gesprekken.filter(x => x !== c); if (c.soort === 'quiz') s.dicht.set(id, { ...c, nieuw: 0, b: [] }); klaar();
}
export const verzoeken = () => nu().verzoeken.map(persoon);
export const verstuurd = () => nu().verstuurd.map(persoon);
/** Mensen zoeken, zoals op de server: het begin van de gebruikersnaam, vanaf drie letters. Hier is het antwoord er meteen. */
export function zoekMensen(q) { nu().zoekwoord = normaliseerNaam(q) }
/** Wie er bij je zoekwoord hoort en nog geen vriend is. */
export function anderen() {
  const s = nu(); if (s.zoekwoord.length < ZOEK_VANAF) return { stand: 'leeg', lijst: [] };
  return { stand: 'ok', lijst: [...MENSEN.keys()].filter(id => !s.geblokkeerd.includes(id)).map(persoon).filter(p => !p.vriend && p.gebruikersnaam.startsWith(s.zoekwoord)) };
}
export const vrienden = () => ({ stand: 'ok', lijst: [...nu().vrienden.keys()].map(persoon).sort((a, b) => a.naam.localeCompare(b.naam)) });
export function gesprek(id) {
  const s = nu(), c = s.gesprekken.find(x => x.id === id);
  if (!c) { const info = s.dicht.has(id) ? rij(s.dicht.get(id)) : null; return { stand: 'weg', info, kanSturen: false, berichten: [], dicht: info ? info.groep.naam : null, eruit: false } }   // de kop blijft staan
  return { stand: 'ok', info: rij(c), geschorst: false, kanSturen: true, gelezenTot: nu().start, berichten: c.b.map(bericht), meer: false, laadtMeer: false, fout: null };
}
export const groepen = () => ({ stand: 'ok', lijst: gesprekken().lijst.filter(c => c.soort === 'groep').map(c => c.groep) });   // zelfde volgorde als Chat
export function groep(id) {
  const g = nu().groepen.find(x => x.id === id);
  return g ? { stand: 'ok', ...groepVan(g), items: doenVan(new Set(g.leden)), meer: false } : { stand: 'weg', groep: null, zaal: [], items: [], meer: false, was: null };
}
/** Alles van een vriend, om naast jouw films te leggen. */
export function samen(id) {
  const s = nu(), p = persoon(id); if (!p || !p.vriend) return { stand: 'weg', persoon: p || null };
  const doen = s.doen.filter(a => a.wie === id).map(activiteit);
  return { stand: 'ok', persoon: p, sinds: s.vrienden.get(id), ...filmsVan(id, store.films.all(), demo.samenFilms, doen, s.start),
    lijsten: doen.filter(a => a.lijst).sort(nieuwsteEerst).map(a => a.lijst), reviews: doen.filter(a => a.soort === 'gezien' && a.citaat).sort(nieuwsteEerst) };
}
/** De laatste film die een vriend zag, om een gesprek over te beginnen. */
export const laatsteFilm = id => doenVan(new Set([id])).find(a => a.soort === 'gezien') || null;
/** Wat je vrienden van deze film vonden (filmscherm). */
export const overFilm = filmId => doenVan(new Set(nu().vrienden.keys())).filter(a => a.soort === 'gezien' && a.filmId === filmId);

// ---------- doen ----------
const gesprekMet = id => nu().gesprekken.find(c => c.id === id);
const WEG = { fout: 'niet-gevonden' };
export function meer() { nu().getoond += PER; return klaar() }
export function gelezen(id) { const c = gesprekMet(id); if (!c) return WEG; if (!c.nieuw) return { ok: true }; c.nieuw = 0; return klaar() }
export function stuur(id, { tekst = '', filmId = null }) {
  const c = gesprekMet(id); if (!c) return WEG;
  if (!tekst.trim() && filmId == null) return { fout: 'leeg' };
  c.nieuw = 0; c.b.push({ id: crypto.randomUUID(), van: JIJ, tekst: tekst.trim(), filmId, stem: null, moment: Date.now() });
  return klaar();
}
export function verwijder(id, berichtId) { const c = gesprekMet(id); if (!c) return WEG; c.b = c.b.filter(b => b.id !== berichtId || b.van !== JIJ); return klaar() }
/** Het gesprek met deze persoon; bestaat het nog niet, dan begint er een leeg gesprek. */
export function openMet(persoonId) {
  if (!nu().vrienden.has(persoonId)) return { fout: 'geen-vriend' };
  let c = nu().gesprekken.find(x => x.met === persoonId);
  if (!c) nu().gesprekken.push(c = { id: 'met-' + persoonId, met: persoonId, groep: null, nieuw: 0, gemaakt: Date.now(), b: [] });
  return { ok: true, id: c.id };
}
/** Geen verzoek meer tussen jullie, en geen vriendschap. */
function los(id) { const s = nu(); for (const k of ['verzoeken', 'verstuurd']) s[k] = s[k].filter(x => x !== id); if (s.vrienden.delete(id)) s.gesprekken = s.gesprekken.filter(c => c.met !== id) }
export function accepteer(id) { const s = nu(); if (!s.verzoeken.includes(id)) return WEG; los(id); s.vrienden.set(id, iso(new Date())); return relatieAnders() }
export function weiger(id) { los(id); return relatieAnders() }
/** Iemand vragen. Vroeg diegene jou al, dan zijn jullie meteen vrienden, zoals in het echt. */
export function vraag(id) {
  const s = nu(), was = relatie(id); if (!MENSEN.has(id)) return WEG;
  if (was === 'binnen') { los(id); s.vrienden.set(id, iso(new Date())) } else if (!was) s.verstuurd.push(id);
  return relatieAnders({ persoon: { weergavenaam: MENSEN.get(id).naam, status: relatie(id) } });
}
export const intrekken = weiger;
export function ontvriend(id) { if (!nu().vrienden.has(id)) return WEG; los(id); return relatieAnders() }
/** Je ziet deze persoon niet meer, ook niet als je zoekt. */
export function blokkeer(id) { los(id); nu().geblokkeerd.push(id); return relatieAnders() }
/** Jouw stem: nog eens op dezelfde = weg, op een andere = verplaatsen. */
export function stem(id, berichtId, filmId) {
  const s = gesprekMet(id)?.b.find(b => b.id === berichtId)?.stem; if (!s) return WEG;
  for (const o of s.opties) { const had = o.stemmen.includes(JIJ); o.stemmen = o.stemmen.filter(x => x !== JIJ); if (o.filmId === filmId && !had) o.stemmen.push(JIJ) }
  return klaar();
}
const groepMet = id => nu().groepen.find(g => g.id === id);
/** Alleen voor een beheerder: waarom het niet mag, met dezelfde fouten als de server. Mag het wel: undefined. */
const magNiet = g => (!g ? WEG : g.beheerders.includes(JIJ) ? undefined : { fout: 'geen-beheerder' });
export function maakGroep({ naam, leden }) {
  const id = crypto.randomUUID(), s = nu();
  s.groepen.push({ id, naam: naam.trim(), leden: [JIJ, ...leden], beheerders: [JIJ], gedempt: false });
  s.gesprekken.push({ id: 'chat-' + id, met: null, groep: id, nieuw: 0, gemaakt: Date.now(), b: [] });
  return klaar({ id });
}
export function voegToe(groepId, ids) { const g = groepMet(groepId); if (!g) return WEG; g.leden = [...new Set([...g.leden, ...ids])]; return klaar() }
export function hernoem(groepId, naam) { const g = groepMet(groepId), nee = magNiet(g); if (nee) return nee; g.naam = naam.trim(); return klaar() }
/** Iemand uit de groep. Was hij er al uit, dan is het ook goed. */
export function haalWeg(groepId, id) {
  const g = groepMet(groepId), nee = magNiet(g) || (id === JIJ && { fout: 'jezelf' }); if (nee) return nee;
  g.leden = g.leden.filter(x => x !== id); g.beheerders = g.beheerders.filter(x => x !== id); return klaar();
}
export function maakBeheerder(groepId, id) {
  const g = groepMet(groepId), nee = magNiet(g) || (!g.leden.includes(id) && WEG); if (nee) return nee;
  g.beheerders = [...new Set([...g.beheerders, id])]; return klaar();
}
export function demp(groepId, aan) { const g = groepMet(groepId); if (!g) return WEG; g.gedempt = !!aan; return klaar() }
export function verlaat(groepId) { const s = nu(); s.groepen = s.groepen.filter(g => g.id !== groepId); s.gesprekken = s.gesprekken.filter(c => c.groep !== groepId); return klaar() }
