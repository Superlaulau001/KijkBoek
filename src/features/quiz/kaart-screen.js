// De kaart van de filmquiz, bovenaan Vrienden, deel Groepen. (Eerste versie: alleen de tekst, tot de schetsen gekozen zijn.) Wat erop staat, bepaalt pagina.js.
import { bron, quizAan } from './bron.js';
import { aftelTekst } from './klok.js';
import { beeldVan } from './logic.js';
import { kaartVan } from './pagina.js';
import { kijkMee } from './leven.js';

/** De kaart, of '' als er geen quiz is. */
export function quizKaart() {
  if (!quizAan()) return '';
  kijkMee();
  const nu = bron().nu(), b = beeldVan(bron().stand(), nu), k = b.stand === 'ok' && kaartVan(b, nu);
  return k ? `<button class="qkaart" data-act="${k.meteen ? 'quizSpeel' : 'quiz'}"><b>${k.naam}</b><span>${k.kop}${k.tot ? ` <i data-tot="${k.tot}">${aftelTekst(k.tot - nu)}</i>` : ''}</span><small>${k.regel}</small></button>` : '';
}
