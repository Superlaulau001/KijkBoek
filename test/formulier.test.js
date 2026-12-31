// Vensters waarin je iets typt of waar een melding staat (lijst, profiel, Instellingen): wat je typte blijft staan als het venster opnieuw getekend wordt, en een
// melding gaat weg zodra hij niet meer klopt.
import { mem } from './hulp/browser.js';
import { test, before, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { nepServer } from './hulp/nepserver.js';
mock.timers.enable({ apis: ['setInterval'] });   // anders houdt de klok van Start het proces open

Object.assign(globalThis, { screen: { width: 390, height: 844 }, window: globalThis, addEventListener() {}, innerWidth: 390, innerHeight: 844, CSS: { escape: s => s }, getComputedStyle: () => ({ getPropertyValue: () => '' }) });
const luister = {}, $ = s => document.querySelector(s); document.addEventListener = (soort, fn) => { (luister[soort] ||= []).push(fn) };
const paneel = {}; $('#panel').addEventListener = (soort, fn) => { (paneel[soort] ||= []).push(fn) };
$('#sheet').hidden = true; $('#poort').hidden = true; $('#ln').value = '';
globalThis.fetch = async () => { throw new TypeError('geen netwerk in een test') };
const { flags } = await import('../src/flags.js'); Object.assign(flags, { accounts: true, vrienden: true, instellingenLijst: false });   // het oude scherm van Instellingen, de noodrem; de lijst: instellingen-lijst.test.js
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js'); zetClientVoorTest({ auth: { getSession: async () => ({ data: { session: null } }) }, from: () => ({ select: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }), rpc: async wat => (['maak_profiel', 'wijzig_gebruikersnaam'].includes(wat) ? maakProfiel() : { data: [], error: null }) }); let maakProfiel = async () => ({ data: null, error: null });
const { store } = await import('../src/core/store/index.js'), { syncNow } = await import('../src/core/store/sync.js');
const { back, openSheet, registerSheetRefresh, show, topS, keepTop, closeSheet, sluit } = await import('../src/core/sheets.js'), { registerSheet } = await import('../src/core/router.js'), { dispatch, listen } = await import('../src/core/actions.js'), { onthoudTypen } = await import('../src/core/dom.js');
const { S, built } = await import('../src/core/shell.js'), { laadProfiel, vergeetProfiel } = await import('../src/core/gedeeld/profiel.js'), { bewaakVinger } = await import('../src/core/vinger.js');
await import('../src/features/lijsten/index.js'); const { eraf, vergeetConcept } = await import('../src/features/lijsten/maak-logic.js'); await import('../src/features/instellingen/index.js'); await import('../src/features/account/index.js'); await import('../src/features/mijnprofiel/index.js');
const html = () => $('#panel').innerHTML, wacht = (ms = 20) => new Promise(r => setTimeout(r, ms));
const typ = (id, value) => { const e = { type: 'input', target: { id, value, matches: () => false, closest: () => null } }; [...(paneel.input || []), ...(luister.input || [])].forEach(fn => fn(e)) };

before(async () => { await store.init(); mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: 'laura@test.invalid' })); await store.wisselNaar('acc-1') });
beforeEach(() => closeSheet());

test('een lijst hernoemen: komen er intussen titels of posters binnen, dan staat er nog wat je typte', async () => {
  const lid = crypto.randomUUID(), naam = () => store.lists.get(lid).name; await store.lists.put({ id: lid, name: 'Zomer', items: [], upd: 1 }); await store.lists.put({ id: crypto.randomUUID(), name: 'Winter', items: [], upd: 1 });
  show({ k: 'lijstNaam', lid }); assert.equal($('#ln').value, 'Zomer');
  typ('ln', 'Zomer 2026 '); keepTop(); assert.equal($('#ln').value, 'Zomer 2026 '); await wacht(450); assert.equal(naam(), 'Zomer 2026', 'bewaard terwijl je nog typt'); assert.equal($('#ln').value, 'Zomer 2026 ', 'de spatie die je net typte blijft staan');
  typ('ln', 'winter'); dispatch('lnaamKlaar'); assert.equal(topS().k, 'lijstNaam', 'die naam heb je al'); assert.equal(naam(), 'Zomer', 'en wat je onderweg typte blijft niet staan');
  typ('ln', '  '); dispatch('lnaamKlaar'); assert.equal(topS(), undefined, 'leeg: klaar, met de oude naam'); assert.equal(naam(), 'Zomer');
});

// een klein venster legt de pagina eronder opzij in een tweede vak (core/sheets.js, wissel)
const vak = () => { let in_ = []; return { style: {}, childNodes: in_, append: (...n) => { in_.push(...n) }, remove() {}, setAttribute() {}, removeAttribute() {}, classList: { add() {}, remove() {} } } };
document.createElement = vak; $('#sheet').prepend = () => {}; $('#panel').replaceChildren = () => {}; $('#panel').cloneNode = vak; $('#panel').after = () => {};

test('een lijst hernoemen en het venster wegtikken: de pagina eronder heeft meteen de nieuwe naam (keuring 29 december 2026, nummer 89)', async () => {
  const lid = crypto.randomUUID(), kop = () => $('#panel #lnaam').innerHTML; await store.lists.put({ id: lid, name: 'Lente', items: [], upd: 1 });
  for (const [naam, dicht] of [['Herfst', sluit], ['Herfstfilms', () => show({ k: 'settings' }, { fresh: true })], ['Herfstavond', closeSheet]]) {
    show({ k: 'list', lid }, { fresh: true }); show({ k: 'lijstNaam', lid, over: true }); typ('ln', naam); dicht(); assert.equal(store.lists.get(lid).name, naam); if (dicht === sluit) assert.match(kop(), /Herfst</);
  }
});

test('een naam die je al hebt en dan het venster wegtikken: de app zegt het, en de lijst heet weer zoals eerst, niet naar het stuk dat je al getypt had (nummer 82)', async () => {
  const lid = crypto.randomUUID(), naam = () => store.lists.get(lid).name, toast = $('#toast'); await store.lists.put({ id: lid, name: 'Strand', items: [], upd: 1 }); await store.lists.put({ id: crypto.randomUUID(), name: 'Kerstfilms', items: [], upd: 1 });
  show({ k: 'list', lid }, { fresh: true }); show({ k: 'lijstNaam', lid, over: true }); toast.textContent = ''; typ('ln', 'Kerst'); await wacht(450); assert.equal(naam(), 'Kerst');
  typ('ln', 'Kerstfilms'); await wacht(450); assert.equal(naam(), 'Strand'); assert.equal(toast.textContent, '', 'terwijl je typt geen melding'); sluit(); assert.equal(naam(), 'Strand'); assert.match(toast.textContent, /al een lijst met die naam/);
  toast.textContent = ''; show({ k: 'lijstNaam', lid, over: true }); sluit(); assert.equal(toast.textContent, '', 'niets getypt'); show({ k: 'lijstNaam', lid, over: true }); typ('ln', 'Str'); await wacht(450); typ('ln', ''); sluit(); assert.equal(naam(), 'Strand', 'alles weggehaald: de oude naam');
});

test('hernoemde je de lijst intussen op een ander toestel, dan zie je die naam ook hier, en krijgt hij niet de naam van hier terug als je het venster wegtikt', async () => {
  const lid = crypto.randomUUID(), naam = () => store.lists.get(lid).name, elders = async n => { await store.lists.put({ ...store.lists.get(lid), name: n, upd: Date.now() }); keepTop() }, open = () => show({ k: 'lijstNaam', lid, over: true });
  await store.lists.put({ id: lid, name: 'Vakantie', items: [], upd: 1 }); await store.lists.put({ id: crypto.randomUUID(), name: 'Klassiekers', items: [], upd: 1 }); show({ k: 'list', lid }, { fresh: true });
  open(); typ('ln', 'Vakantie 2027'); await wacht(450); assert.equal(naam(), 'Vakantie 2027'); await elders('Strand'); assert.equal($('#ln').value, 'Strand'); sluit(); assert.equal(naam(), 'Strand');
  open(); typ('ln', 'Bos'); await elders('Zee'); assert.equal($('#ln').value, 'Bos'); sluit(); assert.equal(naam(), 'Bos', 'typte je net nog iets, dan telt dat');
  open(); typ('ln', 'Klas'); await wacht(450); typ('ln', 'Klassiekers'); await elders('Duin'); sluit(); assert.equal(naam(), 'Duin', 'die naam heb je al: dan blijft de naam van je andere toestel');
});

test('een nieuwe lijst vanuit een film, maar die haalde je er weer uit: dan is hij niet toegevoegd (nummer 80)', async () => {
  const toast = $('#toast'); await store.films.put({ key: 'm5', id: 5, t: 'Proeffilm', custom: false, rating: 80, watch: false, logs: [] });
  for (const [naam, weg, melding] of [['Met', false, 'Toegevoegd aan “Met”'], ['Zonder', true, 'Lijst “Zonder” gemaakt']]) {
    show({ k: 'lmake', id: 5 }, { fresh: true }); if (weg) eraf(topS(), 5); typ('ln', naam); $('#ln').value = naam; dispatch('lsave'); assert.equal(toast.textContent, melding); assert.deepEqual([topS().k, topS().id], ['lpick', 5]); closeSheet();
  }
});

test('twee tikken vlak na elkaar op een film: alleen die film erbij, en niet ook wat er daarna op die plek staat (nummer 90)', async () => {
  const oren = [], tik = id => oren[0]({ detail: 1, clientX: 120, clientY: 400, target: { closest: () => ({ tagName: 'BUTTON', dataset: { lerbij: String(id) } }) } }); listen({ addEventListener: (soort, fn) => oren.push(fn) });
  vergeetConcept(); show({ k: 'lmake' }, { fresh: true }); const erin = () => topS().m.items.map(it => it.id); tik(11); tik(12); assert.deepEqual(erin(), [11]); await wacht(520); tik(12); assert.deepEqual(erin(), [11, 12]); vergeetConcept();
});

test('Instellingen: de technische regel over het scherm staat er alleen tijdens het testen (flags.meten)', () => {
  const was = flags.meten, regel = />Scherm</; flags.meten = true; show({ k: 'settings' }); assert.match(html(), regel); closeSheet();
  flags.meten = false; show({ k: 'settings' }); assert.doesNotMatch(html(), regel); assert.match(html(), />Opslag</); flags.meten = was;
});

test('een nieuwe lijst: ook dan blijft de naam staan, en ga je weg zonder hem te maken, dan staat hij er nog', () => {
  show({ k: 'lmake' }); typ('ln', 'Met opa & oma'); keepTop(); assert.equal($('#ln').value, 'Met opa & oma'); closeSheet();
  $('#ln').value = ''; show({ k: 'lmake' }); assert.equal($('#ln').value, 'Met opa & oma');
  typ('ln', 'Regel een\nregel twee'); assert.equal($('#ln').value, 'Regel een regel twee'); dispatch('lsave'); assert.ok(store.lists.all().some(l => l.name === 'Regel een regel twee'), 'geplakte regels worden één naam');
  $('#ln').value = ''; show({ k: 'lmake' }); assert.equal($('#ln').value, '', 'gemaakt: de volgende begint leeg');
});

test('profiel maken: "al bezet" gaat weg zodra je een andere naam typt, ook als het venster daarna opnieuw getekend wordt', () => {
  show({ k: 'profielMaken', naam: 'film_fan', fout: 'bezet' }); assert.match(html(), /id="pf-fout" role="alert">\S/);
  $('#pf-fout').hidden = false; $('#pf-fout').textContent = 'Al bezet'; typ('pf-gebruikersnaam', 'film_fan2');
  assert.deepEqual([$('#pf-fout').hidden, $('#pf-fout').textContent], [true, '']); keepTop(); assert.match(html(), /id="pf-fout" role="alert" hidden><\/p>/); assert.match(html(), /film_fan2/);
});

test('profiel maken en meteen terug: is het gelukt, dan vraagt de pagina eronder er niet meer om; en niet gelukt hoor je ook', async () => {
  let ververst = 0; registerSheet('proefpagina', () => openSheet('<h1>Quiz</h1>')); registerSheetRefresh('proefpagina', () => { ververst++ });
  $('#pf-gebruikersnaam').value = 'laura'; $('#pf-weergavenaam').value = 'Laura'; const toast = $('#toast');
  for (const [antwoord, keer, melding] of [[{ data: { gebruikersnaam: 'laura', weergavenaam: 'Laura', openbaar: true, code: 'abcdefgh' }, error: null }, 1, ''], [{ data: null, error: { code: 'P0001', message: 'naam-bezet' } }, 0, 'bezet']]) {
    let klaar; maakProfiel = () => new Promise(r => { klaar = () => r(antwoord) }); ververst = 0; toast.textContent = '';
    show({ k: 'proefpagina' }, { fresh: true }); show({ k: 'profielMaken' }); dispatch('profielOpslaan'); await wacht(); back(); assert.equal(topS().k, 'proefpagina'); ververst = 0;
    built.profiel = S.ver; klaar(); await wacht(); assert.equal(ververst, keer); assert.ok(melding ? toast.textContent.includes(melding) : !toast.textContent, toast.textContent);
    assert.equal(built.profiel === S.ver, !keer, 'je naam staat bovenaan de tab Profiel: die moet dan opnieuw');
  }
});

test('je naam wijzigen en teruggaan voor het antwoord er is: in Instellingen staat daarna de nieuwe naam', async () => {
  let klaar; maakProfiel = () => new Promise(r => { klaar = () => r({ data: { gebruikersnaam: 'laura_nieuw', weergavenaam: 'Laura', openbaar: true, code: 'abcdefgh' }, error: null }) });
  $('#pf-gebruikersnaam').value = 'laura_nieuw'; show({ k: 'settings' }); assert.match(html(), /@laura</); show({ k: 'profielBewerken' }); dispatch('profielOpslaan'); await wacht();
  back(); assert.equal(topS().k, 'settings'); assert.match(html(), /@laura</); klaar(); await wacht(); assert.match(html(), /@laura_nieuw</); assert.equal(built.profiel, -1);
});

test('je profiel op een ander toestel veranderd: Instellingen en het formulier volgen, maar niet over wat je net typte heen', async t => {
  const server = { gebruikersnaam: 'laura', weergavenaam: 'Laura', bio: 'Oud', openbaar: true, code: 'abcdefgh' }, gestuurd = [], echt = Date.now; let extra = 0; t.mock.method(Date, 'now', () => echt() + extra);
  const enkel = data => ({ maybeSingle: async () => ({ data, error: null }) });
  zetClientVoorTest({ from: () => ({ select: () => enkel({ ...server }), update: w => { gestuurd.push(w); Object.assign(server, w); return { eq: () => ({ select: () => enkel({ ...server }) }) } } }), rpc: async () => ({ data: null, error: { code: 'P0001', message: 'naam-te-vroeg' } }) });
  extra += 60e3; show({ k: 'settings' }); await wacht(); assert.match(html(), /@laura</); assert.match(html(), /data-openbaar="1" aria-pressed="true"/);
  closeSheet(); Object.assign(server, { openbaar: false, code: 'zzzz2222' }); extra += 60e3; show({ k: 'settings' }); await wacht(); assert.match(html(), /data-openbaar="0" aria-pressed="true"/); assert.match(html(), /ZZZZ-2222/);
  // het formulier staat al open als blijkt dat je naam op je laptop anders werd; intussen typte je aan je bio
  const velden = { gebruikersnaam: $('#pf-gebruikersnaam'), weergavenaam: $('#pf-weergavenaam'), bio: $('#pf-bio') }; velden.gebruikersnaam.value = 'laura'; velden.weergavenaam.value = 'Laura'; velden.bio.value = 'Oud';
  Object.assign(server, { weergavenaam: 'Laura de Vries', bio: 'Van de laptop' }); extra += 60e3; show({ k: 'profielBewerken' }); velden.bio.value = 'Nieuw'; typ('pf-bio', 'Nieuw'); await wacht();
  assert.deepEqual([velden.weergavenaam.value, velden.bio.value], ['Laura de Vries', 'Nieuw']);
  // de naam bezet of te vroeg: de rest staat er wel, en gaat bij nog eens proberen niet opnieuw mee
  velden.gebruikersnaam.value = 'laura_2'; typ('pf-gebruikersnaam', 'laura_2'); dispatch('profielOpslaan'); await wacht();
  assert.deepEqual(gestuurd, [{ bio: 'Nieuw' }]); assert.match(html(), /pas gewijzigd.*De rest is wel opgeslagen/); dispatch('profielOpslaan'); await wacht();
  assert.equal(gestuurd.length, 1); assert.match(html(), /pas gewijzigd/); assert.doesNotMatch(html(), /De rest is wel opgeslagen/);
});

test('lukte alleen je gebruikersnaam niet, dan blijft wat je intussen op je laptop veranderde ook staan als je nog eens opslaat', async t => {
  const server = { gebruikersnaam: 'laura', weergavenaam: 'Laura', bio: 'Oud', openbaar: true, code: 'abcdefgh' }, gestuurd = [], echt = Date.now; let extra = 120e3; t.mock.method(Date, 'now', () => echt() + extra);
  const enkel = data => ({ maybeSingle: async () => ({ data, error: null }) }), vak = v => $('#pf-' + v), stuurt = () => gestuurd.splice(0);
  zetClientVoorTest({ from: () => ({ select: () => enkel({ ...server }), update: w => { gestuurd.push(w); Object.assign(server, w); return { eq: () => ({ select: () => enkel({ ...server }) }) } } }),
    rpc: async (wat, a) => (a.nieuw === 'sam' ? { data: null, error: { code: 'P0001', message: 'naam-bezet' } } : { data: Object.assign(server, { gebruikersnaam: a.nieuw }), error: null }) });
  /** Wat er in de vakken staat zodra het venster opnieuw getekend is, zoals in een browser. */
  const getekend = () => { for (const v of ['gebruikersnaam', 'weergavenaam']) vak(v).value = new RegExp(`id="pf-${v}"[^>]*? value="([^"]*)"`).exec(html())[1]; vak('bio').value = /<textarea[^>]*>([^<]*)</.exec(html())[1] };
  await laadProfiel(); show({ k: 'profielBewerken' }); getekend(); assert.equal(vak('bio').value, 'Oud'); for (const [v, w] of [['weergavenaam', 'Laura V'], ['gebruikersnaam', 'sam']]) { vak(v).value = w; typ('pf-' + v, w) }
  server.bio = 'Van de laptop'; dispatch('profielOpslaan'); await wacht(); getekend(); assert.deepEqual(stuurt(), [{ weergavenaam: 'Laura V' }]); assert.match(html(), /De rest is wel opgeslagen/);
  assert.deepEqual([vak('gebruikersnaam').value, vak('weergavenaam').value, vak('bio').value], ['sam', 'Laura V', 'Van de laptop'], 'wat je typte staat er nog, en waar je niet aan kwam volgt je profiel');
  vak('gebruikersnaam').value = 'laura_v'; typ('pf-gebruikersnaam', 'laura_v'); dispatch('profielOpslaan'); await wacht(); assert.deepEqual(stuurt(), []); assert.deepEqual([server.gebruikersnaam, server.bio, topS()], ['laura_v', 'Van de laptop', undefined]);
  // je profiel komt net binnen terwijl je vinger al op 'Opslaan' ligt: het formulier is dan nog niet bijgewerkt
  show({ k: 'profielBewerken' }); getekend(); vak('weergavenaam').value = 'Laura Vis'; typ('pf-weergavenaam', 'Laura Vis'); server.bio = 'Nog nieuwer'; bewaakVinger(); luister.pointerdown.at(-1)(); await laadProfiel();
  assert.equal(vak('bio').value, 'Van de laptop'); dispatch('profielOpslaan'); luister.click.at(-1)(); await wacht(); assert.deepEqual(stuurt(), [{ weergavenaam: 'Laura Vis' }]); assert.equal(server.bio, 'Nog nieuwer');
});

test('Profiel bewerken zonder internet: de app zegt dat, en laat geen leeg formulier zien. Daarna staat alles er', async () => {
  const { vergeetMijnProfiel } = await import('../src/features/mijnprofiel/logic.js'), LAURA = { gebruikersnaam: 'laura', weergavenaam: 'Laura', bio: 'Oud', openbaar: true, code: 'abcdefgh' }; let antwoord;
  zetClientVoorTest({ from: () => ({ select: () => ({ maybeSingle: () => antwoord() }) }) }); const formulier = () => /id="pf-gebruikersnaam"[^>]*? value="([^"]*)"/.exec(html())?.[1], warn = console.warn; console.warn = () => {};
  try {
    vergeetProfiel(); vergeetMijnProfiel(); antwoord = async () => { throw new TypeError('Load failed') }; show({ k: 'profielBewerken' }); assert.match(html(), /Profiel laden/); assert.equal(formulier(), undefined); assert.doesNotMatch(html(), /profielOpslaan/);
    await wacht(); assert.match(html(), /data-act="profielOpnieuw"/); assert.equal(formulier(), undefined, 'mislukt: geen lege vakken');
    let los; antwoord = () => new Promise(r => { los = () => r({ data: LAURA, error: null }) }); dispatch('profielOpnieuw'); await wacht(); assert.match(html(), /Profiel laden/); los(); await wacht(); assert.equal(formulier(), 'laura'); assert.match(html(), /data-act="profielOpslaan"/);
    // een ander scherm haalde je profiel intussen op
    closeSheet(); vergeetProfiel(); vergeetMijnProfiel(); antwoord = async () => { throw new TypeError('Load failed') }; show({ k: 'profielBewerken' }); await wacht(); antwoord = async () => ({ data: LAURA, error: null }); await laadProfiel(); assert.equal(formulier(), 'laura');
  } finally { console.warn = warn }
});

test('Instellingen: is wat wachtte verstuurd, dan staat dat er ook, en is de waarschuwing bij Uitloggen weg', async () => {
  const server = nepServer({ user_id: 'acc-1' }), stop = store.koppelSync(server); await syncNow(); server.zetOffline(true);
  await store.films.put({ key: 'm7', id: 7, t: 'Film 7', custom: false, rating: 80, watch: false, logs: [{ d: '2026-01-01', r: 80, rev: '', at: 1 }] }); await syncNow().catch(() => {});
  try {
    show({ k: 'settings', uitWaarschuwing: 2 }); assert.match(html(), /2 wijzigingen wachten/); assert.match(html(), /Toch uitloggen/);
    const ver = S.ver; server.zetOffline(false); await syncNow(); await wacht();
    assert.match(html(), /Alles bijgewerkt/); assert.doesNotMatch(html(), /Toch uitloggen|wijziging/); assert.equal(S.ver, ver, 'je films veranderden niet: de andere schermen blijven zoals ze zijn');
    // daarna iets nieuws zonder internet: uitloggen vraagt het weer gewoon opnieuw
    server.zetOffline(true); await store.prefs.set('diensten', [8]); await syncNow().catch(() => {}); keepTop(); assert.match(html(), /1 wijziging wacht/); assert.doesNotMatch(html(), /Toch uitloggen/);
  } finally { await stop() }
});

test('een venster van een andere maat: wat je typte en de cursor blijven, ook in een veld dat het venster zelf niet onthoudt', () => {
  const veld = (id, defaultValue, value = defaultValue) => ({ id, defaultValue, value, selectionStart: 0, selectionEnd: 0, focus() { document.activeElement = this }, setSelectionRange(a, b) { Object.assign(this, { selectionStart: a, selectionEnd: b }) } });
  let velden = [veld('ln', '', 'Met opa'), veld('dt', '2026-01-01'), veld('', 'zonder id', 'x')]; const el = { querySelectorAll: () => velden, querySelector: s => velden.find(v => '#' + v.id === s) || null };
  velden[0].focus(); velden[0].setSelectionRange(3, 5); let terug = onthoudTypen(el);
  velden = [veld('ln', ''), veld('dt', '2026-05-05')]; terug();
  assert.deepEqual([velden[0].value, velden[0].selectionStart, velden[0].selectionEnd, document.activeElement === velden[0]], ['Met opa', 3, 5, true]); assert.equal(velden[1].value, '2026-05-05', 'niet in getypt: gewoon wat er nu hoort te staan');
  terug = onthoudTypen(el); velden = [veld('dt', '')]; document.activeElement = null; terug(); assert.equal(document.activeElement, null, 'het veld is er niet meer');
});
