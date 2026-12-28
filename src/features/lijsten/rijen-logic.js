// Een lijst zelf op volgorde zetten en films eruit halen (rijen-screen.js). Alles wordt meteen bewaard. Wat je weghaalt is uit de lijst, maar blijft op dit
// scherm nog staan: een tik zet hem terug op dezelfde plek.
// desc: {lid, op: [ids van de rijen op je scherm], weg: [{it, na}], toen: {id: de ids in de lijst toen je die film weghaalde}}
import { verplaats, metWeg, terugIn, isVersleept, volgVan } from './volgorde.js';
import { filmsVan, inList, listOf, wijzigLijst } from './logic.js';

const zelfde = (a, b) => String(a) === String(b), films = rij => rij.filter(r => r.nr).map(r => r.it), ids = l => l.map(it => it.id).join();
/** De rijen zoals ze er staan: [{it, nr}], of null als de lijst er niet meer is. */
export function rijen(d) {
  const L = listOf(d.lid); if (!L) return null;
  d.weg = (d.weg || []).filter(w => !inList(L, w.it.id)); return metWeg(filmsVan(L), d.weg);   // op een ander apparaat weer toegevoegd: dan is hij niet meer weg
}
const onthoud = (d, rij) => { d.weg = rij.flatMap((r, i) => (r.nr ? [] : [{ it: r.it, na: rij[i - 1]?.it.id ?? null }])) };

/** Voor je begint: heb je deze lijst al eens zelf versleept, dan kom je terug bij die volgorde. Anders begin je met hoe hij nu staat. */
export function beginSlepen(L) { if (volgVan(L) !== 'eigen' && isVersleept(L.items)) wijzigLijst(L, { volg: 'eigen' }) }
/** Rij `van` naar de plek van rij `naar` (vanaf 0), geteld zoals ze op je scherm staan: d.op = die ids. Kwam er intussen iets binnen van een ander apparaat,
 *  dan staat er misschien een rij meer of minder. → true als de volgorde echt anders is. */
export function sleep(d, van, naar) {
  const L = listOf(d.lid), oud = rijen(d), plek = i => oud.findIndex(r => zelfde(r.it.id, d.op[Math.max(0, Math.min(d.op.length - 1, i))])); if (!oud || plek(van) < 0 || plek(naar) < 0) return false;
  const rij = verplaats(oud, plek(van), plek(naar)); onthoud(d, rij); if (ids(films(rij)) === ids(films(oud))) return false;
  wijzigLijst(L, { volg: 'eigen', items: films(rij) }); return true;
}
/** Een film uit de lijst, of weer terug. */
export function weg(d, id) {
  const L = listOf(d.lid), rij = rijen(d), r = rij?.find(x => zelfde(x.it.id, id)); if (!r) return;
  if (r.nr) { r.nr = null; onthoud(d, rij); (d.toen ||= {})[id] = L.items.map(it => it.id); wijzigLijst(L, { items: L.items.filter(it => !zelfde(it.id, id)) }); return }
  r.nr = 1; onthoud(d, rij);
  wijzigLijst(L, { items: volgVan(L) === 'eigen' ? films(rij) : terugIn(L.items, r.it, d.toen?.[id] || []) });
}
