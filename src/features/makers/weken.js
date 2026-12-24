// Wie is wanneer maker van de week? Rekenwerk zonder scherm. Een week heet naar zijn maandag ('2026-12-28').
/** De maandag n weken later. */
export const plusWeken = (maandag, n) => new Date(Date.parse(maandag + 'T12:00:00Z') + n * 7 * 864e5).toISOString().slice(0, 10);
const RIJEN = 3, KEUZES = 8;

/** Wie Ontdek vanaf deze maandag laat zien: is er geen nieuwe, of staat die niet op Ontdek, dan blijft de vorige staan. → de maker of null */
export function opDeFoto({ makers, weken }, maandag) {
  for (const w of [...weken].reverse()) { const m = w.maandag <= maandag && makers.find(x => x.id === w.maker_id && x.opOntdek); if (m) return m }
  return null;
}
/** De weken vanaf nu: altijd een lege erbij, en minstens drie. → [{maandag, maker, blijft}] blijft: er is niets gekozen, dus de vorige blijft staan. */
export function weekRijen({ makers, weken }, nu) {
  const laatste = weken.reduce((max, w) => (w.maandag > max ? w.maandag : max), ''), rij = [];
  for (let i = 0; i < RIJEN || plusWeken(nu, i - 1) <= laatste; i++) {
    const maandag = plusWeken(nu, i), w = weken.find(x => x.maandag === maandag), maker = w && makers.find(m => m.id === w.maker_id) || null;
    rij.push({ maandag, maker, blijft: maker?.opOntdek ? null : opDeFoto({ makers, weken }, maandag) });
  }
  return rij;
}
/** De eerste maandagen waar nog niemand staat. */
export function vrijeWeken({ weken }, nu) {
  const vol = new Set(weken.map(w => w.maandag)), vrij = [];
  for (let i = 0; vrij.length < KEUZES; i++) if (!vol.has(plusWeken(nu, i))) vrij.push(plusWeken(nu, i));
  return vrij;
}
/** De eerste week vanaf nu waarin deze maker al staat, of ''. */
export const weekVan = ({ weken }, id, nu) => weken.filter(w => w.maker_id === id && w.maandag >= nu).map(w => w.maandag).sort()[0] || '';
