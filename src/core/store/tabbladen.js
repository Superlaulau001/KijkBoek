// Meer tabbladen naast elkaar (de website). Elk tabblad heeft een eigen geheugen (geheugen.js), maar de opslag delen ze. Drie dingen:
// - meld(ids): "dit heb ik veranderd" aan de andere tabbladen (BroadcastChannel). Die lezen alleen dat opnieuw (index.js).
// - gemist(): is er iets geschreven dat dit tabblad niet weet? Een tabblad dat stilstond (op de achtergrond, of terug met de vorige-knop)
//   krijgt niet elk seintje. Daarom staat er ook een merkteken in localStorage, dat bij elke wijziging verandert.
// - omDeBeurt(fn): één tabblad tegelijk synchroniseert (Web Locks). alleenVersturen(fn): er is nooit meer dan één brok tegelijk onderweg.
// Niets hiervan is nodig om niets kwijt te raken: dat doet bewaren.js, door in dezelfde stap te kijken en te schrijven. Ontbreekt een van
// deze dingen in de browser, dan zie je een wijziging hooguit later. In de iOS-app is er maar één venster: daar doet dit bestand niets.
import { flags } from '../../flags.js';
import { isNative } from '../platform.js';
import { LIMIET } from '../netwerk.js';
import { opStil, opWakker, isStil, alsWakker } from '../levensloop.js';
import { nieuwId } from './records.js';

const KANAAL = 'kb-tabbladen', STAND = 'kb-tabbladen', SLOT = 'kb-sync', WEG = 'kb-versturen', VEEL = 2000;
/** Zo lang wacht een sync hooguit op een ander tabblad. Korter dan het wachten bij uitloggen (core/sessie.js), en niet eindeloos: een
 *  tabblad op de achtergrond kan stil komen te staan terwijl het aan de beurt is. */
export const BEURT = { ms: 6000 };
/** Op een brok dat een ander tabblad verstuurt, wachten we langer: tot dat verzoek zeker voorbij is (netwerk.js breekt het af). Ging ons eigen brok er eerder
 *  langs, dan kwam het zijne daarna nog aan, met de film zoals hij eerst was. Niet eindeloos: Safari zet een tabblad stil zonder het te zeggen. */
export const VERSTUUR = { ms: LIMIET.supabase + 5000 };

/** Kunnen er andere tabbladen zijn? flags.tabbladen uit = noodrem: dan werkt alles als met één tabblad. */
export const meerTabbladen = () => flags.tabbladen !== false && !isNative();

let kanaal = null, luisteraar = null, gezien = null;
const achter = new Set();   // merktekens van een ander tabblad waar wij overheen schreven, en waarvan het seintje nog moet komen
const lees = () => { try { return localStorage.getItem(STAND) } catch (e) { return null } };

function open() {
  if (kanaal) return;
  kanaal = new globalThis.BroadcastChannel(KANAAL);
  kanaal.unref?.();   // alleen in Node (tests): houdt het proces niet wakker
  kanaal.onmessage = e => { if (e.data && e.data.stand) luisteraar(e.data) };
}
/** Luisteren naar de andere tabbladen: fn({ids, stand}). ids = {store: [ids]}, of null: alles kan anders zijn. Zet de browser dit tabblad stil,
 *  dan niet (waarom: levensloop.js); loopt het weer, dan ziet het aan gemist() dat er iets te lezen is. */
export function volg(fn) {
  if (luisteraar || !meerTabbladen() || !globalThis.BroadcastChannel) return;
  luisteraar = fn; open();
  opStil(() => { kanaal.close(); kanaal = null }); opWakker(open);
}

/** Dit tabblad heeft iets op het toestel veranderd. ids = {store: [ids]}; zonder ids (of heel veel): alles kan anders zijn. */
export function meld(ids = null) {
  if (!meerTabbladen()) return;
  const n = ids ? Object.values(ids).reduce((a, l) => a + l.length, 0) : 1;
  if (!n) return;
  const was = lees(); if (was !== gezien) achter.add(was);   // er stond iets nieuws dat wij nog niet kenden: niet vergeten
  const stand = nieuwId();
  try { localStorage.setItem(STAND, stand); gezien = stand } catch (e) { gezien = lees() }
  try { kanaal?.postMessage({ stand, ids: n > VEEL ? null : ids }) } catch (e) {}
}

/** Is er iets geschreven dat dit tabblad (nog) niet weet? */
export const gemist = () => meerTabbladen() && (achter.size > 0 || lees() !== gezien);
/** Vóór het opnieuw lezen van alles: de stand van nu. Geef hem na het lezen aan bijgewerkt(). */
export const standNu = lees;
/** Alles is opnieuw gelezen, vanaf `stand`. */
export function bijgewerkt(stand) { gezien = stand; achter.clear() }
/** Een seintje met `stand` is verwerkt. Staat er al iets nieuwers van een ander, dan komt daar ook nog een seintje van. */
export function verwerkt(stand) { achter.delete(stand); if (lees() === stand) gezien = stand }

/** Het slot vasthouden tot `werk` klaar is, of tot de browser dit tabblad stilzet: anders wachten de andere daarop zolang het stilstaat. */
const vast = werk => (isStil() ? null : new Promise(los => { const af = opStil(los, { eenmalig: true }); werk.then(los, los).finally(af) }));
/**
 * fn() als geen ander tabblad ermee bezig is. Duurt dat te lang, of kent de browser geen Web Locks, dan gewoon doen.
 * Zet de browser dit tabblad stil terwijl het nog in de rij staat, dan gaat het eruit, en weer erin als het loopt: anders kreeg het de beurt
 * zonder er iets mee te kunnen doen, en wachtten de andere tabbladen daar bij elke sync en bij het inloggen op (zo lang als `hooguit`).
 */
export async function omDeBeurt(fn, hooguit = BEURT.ms, naam = SLOT) {
  const slot = meerTabbladen() && globalThis.navigator?.locks;
  if (!slot) return fn();
  let werk = null, eruit;
  do {
    await new Promise(alsWakker); eruit = false;
    const stop = new AbortController(), klok = setTimeout(() => stop.abort(), hooguit), af = opStil(() => { eruit = true; stop.abort() }, { eenmalig: true });
    await slot.request(naam, { signal: stop.signal }, () => { clearTimeout(klok); af(); werk = new Promise(alsWakker).then(fn); return vast(werk) }).catch(() => {});
    clearTimeout(klok); af();
  } while (eruit && !werk);
  return werk || fn();
}
/** Eén brok versturen en het antwoord verwerken, terwijl geen ander tabblad dat doet. Ook als de hele ronde zijn beurt niet kreeg (BEURT). */
export const alleenVersturen = fn => omDeBeurt(fn, VERSTUUR.ms, WEG);
