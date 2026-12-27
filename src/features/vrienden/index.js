// Feature vrienden: de tab 'sociaal', Samen (venster 'vriend') en wat erachter zit. Met flags.vrienden en een account uit de echte
// bron (echt-bron.js), anders uit de voorbeeldversie (demo/bron.js). De schermen zijn voor allebei dezelfde.
import { APP_NAME, APP_LINK } from '../../app.config.js';
import { flags } from '../../flags.js';
import { registerTab, registerSheet } from '../../core/router.js';
import { registerActions, registerAttrs } from '../../core/actions.js';
import { naar, topS, keepTop, closeSheet, onSheetClose, registerSheetRefresh } from '../../core/sheets.js';
import { S, buildTab, goTab } from '../../core/shell.js';
import { toast } from '../../core/toast.js';
import { shareText } from '../../core/share.js';
import { addTexts, t } from '../../core/i18n/index.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { viewVrienden } from './screen.js';
import { beginStand, delen, EERSTE_DEEL } from './delen.js';
import { bron } from './bron.js';
import { opnieuw, thuis } from './actions.js';
import { vergeet as vergeetDemo } from './demo/bron.js';
import { echtAan, wisZoek, vergeetEcht } from './echt-logic.js';
import { vergeetAlles as vergeetProfielen } from './profielvan-logic.js';
import { vergeetActiviteit } from './activiteit-logic.js';
import { drawSamen } from './samen-screen.js';
import { drawVriendLijst, EERST, MEER } from './alles-screen.js';
import './samen-actions.js';
import './echt-actions.js';
import { bijUitloggen } from '../../core/sessie.js';
import { opOnline, opVoorgrond } from '../../core/levensloop.js';
import { zetKijkt } from './kijkt.js';
import { inVrienden } from '../zoeken/waar.js';
import './style.css';
import './samen.css';
import './groot.css';

addTexts('nl', nl, 'vrienden'); addTexts('en', en, 'vrienden');
bijUitloggen(() => { vergeetEcht(); vergeetActiviteit(); vergeetProfielen(); vergeetDemo() });
// alleen zichtbaar met echte vrienden (fase 2) of tijdens het bouwen (demo); Apple keurt voorbeeldinhoud af
const zichtbaar = () => flags.vrienden || flags.vriendenDemo;
registerTab({
  id: 'sociaal', account: 'vrienden', order: 40, enabled: zichtbaar, view: viewVrienden,
  reset: () => { beginStand(); opnieuw(); wisZoek() }, thuis, refresh: () => buildTab('sociaal'),
  adres: {
    pad: 'vrienden', veld: 'soc', delen: { act: '', chat: 'chat', groepen: 'groepen', nieuw: 'ongelezen' }, heeft: d => delen().includes(d),
    titel: d => t(d === EERSTE_DEEL ? 'tab.sociaal' : 'vrienden.deel.' + d)
  }
});
// een vriend staat niet in het adres van de website: zijn id is zijn gebruikersnaam (echt-vormen.js)
registerSheet('vriend', drawSamen, { account: 'vrienden', id: d => d.naam, van: naam => ({ k: 'vriend', naam }) }); registerSheet('lijstVan', drawVriendLijst);
// TMDB-gegevens (posters, titels) binnen: opnieuw tekenen
['vriend', 'lijstVan'].forEach(k => registerSheetRefresh(k, keepTop));
zetKijkt(() => S.tab === 'sociaal' || S.tab === 'profiel' || inVrienden() || !!topS());   // je Profiel toont je naam en bio
opVoorgrond(() => { if (echtAan()) bron().terug() });
opOnline(() => { if (echtAan()) bron().weerInternet() });
// na een venster (profiel gemaakt, iemand geblokkeerd…) de tab bijwerken
onSheetClose(() => { if (S.tab === 'sociaal' && echtAan()) buildTab('sociaal') });

registerAttrs({
  /** Iemand aangetikt: Samen, of je eigen tab Profiel als jij het zelf bent. */
  vriend(b, e, v) { if (bron().ben?.(v)) { closeSheet(); goTab('profiel') } else naar({ k: 'vriend', naam: v }) },
  pvSort(b, e, v) { const d = topS(); if (d?.k === 'vanVriend') { d.sort = v; d.n = 0; keepTop() } }
}, { account: 'vrienden' });
registerActions({
  async invite() {
    const tekst = t('vrienden.uitnodiging', { app: APP_NAME }) + (APP_LINK ? ' ' + APP_LINK : '');   // alleen een link als er een echte is
    const r = await shareText(tekst, APP_NAME); if (r === 'gekopieerd' || r === 'mislukt') toast(t('vrienden.uitnodiging' + (r === 'mislukt' ? 'Mislukt' : 'Gekopieerd')));
  },
  pvMeer() { const d = topS(); if (d?.k === 'vanVriend') { d.n = (d.n || EERST) + MEER; keepTop() } }
}, { account: 'vrienden' });
