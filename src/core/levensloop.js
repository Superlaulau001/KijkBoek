// Levensloop van de app: één plek die weet of de app op de voorgrond staat en of er internet is.
// Iedereen die iets moet doen als de app terugkomt (sync, nieuwe dag, bewaarronde, update) of als het internet
// terugkomt, meldt zich hier aan. Zo kan straks de live verbinding voor chat ook netjes aan/uit (fase 2).
//
// Bronnen: in de browser 'visibilitychange', 'pageshow' (terug uit de paginacache) en 'online'/'offline'.
// In de iOS-app komt daar 'appStateChange' van @capacitor/app bij: betrouwbaarder in de iOS-app, en ook bij het
// Bedieningspaneel of de appkiezer. Komen beide bronnen, dan sein je toch maar één keer (we kijken of de stand
// echt verandert).
// Chrome zet een tabblad dat lang op de achtergrond staat helemaal stil ('freeze', 'resume'). Er loopt dan niets meer, behalve een seintje
// van een ander tabblad. Begin je daarop aan IndexedDB, dan komt dat nooit af, en kan geen enkel ander tabblad nog iets bewaren (nagespeeld,
// tools/rooktest/tabbladen.mjs). Daarom: opStil, opWakker, isStil en alsWakker.
// Verborgen is strenger dan achtergrond: je kunt de app echt niet meer zien, of (website) je bent in een ander venster bezig. Het Bedieningspaneel, een
// melding en een batterijwaarschuwing tellen niet. De filmquiz gebruikt dit: ga je tijdens een vraag weg, dan telt die vraag niet.
import { isNative } from './platform.js';

/** Een ander venster telt pas als je daar na zoveel ms nog bent: een verkeerde klik is geen weggaan. */
export const ANDER_VENSTER = 1000;

/** Maakt een levensloop op deze bronnen. Los te maken voor de tests; de app gebruikt de vaste hieronder. */
export function maakLevensloop({ doc = globalThis.document, win = globalThis, nav = globalThis.navigator, vensters = !isNative() } = {}) {
  const lijsten = { voorgrond: new Set(), achtergrond: new Set(), online: new Set(), offline: new Set(), stil: new Set(), wakker: new Set(), verborgen: new Set(), zichtbaar: new Set() };
  let voor = !doc || doc.visibilityState !== 'hidden';
  let online = nav?.onLine !== false, stil = false, weg = !voor, venster = 0;

  const sein = soort => {
    for (const fn of [...lijsten[soort]]) {
      try { fn() } catch (e) { console.error(`Levensloop (${soort}):`, e) }   // één fout houdt de rest niet tegen
    }
  };
  const zetStil = nu => { if (nu === stil) return; stil = nu; sein(nu ? 'stil' : 'wakker') };
  const zetVoor = (nu, altijd = false) => {
    if (nu) zetStil(false);   // je ziet hem: dan loopt hij ook
    if (nu === voor && !altijd) return;
    voor = nu; sein(nu ? 'voorgrond' : 'achtergrond');
  };
  const zetOnline = nu => { if (nu === online) return; online = nu; sein(nu ? 'online' : 'offline') };
  const zetWeg = nu => { clearTimeout(venster); if (nu === weg) return; weg = nu; sein(nu ? 'verborgen' : 'zichtbaar') };

  doc?.addEventListener?.('visibilitychange', () => { const zien = doc.visibilityState !== 'hidden'; zetWeg(!zien); zetVoor(zien) });
  if (vensters) {   // alleen op de website: een iPhone-app heeft geen andere vensters
    win?.addEventListener?.('blur', () => { clearTimeout(venster); venster = setTimeout(() => { if (doc?.hasFocus?.() === false) zetWeg(true) }, ANDER_VENSTER) });
    win?.addEventListener?.('focus', () => { if (doc?.visibilityState !== 'hidden') zetWeg(false) });
  }
  doc?.addEventListener?.('freeze', () => zetStil(true));
  doc?.addEventListener?.('resume', () => zetStil(false));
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
    /** fn() als de browser dit tabblad stilzet, en als het weer loopt (nog vóór opVoorgrond). */
    opStil: aanmelden('stil'),
    opWakker: aanmelden('wakker'),
    /** fn() als je de app echt niet meer ziet, of op de website in een ander venster bezig bent; en als je terug bent. */
    opVerborgen: aanmelden('verborgen'),
    opZichtbaar: aanmelden('zichtbaar'),
    /** fn() nu meteen; staat dit tabblad stil, dan zodra het weer loopt. */
    alsWakker: fn => { if (stil) aanmelden('wakker')(fn, { eenmalig: true }); else fn() },
    isStil: () => stil,
    isVerborgen: () => weg,
    isVoorgrond: () => voor,
    isOnline: () => nav?.onLine !== false,   // altijd de echte stand van nu
    /** Voor de iOS-bron (en de tests): de app is actief of niet. */
    zetActief: actief => zetVoor(!!actief),
  };
}

const L = maakLevensloop();
export const { opVoorgrond, opAchtergrond, opOnline, opOffline, opStil, opWakker, opVerborgen, opZichtbaar, isStil, isVerborgen, alsWakker, isVoorgrond, isOnline } = L;

// iOS-app: de stand van de app zelf. Pas laden als we echt in de app draaien (op het web is de plugin overbodig).
if (isNative()) {
  import('@capacitor/app')
    .then(({ App }) => App.addListener('appStateChange', ({ isActive }) => L.zetActief(isActive)))
    .catch(e => console.warn('Levensloop: @capacitor/app niet beschikbaar, alleen visibilitychange:', e));
}
