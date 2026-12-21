// Edge Function meldingen-mail (supabase/functions/meldingen-mail/mail.js) met een nep-admin-client en nep-Brevo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mailMeldingen, maakMail } from '../supabase/functions/meldingen-mail/mail.js';

const CFG = { brevoKey: 'sleutel', naar: 'beheer@test.invalid', van: 'app@test.invalid', appNaam: 'TestApp' };
function nepAdmin({ meldingen = [], gebruiker = { id: 'acc-1' } } = {}) {
  const log = [], open = meldingen.map(m => ({ ...m }));
  return {
    log,
    auth: { getUser: async t => (log.push(['getUser', t]), gebruiker ? { data: { user: gebruiker }, error: null } : { data: { user: null }, error: { message: 'x' } }) },
    open,
    // zoals meldingen_claim (migratie 19): niets zolang er gemailde open meldingen zijn, anders de rest in één keer claimen
    rpc: async (naam, args) => {
      log.push([naam, args]);
      if (naam === 'meldingen_claim') {
        if (open.some(m => m.gemaild && !m.klaar)) return { data: [], error: null };
        const nu = open.filter(m => !m.gemaild); for (const m of nu) m.gemaild = true;
        return { data: nu.map(({ id, soort, reden }) => ({ id, soort, reden })), error: null };
      }
      if (naam === 'meldingen_vrijgeven') { for (const m of open) if (args.ids.includes(m.id)) m.gemaild = false; return { data: args.ids.length, error: null } }
      return { data: null, error: { message: 'onbekend' } };
    }
  };
}
function nepBrevo(ok = true) { const mails = []; return { mails, stuur: async (url, o) => { mails.push({ url, ...o, body: JSON.parse(o.body) }); return { ok, status: ok ? 201 : 500 } } } }
const verzoek = (kop = 'Bearer token') => new Request('https://x.supabase.co/functions/v1/meldingen-mail', { method: 'POST', headers: kop ? { Authorization: kop } : {} });
const M = [{ id: 'm1', soort: 'review', reden: 'haat' }, { id: 'm2', soort: 'review', reden: 'spam' }, { id: 'm3', soort: 'bericht', reden: 'anders' }];

test('nieuwe meldingen: één mail, in één stap geclaimd', async () => {
  const admin = nepAdmin({ meldingen: M }), b = nepBrevo();
  const r = await mailMeldingen(verzoek(), { admin, cfg: CFG, stuur: b.stuur });
  assert.equal(r.status, 200); assert.deepEqual(await r.json(), { ok: true, n: 3 });
  assert.equal(b.mails.length, 1);
  assert.equal(b.mails[0].headers['api-key'], 'sleutel');
  assert.deepEqual(b.mails[0].body.to, [{ email: 'beheer@test.invalid' }]);
  assert.equal(b.mails[0].body.subject, 'TestApp: 3 nieuwe meldingen');
  assert.ok(admin.open.every(m => m.gemaild), 'alle drie geclaimd');
  const nogEens = await mailMeldingen(verzoek(), { admin, cfg: CFG, stuur: b.stuur });
  assert.deepEqual(await nogEens.json(), { ok: true, n: 0 }); assert.equal(b.mails.length, 1, 'vaker aanroepen geeft geen extra mail');
});

test('in de mail alleen aantallen en soorten, geen inhoud of reden', () => {
  const { onderwerp, tekst } = maakMail(M, 'TestApp');
  assert.equal(onderwerp, 'TestApp: 3 nieuwe meldingen');
  assert.match(tekst, /2 × review/); assert.match(tekst, /1 × chatbericht/);
  assert.doesNotMatch(tekst, /haat|spam/);
  assert.equal(maakMail([M[0]]).onderwerp, 'de app: 1 nieuwe melding');
});

test('mail mislukt: weer vrijgeven, dan gaan ze de volgende keer mee', async () => {
  const admin = nepAdmin({ meldingen: M }), b = nepBrevo(false);
  const r = await mailMeldingen(verzoek(), { admin, cfg: CFG, stuur: b.stuur });
  assert.equal(r.status, 502);
  assert.deepEqual(admin.log.at(-1), ['meldingen_vrijgeven', { ids: ['m1', 'm2', 'm3'] }]);
  const goed = nepBrevo();
  const r2 = await mailMeldingen(verzoek(), { admin, cfg: CFG, stuur: goed.stuur });
  assert.deepEqual(await r2.json(), { ok: true, n: 3 }); assert.equal(goed.mails.length, 1);
});

test('rem: geen nieuwe mail zolang er gemailde meldingen open staan; twee aanroepen tegelijk = één mail', async () => {
  const admin = nepAdmin({ meldingen: M }), b = nepBrevo();
  const [r1, r2] = await Promise.all([mailMeldingen(verzoek(), { admin, cfg: CFG, stuur: b.stuur }), mailMeldingen(verzoek(), { admin, cfg: CFG, stuur: b.stuur })]);
  assert.deepEqual([(await r1.json()).n, (await r2.json()).n].sort(), [0, 3]); assert.equal(b.mails.length, 1, 'tegelijk: één mail');
  admin.open.push({ id: 'm4', soort: 'profiel', reden: 'spam' });
  assert.deepEqual(await (await mailMeldingen(verzoek(), { admin, cfg: CFG, stuur: b.stuur })).json(), { ok: true, n: 0 });
  assert.equal(b.mails.length, 1, 'de beheerder weet al dat er werk ligt');
  for (const m of admin.open.slice(0, 3)) m.klaar = true;   // afgehandeld
  assert.deepEqual(await (await mailMeldingen(verzoek(), { admin, cfg: CFG, stuur: b.stuur })).json(), { ok: true, n: 1 });
  assert.equal(b.mails.length, 2); assert.equal(b.mails[1].body.subject, 'TestApp: 1 nieuwe melding');
});

test('zonder instellingen of zonder sessie: niets', async () => {
  const admin = nepAdmin({ meldingen: M }), b = nepBrevo();
  const uit = await mailMeldingen(verzoek(), { admin, cfg: { ...CFG, brevoKey: '' }, stuur: b.stuur });
  assert.deepEqual(await uit.json(), { ok: true, mail: 'uit' });
  assert.equal((await mailMeldingen(verzoek(null), { admin, cfg: CFG, stuur: b.stuur })).status, 401);
  assert.equal((await mailMeldingen(verzoek(), { admin: nepAdmin({ meldingen: M, gebruiker: null }), cfg: CFG, stuur: b.stuur })).status, 401);
  assert.equal((await mailMeldingen(new Request('https://x/', { method: 'GET' }), { admin, cfg: CFG, stuur: b.stuur })).status, 405);
  assert.equal(b.mails.length, 0); assert.ok(!admin.log.some(([n]) => n === 'meldingen_claim'));
});
