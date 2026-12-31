// De lijst van een vriend (venster 'lijstVan', alles-screen.js), klaar om te tekenen. Zijn films en cijfers komen pas met zijn hele profiel mee, en dat kan even duren.
// Tikte je op het affiche in Activiteiten of in een groep, dan kennen we de naam en de eerste films al: dan staat het affiche er meteen, met een leeg vak voor elke film die nog komt.
import { META } from '../../core/tmdb/meta.js';
import { opVolgorde, volgVan } from '../lijsten/volgorde.js';
import { titelVan } from './echt-vormen.js';
import { bron } from './bron.js';

/** In zijn profiel staat hij niet, maar je zag hem net wel: dan is hij nieuwer dan het profiel dat we hebben (dat halen we hooguit eens per tien minuten helemaal op). */
const mist = (s, d) => s.stand === 'ok' && !s.fout && !s.lijsten.some(l => l.id === d.id) && !!bron().lijstBekend?.(d.id);
/** Ophalen wat ervoor nodig is; mist de lijst nog, dan één keer opnieuw. d = {naam: id van de vriend, id: id van de lijst}, de beschrijving van het venster. */
export function laadLijst(d) {
  bron().laadSamen?.(d.naam);
  const s = bron().samen(d.naam); if (d.opnieuw || s.laadt || !mist(s, d)) return;
  d.opnieuw = true; bron().laadSamen(d.naam, { opnieuw: true });
}
/** De films in de volgorde die hij koos, zoals hij zijn lijst zelf ziet: dus op zijn cijfers, niet op die van jou. */
function opOrde(l, ander) {
  const cijfer = new Map(ander.map(f => [f.id, f.r]));
  const weet = f => { const titel = f.custom ? f.titel : titelVan(f.id); return { cijfer: cijfer.get(f.id), jaar: META.get(f.id)?.y, titel } };   // titelVan vraagt de film op als we hem nog niet kennen
  return opVolgorde(l.items, volgVan(l), weet).map(f => ({ ...f, r: cijfer.get(f.id) }));
}
/** → {stand, fout, persoon, lijst, films: [{id, custom, titel, r}, of {komt: true}]}. Zonder lijst weten we er (nog) niets van; is de stand niet 'ok', dan zijn dit de films die we al kennen. */
export function lijstStand(d) {
  const s = bron().samen(d.naam), persoon = s.persoon, heel = s.lijsten?.find(l => l.id === d.id);
  if (heel) return { stand: 'ok', persoon, lijst: heel, films: opOrde(heel, s.ander) };
  const stand = s.fout ? 'fout' : s.stand !== 'ok' ? s.stand : s.laadt && mist(s, d) ? 'laden' : 'weg';
  const lijst = (stand === 'laden' || stand === 'fout') && bron().lijstBekend?.(d.id) || null;
  // we kennen de vier die hij het laatst toevoegde: die staan in een gewone lijst achteraan, de nieuwste onderaan
  return { stand, fout: s.fout, persoon, lijst, films: !lijst ? [] : [...Array(stand === 'laden' ? Math.max(0, lijst.aantal - lijst.items.length) : 0).fill({ komt: true }), ...lijst.items.slice().reverse()] };
}
