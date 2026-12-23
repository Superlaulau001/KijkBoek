// De smalle balk bovenaan Start: de naam staat er letter voor letter in, en de twee l'en zijn het pauzeteken.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { naamBalk } from '../src/ui/balk.js';
import { tabbarHtml } from '../src/ui/tabbar.js';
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
test('kijk je rond zonder account, dan staat Inloggen in de balk: die knop hoor je wel, de naam nog steeds niet', () => {
  const html = naamBalk(APP_NAME, '<button data-naar-poort="inloggen">Inloggen</button>');
  assert.equal(tekst(html), APP_NAME + 'Inloggen');
  assert.ok(!/^<div[^>]*aria-hidden/.test(html), 'de balk zelf mag niet verborgen zijn, anders is de knop dat ook');
  assert.match(html, /<span aria-hidden="true">Fi<i>l<\/i><i>l<\/i>em<\/span><button/);
});
test('het menu: alleen met Inloggen erin als er iemand rondkijkt', () => {
  const tabs = [{ id: 'zoek' }, { id: 'profiel' }], knoppen = html => html.split('<button').length - 1;
  assert.equal(knoppen(tabbarHtml(tabs, 'zoek')), 3); assert.ok(!tabbarHtml(tabs, 'zoek').includes('naar-poort'));   // de naam, en twee tabs
  assert.match(tabbarHtml(tabs, 'zoek', { inloggen: true }), /data-naar-poort="inloggen">[^<]+<\/button>$/);
});
