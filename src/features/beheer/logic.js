// Beheer (fase 2, blok S6c): meldingen afhandelen, alleen voor beheerders. De app vraagt de server of je beheerder bent
// (alleen om het blok in Instellingen te tonen); open_meldingen en handel_af controleren dat op de server opnieuw, dus
// knoeien met de app geeft niemand toegang. Gegevens via core/gedeeld/moderatie.js; niets op het toestel bewaard.
import { onthoudenAccount } from '../../core/auth/index.js';
import { benIkBeheerder, openMeldingen, handelAf, hefSchorsingOp, moderatieOverzicht, maakZichtbaar } from '../../core/gedeeld/moderatie.js';
import { tmdb } from '../../core/tmdb/client.js';
import { meldenAan, NA_FOUT } from '../melden/logic.js';
import { opOnline } from '../../core/levensloop.js';

const leeg = van => ({ van, beheerder: undefined, beheerderFout: 0, lijst: undefined, laadt: false, fout: null, bezig: null,
  overzicht: undefined, overzichtLaadt: false, overzichtFout: null, tmdb: new Map() });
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
 */
export function isBeheerder(herteken) {
  if (!meldenAan()) return false;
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

/** De open meldingen (opnieuw) ophalen. */
export async function laadMeldingen(herteken) {
  const st = stand();
  if (st.laadt) return;
  st.laadt = true;
  const r = await openMeldingen();
  if (stand() !== st) return;
  st.laadt = false;
  if (r.fout) st.fout = r.fout; else { st.lijst = r.lijst; st.fout = null }
  for (const [k, v] of st.tmdb) if (v.stand === 'fout') st.tmdb.delete(k);   // mislukte TMDB-reviews opnieuw proberen
  herteken();
}

const sleutel = m => m.soort + ':' + m.doel;
/** De melding met deze sleutel (soort:doel). */
export const meldingMet = k => (stand().lijst || []).find(m => sleutel(m) === k) || null;
export { sleutel };

/**
 * Een besluit over een gemeld ding: 'verbergen' | 'terugzetten' | 'laten' | 'schorsen' | 'opheffen' (schorsing
 * opheffen; de meldingen blijven open). → {ok} of {fout}
 */
export async function besluit(k, wat, herteken) {
  const st = stand(), m = meldingMet(k);
  if (!m || st.bezig) return { fout: 'ongeldig' };
  st.bezig = k; herteken();
  const r = wat === 'opheffen' ? await hefSchorsingOp(m.gebruikersnaam) : await handelAf(m.soort, m.doel, wat);
  if (stand() !== st) return r;
  st.bezig = null;
  if (r.fout) { herteken(); return r }
  await laadMeldingen(herteken);
  return { ok: true };
}

/** → {stand: 'laden' | 'fout' | 'ok', lijst, fout, bezig}: geschorste accounts en verborgen dingen zonder open meldingen. */
export function overzichtStand() {
  const st = stand();
  if (st.overzicht === undefined) return st.overzichtFout ? { stand: 'fout', fout: st.overzichtFout } : { stand: 'laden' };
  return { stand: 'ok', lijst: st.overzicht, fout: st.overzichtFout, bezig: st.bezig };
}

/** Het overzicht (opnieuw) ophalen. */
export async function laadOverzicht(herteken) {
  const st = stand();
  if (st.overzichtLaadt) return;
  st.overzichtLaadt = true;
  const r = await moderatieOverzicht();
  if (stand() !== st) return;
  st.overzichtLaadt = false;
  if (r.fout) st.overzichtFout = r.fout; else { st.overzicht = r.lijst; st.overzichtFout = null }
  herteken();
}

const okSleutel = o => o.soort + ':' + o.doel;
export { okSleutel };

/** Uit het overzicht: 'opheffen' (een schorsing) of 'terugzetten' (iets verborgens). → {ok} of {fout} */
export async function besluitOverzicht(k, wat, herteken) {
  const st = stand(), o = (st.overzicht || []).find(x => okSleutel(x) === k);
  if (!o || st.bezig) return { fout: 'ongeldig' };
  st.bezig = k; herteken();
  const r = wat === 'opheffen' ? await hefSchorsingOp(o.gebruikersnaam) : await maakZichtbaar(o.soort, o.doel);
  if (stand() !== st) return r;
  st.bezig = null;
  if (r.fout) { herteken(); return r }
  await Promise.all([laadOverzicht(herteken), laadMeldingen(herteken)]);
  return { ok: true };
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
