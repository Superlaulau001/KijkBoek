// Je eigen profiel (fase 2, blok S1): ophalen, maken en wijzigen via Supabase (tabel profielen; functies uit migratie 7
// en 8). Online-first: alleen het laatst opgehaalde profiel in het geheugen (per account). Op het toestel blijft alleen hoe je heet (bewaard.js).
// Alle functies geven {ok:true, ...} of {fout:'<soort>'}; de schermen kiezen de tekst bij de soort.
// Soorten van de server: naam-vorm, naam-bezet, naam-niet-toegestaan, naam-te-vroeg, al-profiel, geen-profiel,
// weergavenaam, bio, verborgen (na meldingen verborgen: even niet te wijzigen). Verder: niet-beschikbaar (tabel nog niet op dit project), offline, server, onbekend.
import { mijnGroepen } from './groepen.js';
import { mijnQuiz } from './quiz.js';
import { onthoudenAccount } from '../auth/index.js';
import { bewaar, bewaard } from './bewaard.js';
import { normaliseerNaam } from './naam.js';
import { foutVan, of, veilig as veiligMet } from './rpc.js';
import { laadVrienden, laadGeblokkeerden } from './vrienden.js';
import { mijnBerichten } from './chat.js';
import { mijnMeldingen, mijnModeratie } from './moderatie.js';

const VAN_SERVER = new Set(['naam-vorm', 'naam-bezet', 'naam-niet-toegestaan', 'naam-te-vroeg', 'al-profiel', 'geen-profiel', 'weergavenaam', 'bio', 'verborgen']);
const KOLOMMEN = 'gebruikersnaam, weergavenaam, bio, openbaar, code, reviews_gevraagd, naam_gewijzigd_op, created_at';

let geheugen = { van: null, profiel: undefined, op: 0 };   // profiel: undefined = nog niet opgehaald, null = geen profiel. op = wanneer dit binnenkwam (ms)
let versie = 0;   // gaat omhoog bij elke eigen wijziging
const wie = () => onthoudenAccount()?.id || null;
const luisteraars = [];
/** fn() als je profiel anders is dan wat de app wist: net opgehaald, zelf gewijzigd, of intussen op een ander toestel veranderd. */
export const opProfiel = fn => { luisteraars.push(fn) };
function onthoud(van, p) {
  if (van !== wie()) return p;   // intussen is er een ander ingelogd
  const was = bekendProfiel(); geheugen = { van, profiel: p, op: Date.now() };
  for (const [deel, naam] of [['naam', p?.gebruikersnaam], ['heet', p?.weergavenaam]]) if (naam || bewaard(deel)) bewaar(deel, naam);   // ook dezelfde naam: de 30 dagen (bewaard.js) tellen vanaf nu
  if (JSON.stringify(was) !== JSON.stringify(p)) for (const fn of luisteraars) { try { fn() } catch (e) { console.error('Profiel bijwerken:', e) } }
  return p;
}

/** Fout van Supabase → soort. */
export const profielFout = (e, foutSoort) => foutVan(e, VAN_SERVER, foutSoort);
/** fn(c, onthoud): onthoud(p) bewaart het profiel in het geheugen, voor het account dat het vroeg. */
const veilig = (fn, bron) => veiligMet(c => { const van = wie(); return fn(c, p => onthoud(van, p)) }, VAN_SERVER, bron);
/** Hetzelfde voor iets wat jij verandert. */
const wijzig = fn => veilig((c, bij) => fn(c, p => { versie++; return bij(p) }));

/** Het laatst opgehaalde profiel van dít account: profiel, null (geen) of undefined (nog niet opgehaald). */
export const bekendProfiel = () => (geheugen.van && geheugen.van === wie() ? geheugen.profiel : undefined);
/** Wanneer dat profiel binnenkwam (ms), 0 = nog niet. */
export const profielOpgehaald = () => (bekendProfiel() === undefined ? 0 : geheugen.op);

/** Is dit jouw gebruikersnaam? Ook zonder verbinding: die naam blijft op het toestel. */
export const isMijnNaam = naam => !!naam && (bekendProfiel() === undefined ? bewaard('naam') : bekendProfiel()?.gebruikersnaam) === naam;

/** Hoe je heet voor je vrienden, of ''. Ook dat zonder verbinding. */
export const mijnWeergavenaam = () => (bekendProfiel() === undefined ? bewaard('heet') : bekendProfiel()?.weergavenaam) || '';

/** Je profiel ophalen. Veranderde jij intussen iets, dan kan dit het antwoord van ervóór zijn: dan nog eens vragen. → {ok, profiel (null = nog geen)} of {fout} */
export const laadProfiel = bron => veilig(async (c, onthoud) => {
  for (;;) {
    const v = versie, p = of(await c.from('profielen').select(KOLOMMEN).maybeSingle()) || null;
    if (v === versie) return { ok: true, profiel: onthoud(p) };
  }
}, bron);

/** Is deze gebruikersnaam vrij? → {ok, status: 'ok' | 'naam-vorm' | 'naam-niet-toegestaan' | 'naam-bezet'} of {fout} */
export const naamVrij = naam => veilig(async c =>
  ({ ok: true, status: of(await c.rpc('gebruikersnaam_vrij', { naam: normaliseerNaam(naam) })) }));

/** Profiel maken (één keer). → {ok, profiel} of {fout} */
export const maakProfiel = (gebruikersnaam, weergavenaam) => wijzig(async (c, onthoud) =>
  ({ ok: true, profiel: onthoud(of(await c.rpc('maak_profiel', { gebruikersnaam: normaliseerNaam(gebruikersnaam), weergavenaam: String(weergavenaam ?? '').trim() }))) }));

/** Weergavenaam, bio, openbaar/privé of reviews_gevraagd wijzigen (alleen die velden mogen rechtstreeks). → {ok, profiel} of {fout} */
export function zetProfiel(wijziging) {
  const mag = {};
  for (const k of ['weergavenaam', 'bio', 'openbaar', 'reviews_gevraagd']) if (k in wijziging) mag[k] = wijziging[k];
  return wijzig(async (c, onthoud) => {
    const p = of(await c.from('profielen').update(mag).eq('user_id', wie()).select(KOLOMMEN).maybeSingle());
    if (!p) return { fout: 'geen-profiel' };
    return { ok: true, profiel: onthoud(p) };
  });
}

/** Gebruikersnaam wijzigen (hooguit één keer per 30 dagen). → {ok, profiel} of {fout} */
export const wijzigGebruikersnaam = naam => wijzig(async (c, onthoud) =>
  ({ ok: true, profiel: onthoud(of(await c.rpc('wijzig_gebruikersnaam', { nieuw: normaliseerNaam(naam) }))) }));

/** Een nieuwe uitnodigingscode (de oude werkt daarna niet meer). → {ok, code} of {fout} */
export const nieuweCode = () => wijzig(async (c, onthoud) => {
  const code = of(await c.rpc('nieuwe_code'));
  const p = bekendProfiel(); if (p) onthoud({ ...p, code });
  return { ok: true, code };
});

/** Wat de server verder van je bewaart en geen scherm laat zien: je vorige gebruikersnaam (30 dagen), en hoe iemand heette toen je hem blokkeerde. */
const mijnNamenVanToen = bron => veilig(async c => {
  const [p, b] = await Promise.all([c.from('profielen').select('oude_naam').maybeSingle(), c.from('blokkades').select('created_at, naam_toen, weergavenaam_toen')]);
  return { ok: true, profiel: of(p), sinds: new Map((of(b) || []).map(({ created_at, ...namen }) => [created_at, namen])) };
}, bron);

/**
 * Voor 'Mijn gegevens downloaden' (AVG): je profiel, je vrienden en open verzoeken, wie je hebt geblokkeerd, en de
 * berichten die je zelf stuurde (S7; berichten van anderen zijn van hen).
 * → {ok, profiel, vrienden, geblokkeerd, berichten, meldingen, moderatie, groepen, quiz} (null/[] als je niets hebt of de tabellen nog niet bestaan) of {fout}
 */
export async function mijnSocialeGegevens(bron) {
  const [r, v, g, b, m, mo, gr, q, toen] = await Promise.all([laadProfiel(bron), laadVrienden(bron), laadGeblokkeerden(bron), mijnBerichten(bron),
    mijnMeldingen(bron), mijnModeratie(bron), mijnGroepen(bron), mijnQuiz(bron), mijnNamenVanToen(bron)]);
  const fout = [r, v, g, b, m, mo, gr, q, toen].map(x => x.fout).find(f => f && f !== 'niet-beschikbaar');
  if (fout) return { fout };
  return { ok: true, profiel: r.profiel ? { ...r.profiel, ...toen.profiel } : null, vrienden: v.lijst ?? [], geblokkeerd: (g.lijst ?? []).map(p => ({ ...p, ...toen.sinds?.get(p.sinds) })), berichten: b.berichten ?? [],
    meldingen: m.meldingen ?? [], moderatie: mo.moderatie ?? null, groepen: gr.groepen ?? [], quiz: q.quiz ?? null };
}

/** Alleen voor tests en bij uitloggen: het geheugen leeg. */
export function vergeetProfiel() { geheugen = { van: null, profiel: undefined, op: 0 } }
