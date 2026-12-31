// De echte bron van Vrienden (flags.vrienden en een account): zet wat de server geeft om naar dezelfde vormen als het voorbeeld
// (demo/bron.js), zodat de schermen niet weten welke van de twee het is. Ophalen en onthouden gebeurt in de logica hieronder; een vraag
// start het ophalen als dat nodig is en geeft meteen wat er al is. Komt er iets binnen, dan hoort opWijziging dat.
import { docOf } from '../../core/films.js';
import { zodraLos } from '../../core/vinger.js';
import { isMijnNaam } from '../../core/gedeeld/profiel.js';
import { vriendenOpgehaald } from '../../core/gedeeld/vrienden.js';
import { isGroep } from '../../core/gedeeld/chat.js';
import * as L from './echt-logic.js';
import * as A from './activiteit-logic.js';
import * as P from './profielvan-logic.js';
import * as C from '../chat/logic.js';
import { vriendenOnder, vergeetOnder, vergeetMislukt } from '../reviews/logic.js';
import * as G from '../groepen/echt-bron.js';
import { isGeschorst, vraagGeschorst } from '../melden/logic.js';
import { quizNaam } from '../quiz/genres.js';
import { kijkt, ververs } from './kijkt.js';
import { JIJ, fillemPersoon } from './ik.js';
import { WEG, persoonVan, activiteitVan, kent, reviewVan, lijstVorm, gezienVan, kijklijstVan, reviewUitProfiel, berichtVan, rijVan, gelezenMoment } from './echt-vormen.js';

export const voorbeeld = false;
/** Welke delen er zijn. */
export const kan = () => ({ chat: C.chatAan(), groepen: G.groepenAan() });

const luisteraars = [];
export const opWijziging = fn => { luisteraars.push(fn) };
/** wat: 'film' = reviews onder een film, 'zoek' = zoeken naar mensen, 'persoon' = iemands profiel of jullie relatie, anders de rest. */
function meld(wat) { for (const f of luisteraars) { try { f(wat) } catch (e) { console.error('Vrienden bijwerken:', e) } } }   // gaat er één mis, dan tekenen de andere schermen gewoon door
const seintje = wat => { const f = () => meld(wat); return () => zodraLos(f) };   // niet opnieuw tekenen onder je vinger (core/vinger.js)
const klaar = seintje(), film = seintje('film'), zoekKlaar = seintje('zoek'), wie = seintje('persoon');
C.opWijziging(klaar); G.opWijziging(klaar); C.opGroep(G.groepVeranderd); C.opLijst(G.lijstBinnen);
// Live: iemand vroeg je, of zei ja. gemist: de verbinding was er even niet, dus misschien is er iets; dan halen we de lijst pas op als je kijkt.
C.opVriend(gemist => { L.lijstOud(); if (!gemist || kijkt()) L.laadAlsNodig(wie) });
// Je mag een vriend niet meer schrijven: dan loopt de lijst met vrienden achter, of je eigen account is geschorst.
C.opDicht(() => { L.lijstOud(); L.laadAlsNodig(wie); vraagGeschorst().then(klaar) });
L.opAnders(anders); L.opAlsnog(wie);

// ---------- vragen ----------
/** Mag je erin: 'geen-profiel' vult de hele tab. fout = de lijst is er, maar bijwerken lukte niet. */
export function toegang() { L.laadAlsNodig(wie, ververs()); return L.tabStand() }
export const persoon = id => (id === WEG ? persoonVan({}) : persoonVan({ ...L.persoon(id), ...naamUitChat(id), ...naamUitProfiel(id) }));
/** Staat iemand niet in je lijst, dan kennen we alleen zijn gebruikersnaam. In een groep zag je zijn echte naam: in de quizgroep zitten bijna alleen mensen die je niet kent. */
const naamUitChat = id => { const weergavenaam = L.persoon(id).status ? null : C.naamUitGroep(id); return weergavenaam ? { weergavenaam } : {} };
/** Wat zijn profiel over jullie zegt, telt alleen als het nieuwer is dan de lijst: trok hij zijn verzoek in, dan staat hij daar niet meer in. */
const naamUitProfiel = id => { const p = P.profielVanStand(id).profiel; return p ? { weergavenaam: p.weergavenaam, ...(L.persoon(id).status || P.profielOp(id) < vriendenOpgehaald() ? {} : { status: p.relatie === 'jezelf' ? null : p.relatie || null }) } : {} };
/** Ben jij dit? */
export const ben = isMijnNaam;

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
  A.laadActiviteit(klaar, ververs());
  // alleen van wie nu je vriend is: van iemand die je blokkeerde of die jou ontvriendde, kan er nog iets in het geheugen staan
  const s = A.activiteitStand(), ids = new Set(v.lijst.map(p => p.id));
  return { ...s, items: s.items.filter(a => ids.has(a.gebruikersnaam) && kent(a)).map(activiteitVan) };
}

const rij = g => (g.soort === 'groep' ? G.groepRij(g) : g.soort === 'quiz' ? quizRij(g) : rijVan(g, met(g)));
/** De quizgroep: in de chat een groep als elke andere, maar hij hoort niet bij je groepen en je kunt er niets aan veranderen. */
const quizRij = g => rijVan(g, null, { groep: { ...G.groepVan(g), naam: quizNaam(g.quiz?.genre), beheerder: false, laatste: null }, van: g.laatste && zender(g, g.laatste) });
const met = g => (g.soort === 'fillem' ? fillemPersoon() : persoonVan({ ...g, status: g.gebruikersnaam ? L.persoon(g.gebruikersnaam).status : null }));
/** Van wie een bericht in een groep is. Zonder naam is het iemand van wie je niets ziet; in de quizgroep staat er dan ook 'verborgen', en anders is het van Fillem. */
const zender = (g, b) => (g.soort === 'quiz' && !b.vanMij && !b.gebruikersnaam && !b.verborgen ? fillemPersoon() : G.zender(b));
export function gesprekken() {
  if (!C.chatAan()) return { stand: 'ok', lijst: [], fout: null };
  C.laadGesprekken(ververs());
  const s = C.gesprekkenStand(), aan = G.groepenAan(); return { ...s, lijst: s.lijst.filter(g => aan || !isGroep(g.soort)).map(rij) };
}
/** Wat deze persoon van een film vond: alleen als zijn films al geladen zijn (daar halen we ze niet voor op). */
function kijkVan(wie, filmId) {
  if (wie === JIJ) { const d = docOf(filmId); return d?.logs.length && d.rating ? { r: d.rating, citaat: '' } : null }
  const d = P.docsVan(wie)?.find(x => x.id === filmId && x.logs.length);
  return d ? { r: d.rating, citaat: d.logs.find(l => l.rev)?.rev || '' } : null;
}
export function gesprek(id) {
  const s = C.berichtenStand(id), i = C.infoVan(id), alle = C.gesprekkenStand(), weet = alle.stand === 'ok' && !alle.oud, g = alle.lijst.find(x => x.id === id), inGroep = isGroep(i?.soort);
  // een groep die dicht is of waar je uit bent gezet, staat niet meer in de lijst
  if ((inGroep && !g && weet) || (s.stand === 'fout' && s.fout === 'niet-gevonden')) {
    // de kop blijft staan, dan weet je welke groep het was. Die van de quiz brengt je ook als de quiz is afgezegd nog naar de quizpagina
    const info = inGroep ? rij({ ...i, id, ongelezen: 0, laatste: null }) : null, quiz = info?.soort === 'quiz';
    // wat jij net nog wilde sturen blijft staan, dan kun je het nog kopiëren
    const nog = s.berichten.filter(b => b.vanMij && b.volgnr == null).map(b => berichtVan(b, inGroep ? zender(i, b) : persoonVan({}), kijkVan));
    return { stand: 'weg', info, kanSturen: false, berichten: nog, dicht: quiz ? info.groep.naam : null, eruit: !!info && !quiz };
  }
  const ander = i && !inGroep && met(i), nieuw = weet ? 0 : null;   // staat hij niet in de lijst, dan is er nog niets geschreven
  // een lijst van de vorige keer weet niet tot waar je intussen las
  const info = g ? { ...rij(g), ...(!weet && { ongelezen: null, las: null }) } : ander ? { id, soort: i.soort || 'twee', met: ander, groep: null, moment: 0, ongelezen: nieuw, las: nieuw, gedempt: false, laatste: null, mislukt: null, film: null, quiz: null } : null;
  // met wie dit is weten we nog niet (de lijst is er nog niet, ophalen mislukte, of deze groep ging net open): dan eerst dat. Typen kan alvast
  if (!info && s.stand === 'ok') { const stand = alle.stand !== 'ok' ? alle.stand : alle.laadt ? 'laden' : alle.fout ? 'fout' : alle.oud ? 'laden' : 'weg'; return { stand, fout: alle.fout, info, kanSturen: stand !== 'weg', berichten: [] } }
  const geschorst = isGeschorst(klaar);
  return { ...s, info, geschorst, kanSturen: i?.kanSturen !== false && !geschorst, gelezenTot: gelezenMoment(s.berichten, i?.anderGelezenTot || 0), berichten: s.berichten.map(b => berichtVan(b, inGroep ? zender(i, b) : ander || persoonVan({}), kijkVan)) };
}
/** Een gesprek ophalen of bijwerken (het scherm vraagt dit bij het openen). opnieuw: de lijst ook als die net mislukte. Staat dit gesprek er niet in, dan
 *  is hij te oud, ook als hij van net is: de quizgroep gaat open op het moment dat iedereen erheen wil. */
export function laadGesprek(id, opnieuw = false) {
  const al = C.gesprekkenStand(), nieuw = !C.infoVan(id) && al.stand === 'ok' && !al.oud;
  return Promise.all([C.laadBerichten(id), C.laadGesprekken({ opnieuw: opnieuw || nieuw })]);
}
export const meerBerichten = id => C.meerBerichten(id);

/** Alles van iemand, met de stand 'prive' erbij. Haalt niets op: zie laadSamen. */
export function samen(id) {
  const s = P.profielVanStand(id), pr = s.profiel, p = { ...persoon(id), prive: !!pr && !pr.films_zichtbaar };
  const basis = { persoon: p, bio: pr?.bio || '', sinds: p.vriend && s.stand !== 'weg' && L.persoon(id).sinds ? Date.parse(L.persoon(id).sinds) : null, relatie: p.status };
  if (s.stand !== 'ok') return { ...basis, stand: s.stand, fout: s.fout };
  if (p.prive) return { ...basis, stand: 'prive' };
  if (!s.compleet) return { ...basis, stand: s.fout ? 'fout' : 'laden', fout: s.fout };
  const docs = P.docsVan(id);
  const lijsten = [...P.lijstenVan(id)].sort((a, b) => (b.at || 0) - (a.at || 0)).map(lijstVorm);   // de nieuwste vooraan, net als die van jou
  return { ...basis, stand: 'ok', fout: s.fout, laadt: s.laadt, lijstenStand: P.lijstenStand(id), ander: gezienVan(docs), kijklijst: pr.kijklijst_zichtbaar ? kijklijstVan(docs) : null, lijsten, reviews: P.reviewsVan(id).map(reviewUitProfiel) };
}
/** Weet zijn profiel iets anders over jullie dan de lijst (net gevraagd of geaccepteerd), dan is de lijst oud. Bestaat zijn profiel voor jou niet meer (hij blokkeerde
 *  je, of heet nu anders), dan hoort hij daar ook niet in te staan. */
function profielKlaar(id) {
  const s = P.profielVanStand(id), p = s.profiel, lijst = L.persoon(id).status || 'geen';
  if (p ? p.relatie !== 'jezelf' && (p.relatie || 'geen') !== lijst : s.stand === 'weg' && lijst !== 'geen') L.laadAlsNodig(wie, { opnieuw: true });
  wie();
}
export const laadSamen = (id, opt) => P.laadProfielVan(id, () => profielKlaar(id), opt);
/** Een lijst die je in Activiteiten of in een groep zag, met zijn eerste films. Haalt niets op. */
export function lijstBekend(id) { const a = [...A.activiteitStand().items, ...G.alleItems()].find(x => x.soort === 'lijst' && x.id === id); return a ? activiteitVan(a).lijst : null }
export function laatsteFilm(id) {
  const a = A.activiteitStand().items.find(x => x.soort === 'kijkbeurt' && !x.custom && x.gebruikersnaam === id); if (a) return activiteitVan(a);
  const d = gezienVan(P.docsVan(id) || []).filter(f => !f.custom && f.moment).sort((x, y) => y.moment - x.moment)[0];
  return d ? { filmId: d.id, titel: d.titel || activiteitVan({ soort: 'kijkbeurt', filmId: d.id }).titel } : null;
}
export const overFilm = filmId => vriendenOnder('m' + filmId, film).map(r => reviewVan(r, filmId));
export { groepen, groep, laadGroep, vernieuw, meerGroep, maakGroep, nogTeMaken, voegToe, hernoem, haalWeg, maakBeheerder, demp, verlaat, groepenOpnieuw } from '../groepen/echt-bron.js';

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
/** Terug in de app: opnieuw tekenen wat je ziet; wat te oud is wordt daarbij opgehaald. Lukte het de vorige keer niet, dan meteen nog eens. */
export function terug() { if (!kijkt()) return; if (L.tabStand().fout) L.laadOpnieuw(wie); wie() }
/** Het internet is terug: wat niet lukte nu meteen opnieuw, niet pas na een minuut. */
export function weerInternet() {
  if (L.tabStand().fout) L.laadOpnieuw(wie);
  if (A.activiteitStand().fout) A.laadActiviteit(klaar, { opnieuw: true });
  P.naFout(); G.naFout(); if (vergeetMislukt()) film();
  wie();
}

/** Onze lijst loopt achter: het verzoek is er niet meer, jullie zijn al vrienden, hij bestaat niet (meer), of er viel niets te doen. */
const KLOPT_NIET = new Set(['geen-verzoek', 'al-vrienden', 'niet-gevonden', 'lijst-oud']);
/** Jullie relatie verandert: wat je van zijn profiel en activiteit mag zien ook, dus dat halen we opnieuw op. */
async function relatie(id, werk) {
  const r = await werk;
  if (r.ok) anders([id]); else if (KLOPT_NIET.has(r.fout)) { L.lijstOud(); L.laadAlsNodig(wie) }
  wie(); return r;
}
function anders(ids) {
  for (const id of ids) { P.vergeetProfielVan(id); A.vergeetActiviteitVan(id); if (L.persoon(id).status === 'vrienden') C.weerVrienden(id) }
  vergeetOnder(); if (C.chatAan()) C.laadGesprekken({ opnieuw: true });
}
/** Een verzoek sturen. Pas als jullie meteen vrienden zijn (hij vroeg jou al), verandert wat je mag zien. */
export async function vraag(id) { const r = await L.vraag(id); if (r.persoon?.status === 'vrienden') anders([id]); wie(); return r }
export const accepteer = id => relatie(id, L.accepteer(id));
export const weiger = id => relatie(id, L.weiger(id));
export const intrekken = id => relatie(id, L.trekIn(id));
export const ontvriend = id => relatie(id, L.ontvriend(id));
/** Een verzoek met iemands code. */
export async function vraagMetCode(code) { const r = await L.vraagMetCode(code); if (r.persoon?.status === 'vrienden') anders([r.persoon.gebruikersnaam]); wie(); return r }
/** (De)blokkeren: ook wat je in groepen van elkaar ziet verandert. */
async function blokkade(id, werk) { const r = await relatie(id, werk); if (r.ok && C.chatAan()) { G.groepenVers(); C.groepenVers(); klaar() } return r }
export const blokkeer = id => blokkade(id, L.blokkeerPersoon(id, persoon(id).naam));
export async function deblokkeer(id) { const r = await blokkade(id, L.deblokkeerPersoon(id)); if (KLOPT_NIET.has(r.fout)) L.laadBlok(wie); return r }

/** Zegt de server dat jullie geen vrienden zijn, dan kan het ook aan je eigen account liggen. Zo niet, dan loopt de lijst met vrienden achter. */
export async function openMet(id) {
  const r = await C.openMet(id, persoon(id).naam); if (r.fout !== 'geen-vriend') return r;
  if (await vraagGeschorst()) return { fout: 'geschorst' };
  L.lijstOud(); L.laadAlsNodig(wie); return r;
}
/** Bestaat het gesprek niet meer (de quizgroep ging net dicht, of je bent eruit gezet), of mag je er niet meer sturen, dan is onze lijst oud. Die zegt ook waarom. */
async function metLijst(werk) { const r = await werk; if (r.fout === 'niet-gevonden' || r.fout === 'kan-niet-sturen') C.laadGesprekken({ opnieuw: true }); return r }
export const stuur = (id, { tekst = '', filmId = null }) => metLijst(C.stuur(id, { tekst: tekst.trim() || null, filmId }));
export const opnieuwSturen = (id, berichtId) => metLijst(C.opnieuw(id, berichtId));
export const verwijder = (id, berichtId) => C.verwijder(id, berichtId);
export const gelezen = id => C.markeerGelezen(id);
// Stemmen over een film kan in het echt nog niet (docs/later.md).
export const stem = () => Promise.resolve({ fout: 'niet-beschikbaar' });
