// De leden van een groep: de pagina, het kleine venster van één lid, en wat alleen een beheerder kan. De echte schermen en knoppen, met de verzonnen groepen.
// Met een nagebootste server, dus ook als iets niet lukt: groep-leden-echt.test.js.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { flags } from '../src/flags.js';
Object.assign(flags, { accounts: false, vrienden: false, vriendenDemo: true });
const { back, beeld, closeSheet, denk, druk, knoppen, lijst, rijen, rust, show, stapel, tekst, tikOp, topS, typ } = await import('./hulp/groepscherm.js');
const { setSetting } = await import('../src/core/settings.js'), { registerSheet } = await import('../src/core/router.js'), { openSheet } = await import('../src/core/sheets.js');
registerSheet('profiel', () => openSheet('<h1>Sara</h1>', { kaal: true }));   // een ander scherm, waar je weer van terugkomt
await import('../src/features/groepen/index.js'); await import('../src/features/chat/index.js');
const B = await import('../src/features/vrienden/demo/bron.js'), { LETTERS_VANAF, metLetters } = await import('../src/features/chat/nieuw-screen.js');

const CLUB = 'groep-club', ZONDAG = 'groep-zondag', groep = id => B.groep(id).groep, lid = (id, naam) => groep(id).leden.find(p => p.naam === naam);
beforeEach(() => { closeSheet(); setSetting('taal', 'nl'); B.vergeet() });
/** Naar de leden zoals in de app: de groep, het menu, 'Leden'. */
async function naarLeden(id) { show({ k: 'groep', id }, { fresh: true }); show({ k: 'groepMenu', id }); await druk('groepLeden'); assert.equal(topS().k, 'groepLeden') }

test('het menu: de leden staan achter een eigen knop, met erbij hoeveel het er zijn', async () => {
  show({ k: 'groepMenu', id: CLUB }, { fresh: true });
  assert.match(tekst(), /^Filmclub 23 mensen Leden 23 Iemand toevoegen Naam wijzigen Groep dempen Groep verlaten$/); assert.doesNotMatch(beeld(), /nlijst/, 'de lijst zelf staat hier niet meer');
  show({ k: 'groepMenu', id: ZONDAG }, { fresh: true }); assert.match(tekst(), /^Zondagfilm 4 mensen Leden 4 Iemand toevoegen Groep dempen Groep verlaten$/);
  await druk('groepLeden'); assert.deepEqual([topS().k, topS().id], ['groepLeden', ZONDAG]); back(); assert.equal(topS().k, 'groepMenu');
});

test('een kleine groep waar je geen beheerder bent: geen zoekveld, geen letters, en een tik is het profiel', async () => {
  await naarLeden(ZONDAG); assert.match(tekst(), /^Leden 4 mensen in Zondagfilm Jij Milan/); assert.doesNotMatch(beeld(), /gl-zoek/);
  assert.deepEqual(rijen(), [['Jij', '', ''], ['Milan', '@milan.kijkt beheerder', 'vriend'], ['Jip', '@jip.kijkt', 'vriend'], ['Sara', '@sara.kijkt', 'vriend']]);
});

test('een grote groep waar je beheerder bent: jij bovenaan, dan op naam met letters, en bij iedereen een venster', async () => {
  await naarLeden(CLUB); const l = rijen(), mensen = l.filter(Array.isArray); assert.match(beeld(), /id="gl-zoek"/); assert.ok(groep(CLUB).leden.length > LETTERS_VANAF);
  assert.deepEqual(l.slice(0, 5), [['Jij', 'beheerder', ''], 'A', ['Amir', '@amir.kijkt', 'groep-lid'], 'B', ['Bo', '@bo.kijkt', 'groep-lid']]);
  assert.equal(mensen.length, 23); assert.ok(mensen.slice(1).every(r => r[2] === 'groep-lid')); assert.deepEqual(mensen.slice(1).map(r => r[0]), mensen.slice(1).map(r => r[0]).sort());
  assert.equal(l.filter(x => x === 'S').length, 1, 'elke letter één keer'); assert.match(beeld(), /<button class="nrij" aria-haspopup="dialog" data-groep-lid=/);
});

test('zoeken op een deel van de naam: alleen de lijst verandert, en na het venster staat je zoekwoord er nog', async () => {
  await naarLeden(CLUB); await typ('gl-zoek', 'SA'); assert.deepEqual(rijen(lijst()), [['Sara', '@sara.kijkt', 'groep-lid']]);
  await tikOp('groepLid', 'demo-sara'); back(); assert.match(beeld(), /id="gl-zoek"[^>]*value="SA"/); assert.deepEqual(rijen(), [['Sara', '@sara.kijkt', 'groep-lid']]);
  await typ('gl-zoek', 'qqq'); assert.equal(tekst(lijst()), 'Niemand gevonden met die naam.'); await typ('gl-zoek', '  '); assert.equal(rijen(lijst()).filter(Array.isArray).length, 23);
});

test('het venster: profiel bekijken kan bij een vriend, beheerder maken alleen bij wie dat nog niet is', async () => {
  await naarLeden(CLUB); await tikOp('groepLid', 'demo-sara'); assert.match(tekst(), /^Sara @sara\.kijkt Profiel bekijken/); assert.equal(topS().over, true, 'over de lijst heen, ook op een telefoon');
  assert.deepEqual(knoppen(), [['Profiel bekijken', 'vriend'], ['Beheerder maken', 'lidBeheerder'], ['Uit de groep halen', 'lidWeg']]); back();
  await tikOp('groepLid', lid(CLUB, 'Omar').id); assert.deepEqual(knoppen(), [['Beheerder maken', 'lidBeheerder'], ['Uit de groep halen', 'lidWeg']], 'Omar is geen vriend: die kun je in het voorbeeld niet openen'); back();
  B.maakBeheerder(CLUB, 'demo-sara'); back(); await druk('groepLeden'); await tikOp('groepLid', 'demo-sara'); assert.deepEqual(knoppen(), [['Profiel bekijken', 'vriend'], ['Uit de groep halen', 'lidWeg']]);
});

test('iemand uit de groep halen: eerst de uitleg, een dubbeltik telt niet, en daarna klopt alles meteen', async () => {
  await naarLeden(CLUB); await tikOp('groepLid', 'demo-sara'); await druk('lidWeg');
  assert.match(tekst(), /Sara ziet de groep en de groepschat dan niet meer, en krijgt hier geen bericht van\. Ja, eruit halen$/); assert.deepEqual(knoppen(), [['Ja, eruit halen', 'lidWeg']]); assert.match(beeld(), /aria-describedby="gl-uitleg"/);
  denk(100); await druk('lidWeg'); assert.ok(lid(CLUB, 'Sara'), 'een dubbeltik is geen ja'); denk(); await druk('lidWeg'); assert.equal(lid(CLUB, 'Sara'), undefined);
  assert.equal(document.querySelector('#toast').textContent, 'Sara is uit de groep gehaald'); assert.deepEqual(stapel().map(d => d.k), ['groep', 'groepMenu', 'groepLeden'], 'terug op de lijst');
  assert.match(tekst(), /^Leden 22 mensen in Filmclub/); assert.ok(!rijen().some(r => r[0] === 'Sara')); back(); assert.match(tekst(), /^Filmclub 22 mensen Leden 22/); back(); assert.match(tekst(), /^Filmclub 22 mensen/);
  assert.equal(B.groepen().lijst.find(g => g.id === CLUB).aantal, 22);
});

test('een tweede beheerder maken: die staat daarna bovenaan, en verder verandert er niets', async () => {
  await naarLeden(CLUB); await tikOp('groepLid', 'demo-milan'); await druk('lidBeheerder');
  assert.match(tekst(), /Milan kan dan ook de naam wijzigen en mensen uit de groep halen, ook jou\. Dit kun je niet terugdraaien\. Ja, beheerder maken$/); denk(); await druk('lidBeheerder');
  assert.equal(document.querySelector('#toast').textContent, 'Milan is nu ook beheerder'); assert.deepEqual(rijen().slice(0, 3), [['Jij', 'beheerder', ''], ['Milan', '@milan.kijkt beheerder', 'groep-lid'], 'A']);
  assert.equal(groep(CLUB).leden.length, 23); assert.equal(groep(CLUB).beheerder, true, 'jij blijft het ook');
});

test('de ene vraag is geen ja op de andere, en sluit je het venster, dan begint de vraag opnieuw', async () => {
  await naarLeden(CLUB); await tikOp('groepLid', 'demo-sara'); await druk('lidWeg'); denk(); back(); await tikOp('groepLid', 'demo-sara');
  assert.equal(knoppen().length, 3); await druk('lidBeheerder'); assert.deepEqual(knoppen(), [['Ja, beheerder maken', 'lidBeheerder']]); assert.ok(lid(CLUB, 'Sara') && !lid(CLUB, 'Sara').beheerder);
});

test('in het Engels, en iemand die er intussen niet meer is', async () => {
  setSetting('taal', 'en'); await naarLeden(CLUB); assert.match(tekst(), /^Members 23 people in Film club You admin/); await tikOp('groepLid', 'demo-sara'); assert.deepEqual(knoppen().map(k => k[0]), ['View profile', 'Make admin', 'Remove from group']);
  await druk('lidBeheerder'); assert.match(tekst(), /Sara will also be able to change the name and remove people from the group, including you\. You can't undo this\. Yes, make admin$/); back();
  await tikOp('groepLid', 'demo-sara'); show({ k: 'profiel' }); B.haalWeg(CLUB, 'demo-sara'); back(); await rust();
  assert.equal(tekst(), 'Sara Sara is no longer in this group.'); assert.deepEqual(knoppen(), []);
});

test('letters in een lijst: accenten staan bij hun gewone letter, en een naam zonder letter krijgt wat er staat', () => {
  assert.equal(metLetters(['Eva', 'Élise', 'eva', 'Finn', '9ine', '🎬 Bob'].map(naam => ({ naam })), p => `<${p.naam}>`).replace(/<li[^>]*>(.*?)<\/li>/gu, '[$1]'), '[E]<Eva><Élise><eva>[F]<Finn>[9]<9ine>[🎬]<🎬 Bob>');
});
