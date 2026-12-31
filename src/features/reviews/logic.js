// Openbare reviews (fase 2, blok S4, flags.reviews samen met flags.vrienden): de keuze 'Openbare review' / 'Alleen voor
// mij' bij het schrijven, reviews van anderen onder een film, en de eenmalige vraag over je bestaande reviews.
// Een review is de tekst bij een kijkbeurt. Of hij openbaar is, staat in de kijkbeurt zelf (veld openbaar, kolom op de
// server sinds migratie 11) en gaat dus mee met de gewone sync. Reviews van anderen komen online uit core/gedeeld/reviews.js.
import { flags } from '../../flags.js';
import { onthoudenAccount } from '../../core/auth/index.js';
import { store } from '../../core/store/index.js';
import { bekendProfiel, laadProfiel, zetProfiel } from '../../core/gedeeld/profiel.js';
import { haalReviews, PER_PAGINA } from '../../core/gedeeld/reviews.js';
import { wachtend } from '../../core/gedeeld/wachtend.js';

/** Openbare reviews aan? (beide vlaggen, accounts en ingelogd) */
export const reviewsAan = () => !!(flags.reviews && flags.vrienden && flags.accounts && onthoudenAccount());
/** Heb je een profiel (nodig voor een openbare review)? false als het nog niet is opgehaald. */
export const heeftProfiel = () => !!bekendProfiel();
/** Weet de app al of je een profiel hebt? */
export const profielBekend = () => bekendProfiel() !== undefined;

const OPNIEUW_MS = 60_000;
let profielLaadt = false, profielOp = 0;
const profielWacht = wachtend();
/** Je profiel op de achtergrond ophalen als het nog niet bekend is (na een fout hooguit eens per minuut). */
export function zorgVoorProfiel(klaar) {
  if (!reviewsAan() || profielBekend()) return;
  if (profielLaadt) { profielWacht.erbij(klaar); return }
  if (Date.now() - profielOp < OPNIEUW_MS) return;
  profielLaadt = true; profielOp = Date.now(); profielWacht.erbij(klaar);
  laadProfiel().then(r => { profielLaadt = false; if (r.fout) profielWacht.leeg(); else profielWacht.klaar() });
}

// ---------- de keuze bij het schrijven ----------
/**
 * De keuze bij een kijkbeurt die al bestaat: een review met tekst is openbaar of privé (alles wat niet openbaar is, is
 * privé, ook oude reviews). Zonder tekst: undefined, dan geldt de standaard als je gaat schrijven.
 */
export const keuzeVan = l => (l && typeof l.rev === 'string' && l.rev.trim() ? l.openbaar === true : undefined);

/**
 * Wat het scherm toont: openbaar alleen als je een profiel hebt. c = staat van het filmscherm (c.openbaar). Weet de app nog niet of je een profiel
 * hebt (gestart zonder internet), dan blijft een openbare review openbaar: anders verdween hij bij iedereen als je alleen je cijfer aanpaste.
 */
export const toonOpenbaar = c => (profielBekend() ? heeftProfiel() && (c.openbaar === undefined ? true : !!c.openbaar) : c.openbaar === true);

/**
 * Wat er bij het bewaren in de kijkbeurt komt: {openbaar, openbaarGekozen} of {} (reviews uit of geen tekst).
 * openbaarGekozen: deze review heeft een eigen keuze, dus de eenmalige vraag laat hem met rust. Pas je een oude review aan zonder op openbaar of privé te
 * tikken (c.gekozen), dan is dat geen keuze: de vraag gaat er straks nog over.
 */
export function keuzeVelden(c) {
  if (!reviewsAan() || !String(c.rev || '').trim() || (oud(c.log) && !c.openbaar && !c.gekozen)) return {};
  if (!profielBekend() && c.openbaar === undefined) return { openbaar: false };   // je kon nog niet kiezen: voorlopig privé, en de vraag komt later nog
  return { openbaar: toonOpenbaar(c), openbaarGekozen: true };
}

/** Kun je nu openbaar kiezen? → 'ja' | 'geen-profiel' | een foutsoort (offline, server...) */
export async function kanOpenbaar() {
  if (!profielBekend()) { const r = await laadProfiel(); if (r.fout) return r.fout }
  return heeftProfiel() ? 'ja' : 'geen-profiel';
}

// ---------- reviews van anderen onder een film ----------
export const VERS_MS = 120_000;
/** Van vrienden de nieuwste zoveel (één pagina); van anderen per PER_PAGINA. */
export const VRIENDEN_MAX = 50;
let onder = new Map();   // `${account}:${filmKey}` → {op, vrienden: deel, anderen: deel}
const sleutel = filmKey => `${onthoudenAccount()?.id || ''}:${filmKey}`;
const deel = () => ({ items: [], meer: true, laadt: false, fout: null, geladen: false, wacht: wachtend() });
const isTmdbKey = k => /^m[0-9]{1,9}$/.test(String(k || ''));

function laadDeel(st, filmKey, vrienden, klaar) {
  if (st.geladen && !st.meer) return;
  st.wacht.erbij(klaar); if (st.laadt) return;
  st.laadt = true; st.fout = null;
  const aantal = vrienden ? VRIENDEN_MAX : PER_PAGINA;
  haalReviews(filmKey, { vrienden, na: st.items[st.items.length - 1] || null, aantal }).then(r => {
    st.laadt = false; st.geladen = true;
    if (r.fout) st.fout = r.fout;
    else {
      const al = new Set(st.items.map(x => x.id));
      st.items.push(...r.reviews.filter(x => !al.has(x.id)));
      st.meer = !vrienden && r.meer;
    }
    st.wacht.klaar();
  });
}

/** Wat ouder is dan VERS_MS opnieuw ophalen. naFout: ook als het de vorige keer niet lukte (alleen als jij de reviews zelf opent, niet bij elke tekening). */
export function verversOnder(filmKey, { naFout = false } = {}) {
  const s = onder.get(sleutel(filmKey)); if (!s || s.vrienden.laadt || s.anderen.laadt) return;
  if (Date.now() - s.op > VERS_MS || (naFout && (s.vrienden.fout || s.anderen.fout))) onder.delete(sleutel(filmKey));
}

/**
 * Reviews van anderen onder een film (start het ophalen als dat nog moet). null als het niet kan (uit, eigen film).
 * → {vrienden: [...], anderen: [...], laadt, fout, meer, laadtMeer}. fout 'niet-beschikbaar' telt niet als fout.
 */
export function onderFilm(filmKey, klaar) {
  if (!reviewsAan() || !isTmdbKey(filmKey)) return null;
  let s = onder.get(sleutel(filmKey));
  if (!s) { s = { op: Date.now(), vrienden: deel(), anderen: deel() }; onder.set(sleutel(filmKey), s) }
  if (!s.vrienden.geladen) laadDeel(s.vrienden, filmKey, true, klaar);
  if (!s.anderen.geladen) laadDeel(s.anderen, filmKey, false, klaar);
  const echteFout = f => f && f !== 'niet-beschikbaar' ? f : null;
  return {
    vrienden: s.vrienden.items, anderen: s.anderen.items,
    laadt: !s.vrienden.geladen || !s.anderen.geladen,
    fout: echteFout(s.anderen.fout) || echteFout(s.vrienden.fout),
    meer: s.anderen.geladen && s.anderen.meer && (!s.anderen.fout || s.anderen.items.length > 0), laadtMeer: s.anderen.geladen && s.anderen.laadt
  };
}

/** Alleen wat je vrienden openbaar schreven, voor het filmscherm zelf. Deelt wat onderFilm al ophaalde. */
export function vriendenOnder(filmKey, klaar) {
  if (!reviewsAan() || !isTmdbKey(filmKey)) return [];
  verversOnder(filmKey);
  let s = onder.get(sleutel(filmKey));
  if (!s) { s = { op: Date.now(), vrienden: deel(), anderen: deel() }; onder.set(sleutel(filmKey), s) }
  if (!s.vrienden.geladen) laadDeel(s.vrienden, filmKey, true, klaar);
  return s.vrienden.items;
}

/** Na blokkeren of een nieuwe vriend: wat er onder films staat opnieuw ophalen. */
export function vergeetOnder() { onder = new Map() }
/** Het internet is terug: wat niet lukte opnieuw. → was er iets? */
export function vergeetMislukt() { const was = onder.size; for (const [k, s] of onder) if (s.vrienden.fout || s.anderen.fout) onder.delete(k); return onder.size < was }

/** De volgende pagina reviews van anderen. */
export function meerOnderFilm(filmKey, klaar) {
  const s = onder.get(sleutel(filmKey)); if (s) laadDeel(s.anderen, filmKey, false, klaar);
}

// ---------- de eenmalige vraag over je bestaande reviews ----------
/** Een review van vóór de keuze: tekst, niet openbaar en nooit zelf gekozen. */
const oud = l => !!(l && typeof l.rev === 'string' && l.rev.trim() && l.openbaar !== true && !l.openbaarGekozen);
/** Hoeveel bestaande reviews de vraag zou raken. */
export const aantalOudeReviews = () => store.films.all().reduce((n, d) => n + (d.logs || []).filter(oud).length, 0);
/** Moet de vraag nog gesteld worden? (reviews aan, profiel, nog niet gevraagd, en er zijn oude reviews) */
export function vraagNodig() {
  const p = bekendProfiel();
  return reviewsAan() && !!p && !p.reviews_gevraagd && aantalOudeReviews() > 0;
}

/**
 * Antwoord op de vraag. ja: al je oude reviews openbaar (via de gewone sync). Daarna staat reviews_gevraagd in je
 * profiel, zodat de vraag ook op een ander toestel niet terugkomt. → {ok, n} of {fout}
 */
let vraagLoopt = false;
/** Is er net een antwoord onderweg? (de kaart zet dan haar knoppen uit) */
export const vraagBezig = () => vraagLoopt;
export async function beantwoordVraag(ja) {
  if (vraagLoopt) return { fout: 'bezig' };
  vraagLoopt = true;
  try { return await beantwoord(ja) } finally { vraagLoopt = false }
}
async function beantwoord(ja) {
  let n = 0;
  if (ja) {
    const docs = store.films.all().filter(d => (d.logs || []).some(oud)).map(d => {
      const kopie = JSON.parse(JSON.stringify(d));
      for (const l of kopie.logs) if (oud(l)) { l.openbaar = true; l.openbaarGekozen = true; n++ }
      return kopie;
    });
    try { if (docs.length) await store.films.putMany(docs) } catch (e) { return { fout: 'opslaan' } }
  }
  const r = await zetProfiel({ reviews_gevraagd: true });
  // Bij 'ja' zijn je reviews hierboven al openbaar gezet. Dan geen 'Dat lukte niet': je zou denken dat ze privé bleven.
  return r.fout && !ja ? { fout: r.fout } : { ok: true, n };
}

/** Alleen voor tests. */
export function vergeetAlles() { onder = new Map(); profielLaadt = false; profielOp = 0; profielWacht.leeg(); vraagLoopt = false }
