// Persoon: favoriete makers (hartje) en de films van een regisseur of acteur.
// Mensen geef je geen cijfer: met een hartje zet je ze bij je favoriete makers in je profiel.
import { store } from '../../core/store/index.js';
import { S, built, render } from '../../core/shell.js';
import { zodraLos } from '../../core/vinger.js';
import { T, tmdb } from '../../core/tmdb/client.js';
import { META, keyBad, onBewaarRonde } from '../../core/tmdb/meta.js';
import { makersTeVerversen } from './makers.js';
import { metaOf } from '../../core/tmdb/map.js';
import { toast } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';

/** Favoriete makers, nieuwste eerst: [{id, name, ph, at, opgehaald}] (naam en foto komen van TMDB; opgehaald = datum daarvan) (uit de store, dus ook leeg na 'Alles wissen'). */
export const likes = () => { const v = store.prefs.get('mensen', []); return Array.isArray(v) ? v : [] };
const saveLikes = L => { store.prefs.set('mensen', L).catch(() => toast(t('ui.opslaanMislukt'))) };
export const isLiked = id => likes().some(x => x.id === id);
/** Hartje aan/uit voor desc {id, name, ph}. Geeft true als hij nu favoriet is. */
export function likeToggle(desc) {
  const L = [...likes()], i = L.findIndex(x => x.id === desc.id);
  if (i >= 0) L.splice(i, 1); else L.unshift({ id: desc.id, name: desc.name, ph: desc.ph || '', at: Date.now() });
  saveLikes(L); built.profiel = -1; return i < 0;
}
/** Makers uit een backup toevoegen (bestaande blijven staan). */
export function mergeLikes(arr) {
  if (!Array.isArray(arr)) return;
  const L = [...likes()];
  arr.forEach(p => { if (p && Number.isFinite(p.id) && p.name && !L.some(x => x.id === p.id)) L.push({ id: p.id, name: String(p.name).slice(0, 200), ph: String(p.ph || ''), at: p.at || 0 }) });
  saveLikes(L);
}

/** Jouw gelogde films met deze persoon, hoogste cijfer eerst: [{d, role, naam}] (naam: role is de naam van een rol). Van een film kennen we alleen de regie en de
 *  eerste tien namen (tmdb/map.js); een kleine rol, en wie schreef of produceerde, weten we pas als de filmografie er is (loadCredits). */
export function myFilmsWith(pid) {
  const out = [], werk = PCRED.get(pid)?.alle;
  for (const d of S.docs.values()) {
    if (d.custom) continue; const m = META.get(d.id), dr = m?.full && m.dir.find(p => p[0] === pid), ca = m?.full && m.cast.find(p => p[0] === pid), w = werk?.get(d.id);
    if (dr || ca) out.push({ d, role: dr ? t('film.regie') : (ca[2] || t('film.acteur')), naam: !dr && !!ca[2] }); else if (w) out.push({ ...w, d });
  }
  return out.sort((a, b) => !!a.bij - !!b.bij || (b.d.rating || 0) - (a.d.rating || 0));
}

/** Zoek iets over deze persoon in de films die we al kennen: uit de regie (veld r) of de cast (veld c). '' als het nergens staat. */
function uitFilms(pid, r, c) {
  for (const m of META.values()) {
    if (!m.full) continue;
    const v = m.dir.find(x => x[0] === pid)?.[r] || m.cast.find(x => x[0] === pid)?.[c]; if (v) return v;
  }
  return '';
}
/** Pasfoto uit films die we al kennen, anders die bij je favoriete makers ('' als onbekend). */
export const photoOf = pid => uitFilms(pid, 2, 3) || likes().find(x => x.id === pid)?.ph || '';
/** De naam bij een id ('' als onbekend: dan haalt laadNaam hem op). */
export const naamVan = pid => likes().find(x => x.id === pid)?.name || uitFilms(pid, 1, 1);
/** Naam en foto bij TMDB halen voor een scherm dat via een link openging. klaar() als er iets te tekenen is. */
export async function laadNaam(desc, klaar) {
  if (!T.key || T.bad) return;
  try { const j = await tmdb('/person/' + desc.id, {}); desc.name = j.name || ''; desc.ph ||= j.profile_path || '' }
  catch (e) { if (e.auth) return keyBad(); if (e.tijdelijk || e.uit) return; desc.onbekend = true }   // tijdelijk: later opnieuw openen kan altijd
  klaar();
}

// alle films van deze persoon (TMDB), per persoon één keer per sessie: {alle: Map(id → {role, naam, bij}), lijst: [{id, role, naam}]}
const PCRED = new Map(), mislukt = new Set(), bezigMet = new Set();
/** Wat iemand achter de schermen deed en we ook laten zien. bij = komt na de films die hij regisseerde of waar hij in speelt: anders staat de pagina van een
 *  bekende regisseur vol met films waar hij alleen geld in stak. */
const ACHTER = { Writing: 'persoon.schrijver', Production: 'persoon.productie' };
/** De bekende films, [{id, role, naam}], of undefined als nog niet geladen. */
export const credits = pid => PCRED.get(pid)?.lijst;
export const canLoad = () => !!T.key && !T.bad;
/** Lukte het laden niet (storing of geen internet)? Dan een melding met 'Opnieuw'; de volgende keer openen probeert het ook. */
export const creditsMislukt = pid => mislukt.has(pid);
export const showPhoto = () => !!T.key;
/** Laad de filmografie; roept done() aan als er iets veranderd is. */
export function loadCredits(pid, done) {
  if (!canLoad() || PCRED.has(pid) || bezigMet.has(pid)) return;
  if (!navigator.onLine) { mislukt.add(pid); return done() }
  bezigMet.add(pid); if (mislukt.delete(pid)) done();   // de melding weg, 'laden' ervoor in de plaats
  tmdb('/person/' + pid + '/movie_credits', {}).then(j => {
    const alle = new Map(), films = new Map(), zet = (l, rol) => (l || []).forEach(c => { const r = !c.adult && !alle.has(c.id) && rol(c); if (r) { alle.set(c.id, r); films.set(c.id, c) } });
    zet(j.crew, c => c.job === 'Director' && { role: t('film.regie') });
    zet(j.cast, c => ({ role: c.character || t('film.acteur'), naam: !!c.character }));
    for (const soort in ACHTER) zet(j.crew, c => c.department === soort && { role: t(ACHTER[soort]), bij: true });
    const lijst = [...films.values()].filter(c => c.release_date && (c.vote_count || 0) > 20).map(c => [c, { id: c.id, ...alle.get(c.id) }])
      .sort(([a, x], [b, y]) => !!x.bij - !!y.bij || (b.popularity || 0) - (a.popularity || 0));
    lijst.forEach(([c]) => { if (!META.has(c.id)) META.set(c.id, metaOf(c)) });
    PCRED.set(pid, { alle, lijst: lijst.map(([, x]) => x) });
  }).catch(e => { mislukt.add(pid); if (e.auth) keyBad() }).finally(() => { bezigMet.delete(pid); done() });
}

/* --- 6-maandenregel (core/tmdb/bewaar.js): naam en foto van je favoriete makers komen van TMDB --- */
let bezig = false;
const PER_KEER = 20;   // samen in één aanroep naar de server (core/tmdb/bundel.js)
/** Naam en foto verversen bij TMDB, in groepjes: na elk groepje bewaren en laten zien. Stopt als er even niets meer binnenkomt. */
export async function ververMakers() {
  if (bezig || !T.key || T.bad || !navigator.onLine) return;
  bezig = true; const gehad = new Set();
  try {
    for (;;) {
      const groep = makersTeVerversen(likes()).filter(p => !gehad.has(p.id)).slice(0, PER_KEER), vers = new Map(); let mis = 0;
      groep.forEach(p => gehad.add(p.id));
      await Promise.all(groep.map(p => tmdb('/person/' + p.id, {}).then(j => { vers.set(p.id, { name: j.name || p.name, ph: j.profile_path || '', opgehaald: Date.now() }) },
        e => { if (e.auth) keyBad(); if (e.tijdelijk) mis++ })));
      if (vers.size) { saveLikes(likes().map(p => vers.has(p.id) ? { ...p, ...vers.get(p.id) } : p)); built.profiel = -1; if (S.tab === 'profiel') zodraLos(tekenProfiel) }
      if (T.bad || mis === groep.length) break;   // storing, of niets meer te doen (een lege groep)
    }
  } finally { bezig = false }
}
const tekenProfiel = () => render(false);
onBewaarRonde(() => { ververMakers() });
// Van een ander toestel komen alleen de nummers mee (de server bewaart geen namen van TMDB): dan meteen ophalen, niet pas bij de volgende start.
store.subscribe(e => { if (e.type === 'sync' && !e.tabblad && likes().some(p => !p.name)) ververMakers() });
