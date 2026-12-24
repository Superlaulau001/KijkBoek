// Feature welkom: de voorkant van de website als je niet bent ingelogd (flags.welkom; features/account zet hem in de inlogpoort), het blad
// 'Fillem is even dicht' bij de noodknop (core/dicht.js), ook in de iOS-app, en op een telefoon de knop naar de App Store (core/telefoon.js).
import './style.css';
import { $ } from '../../core/dom.js';
import { bovenlaag } from '../../core/sheets.js';
import { addTexts, t } from '../../core/i18n/index.js';
import { opDicht } from '../../core/dicht.js';
import { opAlleenApp } from '../../core/telefoon.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { telefoonHtml, welkomHtml } from './screen.js';

addTexts('nl', nl, 'welkom'); addTexts('en', en, 'welkom');

/** In plaats van de app: die start er niet onder. */
function toon(wie, html) {
  const el = $('#poort'); el.hidden = false; bovenlaag(true, wie); el.setAttribute('aria-label', t('welkom.label'));
  el.innerHTML = html;
}
opDicht(() => toon('dicht', welkomHtml({ dicht: true })));
opAlleenApp(soort => toon('telefoon', telefoonHtml(soort, { icoon: $('#intro img').src })));   // het icoon van het openingsscherm: dat is er al
