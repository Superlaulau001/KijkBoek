// De kleuren uit tokens.css: tekst op elk vlak is goed leesbaar (WCAG: contrast minstens 4,5), ook op de kleurtegels en de avatars.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AVATAR_KLEUREN } from '../src/ui/avatar.js';
import { BANEN } from '../src/features/ontdek/makers.js';
import { KLEUREN } from '../src/features/lijsten/affiche-logic.js';
import { PAS_KLEUREN } from '../src/ui/pas.js';

const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
const waarde = naam => { const m = css.match(new RegExp(`--${naam}:\\s*(#[0-9A-Fa-f]{6})`)); assert.ok(m, '--' + naam); return m[1] };
const kleur = naam => waarde('kleur-' + naam);
const licht = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => (x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4)); return .2126 * r + .7152 * g + .0722 * b };
const contrast = (a, b) => { const [x, y] = [licht(a), licht(b)].sort((p, q) => q - p); return (x + .05) / (y + .05) };

test('elke tekstkleur is leesbaar op het vlak waar hij op staat', () => {
  const paren = [['tekst', 'achtergrond'], ['tekst', 'vlak'], ['tekst', 'vlak-2'], ['tekst-zacht', 'achtergrond'], ['tekst-zacht', 'vlak'],
    ['accent', 'achtergrond'], ['accent', 'vlak'], ['fout', 'achtergrond'], ['fout', 'vlak'], ['op-balk', 'balk'], ['balk', 'op-balk'],
    ['op-accent', 'accent'], ['cijfer', 'achtergrond'], ['ster', 'achtergrond'], ['op-papier', 'papier'],
    ['jij', 'achtergrond'], ['jij', 'vlak'], ['jij', 'vlak-2'], ['ander', 'achtergrond'], ['tekst-zacht', 'vlak-2'], ['tekst', 'helder'], ['tekst-op-helder', 'helder'],
    ['tekst', 'bericht'], ['tekst-op-bericht', 'bericht'], ['jij-op-bericht', 'bericht'], ['tekst', 'bericht-ander'], ['tekst-zacht', 'bericht-ander'], ['accent', 'bericht-ander'], ['ander', 'bericht-ander']];
  for (const v of ['zaal-stoel', 'zaal-stoel-dicht', 'zaal-stoel-aan', 'zaaltje-stoel']) assert.ok(contrast(kleur('ander'), waarde(v)) >= 4.5, `ander op ${v}`);
  for (const [t, v] of [['zegel-inkt', 'zegel-papier'], ['zegel-inkt-zacht', 'zegel-papier'], ['kleur-jij', 'zegel-inkt']]) assert.ok(contrast(waarde(t), waarde(v)) >= 4.5, `${t} op ${v}`);
  for (const t of ['zegel-inkt', 'zegel-inkt-zacht']) assert.ok(contrast(waarde(t), waarde('zegel-vlak')) >= 4.5, `${t} op zegel-vlak`);
  assert.ok(contrast(waarde('foto-inkt'), waarde('foto-vlak')) >= 4.5); assert.ok(contrast(waarde('lucht-tekst'), kleur('achtergrond')) >= 4.5);
  for (const [t, v] of paren) assert.ok(contrast(kleur(t), kleur(v)) >= 4.5, `${t} op ${v}: ${contrast(kleur(t), kleur(v)).toFixed(1)}`);
  // de gouden stoel: een naam blijft leesbaar, en jouw gele kopje valt erop op
  for (const v of ['zaal-goud', 'zaal-goud-dicht']) assert.ok(contrast(kleur('ander'), waarde(v)) >= 4.5, `ander op ${v}`);
  assert.ok(contrast(kleur('jij'), waarde('zaal-goud')) >= 3, 'jouw gele kopje valt op tegen een gouden stoel');
});

test('op elke kleur van je filmpas is de tekst goed leesbaar', () => {
  const [, r, g, b, a] = css.match(/--kleur-pas-zacht: rgba\((\d+), (\d+), (\d+), ([.\d]+)\)/).map(Number), over = v => '#' + [r, g, b].map((x, i) => Math.round(x * a + parseInt(v.slice(1 + 2 * i, 3 + 2 * i), 16) * (1 - a)).toString(16).padStart(2, '0')).join('');
  const kleuren = [...css.matchAll(/--pas-(\d): var\(--(lijst-\d)\)/g)]; assert.deepEqual(kleuren.map(m => +m[1]), Array.from({ length: PAS_KLEUREN }, (_, i) => i + 1)); assert.ok(!kleuren.some(m => m[2] === 'lijst-1'), 'die is van je kijklijst');
  for (const [, n, van] of kleuren) {
    const v = waarde(van); assert.ok(contrast(kleur('tekst'), v) >= 4.5, `tekst op pas-${n}: ${contrast(kleur('tekst'), v).toFixed(1)}`);
    assert.ok(contrast(over(v), v) >= 3, `'Je naam' op pas-${n}: ${contrast(over(v), v).toFixed(1)}`);   // staat ook boven het veld eronder
  }
});

test('een naam op een gouden stoel blijft leesbaar in het licht van de zaal', () => {
  // Achterin is het lichter en vooraan donkerder (naarvoren in zaal.css), en een witte letter kan niet lichter worden. Een rij legt een weg af van onder naar
  // boven; de naam staat van 26% tot 77% daarvan helemaal in beeld, daarvoor en daarna vervaagt hij.
  const zaal = readFileSync(new URL('../src/features/groepen/zaal.css', import.meta.url), 'utf8').match(/@keyframes naarvoren.*/)[0];
  const [van, tot] = [...zaal.matchAll(/brightness\(([.\d]+)\)/g)].map(m => +m[1]);
  const belicht = (hex, b) => '#' + [1, 3, 5].map(i => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * b)).toString(16).padStart(2, '0')).join('');
  for (const deel of [.26, .77]) for (const v of ['zaal-goud', 'zaal-goud-dicht']) {
    const b = van + (tot - van) * deel, c = contrast(belicht(kleur('ander'), b), belicht(waarde(v), b)); assert.ok(c >= 4.5, `${v} bij licht ${b.toFixed(2)}: ${c.toFixed(2)}`);
  }
});

test('een cijfer op een affiche is leesbaar, ook op een witte poster', () => {
  const [r, g, b, a] = css.match(/--kleur-cijfer-vlak:\s*rgba\(([^)]+)\)/)[1].split(',').map(Number);
  assert.ok(a <= .7, 'de poster moet erdoorheen schemeren');
  const opWit = '#' + [r, g, b].map(x => Math.round(x * a + 255 * (1 - a)).toString(16).padStart(2, '0')).join('');
  assert.ok(contrast(kleur('cijfer'), opWit) >= 4.5, contrast(kleur('cijfer'), opWit).toFixed(1));
});

test('de bioscoopzaal: knoppen, namen en de aftelstrook zijn leesbaar, ook als er een wit stuk zaal achter zit', () => {
  for (const [t, v] of [['loge-tekst', 'loge-nacht'], ['loge-tekst-zacht', 'loge-nacht'], ['loge-tekst', 'loge-vlak-aan'], ['loge-op-knop', 'loge-knop'], ['loge-op-knop', 'loge-knop-aan'],
    ['loge-op-naam', 'loge-naam'], ['loge-knop', 'loge-nacht'], ['strook-inkt', 'strook-papier']]) assert.ok(contrast(waarde(t), waarde(v)) >= 4.5, `${t} op ${v}`);
  for (const v of ['loge-vlak', 'loge-nacht-2']) {
    const [r, g, b, a] = css.match(new RegExp(`--${v}:\\s*rgba\\(([^)]+)\\)`))[1].split(',').map(Number), opWit = '#' + [r, g, b].map(x => Math.round(x * a + 255 * (1 - a)).toString(16).padStart(2, '0')).join('');
    assert.ok(contrast(waarde('loge-tekst'), opWit) >= 4.5, `loge-tekst op ${v}`);
  }
});

test('lijntjes en bolletjes vallen genoeg op (minstens 3)', () => {
  assert.ok(contrast(kleur('rand'), kleur('achtergrond')) >= 3);
  assert.ok(contrast(kleur('ster-leeg'), kleur('achtergrond')) >= 2.5);   // lege ster: zichtbaar, maar duidelijk zwakker dan geel
});

test('tekst op een kleurtegel of het affiche van een lijst en een letter op een avatar zijn leesbaar', () => {
  for (const k of [1, 2, 3, 4, 5, 6, 7, 8, 'kerst', 'halloween', 'oudnieuw', 'pasen', 'valentijn'])
    assert.ok(contrast(waarde('kp-tekst-' + k), waarde('kp-' + k)) >= 4.5, 'tegel ' + k);
  for (let k = 1; k <= BANEN; k++) for (const v of ['baan-', 'baan-balk-']) assert.ok(contrast(waarde('baan-tekst-' + k), waarde(v + k)) >= 4.5, v + k);
  for (let k = 1; k <= AVATAR_KLEUREN; k++) assert.ok(contrast(waarde('avatar-tekst'), waarde('avatar-' + k)) >= 4.5, 'avatar ' + k);
  assert.ok(contrast(waarde('avatar-tekst'), kleur('jij')) >= 4.5);
  for (let k = 1; k <= KLEUREN; k++) for (const t of ['tekst', 'tekst-op-helder']) assert.ok(contrast(kleur(t), waarde('lijst-' + k)) >= 4.5, `${t} op lijst ${k}`);
});
