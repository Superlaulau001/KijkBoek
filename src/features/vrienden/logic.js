// Vrienden: nu alleen VOORBEELD-inhoud (geen echte vrienden). Fase 2 vervangt dit door core/realtime
// (wederzijdse vriendschappen, activiteit, chat), achter flags.vrienden / flags.chat.
import { S } from '../../core/shell.js';
import { T } from '../../core/tmdb/client.js';
import { docOf } from '../../core/films.js';

S.soc = 'act';   // onderdeel: act (activiteit) | chat
const FR = [{ n: 'Sanne', c: 1 }, { n: 'Tom', c: 2 }, { n: 'Noor', c: 3 }, { n: 'Daan', c: 4 }, { n: 'Lisa', c: 5 }];
// soort → tekstsleutel vrienden.act.<soort>; w → vrienden.wanneer.<w>
const ACT = [
  { f: 0, id: 666277, t: 'Past Lives', w: 'uur2', soort: 'gezien' },
  { f: 1, id: 693134, t: 'Dune: Part Two', w: 'uur5', soort: 'kijklijstHij' },
  { f: 2, id: 976893, t: 'Perfect Days', w: 'gisteren', soort: 'review', q: 'review' },
  { f: 3, id: 915935, t: 'Anatomy of a Fall', w: 'gisteren', soort: 'gezien' },
  { f: 4, id: 872585, t: 'Oppenheimer', w: 'dagen2', soort: 'kijklijstZij' },
  { f: 0, id: 792307, t: 'Poor Things', w: 'dagen3', soort: 'lijst' }];
// berichten: [richting, tekstsleutel vrienden.bericht.<k> | {id, t}]
const CHAT = [
  { f: 0, tm: '14:02', nw: true, m: [['in', 'm1'], ['in', { id: 666277, t: 'Past Lives' }], ['out', 'm2'], ['in', 'm3']] },
  { f: 1, tm: 'gisteren', m: [['out', { id: 693134, t: 'Dune: Part Two' }], ['out', 'm4'], ['in', 'm5']] },
  { f: 2, tm: 'ma', m: [['in', { id: 976893, t: 'Perfect Days' }], ['in', 'm6']] }];

export const friends = () => FR;
export const activity = () => ACT.map(a => ({ ...a, fr: FR[a.f] }));
export const chats = () => CHAT.map(c => ({ ...c, fr: FR[c.f], last: c.m[c.m.length - 1] }));
export const chatOf = i => { const c = CHAT[i]; return c && { ...c, fr: FR[c.f] } };
export const tmdbOn = () => !!T.key;
export const onWatch = id => !!docOf(id)?.watch;
