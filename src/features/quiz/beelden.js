// De beelden van de films van de week, voor op het doek. Tijdens het wachten komen ze al binnen, van alle films tegelijk: dan staat het beeld er meteen als de tijd
// om is. Er valt niets aan te zien: welke film bij een vraag hoort, weet de app pas samen met het goede antwoord (spel.js, uitkomst.filmId).
import { META, want } from '../../core/tmdb/meta.js';
import { isGroot } from '../../core/groot.js';
import { posterBinnen, posterImg } from '../../ui/poster.js';

const maat = () => (isGroot() ? 'w1280' : 'w780');
/** Onzichtbaar in beeld zetten: dan laadt de app ze zoals elke poster, ook met de postercache van de iOS-app. '' zolang er niets bekend is. */
export const voorraad = ids => (ids || []).map(id => { want(id, false); const m = META.get(id); return m?.b ? posterImg(m.b, maat()) : '' }).join('');
/** Het beeld van deze film, als het er al is. Anders '': dan staat het goede antwoord op het doek. */
export const beeldVoorDoek = id => { const b = id && META.get(id)?.b; return b && posterBinnen(b, maat()) ? posterImg(b, maat()) : '' };
