// Feature ontdek: de tab 'ontdek' met planken (shelves/) en 'Nieuw talent'.
import './style.css';
import { registerTab, registerSheet } from '../../core/router.js';
import { registerActions, registerAttrs } from '../../core/actions.js';
import { show } from '../../core/sheets.js';
import { buildTab } from '../../core/shell.js';
import { skeletLijst } from '../../ui/skelet.js';
import { addTexts } from '../../core/i18n/index.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { viewDiscover, drawTalent } from './screen.js';
import { seasonFetch } from '../start/logic.js';
import { loadShelf, setGenre, laadPlanken, meerFilms } from './logic.js';

addTexts('nl', nl, 'ontdek'); addTexts('en', en, 'ontdek');
registerTab({ id: 'ontdek', view: m => { laadPlanken(); viewDiscover(m); seasonFetch() }, order: 20 });
registerSheet('talent', drawTalent);
registerActions({ talent: () => show({ k: 'talent' }) });
registerAttrs({
  dgen(b, e, v) { const [id, g] = v.split('|'); if (setGenre(id, +g)) buildTab('ontdek') },
  dmore(b, e, id) { if (meerFilms(id)) b.outerHTML = skeletLijst(2) },   // plaatshouders tot de volgende films er zijn
  dretry(b, e, id) { loadShelf(id, false); buildTab('ontdek') }
});
