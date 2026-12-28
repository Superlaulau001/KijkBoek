// Hoeveel posters er naast elkaar komen op het plaatje van een lijst (share.js): zo groot als past, en hooguit vier op een rij, zoals op de pagina van de lijst.
const MEEST = 4;
/** n = het aantal posters, in een vak van breed bij hoog. → {kolommen, breed: van één poster, hoog: van alles samen, max: zoveel posters passen er} */
export function rooster(n, breed, hoog, gat) {
  const kolom = k => (breed - (k - 1) * gat) / k, uit = (k, b, max) => ({ kolommen: k, breed: b, hoog: n ? Math.ceil(Math.min(n, max) / k) * (b * 1.5 + gat) - gat : 0, max });
  let k = MEEST, b = 0;
  for (let i = MEEST; i; i--) { const r = Math.ceil(n / i), past = Math.min(kolom(i), (hoog - (r - 1) * gat) / r / 1.5); if (past > b * 1.1) [k, b] = [i, past] }   // iets groter is geen reden voor een rij minder
  return b >= kolom(MEEST) ? uit(k, b, n) : uit(MEEST, kolom(MEEST), MEEST * Math.floor((hoog + gat) / (kolom(MEEST) * 1.5 + gat)));
}
