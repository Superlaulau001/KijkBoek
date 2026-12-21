// Beheer (fase 2, blok S6c): meldingen afhandelen, alleen voor beheerders. De app vraagt de server of je beheerder bent
// (alleen om het blok in Instellingen te tonen); open_meldingen en handel_af controleren dat op de server opnieuw, dus
// knoeien met de app geeft niemand toegang. Gegevens via core/gedeeld/moderatie.js; niets op het toestel bewaard.
import { onthoudenAccount } from '../../core/auth/index.js';
import { benIkBeheerder, openMeldingen, handelAf, hefSchorsingOp } from '../../core/gedeeld/moderatie.js';
import { meldenAan } from '../melden/logic.js';

const leeg = van => ({ van, beheerder: undefined, lijst: undefined, laadt: false, fout: null, bezig: null });
let s = leeg(null);
function stand() {
  const acc = onthoudenAccount()?.id ?? null;
  if (s.van !== acc) s = leeg(acc);
  return s;
}

/** Ben je beheerder? Vraagt het één keer per account (undefined = nog niet bekend); herteken() als het ja is. */
export function isBeheerder(herteken) {
  if (!meldenAan()) return false;
  const st = stand();
  if (st.beheerder === undefined) {
    st.beheerder = null;
    benIkBeheerder().then(r => { if (stand() !== st) return; st.beheerder = r.ok && r.beheerder; if (st.beheerder) herteken() });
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

/** Alleen voor tests en bij uitloggen. */
export function vergeetBeheer() { s = leeg(null) }
