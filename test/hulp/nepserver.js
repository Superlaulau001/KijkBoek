// Nep-server en nep-toestel voor de sync-tests: gedraagt zich als de echte tabellen in Supabase (zie docs/plan-fase1.md),
// maar dan in het geheugen. Geen tests hier; wordt geïmporteerd door sync.test.js en adopt.test.js.

/**
 * Server met een eigen klok (servertijd). films en voorkeuren zijn uniek op key/name per account: bij een botsing
 * wordt de bestaande rij bijgewerkt en blijft haar id (zoals sync_films in de database).
 * overzicht: false = een server van vóór migratie 47 (sync_stand).
 * bonnen: false = een server van vóór migratie 42 (ontvangstbewijs).
 * De klok begint bij `start` en telt per wijziging een milliseconde door. loopt: hij loopt met de echte tijd mee, voor tests waarin dat uitmaakt.
 */
export function nepServer({ start = Date.parse('2026-12-10T12:00:00Z'), user_id = 'acc-1', maxRijen = Infinity, loopt = false, bonnen = true, overzicht = true } = {}) {
  const tabellen = { films: new Map(), kijkbeurten: new Map(), lijsten: new Map(), voorkeuren: new Map() };
  const UNIEK = { films: 'key', voorkeuren: 'name' };
  let klok = start, offline = false, voorStuur = null, gewistOp = null, weiger = null, keerGestuurd = 0, merk = null, keerGehaald = 0; const bon = new Map();
  const begin = Date.now(), tik = () => new Date(klok = Math.max(klok + 1, loopt ? start + Date.now() - begin : 0)).toISOString();
  const kopie = o => JSON.parse(JSON.stringify(o));
  return {
    tabellen,
    zetOffline(v) { offline = v },
    /** Wordt aangeroepen vlak voordat de server een brok bewaart (om 'intussen gewijzigd' na te bootsen). */
    voorStuur(fn) { voorStuur = fn },
    zetKlok(ms) { klok = ms },
    /** Zoals een check in de database: fn(tabel, rij) → SQLSTATE (bijv. '23514') of niets. Eén foute rij = de hele opdracht weg. */
    weiger(fn) { weiger = fn },
    /** Hoe vaak stuur() is aangeroepen (ook geweigerd). */
    get keerGestuurd() { return keerGestuurd },
    /** Hoeveel losse vragen de sync deed om iets op te halen of na te kijken. */
    get keerGehaald() { return keerGehaald },
    /** Rij met de hand op de server zetten (bijv. een andere app, of een late transactie). */
    zet(tabel, rij) { tabellen[tabel].set(rij.id, kopie(rij)) },
    /** gewist: het laatste 'Alles wissen' dat het toestel kent. Is er intussen gewist, dan weigert de server (migratie eigen_gegevens_grenzen). */
    async stuur(tabel, rijen, { gewist, toestel, bon: nummer } = {}) {
      if (offline) throw new Error('offline');
      keerGestuurd++;
      if (voorStuur) await voorStuur(tabel, rijen);
      if (gewist !== undefined && gewistOp && (gewist || '') < gewistOp) throw Object.assign(new Error('intussen gewist'), { code: 'GW001' });
      const code = weiger && rijen.map(r => weiger(tabel, r)).find(Boolean);
      if (code) throw Object.assign(new Error('geweigerd door de database'), { code });
      if (toestel) bon.set(toestel, nummer);
      const t = tabellen[tabel], u = UNIEK[tabel];
      return rijen.map(r => {
        const bestaand = u ? [...t.values()].find(x => x[u] === r[u]) : t.get(r.id);
        const rij = { ...kopie(r), user_id, updated_at: tik() };
        if (bestaand) { rij.id = bestaand.id; rij.created_at = bestaand.created_at }
        // zoals sync_kijkbeurten: weggelaten = zoals het was, en 'openbaar' telt alleen als het toestel zegt dat jij dat daar koos
        if (tabel === 'kijkbeurten') { const { openbaar: wil, openbaar_zelf: zelf } = r; delete rij.openbaar_zelf; rij.openbaar = !bestaand ? wil === true : wil == null || (wil && !zelf) ? bestaand.openbaar === true : wil }
        t.set(rij.id, rij);
        return kopie(rij);
      });
    },
    /** Zoals wis_alles (migratie 2): alles weg, gewist_op = nu. */
    async wisAlles() { if (offline) throw new Error('offline'); Object.values(tabellen).forEach(t => t.clear()); return gewistOp = tik() },
    /** Zoals laatste_bon (migratie 42): '' = nog niets van dit toestel, null = deze server kent het nog niet. */
    async laatsteBon(toestel) { if (offline) throw new Error('offline'); return bonnen ? bon.get(toestel) || '' : null },
    async stand() { if (offline) throw new Error('offline'); keerGehaald++; return gewistOp },
    /** Zoals sync_stand (migratie 47). */
    async overzicht() {
      if (offline) throw new Error('offline'); keerGehaald++; if (!overzicht) return null;
      return kopie({ gewist: gewistOp, teruggezet: merk, laatste: Object.fromEntries(Object.entries(tabellen).map(([n, t]) => [n, [...t.values()].reduce((m, r) => (!m || r.updated_at > m ? r.updated_at : m), null)])) });
    },
    /** De nachtelijke backup, en later de database daarnaar terugzetten. Zijn klok loopt gewoon door. */
    backup: () => kopie({ rijen: Object.fromEntries(Object.entries(tabellen).map(([n, t]) => [n, [...t]])), gewistOp }),
    zetTerug(b) { for (const [n, t] of Object.entries(tabellen)) { t.clear(); for (const [id, r] of kopie(b.rijen[n])) t.set(id, r) } gewistOp = b.gewistOp },
    /** De laatste stap van het draaiboek (docs/terugzetten.md): de rij 'teruggezet' in app_vlaggen. van = de tijd van de backup. */
    zetMerk(van, aan = true) { merk = { aan, waarde: van, at: tik() } },
    async teruggezet() { if (offline) throw new Error('offline'); keerGehaald++; return merk },
    nu: () => new Date(klok).toISOString(),
    async haal(tabel, { vanaf, naId, limiet }) {
      if (offline) throw new Error('offline'); keerGehaald++;
      const na = r => !vanaf || r.updated_at > vanaf || (r.updated_at === vanaf && naId != null && r.id > naId);
      return [...tabellen[tabel].values()].filter(na)
        .sort((a, b) => (a.updated_at < b.updated_at ? -1 : a.updated_at > b.updated_at ? 1 : a.id < b.id ? -1 : 1))
        .slice(0, Math.min(limiet, maxRijen)).map(kopie);   // maxRijen: zoals max_rows in Supabase
    }
  };
}

/** Toestel: records per store in het geheugen, met een schrijfrij en cursors, zoals core/store ze aanbiedt. */
export function nepToestel(records = {}) {
  const st = { films_v3: new Map(), logs: new Map(), lists: new Map(), prefs: new Map() };
  for (const [s, l] of Object.entries(records)) l.forEach(r => st[s].set(r.id, { ...r }));
  const c = new Map(); let rij = Promise.resolve();
  return {
    st,
    lokaal: {
      async alle(s) { return [...st[s].values()].map(r => ({ ...r })) },
      async schrijf(per) { for (const [s, l] of Object.entries(per)) l.forEach(r => st[s].set(r.id, { ...r })) },
      async verwijder(per) { for (const [s, ids] of Object.entries(per)) ids.forEach(id => st[s].delete(id)) },
      async wissel({ schrijf = {}, weg = {} }) { for (const [s, ids] of Object.entries(weg)) ids.forEach(id => st[s].delete(id)); for (const [s, l] of Object.entries(schrijf)) l.forEach(r => st[s].set(r.id, { ...r })) },
      rij(fn) { const p = rij.then(fn); rij = p.catch(() => {}); return p }
    },
    cursors: { get: t => c.get(t) || null, set: (t, v) => c.set(t, v) },
    cursorMap: c
  };
}
