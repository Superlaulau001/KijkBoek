// Waar zoek je in: films of vrienden (vlag zoekVrienden)? Eén zoekveld, met twee knoppen eronder (veld.js). Je begint altijd bij films: ga je naar
// een andere tab, dan is het zoeken naar vrienden voorbij (index.js).
import { flags } from '../../flags.js';
import { S } from '../../core/shell.js';

S.zoekIn = 'films';   // of 'vrienden'
let open = false;     // ben je bezig in het zoekveld, of op een knop ernaast of eronder?
export const zetOpen = aan => { open = aan };

/** Kun je in dit veld ook vrienden zoeken? Alleen als de tab Vrienden er is. */
export const metVrienden = () => flags.zoekVrienden && (flags.vrienden || flags.vriendenDemo);
export const inVrienden = () => S.zoekIn === 'vrienden' && metVrienden();
/** Staan de knoppen Films en Vrienden er? Vanaf je eerste tik in het veld. Ze blijven als je iets hebt getypt of Vrienden hebt gekozen. */
export const knoppenTeZien = () => metVrienden() && (open || !!S.q || inVrienden());
/** Wat 'Vriend toevoegen' overal doet: naar Zoeken, met Vrienden al gekozen. Met de vlag uit zoals eerst: in Nieuw gesprek. */
export const toevoegActie = () => (metVrienden() ? 'zoekVrienden' : 'nieuwGesprek');
