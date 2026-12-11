// Levensloop van de app: één plek die weet of de app op de voorgrond staat en of er internet is.
// Iedereen die iets moet doen als de app terugkomt (sync, nieuwe dag, bewaarronde, update) of als het internet
// terugkomt, meldt zich hier aan. Zo kan straks de live verbinding voor chat ook netjes aan/uit (fase 2).
//
// Bronnen: in de browser 'visibilitychange', 'pageshow' (terug uit de paginacache) en 'online'/'offline'.
// In de iOS-app komt daar 'appStateChange' van @capacitor/app bij: betrouwbaarder in de iOS-app, en ook bij het
// Bedieningspaneel of de appkiezer. Komen beide bronnen, dan sein je toch maar één keer (we kijken of de stand
// echt verandert).
import { isNative } from './platform.js';

/** Maakt een levensloop op deze bronnen. Los te maken voor de tests; de app gebruikt de vaste hieronder. */
export function maakLevensloop({ doc = globalThis.document, win = globalThis, nav = globalThis.navigator } = {}) {
  const lijsten = { voorgrond: new Set(), achtergrond: new Set(), online: new Set(), offline: new Set() };
  let voor = !doc || doc.visibilityState !== 'hidden';
  let online = nav?.onLine !== false;

  const sein = soort => {
    for (const fn of [...lijsten[soort]]) {
      try { fn() } catch (e) { console.error(`Levensloop (${soort}):`, e) }   // één fout houdt de rest niet tegen
    }
  };
  const zetVoor = (nu, altijd = false) => {
    if (nu === voor && !altijd) return;
    voor = nu; sein(nu ? 'voorgrond' : 'achtergrond');
  };
  const zetOnline = nu => { if (nu === online) return; online = nu; sein(nu ? 'online' : 'offline') };

  doc?.addEventListener?.('visibilitychange', () => zetVoor(doc.visibilityState !== 'hidden'));
  // terug uit de paginacache (Safari 'vorige pagina'): de pagina was weg, ook al zegt de zichtbaarheid niets nieuws
  win?.addEventListener?.('pageshow', e => { if (e.persisted) zetVoor(true, true) });
  win?.addEventListener?.('online', () => zetOnline(true));
  win?.addEventListener?.('offline', () => zetOnline(false));

  const aanmelden = soort => (fn, { eenmalig = false } = {}) => {
    const f = eenmalig ? () => { lijsten[soort].delete(f); fn() } : fn;
    lijsten[soort].add(f);
    return () => lijsten[soort].delete(f);
  };

  return {
    /** fn() als de app weer naar voren komt (niet bij de start). Geeft een afmeld-functie terug. */
    opVoorgrond: aanmelden('voorgrond'),
    /** fn() als de app naar de achtergrond gaat (of het Bedieningspaneel ervoor komt, in de iOS-app). */
    opAchtergrond: aanmelden('achtergrond'),
    /** fn() als het internet terugkomt. Met {eenmalig: true} maar één keer. */
    opOnline: aanmelden('online'),
    /** fn() als het internet wegvalt. */
    opOffline: aanmelden('offline'),
    isVoorgrond: () => voor,
    isOnline: () => nav?.onLine !== false,   // altijd de echte stand van nu
    /** Voor de iOS-bron (en de tests): de app is actief of niet. */
    zetActief: actief => zetVoor(!!actief),
  };
}

const L = maakLevensloop();
export const { opVoorgrond, opAchtergrond, opOnline, opOffline, isVoorgrond, isOnline } = L;

// iOS-app: de stand van de app zelf. Pas laden als we echt in de app draaien (op het web is de plugin overbodig).
if (isNative()) {
  import('@capacitor/app')
    .then(({ App }) => App.addListener('appStateChange', ({ isActive }) => L.zetActief(isActive)))
    .catch(e => console.warn('Levensloop: @capacitor/app niet beschikbaar, alleen visibilitychange:', e));
}
