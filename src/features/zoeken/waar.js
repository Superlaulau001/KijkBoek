// Wat zoek je: films, vrienden, of makers (regisseurs, acteurs en studio's)? Eén zoekveld, met de knoppen eronder (veld.js). Je begint bij films.
import { flags } from '../../flags.js';
import { S } from '../../core/shell.js';

S.zoekIn = 'films';   // of 'vrienden', of 'makers'
let bezig = false;    // ben je bezig in het zoekveld, of op een knop ernaast of eronder?
export const zetBezig = aan => { bezig = aan };

/** Kun je in dit veld ook vrienden zoeken? Alleen als de tab Vrienden er is. */
export const metVrienden = () => flags.zoekVrienden && (flags.vrienden || flags.vriendenDemo);
/** Waar je uit kunt kiezen, in de volgorde van de knoppen. */
export const plekken = () => ['films', ...(metVrienden() ? ['vrienden'] : []), ...(flags.zoekMakers ? ['makers'] : [])];
/** Waar je nu in zoekt. */
export const waarNu = () => (plekken().includes(S.zoekIn) ? S.zoekIn : 'films');
export const inFilms = () => waarNu() === 'films', inVrienden = () => waarNu() === 'vrienden', inMakers = () => waarNu() === 'makers';
/** Staat het veld bovenaan, met de knoppen eronder? Vanaf je eerste tik in het veld. Het blijft zo als je iets hebt getypt of iets anders dan films koos. */
export const kopOpen = () => plekken().length > 1 && (bezig || !!S.q || !inFilms());
/** Wat 'Vriend toevoegen' overal doet: naar Zoeken, met Vrienden al gekozen. Met de vlag uit zoals eerst: in Nieuw gesprek. */
export const toevoegActie = () => (metVrienden() ? 'zoekVrienden' : 'nieuwGesprek');
