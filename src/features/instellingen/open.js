// Staat Instellingen nu open, of een pagina of een vraag ervan? Los van de schermen zelf: zo kan elk onderdeel het vragen zonder die mee te laden.
import { flags } from '../../flags.js';
import { $ } from '../../core/dom.js';
import { keepTop, topS } from '../../core/sheets.js';
import { tekenWoorden } from '../../ui/beweeg/woord.js';

const SCHERMEN = ['settings', 'instelling', 'opnieuwBeginnen', 'accountWeg'];
export const inInstellingen = () => SCHERMEN.includes(topS()?.k);
/** Opnieuw tekenen als dat nog zo is (je kunt het intussen gesloten hebben). */
export const hertekenInstellingen = () => { if (inInstellingen()) keepTop() };
/** Hetzelfde, en de knop of de regel met deze data-act zegt nu iets anders: het oude woord wordt het nieuwe. */
export const hertekenMet = act => tekenWoorden(() => { const k = $(`#panel [data-act="${act}"]`); return [k?.querySelector('.irnaam, .irlink > span') || k] }, hertekenInstellingen);
/** Waar je je streamingdiensten kiest: ook je kijklijst stuurt je daarheen. */
export const dienstenScherm = () => (flags.instellingenLijst ? { k: 'instelling', id: 'diensten' } : { k: 'services' });
