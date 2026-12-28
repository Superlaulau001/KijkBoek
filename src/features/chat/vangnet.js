// Het vangnet van de chat. Live (core/gedeeld/live.js) geeft alleen een seintje: staat die verbinding even niet (de server sloot hem, een netwerk dat hem tegenhoudt),
// dan kijkt een open gesprek elke 15 seconden zelf. En ging er net iets mis bij het ophalen of versturen, dan nog eens: anders stond een bericht wel in de lijst en
// pas na het volgende ook in het open gesprek. Blijft het misgaan, dan steeds minder vaak. In een grote groep kan een seintje ook wegraken: daar kijkt hij
// na 45 seconden stilte even mee, ook als live gewoon staat.
import { maakGeduld } from '../../core/geduld.js';
import { isVoorgrond, isOnline } from '../../core/levensloop.js';
import { liveStand } from '../../core/gedeeld/live.js';
import { chatAan, infoVan, isDicht, kijkNog, misteIets, werkBij, verstuurWachtende } from './logic.js';

export const VANGNET_MS = 15_000;
const geduld = maakGeduld(VANGNET_MS - 1000, 2 * 60e3, 0);   // iets korter dan een ronde, anders valt er steeds net een tussenuit

/** Ophalen wat je miste, en versturen wat bleef liggen. open = id van het open gesprek. */
export const bij = open => { if (chatAan()) { werkBij(open); verstuurWachtende() } };

/** Elke VANGNET_MS aanroepen (index.js). */
export function vangnet(open) {
  if (!chatAan() || !isVoorgrond() || !isOnline()) return;
  if (misteIets(open)) { if (geduld.nog()) return; geduld.mis() }
  else { geduld.goed(); if (!open || isDicht(infoVan(open))) return; if (liveStand() === 'verbonden') { kijkNog(open); return } }
  bij(open);
}
