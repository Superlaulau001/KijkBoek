// Instellingen als lijst: het hoofdscherm (bovenaan je naam, dan de regels uit lijst.js), en de pagina achter een regel.
import { openScherm } from '../../ui/scherm.js';
import { instelRij, instelGroep } from '../../ui/instelrij.js';
import { wordtWoord } from '../../ui/beweeg/woord.js';
import { DUUR } from '../../ui/beweeg/stappen.js';
import { $ } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { settingsParts } from './logic.js';
import { groepen, instelling } from './lijst.js';

/** De schermen van Instellingen horen bij elkaar: de balk blijft staan, en de titel wordt de volgende titel (ui/scherm.js). */
export const FAMILIE = { smal: true, familie: 'instellingen' };
let pagina = '';   // de pagina die je het laatst open had: dan kom je daar nu van terug

/** Het hoofdscherm. desc.waarden = wat er achter de regels stond. Kom je terug van een pagina, dan zie je daar het oude woord het nieuwe worden. */
export function drawLijst(desc) {
  const was = pagina && desc.waarden, nu = {}; pagina = '';
  const rij = r => instelRij({ icoon: r.icoon, tekst: r.naam(desc), waarde: nu[r.id] = r.waarde?.(desc) || '', onder: r.onder?.(desc), rood: r.rood?.(desc), hoog: !!r.onder?.(desc), pijl: !!r.pagina, attr: r.attr?.(desc) ?? `data-instel="${r.id}"` });
  const html = groepen(desc).map(g => instelGroep(g.map(rij).join(''))).join('');
  openScherm({ titel: t('profiel.instellingen') }, `<div class="ilijst">${settingsParts('kop', desc)}${html}</div>`, FAMILIE);
  desc.waarden = nu; if (!was) return;
  for (const id of Object.keys(nu)) if (was[id] && was[id] !== nu[id]) wordtWoord($(`#panel [data-instel="${id}"] .irwaarde`), was[id], { wacht: DUUR.terug });
}

/** De pagina achter een regel. desc: {id} */
export function drawInstelling(desc) {
  const r = instelling(desc.id); pagina = desc.id;
  openScherm({ titel: esc(r.naam(desc)) }, `<div class="ipag">${r.pagina(desc)}</div>`, FAMILIE);
  r.na?.(desc);
}
