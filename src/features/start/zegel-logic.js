// De losse zegel: de tekst eronder, en je cijfer en kijklijst veranderen. Welke film het is weet vellen.js, het beeld staat in zegel.js.
import { fmtDuur } from '../../core/format.js';
import { t, lijstTekst } from '../../core/i18n/index.js';
import { store } from '../../core/store/index.js';
import { docFor, docOf, filmOf, latest, recompute, saveDoc } from '../../core/films.js';
import { want } from '../../core/tmdb/meta.js';

// Een punt na zo'n afkorting of één hoofdletter is niet het einde van de zin.
const AFKORTING = /(?:^|[\s("'“‘])(?:\p{Lu}|[Mm]rs?|[Mm]s|[Dd]rs?|[Pp]rof|[Ss]t|[Ss]r|[Jj]r|[Ii]r|[Ii]ng|[Mm]evr|[Dd]hr|[Ll]t|[Ss]gt|[Cc]apt|[Gg]en|vs|ca|o\.a)\.$/u;
/** Zo'n korte eerste zin ("Parijs, 1962.") zegt niets: dan hoort de volgende erbij. */
const TE_KORT = 25;
/** De eerste zin van een beschrijving. Er passen hooguit drie regels op het scherm. */
export function eersteZin(tekst, taal) {
  const heel = (tekst || '').replace(/\s+/g, ' ').trim(); let zin = '';
  if (!Intl.Segmenter) return heel;
  for (const { segment } of new Intl.Segmenter(taal, { granularity: 'sentence' }).segment(heel)) {
    zin += segment; const z = zin.trim();
    if (z.length >= TE_KORT && !AFKORTING.test(z)) break;
  }
  return zin.trim();
}

const SOORTEN = new Set(['Action', 'Adventure', 'Animation', 'Comedy', 'Crime', 'Documentary', 'Drama', 'Family', 'Fantasy', 'History', 'Horror', 'Music', 'Mystery', 'Romance', 'Science Fiction', 'Thriller', 'War', 'Western']);
/** "Drama van Aino Laine, 1 uur en 36 minuten". Wat (nog) niet bekend is valt weg. m = de filmgegevens van TMDB. */
export function regelVan(m) {
  const genre = (m?.g || []).find(g => SOORTEN.has(g)), soort = genre ? t('start.soort.' + genre) : '';
  const wie = m?.dir?.length ? lijstTekst(m.dir.slice(0, 3).map(p => p[1])) : '';
  return [soort && wie ? t('start.soortVan', { soort, wie }) : soort || (wie && t('film.van', { wie })), fmtDuur(m?.rt)].filter(Boolean).join(', ');
}

/** De gegevens van een film die je van het vel haalt niet achter de rij aan laten sluiten. */
export const haalNu = id => want(id, true, false, true);

// Hoe het was voordat je hier een cijfer gaf, zolang de app open is. Film-id → {watchAt}: stond toen op je kijklijst, of
// {zonder}: id van de kijkbeurt die nog geen cijfer had. Haal je het cijfer weer weg, dan komt dat terug.
const eerder = new Map();
/** Bij uitloggen: wie daarna op dit toestel inlogt, krijgt niet jouw stand terug. */
export const vergeetEerder = () => eerder.clear();
let bezig = null;   // de wijziging die nu bewaard wordt
/**
 * Eén wijziging aan je record van een film, altijd op een kopie. doe(kopie) past hem aan en zegt wat er gebeurde ('' = niets).
 * De nieuwe stand staat er meteen (dan komt direct(wat)) en wordt daarna bewaard. Lukt dat niet, dan staat alles er weer zoals
 * het was en komt er null uit; de melding geeft saveDoc zelf. Twee snelle tikken gaan na elkaar, dus nooit twee kijkbeurten.
 */
async function wijzig(id, doe, direct = () => {}) {
  while (bezig) await bezig;
  let klaar; bezig = new Promise(r => { klaar = r });
  const oud = docOf(id), was = eerder.get(id);
  try {
    const d = JSON.parse(JSON.stringify(oud || docFor(filmOf(id)))), wat = doe(d); if (!wat) return '';
    const goed = saveDoc(d); direct(wat);
    if (await goed) { want(id, true); return wat }
    if (was) eerder.set(id, was); else eerder.delete(id);
    return null;   // de store liet de oude stand al terugkomen
  } finally { bezig = null; klaar() }
}

/** Wat er met record d gebeurt als je cijfer r kiest: 'nieuw', 'gewijzigd', 'weg' of ''. */
function kies(d, r, tik) {
  const l = latest(d), was = eerder.get(d.id); let wat = 'weg';
  if (!l) {   // nieuw: een kijkbeurt zonder datum, want we weten niet wanneer je hem zag (zoals bij Snel raten)
    eerder.set(d.id, { watchAt: d.watch ? d.watchAt || Date.now() : 0 }); wat = 'nieuw';
    d.logs.push({ id: crypto.randomUUID(), d: '', r, rev: '', at: Date.now() }); d.watch = false; d.watchAt = undefined;
  } else if (l.r !== r) { if (!l.r) eerder.set(d.id, { zonder: l.id }); l.r = r; wat = 'gewijzigd' }
  else if (!tik) return '';
  else if (was?.zonder && was.zonder === l.id) { l.r = null; eerder.delete(d.id) }
  else if (d.logs.length === 1 && !l.d && !l.rev) {
    d.logs = []; if (was?.watchAt && !d.watch) { d.watch = true; d.watchAt = was.watchAt }
    eerder.delete(d.id);
  } else return '';   // meer kijkbeurten, een datum of een review: die gooien we hier niet weg
  recompute(d); return wat;
}
/**
 * Cijfer r (10–100) geven. Nieuw: een kijkbeurt zonder datum, en de film gaat van je kijklijst. Anders het cijfer van je laatste
 * kijkbeurt. tik = aangetikt en niet geveegd: tik je op het cijfer dat er al staat, dan gaat het weer weg.
 */
export const geefCijfer = (id, r, tik, direct) => wijzig(id, d => kies(d, r, tik), direct);

/** Op je kijklijst zetten of eraf halen: 'op' of 'af'. */
export const wisselKijklijst = (id, direct) => wijzig(id, d => {
  d.watch = !d.watch; d.watchAt = d.watch ? Date.now() : undefined;
  if (eerder.get(id)?.watchAt) eerder.delete(id);   // nu kies je het zelf
  return d.watch ? 'op' : 'af';
}, direct);
