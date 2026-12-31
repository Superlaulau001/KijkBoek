// Beheer (fase 2, blok S6c): meldingen afhandelen, alleen voor beheerders. De app vraagt de server of je beheerder bent
// (alleen om het blok in Instellingen te tonen); open_meldingen en handel_af controleren dat op de server opnieuw, dus
// knoeien met de app geeft niemand toegang. Gegevens via core/gedeeld/moderatie.js; niets op het toestel bewaard.
import { flags } from '../../flags.js';
import { onthoudenAccount } from '../../core/auth/index.js';
import { benIkBeheerder, openMeldingen, handelAf, hefSchorsingOp, moderatieOverzicht, maakZichtbaar } from '../../core/gedeeld/moderatie.js';
import { tmdb } from '../../core/tmdb/client.js';
import { NA_FOUT } from '../melden/logic.js';
import { opOnline } from '../../core/levensloop.js';

const leeg = van => ({ van, beheerder: undefined, beheerderFout: 0, lijst: undefined, fout: null, bezig: null,
  overzicht: undefined, overzichtFout: null, tmdb: new Map(), loopt: {}, nogEens: {} });
let s = leeg(null);
function stand() {
  const acc = onthoudenAccount()?.id ?? null;
  if (s.van !== acc) s = leeg(acc);
  return s;
}

opOnline(() => { if (s.beheerderFout) s.beheerderFout = -Infinity });   // mislukt gevraagd: bij de volgende keer tekenen opnieuw

/**
 * Ben je beheerder? Vraagt het één keer per account (undefined = nog niet bekend); herteken() als het ja is. Ging het
 * vragen mis, dan nog eens als het internet terugkomt of na NA_FOUT.ms (anders bleef het blok weg tot je de app herstart).
 * Ook voor de makers op Ontdek (features/makers), dus of melden aanstaat kijkt beheerBlok (screen.js) zelf na.
 */
export function isBeheerder(herteken) {
  if (!flags.accounts || !onthoudenAccount()) return false;
  const st = stand();
  if (st.beheerderFout && Date.now() - st.beheerderFout >= NA_FOUT.ms) { st.beheerder = undefined; st.beheerderFout = 0 }
  if (st.beheerder === undefined) {
    st.beheerder = null;
    benIkBeheerder().then(r => {
      if (stand() !== st) return;
      if (!r.ok) { st.beheerder = false; st.beheerderFout = Date.now(); return }
      st.beheerder = r.beheerder; if (st.beheerder) herteken();
    });
  }
  return st.beheerder === true;
}

/** → {stand: 'laden' | 'fout' | 'ok', lijst, fout, bezig} */
export function meldingenStand() {
  const st = stand();
  if (st.lijst === undefined) return st.fout ? { stand: 'fout', fout: st.fout } : { stand: 'laden' };
  return { stand: 'ok', lijst: st.lijst, fout: st.fout, bezig: st.bezig };
}

/**
 * Een lijst (opnieuw) ophalen. Wordt hij al opgehaald, dan wacht je daarop mee. vers: daarna toch nog een keer, want dat antwoord kan van vóór
 * je besluit zijn (dan stond het net afgehandelde ding er nog).
 */
function haalOp(veld, fout, haal, herteken, vers) {
  const st = stand();
  if (st.loopt[veld]) { if (vers) st.nogEens[veld] = true; return st.loopt[veld] }
  return st.loopt[veld] = (async () => {
    let r; do { st.nogEens[veld] = false; r = await haal() } while (st.nogEens[veld]);
    st.loopt[veld] = null; if (stand() !== st) return;
    if (r.fout) st[fout] = r.fout; else { st[veld] = r.lijst; st[fout] = null }
    if (veld === 'lijst') for (const [k, v] of st.tmdb) if (v.stand === 'fout') st.tmdb.delete(k);   // mislukte TMDB-reviews opnieuw proberen
    herteken();
  })();
}
/** De open meldingen (opnieuw) ophalen. */
export const laadMeldingen = (herteken, vers) => haalOp('lijst', 'fout', openMeldingen, herteken, vers);
/** Alles opnieuw: bij het openen van het scherm (er kan een mail over een nieuwe melding zijn) en na een besluit. */
export const ververs = herteken => Promise.all([laadMeldingen(herteken, true), laadOverzicht(herteken, true)]);
/** De schorsing opheffen. Bestaat de naam niet (meer) of was die al opgeheven, dan is dat geen 'Afgehandeld'. */
const hefOp = async naam => { const r = await hefSchorsingOp(naam); return r.ok && !r.gelukt ? { fout: 'niet-gevonden' } : r };

/** Is het profiel van deze persoon nog verborgen? Schorsen verbergt het ook, maar opheffen zet het niet terug: of anderen het weer mogen zien, kies je apart. */
const nogVerborgen = naam => [...(stand().lijst || []).filter(m => m.verborgen), ...(stand().overzicht || [])].some(x => x.soort === 'profiel' && x.gebruikersnaam === naam);

const sleutel = m => m.soort + ':' + m.doel;
/** De melding met deze sleutel (soort:doel). */
export const meldingMet = k => (stand().lijst || []).find(m => sleutel(m) === k) || null;
export { sleutel };

/** Na een besluit: knoppen weer aan en de lijsten opnieuw, ook als het ding er niet meer was. vrij = van wie je net de schorsing ophief. */
async function na(st, r, herteken, vrij = null) {
  if (stand() !== st) return r;
  st.bezig = null;
  if (r.fout && r.fout !== 'niet-gevonden') { herteken(); return r }
  await ververs(herteken);
  return r.fout ? r : { ok: true, ...(vrij && nogVerborgen(vrij) && { nogVerborgen: true }) };
}

/**
 * Een besluit over een gemeld ding: 'verbergen' | 'terugzetten' | 'laten' | 'schorsen' | 'opheffen' (schorsing
 * opheffen; de meldingen blijven open). → {ok, nogVerborgen?} (zie nogVerborgen hierboven) of {fout}
 */
export async function besluit(k, wat, herteken) {
  const st = stand(), m = meldingMet(k);
  if (!m || st.bezig) return { fout: 'ongeldig' };
  st.bezig = k; herteken();
  const vrij = wat === 'opheffen' ? m.gebruikersnaam : null, r = wat === 'opheffen' ? await hefOp(vrij) : await handelAf(m.soort, m.doel, wat);
  return na(st, r, herteken, vrij);
}

/** → {stand: 'laden' | 'fout' | 'ok', lijst, fout, bezig}: geschorste accounts en verborgen dingen zonder open meldingen. */
export function overzichtStand() {
  const st = stand();
  if (st.overzicht === undefined) return st.overzichtFout ? { stand: 'fout', fout: st.overzichtFout } : { stand: 'laden' };
  return { stand: 'ok', lijst: st.overzicht, fout: st.overzichtFout, bezig: st.bezig };
}

/** Het overzicht (opnieuw) ophalen. */
export const laadOverzicht = (herteken, vers) => haalOp('overzicht', 'overzichtFout', moderatieOverzicht, herteken, vers);

const okSleutel = o => o.soort + ':' + o.doel;
export { okSleutel };

/** Uit het overzicht: 'opheffen' (een schorsing) of 'terugzetten' (iets verborgens). → {ok, nogVerborgen?} of {fout} */
export async function besluitOverzicht(k, wat, herteken) {
  const st = stand(), o = (st.overzicht || []).find(x => okSleutel(x) === k);
  if (!o || st.bezig) return { fout: 'ongeldig' };
  st.bezig = k; herteken();
  const vrij = wat === 'opheffen' ? o.gebruikersnaam : null, r = wat === 'opheffen' ? await hefOp(vrij) : await maakZichtbaar(o.soort, o.doel);
  return na(st, r, herteken, vrij);
}

// Een gemelde TMDB-review: schrijver en begin van de tekst uit de reviews van de film (dezelfde TMDB-weg en cache als
// het filmscherm). Alleen in het geheugen, niet in de database.
const MAX_PAGINAS = 5, MAX_TEKST = 600;
const platteTekst = s => String(s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
export async function zoekTmdbReview(filmId, id, haal = tmdb) {
  for (let page = 1; page <= MAX_PAGINAS; page++) {
    const j = await haal(`/movie/${filmId}/reviews`, { page });
    const r = (j.results || []).find(x => x.id === id);
    if (r) {
      const a = (r.author_details && (r.author_details.name || r.author_details.username)) || r.author || '';
      const c = platteTekst(r.content);
      return { stand: 'ok', a, c: c.length > MAX_TEKST ? c.slice(0, MAX_TEKST) + '…' : c };
    }
    if (page >= (j.total_pages || 1)) break;
  }
  return { stand: 'weg' };
}

/** → {stand: 'laden' | 'ok' | 'weg' | 'fout', a?, c?}; haalt hem één keer op en roept dan herteken(). */
export function tmdbReviewStand(m, herteken) {
  const st = stand();
  if (m.filmId == null) return { stand: 'weg' };
  if (!st.tmdb.has(m.doel)) {
    st.tmdb.set(m.doel, { stand: 'laden' });
    zoekTmdbReview(m.filmId, m.doel).catch(() => ({ stand: 'fout' })).then(r => {
      if (stand() !== st) return;
      st.tmdb.set(m.doel, r); herteken();
    });
  }
  return st.tmdb.get(m.doel);
}

/** Alleen voor tests en bij uitloggen. */
export function vergeetBeheer() { s = leeg(null) }
