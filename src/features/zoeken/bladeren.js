// Films bij een filter (bladeren in Zoeken), steeds PER_KEER erbij.
// - TMDB geeft 20 films per pagina, wij laten er 21 zien (hele rijen van drie; op een groot scherm 24): wat overblijft ligt klaar voor de volgende keer.
// - Wat al binnen is staat er meteen; wat nog onderweg is krijgt een plaatshouder.
// - Nieuw filter: de vorige films blijven gedimd staan (oud) tot de nieuwe er zijn, dan geen leeg scherm.
// - Mislukt een pagina, dan blijft staan wat er stond. Scroll je na OPNIEUW_NA weer, dan gaat het vanzelf verder.
// Alleen in het geheugen (weg bij afsluiten), dus de 6-maandenregel speelt niet; de films zelf gaan via META zoals altijd.
import { T, tmdb } from '../../core/tmdb/client.js';
import { META, keyBad } from '../../core/tmdb/meta.js';
import { metaOf } from '../../core/tmdb/map.js';
import { isGroot, kolommen } from '../../core/groot.js';

export const PER_KEER = 21;        // zeven rijen van drie
export const perKeer = () => (isGroot() ? 24 : PER_KEER);   // hele rijen van vier, zes of acht
export const MAX_PAGINAS = 40;     // hooguit 40 pagina's van TMDB per filter (bij 'lijkt op' 5)
export const OPNIEUW_NA = 3000;    // ms

/** key: het filter; items: alles wat binnen is; toon: zoveel daarvan laten we zien; page en total: pagina's van TMDB; err: sleutel van de melding. */
export const BR = { key: '', items: [], toon: PER_KEER, page: 0, total: 1, busy: false, err: '', oud: false };
let beurt = 0, rustTot = 0;        // beurt: een antwoord dat bij een vorig filter hoort, telt niet meer

/** Kan er nog meer bij dan je nu ziet? */
export const brMeer = () => BR.page < BR.total || BR.items.length > BR.toon;
/** De films die je ziet. Ging het mis en komt er nog meer, dan alleen hele rijen: geen lege plek midden in de lijst. */
export function brFilms() {
  const n = Math.min(BR.toon, BR.items.length);
  return BR.items.slice(0, BR.err && BR.page < BR.total ? n - n % kolommen() : n);
}
/** Zoveel films zijn nog onderweg: die krijgen een plaatshouder. */
export const brOnderweg = () => (BR.busy && !BR.oud ? Math.max(0, BR.toon - BR.items.length) : 0);
/** Mag er vanzelf meer bij (je bent bijna onderaan)? Na een fout pas na een korte rust, anders vraagt elke beweging het opnieuw. */
export const magVanzelf = () => !BR.busy && brMeer() && Date.now() >= rustTot;

/** Geen filter meer: alles vergeten, ook wat nog onderweg is. */
export function wisFilms() { beurt++; Object.assign(BR, { key: '', items: [], busy: false, err: '', oud: false }) }

/** Eén pagina bij de opdracht q (query.js): {films, paginas}. Een filmreeks komt in één keer, op datum. */
async function haal(q, pagina) {
  if (q.mode === 'coll') { const j = await tmdb('/collection/' + q.id, {}); return { films: (j.parts || []).slice().sort((a, b) => (a.release_date || '9999').localeCompare(b.release_date || '9999')), paginas: 1 } }
  if (q.mode === 'like') { const j = await tmdb('/movie/' + q.id + '/recommendations', { page: pagina }); return { films: (j.results || []).filter(r => !r.adult), paginas: Math.min(j.total_pages || 1, 5) } }
  const j = await tmdb('/discover/movie', { ...q.p, page: pagina });
  return { films: (j.results || []).filter(r => !q.alleen || q.alleen.has(r.id)), paginas: Math.min(j.total_pages || 1, MAX_PAGINAS) };
}

function voegToe(films) {
  if (!BR.page) Object.assign(BR, { items: [], oud: false });
  const er = new Set(BR.items.map(x => x.id));   // een film kan op twee pagina's staan (de volgorde bij TMDB schuift)
  for (const r of films) {
    if (!META.has(r.id)) META.set(r.id, metaOf(r));
    if (!er.has(r.id)) { er.add(r.id); BR.items.push({ id: r.id, t: r.title || r.original_title || '', d: r.release_date || '', p: r.poster_path || '' }) }
  }
}

/**
 * Films ophalen bij filter `key`; maakQuery() geeft de opdracht voor TMDB. meer=false: opnieuw beginnen; meer=true: er PER_KEER
 * bij, of verder waar het misging. done(klaar) na elke wijziging; klaar = er kwam iets binnen, of het lukte niet.
 */
export async function laadFilms(key, maakQuery, meer, done) {
  if (!meer) { beurt++; Object.assign(BR, { key, toon: perKeer(), page: 0, total: 1, busy: false, err: '', oud: BR.items.length > 0 }) }
  if (BR.busy || !T.key || !brMeer()) return;
  if (meer && BR.items.length >= BR.toon) BR.toon = (Math.floor(BR.toon / perKeer()) + 1) * perKeer();   // ontbrak er nog iets van de vorige keer, dan eerst dat
  const mijn = beurt, genoeg = () => (BR.page > 0 && BR.items.length >= BR.toon) || BR.page >= BR.total;
  const mis = err => { rustTot = Date.now() + OPNIEUW_NA; Object.assign(BR, { busy: false, err }, BR.page ? {} : { items: [], oud: false }); done(true) };
  BR.err = ''; rustTot = 0;
  if (genoeg()) return done(true);                               // lag al klaar
  if (navigator.onLine === false) return mis('zoeken.internetNodig');
  BR.busy = true; done();                                        // meteen tekenen: plaatshouders, of de gedimde vorige films
  try {
    const q = await maakQuery(); if (mijn !== beurt) return;
    if (!BR.page && q.mode !== 'coll') haal(q, 2).catch(() => {});   // ook nodig voor de eerste 21: samen met pagina 1 in één bundel
    while (!genoeg()) {
      const r = await haal(q, BR.page + 1); if (mijn !== beurt) return;
      voegToe(r.films); BR.page++; BR.total = r.paginas;
      // valt er veel af (iemand die vooral produceert), dan de volgende pagina's samen in één bundel in plaats van na elkaar
      if (q.alleen && BR.page === 1 && BR.items.length * 2 < BR.toon) for (let n = 3; n <= Math.min(BR.total, 8); n++) haal(q, n).catch(() => {});
      if (!genoeg()) done(true);
    }
    BR.busy = false; done(true);
  } catch (e) {
    if (e.auth) keyBad();
    if (mijn === beurt) mis(e.auth ? 'zoeken.sleutelWerktNiet' : 'zoeken.ladenMislukt');
  }
}
