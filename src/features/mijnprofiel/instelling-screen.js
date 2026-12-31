// Wat je profiel aan Instellingen toevoegt (features/instellingen/lijst.js): 'Wie ziet je films' en 'Jouw code', met hun pagina. Alleen tekenen; wat de knoppen
// doen staat in index.js.
import { flags } from '../../flags.js';
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { button } from '../../ui/button.js';
import { instelLink, keuzeLijst } from '../../ui/instelrij.js';
import { settingsParts } from '../instellingen/logic.js';
import { hertekenInstellingen } from '../instellingen/open.js';
import { aan, laadAlsNodig, mijnCode, profielStand } from './logic.js';

const tk = (k, v) => t('mijnprofiel.' + k, v);
/** De regels zijn er zodra er een profiel op de server staat, en zolang we dat nog niet weten. Heb je er geen, dan valt er niets te kiezen. */
const teZien = () => aan() && profielStand().stand !== 'geen';
/** Zo lang je profiel er niet is, staat er waarom. Is het er wel: pagina(profiel). */
const metProfiel = pagina => desc => {
  const s = profielStand(); if (s.stand === 'ok') return pagina(s.profiel, desc);
  if (s.stand === 'laden') { laadAlsNodig(hertekenInstellingen); return `<p class="iuitleg" role="status">${tk('laden')}</p>` }
  const [tekst, label, act, variant] = s.stand === 'fout' ? ['fout.' + s.fout, 'opnieuw', 'profielOpnieuw', ''] : ['geenUitleg', 'maken', 'profielMaken', 'pri'];
  return `<p class="iuitleg">${tk(tekst)}</p><div class="acts">${button({ label: tk(label), act, variant })}</div>`;
};
/** Wie wat ziet. Met openbare reviews (flags.reviews) is er meer te vertellen. */
const uitleg = open => tk((open ? 'openbaarUitleg' : 'priveUitleg') + (flags.reviews ? '' : 'Kort'));

export const zichtbaarRegel = {
  id: 'zichtbaar', plek: 11, icoon: 'oog', account: 'profiel', teZien, naam: () => tk('zichtbaarKop'),
  waarde() { const p = profielStand().profiel; return p ? tk(p.openbaar ? 'openbaar' : 'prive') : '' },
  pagina: metProfiel((p, desc) => keuzeLijst(tk('zichtbaarKop'), [{ naam: tk('openbaar'), onder: uitleg(true), aan: !!p.openbaar, attr: 'data-openbaar="1"' }, { naam: tk('prive'), onder: uitleg(false), aan: !p.openbaar, attr: 'data-openbaar="0"' }])
    + settingsParts('zichtbaar', desc))
};

export const codeRegel = {
  id: 'code', plek: 21, icoon: 'ikplus', account: 'profiel', teZien, naam: () => tk('code'), waarde: mijnCode,
  pagina: metProfiel((p, desc) => `<p class="icode"><span>${esc(mijnCode())}</span></p><p class="iuitleg">${tk('codeUitleg')}</p>
    <div class="icodedeel">${button({ label: tk('codeDelen'), act: 'profielDeel', variant: 'pri', icoon: 'share' })}${instelLink({ tekst: tk(desc.codeBevestig ? 'nieuweCodeZeker' : 'nieuweCode'), attr: 'data-act="profielCode"' })}</div>`)
};
