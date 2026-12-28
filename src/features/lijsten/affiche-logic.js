// Het affiche van de lijst van een vriend: welke kleur het krijgt, welk beeld erop komt en hoe groot de naam past. Puur rekenwerk, zonder scherm (test/lijsten-affiche.test.js).
import { naamBreed } from '../ontdek/agenda.js';

/* ---- de kleur ---- */
export const KLEUREN = 8;   // --lijst-1 t/m 8 in tokens.css; de eerste was van je eigen kijklijst en krijgt een vriend nooit
/** De kleur hoort bij het id: overal en altijd dezelfde. */
export const kleurUitId = id => [...String(id)].reduce((h, l) => (h * 31 + l.charCodeAt(0)) >>> 0, 7) % (KLEUREN - 1) + 2;

/* ---- het beeld ---- */
const KIJK = 24, WAAIER = 3;   // zoveel films kijken we na voor een breed beeld
/**
 * Wat er op het affiche staat. films = ids, de nieuwste vooraan: de film die er het langst op staat gaat voor, dan houdt een lijst zijn beeld als er films bij komen.
 * weet(id) → {b, p} (breed beeld en affiche), 'laadt', of null (niets van bekend).
 * → {breed: {id, b}}, of zonder breed beeld {waaier: [{id, p}]} (hooguit drie affiches), {laadt: true} zolang dat nog kan veranderen, of {}.
 */
export function beeldVan(films, weet) {
  const waaier = [];
  for (const id of [...films].reverse().slice(0, KIJK)) {
    const m = weet(id); if (m === 'laadt') return { laadt: true };
    if (m?.b) return { breed: { id, b: m.b } };
    if (m?.p && waaier.length < WAAIER) waaier.push({ id, p: m.p });
  }
  return waaier.length ? { waaier } : {};
}

/* ---- de naam: zo groot als past ----
   Hoe breed een affiche is hangt af van je scherm, en hoeveel letters erop passen ook van je lettergrootte. Daarom rekent dit voor een paar breedtes uit welke van
   de vaste lettergroottes past, en kiest de opmaak (affiche.css) met @container welke geldt. Zo hoeft er niets gemeten te worden. */
const REM = { '4xl': 3, '3xl': 2.125, '2xl': 1.75, kop: 1.375, xl: 1.25, base: 1.0625, sm: .9375 };   // gelijk aan --tekst-… in tokens.css
const SPATIE = .21, SPELING = .97;
/** Per soort: vanaf welke breedte (rem, gelijk aan de @container-regels), hoeveel daarvan voor tekst is, en de maten met hoeveel regels ze mogen worden. */
export const SOORT = {
  affiche: { vanaf: [5, 6.6, 8.1, 9.8, 10.3, 11.4, 12.8, 14.4, 16.2], tekst: breed => breed * 6 / 7, maten: breed => [['4xl', 1], ['3xl', 2], ['2xl', breed < 12 ? 2 : 3], ['kop', 3], ['xl', 4], ['base', 5], ['sm', 6]] },
  kop: { vanaf: [12, 16.5, 20, 23.5, 38], tekst: breed => breed - 3, maten: () => [['4xl', 2], ['3xl', 4], ['2xl', 5], ['kop', 6]] }
};
/** Tussen de films in Activiteiten is een lijst net zo breed als de kop, maar iets rustiger: alleen een naam op één regel wordt zo groot als kan. */
SOORT.breed = { ...SOORT.kop, maten: () => [['4xl', 1], ['3xl', 2], ['2xl', 3], ['kop', 6]] };
const DUBBEL = /[\u2E80-\u9FFF\uAC00-\uD7AF\uFF00-\uFF60]|\p{Extended_Pictographic}/gu;   // Chinees, Japans, Koreaans en emoji: zo breed als ze hoog zijn
const woordBreed = w => naamBreed(w) + .6 * (w.match(DUBBEL)?.length || 0);
/** Op hoeveel regels de woorden komen als er `ruimte` em op een regel past. Infinity = een woord is te lang. */
export function regels(breedtes, ruimte) {
  let n = 1, x = 0;
  for (const b of breedtes) {
    if (b > ruimte) return Infinity;
    if (x && x + SPATIE + b > ruimte) { n++; x = b } else x += (x ? SPATIE : 0) + b;
  }
  return n;
}
const woorden = naam => String(naam || '').trim().split(/\s+/).map(woordBreed);
/** De grootste maat waarbij de naam past, per breedte: ['kop', '2xl', …] */
export function naamMaten(naam, soort = 'affiche') {
  const { vanaf, tekst, maten } = SOORT[soort], w = woorden(naam);
  return vanaf.map(breed => { const m = maten(breed); return (m.find(([maat, hooguit]) => regels(w, tekst(breed) * SPELING / REM[maat]) <= hooguit) || m[m.length - 1])[0] });
}
/** Hetzelfde als inline opmaak: '--naam-0:var(--tekst-kop);…'. Past een woord ergens zelfs in de kleinste maat niet, dan mag het daar worden afgebroken met een streepje. */
export function naamStijl(naam, soort = 'affiche') {
  const { vanaf, tekst } = SOORT[soort], langste = Math.max(...woorden(naam));
  return naamMaten(naam, soort).map((m, i) => `--naam-${i}:var(--tekst-${m})${langste > tekst(vanaf[i]) * SPELING / REM[m] ? `;--streep-${i}:auto` : ''}`).join(';');
}
