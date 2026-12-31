// Fase 2, blok S1: je profiel. Naamregels (core/gedeeld/naam.js), de serverlaag (core/gedeeld/profiel.js) met een
// nep-Supabase, en de logica achter de schermen (features/mijnprofiel/logic.js). Geen netwerk.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }
};
mem.set('kb-account', JSON.stringify({ id: 'acc-a', email: 'a@test.invalid' }));

const { flags } = await import('../src/flags.js');
flags.accounts = true;
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
const naam = await import('../src/core/gedeeld/naam.js');
const P = await import('../src/core/gedeeld/profiel.js');
const L = await import('../src/features/mijnprofiel/logic.js');

// ---------- nep-Supabase: één profiel per account, zoals de server (migratie 7/8) ----------
const serverFout = message => ({ data: null, error: { code: 'P0001', message } });
function nepClient() {
  const db = { profiel: null, bezet: new Set(['film_fan']), aanroepen: [] };
  const c = {
    db,
    rpc: async (naam, args) => {
      db.aanroepen.push(naam);
      if (naam === 'gebruikersnaam_vrij') return { data: db.bezet.has(args.naam) ? 'naam-bezet' : args.naam.startsWith('admin') ? 'naam-niet-toegestaan' : 'ok', error: null };
      if (naam === 'maak_profiel') {
        if (db.profiel) return serverFout('al-profiel');
        if (db.bezet.has(args.gebruikersnaam)) return serverFout('naam-bezet');
        db.profiel = { gebruikersnaam: args.gebruikersnaam, weergavenaam: args.weergavenaam, bio: null, openbaar: true, code: 'abcdefgh' };
        return { data: { ...db.profiel }, error: null };
      }
      if (naam === 'wijzig_gebruikersnaam') { if (db.bezet.has(args.nieuw)) return serverFout('naam-bezet'); db.profiel.gebruikersnaam = args.nieuw; return { data: { ...db.profiel }, error: null } }
      if (naam === 'nieuwe_code') { db.profiel.code = 'stuvwxyz'; return { data: 'stuvwxyz', error: null } }
      return { data: null, error: { code: 'PGRST202', message: 'bestaat niet' } };
    },
    from: () => ({
      select: () => ({ maybeSingle: async () => ({ data: db.profiel ? { ...db.profiel } : null, error: null }) }),
      update: wijziging => ({ eq: () => ({ select: () => ({ maybeSingle: async () => {
        db.aanroepen.push('update:' + Object.keys(wijziging).sort().join(','));
        if (!db.profiel) return { data: null, error: null };
        if (/kanker/i.test(wijziging.weergavenaam || '')) return serverFout('weergavenaam');
        Object.assign(db.profiel, wijziging); return { data: { ...db.profiel }, error: null };
      } }) }) })
    })
  };
  return c;
}

const rust = (ms = 5) => new Promise(r => setTimeout(r, ms));

test('naamregels: zoals de server ze opslaat en controleert', () => {
  assert.equal(naam.normaliseerNaam('  @Film_Fan '), 'film_fan');
  assert.ok(naam.naamVormGoed('Film_Fan'));
  for (const fout of ['ab', 'film fan', 'filmfan!', 'a'.repeat(21), '']) assert.ok(!naam.naamVormGoed(fout), fout);
  assert.ok(naam.weergaveGoed(' Anna ')); assert.ok(!naam.weergaveGoed('   ')); assert.ok(!naam.weergaveGoed('x'.repeat(41)));
  assert.equal(naam.toonCode('abcdefgh'), 'ABCD-EFGH');
  assert.equal(naam.leesCode(' abcd-EFGH '), 'abcdefgh'); for (const c of ['ABCDEFGH', 'abcd efgh', 'ABCD–EFGH', 'a-b-c-d-e-f-g-h']) assert.equal(naam.leesCode(c), 'abcdefgh', c);
});

test('plakt iemand het hele bericht van "Code delen", dan halen we de code eruit (keuring 29 december 2026, nummer 9)', async () => {
  for (const taal of ['nl', 'en']) {
    const { deelTekst } = (await import(`../src/features/mijnprofiel/${taal}.json`, { with: { type: 'json' } })).default, bericht = deelTekst.replace('{app}', 'Fillem').replace('{code}', naam.toonCode('k7mqx2pd'));
    assert.match(bericht, /K7MQ-X2PD/); for (const s of [bericht, `Hoi!\n${bericht}\nTot zo`, `"${bericht}"`]) assert.equal(naam.leesCode(s), 'k7mqx2pd', s);
  }
  assert.notEqual(naam.leesCode('Voeg me toe in Fillem! Mijn code volgt nog.').length, 8, 'geen code in het bericht: dan is het ook geen code');
  assert.notEqual(naam.leesCode('bel 0612-345678 of 1234-56789').length, 8);
});

test('profielFout: vaste soorten van de server, ontbrekende tabel = niet-beschikbaar', () => {
  assert.equal(P.profielFout({ code: 'P0001', message: 'naam-bezet' }), 'naam-bezet');
  assert.equal(P.profielFout({ code: 'P0001', message: 'iets anders' }, () => 'server'), 'server');
  assert.equal(P.profielFout({ code: 'PGRST205', message: 'Could not find the table' }), 'niet-beschikbaar');
  assert.equal(P.profielFout({ code: 'PGRST202' }), 'niet-beschikbaar');
});

test('profiel maken, wijzigen en een nieuwe code', async () => {
  const c = nepClient(); zetClientVoorTest(c); P.vergeetProfiel();
  assert.equal(P.bekendProfiel(), undefined, 'nog niet opgehaald');
  assert.deepEqual(await P.laadProfiel(), { ok: true, profiel: null });
  assert.equal(P.bekendProfiel(), null, 'opgehaald: geen profiel');
  assert.deepEqual(await P.maakProfiel(' @Film_Fan ', 'Anna'), { fout: 'naam-bezet' }, 'naam van een ander');
  const r = await P.maakProfiel('Kijker_1', '  Anna ');
  assert.equal(r.profiel.gebruikersnaam, 'kijker_1'); assert.equal(r.profiel.weergavenaam, 'Anna');
  assert.equal(P.bekendProfiel().gebruikersnaam, 'kijker_1');
  assert.deepEqual(await P.maakProfiel('nog_een', 'X'), { fout: 'al-profiel' });
  assert.equal((await P.zetProfiel({ openbaar: false, code: 'hack', gebruikersnaam: 'x' })).profiel.openbaar, false);
  assert.ok(c.db.aanroepen.includes('update:openbaar'), 'alleen toegestane velden rechtstreeks');
  assert.deepEqual(await P.zetProfiel({ weergavenaam: 'Kanker' }), { fout: 'weergavenaam' });
  assert.deepEqual(await P.nieuweCode(), { ok: true, code: 'stuvwxyz' });
  assert.equal(P.bekendProfiel().code, 'stuvwxyz', 'het geheugen kent de nieuwe code');
});

test('het geheugen hoort bij het account: na wisselen weer onbekend', async () => {
  zetClientVoorTest(nepClient()); P.vergeetProfiel();
  await P.laadProfiel();
  assert.equal(P.bekendProfiel(), null);
  mem.set('kb-account', JSON.stringify({ id: 'acc-b' }));
  assert.equal(P.bekendProfiel(), undefined, 'ander account: niet het profiel van A tonen');
  mem.set('kb-account', JSON.stringify({ id: 'acc-a' }));
});

test('downloaden (AVG): geen tabellen op de server = geen profiel en geen vrienden, geen fout', async () => {
  const bron = { client: { from: () => ({ select: () => ({ maybeSingle: async () => ({ data: null, error: { code: 'PGRST205' } }) }) }),
    rpc: async () => ({ data: null, error: { code: 'PGRST202' } }) } };
  assert.deepEqual(await P.mijnSocialeGegevens(bron), { ok: true, profiel: null, vrienden: [], geblokkeerd: [], berichten: [], meldingen: [], moderatie: null, groepen: [], quiz: null });
  const offline = { client: { from: () => { throw new TypeError('Load failed') }, rpc: async () => { throw new TypeError('Load failed') } }, foutSoort: () => 'offline' };
  assert.deepEqual(await P.mijnSocialeGegevens(offline), { fout: 'offline' });
});

test('downloaden (AVG): ook je oude gebruikersnaam, en hoe iemand heette toen je hem blokkeerde', async () => {
  const S1 = '2026-12-30T10:00:00.123456+00:00', S2 = '2026-12-31T10:00:00+00:00', mens = (n, w, sinds) => ({ gebruikersnaam: n, weergavenaam: w, sinds }), toen = (n, w) => ({ naam_toen: n, weergavenaam_toen: w });
  const rijen = [{ created_at: S1, ...toen('els', 'Els de Vries') }, { created_at: S2, ...toen('pim', 'Pim') }]; let kolommen = true;
  const lees = (tabel, welke) => (!kolommen && /oude_naam|naam_toen/.test(welke) ? { data: null, error: { code: '42703', message: 'column does not exist' } } : { data: tabel === 'blokkades' ? rijen : /oude_naam/.test(welke) ? { oude_naam: 'anna_oud' } : { gebruikersnaam: 'anna_k' }, error: null });
  const bron = { client: { from: tabel => ({ select: welke => Object.assign(Promise.resolve(lees(tabel, welke)), { maybeSingle: async () => lees(tabel, welke) }) }),
    rpc: async wat => (wat === 'geblokkeerden' ? { data: [mens('pim', 'Pim', S2), mens('nieuwe_els', 'N.', S1)], error: null } : { data: null, error: { code: 'PGRST202' } }) } };
  let g = await P.mijnSocialeGegevens(bron); assert.deepEqual(g.profiel, { gebruikersnaam: 'anna_k', oude_naam: 'anna_oud' });
  assert.deepEqual(g.geblokkeerd, [{ ...mens('pim', 'Pim', S2), ...toen('pim', 'Pim') }, { ...mens('nieuwe_els', 'N.', S1), ...toen('els', 'Els de Vries') }]); assert.deepEqual(P.bekendProfiel(), { gebruikersnaam: 'anna_k' }, 'alleen voor de download');
  kolommen = false; g = await P.mijnSocialeGegevens(bron); assert.deepEqual([g.fout, g.profiel, g.geblokkeerd.length], [undefined, { gebruikersnaam: 'anna_k' }, 2], 'een server die dit nog niet bewaart');
});

test('mijnprofiel: aan met een account, als vrienden of de filmpas aan staat', () => {
  const pas = flags.filmpas; flags.filmpas = false;
  flags.vrienden = false; assert.equal(L.aan(), false);
  flags.vrienden = true; assert.equal(L.aan(), true);
  flags.vrienden = false; flags.filmpas = true; assert.equal(L.aan(), true, 'op je filmpas staan je naam en je gebruikersnaam: die horen bij je profiel');
  mem.delete('kb-account'); assert.equal(L.aan(), false);
  mem.set('kb-account', JSON.stringify({ id: 'acc-a' })); flags.filmpas = pas;
});

test('mijnprofiel: naam controleren tijdens het typen (alleen het laatste antwoord telt)', async () => {
  const c = nepClient(); zetClientVoorTest(c);
  const gezien = [];
  L.controleerNaam('', s => gezien.push(s));
  L.controleerNaam('ab', s => gezien.push(s));
  L.controleerNaam('film_fa', s => gezien.push(s), { wacht: 5 });
  L.controleerNaam('film_fan', s => gezien.push(s), { wacht: 5 });
  await new Promise(r => setTimeout(r, 40));
  assert.deepEqual(gezien, ['', 'naam-vorm', 'bezig', 'bezig', 'naam-bezet']);
  assert.equal(c.db.aanroepen.filter(a => a === 'gebruikersnaam_vrij').length, 1, 'één vraag naar de server, niet per letter');
});

test('mijnprofiel: maken en bewaren controleren eerst zelf', async () => {
  const c = nepClient(); zetClientVoorTest(c); P.vergeetProfiel();
  assert.deepEqual(await L.maak({ gebruikersnaam: 'a b', weergavenaam: 'Anna' }), { fout: 'naam-vorm' });
  assert.deepEqual(await L.maak({ gebruikersnaam: 'anna_k', weergavenaam: '  ' }), { fout: 'weergavenaam' });
  assert.equal(c.db.aanroepen.length, 0, 'niets naar de server bij een fout die de app zelf ziet');
  assert.ok((await L.maak({ gebruikersnaam: 'anna_k', weergavenaam: 'Anna' })).ok);
  assert.deepEqual(await L.bewaar({ gebruikersnaam: 'anna_k', weergavenaam: 'Anna', bio: '' }), { ok: true });
  assert.ok(!c.db.aanroepen.some(a => a.startsWith('update') || a === 'wijzig_gebruikersnaam'), 'niets veranderd = niets versturen');
  assert.ok((await L.bewaar({ gebruikersnaam: 'Anna_K2', weergavenaam: 'Anna', bio: ' Ik kijk graag ' })).ok);
  assert.ok(c.db.aanroepen.includes('wijzig_gebruikersnaam'));
  assert.equal(P.bekendProfiel().bio, 'Ik kijk graag');
  assert.equal(L.mijnCode(), 'ABCD-EFGH');
});

test('mijnprofiel: op een ander toestel al gemaakt? Dan heb je hem gewoon, en hoor je dat (hij heet niet zoals je nu invulde)', async () => {
  const c = nepClient(); zetClientVoorTest(c); P.vergeetProfiel(); await P.laadProfiel(); assert.equal(P.bekendProfiel(), null);
  c.db.profiel = { gebruikersnaam: 'anna_k', weergavenaam: 'Anna', bio: null, openbaar: true, code: 'abcdefgh' };
  assert.deepEqual(await L.maak({ gebruikersnaam: 'anna_2', weergavenaam: 'Anna' }), { ok: true, al: true }); assert.equal(P.bekendProfiel().gebruikersnaam, 'anna_k');
});

test('mijnprofiel: je code delen haalt het profiel zo nodig eerst op, en geeft anders de fout', async () => {
  const c = nepClient(); zetClientVoorTest(c); P.vergeetProfiel();
  assert.deepEqual(await L.haalCode(), { fout: 'geen-profiel' });
  c.db.profiel = { gebruikersnaam: 'anna_k', weergavenaam: 'Anna', bio: null, openbaar: true, code: 'abcdefgh' }; P.vergeetProfiel();
  assert.deepEqual(await L.haalCode(), { code: 'ABCD-EFGH' });
  zetClientVoorTest({ from: () => { throw new TypeError('Load failed') } }); P.vergeetProfiel(); assert.ok((await L.haalCode()).fout);
});

test('mijnprofiel: snel openbaar en weer alleen vrienden: de laatste tik geldt, ook als de eerste traag is', async () => {
  const c = nepClient(); zetClientVoorTest(c); P.vergeetProfiel(); await L.maak({ gebruikersnaam: 'anna_k', weergavenaam: 'Anna' });
  const echt = c.from; let keer = 0;
  c.from = () => { const f = echt(); return { ...f, update: w => ({ eq: () => ({ select: () => ({ maybeSingle: async () => { if (keer++ === 0) await new Promise(r => setTimeout(r, 15)); return f.update(w).eq().select().maybeSingle() } }) }) }) } };
  const uit = await Promise.all([L.zetOpenbaar(true), L.zetOpenbaar(false)]);
  assert.ok(uit.every(r => r.ok)); assert.equal(c.db.profiel.openbaar, false); assert.equal(P.bekendProfiel().openbaar, false);
});

/** Een profiel dat er al is, zoals dit toestel het kent. */
async function metProfiel(uit = {}) {
  const c = nepClient(); c.db.profiel = { gebruikersnaam: 'anna_k', weergavenaam: 'Anna', bio: 'Oud', openbaar: true, code: 'abcdefgh', ...uit }; zetClientVoorTest(c); P.vergeetProfiel(); await P.laadProfiel(); return c;
}
test('bewerken: alleen wat jij veranderde gaat mee; wat je op een ander toestel aanpaste blijft', async () => {
  let c = await metProfiel(), begin = L.beginVan(P.bekendProfiel());
  c.db.profiel.weergavenaam = 'Anna de Vries';   // op je laptop
  assert.ok((await L.bewaar({ gebruikersnaam: 'anna_k', weergavenaam: 'Anna', bio: 'Nieuw' }, begin)).ok);
  assert.deepEqual([c.db.profiel.weergavenaam, c.db.profiel.bio], ['Anna de Vries', 'Nieuw']); assert.equal(P.bekendProfiel().weergavenaam, 'Anna de Vries', 'en dit toestel weet het nu ook');
  c = await metProfiel(); begin = L.beginVan(P.bekendProfiel()); c.db.profiel.bio = 'Van je laptop';
  assert.ok((await L.bewaar({ gebruikersnaam: 'anna_k', weergavenaam: 'Ans', bio: 'Oud' }, begin)).ok); assert.deepEqual([c.db.profiel.weergavenaam, c.db.profiel.bio], ['Ans', 'Van je laptop']);
  c = await metProfiel(); begin = L.beginVan(P.bekendProfiel()); assert.ok((await L.bewaar({ gebruikersnaam: 'anna_k', weergavenaam: 'Anna', bio: ' ' }, begin)).ok); assert.equal(c.db.profiel.bio, null, 'leegmaken is ook veranderen');
});

test('bewerken: wordt je naam geweigerd, dan is je gebruikersnaam ook niet veranderd (terug kan pas na 30 dagen)', async () => {
  let c = await metProfiel();
  assert.deepEqual(await L.bewaar({ gebruikersnaam: 'anna_2', weergavenaam: 'Kanker', bio: 'Oud' }), { fout: 'weergavenaam' });
  assert.equal(c.db.profiel.gebruikersnaam, 'anna_k'); assert.ok(!c.db.aanroepen.includes('wijzig_gebruikersnaam'));
  // andersom: de rest staat dan wel op de server, en dat zeggen we erbij
  assert.deepEqual(await L.bewaar({ gebruikersnaam: 'film_fan', weergavenaam: 'Ans', bio: 'Oud' }), { fout: 'naam-bezet', deels: true }); assert.equal(c.db.profiel.weergavenaam, 'Ans');
  assert.deepEqual(await L.bewaar({ gebruikersnaam: 'film_fan', weergavenaam: 'Ans', bio: 'Oud' }), { fout: 'naam-bezet' }, 'alleen de gebruikersnaam: dan is er geen rest');
});

test('op een ander toestel veranderd: je ziet het zodra je Instellingen opent, en anders als je even weg was', async t => {
  const c = await metProfiel(), echt = Date.now; let extra = 0, n = 0; t.mock.method(Date, 'now', () => echt() + extra); P.opProfiel(() => n++);
  Object.assign(c.db.profiel, { openbaar: false, code: 'stuvwxyz' });
  L.ververs(); await rust(); assert.equal(P.bekendProfiel().openbaar, true, 'net opgehaald: niet meteen nog eens');
  extra = L.VERS_MS + 1; L.ververs(); await rust(); assert.deepEqual([P.bekendProfiel().openbaar, L.mijnCode(), n], [false, 'STUV-WXYZ', 1]);
  c.from = () => { throw new TypeError('Load failed') }; extra *= 3; L.ververs(); await rust(); assert.equal(P.bekendProfiel().openbaar, false, 'lukt het niet, dan blijft staan wat we wisten'); assert.equal(L.profielStand().stand, 'ok');
});

test('zonder internet weet de app nog hoe je heet: 30 dagen vanaf de laatste keer dat je profiel binnenkwam, ook als je naam al die tijd hetzelfde bleef', async t => {
  const c = await metProfiel(), echt = Date.now; let dag = 0; t.mock.method(Date, 'now', () => echt() + dag * 864e5);
  for (dag = 0; dag < 30; dag += 5) await P.laadProfiel(); dag = 31; P.vergeetProfiel(); assert.deepEqual([P.mijnWeergavenaam(), P.isMijnNaam('anna_k')], ['Anna', true]);
  dag = 56; assert.deepEqual([P.mijnWeergavenaam(), P.isMijnNaam('anna_k')], ['', false], 'langer dan 30 dagen niet geweest');
  dag = 57; c.db.profiel = null; await P.laadProfiel(); P.vergeetProfiel(); assert.equal(P.mijnWeergavenaam(), '');
});

test('je code delen: eerst kijken of hij nog klopt, maar niet eindeloos', async t => {
  const c = await metProfiel(), echt = Date.now; let extra = 0; t.mock.method(Date, 'now', () => echt() + extra);
  c.db.profiel.code = 'stuvwxyz'; extra = L.VERS_MS + 1; assert.deepEqual(await L.haalCode(), { code: 'STUV-WXYZ' }, 'op je andere toestel maakte je een nieuwe');
  extra *= 3; const was = c.from; c.from = () => ({ select: () => ({ maybeSingle: () => new Promise(() => {}) }) }); L.CODE.wachtMs = 20; assert.deepEqual(await L.haalCode(), { code: 'STUV-WXYZ' }, 'antwoordt de server niet, dan de code die we kennen'); c.from = was;
});

test('je code delen terwijl Instellingen je profiel net ophaalt: even op dat antwoord wachten, dus niet de oude code', async t => {
  const c = await metProfiel(), echt = Date.now; let extra = L.VERS_MS + 1, los, vragen = 0; t.mock.method(Date, 'now', () => echt() + extra); c.db.profiel.code = 'stuvwxyz';
  const was = c.from, poort = new Promise(r => { los = r }); c.from = () => { const f = was(); vragen++; return { ...f, select: () => ({ maybeSingle: async () => { await poort; return f.select().maybeSingle() } }) } };
  L.CODE.wachtMs = 200; L.ververs(); const deel = L.haalCode(); await rust(); los(); assert.deepEqual([await deel, vragen], [{ code: 'STUV-WXYZ' }, 1]);
  extra *= 3; c.from = () => { throw new TypeError('Load failed') }; L.ververs(); assert.deepEqual(await L.haalCode(), { code: 'STUV-WXYZ' }, 'zonder internet de code die we kennen');
});

test('tik je iets om terwijl je profiel nog wordt opgehaald, dan wint wat jij deed', async () => {
  const c = await metProfiel(), was = c.from; let los, eerste = true; const poort = new Promise(r => { los = r });
  c.from = () => { const f = was(); return { ...f, select: () => ({ maybeSingle: async () => { const r = await f.select().maybeSingle(); if (eerste) { eerste = false; await poort } return r } }) } };
  const bezig = P.laadProfiel(); await rust(); assert.ok((await L.zetOpenbaar(false)).ok); los(); await bezig; assert.equal(P.bekendProfiel().openbaar, false, 'niet terug naar openbaar op het scherm');
});

test('schermen horen het als je profiel anders werd, en anders niet', async () => {
  const c = await metProfiel(); let n = 0; P.opProfiel(() => n++);
  await P.laadProfiel(); assert.equal(n, 0); c.db.profiel.weergavenaam = 'Ans'; await P.laadProfiel(); assert.equal(n, 1); await L.zetOpenbaar(false); assert.equal(n, 2);
});

test('een ander account terwijl je profiel onderweg is: het wordt niet het profiel van dat account', async () => {
  const c = nepClient(); c.db.profiel = { gebruikersnaam: 'anna_k', weergavenaam: 'Anna', openbaar: true, code: 'abcdefgh' }; zetClientVoorTest(c); P.vergeetProfiel();
  const echt = c.from; c.from = () => ({ select: () => ({ maybeSingle: async () => { await new Promise(r => setTimeout(r, 10)); return echt().select().maybeSingle() } }) });
  const bezig = P.laadProfiel(); await new Promise(r => setTimeout(r, 3)); mem.set('kb-account', JSON.stringify({ id: 'acc-b' })); await bezig;   // het verzoek is al weg
  assert.equal(P.bekendProfiel(), undefined); mem.set('kb-account', JSON.stringify({ id: 'acc-a' })); assert.equal(P.bekendProfiel(), undefined);
});
