// Het menu van een lijst: komt van onder in beeld na een tik op de ronde knop, net als dat van een film (film/menu.css). Bovenaan drie grote knoppen op een
// filmstrook, daaronder rijen. Je kijklijst heeft een eigen menu met dezelfde onderdelen (drawKijkMenu in features/kijklijst/screen.js). Wat een tik doet: menu-actions.js.
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { openSheet } from '../../core/sheets.js';
import { svg } from '../../ui/icon.js';
import { VOLGORDES, volgVan } from './volgorde.js';
import { listOf } from './logic.js';
import { flags } from '../../flags.js';

/** aan = true of false voor een knop die je aan en uit zet; anders weglaten. */
export const vak = (attr, icoon, tekst, aan) => `<button class="fmvak" ${attr}${aan === undefined ? '' : ` aria-pressed="${aan}"`}>${svg(icoon)}<span>${tekst}</span></button>`;
export const rij = (attr, icoon, tekst, cls = '') => `<button class="fmrij ${cls}" ${attr}>${svg(icoon)}<span>${tekst}</span></button>`;
/** De rij 'Volgorde', met rechts wat er nu gekozen is. Een tik klapt de keuzes open. */
export function volgRij(keuzes, nu, open) {
  const knop = k => `<button data-lvolg="${k}" aria-pressed="${k === nu}"${k === 'eigen' ? ' class="breed"' : ''}>${t(k === 'eigen' ? 'lijsten.zelfSlepen' : 'lijsten.volg.' + k)}</button>`;
  return `<button class="fmrij" data-act="lijstVolg" aria-expanded="${!!open}">${svg('volgorde')}<span>${t('lijsten.volgorde')}</span><small>${t('lijsten.volg.' + nu)}</small></button>${open ? `<div class="lvolg" role="group" aria-label="${t('lijsten.volgorde')}">${keuzes.map(knop).join('')}</div>` : ''}`;
}
export const menuVenster = (titel, vakken, rijen) => openSheet(`<div class="fmenu lmenu"><h2 class="vo">${esc(titel)}</h2><div class="strook"><div class="fmvakken">${vakken}</div></div>
  <div class="fmrijen">${rijen}</div><button class="fmklaar" data-act="close">${t('lijsten.klaar')}</button></div>`);

/** Venster 'lijstMenu'. desc: {lid, volg: is de rij Volgorde open, confirm} */
export function drawLijstMenu(desc) {
  const L = listOf(desc.lid); if (!L) { menuVenster('', '', `<p class="lleeg">${t('lijsten.bestaatNiet')}</p>`); return }
  menuVenster(L.name,
    vak('data-lmaak="films"', 'plus', t('lijsten.filmsErbij')) + vak('data-act="lijstKies"', 'dice', t('lijsten.kiesEen')) + vak('data-lmaak="affiche"', 'affiche', t('lijsten.affiche')),
    volgRij(VOLGORDES.filter(k => k !== 'eigen' || flags.lijstSlepen), volgVan(L), desc.volg) + rij('data-act="lren"', 'pen', t('lijsten.naamWijzigen'))
      + (L.items.length ? rij('data-act="lijstRijen"', 'min', t('lijsten.filmsWeghalen')) + rij('data-act="lijstDeel"', 'share', t('lijsten.deelAffiche')) : '') + rij('data-act="ldel"', 'x', t(desc.confirm ? 'lijsten.nogmaals' : 'lijsten.verwijderen'), 'weg'));
}
