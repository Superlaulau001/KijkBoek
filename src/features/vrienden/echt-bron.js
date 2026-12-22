// De echte bron van Vrienden (flags.vrienden en een account): zet wat de server geeft om naar dezelfde vormen als het voorbeeld
// (demo/bron.js), zodat de schermen niet weten welke van de twee het is. Ophalen en onthouden gebeurt in de logica hieronder; een vraag
// start het ophalen als dat nodig is en geeft meteen wat er al is. Komt er iets binnen, dan hoort opWijziging dat.
import { docOf } from '../../core/films.js';
import { zodraLos } from '../../core/vinger.js';
import { bekendProfiel } from '../../core/gedeeld/profiel.js';
import * as L from './echt-logic.js';
import * as A from './activiteit-logic.js';
import * as P from './profielvan-logic.js';
import * as C from '../chat/logic.js';
import { vriendenOnder } from '../reviews/logic.js';
import * as G from '../groepen/echt-bron.js';
import { WEG, persoonVan, activiteitVan, reviewVan, lijstVorm, gezienVan, kijklijstVan, reviewUitProfiel, berichtVan, rijVan, gelezenMoment } from './echt-vormen.js';

export const voorbeeld = false;
/** Welke delen er zijn. */
export const kan = () => ({ chat: C.chatAan(), groepen: G.groepenAan() });

const luisteraars = [];
export const opWijziging = fn => { luisteraars.push(fn) };
/** wat: 'film' = reviews onder een film, 'zoek' = zoeken naar mensen, 'persoon' = iemands profiel of jullie relatie, anders de rest. */
const meld = wat => luisteraars.forEach(f => f(wat));
const seintje = wat => { const f = () => meld(wat); return () => zodraLos(f) };   // niet opnieuw tekenen onder je vinger (core/vinger.js)
const klaar = seintje(), film = seintje('film'), zoekKlaar = seintje('zoek'), wie = seintje('persoon');
C.opWijziging(klaar); G.opWijziging(klaar); C.opGroep(G.groepVeranderd);

// ---------- vragen ----------
/** Mag je erin: 'geen-profiel' vult de hele tab. fout = de lijst is er, maar bijwerken lukte niet. */
export function toegang() { L.laadAlsNodig(wie); return L.tabStand() }
export const persoon = id => (id === WEG ? persoonVan({}) : persoonVan({ ...L.persoon(id), ...naamUitProfiel(id) }));
const naamUitProfiel = id => { const p = P.profielVanStand(id).profiel; return p ? { weergavenaam: p.weergavenaam, ...(L.persoon(id).status ? {} : { status: p.relatie === 'jezelf' ? null : p.relatie || null }) } : {} };
/** Ben jij dit? */
export const ben = id => !!id && bekendProfiel()?.gebruikersnaam === id;

export function vrienden() {
  const s = toegang();
  if (s.stand === 'ok') return { stand: 'ok', lijst: s.vrienden.map(persoonVan).sort((a, b) => a.naam.localeCompare(b.naam)) };
  return { stand: s.stand === 'laden' ? 'laden' : 'fout', fout: s.fout || s.stand, lijst: [] };
}
export const verzoeken = () => (toegang().binnen || []).map(persoonVan);
export const verstuurd = () => (toegang().verstuurd || []).map(persoonVan);

export function activiteiten() {
  const v = vrienden(); if (v.stand !== 'ok') return { ...v, items: [], meer: false };
  if (!v.lijst.length) return { stand: 'ok', items: [], meer: false, laadtMeer: false, fout: null };
  A.laadActiviteit(klaar);
  const s = A.activiteitStand(); return { ...s, items: s.items.map(activiteitVan) };
}

const rij = g => (g.soort === 'groep' ? G.groepRij(g) : rijVan(g, met(g)));
const met = g => persoonVan({ ...g, status: g.gebruikersnaam ? L.persoon(g.gebruikersnaam).status : null });
export function gesprekken() {
  if (!C.chatAan()) return { stand: 'ok', lijst: [], fout: null };
  C.laadGesprekken();
  const s = C.gesprekkenStand(), aan = G.groepenAan(); return { ...s, lijst: s.lijst.filter(g => aan || g.soort !== 'groep').map(rij) };
}
/** Wat deze persoon van een film vond: alleen als zijn films al geladen zijn (daar halen we ze niet voor op). */
function kijkVan(wie, filmId) {
  if (wie === 'jij') { const d = docOf(filmId); return d?.logs.length && d.rating ? { r: d.rating, citaat: '' } : null }
  const d = P.docsVan(wie)?.find(x => x.id === filmId && x.logs.length);
  return d ? { r: d.rating, citaat: d.logs.find(l => l.rev)?.rev || '' } : null;
}
export function gesprek(id) {
  const s = C.berichtenStand(id), i = C.infoVan(id), g = C.gesprekkenStand().lijst.find(x => x.id === id);
  if (s.stand === 'fout' && s.fout === 'niet-gevonden') return { stand: 'weg', info: null, kanSturen: false, berichten: [] };
  const inGroep = i?.soort === 'groep', ander = i && !inGroep && met(i), info = g ? rij(g) : ander ? { id, soort: 'twee', met: ander, groep: null, moment: 0, ongelezen: 0, gedempt: false, laatste: null, film: null } : null;
  return { ...s, info, kanSturen: i?.kanSturen !== false, gelezenTot: gelezenMoment(s.berichten, i?.anderGelezenTot || 0), berichten: s.berichten.map(b => berichtVan(b, inGroep ? G.zender(b) : ander || persoonVan({}), kijkVan)) };
}
/** Een gesprek ophalen of bijwerken (het scherm vraagt dit bij het openen). */
export const laadGesprek = id => { C.laadGesprekken(); return C.laadBerichten(id) };
export const meerBerichten = id => C.meerBerichten(id);

/** Alles van iemand, met de stand 'prive' erbij. Haalt niets op: zie laadSamen. */
export function samen(id) {
  const s = P.profielVanStand(id), pr = s.profiel, p = { ...persoon(id), prive: !!pr && !pr.films_zichtbaar };
  const basis = { persoon: p, bio: pr?.bio || '', sinds: p.vriend && L.persoon(id).sinds ? Date.parse(L.persoon(id).sinds) : null, relatie: p.status };
  if (s.stand !== 'ok') return { ...basis, stand: s.stand, fout: s.fout };
  if (p.prive) return { ...basis, stand: 'prive' };
  if (!s.compleet) return { ...basis, stand: s.fout ? 'fout' : 'laden', fout: s.fout };
  const docs = P.docsVan(id);
  return { ...basis, stand: 'ok', ander: gezienVan(docs), kijklijst: pr.kijklijst_zichtbaar ? kijklijstVan(docs) : null, lijsten: P.lijstenVan(id).map(lijstVorm), reviews: P.reviewsVan(id).map(reviewUitProfiel) };
}
export const laadSamen = (id, opt) => P.laadProfielVan(id, wie, opt);
export function laatsteFilm(id) {
  const a = A.activiteitStand().items.find(x => x.soort === 'kijkbeurt' && !x.custom && x.gebruikersnaam === id); if (a) return activiteitVan(a);
  const d = gezienVan(P.docsVan(id) || []).filter(f => !f.custom && f.moment).sort((x, y) => y.moment - x.moment)[0];
  return d ? { filmId: d.id, titel: d.titel || activiteitVan({ soort: 'kijkbeurt', filmId: d.id }).titel } : null;
}
export const overFilm = filmId => vriendenOnder('m' + filmId, film).map(r => reviewVan(r, filmId));
export { groepen, groep, laadGroep, meerGroep, maakGroep, voegToe, hernoem, demp, verlaat, groepenOpnieuw } from '../groepen/echt-bron.js';

// ---------- mensen zoeken ----------
export const ZOEK_VANAF = 3;
/** Vanaf drie letters op de server zoeken; korter wist de uitkomst. */
export const zoekMensen = q => (String(q ?? '').trim().replace(/^@/, '').length >= ZOEK_VANAF ? L.zoek(q, zoekKlaar) : L.wisZoek());
/** Mensen die je nog niet kent. → {stand: 'leeg' | 'bezig' | 'ok' | 'fout', lijst, fout} */
export function anderen() { const z = L.zoekStand(); return { ...z, lijst: (z.lijst || []).filter(p => p.status !== 'vrienden').map(persoonVan) } }

// ---------- doen ----------
export const meer = () => A.meerActiviteit(klaar);
/** Alles opnieuw proberen (na een fout). */
export function opnieuw() { L.laadOpnieuw(wie); A.laadActiviteit(klaar, { opnieuw: true }); klaar() }
export function chatsOpnieuw() { C.laadGesprekken({ opnieuw: true }); klaar() }

/** Jullie relatie verandert: wat je van zijn profiel en activiteit mag zien ook, dus dat halen we opnieuw op. */
async function relatie(id, werk) {
  const r = await werk; if (r.ok) { P.vergeetProfielVan(id); A.vergeetActiviteitVan(id) }
  wie(); return r;
}
export const vraag = id => relatie(id, L.vraag(id));
export const accepteer = id => relatie(id, L.accepteer(id));
export const weiger = id => relatie(id, L.verwijder(id));
export const intrekken = weiger, ontvriend = weiger;
export const deblokkeer = id => relatie(id, L.deblokkeerPersoon(id));
/** Een verzoek met iemands code. */
export async function vraagMetCode(code) { const r = await L.vraagMetCode(code); wie(); return r }
export const blokkeer = id => relatie(id, L.blokkeerPersoon(id, persoon(id).naam));

export const openMet = id => C.openMet(id, persoon(id).naam);
export const stuur = (id, { tekst = '', filmId = null }) => C.stuur(id, { tekst: tekst.trim() || null, filmId });
export const opnieuwSturen = (id, berichtId) => C.opnieuw(id, berichtId);
export const verwijder = (id, berichtId) => C.verwijder(id, berichtId);
export const gelezen = id => C.markeerGelezen(id);
// Stemmen over een film kan in het echt nog niet (docs/later.md).
export const stem = () => Promise.resolve({ fout: 'niet-beschikbaar' });
