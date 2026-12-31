// De regels van Instellingen (flags.instellingenLijst; ontwerp: docs/ontwerp/account-en-instellingen). Elk onderdeel meldt hier zijn eigen regel aan, met de pagina
// die erachter zit: het account 'Account' en 'Uitloggen', de filmquiz 'Meldingen'. Zo hoeft Instellingen niets van die onderdelen te weten. Tekenen: lijst-screen.js.
import { isBezoeker } from '../../core/bezoek.js';

const REGELS = new Map();
/**
 * Een regel aanmelden. Alles behalve id, plek, icoon en account is een functie van desc (het open scherm).
 * id = het woord in het adres (/instellingen/taal). plek = waar hij staat: elk tiental is een groep, met een lijn ertussen (11, 12 … | 21, 22 …).
 * icoon (ui/icon.js), naam, waarde = wat er nu gekozen is, onder = een uitleg eronder, rood = hij haalt iets weg, teZien = onwaar: de regel is er nu niet.
 * pagina = de html van de pagina erachter, en na = wat er na het tekenen nog moet. Zonder pagina doet de regel zelf iets: attr = zijn attributen.
 * account = waarvoor je een account nodig hebt (features/bezoek). Zonder account zie je alleen de regels die er geen nodig hebben.
 */
export function registerInstelling(r) {
  if (REGELS.has(r.id)) throw new Error('Instelling bestaat al: ' + r.id);
  REGELS.set(r.id, r);
}
export const instelling = id => REGELS.get(id);
/** Is er een pagina met dit adres? Niet of de regel er nu staat: na het verversen van de website is je profiel er bijvoorbeeld nog niet. */
export const heeftPagina = id => !!REGELS.get(id)?.pagina;

/** De regels die er nu te zien zijn, per groep. → [[regel, …], …] */
export function groepen(desc) {
  const uit = new Map();
  for (const r of [...REGELS.values()].sort((a, b) => a.plek - b.plek)) {
    if ((isBezoeker() && r.account) || (r.teZien && !r.teZien(desc))) continue;
    const g = Math.floor(r.plek / 10); uit.set(g, [...(uit.get(g) || []), r]);
  }
  return [...uit.values()];
}
