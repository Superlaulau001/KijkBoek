// Je wachtwoord en je e-mailadres veranderen (Instellingen → Account): of klopt wat je invult, en wat er naar de server gaat. Een wachtwoord staat alleen in het
// veld waar je het typt: we bewaren het nergens, ook niet even. Geen schermen hier: wijzig-screen.js tekent, wijzig-actions.js koppelt.
import { supabase } from '../../core/auth/index.js';
import { ingelogd, zetAdres } from '../../core/sessie.js';
import { codeGoed, emailGoed, wachtwoordMis } from './logic.js';

const adres = v => v.trim().toLowerCase(), nuAdres = () => ingelogd()?.email || '';

/**
 * De drie vensters. goed = {veld: klopt het al? (dan wordt het rondje een vinkje)}; mis(v) → [veld, foutsoort] van het eerste dat niet klopt, of null;
 * doe(sb, v, desc) → wat core/auth/supabase.js teruggeeft.
 */
export const VENSTERS = {
  wachtwoordAnders: {
    goed: { nu: w => !wachtwoordMis(w), nieuw: w => !wachtwoordMis(w) },
    mis: v => (!v.nu ? ['nu', 'leeg'] : wachtwoordMis(v.nieuw) ? ['nieuw', wachtwoordMis(v.nieuw)] : v.nu === v.nieuw ? ['nieuw', 'zelfde'] : null),
    doe: (sb, v) => sb.wijzigWachtwoord(v.nu, v.nieuw)
  },
  adresAnders: {
    goed: { email: w => emailGoed(w) && adres(w) !== nuAdres(), nu: w => !wachtwoordMis(w) },
    mis: v => (!emailGoed(v.email) ? ['email', 'email'] : adres(v.email) === nuAdres() ? ['email', 'zelfdeAdres'] : !v.nu ? ['nu', 'leeg'] : null),
    async doe(sb, v) {
      const r = await sb.vraagAdres(adres(v.email), v.nu);
      return r.ok || r.fout === 'net-gestuurd' ? { ok: true, naar: adres(v.email) } : r;   // er is er net al een gestuurd: die werkt gewoon
    }
  },
  adresCode: {
    goed: {}, mis: v => (codeGoed(v.code) ? null : ['code', 'codevorm']),
    async doe(sb, v, desc) {
      const r = await sb.bevestigAdres(desc.vraagt || desc.adres, v.code);
      if (r.nog) return { ...r, vraagt: desc.vraagt ? desc.adres : nuAdres() };   // de server wil ook nog de code die naar het andere adres ging
      if (r.account) zetAdres(r.account.email); return r;
    }
  }
};

/** Versturen wat er in een venster staat. → {ok, …} of {fout} */
export async function verstuur(desc, v) {
  try { return await VENSTERS[desc.k].doe(await supabase(), v, desc) } catch (e) { console.error(e); return { fout: 'onbekend' } }
}
/** De mail met de code nog een keer. */
export async function stuurAdresOpnieuw(desc) { try { return await (await supabase()).vraagAdres(desc.adres) } catch (e) { return { fout: 'onbekend' } } }
export { nuAdres };
