// De smalle balk bovenaan: op Start de naam (letter voor letter, en de twee l'en zijn het pauzeteken), op de andere hoofdpagina's hoe die pagina heet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { naamBalk, titelBalk } from '../src/ui/balk.js';
import { posterCard } from '../src/ui/card.js';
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
test('bovenaan een hoofdpagina staat hoe die heet. VoiceOver leest hem één keer: de naam van de tab staat al in #title', () => {
  const html = titelBalk('Ontdekken'); assert.equal(tekst(html), 'Ontdekken'); assert.match(html, /^<div class="naambalk pagtitel" aria-hidden="true">/); assert.ok(!html.includes('<h1'));
  const kop = titelBalk('Chat', { kop: true, knop: '<button>Vriend toevoegen</button>' }); assert.match(kop, /<h1>Chat<\/h1>\s*<button>/); assert.ok(!kop.includes('aria-hidden'), 'heet de pagina anders dan de tab, dan is het een echte kop, en de knop hoor je ook');
});
test('onder een poster staat nooit een titel, maar VoiceOver leest hem wel', () => {
  const html = posterCard({ id: 1, posterHtml: '<img>', title: 'Testfilm', rating: 80, sub: '3 mei' }), zichtbaar = tekst(html.replace(/<(\w+)[^>]*class="vo"[^>]*>.*?<\/\1>/g, ''));
  assert.ok(html.includes('Testfilm')); assert.ok(!zichtbaar.includes('Testfilm'), zichtbaar); assert.ok(zichtbaar.includes('3 mei'));
});
test('het menu: een andere pagina van de website is een echte link. Ben je daar al, dan begint een klik hem niet opnieuw', () => {
  const tabs = [{ id: 'zoek' }, { id: 'bioscoop', href: '/bioscoopavond' }], app = tabbarHtml(tabs, 'zoek'), zaal = tabbarHtml(tabs.map(x => ({ href: '/', ...x })), 'bioscoop');
  assert.match(app, /<a href="\/bioscoopavond" class="" aria-label="Fillem's Cinema">.*<\/a>$/); assert.equal(app.split('data-tab="zoek"').length - 1, 2, 'de naam en Start');
  assert.ok(!zaal.includes('data-tab'), 'op die pagina is alles een link, ook de naam'); assert.equal(zaal.split('<a href="/"').length - 1, 2);
  assert.match(zaal, /<a role="link" aria-disabled="true" class="on" aria-label="Fillem's Cinema" aria-current="page">/);
});
test('het menu: alleen met Inloggen erin als er iemand rondkijkt', () => {
  const tabs = [{ id: 'zoek' }, { id: 'profiel' }], knoppen = html => html.split('<button').length - 1;
  assert.equal(knoppen(tabbarHtml(tabs, 'zoek')), 3); assert.ok(!tabbarHtml(tabs, 'zoek').includes('naar-poort'));   // de naam, en twee tabs
  assert.match(tabbarHtml(tabs, 'zoek', { inloggen: true }), /data-naar-poort="inloggen">[^<]+<\/button>$/);
});
