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
      if (naam === 'wijzig_gebruikersnaam') { db.profiel.gebruikersnaam = args.nieuw; return { data: { ...db.profiel }, error: null } }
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

test('naamregels: zoals de server ze opslaat en controleert', () => {
  assert.equal(naam.normaliseerNaam('  @Film_Fan '), 'film_fan');
  assert.ok(naam.naamVormGoed('Film_Fan'));
  for (const fout of ['ab', 'film fan', 'filmfan!', 'a'.repeat(21), '']) assert.ok(!naam.naamVormGoed(fout), fout);
  assert.ok(naam.weergaveGoed(' Anna ')); assert.ok(!naam.weergaveGoed('   ')); assert.ok(!naam.weergaveGoed('x'.repeat(41)));
  assert.equal(naam.toonCode('abcdefgh'), 'ABCD-EFGH');
  assert.equal(naam.leesCode(' abcd-EFGH '), 'abcdefgh');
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
  assert.deepEqual(await P.mijnSocialeGegevens(bron), { ok: true, profiel: null, vrienden: [], geblokkeerd: [], berichten: [], meldingen: [], moderatie: null, groepen: [] });
  const offline = { client: { from: () => { throw new TypeError('Load failed') }, rpc: async () => { throw new TypeError('Load failed') } }, foutSoort: () => 'offline' };
  assert.deepEqual(await P.mijnSocialeGegevens(offline), { fout: 'offline' });
});

test('mijnprofiel: aan alleen met de vlag en een account', () => {
  flags.vrienden = false; assert.equal(L.aan(), false);
  flags.vrienden = true; assert.equal(L.aan(), true);
  mem.delete('kb-account'); assert.equal(L.aan(), false);
  mem.set('kb-account', JSON.stringify({ id: 'acc-a' })); flags.vrienden = false;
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
