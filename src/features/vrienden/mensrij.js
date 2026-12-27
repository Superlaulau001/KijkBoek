// Rijen met mensen: je vrienden, wie je zoekt en wie je vroeg. Voor Zoeken (onder Vrienden) en Nieuw gesprek. Alleen tekenen.
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { avatar } from '../../ui/avatar.js';
import { sectieKop } from '../../ui/balk.js';
import { svg } from '../../ui/icon.js';
import { bron } from './bron.js';

const tv = k => t('vrienden.echt.' + k);

/** Een rij die iets doet, met een teken in plaats van een gezicht. */
export const doeRij = (icoon, act, tekst) => `<button class="nrij" data-act="${act}"><span class="nteken">${svg(icoon, 2)}</span><b>${tekst}</b></button>`;
const knop = (p, attr) => `<button class="nrij" ${attr}="${esc(p.id)}">${avatar(p.naam, p.id, { maat: 46 })}<span><b>${esc(p.naam)}</b><small>@${esc(p.gebruikersnaam)}</small></span></button>`;
/** Eén persoon in een lijst. attr = wat een tik doet: 'data-vriend' opent zijn profiel. */
export const mensRij = (p, attr = 'data-vriend') => `<li>${knop(p, attr)}</li>`;

const doeKnop = (attr, p, tekst, kleur = '') => `<button class="ndoe${kleur}" data-${attr}="${esc(p.id)}" aria-label="${esc(tekst + ': ' + p.naam)}">${tekst}</button>`;
/** Iemand die nog geen vriend is: tik = zijn profiel, met rechts een knop. Die vraagt hem, trekt jouw verzoek in, of accepteert dat van hem. */
export const metKnop = p => `<li class="nander">${knop(p, 'data-vriend')}${p.status === 'binnen' ? doeKnop('vr-ja', p, tv('accepteren'), ' pri')
  : p.status === 'verstuurd' ? doeKnop('vr-in', p, tv('intrekken')) : doeKnop('vr-vraag', p, t('chat.vraag'), ' pri')}</li>`;

/** Mensen onder een kop. Is er niemand, dan ook geen kop. */
export const mensen = (kop, lijst, rij) => (lijst.length ? `${sectieKop(kop)}<ul class="nlijst">${lijst.map(p => rij(p)).join('')}</ul>` : '');
/** Wie jij vroeg en nog niet antwoordde. */
export const verstuurdHtml = () => mensen(tv('verstuurd'), bron().verstuurd(), metKnop);
/** Iemand toevoegen zonder te zoeken: met een code. In het voorbeeld is er geen code, daar kun je iemand uitnodigen. */
export const codeRijen = () => (bron().voorbeeld ? doeRij('ikplus', 'invite', t('chat.uitnodigen')) : doeRij('ikplus', 'vriendCode', t('chat.metCode')) + doeRij('share', 'profielDeel', tv('deelCode')));
