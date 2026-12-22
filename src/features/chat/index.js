// Feature chat (fase 2, blok S7, flags.chat samen met flags.vrienden): chat 1-op-1 met vrienden.
// - 'Chats' in de Vrienden-tab (features/vrienden/echt-screen.js tekent het blok #vr-chats met chatsHtml()).
// - Sheet 'gesprek' (de berichten), sheet 'chatKies' (een vriend kiezen; ook om een film te delen vanaf het filmscherm).
// - 'Chatten' op het profiel van een vriend (features/vrienden/profielvan-screen.js, data-ch-met).
// - Live: één privé kanaal per gebruiker zolang de app voorop staat (core/gedeeld/live.js).
// Hier: aanmelden en knoppen. Ophalen en versturen: logic.js; tekenen: screen.js.
import { flags } from '../../flags.js';
import { registerSheet } from '../../core/router.js';
import { registerActions, registerAttrs } from '../../core/actions.js';
import { show, topS, keepTop, registerSheetRefresh } from '../../core/sheets.js';
import { S } from '../../core/shell.js';
import { toast } from '../../core/toast.js';
import { feedback } from '../../core/feedback/index.js';
import { addTexts, t } from '../../core/i18n/index.js';
import { opOnline, opVoorgrond, isVoorgrond } from '../../core/levensloop.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { chatAan, opWijziging, laadGesprekken, laadBerichten, meerBerichten, openMet, stuur, opnieuw, verwijder, verstuurWachtende,
  markeerGelezen, werkBij, startLive, vriendenOmMeeTeChatten, weergavenaamVan, haalVriendenOp, vergeetChat } from './logic.js';
import { bijUitloggen } from '../../core/sessie.js';
import { drawGesprek, drawChatKies, zetBerichten, zetChats, zetChatsTeller, conceptTekst, leegInvoer, foutTekst } from './screen.js';
import { bron } from '../vrienden/bron.js';
import { echtAan } from '../vrienden/echt-logic.js';
import { drawGesprek as nieuwGesprek, zetBerichten as nieuweBerichten } from './gesprek-screen.js';
import { drawChatKies as drawKies, zetNieuw } from './nieuw-screen.js';
import { openGesprek, verstuur } from './gesprek-actions.js';
import './style.css';
import './gesprek.css';

addTexts('nl', nl, 'chat'); addTexts('en', en, 'chat');
bijUitloggen(vergeetChat);

const openGesprekDesc = () => { const d = topS(); return d && d.k === 'gesprek' ? d : null };
/** Na elke wijziging: de berichten in het open gesprek, de lijst en het getal 'ongelezen' in de tab bijwerken; open = gelezen. */
opWijziging(() => {
  const d = openGesprekDesc();
  if (d) { zetBerichten(d); if (isVoorgrond()) markeerGelezen(d.id) }
  if (S.tab === 'sociaal') { zetChats(); zetChatsTeller() }
});

registerSheet('gesprek', d => (echtAan() ? drawGesprek(d) : nieuwGesprek(d)));
registerSheet('chatKies', desc => {
  if (!echtAan()) return drawKies(desc);
  if (vriendenOmMeeTeChatten() === undefined && !desc.laadt) { desc.laadt = true; haalVriendenOp().then(() => { if (topS() === desc) keepTop() }) }
  drawChatKies(desc, vriendenOmMeeTeChatten());
});
registerSheetRefresh('gesprek', () => { const d = openGesprekDesc(); if (d) (echtAan() ? zetBerichten : nieuweBerichten)(d) });   // posters en titels binnen
registerSheetRefresh('chatKies', d => (echtAan() ? keepTop() : zetNieuw(d)));

/** Het gesprek met deze vriend openen (en eventueel meteen een film sturen). */
async function chatMet(naam, filmId = null) {
  if (!echtAan()) { openGesprek(naam, { vervang: ['nieuwGesprek', 'chatKies'].includes(topS()?.k) }); if (filmId != null) { bron().stuur(topS().id, { filmId }); feedback('bericht-uit') } return }
  const r = await openMet(naam, weergavenaamVan(naam));
  if (r.fout) { feedback('fout'); toast(foutTekst(r.fout)); return }
  const vervang = topS()?.k === 'chatKies';
  show({ k: 'gesprek', id: r.id }, { replace: vervang });
  if (filmId != null) { const s = await stuur(r.id, { filmId }); if (s.fout) toast(foutTekst(s.fout)); else feedback('bericht-uit') }
}

async function verstuurInvoer() {
  const d = openGesprekDesc(); if (!d) return;
  const tekst = conceptTekst();
  if (!tekst.trim()) return;
  leegInvoer(); d.concept = '';
  const r = stuur(d.id, { tekst });
  zetBerichten(d, { naarOnder: true });
  const uit = await r;
  if (uit.ok) feedback('bericht-uit');
  else if (uit.fout === 'te-lang' || uit.fout === 'leeg') toast(foutTekst(uit.fout));
}

registerAttrs({
  gesprek: (b, e, v) => show({ k: 'gesprek', id: v }),
  chMet: (b, e, v) => chatMet(v, topS()?.k === 'chatKies' ? topS().filmId ?? null : null),
  chOpnieuw: (b, e, v) => { const d = openGesprekDesc(); if (d) opnieuw(d.id, v) },
  chBericht(b, e, v) { const d = openGesprekDesc(); if (d) { d.kies = d.kies === v ? null : v; zetBerichten(d) } },
  async chWeg(b, e, v) {
    const d = openGesprekDesc(); if (!d) return;
    d.kies = null;
    const r = await verwijder(d.id, v);
    if (r.fout) { feedback('fout'); toast(foutTekst(r.fout)) } else toast(t('chat.klaarVerwijderd'));
  }
});

registerActions({
  chatNieuw: () => show({ k: 'chatKies' }),
  chatsOpnieuw: () => { laadGesprekken({ opnieuw: true }); zetChats() },
  chatOpnieuw: () => { const d = openGesprekDesc(); if (d) laadBerichten(d.id) },
  chatMeer: () => { const d = openGesprekDesc(); if (d) meerBerichten(d.id) },
  chatStuur: verstuurInvoer
});

// Typen: Enter = versturen (Shift+Enter = nieuwe regel); het veld groeit mee tot een paar regels (max-height in style.css).
document.addEventListener('keydown', e => {
  if (e.target?.id !== 'ch-tekst' || e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
  e.preventDefault(); if (echtAan()) verstuurInvoer(); else verstuur();
});
document.addEventListener('input', e => {
  if (e.target?.id !== 'ch-tekst' || !echtAan()) return;
  const el = e.target, d = openGesprekDesc(); if (d) d.concept = el.value;
  el.style.height = ''; el.style.height = el.scrollHeight + 'px';   // de grens staat in de stijl (--chat-invoer-max)
});

// Live en bijwerken: alleen als de chat aan kan staan. Even wachten tot de app gestart is.
if (flags.chat && flags.vrienden && flags.accounts) {
  setTimeout(() => startLive({ open: () => openGesprekDesc()?.id }), 1500);
  opVoorgrond(() => { if (chatAan()) werkBij(openGesprekDesc()?.id) });
  opOnline(() => { if (chatAan()) verstuurWachtende() });
}
