// Feature chat (flags.chat samen met flags.vrienden; in het voorbeeld altijd): het gesprek, Nieuw gesprek, een film sturen en de lijst
// met gesprekken in de Vrienden-tab. Knoppen: gesprek-actions.js; ophalen en versturen: logic.js, via vrienden/bron.js.
// Hier: teksten, stijl en live (één privé kanaal per gebruiker zolang de app voorop staat, core/gedeeld/live.js).
import { flags } from '../../flags.js';
import { topS } from '../../core/sheets.js';
import { addTexts } from '../../core/i18n/index.js';
import { opOnline, opVoorgrond } from '../../core/levensloop.js';
import { bijUitloggen } from '../../core/sessie.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { chatAan, verstuurWachtende, werkBij, startLive, vergeetChat } from './logic.js';
import './gesprek-actions.js';
import './style.css';
import './gesprek.css';
import './groot.css';

addTexts('nl', nl, 'chat'); addTexts('en', en, 'chat');
bijUitloggen(vergeetChat);

const openId = () => { const d = topS(); return d?.k === 'gesprek' ? d.id : undefined };
// Live en bijwerken: alleen als de chat aan kan staan. Even wachten tot de app gestart is.
if (flags.chat && flags.vrienden && flags.accounts) {
  setTimeout(() => startLive({ open: openId }), 1500);
  opVoorgrond(() => { if (chatAan()) werkBij(openId()) });
  opOnline(() => { if (chatAan()) verstuurWachtende() });
}
