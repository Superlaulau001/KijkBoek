// Je filmpas (ui/pas.js, features/filmpas): wat er op de kaart staat, leeg en ingevuld, en de kleur die je koos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './hulp/browser.js';
import { kleurKeuze, pas, pasFilm, pasKleur, PAS_KLEUREN } from '../src/ui/pas.js';
import { onthoudPas } from '../src/ui/beweeg/pas.js';
import { DUUR } from '../src/ui/beweeg/stappen.js';
import { mijnKleur, uitBackup, zetKleur } from '../src/features/filmpas/logic.js';
import { store } from '../src/core/store/index.js';
import { PASKLEUR_MAX } from '../src/core/store/servervorm.js';
import { flags } from '../src/flags.js';
import { nepServer } from './hulp/nepserver.js';
import { APP_NAME } from '../src/app.config.js';

const kaal = html => html.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

test('leeg: hij zegt zacht wat er komt te staan, met een poppetje in plaats van een letter', () => {
  const html = pas({ sinds: '2026-12-31', alleenBeeld: true }); assert.match(kaal(html), /Je naam @gebruikersnaam Sinds 31 december 2026$/);
  assert.match(html, /class="pasnaam leeg"/); assert.match(html, /class="pasgnaam leeg"/); assert.match(html, /class="av m66 leeg"/); assert.doesNotMatch(html, /pascode|pasfilms/);
  assert.match(html, /<div class="pas"[^>]*aria-hidden="true"/, 'hij herhaalt alleen de velden eronder');
  assert.match(pas({ naam: '   ' }), /class="pasnaam leeg"[^>]*>Je naam</, 'alleen spaties is nog geen naam');
});

test('ingevuld: je naam, je gebruikersnaam en je letter, en niets wat je typt wordt opmaak', () => {
  const html = pas({ naam: ' Noor <b>Visser</b> ', gebruikersnaam: 'noorvisser', kleur: 4, open: false });
  assert.match(html, /class="pasnaam"[^>]*>Noor &lt;b&gt;Visser&lt;\/b&gt;</); assert.match(html, /class="pasgnaam">@noorvisser</); assert.match(html, /class="av m66 jij"/); assert.match(html, /--pas:var\(--pas-4\)/);
  assert.match(html, /role="group" aria-label="Je filmpas"/); assert.match(html, /class="pasoog" role="img" aria-label="Alleen voor vrienden"/); assert.match(pas({ open: true }), /aria-label="Te zien voor iedereen"/);
  assert.match(html, new RegExp(`class="pasmerk" role="img" aria-label="${APP_NAME}"`), 'de twee blokjes in de naam lees je niet voor');
  assert.match(pas({ naam: 'Noor', foto: 'data:image/png;base64,AAAA' }), /class="rondfoto"/); assert.doesNotMatch(pas({ naam: 'Noor', foto: 'data:image/png;base64,AAAA' }), /class="av /, 'met een foto geen letter');
});

test('een lange naam krijgt kleinere letters: de opmaak weet hoe breed hij ongeveer is', () => {
  const breed = naam => +pas({ naam }).match(/class="pasnaam[^>]*--b:([\d.]+)/)[1]; assert.ok(breed('') > 0, 'ook als er nog niets staat');
  // 234 = de ruimte naast je foto op een iPhone (390 breed); 28 en 20 = --tekst-2xl en --tekst-xl
  const maat = naam => Math.max(20, Math.min(28, 234 / breed(naam))); assert.equal(maat('Noor Visser'), 28); assert.equal(maat('Laurens Oegema'), 28);
  assert.ok(maat('Christiaan de Vries') < 28 && maat('Christiaan de Vries') > 20); assert.equal(maat('Wilhelmina van den Heuvel'), 20, 'en dan op twee regels');
});

test('open: je code en vier plekken; een lege plek is een knop met een plus', () => {
  const films = [pasFilm({ beeld: '<b class="po"></b>', naam: 'Maanpost', attr: 'data-film="eigen:1"' }), pasFilm({ naam: 'Kies een favoriete film', attr: 'data-act="kies"' }), pasFilm({ beeld: '<b class="po"></b>', naam: 'Perron "5a"' }), pasFilm()];
  const html = pas({ naam: 'Noor', code: 'KX4P-7TQM', films }); assert.match(html, /class="pas vol"/); assert.match(html, /class="pascode"><span class="vo">Jouw code <\/span>KX4P-7TQM</);
  assert.match(films[0], /^<button type="button" class="pasfilm" data-film="eigen:1" aria-label="Maanpost"><b class="po"><\/b><\/button>$/); assert.match(films[1], /aria-label="Kies een favoriete film"><svg/);
  assert.match(films[2], /^<span class="pasfilm" role="img" aria-label="Perron &quot;5a&quot;">/); assert.match(films[3], /^<span class="pasfilm" aria-hidden="true"><\/span>$/);
});

test('zeven kleuren, elk met een naam; de gekozen staat aan', () => {
  const html = kleurKeuze(3), namen = [...html.matchAll(/data-paskleur="(\d)" aria-label="([^"]+)" aria-pressed="(\w+)"/g)];
  assert.deepEqual(namen.map(m => +m[1]), [1, 2, 3, 4, 5, 6, 7]); assert.equal(new Set(namen.map(m => m[2])).size, PAS_KLEUREN); assert.deepEqual(namen.filter(m => m[3] === 'true').map(m => m[2]), ['Paars']);
  assert.match(html, /role="group" aria-label="Kleur van je pas"/); assert.match(html, /class="pasring" style="--n:2"/);
  for (const raar of [0, 8, 2.5, '3', null, undefined, NaN]) assert.equal(pasKleur(raar), 1, String(raar));
  assert.ok(PAS_KLEUREN <= PASKLEUR_MAX, 'de server neemt elke kleur aan');
});

test('je kleur blijft bewaard; een nummer dat deze versie niet kent, toont de eerste kleur en blijft staan', async () => {
  await store.init(); await store.wisselNaar('acc-1'); assert.equal(mijnKleur(), 1); await zetKleur(5); assert.equal(mijnKleur(), 5);
  await store.wisselNaar('acc-2'); assert.equal(mijnKleur(), 1, 'een ander account heeft een eigen pas'); await store.wisselNaar('acc-1'); assert.equal(mijnKleur(), 5);
  await store.prefs.set('paskleur', 12); assert.equal(mijnKleur(), 1); assert.equal(store.prefs.get('paskleur', null), 12);
  await zetKleur(99); assert.equal(store.prefs.get('paskleur', null), 1, 'wat geen kleur is, wordt nooit bewaard');
});

test('de kleur wacht op dit toestel tot de server hem kent, en gaat dan vanzelf mee', async () => {
  const server = nepServer({ user_id: 'acc-3' }), opServer = () => Object.fromEntries([...server.tabellen.voorkeuren.values()].map(r => [r.name, r.value])); await store.wisselNaar('acc-3');
  server.weiger((tabel, r) => (tabel === 'voorkeuren' && r.name === 'paskleur' && !flags.pasSync ? '23514' : null)); let stop = store.koppelSync(server);
  await zetKleur(4); await store.prefs.set('diensten', [8]); await store.syncNu();
  assert.deepEqual(opServer(), { diensten: [8] }); const s = store.status(); assert.deepEqual([s.nietVerstuurd, s.geweigerd, s.alleenHier], [0, 0, 1], 'niet geprobeerd, dus ook niet geweigerd');
  flags.pasSync = true;
  try { stop(); await store.wisselNaar('acc-3'); stop = store.koppelSync(server); await store.syncNu(); assert.deepEqual(opServer(), { diensten: [8], paskleur: 4 }); assert.equal(store.status().alleenHier, 0) }
  finally { flags.pasSync = false; stop() }
});

test('de kleur zit in je download, en komt uit een backup terug als je er hier nog geen koos', async () => {
  await store.wisselNaar('acc-4'); await uitBackup({ paskleur: 6 }); assert.equal(store.exportAll().overMij.paskleur, 6); await uitBackup({ paskleur: 2 }); assert.equal(mijnKleur(), 6, 'wat er al stond, blijft staan');
  await store.wisselNaar('acc-5'); for (const raar of [{}, { paskleur: '3' }, { paskleur: 0 }, { paskleur: 50 }, { paskleur: null }]) { await uitBackup(raar); assert.equal(store.exportAll().overMij.paskleur, null) }
});

test('openklappen gebeurt alleen als de pas er al stond en langer wordt', () => {
  assert.doesNotThrow(() => onthoudPas(null)(null)); assert.doesNotThrow(() => onthoudPas({ offsetHeight: 0 })({ offsetHeight: 300 }));
  const gelijk = { offsetHeight: 212, querySelector: () => ({ offsetTop: 166 }), querySelectorAll: () => assert.fail('er mag niets bewegen') }; onthoudPas({ offsetHeight: 212 })(gelijk);
});

test('openklappen: hij blijft eerst nog even dicht, en wat eronder staat schuift met zijn onderrand mee', () => {
  const doet = {}, { createElement, documentElement } = document, plek = top => ({ getBoundingClientRect: () => ({ left: 20, top }) });
  const el = (naam, meer) => ({ className: naam, style: {}, setAttribute() {}, append() {}, remove() {}, cloneNode: () => el('kopie'), offsetTop: 292, animate(stappen, { duration }) { doet[this.className] = { stappen, duration }; return { finished: Promise.resolve() } }, ...meer });
  document.createElement = () => el(''); document.documentElement = { ...documentElement, animate() {} };
  try {
    const titel = el('titel'), films = [1, 2, 3, 4].map(n => el('film' + n)), open = el('pas', { offsetHeight: 338, ...plek(101), querySelector: () => el('voet'), querySelectorAll: () => films });
    onthoudPas({ offsetHeight: 212, ...plek(94) })(open, [titel]);   // de stap ervóór was 7 gerold
    const van = naam => doet[naam].stappen.map(s => s.transform), dicht = DUUR.pasWacht / (DUUR.pas + DUUR.pasWacht);
    assert.deepEqual(van('pas'), ['translate(0px, -7px)', 'translate(0px, -7px)', 'translate(0px, 0px)']); assert.deepEqual(van('bw-pas'), ['translate(0px, -126px)', 'translate(0px, -126px)', 'translate(0px, 0px)']);
    assert.deepEqual(van('titel'), ['translate(0px, -133px)', 'translate(0px, -133px)', 'translate(0px, 0px)'], 'de titel begint dus waar hij in de stap ervóór stond');
    for (const naam of ['pas', 'bw-pas', 'titel']) { assert.equal(doet[naam].duration, DUUR.pas + DUUR.pasWacht); assert.deepEqual(doet[naam].stappen.map(s => s.offset), [0, dicht, 1]) }
    const komt = films.map(f => doet[f.className].stappen[1].offset * doet[f.className].duration); assert.ok(komt[0] > DUUR.pasWacht, 'de films komen als de pas al opengaat'); assert.deepEqual(komt.map(Math.round), [...komt].sort((a, b) => a - b).map(Math.round));
  } finally { Object.assign(document, { createElement, documentElement }) }
});
