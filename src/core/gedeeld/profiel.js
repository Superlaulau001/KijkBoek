// Je eigen profiel (fase 2, blok S1): ophalen, maken en wijzigen via Supabase (tabel profielen; functies uit migratie 7
// en 8). Online-first: niets op het toestel bewaard, alleen het laatst opgehaalde profiel in het geheugen (per account).
// Alle functies geven {ok:true, ...} of {fout:'<soort>'}; de schermen kiezen de tekst bij de soort.
// Soorten van de server: naam-vorm, naam-bezet, naam-niet-toegestaan, naam-te-vroeg, al-profiel, geen-profiel,
// weergavenaam, bio. Verder: niet-beschikbaar (tabel nog niet op dit project), offline, server, onbekend.
import { supabase, onthoudenAccount } from '../auth/index.js';
import { normaliseerNaam } from './naam.js';

const VAN_SERVER = new Set(['naam-vorm', 'naam-bezet', 'naam-niet-toegestaan', 'naam-te-vroeg', 'al-profiel', 'geen-profiel', 'weergavenaam', 'bio']);
const ONTBREEKT = new Set(['PGRST202', 'PGRST205', '42P01', '42883']);   // functie of tabel bestaat (nog) niet
const KOLOMMEN = 'gebruikersnaam, weergavenaam, bio, openbaar, code, reviews_gevraagd, naam_gewijzigd_op, created_at';

let geheugen = { van: null, profiel: undefined };   // profiel: undefined = nog niet opgehaald, null = geen profiel
const wie = () => onthoudenAccount()?.id || null;
const onthoud = p => { geheugen = { van: wie(), profiel: p }; return p };

/** Fout van Supabase → soort. */
export function profielFout(e, foutSoort = () => 'onbekend') {
  if (!e) return null;
  const bericht = String(e.message || '');
  if (e.code === 'P0001' && VAN_SERVER.has(bericht)) return bericht;
  if (ONTBREEKT.has(e.code)) return 'niet-beschikbaar';
  return foutSoort(e);
}

// bron: {client, foutSoort} van de sessie (core/sessie.js geeft die mee, ook de nep-versie in tests); anders zelf laden
async function veilig(fn, bron) {
  let foutSoort;
  try {
    const m = bron || await supabase(); foutSoort = m.foutSoort;
    return await fn(m.client || m.geefClient());
  } catch (e) { return { fout: profielFout(e, foutSoort) } }
}
const of = ({ data, error }) => { if (error) throw error; return data };

/** Het laatst opgehaalde profiel van dít account: profiel, null (geen) of undefined (nog niet opgehaald). */
export const bekendProfiel = () => (geheugen.van && geheugen.van === wie() ? geheugen.profiel : undefined);

/** Je profiel ophalen. → {ok, profiel (null = nog geen)} of {fout} */
export const laadProfiel = bron => veilig(async c =>
  ({ ok: true, profiel: onthoud(of(await c.from('profielen').select(KOLOMMEN).maybeSingle()) || null) }), bron);

/** Is deze gebruikersnaam vrij? → {ok, status: 'ok' | 'naam-vorm' | 'naam-niet-toegestaan' | 'naam-bezet'} of {fout} */
export const naamVrij = naam => veilig(async c =>
  ({ ok: true, status: of(await c.rpc('gebruikersnaam_vrij', { naam: normaliseerNaam(naam) })) }));

/** Profiel maken (één keer). → {ok, profiel} of {fout} */
export const maakProfiel = (gebruikersnaam, weergavenaam) => veilig(async c =>
  ({ ok: true, profiel: onthoud(of(await c.rpc('maak_profiel', { gebruikersnaam: normaliseerNaam(gebruikersnaam), weergavenaam: String(weergavenaam ?? '').trim() }))) }));

/** Weergavenaam, bio of openbaar/privé wijzigen (alleen die velden mogen rechtstreeks). → {ok, profiel} of {fout} */
export function zetProfiel(wijziging) {
  const mag = {};
  for (const k of ['weergavenaam', 'bio', 'openbaar']) if (k in wijziging) mag[k] = wijziging[k];
  return veilig(async c => {
    const p = of(await c.from('profielen').update(mag).eq('user_id', wie()).select(KOLOMMEN).maybeSingle());
    if (!p) return { fout: 'geen-profiel' };
    return { ok: true, profiel: onthoud(p) };
  });
}

/** Gebruikersnaam wijzigen (hooguit één keer per 30 dagen). → {ok, profiel} of {fout} */
export const wijzigGebruikersnaam = naam => veilig(async c =>
  ({ ok: true, profiel: onthoud(of(await c.rpc('wijzig_gebruikersnaam', { nieuw: normaliseerNaam(naam) }))) }));

/** Een nieuwe uitnodigingscode (de oude werkt daarna niet meer). → {ok, code} of {fout} */
export const nieuweCode = () => veilig(async c => {
  const code = of(await c.rpc('nieuwe_code'));
  const p = bekendProfiel(); if (p) onthoud({ ...p, code });
  return { ok: true, code };
});

/** Voor 'Mijn gegevens downloaden' (AVG). → {ok, profiel} (null als je er geen hebt of de tabel nog niet bestaat) of {fout} */
export async function mijnSocialeGegevens(bron) {
  const r = await laadProfiel(bron);
  if (r.fout === 'niet-beschikbaar') return { ok: true, profiel: null };
  return r;
}

/** Alleen voor tests en bij uitloggen: het geheugen leeg. */
export function vergeetProfiel() { geheugen = { van: null, profiel: undefined } }
