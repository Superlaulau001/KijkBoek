// Feature clips: pagina 'clips' (zonder knop in de tabbalk; via #tclips op Start). Staat uit met flags.clips.
import { $ } from '../../core/dom.js';
import { flags } from '../../flags.js';
import { registerTab } from '../../core/router.js';
import { registerActions, registerAttrs } from '../../core/actions.js';
import { S, onRender } from '../../core/shell.js';
import { onSheetOpen, onSheetClose } from '../../core/sheets.js';
import { onCatalogLoaded } from '../../core/catalog.js';
import { onOrient } from '../../core/viewport.js';
import { addTexts } from '../../core/i18n/index.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
addTexts('nl', nl, 'clips'); addTexts('en', en, 'clips');
// De speler (reels.js) pas laden als je Clips echt opent; met flags.clips uit wordt hij nooit geladen.
let R = null, laadt = null;
const laad = () => laadt || (laadt = import('./reels.js').then(m => (R = m.Reels)));
/** fn(Reels) alleen als de speler al geladen is (anders is er niets te pauzeren of te verbergen). */
const alsGeladen = fn => { if (R) fn(R) };
registerTab({ id: 'clips', view: () => {}, nav: false, enabled: () => flags.clips });
onRender(() => {
  $('#tclips').hidden = !flags.clips || S.tab !== 'zoek';
  const rl = flags.clips && S.tab === 'clips'; $('#scroller').hidden = rl; $('#reels').hidden = !rl;
  if (rl) laad().then(r => { if (flags.clips && S.tab === 'clips') r.show() }); else alsGeladen(r => r.hide());
});
onCatalogLoaded(() => { if (S.tab === 'clips') alsGeladen(r => r.fill()) });
onSheetOpen(() => { if (S.tab === 'clips') alsGeladen(r => r.pause()) });
onSheetClose(() => { if (S.tab === 'clips') alsGeladen(r => r.resume()) });
onOrient(() => alsGeladen(r => r.layoutFull()));
registerAttrs({ rwadd: b => alsGeladen(r => r.watch(b)) });
registerActions({ rsound: () => alsGeladen(r => r.toggleSound()), rtap: () => alsGeladen(r => r.tap()), rfull: () => alsGeladen(r => r.enterFull()), rfullx: () => alsGeladen(r => r.exitFull()) });
