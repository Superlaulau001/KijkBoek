// De inlogcode (core/auth/supabase.js) is een los bestand, en op de website kan dat bij haperend internet niet aankomen. Met een account werkt de app dan gewoon
// door op dit toestel; hier proberen we het nog eens: er is weer internet, je komt terug, of er is een halve minuut voorbij. Eén poging tegelijk.
import { isOnline, isVoorgrond, opOnline, opVoorgrond } from './levensloop.js';
import { straksNieuwste } from './herlaad.js';

export const NOG_EENS = { ms: 30e3 };

/** laad() tot het lukt, dan één keer klaar(module). */
export function laterNogEens(laad, klaar) {
  let loopt = false;
  const nog = async () => {
    if (loopt || !isVoorgrond() || !isOnline()) return;
    loopt = true;
    let m; try { m = await laad() } catch (e) {}
    if (m) { clearInterval(klok); af.forEach(f => f()); return klaar(m) }
    loopt = false;
    // Safari geeft een bestand dat één keer niet aankwam niet nog eens, zolang de pagina openstaat (nagemeten in WebKit, 23 december 2026)
    straksNieuwste('inlogcode');
  };
  const klok = setInterval(nog, NOG_EENS.ms), af = [opOnline(nog), opVoorgrond(nog)];
}
