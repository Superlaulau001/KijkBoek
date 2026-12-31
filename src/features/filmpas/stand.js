// Hoe het met je filmpas staat, en wat erop staat. Voor de pagina achter je naam (pagina.js), 'Je pas is klaar' (klaar.js) en de kop van Instellingen
// (features/profiel/kop.js). Ophalen doet features/mijnprofiel; je pas op je account zetten doet maken.js.
import { flags } from '../../flags.js';
import { iso } from '../../core/format.js';
import { bewaard } from '../../core/gedeeld/bewaard.js';
import { bekendProfiel, mijnWeergavenaam } from '../../core/gedeeld/profiel.js';
import { aan, mijnCode, profielStand } from '../mijnprofiel/logic.js';
import { mijnFoto, mijnNaam } from '../profiel/mij-logic.js';
import { mijnKleur } from './logic.js';
import { ANDERE_NAAM, pasWacht } from './maken.js';

/**
 * 'ok' = je pas is er. 'maken' = je hebt er nog geen (je account is van vóór de filmpas). 'naam' = eerst moet je een andere naam kiezen. 'wacht' = hij komt vanzelf, zodra
 * de server te bereiken is. 'laden' en 'fout' = we weten nog niet of je er een hebt. '' = de filmpas staat uit, of je bent niet ingelogd.
 */
export function pasStand() {
  if (!flags.filmpas || !aan()) return '';
  const w = pasWacht(); if (w && !w.gemaakt) return ANDERE_NAAM.includes(w.fout) ? 'naam' : 'wacht';
  const { stand } = profielStand(); return stand === 'geen' ? 'maken' : stand === 'ok' || bewaard('naam') ? 'ok' : stand;
}
/** Je gebruikersnaam, ook zonder internet. '' = die heb je nog niet. */
export const mijnGebruikersnaam = () => (bekendProfiel() === undefined ? bewaard('naam') : bekendProfiel()?.gebruikersnaam) || '';
/** Koos je 'Alleen vrienden', maar weet de server dat nog niet? Dan ziet iedereen je films nog. */
export const nogOpenbaar = () => !!pasWacht()?.gemaakt;

/** Wat er op je pas staat. Je code en sinds wanneer je er bent weet alleen de server: zonder internet staan ze er niet, en ook niet wie je films ziet (open: null). */
export function mijnKaart() {
  const p = bekendProfiel();
  return { naam: mijnWeergavenaam() || mijnNaam(), gebruikersnaam: mijnGebruikersnaam(), kleur: mijnKleur(), foto: mijnFoto(), open: p ? !!p.openbaar : null, sinds: p?.created_at ? iso(new Date(p.created_at)) : '', code: mijnCode() };
}
