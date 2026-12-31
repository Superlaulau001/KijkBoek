// Wat je profiel aan Instellingen toevoegt (features/instellingen/lijst.js): 'Wie ziet je films' en 'Jouw code', met hun pagina. Alleen tekenen; wat de knoppen
// doen staat in index.js.
import { t } from '../../core/i18n/index.js';
import { settingsParts } from '../instellingen/logic.js';
import { aan, mijnCode, profielStand } from './logic.js';
import { profielBlok } from './screen.js';

/** De regels zijn er zodra er een profiel op de server staat, en zolang we dat nog niet weten. Heb je er geen, dan valt er niets te kiezen. */
const teZien = () => aan() && profielStand().stand !== 'geen';
export const zichtbaarRegel = {
  id: 'zichtbaar', plek: 11, icoon: 'oog', account: 'profiel', teZien, naam: () => t('mijnprofiel.zichtbaarKop'),
  waarde() { const p = profielStand().profiel; return p ? t(p.openbaar ? 'mijnprofiel.openbaar' : 'mijnprofiel.prive') : '' },
  pagina: desc => profielBlok(desc) + settingsParts('zichtbaar', desc)
};
export const codeRegel = { id: 'code', plek: 21, icoon: 'ikplus', account: 'profiel', teZien, naam: () => t('mijnprofiel.code'), waarde: mijnCode, pagina: profielBlok };
