// Avatar (ui/avatar.js): vaste kleur per id, eerste letter, veilige HTML.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avatar, groepsTeken, avatarKleur, eersteLetter, AVATAR_KLEUREN } from '../src/ui/avatar.js';

test('kleur: altijd 1 … 16 en steeds dezelfde voor hetzelfde id', () => {
  for (const id of ['a', 'demo-tom', crypto.randomUUID(), '', undefined, 42]) {
    const k = avatarKleur(id);
    assert.ok(Number.isInteger(k) && k >= 1 && k <= AVATAR_KLEUREN, `${id} → ${k}`);
    assert.equal(avatarKleur(id), k);
  }
  // vaste waarden: verandert de berekening, dan krijgt iedereen een andere kleur (dat merk je hier)
  assert.equal(avatarKleur('demo-sanne'), 9);
  assert.equal(avatarKleur('demo-tom'), 8);
});

test('kleur: veel id\'s gebruiken alle kleuren', () => {
  const gezien = new Set(Array.from({ length: 200 }, (_, i) => avatarKleur('id-' + i)));
  assert.equal(gezien.size, AVATAR_KLEUREN);
});

test('eerste letter: hoofdletter, emoji heel, leeg wordt ?', () => {
  assert.equal(eersteLetter('sanne'), 'S');
  assert.equal(eersteLetter('  émile'), 'É');
  assert.equal(eersteLetter('😀 Bob'), '😀');
  assert.equal(eersteLetter(''), '?');
  assert.equal(eersteLetter(null), '?');
});

test('avatar: kleur uit het id, niet uit de naam; naam veilig; verborgen voor VoiceOver', () => {
  assert.equal(avatar('Tom', 'x'), avatar('Anders', 'x').replace('>A<', '>T<'));
  assert.match(avatar('<b>', 'x'), /&lt;/);
  assert.match(avatar('Tom', 'demo-tom'), /--avatar-8/);
  assert.match(avatar('Tom', 'demo-tom'), /aria-hidden="true"/);
});

test('jij: geel rondje zonder vaste kleur, op elke maat', () => {
  assert.match(avatar('Noor', 'jij', { jij: true, maat: 54 }), /class="av m54 jij" aria-hidden/);
});

const lid = (naam, jij = false) => ({ id: 'id-' + naam, naam, jij });
const vakken = html => [...html.matchAll(/<i( class="([^"]*)")?[^>]*>([^<]*)<\/i>/g)].map(m => [m[3], m[2] || '']);

test('groepsteken: jij altijd als laatste, hooguit vier vakjes, bij minder mensen dubbel brede vakjes', () => {
  const jij = lid('Noor', true), veel = Array.from({ length: 22 }, (_, i) => lid('ABCDEFGHIJKLMNOPQRSTUV'[i]));
  assert.deepEqual(vakken(groepsTeken([jij, lid('Milan')])), [['M', 'breed'], ['N', 'breed jij']]);
  assert.deepEqual(vakken(groepsTeken([lid('Fenna'), jij, lid('Daan')])), [['F', 'breed'], ['D', ''], ['N', 'jij']]);
  assert.deepEqual(vakken(groepsTeken([lid('Milan'), lid('Jip'), lid('Sara'), jij])), [['M', ''], ['J', ''], ['S', ''], ['N', 'jij']]);
  assert.deepEqual(vakken(groepsTeken([...veel, jij])), [['A', ''], ['B', ''], ['C', ''], ['N', 'jij']]);
});
