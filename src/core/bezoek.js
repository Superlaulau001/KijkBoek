// Rondkijken zonder account (alleen de website, flags.zonderAccount). Alles bekijken mag. Voor wat van jou is (cijfers, kijklijst, lijsten, profiel) en
// voor je vrienden is een account nodig: dat staat er meteen bij, of je hoort het bij de eerste tik (features/bezoek). Elk onderdeel zegt zelf wat een
// account nodig heeft: registerActions(…, { account }), registerTab({ account }) en het adres van registerSheet({ account }).
// Een bezoeker bewaart dus niets. Dat is met opzet: Safari gooit na een week weg wat een website bewaarde, en dan was je je films kwijt.
import { flags } from '../flags.js';
import { isNative } from './platform.js';
import { onthoudenAccount } from './auth/index.js';
import { tmdbZonderAccount } from './tmdb/client.js';

const SLEUTEL = 'kb-rondkijken', PLEKKEN = ['localStorage', 'sessionStorage'];   // de tweede geldt alleen voor dit tabblad
/** Films laten zien aan iemand zonder account: kan dat hier? Online nu nog niet (tmdb/client.js). Een test zet er iets anders in. */
export const KAN = { films: tmdbZonderAccount };
let bezig = false;

// een browser die alle opslag weigert, geeft hier een fout: dan kijk je rond tot je de pagina ververst
const opPlek = (naam, doe) => { try { return doe(globalThis[naam]) } catch (e) { return null } };
const onthouden = () => PLEKKEN.some(naam => opPlek(naam, o => o.getItem(SLEUTEL)));

/** Bieden we rondkijken aan? */
export const magRondkijken = () => flags.zonderAccount && flags.accounts && !isNative() && KAN.films();
/** Kijkt er nu iemand rond zonder account? */
export const isBezoeker = () => bezig && !onthoudenAccount();

/** 'Rondkijken zonder account' gekozen. De browser onthoudt dat, dus de volgende keer sta je er meteen in. */
export function beginBezoek() { bezig = magRondkijken(); if (bezig) opPlek(PLEKKEN[0], o => o.setItem(SLEUTEL, '1')) }

/** Bij het opstarten: keek je al rond, of (link) volg je een link naar iets dat je zonder account mag zien? Dat laatste onthoudt alleen dit tabblad:
 *  typ je later zelf het adres van de website, dan begin je op de welkomstpagina. → true = je mag naar binnen. */
export function hervatBezoek(link = false) {
  if (onthoudenAccount()) stopBezoek();
  else if (magRondkijken() && (link || onthouden())) { bezig = true; if (link) opPlek(PLEKKEN[1], o => o.setItem(SLEUTEL, '1')) }
  return isBezoeker();
}

/** Er is iemand ingelogd. Logt die straks uit, dan begin je weer op de welkomstpagina. */
export function stopBezoek() { bezig = false; for (const naam of PLEKKEN) opPlek(naam, o => o.removeItem(SLEUTEL)) }
