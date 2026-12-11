// core/i18n: vaste namen {app} en {maatje} in elke tekst, zonder ze mee te geven (src/app.config.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { t, addTexts } from '../src/core/i18n/index.js';
import { APP_NAME, MAATJE_NAAM } from '../src/app.config.js';

test('{maatje} en {app} worden vanzelf ingevuld; meegegeven waarden gaan voor', () => {
  addTexts('nl', { hoi: 'Hoi, ik ben {maatje} van {app}' }, 'proef');
  addTexts('en', { hoi: 'Hi, I am {maatje} from {app}' }, 'proef');
  assert.equal(MAATJE_NAAM, 'Mizo');
  assert.match(t('proef.hoi'), new RegExp(`${MAATJE_NAAM} .*${APP_NAME}`));
  assert.match(t('proef.hoi', { maatje: 'Anders' }), /Anders/);
});
