// Berichten versturen en weghalen. Een bericht staat meteen in beeld ('wordt verstuurd'), met een id van de app: hetzelfde bericht nog eens
// versturen geeft nooit een dubbel. Per gesprek gaat er één tegelijk de deur uit, in de volgorde waarin je ze typte. Lukt het niet door het
// netwerk, dan staat er 'niet verstuurd', en gaat het vanzelf alsnog: als het internet of de app terugkomt, als live weer verbindt (logic.js),
// of als je iets nieuws stuurt. Tot het weg is, staat het ook op het toestel: sluit je de app, dan gaat het de volgende keer mee.
import { stuurBericht, verwijderBericht, MAX_TEKENS } from '../../core/gedeeld/chat.js';
import { bewaarPost, vergeetPost } from '../../core/gedeeld/bewaard.js';
import { NETWERK, stand, gesprek, wijzig, opVolgorde, werkLijstBij, bewaarBericht, isTeOud, meldDicht } from './geheugen.js';

/** Een bericht dat zo vaak strandde, houdt de berichten erna niet meer tegen. */
const WACHT_OP = 3;

/** Tekst klaarmaken: spaties aan begin en eind weg. → {tekst} of {fout: 'leeg' | 'te-lang'} */
export function controleer(tekst) {
  const t = String(tekst ?? '').trim();
  if (!t) return { fout: 'leeg' };
  if (Array.from(t).length > MAX_TEKENS) return { fout: 'te-lang' };
  return { tekst: t };
}

/** Een bericht (tekst en/of film) versturen; het staat meteen in beeld. → {ok} of {fout} */
export function stuur(id, { tekst = null, filmId = null }) {
  if (tekst != null) { const c = controleer(tekst); if (c.fout) return Promise.resolve(c); tekst = c.tekst }
  if (!tekst && filmId == null) return Promise.resolve({ fout: 'leeg' });
  const g = gesprek(id);
  const b = { id: crypto.randomUUID(), volgnr: null, vanMij: true, tekst: tekst || '', filmId: filmId ?? null, moment: Date.now(), verwijderd: false, status: 'bezig' };
  const eerst = wachtend(g);   // wat er nog lag, gaat vóór
  g.berichten.push(b); bewaarBericht(g, b); eerst.forEach(x => inDeRij(g, x));
  const klaar = inDeRij(g, b); wijzig();
  return klaar;
}

/** Eigen berichten die door het netwerk bleven liggen, in de volgorde waarin je ze typte. */
export const wachtend = g => g.berichten.filter(b => b.volgnr == null && b.status === 'mislukt' && NETWERK.has(b.fout));

/** Achteraan in de rij van dit gesprek. → {ok} of {fout} zodra dit bericht aan de beurt was. */
function inDeRij(g, b) {
  const s = stand();
  Object.assign(b, { status: 'bezig', fout: null });
  const beurt = g.rij.then(() => verstuurNu(g, b, s)); g.rij = beurt.catch(() => {});
  return beurt;
}
async function verstuurNu(g, b, s) {
  if (stand() !== s) return { fout: 'onbekend' };       // intussen een ander account: nooit onder die naam versturen
  if (!g.berichten.includes(b)) return { ok: true };    // was toch al aangekomen: de versie van de server staat er
  if (isTeOud(b)) { Object.assign(b, { status: 'mislukt', fout: 'te-oud' }); bewaarBericht(g, b); wijzig(); return { fout: 'te-oud' } }
  // bleef een eerder bericht liggen, dan wacht dit mee: anders komen ze door elkaar aan
  const eerder = wachtend(g).find(x => x.moment <= b.moment && x.keer < WACHT_OP);
  if (eerder) { Object.assign(b, { status: 'mislukt', fout: eerder.fout }); wijzig(); return { fout: eerder.fout } }
  const r = await stuurBericht({ id: b.id, gesprek: g.id, tekst: b.tekst || null, filmId: b.filmId });
  if (stand() !== s) return r;
  if (r.fout) {
    Object.assign(b, { status: 'mislukt', fout: r.fout, keer: (b.keer || 0) + 1 });
    if (r.fout === 'niet-gevonden') vergeetPost(b.id); else if (!NETWERK.has(r.fout)) bewaarBericht(g, b);   // de server wil het niet: dan ook niet steeds opnieuw na een herstart
    // geblokkeerd of geen vrienden meer (de lijst wist dat nog niet): het invoerveld gaat dicht. In een groep zegt de nieuwe lijst wat er is (echt-bron.js):
    // ben je geschorst, of is de quiz afgezegd en de groep weg?
    if (r.fout === 'kan-niet-sturen' && (g.info?.soort || 'twee') === 'twee') {
      g.info = { ...g.info, kanSturen: false };
      const x = (s.lijst || []).find(l => l.id === g.id); if (x) x.kanSturen = false;
      meldDicht();
    }
    wijzig(); return r;
  }
  vergeetPost(b.id); Object.assign(b, { volgnr: r.volgnr, moment: r.moment, status: null, fout: null });
  // het was de vorige keer toch aangekomen, en daarna kwam er meer dan een pagina bij: dan hoort het bij 'Oudere berichten', anders zit er een gat achter
  if (g.meer && g.berichten.some(x => x.volgnr != null) && g.berichten.every(x => x === b || x.volgnr == null || x.volgnr > b.volgnr)) g.berichten = g.berichten.filter(x => x !== b);
  opVolgorde(g.berichten);
  werkLijstBij(g.id, b);
  wijzig();
  return { ok: true };
}

/** Een mislukt bericht opnieuw versturen. Lag het aan het netwerk, dan alles wat er in dit gesprek nog ligt, op volgorde. */
export function opnieuw(id, berichtId) {
  const g = gesprek(id), b = g.berichten.find(x => x.id === berichtId);
  if (!b || b.status !== 'mislukt') return Promise.resolve({ fout: 'ongeldig' });
  b.wil = Date.now();
  const uit = (NETWERK.has(b.fout) ? wachtend(g) : [b]).map(x => [x, inDeRij(g, x)]).find(([x]) => x === b)[1];
  bewaarBericht(g, b); wijzig(); return uit;
}
/** Alles wat in dit gesprek door het netwerk bleef liggen alsnog. */
export function stuurWachtende(g) {
  for (const [id, nog] of g.weg) if (nog) ookDaarWeg(g, id);
  return Promise.all(wachtend(g).map(b => inDeRij(g, b)));
}
/** Een bericht dat niet verstuurd leek, kan toch zijn aangekomen. Haal je het weg, dan ook op de server; lukt dat nu niet, dan gaat het mee met wat er nog ligt. */
async function ookDaarWeg(g, id) {
  g.weg.set(id, true); bewaarPost(g.id, { id, moment: Date.now(), weg: true });
  const s = stand(), r = await verwijderBericht(id); if (stand() !== s) return;
  g.weg.set(id, NETWERK.has(r.fout)); if (!NETWERK.has(r.fout)) vergeetPost(id);
  if (r.weg) { s.op = 0; wijzig() }   // stond er toch: dan klopt de lijst met gesprekken ook niet meer
}

/** Je eigen bericht verwijderen. → {ok} of {fout} */
export async function verwijder(id, berichtId) {
  const g = gesprek(id), b = g.berichten.find(x => x.id === berichtId);
  if (!b || !b.vanMij) return { fout: 'ongeldig' };
  if (b.volgnr == null) {   // niet verstuurd
    if (b.status !== 'mislukt') return { fout: 'ongeldig' };   // is net onderweg
    if (NETWERK.has(b.fout) || b.fout === 'te-oud') ookDaarWeg(g, berichtId); else vergeetPost(berichtId);
    g.berichten = g.berichten.filter(x => x !== b); wijzig(); return { ok: true };
  }
  const r = await verwijderBericht(berichtId);
  if (r.fout) return r;
  Object.assign(b, { tekst: '', filmId: null, verwijderd: true });
  werkLijstBij(id, null); wijzig();
  return { ok: true };
}
