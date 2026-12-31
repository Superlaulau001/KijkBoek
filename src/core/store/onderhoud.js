// Opruimwerk van core/store rond accounts (apart gezet zodat store/index.js klein blijft). Alleen index.js gebruikt dit.
// - Records van andere accounts op dit toestel (sessie kwijt, daarna logde een ander in): weg als alles verstuurd is. Hun kopie dan ook.
//   Logt er niemand in, dan pas na 30 dagen: wie zijn account op een ander toestel verwijderde, komt hier niet meer terug.
//   Was je hier je account aan het verwijderen en weten we niet of dat lukte (het spoor in auth/poortstand.js), dan na 30 dagen ook wat niet verstuurd is.
// - De kopie van vóór het overzetten (kopie.js): na 30 dagen, of bij uitloggen meteen, als het account genoeg heeft. Nooit zolang er nog films van vóór de
//   accounts staan: de kopie is het enige wat zegt van wie die zijn. Zonder kopie gingen ze mee met wie hier daarna inlogt.
// - Alles gewist of account verwijderd: die films van hem ook, en dan pas de kopie.
// - Wijzigingen die de server blijvend weigert: op verzoek weggooien, daarna haalt de sync de serverversie op.
import { VOLGORDE, TABELLEN, wachtOpServer } from './servervorm.js';
import { LOKAAL } from '../auth/local.js';
import { onthoudenAccount } from '../auth/index.js';
import { verwijderSpoor, wisSpoor } from '../auth/poortstand.js';
import { wisCursors, syncCursors, verwijderVan } from './accountopslag.js';
import { leesKopie, wisKopie } from './kopie.js';
import { kopieBesluit, kopieBijUitloggen, telMetWeg } from './adopt.js';
import { nogOpen, inGat } from './teruggezet.js';

export const VERLATEN_DAGEN = 30;

/**
 * Welke records van andere accounts (niet `huidig`, niet de lokale films) mogen weg? Een account met iets dat nog niet
 * verstuurd is (dirty), blijft helemaal staan: dat gaat mee als dat account weer inlogt. Alleen je foto, je naam en je zin op Profiel tellen niet mee: die kan de
 * server nog niet krijgen (wachtOpServer), en dan bleef alles van dat account voor altijd staan. Puur.
 * per = {store: [records]}, houd(record) = nog een reden om te blijven, opgegeven(id) = niet verstuurd telt niet meer → {weg: {store: [ids]}, accounts: [ids die weg gaan], blijft: [ids die blijven]}
 */
export function andereAccounts(per, huidig, houd = () => false, opgegeven = () => false) {
  const ander = r => r.user_id !== huidig && r.user_id !== LOKAAL.id;
  const vuil = new Set(), alle = new Set();
  for (const s of VOLGORDE) for (const r of per[s] || []) if (ander(r)) { alle.add(r.user_id); if ((r.dirty && !wachtOpServer(s, r) && !opgegeven(r.user_id)) || houd(r)) vuil.add(r.user_id) }
  const weg = Object.fromEntries(VOLGORDE.map(s => [s, (per[s] || []).filter(r => ander(r) && !vuil.has(r.user_id)).map(r => r.id)]));
  return { weg, accounts: [...alle].filter(id => !vuil.has(id)), blijft: [...vuil] };
}

/**
 * andereAccounts op het toestel uitvoeren (local = store/local.js), ook hun sync-cursors. In de schrijfrij aanroepen. Is er niemand ingelogd (huidig is de
 * lokale gebruiker), dan blijft een account waar dit toestel de laatste 30 dagen nog iets van ophaalde. merk = de rij 'teruggezet' (server.js): is de
 * server iets kwijt dat hier nog staat, dan blijft dat account ook, want dit kan de enige kopie zijn.
 */
export async function ruimAndereAccountsOp(local, huidig, merk = null, nu = Date.now()) {
  const niemand = !huidig || huidig === LOKAAL.id, per = {}, stand = new Map(), elders = (onthoudenAccount() || {}).id;   // elders: net ingelogd in een ander tabblad
  const van1 = id => {
    if (!stand.has(id)) {
      const c = syncCursors(id), gezien = Math.max(0, ...VOLGORDE.map(s => c.get(TABELLEN[s])).map(x => (x && (x.gesynct || Date.parse(x.at))) || 0));
      const oud = nu - gezien >= VERLATEN_DAGEN * 864e5; stand.set(id, { g: nogOpen(merk, c), recent: niemand && !oud, opgegeven: oud && id === verwijderSpoor() });
    }
    return stand.get(id);
  };
  for (const s of VOLGORDE) per[s] = await local.alleRecords(s);
  const { weg, accounts, blijft } = andereAccounts(per, huidig, r => r.user_id === elders || van1(r.user_id).recent || inGat(r, van1(r.user_id).g), id => van1(id).opgegeven);
  const van = id => Object.fromEntries(VOLGORDE.map(s => [s, per[s].filter(r => r.user_id === id)]));
  for (const id of accounts) await (van1(id).opgegeven ? wisOudeVan(local, id) : ruimKopieOp(local, id, telMetWeg(van(id)), { uitloggen: true }));
  if (accounts.length) await local.verwijder(weg);
  accounts.forEach(id => wisCursors(id)); if (accounts.includes(verwijderSpoor())) wisSpoor();
  if (blijft.length && !niemand) console.warn('Records van een ander account blijven staan: nog niet (allemaal) verstuurd.', blijft.length);
  return { accounts, blijft };
}

/**
 * De kopie van vóór het overzetten opruimen als hij van `account` is. Gewoon: na 30 dagen (kopieBesluit); bij
 * uitloggen meteen als alles verstuurd is (kopieBijUitloggen). aantalNu = telMetWeg(...) van het account op dit toestel.
 */
export async function ruimKopieOp(local, account, aantalNu, { uitloggen = false, nietVerstuurd = 0 } = {}) {
  const k = await leesKopie(); if (!k || k.account !== account) return 'geen';
  if (await heeftOude(local)) return 'blijft';
  const b = uitloggen ? kopieBijUitloggen(k, aantalNu, nietVerstuurd) : kopieBesluit(k, aantalNu);
  if (b === 'opruimen') await wisKopie();
  if (b === 'te-weinig') console.warn('Kopie van vóór het overzetten blijft staan: het account heeft minder records dan toen.');
  return b;
}

/** Staan er nog films (of lijsten, voorkeuren) van vóór de accounts, die nog niet zijn overgezet? */
async function heeftOude(local) { for (const s of VOLGORDE) if ((await local.recordsVan(s, LOKAAL.id)).length) return true; return false }

/**
 * Wat er van vóór het account van `id` nog op dit toestel staat, echt weg: zijn films die nog niet waren overgezet, en daarna de kopie. Zegt de kopie dat ze van
 * een ander zijn, of is er geen kopie, dan blijven ze staan. op = alleen als ze van vóór dit moment zijn ('Alles wissen' op een ander toestel, servertijd).
 */
export async function wisOudeVan(local, id, op = null) {
  const k = await leesKopie(); if (!k || k.account !== id || (op && (k.sinds || k.at) > Date.parse(op))) return;
  await verwijderVan(local, LOKAAL.id); await wisKopie();
}

/**
 * Geweigerde wijzigingen weggooien. fouten = de laatste sync-ronde ([{store, id, updated_at}]). Alleen records die nog
 * precies die versie hebben (en dirty zijn): wat intussen weer is aangepast, krijgt eerst een nieuwe kans.
 * De cursor van die tabellen gaat terug, zodat de volgende sync de versie van de server (als die er is) weer ophaalt.
 * In de schrijfrij aanroepen. → aantal weggegooid
 */
export async function gooiGeweigerdWeg(local, fouten, cursors) {
  const weg = {}; let n = 0;
  for (const s of VOLGORDE) {
    const versie = new Map(fouten.filter(f => f.store === s).map(f => [f.id, f.updated_at]));
    if (!versie.size) continue;
    weg[s] = (await local.alleRecords(s)).filter(r => r.dirty && versie.get(r.id) === r.updated_at).map(r => r.id);
    if (weg[s].length) { n += weg[s].length; cursors.set(TABELLEN[s], null) }
  }
  await local.verwijder(weg);
  return n;
}
