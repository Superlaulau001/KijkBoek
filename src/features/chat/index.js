// Feature chat (flags.chat samen met flags.vrienden; in het voorbeeld altijd): het gesprek, Nieuw gesprek, een film sturen en de lijst
// met gesprekken in de Vrienden-tab. Knoppen: gesprek-actions.js; ophalen en versturen: logic.js, via vrienden/bron.js.
// Hier: teksten, stijl en live (één privé kanaal per gebruiker zolang de app voorop staat, core/gedeeld/live.js).
import { flags } from '../../flags.js';
import { topS } from '../../core/sheets.js';
import { addTexts } from '../../core/i18n/index.js';
import { opOnline, opVoorgrond, isVoorgrond, isOnline } from '../../core/levensloop.js';
import { liveStand } from '../../core/gedeeld/live.js';
import { bijUitloggen } from '../../core/sessie.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { chatAan, verstuurWachtende, werkBij, startLive, vergeetChat } from './logic.js';
import { vergeetConcepten } from './concept.js';
import './gesprek-actions.js';
import './style.css';
import './gesprek.css';
import './groot.css';

addTexts('nl', nl, 'chat'); addTexts('en', en, 'chat');
bijUitloggen(() => { vergeetChat(); vergeetConcepten() });

const openId = () => { const d = topS(); return d?.k === 'gesprek' ? d.id : undefined };
/** Terug in de app of weer internet: ophalen wat je miste, en versturen wat bleef liggen. */
const bij = () => { if (chatAan()) { werkBij(openId()); verstuurWachtende() } };
/** Doet live het even niet (de server sloot de verbinding, een netwerk dat hem tegenhoudt), dan kijkt een open gesprek elke 15 seconden zelf. */
const VANGNET_MS = 15_000;
const vangnet = () => { if (openId() && liveStand() !== 'verbonden' && isVoorgrond() && isOnline()) bij() };
// Live en bijwerken: alleen als de chat aan kan staan. Even wachten tot de app gestart is.
if (flags.chat && flags.vrienden && flags.accounts) {
  setTimeout(() => startLive({ open: openId }), 1500);
  opVoorgrond(bij); opOnline(bij);
  setInterval(vangnet, VANGNET_MS);
}
