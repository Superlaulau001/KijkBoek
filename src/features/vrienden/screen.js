// De Vrienden-tab: de knoppen (Activiteiten, Chat, Groepen, Ongelezen), meldingen die over jou gaan, en het gekozen deel. Zonder chat
// is er alleen Activiteiten, met een gewone kop. Zonder profiel vraagt de hele tab daar eerst om; alleen de kaart van de filmquiz staat er dan al.
import { zetHtml } from '../../core/dom.js';
import { S, buildTab } from '../../core/shell.js';
import { isLaptop } from '../../core/groot.js';
import { t } from '../../core/i18n/index.js';
import { button } from '../../ui/button.js';
import { svg } from '../../ui/icon.js';
import { delen, EERSTE_DEEL, ietsNieuws } from './delen.js';
import { bovenaan, markeer } from './naast.js';
import { bron } from './bron.js';
import { leegHtml } from './stand.js';
import { activiteitenHtml } from './activiteiten-screen.js';
import { chatDeel, ongelezenDeel, verzoekenHtml } from '../chat/lijst-screen.js';
import { groepenDeel } from '../groepen/kaart-screen.js';
import { quizKaart } from '../quiz/kaart-screen.js';
import { vraagKaart } from '../reviews/screen.js';
import { isGeschorst } from '../melden/logic.js';
import { geschorstMelding } from '../melden/screen.js';

const DEEL = { act: activiteitenHtml, chat: chatDeel, groepen: groepenDeel, nieuw: ongelezenDeel };
const tk = k => t('vrienden.echt.' + k);

const knop = (d, open) => `<button role="tab" data-soc="${d}" aria-selected="${open === d}"><span>${t('vrienden.deel.' + d)}${d === 'nieuw' && ietsNieuws() ? `<i role="img" aria-label="${t('vrienden.ietsNieuws')}"></i>` : ''}</span></button>`;
const knoppenRij = (lijst, open) => `<h1 class="vo">${t('tab.sociaal')}</h1><div class="vdelen hscroll" role="tablist" aria-label="${t('tab.sociaal')}">${lijst.map(d => knop(d, open)).join('')}</div>`;
const gewoneKop = () => `<div class="vkop"><h1>${t('tab.sociaal')}</h1><button data-act="nieuwGesprek" aria-label="${tk('toevoegen')}">${svg('ikplus', 2.1)}</button></div>`;

/** Smalle meldingen onder de knoppen, in elk deel: je account is geschorst, bijwerken lukte niet, de vraag over je oude reviews. */
const meldingen = s => (isGeschorst(() => buildTab('sociaal')) ? geschorstMelding() : '')
  + (s.fout ? `<div class="vmeld" role="status"><span>${tk('fout.' + s.fout)}</span><button data-act="vriendenOpnieuw">${tk('opnieuw')}</button></div>` : '') + vraagKaart();

const geenProfiel = () => leegHtml({ kop: tk('geenProfielKop'), tekst: tk('geenProfiel'), knop: button({ label: tk('profielMaken'), act: 'profielMaken', variant: 'pri' }) });

/** Op een laptop staan je gesprekken en groepen links, en wat je kiest rechts (naast.js). Is er niets open, dan staat daar wat je kunt doen. */
const KIES = { chat: () => bron().gesprekken().lijst?.length, nieuw: () => bron().gesprekken().lijst?.some(bovenaan), groepen: () => bron().groepen().lijst?.length };
const kiesHtml = deel => (!isLaptop() || !KIES[deel] ? '' : `<div class="vkies">${KIES[deel]() ? `${svg(deel === 'groepen' ? 'sociaal' : 'quote', 1.4)}<p>${t('vrienden.kies.' + (deel === 'groepen' ? 'groep' : 'gesprek'))}</p>` : ''}</div>`);

export function viewVrienden(m) {
  const s = bron().toegang(), lijst = delen(), open = lijst.includes(S.soc) ? S.soc : EERSTE_DEEL, alleen = lijst.length === 1;
  if (s.stand === 'geen-profiel') return zetHtml(m, `<h1 class="vo">${t('tab.sociaal')}</h1><div class="vdeel">${quizKaart()}${geenProfiel()}</div>`);
  const rij = m.querySelector('.vdelen'), opzij = rij ? rij.scrollLeft : 0;
  const nieuw = zetHtml(m, `${alleen ? gewoneKop() : knoppenRij(lijst, open)}${meldingen(s.stand === 'ok' ? s : {})}
    <div class="vdeel">${alleen ? verzoekenHtml() : ''}${DEEL[open]()}${bron().voorbeeld ? `<p class="vvoorbeeld">${t('vrienden.voorbeeld')}</p>` : ''}</div>${kiesHtml(open)}`);
  markeer();
  if (nieuw && opzij && !alleen) m.querySelector('.vdelen').scrollLeft = opzij;
}
