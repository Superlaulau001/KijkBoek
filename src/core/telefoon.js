// Op een telefoon gebruik je de app, en niet de website (flags.telefoonApp). Wie daar fillem.nl opent, op welk adres ook, ziet alleen een knop naar de App
// Store (features/welkom). De website start er niet: geen opslag, geen inlog, geen service worker. Op een tablet en een laptop verandert er niets.
// Dit gaat vanzelf aan zodra APP_STORE is ingevuld (app.config.js): tot dan valt er niets te downloaden. Het privacybeleid en de voorwaarden zijn losse
// pagina's en blijven op een telefoon gewoon te lezen.
import { APP_STORE } from '../app.config.js';
import { flags } from '../flags.js';
import { bewaardeRijen, haalVlaggen, pasToe } from './opafstand.js';
import { isNative } from './platform.js';

/** Wat voor telefoon is dit? → 'iphone', 'anders' (daar is geen app voor), of '' = geen telefoon. Bij twijfel geen telefoon: dan werkt de website gewoon. */
export function telefoon(g = globalThis) {
  const ua = g.navigator?.userAgent || '';
  if (/iPhone|iPod/.test(ua)) return 'iphone';
  if (/iPad/.test(ua)) return '';   // noemt zich soms ook Mobile
  if (/Mobi/.test(ua)) return 'anders';   // een tablet met Android noemt zich geen Mobile
  // Met 'Vraag om desktopsite' zegt een telefoon dat hij een computer is, maar je tikt nog steeds met je vinger.
  if (!g.matchMedia?.('(pointer: coarse)').matches) return '';
  // Een iPhone zegt dan dat hij een Mac is, en dat zegt een iPad altijd. Het verschil is de scherpte: een iPad heeft 2, een iPhone van nu 3. Niet de
  // schermgrootte, want in een privévenster geeft Safari een verzonnen maat door. Een oudere iPhone met 2 (de 11, de SE) krijgt zo wel de website: liever
  // dat, dan een iPad die er niet in kan.
  if (/Macintosh/.test(ua)) return g.devicePixelRatio >= 3 ? 'iphone' : '';
  // Een Android zegt dan dat hij Linux is. Het scherm en niet het venster, want dat kan op een tablet ook smal zijn. 600 is dezelfde grens als in core/viewport.js.
  return /X11; Linux/.test(ua) && Math.min(g.screen?.width, g.screen?.height) < 600 ? 'anders' : '';
}

/** Alleen op de testserver (npm run telefoon): bekijk het scherm met ?telefoon in het adres, of ?telefoon=anders. Verder doet de testserver niet mee,
 *  want daar probeer je de website zelf uit op je telefoon. */
function proef(g) {
  const q = new URLSearchParams(g.location?.search || '');
  return q.has('telefoon') ? q.get('telefoon') || 'iphone' : '';
}

/** Hoort hier de app, in plaats van de website? → zie telefoon(), of '' = gewoon de website. De iOS-app draait op capacitor://, dus die ziet dit nooit,
 *  ook niet als isNative() het een keer mis heeft: dan kwam niemand meer in de app. */
export function alleenApp({ g = globalThis, store = APP_STORE, dev = import.meta.env?.DEV } = {}) {
  if (!flags.telefoonApp || isNative(g) || !/^https?:$/.test(g.location?.protocol)) return '';
  return dev ? proef(g) : store ? telefoon(g) : '';
}

let teken = () => {};
/** fn(soort) tekent het scherm (features/welkom). */
export const opAlleenApp = fn => { teken = fn };

/** Bij de start, in plaats van de website: het scherm tonen. Daarna één keer kijken of de vlag op afstand uit staat; dan komt de website alsnog. */
export async function toonAlleenApp(soort) {
  teken(soort);
  if (await haalVlaggen() && pasToe(bewaardeRijen(), {}).telefoonApp === false) location.reload();   // pas als dit toestel het onthouden heeft, anders blijft hij herladen
}
