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
import { Reels } from './reels.js';

addTexts('nl', nl, 'clips'); addTexts('en', en, 'clips');
registerTab({ id: 'clips', view: () => {}, nav: false, enabled: () => flags.clips });
onRender(() => {
  $('#tclips').hidden = !flags.clips || S.tab !== 'zoek';
  const rl = flags.clips && S.tab === 'clips'; $('#scroller').hidden = rl; $('#reels').hidden = !rl;
  if (rl) Reels.show(); else Reels.hide();
});
onCatalogLoaded(() => { if (S.tab === 'clips') Reels.fill() });
onSheetOpen(() => { if (S.tab === 'clips') Reels.pause() });
onSheetClose(() => { if (S.tab === 'clips') Reels.resume() });
onOrient(() => Reels.layoutFull());
registerAttrs({ rwadd: b => Reels.watch(b) });
registerActions({ rsound: () => Reels.toggleSound(), rtap: () => Reels.tap(), rfull: () => Reels.enterFull(), rfullx: () => Reels.exitFull() });
