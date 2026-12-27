// Feature zoeken: de tab 'browse' (zoeken op titel, bladeren op filters) en 'Raad een film aan'.
import './style.css';
import './groot.css';
import { registerTab, registerSheet } from '../../core/router.js';
import { S, onRender } from '../../core/shell.js';
import { addTexts } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { t } from '../../core/i18n/index.js';
import { registerPickHeader, registerReleaseDate } from '../film/logic.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { viewSearch, renderResults, syncBack, brDone, kijkOnderaan } from './screen.js';
import { zetWaar } from './vrienden-actions.js';
import { inVrienden, metVrienden } from './waar.js';
import { drawFCats, drawFPick } from './sheets.js';
import { soonDateOf, hasServices, voorlaadSuggesties } from './logic.js';
import { activeChips } from './filters.js';
import './actions.js';

addTexts('nl', nl, 'zoeken'); addTexts('en', en, 'zoeken');
// bij openen van Zoeken alle suggesties alvast ophalen, zodat elke tik direct is
// reset: na 2 minuten weg begint Zoeken leeg (geen filter, geen zoekterm, en bij films), zie core/tabstand.js
const zetStand = s => { S.flt = s?.flt || {}; zetWaar(s?.wie && metVrienden() ? 'vrienden' : 'films', s?.q || '') };
const beginStand = () => zetStand(null);
// website: wat je typte of koos hoort bij de geschiedenis, maar staat nooit in het adres. De terugknop haalt het weg. wie = je zocht vrienden
const neemStand = () => (S.q || inVrienden() || activeChips().length ? { q: S.q, flt: S.flt, ...(inVrienden() && { wie: true }) } : null);
registerTab({ id: 'browse', view: (...a) => { voorlaadSuggesties(brDone); return viewSearch(...a) }, refresh: renderResults, reset: beginStand, order: 30,
  adres: { pad: 'zoeken', titel: () => t('tab.browse'), stand: { neem: neemStand, zet: zetStand } } });
// bijna onderaan de films bij een filter: de volgende komen er vanzelf bij
document.addEventListener('scroll', e => { if (e.target.id === 'scroller') kijkOnderaan() }, { capture: true, passive: true });
registerSheet('fcats', drawFCats);
registerSheet('fpick', drawFPick);
registerReleaseDate(soonDateOf);
registerPickHeader('suggest', () => `<div class="pickhead"><span>${t('zoeken.sug.kop')}</span><button class="linkbtn" style="margin:0" data-act="suggest">${t('zoeken.sug.andere')}</button></div>${hasServices() ? `<button class="pill${S.sugMine ? ' on' : ''}" aria-pressed="${!!S.sugMine}" data-act="sugmine" style="margin:-2px 0 14px">${svg('tv', 2)}${t('zoeken.sug.mijnDiensten')}</button>` : ''}`);
onRender(syncBack);
