// Quizvragen plakken (features/quizbeheer/plakken.js) en nakijken (keuring.js): wat er onderweg in een chat of notitie ook met de tekst gebeurt, er komen
// dezelfde vragen uit, en wat niet te lezen is verdwijnt nooit stil.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './hulp/browser.js';

const { leesVragen, filmBij } = await import('../src/features/quizbeheer/plakken.js');
const { fouten, bijTypen, tips, lijstTips, verdeling, net, lengte, legeVraag, isLeeg, MAX, NIVEAUS } = await import('../src/features/quizbeheer/keuring.js');
const { opdracht } = await import('../src/features/quizbeheer/opdracht.js'), { addTexts } = await import('../src/core/i18n/index.js');
const { setSetting } = await import('../src/core/settings.js'), lees = pad => readFileSync(new URL('../' + pad, import.meta.url), 'utf8');
for (const taal of ['nl', 'en']) addTexts(taal, JSON.parse(lees(`src/features/quizbeheer/${taal}.json`)), 'quizbeheer');

const TEKST = `Vraag 1: In welke stad speelt Blade Runner zich af?
A: Los Angeles
B: Chicago
C: New York
D: Detroit
Film: Blade Runner
Bron: https://nl.wikipedia.org/wiki/Blade_Runner_(film)
Niveau: makkelijk

Vraag 2: Wie regisseerde “Alien”?
A: Ridley Scott
B: James Cameron
C: David Fincher
D: John Carpenter
Film: Alien
Bron: de aftiteling
Niveau: gemiddeld`;
const EEN = {
  nr: 1, vraag: 'In welke stad speelt Blade Runner zich af?', antwoorden: ['Los Angeles', 'Chicago', 'New York', 'Detroit'], goed: 1, filmId: null,
  film: 'Blade Runner', bron: 'https://nl.wikipedia.org/wiki/Blade_Runner_(film)', niveau: 'makkelijk'
};
const TWEE = {
  nr: 2, vraag: 'Wie regisseerde “Alien”?', antwoorden: ['Ridley Scott', 'James Cameron', 'David Fincher', 'John Carpenter'], goed: 1, filmId: null,
  film: 'Alien', bron: 'de aftiteling', niveau: 'gemiddeld'
};
const rest = r => ({ over: r.over, mis: r.mis, mist: r.mist }), SCHOON = { over: [], mis: [], mist: [] };

test('de gewone vorm', () => {
  const r = leesVragen(TEKST);
  assert.deepEqual(r.vragen, [EEN, TWEE]); assert.equal(r.echt, true); assert.deepEqual(rest(r), SCHOON);
});

test('docs/quizvragen-maken.md: het voorbeeld komt zonder één opmerking door het scherm, en de maten kloppen', () => {
  const doc = lees('docs/quizvragen-maken.md'), blok = /```text\n([\s\S]*?)```/.exec(doc)[1], r = leesVragen(blok);
  assert.deepEqual([r.vragen.length, r.echt, rest(r)], [3, true, SCHOON]);
  const films = r.vragen.map((v, i) => ({ id: i + 1, titels: [v.film] })), vragen = r.vragen.map(v => ({ ...v, filmId: filmBij(v.film, films) }));
  for (const v of vragen) {
    assert.deepEqual([fouten(v), tips(v, films.map(f => f.id)), v.goed], [[], [], 1], v.vraag);
    assert.ok(lengte(v.vraag) <= 80, 'het voorbeeld houdt zich aan zijn eigen raad');
  }
  assert.deepEqual(lijstTips(vragen), []); assert.deepEqual(vragen.map(v => v.niveau), Object.keys(NIVEAUS), 'van elk niveau één');
  for (const zin of [`hooguit ${MAX.vraag} tekens`, `elk hooguit ${MAX.antwoord} tekens`, `hooguit ${MAX.bron} tekens`]) assert.ok(doc.includes(zin), zin);
  assert.ok(doc.includes(`${NIVEAUS.makkelijk} makkelijk, ${NIVEAUS.gemiddeld} gemiddeld en ${NIVEAUS.moeilijk} moeilijk`));
});

test('de opdracht die je kopieert zegt hetzelfde als de handleiding, en zijn voorbeeld komt zo door het scherm', () => {
  const doc = lees('docs/quizvragen-maken.md');
  for (const taal of ['nl', 'en']) {
    setSetting('taal', taal); const tekst = opdracht('horror'), voorbeeld = /Vraag 1:[\s\S]*?\nNiveau: .*/.exec(tekst)[0];
    assert.ok(doc.includes(voorbeeld), taal); const { vragen: [v], ...r } = leesVragen(voorbeeld);
    assert.deepEqual([rest(r), v.goed, v.niveau], [SCHOON, 1, 'makkelijk']);
    assert.deepEqual([fouten(v), tips({ ...v, filmId: 1 }, [1])], [[], []], taal); assert.match(tekst, /horror/); assert.match(tekst, /TMDB/);
    assert.doesNotMatch(tekst, /\{|undefined/);
    for (const n of [...Object.values(MAX), ...Object.values(NIVEAUS), 15]) assert.match(tekst, new RegExp(`(^|\\D)${n}(\\D|$)`), `${taal}: ${n}`);
  }
  setSetting('taal', 'nl');
});

test('staan er al vragen, dan vraagt de opdracht alleen om wat er nog moet, in de goede verdeling', () => {
  const niveaus = [...Array(2).fill('makkelijk'), ...Array(5).fill('gemiddeld'), ...Array(2).fill('moeilijk')], er = niveaus.map((niveau, i) => ({ ...EEN, nr: i + 7, niveau }));
  const zes = opdracht('horror', er); assert.match(zes, /^Maak 6 nieuwe vragen .* met de nummers 1, 2, 3, 4, 5 en 6\./); assert.match(zes, /\nVraag 1: /);
  assert.match(zes, /- 2 makkelijk, 2 gemiddeld en 2 moeilijk, door elkaar/);
  const een = opdracht('horror', Array.from({ length: 14 }, (_, i) => ({ ...EEN, nr: i + 1 }))); assert.match(een, /^Maak 1 nieuwe vraag .* met nummer 15\./);
  assert.match(een, /\nVraag 15: /); assert.match(een, /Verdeel ze over/, 'veertien makkelijke: dan komt 4, 7 en 4 toch niet meer uit');
  assert.match(opdracht('horror', [{ ...EEN, nr: 1, niveau: null }]), /Verdeel ze over/, 'van die ene weten we het niet');
  assert.match(opdracht('horror', Array.from({ length: 15 }, (_, i) => ({ ...EEN, nr: i + 1 }))), /^Maak 15 vragen /, 'staat alles er, dan wil je ze allemaal anders');
});

test('het voorbeeld in het lege tekstvak is een echte vraag, in beide talen', () => {
  for (const taal of ['nl', 'en']) {
    const { vragen, over, mis } = leesVragen(JSON.parse(lees(`src/features/quizbeheer/${taal}.json`)).plak.voorbeeld);
    assert.deepEqual([vragen.length, over, mis, vragen[0].niveau], [1, [], [], 'makkelijk'], taal); assert.ok(vragen[0].antwoorden.every(Boolean), taal);
  }
});

test('wat een chat, mail of notitie met de tekst doet, maakt niet uit', () => {
  const vet = /^(Vraag \d+:|[A-D]:|Film:|Bron:|Niveau:)/gm;
  for (const [naam, tekst] of Object.entries({
    'geen lege regels': TEKST.replace(/\n\n/g, '\n'), 'overal lege regels': TEKST.replace(/\n+/g, '\n\n'), 'alles achter elkaar': TEKST.replace(/\n+/g, ' '),
    streepjes: TEKST.replace(/^(?=.)/gm, '- '), bolletjes: TEKST.replace(/^(?=.)/gm, '• '), 'ingesprongen bolletjes': TEKST.replace(/^(?=[A-DFBN].*:)/gm, '   * '),
    citaat: TEKST.replace(/^/gm, '> '), vet: TEKST.replace(vet, '**$1**'), 'hele regel vet': TEKST.replace(/^Vraag.*$/gm, '**$&**'),
    kopjes: TEKST.replace(/^Vraag/gm, '### Vraag'),
    codeblok: '```\n' + TEKST + '\n```', codeblokMetNaam: '```text\n' + TEKST + '\n```', scheidingslijnen: TEKST.replace('\n\n', '\n\n---\n\n'),
    Windows: TEKST.replace(/\n/g, '\r\n'), 'oude Mac': TEKST.replace(/\n/g, '\r'),
    'andere regeleindes': TEKST.replace(/\n/g, '\u2028'), 'harde spaties': TEKST.replace(/ /g, '\u00A0'),
    'dubbele spaties': TEKST.replace(/ /g, '  '), tabs: TEKST.replace(/: /g, ':\t'),
    'onzichtbare tekens': '\uFEFF' + TEKST.replace(/: /g, ':\u200B '), 'spatie voor de dubbele punt': TEKST.replace(/^(\w+ ?\d*):/gm, '$1 :'),
    'geen spatie erna': TEKST.replace(/^(\w+ ?\d*): /gm, '$1:'),
    haakjes: TEKST.replace(/^([A-D]):/gm, '$1)'), 'kleine letters': TEKST.replace(/^([A-D]):/gm, (_, l) => l.toLowerCase() + '.'),
    'tussen haakjes': TEKST.replace(/^([A-D]):/gm, '($1)'),
    'antwoord ervoor': TEKST.replace(/^([A-D]):/gm, 'Antwoord $1:'),
    'alles in hoofdletters voor de punt': TEKST.replace(/^(Vraag|Film|Bron|Niveau)/gm, x => x.toUpperCase()),
    'alleen nummers': TEKST.replace(/^Vraag (\d):/gm, '$1.'), 'V1': TEKST.replace(/^Vraag (\d):/gm, 'V$1.'),
    'vraag 1 van 15': TEKST.replace(/^Vraag (\d):/gm, 'Vraag $1 van 15:'), 'zonder leesteken': TEKST.replace(/^Vraag (\d):/gm, 'Vraag $1'),
    'de vraag eronder': TEKST.replace(/^(Vraag \d:) /gm, '$1\n'), 'de vraag eronder, met een lege regel': TEKST.replace(/^(Vraag \d:) /gm, '$1\n\n'),
    'antwoorden op één regel': TEKST.replace(/\n(?=[B-D]:)/g, '  '),
    'lange regels afgebroken': TEKST.replace('speelt Blade', 'speelt\nBlade').replace('Los Angeles', 'Los\nAngeles').replace('de aftiteling', 'de\naftiteling'),
    'nummers als antwoord': TEKST.replace(/^([A-D]):/gm, (_, l) => 'ABCD'.indexOf(l) + 1 + '.'), 'streepjes als antwoord': TEKST.replace(/^[A-D]: /gm, '- '),
    'uit WhatsApp': TEKST.replace(/^Vraag/gm, '[21-12-2026, 20:04:11] Laurens van Dijk: Vraag'),
    'uit WhatsApp (Android)': TEKST.replace(/^Vraag/gm, '21-12-2026 20:04 - Laurens: Vraag'),
    'film en niveau bij het nummer': TEKST.replace('Vraag 1:', 'Vraag 1 (Blade Runner, makkelijk):')
      .replace('Film: Blade Runner\n', '').replace('Niveau: makkelijk\n', ''),
    'de goede letter erbij': TEKST.replace(/^Film/gm, 'Goed: A\nFilm'),
    Engels: TEKST.replace(/Vraag/g, 'Question').replace(/Bron/g, 'Source').replace(/Niveau: makkelijk/, 'Level: easy').replace(/Niveau: gemiddeld/, 'Level: medium')
  })) {
    const r = leesVragen(tekst); assert.deepEqual(r.vragen, [EEN, TWEE], naam); assert.deepEqual(rest(r), SCHOON, naam);
  }
  const helemaal = leesVragen(`“${TEKST.replace(/“|”/g, "'")}”`).vragen;   // slimme aanhalingstekens om het geheel
  assert.equal(helemaal.length, 2); assert.equal(helemaal[0].vraag, EEN.vraag); assert.equal(helemaal[1].niveau, 'gemiddeld');
});

test('titels met punten en dubbele punten blijven heel', () => {
  const lees = (...a) => leesVragen(`Vraag 1: Welke film is dit?\n${a.join('\n')}`).vragen[0].antwoorden;
  assert.deepEqual(lees('A: 2001: A Space Odyssey', 'B: A.I. Artificial Intelligence', 'C: E.T. the Extra-Terrestrial', 'D: M'),
    ['2001: A Space Odyssey', 'A.I. Artificial Intelligence', 'E.T. the Extra-Terrestrial', 'M']);
  assert.deepEqual(lees('- E.T. the Extra-Terrestrial', '- A.I. Artificial Intelligence', '- D.O.A.', '- Alien'),
    ['E.T. the Extra-Terrestrial', 'A.I. Artificial Intelligence', 'D.O.A.', 'Alien']);
  assert.equal(leesVragen('Vraag 1: Wat is een\nV2-raket?\nA: 1\nB: 2\nC: 3\nD: 4').vragen[0].vraag, 'Wat is een V2-raket?');
});

test('sterretjes in een titel blijven, sterretjes eromheen niet', () => {
  const film = t => leesVragen(TEKST.replace('Film: Blade Runner', 'Film: ' + t)).vragen[0].film, goed = 'M*A*S*H';
  for (const zo of [goed, `*${goed}*`, `**${goed}**`, `***${goed}***`, 'M\\*A\\*S\\*H', `\`${goed}\``, `“${goed}”`]) assert.equal(net(film(zo)).replace(/[“”]/g, ''), goed, zo);
  assert.equal(leesVragen(TEKST.replace('Blade Runner zich', goed + ' zich')).vragen[0].vraag, 'In welke stad speelt M*A*S*H zich af?');
  assert.equal(leesVragen(TEKST.replace('Blade Runner zich', '*Alien* (of *Aliens*) zich')).vragen[0].vraag, 'In welke stad speelt Alien (of Aliens) zich af?');
  for (const zo of ['*batteries not included', 'Se7en', 'S.W.A.T.', 'een 5*-hotel of een 4*-hotel', '*batteries not included of M*A*S*H']) assert.equal(film(zo), zo);
  assert.equal(filmBij(film(`*${goed}* (1970)`), [{ id: 651, titels: [goed] }]), 651);
});

test('welk antwoord goed is: A, of wat erbij staat', () => {
  const goed = (van, naar) => leesVragen(TEKST.replace(van, naar)).vragen[0].goed;
  assert.equal(goed('Film: Blade', 'Goed: B\nFilm: Blade'), 2);
  assert.equal(goed('Film: Blade', 'Goede antwoord: d) Detroit\nFilm: Blade'), 4);
  assert.equal(goed('Film: Blade', 'Antwoord: chicago\nFilm: Blade'), 2, 'ook als de tekst er staat');
  assert.equal(goed('C: New York', 'C: New York ✓'), 3); assert.equal(goed('C: New York', 'C: New York (goed)'), 3);
  assert.equal(leesVragen(TEKST.replace('C: New York', 'C: New York ✅')).vragen[0].antwoorden[2], 'New York', 'het vinkje hoort niet bij het antwoord');
  assert.equal(goed('Film: Blade', 'Goed: de tweede\nFilm: Blade'), 0, 'niet te begrijpen: dan niet stil A nemen');
  assert.equal(goed(/([BC]): (.*)/g, '$1: $2 ✓'), 0, 'twee vinkjes');
  assert.deepEqual(fouten({ ...EEN, goed: 0 }), [{ wat: 'goedOnbekend' }]);
});

test('wat er niet staat of niet klopt, komt eruit', () => {
  const zonderC = leesVragen(TEKST.replace('C: New York\n', '')).vragen[0];
  assert.deepEqual(zonderC.antwoorden, ['Los Angeles', 'Chicago', '', 'Detroit']); assert.deepEqual(fouten(zonderC), [{ wat: 'antwoordLeeg', letters: ['C'] }]);
  assert.deepEqual(leesVragen(TEKST.replace('C: New York', 'B: New York')).mis, [{ nr: 1, wat: 'tweeKeer', letter: 'B', tekst: 'New York' }]);
  assert.deepEqual(leesVragen(TEKST.replace('Film: Blade', 'E: Boston\nFilm: Blade')).mis, [{ nr: 1, wat: 'teVeel', letter: 'E', tekst: 'Boston' }]);
  const pittig = leesVragen(TEKST.replace('makkelijk', 'pittig')); assert.equal(pittig.vragen[0].niveau, null);
  assert.deepEqual(pittig.mis, [{ nr: 1, wat: 'niveau', tekst: 'pittig' }]);
  assert.deepEqual(leesVragen(TEKST.replace('Vraag 2', 'Vraag 4')).mist, [2, 3]);
  assert.deepEqual(leesVragen(TEKST.replace('Vraag 2', 'Vraag 1')).vragen.map(v => v.nr), [1, 2], 'twee keer hetzelfde nummer: dan tellen we zelf');
});

test('wat er omheen staat wordt geen vraag, maar verdwijnt ook niet stil', () => {
  const r = leesVragen('Hier zijn je vragen over sciencefiction.\nVraag 1 t/m 4: makkelijk\n\n' + TEKST
    + '\n\nVraag 2 is misschien te moeilijk, wil je die nakijken?\nVraag 1: deze vond ik lastig.\n\nVeel plezier!');
  assert.deepEqual(r.vragen, [EEN, TWEE]);
  assert.deepEqual(r.over, [
    'Hier zijn je vragen over sciencefiction.', 'Vraag 1 t/m 4: makkelijk', 'Vraag 2 is misschien te moeilijk, wil je die nakijken?', 'Veel plezier!',
    'deze vond ik lastig.'
  ]);
  for (const niets of ['', '   \n\n', null, undefined]) assert.deepEqual(leesVragen(niets), { vragen: [], echt: false, mis: [], over: [], mist: [] });
  assert.deepEqual(leesVragen('Boodschappen\nmelk en brood').vragen, []);
});

test('het nummer viel weg: de regel vóór A is de vraag', () => {
  const r = leesVragen(TEKST.replace('Vraag 1: ', '').replace('Vraag 2: ', ''));
  assert.deepEqual(r.vragen.map(v => [v.nr, v.vraag, v.antwoorden[0]]), [[1, EEN.vraag, 'Los Angeles'], [2, TWEE.vraag, 'Ridley Scott']]);
  assert.equal(r.echt, false);
});

test('één vraag met zijn nummer, om er een te vervangen', () => {
  const r = leesVragen(TEKST.split('\n\n')[1].replace('Vraag 2', 'Vraag 12')); assert.equal(r.vragen.length, 1); assert.equal(r.vragen[0].nr, 12);
  assert.deepEqual(rest(r), SCHOON);
});

test('vijftien vragen van zestien regels zijn zo gelezen, en een roman ook', () => {
  const alles = Array.from({ length: 15 }, (_, i) => TEKST.split('\n\n')[0].replace('Vraag 1', 'Vraag ' + (i + 1))).join('\n\n'), t0 = performance.now();
  assert.equal(leesVragen(alles).vragen.length, 15);
  assert.equal(leesVragen(('- ** > A B: " _'.repeat(400) + '\n').repeat(200)).vragen.length > -1, true);
  assert.ok(performance.now() - t0 < 1500, 'geen regel die vastloopt op rare tekst');
});

test('een titel hoort bij een film van de week', () => {
  const films = [
    { id: 1, titels: ['Alien', 'Alien'] }, { id: 2, titels: ['Aliens', 'Aliens'] }, { id: 3, titels: ['The Lives of Others', 'Das Leben der Anderen'] },
    { id: 4, titels: [undefined, null] }
  ];
  const moet = [
    ['Alien', 1], ['alien (1979)', 1], ['“Aliens”', 2], ['Das Leben der Anderen', 3], ['Lives of Others, The', 3], ['Alien 3', null], ['Lives', null], ['', null]
  ];
  for (const [titel, id] of moet) assert.equal(filmBij(titel, films), id, titel);
});

// ---------- nakijken ----------
const vraag = o => ({ ...EEN, filmId: 78, film: '', ...o }), lang = n => 'x'.repeat(n);
test('de grenzen van de server: 120, 40 en 300 tekens, vier verschillende antwoorden', () => {
  assert.deepEqual(fouten(vraag()), []);
  assert.deepEqual(fouten(vraag({ vraag: lang(MAX.vraag) })), []);
  assert.deepEqual(fouten(vraag({ vraag: lang(121) })), [{ wat: 'vraagLang', n: 121, max: 120 }]);
  assert.deepEqual(fouten(vraag({ antwoorden: ['a', 'b', lang(46), 'd'] })), [{ wat: 'antwoordLang', letter: 'C', n: 46, max: 40 }]);
  assert.deepEqual(fouten(vraag({ antwoorden: ['a', 'b', lang(40), 'd'] })), []);
  assert.deepEqual(fouten(vraag({ bron: lang(301) })), [{ wat: 'bronLang', n: 301, max: 300 }]);
  assert.deepEqual(fouten(vraag({ antwoorden: ['Chicago', 'New York', 'chicago', 'Boston'] })), [{ wat: 'antwoordDubbel', a: 'A', b: 'C' }]);
  assert.deepEqual(fouten(legeVraag()), [{ wat: 'vraagLeeg' }, { wat: 'antwoordLeeg', letters: ['A', 'B', 'C', 'D'] }], 'niet ook nog dubbel, en ook niet: welk is het goede?');
  assert.equal(lengte('👩‍🚀!'), [...'👩‍🚀!'].length); assert.equal(lengte('é'), 1);
  assert.equal(net('  In\u00A0welke \n stad\u200B?\u0007 '), 'In welke stad?'); assert.equal(net(null), ''); assert.equal(net('e\u0301'), 'é');
  assert.equal(isLeeg(legeVraag()), true); assert.equal(isLeeg(null), true); assert.equal(isLeeg({ ...legeVraag(), bron: 'x' }), false);
});

test('zelf typen: er staat pas een rode regel bij als je iets oversloeg, en nooit welk antwoord stil het goede is', () => {
  const tot = (vraag, ...antwoorden) => bijTypen({ ...legeVraag(), vraag, antwoorden: [...antwoorden, '', '', '', ''].slice(0, 4) }).map(f => f.wat + (f.letters || []).join(''));
  assert.equal(legeVraag().goed, 0, 'anders telt A als je vergeet te kiezen');
  assert.deepEqual([tot('Wie?'), tot('Wie?', 'a'), tot('Wie?', 'a', 'b', 'c')], [[], [], []]);
  assert.deepEqual(tot('Wie?', 'a', 'b', 'c', 'd'), ['goedOnbekend']);
  assert.deepEqual(tot('Wie?', '', 'b', '', 'd'), ['antwoordLeegAC']); assert.deepEqual(tot('', 'a'), ['vraagLeeg']);
  assert.deepEqual(tot('Wie?', 'a', 'A'), ['antwoordDubbel']);
  assert.deepEqual(tot(lang(130), lang(50)), [], 'dat zegt de teller al bij het veld zelf');
  assert.deepEqual(bijTypen(vraag({ bron: lang(301) })).map(f => f.wat), ['bronLang']);
});

test('tips: waar je nog eens naar kijkt, zonder iets tegen te houden', () => {
  const wat = o => tips(vraag(o), [78]).map(x => x.wat + (x.letter || ''));
  assert.deepEqual(wat(), []);
  assert.deepEqual(wat({ antwoorden: ['Omdat hij zijn eigen dood had gezien', 'Uit wraak', 'Voor het geld', 'Per ongeluk'] }), ['langerA']);
  assert.deepEqual(wat({ antwoorden: ['Jennifer Jason Leigh', 'Uma Thurman', 'Julia Roberts', 'Demi Moore'] }), [], 'een lange naam is niet gek');
  for (const x of ['Alle bovenstaande', 'Geen van bovenstaande', 'A en B', 'Zowel A als C, A en C', 'Antwoord B', 'All of the above', 'Alle drie', 'Geen van de vier'])
    assert.deepEqual(wat({ antwoorden: ['Alien', 'Aliens', 'Heat', x] }).filter(w => w !== 'langerD'), ['volgordeD'], x);
  for (const x of ['The Good, the Bad', 'Allebei zijn ouders', 'Een van de vier ruiters', 'A Bug’s Life', 'C-3PO en R2-D2', 'Vitamine B', 'Plan A']) {
    assert.deepEqual(wat({ antwoorden: ['Alien', 'Aliens', 'Heat', x] }).filter(w => w !== 'langerD'), [], x);
  }
  assert.deepEqual(tips(vraag({ filmId: null, film: 'Heat' }), [78]), [{ wat: 'andereFilm', film: 'Heat', filmId: null }]);
  assert.deepEqual(tips(vraag({ filmId: 949 }), [78]), [{ wat: 'andereFilm', film: '', filmId: 949 }]);
  assert.deepEqual(wat({ bron: '', niveau: null, filmId: null }), ['geenBron', 'geenNiveau', 'geenFilm']);
});

test('tips over de hele lijst: 4, 7 en 4, geen dubbele, en geen vraag die een andere verklapt', () => {
  const een = (niveau, i) => vraag({ nr: i + 1, niveau, vraag: `Vraag over iets ${i}?`, antwoorden: ['Woord' + i, 'b', 'c', 'd'] });
  const rij = niveaus => niveaus.map(een);
  const n = (a, b, c) => [...Array(a).fill('makkelijk'), ...Array(b).fill('gemiddeld'), ...Array(c).fill('moeilijk')];
  assert.deepEqual(verdeling(rij(n(4, 7, 4))), { makkelijk: 4, gemiddeld: 7, moeilijk: 4 }); assert.deepEqual(lijstTips(rij(n(4, 7, 4))), []);
  assert.deepEqual(lijstTips(rij(n(5, 6, 4))), [{ wat: 'verdeling', makkelijk: 5, gemiddeld: 6, moeilijk: 4 }]);
  assert.deepEqual(lijstTips(rij(n(2, 0, 0))), [], 'zolang ze er niet allemaal zijn, zegt de verdeling niets');
  const a = vraag({ nr: 3 }), b = vraag({ nr: 9, vraag: 'in welke stad speelt Blade Runner zich af', antwoorden: ['Tokio', 'b', 'c', 'd'] });
  assert.deepEqual(lijstTips([a, b]), [{ wat: 'zelfde', a: 3, b: 9 }]);
  const c = vraag({ nr: 4, vraag: 'Welke film maakte Ridley Scott na Alien?', antwoorden: ['Legend', 'b', 'c', 'd'] });
  assert.deepEqual(lijstTips([TWEE, c]), [{ wat: 'verklapt', a: 2, b: 4 }]);
  const d = vraag({ nr: 5, film: 'Alien', vraag: 'In welke film zit de Nostromo?', antwoorden: ['Alien', 'b', 'c', 'd'] });
  assert.deepEqual(lijstTips([d, TWEE]), [], 'een filmtitel komt vanzelf vaker voor');
});
