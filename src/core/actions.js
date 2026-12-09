// Knoppen koppelen aan functies, met één klik-luisteraar voor de hele app.
// - data-act="naam": een feature registreert registerActions({ naam: (el, e) => ... }).
// - data-<attr>="waarde": registerAttrs({ open: (el, e, waarde) => ... }) voor knoppen die een
//   waarde meedragen (data-open="550", data-person="..."). Naam in camelCase zoals in el.dataset.
// Een knop heeft óf een data-act, óf één zo'n attribuut (nooit meerdere).

const ACTIONS = new Map();
const ATTRS = new Map();

export function registerActions(map) {
  for (const [naam, fn] of Object.entries(map)) {
    if (ACTIONS.has(naam)) throw new Error('Actie bestaat al: ' + naam);
    ACTIONS.set(naam, fn);
  }
}

export function registerAttrs(map) {
  for (const [naam, fn] of Object.entries(map)) {
    if (ATTRS.has(naam)) throw new Error('Attribuut-actie bestaat al: ' + naam);
    ATTRS.set(naam, fn);
  }
}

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
