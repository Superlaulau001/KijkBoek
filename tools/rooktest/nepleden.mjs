// Een nagebootste server voor alles rond je account en je profiel: een account maken met de code uit de mail, inloggen, je wachtwoord en e-mailadres veranderen
// (Supabase Auth), en je profiel met je gebruikersnaam (migratie 7). Hij bewaakt dezelfde regels als de echte, en onthoudt wat er gevraagd is. Voor de
// browserproeven (tabbladen-chrome.mjs, opstelling({leden})). Er gaat niets naar buiten, dus ook geen mail: de code is altijd CODE.
export const CODE = '12345678';
const VORM = /^[a-z0-9_]{3,20}$/, ABC = 'abcdefghjkmnpqrstuvwxyz23456789', RESERVE = ['admin', 'fillem', 'kijkboek', 'help'];
const LEEG = [204, { type: 'application/json', body: Buffer.from('') }];   // gelukt, en er valt niets te vertellen
const fout = (bericht, code = 'P0001') => [400, { code, message: bericht }], authFout = (code, bericht = code, status = 400) => [status, { code: status, error_code: code, msg: bericht }];

/**
 * profielen: {[id]: {gebruikersnaam, weergavenaam, openbaar, code}}. bezet: namen van anderen. geblokkeerd: [{gebruikersnaam, weergavenaam}] (van iedereen).
 * mensen: [{id, email, wachtwoord}]. sessieVan(mens) maakt de sessie, en nieuwMens(email) het account van iemand die zich aanmeldt → {id, email}.
 */
export function nepLeden({ profielen = {}, bezet = [], geblokkeerd = [], mensen = [], sessieVan: maakSessie, nieuwMens } = {}) {
  let teller = 0; const sessieVan = ({ wachtwoord, bevestigd, nieuweEmail, data, ...m }) => maakSessie(m);   // wat de echte server ook nooit meestuurt
  const s = {
    profielen: structuredClone(profielen), bezet: new Set(bezet), geblokkeerd: [...geblokkeerd], mensen: mensen.map(m => ({ bevestigd: true, wachtwoord: 'geheim123', ...m })), log: [], mails: [],
    stuk: null,   // fn('POST rpc/maak_profiel') → [status, gegevens] als het verzoek mis moet gaan, of niets
    /** Een verzoek → [status, gegevens], of null als het hier niet hoort. wie = het id uit het token, of null. */
    antwoord(wie, req) {
      const u = new URL(req.url), pad = u.pathname.replace(/^\/(rest|auth)\/v1\//, (_, x) => (x === 'auth' ? 'auth/' : '')), regel = req.method + ' ' + pad, body = req.postData ? JSON.parse(req.postData) : {};
      const doe = s.doe[regel === 'PUT auth/user' && !wie ? '' : regel]; if (!doe) return null;
      s.log.push(regel); return s.stuk?.(regel, body) || doe({ wie, body, u, p: s.profielen[wie] });
    },
    mail(soort, naar) { s.mails.push({ soort, naar }); return [200, {}] },
    code: () => Array.from({ length: 8 }, (_, i) => ABC[(++teller * 7 + i * 5) % ABC.length]).join(''),
    vrij: (naam, wie) => (!VORM.test(naam) ? 'naam-vorm' : RESERVE.includes(naam) ? 'naam-niet-toegestaan' : s.bezet.has(naam) || Object.entries(s.profielen).some(([id, p]) => id !== wie && p.gebruikersnaam === naam) ? 'naam-bezet' : 'ok'),
    doe: {
      'GET profielen': ({ wie, p }) => [200, wie && p ? [p] : []],
      'PATCH profielen': ({ p, body }) => (p ? [200, [Object.assign(p, body)]] : [200, []]),
      'POST rpc/gebruikersnaam_vrij': ({ wie, body }) => (wie ? [200, s.vrij(body.naam, wie)] : fout('Niet ingelogd', '42501')),
      'POST rpc/maak_profiel': ({ wie, p, body }) => {
        if (!wie) return fout('Niet ingelogd', '42501'); if (p) return fout('al-profiel'); const v = s.vrij(body.gebruikersnaam, wie); if (v !== 'ok') return fout(v); if (!body.weergavenaam.trim()) return fout('weergavenaam');
        return [200, s.profielen[wie] = { gebruikersnaam: body.gebruikersnaam, weergavenaam: body.weergavenaam.trim(), bio: null, openbaar: true, code: s.code(), reviews_gevraagd: false, naam_gewijzigd_op: null, created_at: new Date().toISOString() }];
      },
      'POST rpc/wijzig_gebruikersnaam': ({ wie, p, body }) => { const v = s.vrij(body.nieuw, wie); return !p ? fout('geen-profiel') : v !== 'ok' ? fout(v) : [200, Object.assign(p, { gebruikersnaam: body.nieuw })] },
      'POST rpc/nieuwe_code': ({ p }) => (p ? [200, p.code = s.code()] : fout('geen-profiel')),
      'POST rpc/geblokkeerden': () => [200, s.geblokkeerd],
      'POST rpc/deblokkeer': ({ body }) => { s.geblokkeerd = s.geblokkeerd.filter(b => b.gebruikersnaam !== body.naam); return LEEG },
      // --- Supabase Auth ---
      'POST auth/signup': ({ body }) => {
        const al = s.mensen.find(m => m.email === body.email); if (!al) s.mensen.push({ ...nieuwMens(body.email), wachtwoord: body.password, bevestigd: false, data: body.data });
        s.mail('signup', body.email); const m = al || s.mensen.at(-1); return [200, { id: m.id, email: m.email, aud: 'authenticated', role: 'authenticated', confirmation_sent_at: new Date().toISOString(), identities: al ? [] : [{}] }];
      },
      'POST auth/resend': ({ body }) => s.mail(body.type, body.email), 'POST auth/recover': ({ body }) => s.mail('recovery', body.email),
      'POST auth/verify': ({ body }) => {
        const m = s.mensen.find(x => (body.type === 'email_change' ? x.nieuweEmail : x.email) === body.email); if (!m || body.token !== CODE) return authFout('otp_expired', 'Token has expired or is invalid', 403);
        if (body.type === 'email_change') { m.email = m.nieuweEmail; delete m.nieuweEmail } m.bevestigd = true; return [200, sessieVan(m)];
      },
      'POST auth/token': ({ body, u }) => {
        const m = s.mensen.find(x => (u.searchParams.get('grant_type') === 'password' ? x.email === body.email && x.wachtwoord === body.password : 'nep-' + x.id === body.refresh_token));
        return !m ? authFout('invalid_credentials', 'Invalid login credentials') : !m.bevestigd ? authFout('email_not_confirmed', 'Email not confirmed') : [200, sessieVan(m)];
      },
      'GET auth/user': ({ wie }) => { const m = s.mensen.find(x => x.id === wie); return m ? [200, sessieVan(m).user] : authFout('user_not_found', 'User not found', 403) },
      'PUT auth/user': ({ wie, body }) => {
        const m = s.mensen.find(x => x.id === wie); if (!m) return authFout('user_not_found', 'User not found', 403);
        if (body.password) { if (body.password === m.wachtwoord) return authFout('same_password', 'New password should be different from the old password.', 422); m.wachtwoord = body.password }
        if (body.email) { if (s.mensen.some(x => x.email === body.email)) return authFout('email_exists', 'A user with this email address has already been registered', 422); m.nieuweEmail = body.email; s.mail('email_change', body.email) }
        return [200, sessieVan(m).user];
      },
      'POST auth/logout': () => LEEG
    }
  };
  return s;
}
