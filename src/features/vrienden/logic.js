// Vrienden: nu alleen VOORBEELD-inhoud (geen echte vrienden). Fase 2 vervangt dit door core/gedeeld
// (wederzijdse vriendschappen, activiteit, chat), achter flags.vrienden / flags.chat.
import { S } from '../../core/shell.js';
import { T } from '../../core/tmdb/client.js';

/** Begin-stand van de tab (ook na 2 minuten weg, zie core/tabstand.js). */
export function beginStand() { S.soc = 'act' }   // onderdeel: act (activiteit) | chat
beginStand();
// id = vaste sleutel per persoon (straks het account-id): daaruit komt de kleur van de avatar (ui/avatar.js).
const FR = ['Sanne', 'Tom', 'Noor', 'Daan', 'Lisa'].map(n => ({ id: 'demo-' + n.toLowerCase(), n }));
// soort → tekstsleutel vrienden.act.<soort>; uur = hoeveel uur geleden (getoond met fmtRelative)
const ACT = [
  { f: 0, id: 666277, t: 'Past Lives', uur: 2, soort: 'gezien', r: 88 },
  { f: 1, id: 693134, t: 'Dune: Part Two', uur: 5, soort: 'wilZien' },
  { f: 2, id: 976893, t: 'Perfect Days', uur: 24, soort: 'review', q: 'review' },
  { f: 3, id: 915935, t: 'Anatomy of a Fall', uur: 24, soort: 'gezien', r: 74 },
  { f: 4, id: 872585, t: 'Oppenheimer', uur: 48, soort: 'wilZien' },
  { f: 0, id: 792307, t: 'Poor Things', uur: 72, soort: 'lijst' }];
// berichten: [richting, tekstsleutel vrienden.bericht.<k> | {id, t}]
const CHAT = [
  { f: 0, tm: '14:02', nw: true, m: [['in', 'm1'], ['in', { id: 666277, t: 'Past Lives' }], ['out', 'm2'], ['in', 'm3']] },
  { f: 1, tm: 'gisteren', m: [['out', { id: 693134, t: 'Dune: Part Two' }], ['out', 'm4'], ['in', 'm5']] },
  { f: 2, tm: 'ma', m: [['in', { id: 976893, t: 'Perfect Days' }], ['in', 'm6']] }];

// voorbeeld voor 'Samen gezien' (samen.js): cijfers van een paar bekende films
const SAMEN = [[27205, 'Inception', 1, 100], [27205, 'Inception', 3, 66], [155, 'The Dark Knight', 0, 96], [155, 'The Dark Knight', 2, 58], [603, 'The Matrix', 4, 82]];
export const samenItems = () => SAMEN.map(([filmId, t, f, r]) => ({ filmId, t, naam: FR[f].n, r }));
export const friends = () => FR;
export const activity = () => ACT.map(a => ({ ...a, fr: FR[a.f], at: Date.now() - a.uur * 36e5 }));
export const chats = () => CHAT.map(c => ({ ...c, fr: FR[c.f], last: c.m[c.m.length - 1] }));
export const chatOf = i => { const c = CHAT[i]; return c && { ...c, fr: FR[c.f] } };
export const tmdbOn = () => !!T.key;
