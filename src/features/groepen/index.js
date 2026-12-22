// Feature groepen: het deel Groepen in de Vrienden-tab, de groep met zijn zaal, en een nieuwe groep (docs/ontwerp/stappen/09-groepen.md).
import { registerSheet } from '../../core/router.js';
import { registerActions, registerAttrs } from '../../core/actions.js';
import { show, openSheet } from '../../core/sheets.js';
import { esc } from '../../core/format.js';
import { addTexts } from '../../core/i18n/index.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { bron } from '../vrienden/bron.js';
import './style.css';

addTexts('nl', nl, 'groepen'); addTexts('en', en, 'groepen');
registerSheet('groep', d => openSheet(`<h3 class="mq">${esc(bron().groep(d.id).groep?.naam)}</h3>`));   // tijdelijk, tot stap 9
registerAttrs({ groep: (b, e, v) => show({ k: 'groep', id: v }) });
registerActions({ nieuweGroep: () => {} });
