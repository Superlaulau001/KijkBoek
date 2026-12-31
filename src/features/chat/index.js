// Feature chat (flags.chat samen met flags.vrienden; in het voorbeeld altijd): het gesprek, Nieuw gesprek, een film sturen en de lijst
// met gesprekken in de Vrienden-tab. Knoppen: gesprek-actions.js; ophalen en versturen: logic.js, via vrienden/bron.js.
// Hier: teksten, stijl en live (één privé kanaal per gebruiker zolang de app voorop staat, core/gedeeld/live.js).
import { flags } from '../../flags.js';
import { topS, stapel } from '../../core/sheets.js';
import { addTexts, t } from '../../core/i18n/index.js';
import { opAchtergrond, opOnline, opVoorgrond } from '../../core/levensloop.js';
import { bijUitloggen } from '../../core/sessie.js';
import { bijWachten } from '../../core/wachten.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { meldGelezen, moetZelf, nogTeVersturen, startLive, vergeetChat, verstuurWachtende } from './logic.js';
import { bij, vangnet, VANGNET_MS } from './vangnet.js';
import { vergeetConcepten } from './concept.js';
import './gesprek-actions.js';
import './style.css';
import './gesprek.css';
import './groot.css';

addTexts('nl', nl, 'chat'); addTexts('en', en, 'chat');
bijUitloggen(() => { vergeetChat(); vergeetConcepten() });
bijWachten({ tel: nogTeVersturen, stuur: verstuurWachtende, waarom: () => (moetZelf() ? t('chat.nogNiet') : '') });   // log je uit met een bericht dat nog weg moet, dan zegt de app dat eerst

const openId = () => { const d = topS(); return d?.k === 'gesprek' ? d.id : undefined };
/** Blader je in dit gesprek terug, dan mag er onder je ogen niets verdwijnen (volgt: zie gesprek-screen.js). Ook niet als er een film overheen ligt: daarna ga je er
 *  weer heen, en dan sta je waar je was. */
const terug = id => stapel().some(d => d.k === 'gesprek' && d.id === id && d.volgt === false);
// Live en bijwerken: alleen als de chat aan kan staan. Even wachten tot de app gestart is.
if (flags.chat && flags.vrienden && flags.accounts) {
  setTimeout(() => startLive({ open: openId, terug }), 1500);
  opVoorgrond(() => bij(openId())); opOnline(() => bij(openId()));   // terug in de app of weer internet
  opAchtergrond(meldGelezen);
  setInterval(() => vangnet(openId()), VANGNET_MS);
}
