// Feature vrienden: de tab 'sociaal' (nu demo-inhoud) en de voorbeeldchat (sheet 'chat').
import { APP_NAME, APP_LINK } from '../../app.config.js';
import { flags } from '../../flags.js';
import { registerTab, registerSheet } from '../../core/router.js';
import { registerActions, registerAttrs } from '../../core/actions.js';
import { show } from '../../core/sheets.js';
import { S, buildTab } from '../../core/shell.js';
import { toast } from '../../core/toast.js';
import { addTexts, t } from '../../core/i18n/index.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { viewSocial, drawChat } from './screen.js';
import { beginStand } from './logic.js';

addTexts('nl', nl, 'vrienden'); addTexts('en', en, 'vrienden');
// alleen zichtbaar met echte vrienden (fase 2) of tijdens het bouwen (demo); Apple keurt voorbeeldinhoud af
const zichtbaar = () => flags.vrienden || flags.vriendenDemo;
registerTab({ id: 'sociaal', view: viewSocial, reset: beginStand, order: 40, nav: zichtbaar(), enabled: zichtbaar });
registerSheet('chat', drawChat);
registerAttrs({
  soc(b, e, v) { S.soc = v; buildTab('sociaal') },
  chat: (b, e, v) => show({ k: 'chat', i: +v })
});
registerActions({
  invite() {
    // alleen een link als er een echte is (APP_LINK); anders alleen de tekst
    if (navigator.share) navigator.share({ title: APP_NAME, text: t('vrienden.uitnodiging', { app: APP_NAME }), ...(APP_LINK ? { url: APP_LINK } : {}) }).catch(() => {});
    else toast(t('vrienden.uitnodigenBinnenkort'));
  }
});
