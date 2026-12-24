// Edge Function meldingen-mail (supabase/functions/meldingen-mail/mail.js) met een nep-admin-client en nep-Brevo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mailMeldingen, maakMail, maakHerinnering, vergeetAdres, MAIL_WACHT } from '../supabase/functions/meldingen-mail/mail.js';

const CFG = { brevoKey: 'sleutel', naar: 'beheer@test.invalid', van: 'app@test.invalid', appNaam: 'TestApp' };
function nepAdmin({ meldingen = [], gebruiker = { id: 'acc-1' } } = {}) {
  const log = [], open = meldingen.map(m => ({ ...m })), stand = { herinnering: null, url: null };
  return {
    log, stand,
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
      // zoals meldingen_herinnering_claim (migratie 22): hooguit één per 23 uur, alleen als er iets ligt (hier: iets open)
      if (naam === 'meldingen_herinnering_claim') {
        const nogOpen = open.filter(m => !m.klaar);
        if (stand.herinnering != null || !nogOpen.length) return { data: [], error: null };
        stand.herinnering = Date.now();
        const rij = m => { const nieuw = !m.gemaild; m.gemaild = true; return { id: m.id, soort: m.soort, nieuw } };
        return { data: nogOpen.map(rij), error: null };
      }
      if (naam === 'meldingen_herinnering_vrijgeven') { stand.herinnering = null; for (const m of open) if (args.ids.includes(m.id)) m.gemaild = false; return { data: args.ids.length, error: null } }
      if (naam === 'backup_bericht_claim') return { data: null, error: null };   // niets over de backup (test/backup-mail.test.js)
      if (naam === 'quiz_mail_claim') return { data: [], error: null };          // en niets over de quiz (test/quizmail.test.js)
      if (naam === 'zet_project_url') { stand.url = args.url; return { data: null, error: null } }
      return { data: null, error: { message: 'onbekend' } };
    }
  };
}
function nepBrevo(ok = true) { const mails = []; return { mails, stuur: async (url, o) => { mails.push({ url, ...o, body: JSON.parse(o.body) }); return { ok, status: ok ? 201 : 500 } } } }
const verzoek = (kop = 'Bearer token', body) => new Request('https://x.supabase.co/functions/v1/meldingen-mail', { method: 'POST', body, headers: kop ? { Authorization: kop } : {} });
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

test('de maildienst antwoordt niet: na een tijdje opgeven en de meldingen vrijgeven, anders blijft het een dag stil', async () => {
  const admin = nepAdmin({ meldingen: M }), ms = MAIL_WACHT.ms; MAIL_WACHT.ms = 30;
  const levend = setTimeout(() => {}, 5000);   // AbortSignal.timeout houdt Node niet wakker
  const r = await mailMeldingen(verzoek(), { admin, cfg: CFG, stuur: (url, o) => new Promise((ja, nee) => o.signal.addEventListener('abort', () => nee(o.signal.reason))) });
  clearTimeout(levend); MAIL_WACHT.ms = ms;
  assert.equal(r.status, 502); assert.ok(admin.open.every(m => !m.gemaild), 'de volgende melding probeert het weer');
});

test('storing bij het inloggen: 503, geen verlopen sessie; er wordt niets geclaimd', async () => {
  for (const status of [0, 429, 500, 504]) {
    const admin = nepAdmin({ meldingen: M }), b = nepBrevo();
    admin.auth.getUser = async () => ({ data: { user: null }, error: { name: 'AuthRetryableFetchError', status, message: 'x' } });
    const r = await mailMeldingen(verzoek(), { admin, cfg: CFG, stuur: b.stuur });
    assert.equal(r.status, 503, String(status)); assert.deepEqual(admin.log, []); assert.equal(b.mails.length, 0);
  }
  const admin = nepAdmin({ meldingen: M });
  admin.auth.getUser = async () => ({ data: { user: null }, error: { name: 'AuthApiError', status: 403, message: 'x' } });
  assert.equal((await mailMeldingen(verzoek(), { admin, cfg: CFG, stuur: nepBrevo().stuur })).status, 401, 'een verlopen sessie blijft 401');
});

test('ontbreekt er een geheim, dan staat in het log welk (nooit de waarde); zonder naam heet hij de app', async () => {
  const admin = nepAdmin({ meldingen: M }), b = nepBrevo(), log = [], oud = console.error;
  console.error = (...a) => log.push(a.join(' '));
  try {
    const r = await mailMeldingen(verzoek(), { admin, cfg: { ...CFG, naar: '', van: '' }, stuur: b.stuur });
    assert.deepEqual(await r.json(), { ok: true, mail: 'uit' });
  } finally { console.error = oud }
  assert.deepEqual(log, ['Geen mail: dit geheim ontbreekt: BEHEER_EMAIL, MAIL_AFZENDER']);
  assert.ok(admin.open.every(m => !m.gemaild), 'ze blijven nog te mailen');
  await mailMeldingen(verzoek(), { admin, cfg: { ...CFG, appNaam: '' }, stuur: b.stuur });
  assert.equal(b.mails[0].body.subject, 'de app: 3 nieuwe meldingen');
  assert.equal(maakHerinnering([M[0]], '').onderwerp, 'de app: nog 1 open melding');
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

test('zonder instellingen of met een ongeldige sessie: niets', async () => {
  const admin = nepAdmin({ meldingen: M }), b = nepBrevo();
  const uit = await mailMeldingen(verzoek(), { admin, cfg: { ...CFG, brevoKey: '' }, stuur: b.stuur });
  assert.deepEqual(await uit.json(), { ok: true, mail: 'uit' });
  assert.equal((await mailMeldingen(verzoek('Basic xyz'), { admin, cfg: CFG, stuur: b.stuur })).status, 401);
  assert.equal((await mailMeldingen(verzoek(), { admin: nepAdmin({ meldingen: M, gebruiker: null }), cfg: CFG, stuur: b.stuur })).status, 401);
  assert.equal((await mailMeldingen(new Request('https://x/', { method: 'GET' }), { admin, cfg: CFG, stuur: b.stuur })).status, 405);
  assert.equal(b.mails.length, 0); assert.ok(!admin.log.some(([n]) => n === 'meldingen_claim'));
});

test('herinnering (zonder sessie, van de cron): alle open meldingen, hooguit één keer; met sessie geen herinnering', async () => {
  const admin = nepAdmin({ meldingen: M }), b = nepBrevo();
  await mailMeldingen(verzoek(), { admin, cfg: CFG, stuur: b.stuur });   // de gewone mail: alle drie gemaild
  admin.open.push({ id: 'm4', soort: 'profiel', reden: 'spam' });          // komt binnen, maar de mail wacht (rem)
  assert.deepEqual(await (await mailMeldingen(verzoek(), { admin, cfg: CFG, stuur: b.stuur })).json(), { ok: true, n: 0 }, 'met sessie: geen herinnering');
  assert.ok(!admin.log.some(([n]) => n === 'meldingen_herinnering_claim'));
  const [r1, r2] = await Promise.all([mailMeldingen(verzoek(null), { admin, cfg: CFG, stuur: b.stuur }), mailMeldingen(verzoek(null), { admin, cfg: CFG, stuur: b.stuur })]);
  assert.deepEqual([(await r1.json()).n, (await r2.json()).n].sort(), [0, 4], 'twee tegelijk: één herinnering');
  assert.equal(b.mails.length, 2);
  assert.equal(b.mails[1].body.subject, 'TestApp: nog 4 open meldingen');
  assert.match(b.mails[1].body.textContent, /2 × review/); assert.match(b.mails[1].body.textContent, /1 × profiel/);
  assert.doesNotMatch(b.mails[1].body.textContent, /haat|spam/);
  assert.ok(admin.open.every(m => m.gemaild), 'de wachtende m4 is meegenomen');
});

test('herinnering mislukt: alleen de nieuwe weer vrij, en de tijd terug', async () => {
  const admin = nepAdmin({ meldingen: M }), b = nepBrevo(false);
  admin.open[0].gemaild = true;   // m1 was al gemaild, m2 en m3 nog niet
  const r = await mailMeldingen(verzoek(null), { admin, cfg: CFG, stuur: b.stuur });
  assert.equal(r.status, 502);
  assert.deepEqual(admin.log.at(-1), ['meldingen_herinnering_vrijgeven', { ids: ['m2', 'm3'] }]);
  assert.equal(admin.stand.herinnering, null);
  const goed = nepBrevo();
  assert.deepEqual(await (await mailMeldingen(verzoek(null), { admin, cfg: CFG, stuur: goed.stuur })).json(), { ok: true, n: 3, herinnering: true });
});

test('het eigen adres: één keer per instantie in de database (voor de cron)', async () => {
  vergeetAdres();
  const admin = nepAdmin({ meldingen: [] }), b = nepBrevo(), cfg = { ...CFG, projectUrl: 'https://voorbeeld.supabase.co' };
  await mailMeldingen(verzoek(), { admin, cfg, stuur: b.stuur });
  await mailMeldingen(verzoek(null), { admin, cfg, stuur: b.stuur });
  assert.equal(admin.stand.url, 'https://voorbeeld.supabase.co');
  assert.equal(admin.log.filter(([n]) => n === 'zet_project_url').length, 1);
  assert.equal(maakHerinnering([M[0]]).onderwerp, 'de app: nog 1 open melding');
});

test('zonder sessie zegt de body waar het over gaat: alleen {"quiz": true} is de quiz, al het andere de ochtendtaak', async () => {
  const anders = [undefined, '', '{"herinnering": true}', '{}', 'null', '[]', '7', '"quiz"', 'geen json', '{"quiz": true', '{"quiz": "true"}', '{"quiz": 1}', '{"quiz": false}'];
  for (const body of anders) {
    const admin = nepAdmin({ meldingen: M }), b = nepBrevo(), r = await mailMeldingen(verzoek(null, body), { admin, cfg: CFG, stuur: b.stuur });
    assert.deepEqual([r.status, await r.json()], [200, { ok: true, n: 3, herinnering: true }], String(body)); assert.equal(b.mails.length, 1);
    assert.deepEqual(admin.log.map(([n]) => n).sort(), ['backup_bericht_claim', 'meldingen_herinnering_claim'], 'niets over de quiz: ' + body);
  }
  const admin = nepAdmin({ meldingen: M }), b = nepBrevo(), r = await mailMeldingen(verzoek(null, '{"quiz": true}'), { admin, cfg: CFG, stuur: b.stuur });
  assert.deepEqual([r.status, await r.json()], [200, { ok: true, n: 0 }]);
  assert.deepEqual(admin.log, [['quiz_mail_claim', undefined]], 'geen herinnering en niets over de backup: die zijn er alleen \'s ochtends');
  assert.equal(b.mails.length, 0); assert.ok(admin.open.every(m => !m.gemaild));
});

test('met sessie is het altijd de app, na een melding: {"quiz": true} erin verandert niets', async () => {
  const admin = nepAdmin({ meldingen: M }), b = nepBrevo(), r = await mailMeldingen(verzoek('Bearer token', '{"quiz": true}'), { admin, cfg: CFG, stuur: b.stuur });
  assert.deepEqual([r.status, await r.json()], [200, { ok: true, n: 3 }]); assert.equal(b.mails[0].body.subject, 'TestApp: 3 nieuwe meldingen');
  assert.deepEqual(admin.log.map(([n]) => n), ['getUser', 'meldingen_claim']);
  const zonder = nepAdmin({ gebruiker: null });
  assert.equal((await mailMeldingen(verzoek('Bearer verlopen', '{"quiz": true}'), { admin: zonder, cfg: CFG, stuur: b.stuur })).status, 401);
  assert.deepEqual(zonder.log.map(([n]) => n), ['getUser'], 'met een verlopen sessie gebeurt er niets, ook de quiz niet');
});
