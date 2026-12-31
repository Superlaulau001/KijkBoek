// Knoppen koppelen aan functies, met één klik-luisteraar voor de hele app.
// - data-act="naam": een feature registreert registerActions({ naam: (el, e) => ... }).
// - data-<attr>="waarde": registerAttrs({ open: (el, e, waarde) => ... }) voor knoppen die een
//   waarde meedragen (data-open="550", data-person="..."). Naam in camelCase zoals in el.dataset.
// Een knop heeft óf een data-act, óf één zo'n attribuut (nooit meerdere).
// Is er een account voor nodig, zeg dat er dan bij: registerActions({…}, { account: 'lijst' }) voor alles in één keer, of per knop
// { account: { wadd: 'kijklijst' } }. Kijkt iemand rond zonder account, dan komt in plaats daarvan de vraag om er een te maken (features/bezoek).
// Schuift na een tik het volgende uit een lijst op die plek (het volgende verzoek), noem die knop dan bij { perStuk: ['vrJa'] }: zie VERSCHOVEN.

/** Zo lang (ms) moet 'Tik nogmaals om …' er staan voordat de tweede tik telt: een snelle dubbeltik is geen ja. */
export const BEDENKTIJD = 600;
const gevraagd = new WeakMap();   // object → {naam: tijdstip van de vraag}
/** Stel de vraag: o[naam] = wat (truthy). Het scherm laat dan 'Tik nogmaals …' zien. */
export function vraagZeker(o, naam, wat = true) { o[naam] = wat; gevraagd.set(o, { ...gevraagd.get(o), [naam]: performance.now() }) }
/**
 * Voor een knop die pas na een tweede tik iets doet (wissen, verwijderen). De eerste keer stelt dit de vraag en geeft false: teken
 * opnieuw. Daarna true, maar alleen als de vraag er al BEDENKTIJD stond.
 */
export function zeker(o, naam, wat = true) {
  if (o[naam] !== wat) { vraagZeker(o, naam, wat); return false }
  return performance.now() - (gevraagd.get(o)?.[naam] ?? 0) >= BEDENKTIJD;
}

/** Zo lang (ms) telt een tweede tik op dezelfde plek niet als daar intussen een andere knop staat: na 'Vraag' stond er 'Intrekken', en na een vinkje het
 *  verzoek van iemand anders. De tijd gaat in als klaar is wat de eerste tik deed, want dan verandert het scherm. PLEK = hoeveel px je vinger mag schelen. */
export const VERSCHOVEN = 500;
const PLEK = 30;

const bezig = new Set();
/** Eén keer tegelijk: loopt `naam` nog (een dubbeltik op een knop die op de server wacht), dan gebeurt er niets. */
export async function eenKeer(naam, werk) {
  if (bezig.has(naam)) return undefined;
  bezig.add(naam);
  try { return await werk() } finally { bezig.delete(naam) }
}

const ACTIONS = new Map();
const ATTRS = new Map();
const PER_STUK = new Set();   // knoppen waarbij de waarde bepaalt om wie of wat het gaat

let houTegen = () => false;
/** fn(wat) → true als een knop met account: wat nu niet mag; fn vertelt dan zelf waarom (features/bezoek). */
export const bewaakAccount = fn => { houTegen = fn };
/** Voor wat geen knop is (de sterren van een losse zegel). true = het mag nu niet, en de vraag staat er al. */
export const accountNodig = wat => houTegen(wat);

function zetErbij(lijst, soort, map, account) {
  if (account && typeof account === 'object') for (const naam of Object.keys(account)) if (!map[naam]) throw new Error('Account voor een onbekende knop: ' + naam);
  for (const [naam, fn] of Object.entries(map)) {
    if (lijst.has(naam)) throw new Error(soort + ' bestaat al: ' + naam);
    const wat = typeof account === 'string' ? account : account?.[naam];
    lijst.set(naam, wat ? (...a) => (houTegen(wat) ? undefined : fn(...a)) : fn);
  }
}
export const registerActions = (map, { account } = {}) => zetErbij(ACTIONS, 'Actie', map, account);
export function registerAttrs(map, { account, perStuk = [] } = {}) {
  for (const naam of perStuk) { if (!map[naam]) throw new Error('perStuk voor een onbekende knop: ' + naam); PER_STUK.add(naam) }
  zetErbij(ATTRS, 'Attribuut-actie', map, account);
}

/** Voer de actie `naam` uit als die bestaat. Geeft true als hij is afgehandeld. */
export function dispatch(naam, el, e) {
  const fn = naam && ACTIONS.get(naam);
  if (!fn) return false;
  fn(el, e);
  return true;
}

/** Wat doet deze knop? data-act eerst, dan de attributen. → {naam, fn, waarde} of null */
function wat(b) {
  const act = b.dataset.act; if (act && ACTIONS.has(act)) return { naam: act, fn: ACTIONS.get(act) };
  for (const [naam, fn] of ATTRS) { const waarde = b.dataset[naam]; if (waarde !== undefined && waarde !== '') return { naam, fn, waarde } }
  return null;
}
/** Handel een klik op element b af. Geeft true als er iets gebeurde. */
export function handle(b, e) {
  const k = wat(b); if (!k) return false;
  k.fn(b, e, k.waarde); return true;
}

/** Eén klik-luisteraar voor de hele app. */
export function listen(root = document) {
  let vorige = null;   // de laatste tik: {naam, waarde, x, y, op}
  root.addEventListener('click', e => {
    const b = e.target.closest('button,[data-act]'), k = b && b.tagName !== 'A' && wat(b); if (!k) return;
    const nu = performance.now(), v = vorige, tik = !!e.detail;   // het toetsenbord en .click() hebben geen plek op het scherm
    if (tik && v && nu - v.op < VERSCHOVEN && Math.abs(e.clientX - v.x) <= PLEK && Math.abs(e.clientY - v.y) <= PLEK
      && (k.naam !== v.naam || (PER_STUK.has(k.naam) && k.waarde !== v.waarde))) return;
    const deze = vorige = tik ? { ...k, x: e.clientX, y: e.clientY, op: nu } : null, klaar = () => { deze.op = performance.now() };
    const uit = k.fn(b, e, k.waarde); if (deze && uit?.finally) uit.finally(klaar);   // finally: gaat er iets mis, dan blijft dat een gewone foutmelding
  });
}
