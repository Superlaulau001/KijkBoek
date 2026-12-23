// Activiteit van vrienden (fase 2, blok S5, flags.vrienden): wat je vrienden kijken, op hun kijklijst zetten en aan
// lijsten maken. Bovenop core/gedeeld/activiteit.js. Alleen in het geheugen, per account; na VERS_MS opnieuw ophalen
// (de eerste pagina), 'Meer' haalt de volgende pagina erbij.
import { onthoudenAccount } from '../../core/auth/index.js';
import { lijstFilms, metPoster } from './echt-vormen.js';
import { haalActiviteit } from '../../core/gedeeld/activiteit.js';

export const VERS_MS = 60_000;

const leeg = () => ({ van: null, items: [], meer: false, geladen: false, laadt: false, fout: null, op: 0 });
let st = leeg();
const wie = () => onthoudenAccount()?.id || null;
/** De stand van dit account (een ander account begint leeg). */
function stand() { if (st.van !== wie()) st = { ...leeg(), van: wie() }; return st }

/** Een rij van de server → een item voor het scherm (moment in ms, film-id als getal). */
export function naarItem(r) {
  return {
    soort: r.soort, id: r.id, gebruikersnaam: r.gebruikersnaam, weergavenaam: r.weergavenaam, moment: Date.parse(r.moment) || 0,
    filmId: r.film_id == null ? null : Number(r.film_id), custom: !!r.custom, t: r.custom ? r.t || '' : '', r: r.r ?? null, d: r.d || '',
    rev: r.rev || '', lijstNaam: r.lijst_naam || '', lijstAantal: r.lijst_aantal ?? 0,
    lijstFilms: metPoster(lijstFilms(r.lijst_items)), _moment: r.moment   // de server geeft de eerste vier films van een lijst mee
  };
}

/** → {stand: 'laden' | 'fout' | 'ok', items, meer, laadtMeer, fout} */
export function activiteitStand() {
  const s = stand();
  if (!s.geladen) return s.fout ? { stand: 'fout', fout: s.fout, items: [] } : { stand: 'laden', items: [] };
  return { stand: 'ok', items: s.items, meer: s.meer, laadtMeer: s.laadt, fout: s.fout };
}

/**
 * Een verse eerste pagina, met daarachter wat je met 'Meer' al had opgehaald: anders viel de lijst onder je vinger terug tot tien items.
 * Sluiten ze niet op elkaar aan (er kwam meer dan een pagina bij), dan alleen de verse. Ook voor groepen. → {items, meer}
 */
export function metRest(vers, meer, oud) {
  const l = vers[vers.length - 1], i = l ? oud.items.findIndex(a => a.id === l.id && a._moment === l._moment) : -1;
  if (i < 0 || i === oud.items.length - 1) return { items: vers, meer };
  const al = new Set(vers.map(a => a.id));
  return { items: [...vers, ...oud.items.slice(i + 1).filter(a => !al.has(a.id))], meer: oud.meer };
}

/**
 * De eerste pagina ophalen als die er nog niet is of ouder is dan VERS_MS (opnieuw: altijd; eerste: alleen als er nog niets is).
 * klaar() als het antwoord er is. Na een fout pas weer na VERS_MS of bij opnieuw, zodat een tab zonder internet niet blijft vragen.
 */
export function laadActiviteit(klaar, { opnieuw = false, eerste = false } = {}) {
  const s = stand();
  if (s.laadt || (!opnieuw && s.op && (eerste || Date.now() - s.op < VERS_MS))) return;
  s.laadt = true; s.op = Date.now();
  haalActiviteit().then(r => {
    if (stand() !== s) return;   // intussen een ander account
    s.laadt = false;
    if (r.fout) s.fout = r.fout === 'niet-beschikbaar' ? null : r.fout;
    else Object.assign(s, metRest(r.items.map(naarItem), r.meer, s), { fout: null });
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
export function vergeetActiviteitVan(naam) { const s = stand(); s.items = s.items.filter(a => a.gebruikersnaam !== naam); s.op = 0 }
/** Na een nieuwe vriend: de volgende keer opnieuw ophalen. */
export function activiteitVerouderd() { stand().op = 0 }
/** Alleen voor tests. */
export function vergeetActiviteit() { st = leeg() }
