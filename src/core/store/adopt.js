// Bij de eerste login (fase 1): de lokale records (user_id 'lokaal') overzetten naar het account, zonder verlies.
// Daarna stuurt sync.js ze naar de server. Zie docs/plan-fase1.md ('Overzetten bij de eerste login').
// Net als sync.js zonder IndexedDB en Supabase: de motor krijgt adapters mee (test/adopt.test.js).
//
//   lokaal: { alle(store) → records met user_id 'lokaal', wissel({schrijf: {store: [..]}, weg: {store: [ids]}}) in één
//             transactie, rij(fn), mijn(store) (optioneel) → wat er van het account zelf al op dit toestel staat }
//   server: { haal(tabel, {vanaf, naId, limiet}) }   (zelfde als bij sync.js)
//   kopie:  { bewaar(obj), lees() } → (async) bewaar gooit als het niet lukt (bijv. opslag vol): dan wordt er niets overgezet
import { TABELLEN, VOLGORDE, vanServer } from './servervorm.js';
import { filmSamen, logsSamen, lijstSamen, voorkeurSamen, metHier } from './samenvoegen.js';
import { alleRijen } from './ophalen.js';

export const KOPIE_DAGEN = 30;

/** Aantal levende (niet verwijderde) records per store. */
export const tel = per => Object.fromEntries(VOLGORDE.map(s => [s, (per[s] || []).filter(r => !r.deleted_at).length]));
/** Alles, ook wat zacht verwijderd is. Zo telt 'het account nu': wat je er zelf uit haalde, was wel aangekomen. */
export const telMetWeg = per => Object.fromEntries(VOLGORDE.map(s => [s, (per[s] || []).length]));

/**
 * Lokaal + server → wat er voor het account op het toestel moet komen. Puur.
 * lokaal en server: {store: [records]} (server al via vanServer, dus dirty 0). Lokale records krijgen het account
 * en dirty 1 (gaan omhoog); samengevoegde ook. Wat alleen op de server staat, blijft zoals het is.
 */
export function samenVoorAccount(lokaal, server, account) {
  const vanMij = r => ({ ...r, user_id: account, dirty: 1 });
  const uit = { films_v3: [], logs: [], lists: [], prefs: [] };
  const opSleutel = (l, k) => new Map(l.map(r => [r[k], r]));
  const levend = l => (l || []).filter(r => !r.deleted_at);
  // films op key, lijsten op id, voorkeuren op naam: samen, alleen lokaal, of alleen server
  const paren = [['films_v3', 'key', filmSamen], ['lists', 'id', lijstSamen], ['prefs', 'name', voorkeurSamen]];
  for (const [s, k, samen] of paren) {
    const srv = opSleutel(server[s] || [], k), gehad = new Set();
    for (const r of levend(lokaal[s])) {
      const t = srv.get(r[k]);
      if (t && !t.deleted_at) { uit[s].push(vanMij(samen(r, t))); gehad.add(r[k]) }
      else uit[s].push(vanMij(t ? { ...r, id: t.id, created_at: t.created_at || r.created_at } : r));   // daar verwijderd, hier niet: hetzelfde record leeft weer
    }
    for (const t of server[s] || []) if (!gehad.has(t[k]) && !(t.deleted_at && (lokaal[s] || []).some(r => r[k] === t[k]))) uit[s].push(t);
  }
  // kijkbeurten: allemaal houden, echte dubbelen één keer (die van de server gaat voor)
  const srvLogs = server.logs || [], vanServerIds = new Set(srvLogs.map(l => l.id));
  for (const l of logsSamen(levend(lokaal.logs), srvLogs)) uit.logs.push(vanServerIds.has(l.id) ? l : vanMij(l));
  for (const l of srvLogs) if (l.deleted_at) uit.logs.push(l);   // tombstones van de server blijven tombstones
  return uit;
}

/**
 * Overzetten. → {overgezet, samengevoegd, fout?}. Bij een fout is er niets veranderd:
 *   'kopie': de kopie vooraf lukte niet;
 *   'van-ander': deze films zijn van iemand anders. Bij die lukte overzetten nog niet (zijn kopie ligt er nog), en daarna logde jij hier in.
 * Server-gegevens worden nooit gewist. Lokale records met user_id 'lokaal' verdwijnen pas in dezelfde transactie
 * waarin hun opvolgers (met het account) worden geschreven.
 * Mislukt het (even geen internet), dan werkt de app door met het account, en probeert de volgende start het nog eens. De kopie zegt intussen van wie de lokale
 * films zijn. sinds: wanneer dat begon. Wat je tussendoor in het account veranderde, gaat voor op wat er dan van de server komt.
 */
export async function adopteer({ lokaal, server, kopie }, account, nu = Date.now()) {
  const lees = async () => { const per = {}; for (const s of VOLGORDE) per[s] = await lokaal.alle(s); return per };
  const eerst = await lokaal.rij(lees), niets = { overgezet: 0, samengevoegd: false };
  if (!VOLGORDE.some(s => eerst[s].length)) return niets;
  const k = await kopie.lees?.(); if (k && k.account !== account) return { ...niets, fout: 'van-ander' };
  try { await kopie.bewaar({ at: nu, sinds: k ? k.sinds || k.at : nu, account, aantal: tel(eerst), records: eerst }) } catch (e) { return { ...niets, fout: 'kopie' } }
  // ophalen buiten de rij: anders wacht alles wat je intussen bewaart op het internet, en is het weg als je de app dan sluit
  const srv = {}; for (const s of VOLGORDE) srv[s] = (await alleRijen(server, TABELLEN[s])).map(r => vanServer(s, r));
  return lokaal.rij(async () => {
    const mijn = await lees(), weg = Object.fromEntries(VOLGORDE.map(s => [s, mijn[s].map(r => r.id)]));
    const hier = {}; for (const s of VOLGORDE) hier[s] = lokaal.mijn ? await lokaal.mijn(s) : [];
    const gelogd = new Set(hier.logs.filter(l => !l.deleted_at).map(l => l.film_key)), daar = {};
    for (const s of VOLGORDE) { const m = metHier(s, srv[s], hier[s], gelogd); daar[s] = m.rijen; weg[s].push(...m.weg) }
    await lokaal.wissel({ schrijf: samenVoorAccount(mijn, daar, account), weg });
    return { overgezet: VOLGORDE.reduce((a, s) => a + mijn[s].length, 0), samengevoegd: VOLGORDE.some(s => srv[s].length) };
  });
}

/**
 * Mag de kopie van vóór het overzetten weg? Na 30 dagen, en alleen als het account nu minstens zoveel
 * films, kijkbeurten en lijsten heeft (telMetWeg) als er toen lokaal waren (anders blijft hij staan, met een waarschuwing).
 * → 'geen' | 'wachten' | 'opruimen' | 'te-weinig'
 */
export function kopieBesluit(kopie, aantalNu, nu = Date.now()) {
  if (!kopie) return 'geen';
  if (nu - kopie.at < KOPIE_DAGEN * 864e5) return 'wachten';
  return genoeg(kopie, aantalNu) ? 'opruimen' : 'te-weinig';
}

/** Heeft het account nu minstens zoveel films, kijkbeurten en lijsten als de kopie? */
const genoeg = (kopie, aantalNu) => ['films_v3', 'logs', 'lists'].every(s => (aantalNu[s] || 0) >= ((kopie.aantal || {})[s] || 0));

/**
 * Bij uitloggen: de kopie bevat persoonsgegevens en de persoon logt misschien nooit meer in op dit toestel. Dus niet
 * 30 dagen wachten, maar meteen weg als alles verstuurd is en het account minstens zoveel heeft (dezelfde telling).
 * → 'geen' | 'blijft' (nog iets niet verstuurd) | 'opruimen' | 'te-weinig'
 */
export function kopieBijUitloggen(kopie, aantalNu, nietVerstuurd) {
  if (!kopie) return 'geen';
  if (nietVerstuurd) return 'blijft';
  return genoeg(kopie, aantalNu) ? 'opruimen' : 'te-weinig';
}
