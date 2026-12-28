// De opslag delen met andere tabbladen (tabbladen.js, bewaren.js): overnemen wat een ander schreef, en de sync laten werken op een toestel
// waar meer tabbladen op schrijven. Alleen index.js gebruikt dit bestand.
import { syncCursors } from './accountopslag.js';
import { onthoudenAccount } from '../auth/index.js';
import { recordsVan } from './geheugen.js';
import { neemOver, vuil, schrijfSync, Verouderd } from './bewaren.js';
import { gemist, verwerkt, meerTabbladen, alleenVersturen } from './tabbladen.js';

/** Zo lang na een seintje kijkt dit tabblad of de ander zijn wijziging ook verstuurd heeft. */
export const VANGNET = { ms: 8000 };
const samen = (a, b) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(s => [s, [...(a[s] || []), ...(b[s] || [])]]));

/**
 * wie() → id van de gebruiker, of null als de opslag (nog) niet open is. inRij, laden: zie index.js. elders() = het geheugen veranderde
 * door iets van buiten dit tabblad. versturen() = er staat misschien nog iets klaar voor de server. oudWeg(id, op): zie wisOudeVan (onderhoud.js).
 */
export function maakOvernemen({ wie, inRij, laden, elders, versturen, oudWeg }) {
  let nieuws = null, vangnet = 0;

  /** Seintje van een ander tabblad: alleen dat opnieuw lezen. In de schrijfrij, dus nooit midden in een eigen wijziging. */
  function bijNieuws({ ids, stand }) {
    if (!wie()) return;
    const wacht = nieuws; nieuws = { ids: wacht ? wacht.ids && ids && samen(wacht.ids, ids) : ids, standen: [...(wacht ? wacht.standen : []), stand] };
    if (!wacht) inRij(async () => {
      const n = nieuws; nieuws = null;
      if (!wie()) return;
      if (!n.ids) { await laden(); elders(); return }
      if (await neemOver(n.ids, wie())) elders();
      n.standen.forEach(verwerkt);
    }).catch(e => console.warn('Overnemen uit een ander tabblad mislukt:', e));
    // dat tabblad verstuurt het zelf; is het intussen gesloten, dan doen wij het. In de rij: pas kijken als het overnemen klaar is
    clearTimeout(vangnet); vangnet = setTimeout(() => inRij(async () => versturen()).catch(() => {}), VANGNET.ms); vangnet.unref?.();
  }

  /** Stond dit tabblad stil (op de achtergrond, of terug met de vorige-knop) terwijl een ander schreef? Dan alles opnieuw lezen. */
  const bijwerken = () => inRij(async () => { if (wie() && gemist()) { await laden(); elders() } });

  /**
   * Wat sync.js nodig heeft, voor account uid. nogActief() = de sync is niet gestopt. De sync leest uit het geheugen (dat is gelijk aan het
   * toestel) en schrijft naar het toestel én het geheugen (schrijfSync). Zo leest een ronde niet elke keer alles van het toestel.
   * De sessie van Supabase is van alle tabbladen samen. Logt een ander tabblad uit of met een ander account in, dan mag deze sync niets meer
   * versturen (het kwam bij dat andere account terecht) en niets meer schrijven: daarom vóór elke stap kijken wie er is ingelogd.
   */
  function voorSync(uid, server, nogActief) {
    const isUid = () => (onthoudenAccount() || {}).id === uid, bewaakt = isUid(), cursors = syncCursors(uid);
    const bezig = () => nogActief() && wie() === uid && (!bewaakt || isUid());
    const let_op = () => { if (!bezig()) throw new Error('sync gestopt') };
    // elke vraag, ook een die er later bij komt: na uitloggen gaat er niets meer weg
    const alsHetMag = naam => async (...a) => { let_op(); return server[naam](...a) };
    return {
      alleen: alleenVersturen,
      server: Object.fromEntries(Object.keys(server).filter(n => typeof server[n] === 'function').map(n => [n, alsHetMag(n)])),
      cursors: { get: cursors.get, set: (t, v) => bezig() && cursors.set(t, v) },
      lokaal: {
        alle: async s => (bezig() ? recordsVan(s) : []),
        wissel: w => schrijfSync(w, uid), verwijder: weg => schrijfSync({ weg }, uid),
        // elke stap van de sync in de schrijfrij: nooit tegelijk met een wijziging van de gebruiker. Schreef een ander tabblad er net
        // tussen, dan die stap opnieuw, met wat er nu staat
        rij: fn => inRij(async () => {
          for (let keer = 1; ; keer++) {
            let_op();
            try { return await fn() } catch (e) { if (!(e instanceof Verouderd) || keer >= 6) throw e; elders() }
          }
        }),
        // op een ander toestel is alles gewist: ook wat hier van vóór het account nog stond
        gewist: op => inRij(() => { let_op(); return oudWeg(uid, op) }),
        // vóór elke ronde: heeft een ander tabblad iets bewaard of al verstuurd?
        begin: () => inRij(async () => {
          let_op();
          if (!meerTabbladen()) return;
          if (gemist()) { await laden(); elders() } else if (await neemOver(await vuil(), uid)) elders();
        })
      }
    };
  }

  return { bijNieuws, bijwerken, voorSync };
}
