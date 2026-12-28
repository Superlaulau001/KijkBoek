// Activiteit van vrienden (fase 2, blok S5, flags.vrienden): wat je vrienden kijken, op hun kijklijst zetten en aan
// lijsten maken. Bovenop core/gedeeld/activiteit.js. In het geheugen, per account; na VERS_MS opnieuw ophalen
// (zo ver als je al was), 'Meer' haalt de volgende pagina erbij. De eerste pagina blijft ook op het toestel, voor als er geen verbinding is (bewaard.js).
import { onthoudenAccount } from '../../core/auth/index.js';
import { bewaar, bewaard } from '../../core/gedeeld/bewaard.js';
import { lijstFilms } from './echt-vormen.js';
import { haalActiviteit, PER_PAGINA } from '../../core/gedeeld/activiteit.js';

export const VERS_MS = 60_000;
/** Verversen gaat met zoveel tegelijk (meer geeft de server niet), en hooguit zoveel keer. */
const VEEL = 50, KEREN = 10;

const leeg = () => ({ van: null, items: [], meer: false, geladen: false, laadt: false, fout: null, op: 0 });
let st = leeg();
const wie = () => onthoudenAccount()?.id || null;
/** De stand van dit account. Een ander account begint opnieuw, met wat er van de vorige keer op het toestel staat (op = 0: dat is nooit vers). */
function stand() {
  if (st.van !== wie()) { const items = bewaard('activiteit'); st = { ...leeg(), van: wie(), ...(Array.isArray(items) && { items, geladen: true }) } }
  return st;
}
const onthoud = s => bewaar('activiteit', s.items.slice(0, PER_PAGINA));

/** Een rij van de server → een item voor het scherm (moment in ms, film-id als getal). */
export function naarItem(r) {
  return {
    soort: r.soort, id: r.id, gebruikersnaam: r.gebruikersnaam, weergavenaam: r.weergavenaam, moment: Date.parse(r.moment) || 0,
    filmId: r.film_id == null ? null : Number(r.film_id), custom: !!r.custom, t: r.custom ? r.t || '' : '', r: r.r ?? null, d: r.d || '',
    rev: r.rev || '', lijstNaam: r.lijst_naam || '', lijstAantal: r.lijst_aantal ?? 0,
    lijstItems: lijstFilms(r.lijst_items).map(f => (f.custom ? f : { ...f, titel: '' })), _moment: r.moment   // de server geeft de eerste vier films van een lijst mee
  };
}

/** → {stand: 'laden' | 'fout' | 'ok', items, meer, laadtMeer, fout} */
export function activiteitStand() {
  const s = stand();
  if (!s.geladen) return s.fout ? { stand: 'fout', fout: s.fout, items: [] } : { stand: 'laden', items: [] };
  return { stand: 'ok', items: s.items, meer: s.meer, laadtMeer: s.laadt, fout: s.fout };
}

/**
 * Verversen gaat even ver terug als je met 'Meer' al was (zoveel items): ook verderop kan een vriend iets hebben weggehaald of verbeterd, en dat bleef anders staan
 * zolang de app open was. haal({na, aantal}) geeft één pagina van de server. Ook voor groepen. → {ok, items, meer} of {fout}
 */
export async function vanafBoven(haal, zoveel) {
  const items = [], al = new Set(); let r;
  for (let keer = 0; keer < KEREN; keer++) {
    const l = items[items.length - 1];
    r = await haal({ na: l ? { id: l.id, moment: l._moment } : null, aantal: zoveel > PER_PAGINA ? VEEL : PER_PAGINA });
    if (r.fout) return items.length ? { ok: true, items, meer: true } : r;   // halverwege mis: metRest houdt de rest zoals hij was
    for (const a of r.items.map(naarItem)) if (!al.has(a.id)) { al.add(a.id); items.push(a) }
    if (!r.meer || items.length >= zoveel) break;
  }
  return { ok: true, items, meer: r.meer };
}

/**
 * Lukte het verversen maar half, of haalde je intussen nog een pagina op, dan komt achter het verse wat je al had: anders viel de lijst onder je vinger terug.
 * Sluiten ze niet op elkaar aan (er kwam veel bij) of is er niets meer, dan alleen het verse. Ook voor groepen. → {items, meer}
 */
export function metRest(vers, meer, oud) {
  if (!meer || vers.length >= oud.items.length) return { items: vers, meer };
  const l = vers[vers.length - 1], i = l ? oud.items.findIndex(a => a.id === l.id && a._moment === l._moment) : -1;
  if (i < 0 || i === oud.items.length - 1) return { items: vers, meer };
  const al = new Set(vers.map(a => a.id));
  return { items: [...vers, ...oud.items.slice(i + 1).filter(a => !al.has(a.id))], meer: oud.meer };
}

/**
 * Ophalen of verversen als dat langer geleden is dan VERS_MS (opnieuw: altijd; eerste: alleen als er nog niets is).
 * klaar() als het antwoord er is. Na een fout pas weer na VERS_MS of bij opnieuw, zodat een tab zonder internet niet blijft vragen.
 */
export function laadActiviteit(klaar, { opnieuw = false, eerste = false } = {}) {
  const s = stand();
  if (s.laadt || (!opnieuw && s.op && (eerste || Date.now() - s.op < VERS_MS))) return;
  s.laadt = true; s.op = Date.now();
  vanafBoven(haalActiviteit, s.items.length).then(r => {
    if (stand() !== s) return;   // intussen een ander account
    s.laadt = false;
    if (r.fout) s.fout = r.fout === 'niet-beschikbaar' ? null : r.fout;
    else { Object.assign(s, metRest(r.items, r.meer, s), { fout: null }); onthoud(s) }
    if (!r.fout || r.fout === 'niet-beschikbaar') s.geladen = true;
    klaar();
  });
}

/** De volgende pagina erbij (zonder dubbele). */
export function meerActiviteit(klaar) {
  const s = stand(); if (s.laadt || !s.meer || !s.items.length) return;
  const laatste = s.items[s.items.length - 1];
  s.laadt = true;
  haalActiviteit({ na: { id: laatste.id, moment: laatste._moment } }).then(r => {
    if (stand() !== s) return;
    s.laadt = false;
    if (r.fout) s.fout = r.fout;
    else {
      const al = new Set(s.items.map(a => a.id));
      s.items.push(...r.items.map(naarItem).filter(a => !al.has(a.id)));
      Object.assign(s, { meer: r.meer, fout: null });
    }
    klaar();
  });
  klaar();   // knop toont 'Laden…'
}

/** Na ontvrienden of blokkeren: zijn activiteit meteen weg, en de volgende keer opnieuw ophalen. */
export function vergeetActiviteitVan(naam) { const s = stand(); s.items = s.items.filter(a => a.gebruikersnaam !== naam); s.op = 0; onthoud(s) }
/** Alleen voor tests. */
export function vergeetActiviteit() { st = leeg() }
