// Adressen van de website: welk adres hoort bij welk scherm en andersom, en wat de geschiedenis van de browser moet doen. Hier wordt
// alleen gerekend; de browser zelf zit in adres.js. In een adres staan alleen id's, nooit een naam of een zoekwoord: adressen komen in
// je browsergeschiedenis en in de logboeken van de host.
//
// Een plek = {tab, deel, stand, lagen}: gewone gegevens, zodat de browser hem kan onthouden. lagen = wat er over de tab heen ligt, van
// onder naar boven: FILTER (bij Zoeken staat iets ingesteld; stand = wat), de open vensters als {k, id}, en losse lagen (een naam, zie
// registerLaag in router.js).
import { tabs, getTab, tabAan, sheetAdressen, accountVoor } from './router.js';

export const FILTER = 'filter', ONBEKEND = 'onbekend', EERSTE_TAB = 'zoek';   // EERSTE_TAB = Start

const soort = k => sheetAdressen().get(k);
/** Een open venster (desc) als laag. */
export const laagVan = d => ({ k: d.k, id: String(soort(d.k)?.id?.(d) ?? '') });
const pad = (...delen) => '/' + delen.filter(Boolean).map(encodeURIComponent).join('/');

/** Een plek als rij teksten, om te vergelijken: eerst de tab, dan elke laag. */
export const sleutel = l => (typeof l === 'string' ? l : l.k + ':' + l.id);
export const sleutels = p => [p.tab + '|' + p.deel, ...p.lagen.map(sleutel)];

/** Kan deze laag niet uit zichzelf terugkomen? Een korte vraag, een losse zegel: is hij dicht, dan is hij weg. */
export const isLos = l => !!l && l !== FILTER && (typeof l === 'string' || !soort(l.k) || !!soort(l.k).los);

const kan = tab => tabAan(getTab(tab));
/** Het eerste onderdeel van een tab ('' als hij er geen heeft). */
const beginDeel = a => (a?.delen ? Object.keys(a.delen).find(k => !a.delen[k]) : '');
/** Tab en onderdeel zoals ze er nu zijn: een tab die uit staat wordt Start, een onderdeel dat er niet is het eerste. */
export function echt(tab, deel) {
  if (!kan(tab)) tab = EERSTE_TAB;
  const a = getTab(tab)?.adres;
  return { tab, deel: a?.delen?.[deel] !== undefined && (!a.heeft || a.heeft(deel)) ? deel : beginDeel(a) };
}

/** Het adres van een plek: van het bovenste venster dat er een heeft, anders van de tab. */
export function adresVan({ tab, deel, lagen = [] }) {
  for (const l of [...lagen].reverse()) {
    if (l.k === ONBEKEND) return l.id;   // het adres blijft staan zoals je het typte
    if (soort(l.k)?.pad) return pad(soort(l.k).pad, l.id);
  }
  const a = getTab(tab)?.adres; return pad(a?.pad, a?.delen?.[deel]);
}

/** De plek bij een adres. Kent de app dat adres niet, dan 'Deze pagina bestaat niet' boven Start. */
export function plekVan(adres) {
  let delen = null; try { delen = adres.split('/').filter(Boolean).map(decodeURIComponent) } catch (e) { /* een kapot %-teken */ }
  const [woord = '', id = '', ...rest] = delen || [], maak = (tab, deel, ...lagen) => ({ ...echt(tab, deel), stand: null, lagen });
  if (delen && !rest.length) {
    const tb = tabs().find(x => x.adres?.pad === woord), del = tb?.adres.delen, deel = del ? Object.keys(del).find(k => del[k] === id) : id ? undefined : '';
    if (tb && kan(tb.id) && deel !== undefined) return maak(tb.id, deel);
    const [k, a] = [...sheetAdressen()].find(([, x]) => x.pad === woord && !x.id === !id) || [];
    const [tab, onderdeel] = a?.onder || [EERSTE_TAB];
    if (woord && a && kan(tab)) return maak(tab, onderdeel, ...(a.op ? [{ k: a.op, id: '' }] : []), { k, id });
  }
  return maak(EERSTE_TAB, '', { k: ONBEKEND, id: adres });
}

/** Is er voor wat hier bovenaan ligt een account nodig (core/bezoek.js)? */
export function vraagtAccount({ tab, lagen = [] }) { const top = lagen.filter(l => typeof l !== 'string').at(-1); return !!(top ? accountVoor(top) : getTab(tab)?.account) }

/** De titel van het tabblad, zonder de naam van de app; '' = alleen die naam. vensters = de open vensters (desc); een zonder eigen titel laat die van eronder staan. */
export function titelVan({ tab, deel }, vensters = []) {
  for (const d of [...vensters].reverse()) { const f = soort(d.k)?.titel; if (f) return f(d) || '' }
  return getTab(tab)?.adres?.titel?.(deel) || '';
}

/** Het adres waar een knop heen gaat (cmd-klik), of null. data = el.dataset. */
export function adresVanKnop(data) {
  if (data.act) return null;
  for (const a of sheetAdressen().values()) if (a.pad && a.attr && data[a.attr]) return pad(a.pad, data[a.attr]);
  if (data.tab) return kan(data.tab) && getTab(data.tab).adres ? pad(getTab(data.tab).adres.pad) : null;
  for (const { adres: a } of tabs()) if (a?.veld && a.delen[data[a.veld]] !== undefined) return pad(a.pad, a.delen[data[a.veld]]);
  return null;
}

/**
 * Wat moet de geschiedenis van de browser doen om van `oud` (waar de browser staat) bij `nieuw` (waar de app is) te komen? Allebei een rij
 * sleutels. n = het nummer van de regel waar de browser staat; van[i] = de regel waar je nog maar i lagen open had (-1 = die is er niet,
 * bijvoorbeeld na een link); los = de bovenste oude laag kan niet terugkomen (isLos).
 * → {doe: 'niets'}, {doe: 'ga', stap: -2}, {doe: 'duw', van} (een regel erbij) of {doe: 'vervang', van} (deze regel wordt iets anders).
 */
export function stapVoor({ n, van, oud, nieuw, los = false }) {
  let c = 0; while (c < oud.length && c < nieuw.length && oud[c] === nieuw[c]) c++;
  if (c === oud.length && c === nieuw.length) return { doe: 'niets' };
  if (c === nieuw.length && van[c - 1] >= 0) return { doe: 'ga', stap: van[c - 1] - n };   // er ging iets dicht: terug naar hoe het was
  const eerder = nieuw.slice(1).map((_, i) => (i >= c ? -1 : i === oud.length - 1 ? n : van[i]));
  // het bovenste venster maakte plaats voor een ander (openen met replace): dan slaat terug hem over, net als in de app
  const inDePlaats = c > 0 && c === oud.length - 1 && nieuw.length === oud.length;
  return { doe: inDePlaats || (los && c < oud.length) ? 'vervang' : 'duw', van: eerder };
}
