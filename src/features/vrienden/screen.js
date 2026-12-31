// De Vrienden-tab: bovenaan de titel (het deel dat open staat; je begint bij Activiteiten), dan de knoppen (Activiteiten, Chat, Groepen, Ongelezen),
// meldingen die over jou gaan, en het deel zelf. Zonder chat is er alleen Activiteiten, met een knop om iemand toe te voegen naast de titel. Zonder profiel vraagt de hele tab daar eerst om; alleen de kaart van de filmquiz staat er dan al.
import { zetHtml, zetStukken } from '../../core/dom.js';
import { S, buildTab } from '../../core/shell.js';
import { isLaptop } from '../../core/groot.js';
import { t } from '../../core/i18n/index.js';
import { titelBalk } from '../../ui/balk.js';
import { svg } from '../../ui/icon.js';
import { loepHtml, zetLoep } from '../../ui/loep.js';
import { flags } from '../../flags.js';
import { delen, EERSTE_DEEL, ietsNieuws } from './delen.js';
import { bovenaan, markeer } from './naast.js';
import { bron } from './bron.js';
import { geenProfiel } from './stand.js';
import { activiteitenHtml } from './activiteiten-screen.js';
import { chatDeel, ongelezenDeel, verzoekenHtml } from '../chat/lijst-screen.js';
import { groepenDeel } from '../groepen/kaart-screen.js';
import { quizKaart } from '../quiz/kaart-screen.js';
import { toevoegActie } from '../zoeken/waar.js';
import { vraagKaart } from '../reviews/screen.js';
import { isGeschorst } from '../melden/logic.js';
import { geschorstMelding } from '../melden/screen.js';

const DEEL = { act: activiteitenHtml, chat: chatDeel, groepen: groepenDeel, nieuw: ongelezenDeel };
const tk = k => t('vrienden.echt.' + k);

const knop = (d, open) => `<button role="tab" data-soc="${d}" aria-selected="${open === d}"><span><span class="ktekst">${t('vrienden.deel.' + d)}</span>${d === 'nieuw' && ietsNieuws() ? `<i role="img" aria-label="${t('vrienden.ietsNieuws')}"></i>` : ''}</span></button>`;
const titel = (deel, knop) => titelBalk(t('vrienden.deel.' + deel), { kop: true, knop });
const knoppenRij = (lijst, open) => `<div class="vdelen keuzerij hscroll" role="tablist" aria-label="${t('tab.sociaal')}">${lijst.map(d => knop(d, open)).join('')}</div>`;
const metToevoegen = () => titel(EERSTE_DEEL, `<button data-act="${toevoegActie()}" aria-label="${tk('toevoegen')}">${svg('ikplus', 2.1)}</button>`);

/** Naast de titel van Chat: zoek een gesprek. Heb je er nog geen, dan valt er niets te zoeken. */
const loep = open => (flags.zoekInEigen && open === 'chat' && bron().gesprekken().lijst?.length ? loepHtml('gesprekken', t('chat.zoek')) : '');
/** Smalle meldingen onder de knoppen, in elk deel: je account is geschorst, bijwerken lukte niet, de vraag over je oude reviews. */
const meldingen = s => { const dicht = isGeschorst(() => buildTab('sociaal')); return (dicht ? geschorstMelding() : '')
  + (s.fout ? `<div class="vmeld" role="status"><span>${tk('fout.' + s.fout)}</span><button data-act="vriendenOpnieuw">${tk('opnieuw')}</button></div>` : '') + (dicht ? '' : vraagKaart()) };   // geschorst: niemand ziet je reviews, dus die vraag kan wachten

/** Op een laptop staan je gesprekken en groepen links, en wat je kiest rechts (naast.js). Is er niets open, dan staat daar wat je kunt doen. */
const KIES = { chat: () => bron().gesprekken().lijst?.length, nieuw: () => bron().gesprekken().lijst?.some(bovenaan), groepen: () => bron().groepen().lijst?.length };
const kiesHtml = deel => (!isLaptop() || !KIES[deel] ? '' : `<div class="vkies">${KIES[deel]() ? `${svg(deel === 'groepen' ? 'sociaal' : 'quote', 1.4)}<p>${t('vrienden.kies.' + (deel === 'groepen' ? 'groep' : 'gesprek'))}</p>` : ''}</div>`);

export function viewVrienden(m) {
  const s = bron().toegang(), lijst = delen(), open = lijst.includes(S.soc) ? S.soc : EERSTE_DEEL, alleen = lijst.length === 1;
  if (s.stand === 'geen-profiel') return zetHtml(m, `${titel(EERSTE_DEEL)}<div class="vdeel">${quizKaart()}${geenProfiel()}</div>`);
  const rij = () => m.querySelector('.vdelen'), oud = rij(), opzij = oud ? oud.scrollLeft : 0;
  zetStukken(m, [alleen ? metToevoegen() : titel(open, loep(open)), alleen ? '' : knoppenRij(lijst, open), meldingen(s.stand === 'ok' ? s : {}),
    `<div class="vdeel">${alleen ? verzoekenHtml() : ''}${DEEL[open]()}${bron().voorbeeld ? `<p class="vvoorbeeld">${t('vrienden.voorbeeld')}</p>` : ''}</div>`, kiesHtml(open)]);
  markeer(); zetLoep('gesprekken');
  if (opzij && rij() && rij() !== oud) rij().scrollLeft = opzij;
}
