// Een nieuwe kijkbeurt die je half invulde. Ging het filmscherm dicht (veeg, tabbalk, terug) of sloot iOS de app af, ook midden onder het
// typen, dan staat hij er de volgende keer nog. Opslaan en Annuleren ruimen hem op (ook in een ander tabblad), uitloggen en 'Alles wissen'
// ook. Hij blijft op dit toestel: de sync stuurt hem niet mee. Onderaan: een kijkbeurt die je aanpaste terwijl de pagina wegging.
import { cacheGet, cacheSet, cacheDel } from '../../core/cache.js';
import { onthoudenAccount } from '../../core/auth/index.js';
import { store } from '../../core/store/index.js';
import { opAchtergrond } from '../../core/levensloop.js';
import { recompute, saveDoc } from '../../core/films.js';

const SLEUTEL = 'kb-concept', HOOGUIT = 20, NA = 1000;
const open = new Map();   // film → wat er ingevuld wordt: het filmscherm zelf, dus altijd de laatste stand
const stond = new Map();  // film → hoe dit tabblad hem op het toestel zette of daar vond
let klok = null;
const sleutel = id => `${onthoudenAccount()?.id || ''}:${id}`;   // per account: wie hierna inlogt, krijgt hem nooit te zien
/** Alleen de invoer (ook om hem opzij te zetten terwijl je een andere kijkbeurt aanpast). */
const kopie = ({ rt, date, rev, openbaar, begin }) => ({ rt, date, rev, openbaar, begin });
/** Is er iets ingevuld? Een cijfer en een datum staan er al bij het openen (begin). */
const gevuld = h => !!(h.rev.trim() || h.rt !== h.begin?.rt || h.date !== h.begin?.date);
const lees = () => { const v = cacheGet(SLEUTEL, []); return new Map(Array.isArray(v) ? v.filter(x => Array.isArray(x) && typeof x[1]?.rev === 'string') : []) };
const schrijf = m => (m.size ? cacheSet(SLEUTEL, [...m].slice(-HOOGUIT)) : cacheDel(SLEUTEL));

/** Op filmscherm c vul je nu een nieuwe kijkbeurt in. */
export function volgConcept(c) { open.set(sleutel(c.f.id), c) }
/** Je gaat op dit scherm iets anders doen (een andere kijkbeurt aanpassen): wat je al invulde even apart. */
export function parkeerConcept(c) { const k = sleutel(c.f.id); if (open.get(k) !== c) return; if (gevuld(c)) open.set(k, kopie(c)); else open.delete(k) }
/** Opgeslagen of geannuleerd: weg ermee. */
export function vergeetConcept(c) {
  const k = sleutel(c.f.id); if (open.get(k) !== c) return;
  open.delete(k); stond.delete(k); const m = lees(); if (m.delete(k)) schrijf(m);
}
/** Wat je eerder half invulde voor de film van scherm c, of null. */
export function conceptVan(c) {
  const k = sleutel(c.f.id), op = lees().get(k);
  if (!op && stond.get(k)) {   // in een ander tabblad opgeslagen of geannuleerd. Typte je hier sindsdien verder, dan blijft dat
    if (open.has(k) && JSON.stringify(kopie(open.get(k))) === stond.get(k)) open.delete(k); stond.delete(k);
  }
  const h = open.get(k) || op; if (op && !stond.has(k)) stond.set(k, JSON.stringify(op));
  return h && h !== c && !h.bezig && gevuld(h) ? h : null;
}
/** Is wat je invult intussen al opgeslagen (in een ander tabblad, of net voordat de app stopte)? Dan staat er een kijkbeurt bij met dezelfde tekst. Vulde je
 *  alleen een cijfer of datum in, dan telt elke nieuwe kijkbeurt, ook een cijfer van Start of Snel raten: anders maakte Opslaan er nog een. */
export function alOpgeslagen({ rev, begin, d }) {
  const tekst = rev.trim(); return d.logs.length > (begin?.n || 0) && (!tekst || d.logs.some(l => l.rev === tekst));
}

/** Op het toestel zetten wat er veranderde. De rest niet: een ander tabblad kan het intussen opgeslagen of geannuleerd hebben, en dan kwam het terug.
 *  En alleen van wie nu is ingelogd: logde je in een ander venster net uit, dan hoort er op deze computer niets meer van je te blijven staan. */
export function bewaarConcepten() {
  clearTimeout(klok); klok = null; const m = lees(), nieuw = [], mijn = sleutel('');
  for (const [k, h] of open) { if (!k.startsWith(mijn)) continue; const s = gevuld(h) ? JSON.stringify(kopie(h)) : ''; if (s !== (stond.get(k) || '')) { m.delete(k); if (s) m.set(k, kopie(h)); nieuw.push([k, s]) } }
  if (nieuw.length && schrijf(m) !== false) for (const [k, s] of nieuw) stond.set(k, s);
}
/** Er veranderde iets: hooguit een seconde later staat het op het toestel, ook als je doortypt. iOS kan de app ook stoppen terwijl je hem voor je hebt. */
export function conceptStraks() { klok ||= setTimeout(bewaarConcepten, NA) }
opAchtergrond(bewaarConcepten);

/** De pagina gaat weg terwijl een aanpassing van kijkbeurt `log` nog niet bewaard is (nu = zijn nieuwe velden). Een browser die ververst of sluit, wacht niet
 *  tot het bij je films staat. Dit lukt wel in één keer; bij het openen komt het alsnog bij je films. → fn(): het is bewaard, hier mag het weg */
export function noteerAanpassing(d, log, nu) {
  const k = `${sleutel(d.id)}#${log.id}`, was = Object.fromEntries(Object.keys(nu).map(v => [v, log[v]]));
  schrijf(lees().set(k, { key: d.key, id: log.id, rev: nu.rev, was, nu })); return () => { const m = lees(); if (m.delete(k)) schrijf(m) };
}
/** Bij het openen. Alleen wat jij toen veranderde: de rest kan intussen van je andere toestel gekomen zijn. */
async function alsnogBewaren() {
  if (store.status().opslag === 'niet-klaar') return;
  for (const [k, { key, id, was, nu }] of lees()) {
    if (!nu || !k.startsWith(sleutel(''))) continue;
    const film = store.films.get(key), d = film && store.films.kopie(film), log = d?.logs.find(l => l.id === id);
    if (log) { for (const v in nu) if (nu[v] !== was[v]) log[v] = nu[v]; recompute(d); if (store.films.anders(d) && !await saveDoc(d)) continue }
    const m = lees(); if (m.delete(k)) schrijf(m);
  }
}
store.subscribe(e => {
  if (e.type === 'init') alsnogBewaren();
  if (e.type === 'wis') { open.clear(); stond.clear(); cacheDel(SLEUTEL) }
  if (e.type === 'weg') schrijf(new Map([...lees()].filter(([k]) => !e.accounts.includes(k.split(':')[0]))));   // hun films zijn van dit toestel gehaald
});
