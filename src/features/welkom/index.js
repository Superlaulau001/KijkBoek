// Feature welkom (alleen de website): de voorkant als je niet bent ingelogd (flags.welkom; features/account zet hem in de inlogpoort), en het blad
// 'Fillem is even dicht' bij de noodknop (core/dicht.js).
import './style.css';
import { $ } from '../../core/dom.js';
import { bovenlaag } from '../../core/sheets.js';
import { addTexts, t } from '../../core/i18n/index.js';
import { opDicht } from '../../core/dicht.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { welkomHtml } from './screen.js';

addTexts('nl', nl, 'welkom'); addTexts('en', en, 'welkom');

opDicht(() => {
  const el = $('#poort'); el.hidden = false; bovenlaag(true, 'dicht'); el.setAttribute('aria-label', t('welkom.label'));
  el.innerHTML = welkomHtml({ dicht: true });
});
