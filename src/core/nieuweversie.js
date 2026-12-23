// De balk 'Er is een nieuwe versie'. Op de website zet core/pwa.js hem neer. In de iOS-app staat hij er als deze versie te oud is (min_versie,
// core/opafstand.js), ook over het inlogscherm heen: juist wie nog moet inloggen, komt er met een te oude app misschien niet in.
// Hij blijft staan tot je iets kiest. Klik je hem weg, dan komt hij pas terug als je Fillem opnieuw opent.
import { $ } from './dom.js';
import { APP_STORE } from '../app.config.js';
import { esc } from './format.js';
import { t } from './i18n/index.js';
import { svg } from '../ui/icon.js';

let weg = false;
function balk(soort, tekst, knop) {
  if (weg || $('.update')) return null;
  const u = Object.assign(document.createElement('div'), { className: 'update' + soort }); u.setAttribute('role', 'status');
  u.innerHTML = `<span>${esc(tekst)}</span>${knop}<button type="button" class="usluit" aria-label="${t('ui.sluiten')}">${svg('x', 2.2)}</button>`;
  u.querySelector('.usluit').onclick = () => { weg = true; u.remove() };
  document.body.appendChild(u); return u;
}

/** De website: doe() laadt de nieuwe versie. */
export function toonNieuweVersie(tekst, doe) {
  const u = balk('', tekst, `<button type="button" class="uknop">${t('ui.bijwerken')}</button>`);
  if (u) u.querySelector('.uknop').onclick = doe;
}
/** De iOS-app: bijwerken doe je in de App Store. De knop komt er pas als we het adres kennen. */
export const toonWerkBij = (store = APP_STORE) => { balk(' app', t('ui.werkBij'), store ? `<a class="uknop" href="${esc(store)}">${t('ui.bijwerken')}</a>` : '') };
