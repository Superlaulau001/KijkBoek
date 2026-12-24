// Het geheugen van de chat: de lijst met gesprekken en per gesprek de berichten. Alleen zolang de app draait, en per account: een ander
// account begint leeg. Ophalen en bijwerken: logic.js. Versturen: versturen.js.
import { onthoudenAccount } from '../../core/auth/index.js';

/** Fouten waarbij opnieuw proberen zin heeft (netwerk); de rest zegt de server zelf (te-snel, kan-niet-sturen…). */
export const NETWERK = new Set(['offline', 'server', 'onbekend']);

const leeg = van => ({ van, lijst: undefined, laadt: false, loopt: null, nogEens: false, fout: null, op: 0, g: new Map() });
let st = leeg(null);
const wie = () => onthoudenAccount()?.id || null;
export function stand() { if (st.van !== wie()) st = leeg(wie()); return st }
/** Alles vergeten (bij uitloggen en in de tests). */
export function wisStand() { st = leeg(null) }

let bijWijziging = () => {};
/** Wat er moet gebeuren na een wijziging (vrienden/echt-bron.js). */
export const opWijziging = fn => { bijWijziging = fn };
export const wijzig = () => bijWijziging();

/**
 * Het gesprek in het geheugen (maakt een leeg als het er nog niet is). info: {gebruikersnaam, weergavenaam, kanSturen}
 * tot = tot welk volgnummer je alles van de server hebt. Je eigen net verstuurde bericht telt niet mee: daar kan er een van een ander vóór zitten.
 * sein = het laagste nummer waarvan een seintje kwam en dat je nog niet hebt. oud = de app was weg: ook wat er al stond opnieuw ophalen. op = wanneer dat voor
 * het laatst gebeurde.
 * weg = berichten die niet verstuurd leken en die je weghaalde: id → moet dat nog op de server.
 * loopt = de ronde die nu ophaalt, nogEens = daarna nog één. rij = het versturen, na elkaar.
 * las = tot waar je las, gelezenGemeld = tot waar je dat doorgaf; gelezenWacht = tot waar dat mislukte en nog moet.
 */
export function gesprek(id) {
  const s = stand();
  if (!s.g.has(id)) s.g.set(id, { id, berichten: [], geladen: false, laadt: false, loopt: null, nogEens: false, meer: false, laadtMeer: false, fout: null, info: null,
    tot: 0, sein: 0, oud: false, op: 0, weg: new Map(), rij: Promise.resolve(), las: 0, gelezenGemeld: 0, gelezenWacht: 0 });
  return s.g.get(id);
}

/** Op volgnummer; wat nog niet verstuurd is onderaan, in de volgorde waarin je het typte. */
export const opVolgorde = lijst => lijst.sort((a, b) => (a.volgnr ?? Infinity) - (b.volgnr ?? Infinity) || a.moment - b.moment);
/** Berichten van de server erbij: bestaande (zelfde id) vervangen, wachtende eigen berichten blijven onderaan. Wat jij al weghaalde komt niet terug met tekst en al. */
export function voegToe(g, nieuw) {
  const opId = new Map(g.berichten.map(b => [b.id, b]));
  for (const b of nieuw) opId.set(b.id, g.weg.has(b.id) ? { ...b, tekst: '', filmId: null, verwijderd: true } : b);
  g.berichten = opVolgorde([...opId.values()]);
}
/**
 * Wat de server na nummer na heeft, komt in de plaats van wat wij daar hadden: wat hij niet meer noemt, is weg. Wat nog verstuurd moet worden blijft, en ook wat van
 * jou net aankwam: dat kon dit antwoord nog niet weten. Heeft de server minder dan wij, dan is hij teruggezet naar een backup, of verwijderde iemand zijn account.
 * Dan geldt van alles alleen nog wat hij zegt, ook tot waar je las.
 */
export function vervang(g, rijen, na) {
  const tot = hoogste(rijen, na), minder = tot < g.tot;
  g.berichten = g.berichten.filter(b => b.volgnr == null || b.volgnr <= na || (b.vanMij && b.volgnr > tot && !minder));
  voegToe(g, rijen); g.tot = tot; if (minder) Object.assign(g, { las: 0, gelezenGemeld: 0, nogEens: true });
}
/** Alles wat van de server kwam vergeten, zodat het opnieuw geladen wordt, ook als er nu nog iets onderweg is. Wat je nog niet verstuurde, blijft. */
export const vergeetGeladen = g => Object.assign(g, { berichten: g.berichten.filter(b => b.volgnr == null), geladen: false, oud: true, nogEens: true, tot: 0, las: 0, gelezenGemeld: 0 });
/** Het hoogste volgnummer in deze berichten, en minstens min. */
export const hoogste = (berichten, min) => berichten.reduce((m, b) => Math.max(m, b.volgnr || 0), min);

/** Hoe iemand heet die je alleen uit een groep kent: dat staat bij zijn berichten. (null = daar kennen we hem ook niet van) */
export function naamUitGroep(gebruikersnaam) {
  for (const g of stand().g.values()) { const b = g.berichten.findLast(x => x.gebruikersnaam === gebruikersnaam); if (b?.weergavenaam) return b.weergavenaam }
  return null;
}

/** Het laatste bericht in de lijst bijwerken na versturen of verwijderen (de volgende keer haalt de lijst het echt op). */
export function werkLijstBij(id, b) {
  const s = stand(), l = (s.lijst || []).find(x => x.id === id);
  if (!l) { s.op = 0; return }   // nieuw gesprek: de lijst bij de volgende keer opnieuw
  if (b) { l.laatste = { volgnr: b.volgnr, vanMij: true, tekst: b.tekst, filmId: b.filmId, verwijderd: false, moment: b.moment }; l.gelezenTot = b.volgnr; l.moment = b.moment }
  s.lijst = [l, ...s.lijst.filter(x => x !== l)];
}
