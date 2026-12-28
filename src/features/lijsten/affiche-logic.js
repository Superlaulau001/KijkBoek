// Het affiche van een lijst: welke kleur hij krijgt, welk beeld erop komt en hoe groot de naam past. Puur rekenwerk, zonder scherm (test/lijsten-affiche.test.js).
import { naamBreed } from '../ontdek/agenda.js';

/* ---- de kleur ---- */
export const KLEUREN = 8, KIJKKLEUR = 1;   // --lijst-1 t/m 8 in tokens.css; de eerste is van je kijklijst, die er altijd naast staat
const gekozen = L => Number.isInteger(L.kleur) && L.kleur >= 1 && L.kleur <= KLEUREN;
const kleurNa = k => (k >= KLEUREN ? KIJKKLEUR + 1 : k + 1);
/** De kleur die de app kiest: altijd dezelfde bij hetzelfde id, en nooit die van je kijklijst. */
export const kleurUitId = id => [...String(id)].reduce((h, l) => (h * 31 + l.charCodeAt(0)) >>> 0, 7) % (KLEUREN - 1) + 2;
/**
 * De kleur van elke lijst: Map id → 1 t/m 8. ls = al je lijsten, nieuwste eerst. Koos je er zelf geen (een lijst van vóór de affiches), dan volgt hij uit zijn id.
 * Is dat de kleur van een van de twee lijsten ervoor, dan de volgende: die staan ernaast of eronder.
 */
export function kleurenVan(ls) {
  const uit = new Map(); let ervoor = [];
  for (const L of [...ls].reverse()) {
    let k = L.kleur; if (!gekozen(L)) for (k = kleurUitId(L.id); ervoor.includes(k);) k = kleurNa(k);
    uit.set(L.id, k); ervoor = [k, ervoor[0]];
  }
  return uit;
}
/** Een nieuwe lijst krijgt een andere kleur dan je kijklijst en je twee nieuwste lijsten: daar komt hij naast te staan. */
export function kleurErna(ls) {
  const k = kleurenVan(ls), bij = ls.slice(0, 2).map(L => k.get(L.id));
  let uit = bij.length ? kleurNa(bij[0]) : KIJKKLEUR + 1; while (bij.includes(uit)) uit = kleurNa(uit); return uit;
}

/* ---- het beeld ---- */
const KIJK = 24, WAAIER = 3;   // zoveel films kijken we na voor een breed beeld
/** De film die er het langst op staat eerst: zo houdt een lijst zijn beeld als er films bij komen. films = [{id, at}], de nieuwste vooraan. */
const oudsteEerst = films => [...films].sort((a, b) => (b.at || 0) - (a.at || 0)).reverse();
/**
 * Wat er op het affiche staat. keuze = de film die je zelf koos; weet(id) → {b, p} (breed beeld en affiche), 'laadt', of null (niets van bekend).
 * al = Set met films waarvan het beeld al op een andere lijst staat: liever een ander, als dat kan.
 * → {breed: {id, b}}, of zonder breed beeld {waaier: [{id, p}]} (hooguit drie affiches), {laadt: true} zolang dat nog kan veranderen, of {}.
 */
export function beeldVan(films, keuze, weet, al = new Set()) {
  if (keuze != null && films.some(f => String(f.id) === String(keuze))) {
    const m = weet(keuze); if (m === 'laadt') return { laadt: true }; if (m?.b) return { breed: { id: keuze, b: m.b } };
  }
  const waaier = []; let dubbel = null;
  for (const { id } of oudsteEerst(films).slice(0, KIJK)) {
    const m = weet(id); if (m === 'laadt') return dubbel ? { breed: dubbel } : { laadt: true };
    if (m?.b && !al.has(String(id))) return { breed: { id, b: m.b } };
    if (m?.b) dubbel ||= { id, b: m.b };
    if (m?.p && waaier.length < WAAIER) waaier.push({ id, p: m.p });
  }
  return dubbel ? { breed: dubbel } : waaier.length ? { waaier } : {};
}
/** Het volgende brede beeld, voor de knop 'Ander beeld'. → het id van een film, of null als er maar één is. */
export function anderBeeld(films, nu, weet) {
  const met = oudsteEerst(films).filter(f => weet(f.id)?.b).map(f => f.id); if (met.length < 2) return null;
  return met[(met.findIndex(id => String(id) === String(nu)) + 1) % met.length];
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
