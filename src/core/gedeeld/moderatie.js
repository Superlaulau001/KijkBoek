// Moderatie (fase 2, blok S6): melden, en beheer voor beheerders. Via de serverfuncties van migratie 15 en 16 en de
// Edge Function meldingen-mail. Online-first: niets op het toestel bewaard. De server beslist alles (wat je mag
// melden, wie beheerder is); de app laat alleen zien wat de server zegt.
import { of, veilig as veiligMet } from './rpc.js';

/** Foutsleutels die de server zelf geeft. */
export const VAN_SERVER = new Set(['ongeldig', 'te-lang', 'niet-gevonden', 'jezelf', 'te-veel-vandaag', 'geschorst', 'geen-toegang']);
const veilig = (fn, bron) => veiligMet(fn, VAN_SERVER, bron);

/** De redenen die de server kent, in deze volgorde in beeld. */
export const REDENEN = ['spam', 'haat', 'seksueel', 'geweld', 'anders'];
/** Wat je kunt melden. */
export const SOORTEN = ['review', 'bericht', 'profiel', 'tmdb_review', 'lijst', 'groep'];
export const MAX_TOELICHTING = 500;

/**
 * Iets melden. soort: review (id van de kijkbeurt), bericht (id), profiel (gebruikersnaam), tmdb_review (id + filmId),
 * lijst (id van de lijst, migratie 23), groep (id van de groep: gemeld wordt de naam, migratie 24).
 * → {ok, nieuw} (nieuw false = had je al gemeld) of {fout}
 */
export const meld = ({ soort, doel, reden, toelichting = null, filmId = null }) => veilig(async c => {
  const nieuw = of(await c.rpc('meld', { soort, doel: String(doel ?? ''), reden, toelichting: toelichting || null, film_id: filmId ?? null }));
  return { ok: true, nieuw: nieuw !== false };
});

/** De beheerder een mail laten sturen over nieuwe meldingen (de functie mailt alleen wat nog niet gemaild is). */
export const seinBeheerder = () => veilig(async c => {
  const { error } = await c.functions.invoke('meldingen-mail', { method: 'POST' });
  if (error) throw error;
  return { ok: true };
});

/** Je eigen meldingen, voor 'Mijn gegevens downloaden'. → {ok, meldingen} of {fout} */
export const mijnMeldingen = bron => veilig(async c => ({ ok: true, meldingen: of(await c.rpc('mijn_meldingen')) || [] }), bron);

/**
 * Wat de moderatie over jou bewaart, voor 'Mijn gegevens downloaden' (AVG): je schorsing, wat er van jou verborgen is
 * en meldingen over jouw inhoud (nooit wie meldde). → {ok, moderatie: {geschorst_sinds, verborgen, meldingen_over_jou} | null} of {fout}
 */
export const mijnModeratie = bron => veilig(async c => ({ ok: true, moderatie: of(await c.rpc('mijn_moderatie')) ?? null }), bron);

/** Is mijn account geschorst? → {ok, geschorst} of {fout} */
export const benIkGeschorst = () => veilig(async c => ({ ok: true, geschorst: of(await c.rpc('ben_ik_geschorst')) === true }));

/** Welke van deze TMDB-reviews heeft de beheerder verborgen? Uit een lijst die iedereen mag lezen, ook zonder account (migratie 56). ids: hooguit 100. → {ok, ids: Set} of {fout} */
export const verborgenTmdbReviews = ids => veilig(async c => {
  if (!ids.length) return { ok: true, ids: new Set() };
  return { ok: true, ids: new Set((of(await c.from('tmdb_verborgen').select('review').in('review', ids.slice(0, 100))) || []).map(r => r.review)) };
});

// ---------- beheer (de server controleert elke keer of je beheerder bent) ----------
/** → {ok, beheerder} of {fout} */
export const benIkBeheerder = () => veilig(async c => ({ ok: true, beheerder: of(await c.rpc('ben_ik_beheerder')) === true }));

/** Een rij van open_meldingen → een melding voor het beheerscherm. */
export const naarMelding = r => ({
  soort: r.soort, doel: r.doel, filmId: r.film_id ?? null, gebruikersnaam: r.gebruikersnaam ?? null, aantal: r.aantal ?? 0,
  redenen: r.redenen || [], toelichtingen: r.toelichtingen || [], eerste: Date.parse(r.eerste) || 0,
  verborgen: !!r.verborgen, geschorst: !!r.geschorst, inhoud: r.inhoud ?? null, gemeld: r.gemeld ?? null
});

/** De open meldingen, per ding dat gemeld is (oudste eerst). → {ok, lijst} of {fout} */
export const openMeldingen = () => veilig(async c => ({ ok: true, lijst: (of(await c.rpc('open_meldingen')) || []).map(naarMelding) }));

/** besluit: 'verbergen' | 'terugzetten' | 'laten' | 'schorsen'. → {ok, n} of {fout} */
export const handelAf = (soort, doel, besluit) => veilig(async c => ({ ok: true, n: of(await c.rpc('handel_af', { soort, doel, besluit })) ?? 0 }));

/** Een rij van moderatie_overzicht → {soort ('schorsing' of wat verborgen is), doel, gebruikersnaam, sinds, reden, inhoud, filmId}. */
export const naarOverzicht = r => ({
  soort: r.soort, doel: r.doel, gebruikersnaam: r.gebruikersnaam ?? null, sinds: Date.parse(r.sinds) || 0,
  reden: r.reden ?? null, inhoud: r.inhoud ?? null, filmId: r.film_id ?? null
});

/** Geschorste accounts en verborgen dingen zonder open meldingen (nieuwste eerst). → {ok, lijst} of {fout} */
export const moderatieOverzicht = () => veilig(async c => ({ ok: true, lijst: (of(await c.rpc('moderatie_overzicht')) || []).map(naarOverzicht) }));

/** Iets wat verborgen is weer zichtbaar maken (ook zonder open meldingen). → {ok} of {fout} */
export const maakZichtbaar = (soort, doel) => veilig(async c => { of(await c.rpc('maak_zichtbaar', { soort, doel })); return { ok: true } });

/** → {ok, gelukt} of {fout} */
export const hefSchorsingOp = naam => veilig(async c => ({ ok: true, gelukt: of(await c.rpc('hef_schorsing_op', { naam })) === true }));
