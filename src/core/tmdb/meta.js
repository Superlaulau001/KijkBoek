// TMDB-gegevens per film in het geheugen (META) + een wachtrij die ze op de achtergrond ophaalt.
// Schermen vragen met want(id) om gegevens; als er iets binnenkomt, krijgen luisteraars van
// onMetaChange() een seintje (gebundeld, hooguit eens per 180 ms) en tekenen zich opnieuw.
// De gegevens gaan ook naar store.tmdbCache, zodat ze offline beschikbaar zijn.
// 6-maandenregel (core/tmdb/bewaar.js): verlopen records gaan weg, eigen films worden op tijd ververst.
import { T, isTmdb, tmdb, tmdbRegion, tmdbBezig, viaServer } from './client.js';
import { metaOf, fullOf, isGenoeg } from './map.js';
import { verlopen, ruimSleutelsOp, DAG, LOS_DAGEN } from './bewaar.js';
import { store } from '../store/index.js';
import { toast } from '../toast.js';
import { t, lang } from '../i18n/index.js';
import { gespreid } from '../geduld.js';
import { opVoorgrond } from '../levensloop.js';
import { werk, tel } from '../meting/index.js';

/** tmdb-id → {id,t,ot,y,p, full?, at, rt, g, ov, ovt: {en, nl}, land?, dir, cast, wp, tr, rec, b, c} */
export const META = new Map();

// Twee rijen: de voorrij (wat een scherm nu laat zien) en de achtergrondrij (al je films, wantAllDocs). Elk heeft eigen
// ruimte (pump), dus een poster in beeld hoeft nooit te wachten op duizenden films van een import.
// QA/qaI: achtergrondrij met leeswijzer; achter = ids die er nog echt in staan (naar voren gehaald = eruit, plek overgeslagen).
const Q = [], qmode = new Map(), failed = new Set(), achter = new Set(), loopt = { voor: 0, achter: 0 };
let QA = [], qaI = 0, pumpT = 0;
// bezig: wordt nu opgehaald (id → {full, nu}); recent: net opgehaald (id → {t, full, regio}), zie netOpgehaald()
const bezig = new Map(), recent = new Map();
let inflight = 0, dirtyT = 0, pend = [];
const listeners = new Set();

/** Luister naar binnengekomen TMDB-gegevens. fn({meteen}): meteen = de film die je net opent (niet laten wachten). */
export const onMetaChange = fn => { listeners.add(fn); return () => listeners.delete(fn); };

/** Niets meer te doen: geen film in de wachtrij, geen lopende TMDB-aanvraag, geen seintje dat nog moet komen. */
export const tmdbRustig = () => !Q.length && !achter.size && !inflight && !tmdbBezig() && !pend.length;

/** Is het ophalen van deze film eerder mislukt? (TMDB kent hem niet; bij een storing: hapert) */
export const hasFailed = id => failed.has(id);
export const clearFailed = () => { failed.clear(); probeerWeer() };   // weer online: alles krijgt een nieuwe kans

/**
 * Vraag gegevens van een film op. full = ook cast, streaming, aanraders; urgent = vooraan in de rij en niet ouder dan een
 * week; nu = meteen ophalen en meteen tekenen, niet achter de rij aan (alleen voor de film die je opent, niet voor lijsten);
 * achtergrond = in de achtergrondrij (alles van je films tegelijk, zie wantAllDocs). Vraagt een scherm daarna om dezelfde
 * film, dan gaat hij naar de voorrij. opnieuw = ook ophalen als wat er bewaard is goed genoeg is (zie wantMetLand).
 */
export function want(id, full, urgent, nu = false, achtergrond = false, opnieuw = false) {
  if (!T.key || T.bad || !isTmdb(id) || failed.has(id)) return;
  const m = META.get(id), ctx = { taal: lang(), regio: tmdbRegion() };
  if (!full && m && m.full && !isGenoeg(m, ctx)) full = true;   // verouderd volledig record: volledig verversen
  if (!opnieuw && isGenoeg(m, { full, urgent, ...ctx })) return;
  const b = bezig.get(id);
  if (b && (b.full || !full)) { if (nu) b.nu = true; return }   // wordt al opgehaald: niet nog een keer
  if (netOpgehaald(id, full, ctx.regio)) return;
  if (qmode.has(id)) {   // staat al in een rij (nog niet gestart)
    if (full) qmode.set(id, true);
    const inAchter = achter.has(id);
    if (achtergrond || (!urgent && !nu && !inAchter)) return;   // blijft waar hij staat: van de voorrij nooit terug naar achteren
    if (inAchter) achter.delete(id); else Q.splice(Q.indexOf(id), 1);
  } else qmode.set(id, !!full);
  if (nu) haal(id, true);
  else if (achtergrond) { QA.push(id); achter.add(id); straks() }
  else { if (urgent) Q.unshift(id); else Q.push(id); straks() }
}
/**
 * Alles van een film, met het land erbij (de postzegels op Start). Wat vóór versie 13.6 is bewaard heeft nog geen land en gaat
 * één keer opnieuw. Komt het dan nog niet (de server kent het nog niet), dan blijft het daarbij tot de app opnieuw opent.
 */
export function wantMetLand(id) {
  const m = META.get(id);
  want(id, true, false, false, false, !!m?.full && m.land === undefined && !recent.get(id)?.full);
}
const straks = () => { if (!pumpT) pumpT = setTimeout(() => { pumpT = 0; pump() }, 0) };

// Net opgehaald en toch nog niet goed genoeg? Dat kan alleen als de klok van het toestel voorloopt (de ophaaldatum van de
// server lijkt dan te oud). Dan niet bij elke tekenbeurt opnieuw vragen, maar hooguit eens per 10 minuten per film.
const NET = 10 * 60e3;
function netOpgehaald(id, full, regio) {
  const r = recent.get(id);
  return !!r && Date.now() - r.t < NET && (r.full || !full) && (!full || r.regio === regio);
}
function onthoudRecent(id, full) {
  const t = Date.now(), oud = recent.get(id);
  if (!full && oud && oud.full && t - oud.t < NET) return;   // een volledige ophaalbeurt telt zwaarder
  if (recent.size > 5000) for (const [k, r] of recent) if (t - r.t >= NET) recent.delete(k);
  recent.set(id, { t, full, regio: tmdbRegion() });
}

// Per rij rechtstreeks hooguit 5 tegelijk; via de server gaan ze samen in één bundel (core/tmdb/bundel.js), dus 20:
// zo loopt er per rij hooguit één bundel tegelijk (zuinig voor de server), en de voorrij kan altijd meteen.
function pump() {
  const max = viaServer() ? 20 : 5;
  while (loopt.voor < max && Q.length) haal(Q.shift());
  while (!opnieuwT && loopt.achter < max && achter.size) {
    if (qaI >= QA.length) { QA = [...achter]; qaI = 0 }   // kan niet gebeuren; veiligheidsnet: rij opnieuw opbouwen
    const id = QA[qaI++]; if (achter.delete(id)) haal(id, false, 'achter');
  }
  if (!achter.size && qaI) { QA = []; qaI = 0 }
}

function haal(id, nu = false, rij = 'voor') {
  const full = !!qmode.get(id), b = { full, nu };
  qmode.delete(id); bezig.set(id, b); inflight++; loopt[rij]++;
  (full ? tmdb('/movie/' + id, { append_to_response: 'credits,watch/providers,videos,recommendations,translations' }, { geheugen: false }).then(j => {
    const { m, recs } = fullOf(j); META.set(id, m); pend.push(m);
    recs.forEach(r => { const o = META.get(r.id); if (!o || (!o.full && (o.at || 0) < r.at)) META.set(r.id, r) });   // niet los bewaren: zie aanraders
  }) : tmdb('/movie/' + id, {}, { geheugen: false }).then(j => { if ((META.get(id) || {}).full) return; const m = metaOf(j); META.set(id, m); pend.push(m) }))
    .then(() => { onthoudRecent(id, full); pogingen.delete(id); haperend.delete(id); OPNIEUW.na = 0; tel('tmdb ' + rij + 'rij'); dirty(b.nu) })
    // tijdelijk (te druk, geen verbinding, antwoord afgebroken): niet onthouden als mislukt, maar straks opnieuw
    .catch(e => { if (e.tijdelijk ? later(id, full, rij === 'achter', b.nu) && b.nu : (failed.add(id), b.nu)) dirty(true); if (e.auth) keyBad() })
    .finally(() => { if (bezig.get(id) === b) bezig.delete(id); inflight--; loopt[rij]--; pump() });
}

/**
 * Tijdelijk mislukt: na een poos vanzelf opnieuw, ook als er niets opnieuw tekent (anders blijft een poster leeg tot je
 * ergens anders heen gaat). De wachttijd verdubbelt (min … max ms) en is weer kort na de eerstvolgende film die wel lukt.
 * Per film hooguit `keer` automatische pogingen (daarna weer alleen bij opnieuw tekenen), zodat een film die blijft
 * mislukken de server niet eindeloos aanroept. Een film uit de achtergrondrij gaat daar ook weer in: na een storing hoort
 * een poster op je scherm niet achter duizenden films van een import te staan. En zolang er een nieuwe poging gepland staat
 * wacht de achtergrondrij (pump): tijdens een storing loopt er dan één bundel per poging, niet honderden achter elkaar.
 * Ligt het aan een storing, dan 'hapert' de film: het filmscherm zegt dat dan, met een knop 'Opnieuw' (details.js). Na de laatste poging blijft hij op de
 * lijst `opgegeven` staan: kom je terug in de app of is er weer internet, dan gaat alles van die lijst meteen nog eens (probeerWeer).
 */
export const OPNIEUW = { min: 3e3, max: 120e3, keer: 6, na: 0 };
const opnieuw = new Map(), opgegeven = new Map(), pogingen = new Map(), haperend = new Set();   // id → {full, achter, nu} (twee keer); id → aantal automatische pogingen; ids
let opnieuwT = 0;
/** → true als de film vanaf nu hapert: de tweede misser, of de eerste terwijl we al weten dat er een storing is. Eén losse misser is meestal zo weer over. */
function later(id, full, achter, nu) {
  if (pogingen.size > 5000) pogingen.clear(); if (haperend.size > 5000) haperend.clear(); if (opgegeven.size > 5000) opgegeven.clear();
  const n = (pogingen.get(id) || 0) + 1, eerst = !haperend.has(id) && (n > 1 || !!opnieuwT), l = n > OPNIEUW.keer ? opgegeven : opnieuw, o = l.get(id);
  if (eerst) haperend.add(id);
  l.set(id, { full: !!(o?.full || full), achter: !!(achter && (!o || o.achter)), nu: !!(o?.nu || nu) });
  if (l === opgegeven) return eerst;
  pogingen.set(id, n);
  if (!opnieuwT) {
    OPNIEUW.na = Math.min(OPNIEUW.na ? OPNIEUW.na * 2 : OPNIEUW.min, OPNIEUW.max);
    opnieuwT = setTimeout(nogEens, gespreid(OPNIEUW.na));
    opnieuwT.unref?.();   // alleen in Node (tests): houdt het proces niet wakker; in de app is dit een getal en gebeurt er niets
  }
  return eerst;
}
function nogEens() {
  clearTimeout(opnieuwT); opnieuwT = 0;
  const l = [...opnieuw]; opnieuw.clear();
  for (const [id, o] of l) want(id, o.full, false, o.nu, o.achter);
  straks();   // de achtergrondrij stond stil
}
/** Terug in de app, of weer internet: wat op zijn beurt wachtte of was opgegeven gaat nu meteen, met nieuwe pogingen. */
export function probeerWeer() {
  pogingen.clear(); haperend.clear(); OPNIEUW.na = 0;
  for (const [id, o] of opgegeven) if (!opnieuw.has(id)) opnieuw.set(id, o);
  opgegeven.clear(); if (opnieuw.size) nogEens();
}
/** Lukt het ophalen van deze film nu niet, door een storing? */
export const hapert = id => haperend.has(id);
/** De film die je opent, of waar je op 'Opnieuw' tikte (weer): meteen ophalen, met een nieuwe kans. Na 'Opnieuw' zie je het ook meteen als het weer misgaat. */
export function haalGeopend(id, weer = false) { haperend.delete(id); opgegeven.delete(id); if (weer) pogingen.set(id, 1); else pogingen.delete(id); want(id, true, true, true) }

// Gebundeld per 180 ms: bewaren en tekenen. De klok schuift niet op als er intussen nog een film binnenkomt: bij een lange stroom snelle antwoorden
// (een nieuw toestel met duizenden films) kwam er anders al die tijd geen poster, en stond er niets op het toestel als je de app sloot.
function dirty(meteen = false) {   // meteen: de film die je opent (niet wachten)
  if (meteen) { clearTimeout(dirtyT); dirtyT = 0; flush(true) } else dirtyT ||= setTimeout(() => { dirtyT = 0; flush() }, 180);
}
function flush(meteen = false) {
  if (pend.length) {
    const vers = pend, klaar = werk('tmdb verwerken'); pend = []; tel('tmdb films binnen', vers.length);
    store.tmdbCache.putMany(vers); eigenTitels(vers); seinen(versL, vers); klaar();
  }
  listeners.forEach(f => { try { f({ meteen }) } catch (e) { console.error(e) } });
}

const versL = new Set(), rondeL = new Set();
const seinen = (set, x) => set.forEach(f => { try { f(x) } catch (e) { console.error(e) } });
/** Luister naar vers opgehaalde TMDB-gegevens (lijst meta-records), om TMDB-velden in eigen records bij te werken. */
export const onMetaVers = fn => { versL.add(fn); return () => versL.delete(fn); };
/** Luister naar de bewaarronde (bij opstart en daarna hooguit eens per dag): tijd om eigen TMDB-velden te verversen. */
export const onBewaarRonde = fn => { rondeL.add(fn); return () => rondeL.delete(fn); };

/** Welke eigen filmrecords krijgen een nieuwe titel uit deze verse meta? getDoc(id) → record of null. */
export function titelUpdates(vers, getDoc) {
  const uit = [];
  for (const m of vers) { const d = getDoc(m.id); if (d && !d.custom && m.t && d.t !== m.t) uit.push({ ...d, t: m.t }) }
  return uit;
}
/** Titels in je eigen filmrecords bijwerken. Ze staan er pas als het toestel ze bewaard heeft: daarna nog een keer tekenen. */
function eigenTitels(metas) {
  store.films.putMany(() => titelUpdates(metas, id => store.films.get('m' + id))).then(n => { if (n) seinen(listeners, {}) }).catch(() => {});
}
/** Films zonder titel aanvullen met wat we al weten. De server bewaart geen TMDB-titels (servervorm.js), dus wat via de sync
 *  binnenkomt heeft er geen. Kennen we de film al, dan haalt want() niets op en kwam de titel er anders nooit. */
function vulTitels() {
  const metas = store.films.all().filter(d => !d.custom && (!d.t || d.t === t('ui.onbekendeFilm'))).map(d => META.get(d.id)).filter(m => m?.t);
  if (metas.length) eigenTitels(metas);
}
store.subscribe(e => { if (e.type === 'sync' && !e.tabblad) vulTitels() });   // uit een ander tabblad: dat doet het zelf

/** TMDB weigert de sleutel: één keer melden. */
export function keyBad() { if (T.bad) return; T.bad = true; toast(t('ui.tmdbFout')); }

/** Volledige gegevens van al je eigen films ophalen (bij start en na een import). */
export function wantAllDocs() {
  const klaar = werk('alle films vragen');
  for (const d of store.films.all()) if (!d.custom) want(d.id, true, false, false, true);
  klaar();
}

/** Streaming-info van je kijklijst verversen als die ouder is dan een week. In de achtergrondrij: wat je nu ziet gaat voor. */
export function refreshWatchlist() {
  if (!navigator.onLine) return;
  const klaar = werk('kijklijst verversen');
  for (const d of store.films.all()) {
    if (!d.watch || d.custom) continue;
    const m = META.get(d.id); if (m && m.full && (Date.now() - (m.at || 0) > 7 * 864e5 || (m.wpr || 'NL') !== tmdbRegion())) want(d.id, true, true, false, true);
  }
  klaar();
}

/** Films die van jou zijn (gezien, kijklijst, in een lijst) en wat daarbij wordt aangeraden: Set van id's als tekst. null = je hebt nog niets, of het is er nog niet. */
function vanJou(alle) {
  const uit = new Set(store.films.all().map(d => String(d.id)));
  for (const L of store.lists.all()) for (const x of L.items || []) uit.add(String(x.id));
  if (!uit.size) return null;
  const eigen = new Set(uit);
  for (const m of alle) if (m?.rec && !m.recs && eigen.has(String(m.id))) m.rec.forEach(id => uit.add(String(id)));
  return uit;
}
/** Bij opstart: de offline cache in META laden; verlopen records (of zonder datum) gaan meteen weg, en films die niet van jou zijn na LOS_DAGEN. */
export async function loadMetaCache(nu = Date.now()) {
  try {
    const weg = [], alle = await store.tmdbCache.all(), klaar = werk('tmdb-cache inlezen'), houd = vanJou(alle);
    const los = m => houd && nu - m.at > LOS_DAGEN * DAG && !houd.has(String(m.id));
    tel('tmdb-cache records', alle.length);
    for (const m of alle) { if (!m || !m.id) continue; if (verlopen(m, nu) || los(m)) weg.push(m.id); else META.set(m.id, m) }
    klaar(); vulTitels();
    await store.tmdbCache.remove(weg);
  } catch (e) {}
}

/** De 6-maandenregel toepassen: verlopen TMDB-gegevens weg, eigen films en features verversen wat bijna verloopt. Een film zonder
 *  ophaaldatum staat alleen in het geheugen (uit de Top 10 of het vel, die hun eigen datum hebben): die blijft tot je de app afsluit. */
export async function bewaarRonde(nu = Date.now()) {
  let klaar = werk('bewaarronde');
  ruimSleutelsOp(nu);
  const weg = [...META.values()].filter(m => m.at && verlopen(m, nu)).map(m => m.id);
  weg.forEach(id => META.delete(id));
  klaar();
  await store.tmdbCache.remove(weg).catch(() => {});
  klaar = werk('bewaarronde');
  wantAllDocs();
  seinen(rondeL);
  klaar();
}
let laatsteRonde = 0;
/** Bij opstart een bewaarronde, en daarna weer als de app zichtbaar wordt en de vorige meer dan een dag geleden was. */
export function startBewaarRegel() {
  const ronde = () => { laatsteRonde = Date.now(); bewaarRonde() };
  ronde();
  opVoorgrond(() => { if (Date.now() - laatsteRonde > DAG) ronde() });
}

/**
 * De films die op m lijken. Ze staan klein in m zelf (m.recs). Vroeger stonden ze als losse records op het toestel, en las de app bij het openen
 * ruim twaalf keer zoveel records in als je films hebt. Een film die sindsdien niet is ververst heeft alleen de id's (m.rec).
 */
export function aanraders(m) {
  for (const r of m.recs || []) if (!META.has(r.id)) META.set(r.id, { ...r, at: m.at });   // dan heeft ook het filmscherm meteen een titel en een poster
  return (m.rec || []).map(id => META.get(id)).filter(Boolean);
}

/** Zet een los TMDB-resultaat in META als de film er nog niet in staat. Geeft de meta terug. */
export function remember(r) { const m = metaOf(r); if (!META.has(m.id)) META.set(m.id, m); return m; }
