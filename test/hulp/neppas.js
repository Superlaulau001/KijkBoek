// Een nep-Supabase met inloggen en één profiel, voor de tests van je filmpas (pas-maken en pas-klaar). Geen netwerk. auth.zetClientVoorTest(client)
/** gevraagd = wat de app vroeg, op volgorde. profiel = je rij op de server, of null. stuk(wat) → een fout, of niets. */
export const nep = { gevraagd: [], profiel: null, stuk: () => null, sessie: null };
const zeg = (wat, ...rest) => { nep.gevraagd.push([wat, ...rest]); return nep.stuk(wat) ?? null };
const alsSessie = email => (nep.sessie = { user: { id: 'acc-1', email }, access_token: 'a', refresh_token: 'r' });
export const client = {
  auth: {
    signUp: async v => { const error = zeg('signUp', v); return { data: error ? {} : { user: { id: 'acc-1' }, session: null }, error } },
    verifyOtp: async v => { const error = zeg('code', v); return { data: error ? {} : { session: alsSessie(v.email) }, error } }, updateUser: async v => ({ data: {}, error: zeg('zet', v) }),
    signInWithPassword: async v => { const error = zeg('in', v); return { data: error ? {} : { session: alsSessie(v.email) }, error } }, resend: async () => ({ error: zeg('opnieuw') }), resetPasswordForEmail: async () => ({ error: zeg('vergeten') }),
    signOut: async () => ({ error: null }), getSession: async () => ({ data: { session: nep.sessie } }), setSession: async () => ({ data: { session: nep.sessie }, error: null }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }), getUser: async () => ({ data: { user: { id: 'acc-1' } }, error: null })
  },
  rpc: async (naam, v) => { const error = zeg(naam, v) || (naam === 'maak_profiel' && nep.profiel ? { code: 'P0001', message: 'al-profiel' } : null); if (error) return { data: null, error }; if (naam === 'maak_profiel') nep.profiel = { ...v, openbaar: true, code: 'kx4p7tqm' }; return { data: { ...nep.profiel }, error: null } },
  from: () => ({ select: () => ({ maybeSingle: async () => ({ data: nep.profiel && { ...nep.profiel }, error: zeg('lees') }) }),
    update: w => ({ eq: () => ({ select: () => ({ maybeSingle: async () => { const error = zeg('wijzig', w); if (!error) Object.assign(nep.profiel, w); return { data: error ? null : { ...nep.profiel }, error } } }) }) }) })
};
/** Wat er gevraagd is, zonder de gegevens erbij. */
export const wat = () => nep.gevraagd.map(g => g[0]);
export const begin = () => Object.assign(nep, { gevraagd: [], profiel: null, stuk: () => null, sessie: null });
/** Twee fouten: deze gebruikersnaam is al van een ander, en er is geen internet. */
export const bezet = { code: 'P0001', message: 'naam-bezet' }, weg = { message: 'Failed to fetch' };
