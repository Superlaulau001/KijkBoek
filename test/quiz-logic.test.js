// De filmquiz achter de schermen: genres, tijden in woorden, wat elk scherm laat zien, en wanneer de app weer bij de server kijkt.
import { mem } from './hulp/browser.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { setSetting } from '../src/core/settings.js';
import { addTexts } from '../src/core/i18n/index.js';
import nl from '../src/features/quiz/nl.json' with { type: 'json' };
import en from '../src/features/quiz/en.json' with { type: 'json' };
import { GENRES, genreNaam, genreOver, quizNaam } from '../src/features/quiz/genres.js';
import { dagTekst, hoofd, totWanneer, wanneer } from '../src/features/quiz/tijden.js';
import { beeldVan, isSpeler, plekInWeek, waaromNiet, weekVan } from '../src/features/quiz/logic.js';
import { VERS_MS, isOud, totKijk } from '../src/features/quiz/ritme.js';
void mem; addTexts('nl', nl, 'quiz'); addTexts('en', en, 'quiz'); setSetting('taal', 'nl');

const op = (dag, uur, min = 0) => new Date(2027, 0, dag, uur, min).getTime();   // in de tijd van het toestel; 10 januari 2027 is een zondag
const week = (n, genre, extra) => ({ id: 'q' + n, maandag: '2027-01-11', genre, openOp: op(10 + 7 * n, 13), dichtOp: op(10 + 7 * n, 23, 59), filmsOp: op(11 + 7 * n, 12), startOp: op(13 + 7 * n, 20),
  uitslagOp: op(14 + 7 * n, 12), sluitOp: op(14 + 7 * n, 23, 59), ...extra });
const nu = op(10, 13, 5);
const quiz = extra => week(0, 'sciencefiction', { bezet: 143, spelers: null, afgezegd: null, meedoen: false, uitgesloten: null, gesprek: null, films: null, punten: null, uitslag: null, ...extra });
const mij = extra => ({ profiel: true, geschorst: false, beheerder: false, gezien: 50, akkoord: true, weerVanaf: null, ...extra });
const stand = extra => ({ stand: 'ok', fout: null, nu, aan: true, max: 250, minimum: 5, filmsNodig: 50, mij: mij(), quiz: quiz(), volgende: [week(1, 'horror')], prijs: null, ...extra });

test('genres: dezelfde als in de database, en in beide talen een naam', () => {
  const map = 'supabase/migrations/', sql = readdirSync(map).filter(f => f.endsWith('.sql')).sort().map(f => readFileSync(map + f, 'utf8')).join('\n');
  const lijst = [...sql.matchAll(/function intern\.quiz_genres\(\)[^$]*\$\$([^$]*)\$\$/g)].at(-1)[1], uitDb = [...lijst.matchAll(/'([a-z]+)'/g)].map(x => x[1]);
  assert.deepEqual(Object.keys(GENRES).sort(), uitDb.sort()); assert.equal(new Set(Object.values(GENRES)).size, uitDb.length);
  for (const x of [nl, en]) for (const deel of ['genre', 'over']) assert.deepEqual(Object.keys(x[deel]).sort(), uitDb);
  assert.deepEqual([quizNaam('horror'), genreOver('komedie'), genreNaam('iets-nieuws'), genreNaam('toString')], ['Filmquiz: horror', 'komedies', 'iets-nieuws', 'toString']);
});

test('tijden in woorden', () => {
  assert.deepEqual([op(10, 14), op(10, 23, 59), op(11, 12), op(13, 20), op(17, 13)].map(x => wanneer(x, nu)),
    ['vandaag om 14.00', 'vanavond om 23.59', 'morgen om 12.00', 'woensdag om 20.00', 'zondag 17 januari om 13.00']);
  assert.equal(totWanneer(op(10, 23, 59), nu), 'vanavond 23.59'); assert.equal(hoofd(dagTekst(op(13, 20), nu)), 'Woensdag');
  setSetting('taal', 'en'); assert.deepEqual([wanneer(op(10, 20), nu), wanneer(op(17, 13), nu)].map(x => x.replace(/\u202f/g, ' ')), ['tonight at 8:00 PM', 'Sunday, January 17 at 1:00 PM']); setSetting('taal', 'nl');
});

test('de week waar het om gaat: om 13.00 meteen de nieuwe, ook als de server dat nog niet zei', () => {
  const s = stand(), later = op(17, 13);
  assert.equal(weekVan(s, nu).id, 'q0'); assert.equal(weekVan(s, later - 1).id, 'q0');
  const q = weekVan(s, later); assert.deepEqual([q.id, q.genre, q.bezet, q.meedoen, q.uitslag], ['q1', 'horror', 0, false, null]);
});

test('wie niet mee kan doen, en waarom', () => {
  const w = (m, q, gezien = 50) => waaromNiet(stand({ mij: mij(m) }), quiz(q), gezien);
  assert.equal(w(), null);
  assert.deepEqual([w({ geschorst: true, profiel: false }), w({ beheerder: true }), w({ profiel: false }), w({}, { uitgesloten: 'vals spel' }), w({ weerVanaf: op(17, 13) }), w({}, {}, 49), w({}, { bezet: 250 })],
    ['geschorst', 'beheerder', 'geen-profiel', 'uitgesloten', 'gewonnen', 'te-weinig-films', 'vol']);
  assert.equal(w({ weerVanaf: op(10, 13) }), null, 'die week mag het weer');
});

test('wat een scherm ziet: open, vol, te weinig films, en de rest van de week', () => {
  const b = beeldVan(stand(), nu, 312);
  assert.deepEqual([b.stand, b.fase, b.mee, b.kan, b.vrij, b.doel.id, b.volgende.id, b.zaal], ['ok', 'open', false, null, 107, 'q0', 'q1', false]);
  const te = beeldVan(stand({ mij: mij({ gezien: 12 }) }), nu, 31); assert.deepEqual([te.kan, te.gezien, te.missen], ['te-weinig-films', 31, 19]);
  assert.equal(beeldVan(stand({ mij: mij({ gezien: 50 }) }), nu, 0).kan, null, 'je films zijn hier nog niet binnen, maar de server kent ze');
  const wacht = beeldVan(stand(), op(12, 9), 312); assert.deepEqual([wacht.fase, wacht.doel.id, wacht.kan], ['wacht', 'q1', null], 'opgeven kan dan weer voor de volgende');
  const mee = quiz({ meedoen: true });
  assert.deepEqual([op(13, 19, 44), op(13, 19, 45), op(13, 20, 3), op(13, 20, 4)].map(x => beeldVan(stand({ quiz: mee }), x, 312).zaal), [false, true, true, false]);
  assert.equal(beeldVan(stand({ quiz: quiz({ meedoen: true, afgezegd: 'zelf' }) }), op(13, 19, 50), 312).zaal, false);
});
test('nog geen quiz, of de quiz staat uit', () => {
  const eerst = beeldVan(stand({ quiz: null }), op(9, 12), 312); assert.deepEqual([eerst.stand, eerst.fase, eerst.q, eerst.doel.id, eerst.vrij], ['ok', 'straks', null, 'q1', null]);
  assert.equal(beeldVan(stand({ quiz: null, volgende: [] }), nu, 312).stand, 'uit'); assert.equal(beeldVan(stand({ quiz: null, aan: false }), nu, 312).stand, 'uit');
  assert.deepEqual(beeldVan({ stand: 'fout', fout: 'offline' }, nu, 0), { stand: 'fout', fout: 'offline' }); assert.equal(beeldVan({ stand: 'laden' }, nu, 0).stand, 'laden');
});

test('een prijs die je nog moet invullen houdt de weg erheen open, ook als er geen quiz meer komt', () => {
  const uit = extra => beeldVan(stand({ aan: false, ...extra }), op(15, 9), 312).stand, prijs = st => ({ prijs: { id: 'p', gesprek: 'f', stand: st } });
  assert.deepEqual([uit(), uit(prijs('invullen')), uit(prijs('gestuurd')), uit({ ...prijs('invullen'), quiz: null })], ['uit', 'ok', 'uit', 'uit']);
});

test('de quiz is voorbij: we weten pas hoe het ging met een stand van erna', () => {
  const P = { punten: 1486, goed: 12, van: 15 }, U = { top: [], plek: 23, van: 131 }, einde = op(13, 20, 3) + 45_000, mee = q => quiz({ meedoen: true, ...q });
  const zie = (van, nu, q) => { const b = beeldVan(stand({ nu: van, quiz: mee(q) }), nu, 312); return [b.fase, b.komt, b.erNiet] };
  assert.deepEqual([zie(op(13, 20, 3), einde - 1), zie(op(13, 20, 3), einde)], [['bezig', null, false], ['nakijken', 'punten', false]], 'een stand van ervoor: we weten het nog niet');
  assert.deepEqual([zie(einde, einde + 500), zie(einde, einde + 500, { punten: P })], [['nakijken', null, true], ['nakijken', null, false]], 'een stand van erna, ook op de tel zelf: zonder punten was je er niet');
  const uit = op(14, 12, 1); assert.deepEqual([zie(op(14, 11), uit, { punten: P }), zie(op(14, 11), uit), zie(op(13, 20), uit)], [['uitslag', 'uitslag', false], ['uitslag', 'uitslag', true], ['uitslag', 'punten', false]]);
  assert.deepEqual([zie(uit, uit, { punten: P, uitslag: U }), zie(uit, uit, { uitslag: U })], [['uitslag', null, false], ['uitslag', null, true]]);
  assert.deepEqual(zie(op(13, 12), uit, { afgezegd: 'zelf' }), ['afgezegd', null, false]);
  const niet = beeldVan(stand({ quiz: quiz() }), einde, 312); assert.deepEqual([niet.komt, niet.erNiet], [null, false], 'wie niet meedeed, mist ook niets');
});

test('wie nooit mee kan doen, en vanaf welke week jij weer mag', () => {
  assert.deepEqual([isSpeler(mij()), isSpeler(mij({ geschorst: true })), isSpeler(mij({ beheerder: true })), isSpeler(mij({ profiel: false, gezien: 0 }))], [true, false, false, true], 'een profiel maken of films toevoegen kan nog');
  const weken = [week(1, 'horror'), week(2, 'komedie')], volgt = (m, nu, extra) => beeldVan(stand({ mij: mij(m), volgende: weken, ...extra }), nu, 312).opnieuw?.id ?? null;
  assert.deepEqual([volgt({}, op(15, 9)), volgt({ weerVanaf: op(24, 13) }, op(15, 9)), volgt({ weerVanaf: op(31, 13) }, op(15, 9)), volgt({}, op(15, 9), { aan: false })], ['q1', 'q2', null, null]);
  assert.equal(volgt({}, op(17, 13)), 'q2', 'die van nu telt niet: daar kun je je al voor opgeven');
});

test('wanneer een scherm opnieuw getekend moet worden: bij elke stap van de week, en om middernacht', () => {
  const s = stand({ quiz: quiz({ meedoen: true }) }), wissels = [];
  for (let nu = op(10, 13), eerder = plekInWeek(s, nu); nu < op(17, 13, 5); nu += 60_000) { const p = plekInWeek(s, nu); if (p !== eerder) wissels.push(new Date(nu).toLocaleString('nl-NL', { weekday: 'short', hour: '2-digit', minute: '2-digit' })); eerder = p }
  assert.deepEqual(wissels, ['zo 23:59', 'ma 00:00', 'di 00:00', 'wo 00:00', 'wo 19:45', 'wo 20:00', 'wo 20:04', 'do 00:00', 'do 12:00', 'do 23:59', 'vr 00:00', 'za 00:00', 'zo 00:00', 'zo 13:00']);
  assert.deepEqual([plekInWeek({ stand: 'laden' }, nu), plekInWeek({ stand: 'fout' }, nu)], ['laden', 'fout']);
});

test('wanneer de app weer kijkt: niemand kijkt = niet, open = elke 20 seconden, en precies na elk moment', () => {
  const s = stand(), half = () => 0.5;
  assert.equal(totKijk(s, nu, null, half), null);
  assert.equal(totKijk(s, nu, 'pagina', half), 20_000); assert.equal(totKijk(s, nu, 'lijst', half), 60_000);
  assert.equal(totKijk(s, nu + 15_000, 'pagina', half), 5000, 'geteld vanaf de vorige keer');
  const w = stand({ nu: op(13, 19, 50) }); assert.equal(totKijk(w, w.nu, 'zaal', half), 15_000); assert.equal(totKijk(w, w.nu, 'pagina', () => 0), op(13, 20, 3) + 45_000 - w.nu, 'tot het einde van de quiz');
  const u = stand({ nu: op(14, 11, 59) }); assert.equal(totKijk(u, u.nu, 'pagina', () => 0), 60_000); assert.equal(totKijk(u, u.nu, 'pagina', () => 0.99), 60_000 + 19_800, 'de uitslag: verspreid');
  assert.equal(totKijk(u, op(14, 14), 'pagina', half), 0, 'je was weg toen de uitslag kwam');
  const v = stand({ nu: op(13, 18, 59) }); assert.equal(totKijk(v, v.nu, 'pagina', () => 0), 60_000, 'een uur voor de start zegt de server hem af als de vragen er niet zijn');
  assert.equal(totKijk(stand({ nu: op(15, 9), volgende: [] }), op(15, 9), 'pagina', half), null, 'er komt niets meer');
});
test('is wat we hebben oud?', () => {
  const s = stand(); assert.equal(isOud(null, nu), true); assert.equal(isOud(s, nu + VERS_MS), false); assert.equal(isOud(s, nu + VERS_MS + 1), true);
  const w = stand({ nu: op(13, 20, 3) + 40_000 }); assert.equal(isOud(w, w.nu + 4000), false); assert.equal(isOud(w, w.nu + 5000), true, 'de quiz is net voorbij');
});
