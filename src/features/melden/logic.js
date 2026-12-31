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

/** Welke van deze TMDB-reviews moet weg? Vraagt de server één keer per id, ook voor wie zonder account rondkijkt; herteken() zodra het antwoord er is. */
export function tmdbVerborgen(ids, herteken) {
  const acc = onthoudenAccount()?.id ?? null;
  if (acc !== accountVan) { doorBeheer.clear(); accountVan = acc }
  const weg = new Set(ids.filter(id => isVerborgen(id) || doorBeheer.get(id) === true));
  const vragen = flags.melden && flags.accounts ? ids.filter(id => !doorBeheer.has(id)) : [];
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
/** Ben je geschorst, dan vragen we na zoveel ms of dat nog zo is: heft beheer het op, dan hoort de melding vanzelf te verdwijnen. */
export const NOG_EENS = { ms: 60_000 };
// stand: undefined = nog niet gevraagd, true/false; op = wanneer we het hoorden; fout = wanneer het vragen misging (0 = niet)
const leeg = (van = null) => ({ van, stand: undefined, op: 0, fout: 0, bezig: false });
let geschorst = leeg();
/** Van het account dat nu is ingelogd. */
function vanNu() { const acc = onthoudenAccount()?.id ?? null; if (geschorst.van !== acc) geschorst = leeg(acc); return geschorst }
opOnline(() => { if (geschorst.fout) geschorst.fout = -Infinity });   // bij de volgende keer tekenen opnieuw vragen

/** Is je account geschorst? Vraagt het één keer per account (na een fout, of als het zo is, later nog eens); herteken() als het antwoord iets verandert. */
export function isGeschorst(herteken) {
  if (!meldenAan()) return false;
  const voorbij = (sinds, { ms }) => Date.now() - sinds >= ms, g = vanNu(), was = g.stand === true;
  if (!g.bezig && (g.fout ? voorbij(g.fout, NA_FOUT) : g.stand === undefined || (was && voorbij(g.op, NOG_EENS)))) {
    g.bezig = true;
    benIkGeschorst().then(r => {
      g.bezig = false; if (geschorst !== g) return;
      g.op = Date.now(); g.fout = r.ok ? 0 : g.op;
      if (r.ok) g.stand = r.geschorst; else g.stand ??= false;   // lukte het vragen niet, dan blijft staan wat we al wisten
      if (was !== (g.stand === true)) herteken();
    });
  }
  return was;
}

/** De server weigert iets. Komt dat doordat je account (intussen) geschorst is? Vraagt het meteen na. */
export async function vraagGeschorst() {
  if (!meldenAan()) return false;
  const g = vanNu(), r = await benIkGeschorst(); if (r.ok) Object.assign(g, { stand: r.geschorst, op: Date.now(), fout: 0 });
  return g.stand === true;
}

/** Alleen voor tests. */
export function vergeetMelden() { doorBeheer.clear(); accountVan = null; geschorst = leeg() }
