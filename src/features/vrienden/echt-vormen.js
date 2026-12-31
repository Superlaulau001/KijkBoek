// Van de rijen van de server (zoals core/gedeeld en de logica ze bewaren) naar de vormen van vrienden-vormen.md. Puur omzetten:
// ophalen en onthouden doen echt-logic, activiteit-logic, profielvan-logic en chat/logic; bij elkaar brengen doet echt-bron.js.
// Persoon.id is de gebruikersnaam: een account-id geeft de server nooit.
import { t } from '../../core/i18n/index.js';
import { META, want } from '../../core/tmdb/meta.js';
import { docOf } from '../../core/films.js';
import { iso } from '../../core/format.js';
import { ikPersoon, JIJ } from './ik.js';

/** Id van iemand die zijn account verwijderde: daar valt niets te openen. Een gebruikersnaam kan dit niet zijn (zie ik.js). */
export const WEG = ':weg';
/** Een zelf toegevoegde film heeft een id vanaf hier; die bestaat alleen bij die persoon. */
const EIGEN_VANAF = 1e11;

/** Titel van een TMDB-film (vraagt hem op als hij er nog niet is). */
export function titelVan(id) { want(id, false); return META.get(id)?.t || docOf(id)?.t || '' }

/** p = {gebruikersnaam, weergavenaam, status}; status = 'vrienden' | 'verstuurd' | 'binnen' | null (geen relatie). */
export function persoonVan({ gebruikersnaam, weergavenaam, status = null, zonderNaam = 'chat.verwijderdAccount' }) {
  if (!gebruikersnaam) return { id: WEG, naam: t(zonderNaam), gebruikersnaam: '', vriend: false, prive: false, status: null };
  return { id: gebruikersnaam, naam: weergavenaam || gebruikersnaam, gebruikersnaam, vriend: status === 'vrienden', prive: false, status };
}

const SOORT = { kijkbeurt: 'gezien', kijklijst: 'wilZien', lijst: 'lijst' };
/** Kan deze versie van de app dit item laten zien? Een nieuwere versie kan er soorten bij hebben: die slaan we over. */
export const kent = a => a.soort in SOORT;
/** a = een item van activiteit-logic (naarItem). moment = wanneer hij het invulde (de volgorde), gezienOp = wanneer hij keek (wat er staat). */
export const activiteitVan = a => ({
  id: a.id, soort: SOORT[a.soort] || a.soort, wie: persoonVan({ ...a, status: 'vrienden' }), moment: a.moment, gezienOp: a.soort === 'kijkbeurt' ? opDag(a.d, a.moment) : a.moment,
  filmId: a.filmId, custom: a.custom,
  titel: a.custom ? a.t : a.filmId ? titelVan(a.filmId) : '', r: a.r, citaat: a.rev,
  lijst: a.soort === 'lijst' ? lijstMet(a.id, a.lijstNaam, a.lijstAantal, a.lijstItems || []) : null
});

/** Een review van een vriend onder een film (reviews_van_film) → Activiteit. */
export const reviewVan = (r, filmId) => ({
  id: r.id, soort: 'gezien', wie: persoonVan({ ...r, status: 'vrienden' }), moment: Date.parse(r.created_at) || 0, filmId, custom: false, titel: titelVan(filmId),
  r: r.r ?? null, citaat: r.rev || '', lijst: null
});

/** De films van een filmlijst (items [{id, t}]) → [{id, custom, titel}]. Een item zonder film (kapot opgeslagen) telt niet mee. */
export const lijstFilms = items => (Array.isArray(items) ? items : []).filter(i => i && i.id != null).map(i => ({ id: Number(i.id), custom: Number(i.id) >= EIGEN_VANAF, titel: i.t || '' }));
/** Zoveel films van een lijst geeft de server mee in Activiteiten. Verder kijkt het affiche nergens, ook niet waar we alle films kennen: anders kreeg een lijst per scherm een ander beeld. */
const VOORAAN = 4;
/** → Lijst. items = de films die we ervan kennen; films = waar het affiche zijn beeld uit kiest: van de eerste vier alleen wat iedereen kan openen. */
const lijstMet = (id, naam, aantal, items) => ({ id, naam, aantal, films: items.slice(0, VOORAAN).filter(f => !f.custom).map(f => f.id), items });
/** L = een rij van lijsten_van: daar staan alle films in, met wanneer hij ze toevoegde (at) en de volgorde die hij koos (volg, zie lijst-logic.js). */
export function lijstVorm(L) {
  const at = new Map((L.items || []).map(i => [Number(i?.id), i?.at || 0])), items = lijstFilms(L.items).map(f => ({ ...f, at: at.get(f.id) }));
  return { ...lijstMet(L.id, L.name, items.length, items), volg: L.volg || null };
}

/** Een kijkdag en het moment van invullen samen: op die dag zelf ingevuld = dat moment, anders het midden van die dag. */
const opDag = (d, at) => (!d ? at || 0 : at && iso(new Date(at)) === d ? at : Date.parse(d + 'T12:00:00'));
/** docs = de filmrecords van een ander (naarDoc) → zijn geziene films [{id, custom, titel, r, moment, citaat}]. moment 0 = zonder datum. */
export const gezienVan = docs => docs.filter(d => d.logs.length).map(d => ({
  id: d.id, custom: d.custom, titel: d.t, r: d.rating, moment: Math.max(...d.logs.map(l => (l.d ? opDag(l.d, l.at) : 0))), citaat: d.logs.find(l => l.rev)?.rev || ''
}));
export const kijklijstVan = docs => docs.filter(d => d.watch && !d.custom && !d.logs.length).map(d => d.id);
/** v = een item van reviewsVan (profielvan-logic): kb = de kijkbeurt, om te melden. */
export const reviewUitProfiel = v => ({ id: v.kb || v.id + '-' + v.at, filmId: v.id, custom: v.custom, titel: v.titel, r: v.r, moment: opDag(v.d, v.at), citaat: v.rev, kb: v.kb });

/** De vaste kant van een bericht dat nog niet of niet meer bestaat, valt weg: verwijderd en verborgen hebben geen tekst. nr: het volgnummer (null = nog niet verstuurd).
 *  met = Persoon (de ander, of in een groep wie het stuurde), kijkVan(persoonId, filmId) → {r, citaat} of null. */
export const berichtVan = (b, met, kijkVan) => ({
  id: b.id, nr: b.volgnr ?? null, van: b.vanMij ? ikPersoon() : met, tekst: b.tekst, filmId: b.filmId, titel: b.filmId ? titelVan(b.filmId) : '', stem: null, moment: b.moment,
  status: b.status || 'ok', fout: b.fout || null, verwijderd: !!b.verwijderd, verborgen: !!b.verborgen, kaart: b.kaart || null, kijk: b.filmId ? kijkVan(b.vanMij ? JIJ : met.id, b.filmId) : null
});
/** g = een gesprek uit chat/logic (gesprekkenStand); las = tot en met welk nummer je het las; groep = Groep bij een groepschat, van = wie het laatste bericht stuurde. De film in de rij: alleen als het laatste bericht er een is, meer stuurt de server niet. mislukt: je laatste bericht dat niet verstuurd is. */
export function rijVan(g, met, { groep = null, van = met } = {}) {
  const l = g.laatste, filmId = l && !l.verwijderd && !l.verborgen ? l.filmId : null;
  return { id: g.id, soort: g.soort, met, groep, moment: g.mislukt ? g.moment : l?.moment || g.moment || 0, mislukt: g.mislukt ? berichtVan(g.mislukt, van, () => null) : null, ongelezen: g.ongelezen || 0, las: g.gelezenTot || 0, gedempt: !!g.gedempt,
    laatste: l ? berichtVan(l, van, () => null) : null, film: filmId ? { id: filmId, titel: titelVan(filmId) } : null, quiz: g.quiz || null };
}
/** Tot welk moment de ander las. De server geeft een volgnummer, het scherm rekent in tijd. */
export const gelezenMoment = (berichten, volgnr) => berichten.reduce((m, b) => (b.volgnr != null && b.volgnr <= volgnr ? Math.max(m, b.moment) : m), 0);
