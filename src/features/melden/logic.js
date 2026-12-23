// Melden (fase 2, blok S6b): een review, bericht, profiel of TMDB-review melden, TMDB-reviews verbergen, en weten of
// je account geschorst is. Gegevens via core/gedeeld/moderatie.js (server) en core/moderatie (op het toestel).
import { flags } from '../../flags.js';
import { onthoudenAccount } from '../../core/auth/index.js';
import { meld, seinBeheerder, benIkGeschorst, verborgenTmdbReviews, REDENEN, MAX_TOELICHTING } from '../../core/gedeeld/moderatie.js';
import { isVerborgen, verberg } from '../../core/moderatie/verborgen.js';
import { opOnline } from '../../core/levensloop.js';

export { REDENEN, MAX_TOELICHTING };

/** Melden staat aan (vlag, en je bent ingelogd: melden gaat altijd via je account). */
export const meldenAan = () => !!(flags.melden && flags.accounts && onthoudenAccount());

/** Toelichting klaarmaken: spaties eromheen weg, leeg = geen. Een tab en ander onzichtbaars (geplakt) wordt een spatie: de server weigert die. → {tekst} of {fout: 'te-lang'} */
export function controleerToelichting(t) {
  const s = String(t ?? '').replace(/\r\n?/g, '\n').replace(/[\x00-\x09\x0b-\x1f\x7f]/g, ' ').trim();
  if (Array.from(s).length > MAX_TOELICHTING) return { fout: 'te-lang' };
  return { tekst: s || null };
}

/**
 * Melding versturen. Gelukt: de beheerder krijgt een seintje (mail), op de achtergrond; mislukt dat, dan gaat de mail
 * mee met de volgende melding. → {ok, nieuw} of {fout}
 */
export async function verstuurMelding({ soort, doel, filmId = null, reden, toelichting }) {
  if (!meldenAan()) return { fout: 'niet-beschikbaar' };
  if (!REDENEN.includes(reden)) return { fout: 'kies-reden' };
  const c = controleerToelichting(toelichting);
  if (c.fout) return c;
  const r = await meld({ soort, doel, reden, toelichting: c.tekst, filmId });
  if (r.ok && r.nieuw) seinBeheerder();
  return r;
}

// ---------- TMDB-reviews: verborgen door jou (op het toestel) of door de beheerder (server) ----------
const doorBeheer = new Map();   // review-id → true/false (per sessie; de lijst is klein en verandert zelden)
let accountVan = null;

/** Welke van deze TMDB-reviews moet weg? Vraagt de server één keer per id; herteken() zodra het antwoord er is. */
export function tmdbVerborgen(ids, herteken) {
  const acc = onthoudenAccount()?.id ?? null;
  if (acc !== accountVan) { doorBeheer.clear(); accountVan = acc }
  const weg = new Set(ids.filter(id => isVerborgen(id) || doorBeheer.get(id) === true));
  const vragen = meldenAan() ? ids.filter(id => !doorBeheer.has(id)) : [];
  if (vragen.length) {
    vragen.forEach(id => doorBeheer.set(id, false));   // niet twee keer vragen
    verborgenTmdbReviews(vragen).then(r => {
      if (!r.ok) { vragen.forEach(id => doorBeheer.delete(id)); return }
      if (!r.ids.size) return;
      r.ids.forEach(id => doorBeheer.set(id, true));
      herteken();
    });
  }
  return weg;
}

/** Een TMDB-review verbergen, alleen voor jou. */
export const verbergTmdb = id => verberg(id);

// ---------- geschorst ----------
/** Ging het vragen mis (offline, server even weg), dan vragen we het opnieuw: zodra het internet terug is, of na zoveel ms. */
export const NA_FOUT = { ms: 60_000 };
// stand: undefined = nog niet gevraagd, null = bezig, true/false; fout = wanneer het vragen misging (0 = niet)
let geschorst = { van: null, stand: undefined, fout: 0 };
opOnline(() => { if (geschorst.fout) geschorst.fout = -Infinity });   // bij de volgende keer tekenen opnieuw vragen

/** Is je account geschorst? Vraagt het één keer per account (na een fout later nog eens); herteken() als het antwoord ja is. */
export function isGeschorst(herteken) {
  if (!meldenAan()) return false;
  const acc = onthoudenAccount()?.id ?? null;
  if (geschorst.van !== acc) geschorst = { van: acc, stand: undefined, fout: 0 };
  if (geschorst.fout && Date.now() - geschorst.fout >= NA_FOUT.ms) { geschorst.stand = undefined; geschorst.fout = 0 }
  if (geschorst.stand === undefined) {
    const mijn = geschorst; mijn.stand = null;
    benIkGeschorst().then(r => {
      if (geschorst !== mijn) return;
      if (!r.ok) { mijn.stand = false; mijn.fout = Date.now(); return }
      mijn.stand = r.geschorst; if (mijn.stand) herteken();
    });
  }
  return geschorst.stand === true;
}

/** Alleen voor tests. */
export function vergeetMelden() { doorBeheer.clear(); accountVan = null; geschorst = { van: null, stand: undefined, fout: 0 } }
