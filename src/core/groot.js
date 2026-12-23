// Groot scherm: de website op een tablet of laptop (flags.grootScherm). Het menu staat dan links, een scherm gebruikt de hele breedte, een korte
// vraag is een klein venster in het midden, en een gesprek staat naast je gesprekken. Bijna alles daarvan is opmaak: styles/groot.css voor wat
// gedeeld is, en groot.css bij elk onderdeel. Hier staat alleen wat de code ervan moet weten. In de iOS-app en op een telefoon is het altijd klein.
import { flags } from '../flags.js';
import { isNative } from './platform.js';

/** Vanaf deze breedtes (px) verandert er iets. Dezelfde getallen staan in de opmaak. */
export const VANAF = { groot: 700, laptop: 1100, breed: 1700 };

const aan = flags.grootScherm && !isNative() && typeof matchMedia === 'function' && !!globalThis.document?.documentElement;
const breedte = Object.fromEntries(Object.entries(VANAF).map(([naam, px]) => [naam, aan ? matchMedia(`(min-width: ${px}px)`) : null]));
if (aan) document.documentElement.classList.add('groot');   // de opmaak kijkt zelf hoe breed het is; dit zegt alleen dat het mag

/** Tablet of laptop: het menu staat links. */
export const isGroot = () => !!breedte.groot?.matches;
/** Breed genoeg voor twee dingen naast elkaar. */
export const isLaptop = () => !!breedte.laptop?.matches;
/** Zoveel posters staan er naast elkaar in een rooster (op een telefoon drie). */
export const kolommen = () => (breedte.breed?.matches ? 8 : isLaptop() ? 6 : isGroot() ? 4 : 3);
/** Iemand met een muis (en dus een toetsenbord): dan mag een tekstvak meteen klaarstaan. Met een vinger zou het toetsenbord over het scherm schuiven. */
export const metMuis = () => aan && matchMedia('(hover: hover) and (pointer: fine)').matches;
/** fn() als het venster over zo'n grens heen gaat: groter of kleiner gemaakt, of de tablet gedraaid. */
export const opGroot = fn => { for (const m of Object.values(breedte)) m?.addEventListener?.('change', () => fn()) };
