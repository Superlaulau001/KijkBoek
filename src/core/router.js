// Navigatie op één plek: tabs, sheets (schermen die van onderen openschuiven) en benoemde routes.
// Features registreren zich hier (via src/features/index.js). Uitnodigingslinks, pushmeldingen en
// gedeelde filmkaarten gebruiken straks allemaal navigate('naam', {parameters}).

const TABS = [];                 // in volgorde van de tabbalk
const SHEETS = new Map();        // soort → functie die het sheet tekent
const ROUTES = new Map();        // naam → functie(params)
const ADRESSEN = new Map();      // soort sheet → zijn adres op de website
const LAGEN = new Map();         // naam → een laag die geen sheet is, zoals de losse zegel
const luisteraars = [];
let uitleg = () => null;         // zie opAccountNodig

/**
 * Tab registreren.
 * @param {{id:string, view:(sec:HTMLElement)=>void, reset?:()=>void, thuis?:()=>boolean, icon?:string, nav?:boolean, enabled?:()=>boolean, order?:number}} tab
 *   reset = de begin-stand terugzetten (zoekterm, filters, onderdeel) als je langer dan 2 minuten weg was (core/tabstand.js).
 *   thuis = nog eens op de open tab getikt: terug naar het eerste onderdeel (geeft true als de tab daarna nog getekend moet worden).
 *   nav:false = wel een pagina, maar geen knop in de tabbalk (bijv. de kijklijst).
 *   enabled = is deze tab er nu? Een vlag, of alleen als er iets te zien is. Zo niet: geen knop, en via een adres kom je er ook niet.
 *   order = plek in de tabbalk (laag = links), zodat de volgorde niet afhangt van welke feature eerst laadt.
 *   adres = het adres op de website (core/adressen.js): {pad: 'profiel', veld: 'cv', delen: {profiel: '', films: 'films'}, heeft, titel, stand}.
 *     veld = waar S het open onderdeel bewaart (ook de naam van het data-attribuut op de knop); delen = per onderdeel wat er achter pad komt;
 *     heeft(deel) = bestaat dat onderdeel nu (anders het eerste); titel(deel) = de titel van het tabblad; stand = {neem, zet}: wat je verder
 *     instelde (een filter), zodat 'terug' dat weghaalt.
 *   account = waarvoor je hier een account nodig hebt ('profiel'): kijkt iemand rond zonder, dan staat hier de uitleg (features/bezoek).
 */
export function registerTab(tab) {
  if (TABS.some(t => t.id === tab.id)) throw new Error('Tab bestaat al: ' + tab.id);
  TABS.push({ nav: true, icon: tab.id, order: 99, ...tab });
  TABS.sort((a, b) => a.order - b.order);
}
export const tabs = () => TABS;
/** Is deze tab er nu (enabled)? */
export const tabAan = t => !!t && (!t.enabled || !!t.enabled());
/** De tabs met een knop in het menu. */
export const navTabs = () => TABS.filter(t => t.nav && tabAan(t));
export const getTab = id => TABS.find(t => t.id === id);

/**
 * Sheet registreren: registerSheet('film', desc => ...). Een scherm dat het hele venster vult krijgt ook een adres voor de website
 * (core/adressen.js); een korte vraag of een filter niet. adres = {pad, id, van, onder, titel, attr}:
 *   pad = het woord in het adres ('film'). Zonder pad staat dit scherm niet in het adres, maar komt het na verversen wel terug;
 *   id(desc) = wat erachter komt (alleen een id, nooit een naam of zoekwoord); van(id) = de desc bij dat id, of null als het niet kan kloppen;
 *   onder = [tab, deel] die eronder ligt als je via een link binnenkomt, en op = het scherm dat er dan tussen ligt (Instellingen onder 'Taal');
 *   titel(desc) = de titel van het tabblad;
 *   weg(desc) = bestaat het intussen niet meer (dan komt het niet terug);
 *   attr = het data-attribuut van knoppen die dit scherm openen (cmd-klik = nieuw tabblad);
 *   account = waarvoor je hier een account nodig hebt, zoals bij registerTab. Of een functie van desc, als dat per pagina verschilt.
 * Hetzelfde woord mag twee keer: één keer zonder id (/instellingen) en één keer met (/instellingen/taal).
 */
export function registerSheet(soort, draw, adres) {
  if (SHEETS.has(soort)) throw new Error('Sheet bestaat al: ' + soort);
  if (adres?.pad && [...ADRESSEN.values()].some(a => a.pad === adres.pad && !a.id === !adres.id)) throw new Error('Adres bestaat al: ' + adres.pad);
  SHEETS.set(soort, draw); if (adres) ADRESSEN.set(soort, adres);
}
/** Waarvoor dit scherm een account nodig heeft, of niets. d = {k, id}: een open scherm, of een laag uit een adres. */
export const accountVoor = d => { const a = ADRESSEN.get(d.k)?.account; return typeof a === 'function' ? a(d) : a };
/** De functie die een scherm tekent. d = de desc, als het per pagina verschilt of je er een account voor nodig hebt. */
export function getSheet(soort, d = { k: soort }) {
  const s = SHEETS.get(soort);
  if (!s) throw new Error('Onbekend sheet: ' + soort);
  return accountUitleg(accountVoor(d), 'venster') || s;
}

/** fn(wat, soort) → wat er nu op de plek komt van een tab of venster met account: wat, als tekenfunctie; of null: gewoon het scherm zelf (features/bezoek). */
export const opAccountNodig = fn => { uitleg = fn };
export const accountUitleg = (wat, soort) => (wat ? uitleg(wat, soort) : null);

export const sheetAdressen = () => ADRESSEN;

/** Een laag die geen sheet is, maar die de terugknop van de browser wel moet sluiten: {open: () => boolean, sluit}. poort = hij hoort bij het
 *  inlogscherm, dat over de hele app heen ligt. */
export const registerLaag = (naam, laag) => { LAGEN.set(naam, laag) };
export const lagen = () => LAGEN;

/** fn() na elke stap die je zet (core/adres.js houdt zo het adres in de browser bij). */
export const opNavigatie = fn => { luisteraars.push(fn) };
/** 'Je bent ergens anders.' Openen en sluiten van een sheet en render() vertellen dit zelf; alleen nodig als er iets anders wisselt. */
export const genavigeerd = () => { luisteraars.forEach(f => f()) };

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
