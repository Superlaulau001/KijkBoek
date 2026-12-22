// Wachtrij voor posters die van internet moeten komen (core/posters.js). Zonder rij vroeg de app er bij het openen ruim 80
// tegelijk op; ze deelden dan allemaal de verbinding, en de film die je net opende moest achteraan meedoen. Nu gaan er een
// paar tegelijk, en wat je ziet gaat voor. Posters die al bewaard zijn komen hier niet langs.

/** Rang van een poster: lager gaat voor. */
export const RANG = { beeld: 0, scherm: 1, onderBeeld: 2, onderScherm: 3, verborgen: 4, weg: 5 };
/** Per rang: zo lang er minder dan zoveel onderweg zijn, mag er een bij. Wat in beeld is mag er dus altijd nog een paar bij. */
export const PLEKKEN = [10, 6, 6, 6, 3, 3];
const VERS = 150;   // ms: zo lang geldt de volgorde (rollen of van tab wisselen verandert hem)

/**
 * Rang van een <img>. Eerst het open venster (bijv. het filmscherm), dan de pagina eronder; in beide eerst wat in beeld is.
 * Daarna tabs die je niet ziet, en als laatste posters die al niet meer op de pagina staan.
 */
export function rangVan(img, doc = globalThis.document, raam = globalThis) {
  if (!doc || !img.closest) return RANG.beeld;
  if (!img.isConnected) return RANG.weg;
  if (img.closest('[hidden]')) return RANG.verborgen;
  const r = img.getBoundingClientRect(), inBeeld = r.bottom > 0 && r.top < raam.innerHeight && r.right > 0 && r.left < raam.innerWidth;
  const venster = doc.querySelector('#sheet'), onder = !!venster && !venster.hidden && !venster.contains(img);
  return (inBeeld ? RANG.beeld : RANG.scherm) + (onder ? RANG.onderBeeld : 0);
}

/**
 * Maak een rij. rang(sleutel) → getal uit RANG, telkens opnieuw gevraagd: wat nu voorgaat, hangt af van wat je nu ziet.
 * Geeft doe(sleutel, werk): voert werk() uit zodra er plek is, en geeft het antwoord (of de fout) door. De plek blijft bezet
 * tot werk() klaar is.
 */
export function maakRij(rang, { plekken = PLEKKEN, nu = () => Date.now() } = {}) {
  const wacht = new Map();   // sleutel → start()
  let lopend = 0, gepland = false, volgorde = [], laatst = 0, nieuw = false;
  const plan = () => { if (!gepland) { gepland = true; setTimeout(verder, 0) } };
  function verder() {
    gepland = false; if (!wacht.size) return;
    if (nieuw || nu() - laatst > VERS) {
      volgorde = [...wacht.keys()].map(k => [rang(k), k]).sort((a, b) => a[0] - b[0]);   // gelijke rang: wie het eerst kwam
      laatst = nu(); nieuw = false;
    }
    while (volgorde.length && lopend < plekken[volgorde[0][0]]) {
      const k = volgorde.shift()[1], start = wacht.get(k);
      wacht.delete(k); lopend++; start();
    }
  }
  return (sleutel, werk) => new Promise((ja, nee) => {
    wacht.set(sleutel, () => Promise.resolve().then(werk).then(ja, nee).finally(() => { lopend--; plan() }));
    nieuw = true; plan();
  });
}
