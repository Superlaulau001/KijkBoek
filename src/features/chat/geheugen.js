// Het geheugen van de chat: de lijst met gesprekken en per gesprek de berichten. Per account. Van de vorige keer komen alleen de lijst
// en wat je nog niet verstuurde van het toestel (core/gedeeld/bewaard.js); de berichten zelf blijven daar niet. Ophalen en bijwerken: logic.js. Versturen: versturen.js.
import { onthoudenAccount } from '../../core/auth/index.js';
import { bewaar, bewaard, bewaarPost, post, vergeetPost } from '../../core/gedeeld/bewaard.js';

/** Fouten waarbij opnieuw proberen zin heeft (netwerk); de rest zegt de server zelf (te-snel, kan-niet-sturen…). */
export const NETWERK = new Set(['offline', 'server', 'onbekend']);

/** oud: de lijst is nog die van de vorige keer, van het toestel. Om te laten zien, niet om iets uit af te leiden: wat er niet in staat, kan er best zijn. */
const leeg = van => ({ van, lijst: undefined, oud: false, laadt: false, loopt: null, nogEens: false, fout: null, op: 0, g: new Map() });
let st = leeg(null);
const wie = () => onthoudenAccount()?.id || null;
export function stand() { if (st.van !== wie()) { st = leeg(wie()); vanToestel() } return st }

/** Zoveel gesprekken (nieuwste eerst) blijven er op het toestel. */
const LIJST_HOOGUIT = 50;
/** Zo lang gaat een bericht nog vanzelf weg. 'Ik ben er over tien minuten' moet niet dagen later alsnog aankomen: daarna kies je zelf. wil = toen tikte je op
 *  'Opnieuw sturen': vanaf dan geldt het weer een dag. */
const VANZELF_MS = 864e5;
export const isTeOud = ({ moment, wil }, nu = Date.now()) => nu - (wil ?? moment) >= VANZELF_MS;
/** De app begint: de lijst van de vorige keer (op = 0, dus nooit vers), en wat er nog weg moet. */
function vanToestel(nu = Date.now()) {
  const lijst = bewaard('gesprekken'); if (Array.isArray(lijst)) zetLijst(st, lijst, false);
  for (const { id, gesprek: g, weg, met, ...b } of post(nu)) {
    if (weg) { gesprek(g).weg.set(id, true); continue }
    if (met) gesprek(g).info ??= { ...met, soort: 'twee', kanSturen: true, anderGelezenTot: 0 };   // staat het niet in de lijst, dan weten we zo toch met wie het was
    gesprek(g).berichten.push({ id, volgnr: null, vanMij: true, verwijderd: false, status: 'mislukt', ...b, fout: b.fout || (isTeOud(b, nu) ? 'te-oud' : 'offline') });
  }
}
/** Een bericht dat nog weg moet op het toestel zetten, met erbij aan wie. Een nieuw gesprek kent de server pas als er iets in staat: na een herstart weet dan alleen het
 *  toestel nog met wie het was. */
export function bewaarBericht(g, b) {
  const { gebruikersnaam, weergavenaam } = g.info || {};
  bewaarPost(g.id, { ...b, met: gebruikersnaam ? { gebruikersnaam, weergavenaam } : null });
}
/** Een nieuwe lijst met gesprekken. onthoud = van de server, dus ook op het toestel; anders komt hij daar juist vandaan. */
export function zetLijst(s, lijst, onthoud = true) {
  s.lijst = lijst; s.oud = !onthoud; if (onthoud) bewaar('gesprekken', lijst.slice(0, LIJST_HOOGUIT));
  for (const x of lijst) gesprek(x.id).info = { gebruikersnaam: x.gebruikersnaam, weergavenaam: x.weergavenaam, kanSturen: x.kanSturen, anderGelezenTot: x.anderGelezenTot, soort: x.soort, naam: x.naam, leden: x.leden, gezichten: x.gezichten, quiz: x.quiz };
}
/** Alles vergeten (bij uitloggen en in de tests). */
export function wisStand() { st = leeg(null) }

let bijWijziging = () => {};
/** Wat er moet gebeuren na een wijziging (vrienden/echt-bron.js). */
export const opWijziging = fn => { bijWijziging = fn };
export const wijzig = () => bijWijziging();
let bijDicht = () => {};
/** Wat er moet gebeuren als de server zegt dat je een vriend niet (meer) mag schrijven (vrienden/echt-bron.js): waarom is dat? */
export const opDicht = fn => { bijDicht = fn };
export const meldDicht = () => bijDicht();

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
  for (const b of nieuw) if (opId.has(b.id) && opId.get(b.id).volgnr == null) vergeetPost(b.id);   // dat was dus toch aangekomen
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
  if (b?.moment < l.laatste?.moment) return;   // het was toch al aangekomen, en daarna kwam er meer
  if (b) { l.laatste = { volgnr: b.volgnr, vanMij: true, tekst: b.tekst, filmId: b.filmId, verwijderd: false, moment: b.moment }; l.gelezenTot = b.volgnr; l.moment = b.moment }
  s.lijst = [l, ...s.lijst.filter(x => x !== l)];
}
