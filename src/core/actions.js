// Knoppen koppelen aan functies. In de HTML staat alleen data-act="naam";
// een feature registreert: registerActions({ 'kijklijst-aan': (el, e) => ... }).
// Tijdens de herbouw roept de oude klik-afhandelaar eerst dispatch() aan; in stap 9
// neemt listen() het helemaal over.

const ACTIONS = new Map();

export function registerActions(map) {
  for (const [naam, fn] of Object.entries(map)) {
    if (ACTIONS.has(naam)) throw new Error('Actie bestaat al: ' + naam);
    ACTIONS.set(naam, fn);
  }
}

/** Voer de actie `naam` uit als die bestaat. Geeft true als hij is afgehandeld. */
export function dispatch(naam, el, e) {
  const fn = naam && ACTIONS.get(naam);
  if (!fn) return false;
  fn(el, e);
  return true;
}

/** Eén klik-luisteraar voor de hele app (na de herbouw). */
export function listen(root = document) {
  root.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (el) dispatch(el.dataset.act, el, e);
  });
}
