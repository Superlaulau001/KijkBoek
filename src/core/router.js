// Navigatie op één plek: tabs, sheets (schermen die van onderen openschuiven) en benoemde routes.
// Features registreren zich hier (via src/features/index.js). Uitnodigingslinks, pushmeldingen en
// gedeelde filmkaarten gebruiken straks allemaal navigate('naam', {parameters}).

const TABS = [];                 // in volgorde van de tabbalk
const SHEETS = new Map();        // soort → functie die het sheet tekent
const ROUTES = new Map();        // naam → functie(params)

/**
 * Tab registreren.
 * @param {{id:string, view:(sec:HTMLElement)=>void, reset?:()=>void, thuis?:()=>boolean, icon?:string, nav?:boolean, order?:number}} tab
 *   reset = de begin-stand terugzetten (zoekterm, filters, onderdeel) als je langer dan 2 minuten weg was (core/tabstand.js).
 *   thuis = nog eens op de open tab getikt: terug naar het eerste onderdeel (geeft true als er iets veranderde).
 *   nav:false = wel een pagina, maar geen knop in de tabbalk (bijv. de kijklijst).
 *   order = plek in de tabbalk (laag = links), zodat de volgorde niet afhangt van welke feature eerst laadt.
 */
export function registerTab(tab) {
  if (TABS.some(t => t.id === tab.id)) throw new Error('Tab bestaat al: ' + tab.id);
  TABS.push({ nav: true, icon: tab.id, order: 99, ...tab });
  TABS.sort((a, b) => a.order - b.order);
}
export const tabs = () => TABS;
export const navTabs = () => TABS.filter(t => t.nav);
export const getTab = id => TABS.find(t => t.id === id);

/** Sheet registreren: registerSheet('film', desc => ...). */
export function registerSheet(soort, draw) {
  if (SHEETS.has(soort)) throw new Error('Sheet bestaat al: ' + soort);
  SHEETS.set(soort, draw);
}
export function getSheet(soort) {
  const s = SHEETS.get(soort);
  if (!s) throw new Error('Onbekend sheet: ' + soort);
  return s;
}

/** Route registreren: registerRoute('film', ({id}) => ...). */
export function registerRoute(naam, fn) {
  if (ROUTES.has(naam)) throw new Error('Route bestaat al: ' + naam);
  ROUTES.set(naam, fn);
}

/** Ga naar een route, bijv. navigate('film', {id: 550}). Geeft false als de route onbekend is. */
export function navigate(naam, params = {}) {
  const fn = ROUTES.get(naam);
  if (!fn) { console.warn('Onbekende route:', naam); return false; }
  fn(params);
  return true;
}
