// 'Je pas is klaar': het laatste scherm van een nieuw account. De pas staat nog op zijn plek van de stappen ervóór, en klapt open. Het is een gewone pagina in de app:
// de knop onderaan gaat erbij weg. Alleen tekenen.
import { APP_NAME } from '../../app.config.js';
import { $ } from '../../core/dom.js';
import { t } from '../../core/i18n/index.js';
import { openSheet, show } from '../../core/sheets.js';
import { naElkaar } from '../../ui/beweeg/basis.js';
import { DUUR } from '../../ui/beweeg/stappen.js';
import { doeKnop } from '../../ui/doeknop.js';
import { instelRij } from '../../ui/instelrij.js';
import { pas } from '../../ui/pas.js';
import { vol } from './films.js';
import { pasFilms } from './films-screen.js';
import { mijnKaart } from './stand.js';

const tk = (k, v) => t('filmpas.klaar.' + k, v);
/** De open pas, met je vier films en alles wat we van je weten. */
export const openPas = () => `<div class="fppas">${pas({ ...mijnKaart(), films: pasFilms() })}</div>`;
export const deelRij = () => instelRij({ icoon: 'share', tekst: t('filmpas.deel'), attr: 'data-act="pasDeel"' });

export function drawPasKlaar() {
  openSheet(`<div class="fpklaar">${openPas()}<h1 tabindex="-1">${tk('titel')}</h1><p class="iuitleg">${tk(vol() ? 'vol' : 'uitleg')}</p>
    <div class="fprijen">${deelRij()}${instelRij({ icoon: 'download', tekst: tk('letterboxd'), attr: 'data-act="lbStart"' })}</div><div class="fpruimte"></div>
    ${doeKnop({ tekst: tk('naar', { app: APP_NAME }), stand: 'rust', act: 'back' })}</div>`, { kaal: true, smal: true });
}
/** Vanuit de inlogpoort (features/account/poort.js): de pagina staat er meteen. erna = {pas, vraag, knop}: zo worden die van de vorige stap die van hier, en de titel
 *  schuift met de pas mee. Daarna komen de twee regels erbij. De focus gaat naar de titel: zo hoort VoiceOver dat het gelukt is. */
export function toonKlaar(erna) {
  show({ k: 'pasKlaar' }, { meteen: true }); const vak = $('#panel .fpklaar'); if (!vak) return; const h1 = $('h1', vak);
  const w = DUUR.pasWacht; erna.pas($('.pas', vak), [h1]); erna.vraag(h1, w); erna.knop($('.doe', vak), w); h1.focus({ preventScroll: true });
  naElkaar(vak.querySelectorAll('.iuitleg, .fprijen .irij'), [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'translateY(0)' }], { stap: 55, duur: DUUR.film, wacht: w + 185 });
}
