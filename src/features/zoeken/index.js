// Feature zoeken: de tab 'browse' (zoeken op titel, bladeren op filters) en 'Raad een film aan'.
import { registerTab, registerSheet } from '../../core/router.js';
import { S, built, onRender } from '../../core/shell.js';
import { onCatalogLoaded, ensureCatalog } from '../../core/catalog.js';
import { addTexts } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { t } from '../../core/i18n/index.js';
import { registerPickHeader, registerReleaseDate } from '../film/logic.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { viewSearch, renderResults, syncBack } from './screen.js';
import { drawFCats, drawFPick } from './sheets.js';
import { soonDateOf, hasServices, voorlaadSeizoen } from './logic.js';
import './actions.js';

addTexts('nl', nl, 'zoeken'); addTexts('en', en, 'zoeken');
// bij openen van Zoeken het seizoensfilter (bv. Kerst) alvast ophalen, zodat de eerste tik direct is
registerTab({ id: 'browse', view: (...a) => { voorlaadSeizoen(); return viewSearch(...a) }, refresh: renderResults, order: 30 });
// Zoeken echt open (niet het vooraf bouwen op de achtergrond): filmlijst laden als dat nog niet gebeurde
// (normaal gebeurt dat al op een rustig moment na de start, zie main.js)
onRender(() => { if (S.tab === 'browse') ensureCatalog() });
registerSheet('fcats', drawFCats);
registerSheet('fpick', drawFPick);
registerReleaseDate(soonDateOf);
registerPickHeader('suggest', () => `<div class="pickhead"><span>${t('zoeken.sug.kop')}</span><button class="linkbtn" style="margin:0" data-act="suggest">${t('zoeken.sug.andere')}</button></div>${hasServices() ? `<button class="pill${S.sugMine ? ' on' : ''}" data-act="sugmine" style="margin:-2px 0 14px">${svg('tv', 2)}${t('zoeken.sug.mijnDiensten')}</button>` : ''}`);
onRender(syncBack);
onCatalogLoaded(() => { if (S.tab === 'browse') renderResults(); else built.browse = -1 });
