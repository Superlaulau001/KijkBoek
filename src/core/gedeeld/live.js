// De live verbinding voor chat (fase 2, blok S7; ontwerp hoofdstuk 4): één privé kanaal per gebruiker
// ('gebruiker:<user_id>', Supabase Realtime Broadcast), alleen zolang de app voorop staat. De database stuurt daar een
// seintje bij een nieuw, gelezen of verwijderd bericht: {g: gesprek, v: volgnr} (nooit tekst). Ook als iemand je als vriend vraagt of ja zegt
// ('vriend', zonder gesprek en zonder wie het was). Wie luistert, haalt het
// bericht of de lijst daarna zelf op. Live is alleen een versneller: bij terugkomen haalt de chat op wat er gemist is.
// Alleen jij mag je eigen kanaal lezen (policy op realtime.messages, migratie 13). Op de achtergrond, na uitloggen of
// bij een ander account gaat het kanaal dicht. supabase-js verbindt zelf opnieuw na een storing, en houdt de
// toegangssleutel van het kanaal bij als de sessie wordt ververst.
import { onthoudenAccount, supabase } from '../auth/index.js';
import { gespreid } from '../geduld.js';
import { opVoorgrond, opAchtergrond, isVoorgrond } from '../levensloop.js';

const SOORTEN = new Set(['bericht', 'gelezen', 'verwijderd', 'verborgen', 'groep', 'quiz', 'vriend']);   // verborgen: door moderatie (S6); groep: naam of leden (S8); quiz: verzet of afgezegd
/** Sluit de server het kanaal zelf, dan na zoveel ms opnieuw proberen, en elke keer dat het weer misgaat twee keer zo laat (tot maxMs). */
export const LIVE = { opnieuwMs: 5000, maxMs: 60_000 };
let kanaal = null, van = null, client = null, bijSein = null, bijVerbonden = null, aan = false, stand = 'uit', wacht = 0, timer = 0, viel = false;

/** Hoe staat de verbinding? 'uit' | 'verbinden' | 'verbonden' | 'fout' */
export const liveStand = () => stand;

/** Een seintje van de server → {soort, gesprek, volgnr}, of null als het er raar uitziet. */
export function leesSein(m) {
  const p = m && m.payload;
  if (!m || !SOORTEN.has(m.event) || !p) return null;
  if (m.event === 'vriend') return { soort: 'vriend', gesprek: null, volgnr: 0 };
  if (typeof p.g !== 'string') return null;
  const v = Number(p.v);
  return Number.isFinite(v) ? { soort: m.event, gesprek: p.g, volgnr: v } : null;
}

// Starten en stoppen gaan na elkaar. Anders luisterden twee starts vlak na elkaar (terug in de app en SIGNED_IN) allebei op hetzelfde
// kanaal, en haalde elk bericht alles twee keer op.
let rij = Promise.resolve();
const naElkaar = fn => (rij = rij.then(fn, fn));
const start = () => naElkaar(beginnen), stop = () => naElkaar(stoppen);

async function beginnen() {
  const a = onthoudenAccount();
  if (!aan || !a || !isVoorgrond()) return stoppen();
  if (kanaal && van === a.id) return;
  await stoppen();
  let sb;
  try { sb = await supabase() } catch (e) { return }
  client = sb.geefClient(); van = a.id; stand = 'verbinden';
  try { await client.realtime.setAuth() } catch (e) { /* zonder sessie lukt verbinden niet; dan 'fout' */ }
  if (onthoudenAccount()?.id !== a.id) return stoppen();   // intussen een ander account of uitgelogd
  const k = client.channel('gebruiker:' + a.id, { config: { private: true } });
  k.on('broadcast', { event: '*' }, m => { const s = leesSein(m); if (s && bijSein) bijSein(s) });
  k.subscribe(st => {
    if (kanaal !== k) return;
    if (st === 'SUBSCRIBED') { const was = stand, storing = viel; stand = 'verbonden'; wacht = 0; viel = false; if (was !== 'verbonden' && bijVerbonden) bijVerbonden(storing) }
    else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') { stand = 'fout'; viel = true }   // supabase-js probeert het zelf opnieuw
    else if (st === 'CLOSED') {   // de server sloot het: dan doet supabase-js niets meer
      kanaal = null; stand = 'fout'; viel = true; clearTimeout(timer);
      timer = setTimeout(start, gespreid(wacht = Math.min(wacht * 2 || LIVE.opnieuwMs, LIVE.maxMs)));
    }
  });
  kanaal = k;
}

async function stoppen() {
  const k = kanaal; kanaal = null; van = null; stand = 'uit'; clearTimeout(timer);
  if (k && client) { try { await client.removeChannel(k) } catch (e) { /* al dicht */ } }
}

let gekoppeld = false;
/**
 * Live aanzetten (alleen met flags.chat; de feature roept dit aan). opSein({soort, gesprek, volgnr}) bij elk seintje;
 * opVerbonden(storing) als de verbinding (opnieuw) staat: dan kan er iets gemist zijn, dus even bijwerken. storing: hij viel weg. Dat overkomt iedereen
 * tegelijk als de server even weg was, dus dan niet allemaal op hetzelfde moment.
 */
export function zetLiveAan({ opSein, opVerbonden } = {}) {
  bijSein = opSein || null; bijVerbonden = opVerbonden || null; aan = true;
  if (!gekoppeld) {
    gekoppeld = true;
    opVoorgrond(() => { start() });
    opAchtergrond(() => { viel = false; stop() });
    supabase().then(sb => sb.geefClient().auth.onAuthStateChange(ev => {
      if (ev === 'SIGNED_OUT') stop(); else if (ev === 'SIGNED_IN') setTimeout(start);
    })).catch(() => {});
  }
  return start();
}

/** Opnieuw kijken of het kanaal bij het ingelogde account hoort (na inloggen of een accountwissel). */
export const controleerLive = () => (aan ? start() : Promise.resolve());

/** Alleen voor tests: alles terug naar het begin. */
export async function zetLiveUit() { aan = false; await stop() }
