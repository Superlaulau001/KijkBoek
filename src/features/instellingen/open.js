// Staat Instellingen nu open, of een pagina ervan? Los van de schermen zelf: zo kan elk onderdeel het vragen zonder die mee te laden.
import { flags } from '../../flags.js';
import { keepTop, topS } from '../../core/sheets.js';

export const inInstellingen = () => ['settings', 'instelling'].includes(topS()?.k);
/** Opnieuw tekenen als dat nog zo is (je kunt het intussen gesloten hebben). */
export const hertekenInstellingen = () => { if (inInstellingen()) keepTop() };
/** Waar je je streamingdiensten kiest: ook je kijklijst stuurt je daarheen. */
export const dienstenScherm = () => (flags.instellingenLijst ? { k: 'instelling', id: 'diensten' } : { k: 'services' });
