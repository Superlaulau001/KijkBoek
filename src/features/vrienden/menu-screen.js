// Het venster achter de drie puntjes bij een persoon: melden, ontvrienden en blokkeren (met een bevestiging). desc: {naam: id, bevestig, bezig}
import { esc } from '../../core/format.js';
import { openSheet } from '../../core/sheets.js';
import { t } from '../../core/i18n/index.js';
import { button } from '../../ui/button.js';
import { meldKnop } from '../melden/screen.js';
import { bron } from './bron.js';

const tk = (k, v) => t('vrienden.echt.' + k, v);
export function drawPersoonMenu(d) {
  const p = bron().persoon(d.naam), naam = esc(p?.naam || d.naam), uit = d.bezig ? { disabled: 'disabled' } : {};
  const zeker = d.bevestig && `<p class="small">${tk(d.bevestig + 'Uitleg', { naam })}</p><div class="acts">${button({ label: tk(d.bevestig + 'Ja'), act: d.bevestig === 'blokkeren' ? 'persoonBlokkeer' : 'persoonOntvriend', variant: 'dng', attrs: uit })}</div>`;
  openSheet(`<h3 class="mq">${naam}</h3>${zeker || `<div class="acts">${p?.vriend ? button({ label: tk('ontvrienden'), act: 'persoonOntvriend' }) : ''}${button({ label: tk('blokkeren'), act: 'persoonBlokkeer', variant: 'dng' })}${p ? meldKnop({ soort: 'profiel', doel: p.gebruikersnaam, wie: p.gebruikersnaam, klasse: 'btn' }) : ''}</div>`}`);
}
