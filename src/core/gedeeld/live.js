// De live verbinding voor chat (fase 2, blok S7; ontwerp hoofdstuk 4): één privé kanaal per gebruiker
// ('gebruiker:<user_id>', Supabase Realtime Broadcast), alleen zolang de app voorop staat. De database stuurt daar een
// seintje bij een nieuw, gelezen of verwijderd bericht: {g: gesprek, v: volgnr} (nooit tekst). Wie luistert, haalt het
// bericht daarna zelf op. Live is alleen een versneller: bij terugkomen haalt de chat op wat er gemist is.
// Alleen jij mag je eigen kanaal lezen (policy op realtime.messages, migratie 13). Op de achtergrond, na uitloggen of
// bij een ander account gaat het kanaal dicht. supabase-js verbindt zelf opnieuw na een storing, en houdt de
// toegangssleutel van het kanaal bij als de sessie wordt ververst.
import { onthoudenAccount, supabase } from '../auth/index.js';
import { opVoorgrond, opAchtergrond, isVoorgrond } from '../levensloop.js';

const SOORTEN = new Set(['bericht', 'gelezen', 'verwijderd', 'verborgen', 'groep']);   // verborgen: door moderatie (S6); groep: naam of leden (S8)
let kanaal = null, van = null, client = null, bijSein = null, bijVerbonden = null, aan = false, stand = 'uit';

/** Hoe staat de verbinding? 'uit' | 'verbinden' | 'verbonden' | 'fout' */
export const liveStand = () => stand;

/** Een seintje van de server → {soort, gesprek, volgnr}, of null als het er raar uitziet. */
export function leesSein(m) {
  const p = m && m.payload;
  if (!m || !SOORTEN.has(m.event) || !p || typeof p.g !== 'string') return null;
  const v = Number(p.v);
  return Number.isFinite(v) ? { soort: m.event, gesprek: p.g, volgnr: v } : null;
}

async function start() {
  const a = onthoudenAccount();
  if (!aan || !a || !isVoorgrond()) return stop();
  if (kanaal && van === a.id) return;
  await stop();
  let sb;
  try { sb = await supabase() } catch (e) { return }
  client = sb.geefClient(); van = a.id; stand = 'verbinden';
  try { await client.realtime.setAuth() } catch (e) { /* zonder sessie lukt verbinden niet; dan 'fout' */ }
  if (van !== a.id) return;   // intussen ander account of gestopt
  const k = client.channel('gebruiker:' + a.id, { config: { private: true } });
  k.on('broadcast', { event: '*' }, m => { const s = leesSein(m); if (s && bijSein) bijSein(s) });
  k.subscribe(st => {
    if (kanaal !== k) return;
    if (st === 'SUBSCRIBED') { const was = stand; stand = 'verbonden'; if (was !== 'verbonden' && bijVerbonden) bijVerbonden() }
    else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') stand = 'fout';   // supabase-js probeert het zelf opnieuw
  });
  kanaal = k;
}

async function stop() {
  const k = kanaal; kanaal = null; van = null; stand = 'uit';
  if (k && client) { try { await client.removeChannel(k) } catch (e) { /* al dicht */ } }
}

let gekoppeld = false;
/**
 * Live aanzetten (alleen met flags.chat; de feature roept dit aan). opSein({soort, gesprek, volgnr}) bij elk seintje;
 * opVerbonden() als de verbinding (opnieuw) staat: dan kan er iets gemist zijn, dus even bijwerken.
 */
export function zetLiveAan({ opSein, opVerbonden } = {}) {
  bijSein = opSein || null; bijVerbonden = opVerbonden || null; aan = true;
  if (!gekoppeld) {
    gekoppeld = true;
    opVoorgrond(() => { start() });
    opAchtergrond(() => { stop() });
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
