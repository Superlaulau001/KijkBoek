// Het stuk van een titel dat je typte, in de accentkleur. Hoofdletters, accenten en leestekens tellen niet mee
// ('ame' raakt 'Amé' in 'Amélie'), net als bij het zoeken zelf. Puur (geen DOM), zodat het te testen is.
import { esc, norm, BINNENTEKEN } from '../../core/format.js';

/** Tekst zoals norm() hem ziet, met per teken de plek in het origineel: {s, van, tot}. aaneen: zonder apostrof, streepje en punt ("Ocean's" → 'oceans'). */
function plat(tekst, aaneen) {
  let s = ''; const van = [], tot = []; let i = 0;
  for (const c of tekst) {
    const n = norm(c), eind = i + c.length;
    if (n) for (const x of n) { s += x; van.push(i); tot.push(eind) }
    else if (aaneen && !c.replace(BINNENTEKEN, '')) { /* hoort bij het woord */ }
    else if (/[\u0300-\u036f]/.test(c)) { if (tot.length) tot[tot.length - 1] = eind }   // los accent hoort bij de letter ervoor
    else if (s && !s.endsWith(' ')) { s += ' '; van.push(i); tot.push(eind) }
    i = eind;
  }
  return { s, van, tot };
}

/** Waar staat q in s? Liefst aan het begin van een woord. */
const zoek = (s, q) => { const w = (' ' + s).indexOf(' ' + q); return w >= 0 ? w : s.indexOf(q) };

/** Veilige HTML van tekst, met wat bij zoekwoord q hoort in <span class="raak">. Staat q er niet in, dan gewoon de tekst. */
export function markeer(tekst, q) {
  const t = String(tekst ?? ''), nq = norm(q || '');
  if (!nq) return esc(t);
  const vormen = [plat(t), plat(t, true)], raak = [];
  const zet = w => vormen.some(({ s, van, tot }) => { const p = zoek(s, w); if (p >= 0) raak.push([van[p], tot[p + w.length - 1]]); return p >= 0 });
  if (!zet(nq)) nq.split(' ').forEach(zet);
  raak.sort((a, b) => a[0] - b[0]);
  let uit = '', plek = 0;
  for (const [a, b] of raak) { if (a < plek) continue; uit += esc(t.slice(plek, a)) + '<span class="raak">' + esc(t.slice(a, b)) + '</span>'; plek = b }
  return uit + esc(t.slice(plek));
}
