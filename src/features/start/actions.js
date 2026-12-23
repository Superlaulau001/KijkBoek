// Knoppen van Start: een zegel van het vel halen, de knoppen bij de losse zegel (zegel.js) en 'Vorige vellen' (vorige.js).
import { registerActions, registerAttrs } from '../../core/actions.js';
import { openFilm } from '../film/actions.js';
import { openVorige } from './vorige.js';
import { openZegel, sluitZegel, wisselLijst, ernaast, losId } from './zegel.js';

registerAttrs({ zegel: (b, e, v) => openZegel(+v, b) });
registerActions({
  zegelFilm: () => openFilm(losId()),   // het filmscherm schuift eroverheen; de zegel ruimt zichzelf op
  zegelTerug: (b, e) => { if (b.tagName === 'BUTTON' || ernaast(e)) sluitZegel() },
  zegelLijst: () => wisselLijst(),
  vorigeVellen: () => openVorige()
}, { account: { zegelLijst: 'kijklijst' } });
