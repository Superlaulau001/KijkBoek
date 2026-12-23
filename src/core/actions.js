// Knoppen koppelen aan functies, met één klik-luisteraar voor de hele app.
// - data-act="naam": een feature registreert registerActions({ naam: (el, e) => ... }).
// - data-<attr>="waarde": registerAttrs({ open: (el, e, waarde) => ... }) voor knoppen die een
//   waarde meedragen (data-open="550", data-person="..."). Naam in camelCase zoals in el.dataset.
// Een knop heeft óf een data-act, óf één zo'n attribuut (nooit meerdere).
// Is er een account voor nodig, zeg dat er dan bij: registerActions({…}, { account: 'lijst' }) voor alles in één keer, of per knop
// { account: { wadd: 'kijklijst' } }. Kijkt iemand rond zonder account, dan komt in plaats daarvan de vraag om er een te maken (features/bezoek).

const ACTIONS = new Map();
const ATTRS = new Map();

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
export const registerAttrs = (map, { account } = {}) => zetErbij(ATTRS, 'Attribuut-actie', map, account);

/** Voer de actie `naam` uit als die bestaat. Geeft true als hij is afgehandeld. */
export function dispatch(naam, el, e) {
  const fn = naam && ACTIONS.get(naam);
  if (!fn) return false;
  fn(el, e);
  return true;
}

/** Handel een klik op element b af (data-act eerst, dan de attributen). Geeft true als er iets gebeurde. */
export function handle(b, e) {
  if (dispatch(b.dataset.act, b, e)) return true;
  for (const [naam, fn] of ATTRS) {
    const v = b.dataset[naam];
    if (v !== undefined && v !== '') { fn(b, e, v); return true; }
  }
  return false;
}

/** Eén klik-luisteraar voor de hele app. */
export function listen(root = document) {
  root.addEventListener('click', e => {
    const b = e.target.closest('button,[data-act]');
    if (!b || b.tagName === 'A') return;
    handle(b, e);
  });
}
