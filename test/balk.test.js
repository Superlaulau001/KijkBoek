// De smalle balk bovenaan Start: de naam staat er letter voor letter in, en de twee l'en zijn het pauzeteken.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { naamBalk } from '../src/ui/balk.js';
import { APP_NAME } from '../src/app.config.js';

const tekst = html => html.replace(/<[^>]+>/g, '');

test('de balk op Start heeft de naam van de app, met twee blokjes voor de dubbele l', () => {
  const html = naamBalk(APP_NAME);
  assert.equal(tekst(html), APP_NAME);
  assert.equal(html.split('<i>l</i>').length - 1, 2);
  assert.ok(html.includes('aria-hidden="true"'), 'VoiceOver leest de naam uit #title, anders hoor je hem twee keer');
});
test('een naam zonder dubbele l is gewoon tekst', () => {
  assert.equal(tekst(naamBalk('Film')), 'Film'); assert.ok(!naamBalk('Film').includes('<i>'));
});
