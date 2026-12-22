// Avatar (ui/avatar.js): vaste kleur per id, eerste letter, veilige HTML.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avatar, avatarKleur, eersteLetter, AVATAR_KLEUREN } from '../src/ui/avatar.js';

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
