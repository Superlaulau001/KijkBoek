// Wat het account aan Instellingen toevoegt (features/instellingen/lijst.js): de regel 'Account' met zijn pagina, 'Uitloggen', en wat er bij 'Over Fillem' hoort. Alleen tekenen; wat de knoppen
// doen staat in index.js.
import { t } from '../../core/i18n/index.js';
import { CONTACT } from '../../app.config.js';
import { attrs } from '../../ui/button.js';
import { instelRij } from '../../ui/instelrij.js';
import { bezigAttrs, watLoopt } from '../instellingen/logic.js';
import { ingelogd, nietVerstuurd, P } from './logic.js';
import { accountBlok, syncStand, uitWaarschuwing } from './screen.js';

export const accountRegel = { id: 'account', plek: 23, icoon: 'sleutel', account: 'profiel', naam: () => t('account.blokKop'), waarde: () => ingelogd()?.email || '', teZien: ingelogd, pagina: accountBlok };

/** Onder 'Over Fillem': dezelfde drie als onderaan de welkomstpagina, ook voor wie rondkijkt zonder account (Apple wil dat ze na het inloggen te vinden zijn). */
export const overRijen = () => instelRij({ icoon: 'slot', tekst: t('welkom.privacy'), attr: 'data-act="poortPrivacy"' }) + instelRij({ icoon: 'log', tekst: t('welkom.voorwaarden'), attr: 'data-act="poortVoorwaarden"' })
  + instelRij({ icoon: 'quote', tekst: t('account.mailOns'), waarde: CONTACT, soort: 'a', attr: `href="mailto:${CONTACT}"` });

/** Hoeveel wijzigingen je kwijt bent als je nu uitlogt, zolang die waarschuwing er staat. Intussen toch verstuurd: niets meer om voor te waarschuwen. */
function kwijt(desc) { P.syncStand = syncStand(); const n = nietVerstuurd(); if (!n) desc.uitWaarschuwing = 0; return desc.uitWaarschuwing && n }
export const uitlogRegel = {
  id: 'uitloggen', plek: 31, icoon: 'uitloggen', account: 'profiel', teZien: ingelogd, rood: d => !!kwijt(d), attr: () => 'data-act="uitloggen"' + attrs(bezigAttrs('uitloggen')),
  naam: d => (watLoopt() === 'uitloggen' ? t('account.loopt.uitloggen') : t(kwijt(d) ? 'account.uitTochKnop' : 'account.uitloggen')), onder: d => (kwijt(d) ? uitWaarschuwing(kwijt(d)) : '')
};
