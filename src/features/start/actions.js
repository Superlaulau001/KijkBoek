// Knoppen van Start: een zegel van het vel halen, en de knoppen bij de losse zegel (zegel.js).
import { registerActions, registerAttrs } from '../../core/actions.js';
import { openFilm } from '../film/actions.js';
import { openZegel, sluitZegel, wisselLijst, ernaast, losId } from './zegel.js';

registerAttrs({ zegel: (b, e, v) => openZegel(+v, b) });
registerActions({
  zegelFilm: () => openFilm(losId()),   // het filmscherm schuift eroverheen; de zegel ruimt zichzelf op
  zegelTerug: (b, e) => { if (b.tagName === 'BUTTON' || ernaast(e)) sluitZegel() },
  zegelLijst: () => wisselLijst()
});
